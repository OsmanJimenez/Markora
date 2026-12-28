#!/usr/bin/env bash
set -euo pipefail
mkdir -p android-smoke-evidence
log=android-smoke-evidence/runtime.txt
touch "$log"
unavailable() {
  printf 'Android runtime unavailable: %s. APK build is not runtime validation.\n' "$1" | tee -a "$log"
  echo "::warning::Android runtime unavailable: $1 (APK only)"
  if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
    echo "status=unavailable" >> "$GITHUB_OUTPUT"
    echo "reason=$1" >> "$GITHUB_OUTPUT"
  fi
  if [[ "${REQUIRE_ANDROID_RUNTIME:-0}" == 1 ]]; then exit 1; fi
  exit 0
}
[[ -c /dev/kvm ]] || unavailable no-kvm
sudo chmod a+rw /dev/kvm || unavailable no-kvm
sdk="${ANDROID_HOME:?}"
manager="$sdk/cmdline-tools/19.0/bin/sdkmanager"
export ANDROID_USER_HOME="$RUNNER_TEMP/markora-avd-user"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
# All infrastructure setup is bounded and uses only official AOSP images.
set +o pipefail
if ! yes | timeout 240 "$manager" --sdk_root="$sdk" emulator platform-tools >> "$log" 2>&1; then
  unavailable sdk-tools-unavailable
fi
image=""
api=""
for candidate in 35 34; do
  candidate_image="system-images;android-$candidate;default;x86_64"
  if yes | timeout 360 "$manager" --sdk_root="$sdk" "$candidate_image" >> "$log" 2>&1; then
    image="$candidate_image"
    api="$candidate"
    break
  fi
  echo "Official AOSP API $candidate unavailable; checking fallback." | tee -a "$log"
done
set -o pipefail
[[ -n "$image" ]] || unavailable sdk-image-unavailable
if ! echo no | timeout 90 "$sdk/cmdline-tools/19.0/bin/avdmanager" create avd --force \
    --name markora_runtime --package "$image" --device pixel_5 >> "$log" 2>&1; then
  unavailable avd-creation-failed
fi
export PATH="$sdk/platform-tools:$PATH"
memory=2048
host_ram_kib=$(awk '/^MemTotal:/ {print $2}' /proc/meminfo)
if [[ "$host_ram_kib" -ge 6291456 ]]; then memory=3072; fi
echo "Starting disposable AOSP API $api emulator, $memory MiB guest RAM." | tee -a "$log"
"$sdk/emulator/emulator" -avd markora_runtime -no-window -gpu swiftshader_indirect \
    -no-audio -no-snapshot -no-boot-anim -memory "$memory" -cores 2 -accel on \
    >android-smoke-evidence/emulator.log 2>&1 &
emulator_pid=$!
is_png() {
  [[ "$(od -An -tx1 -N8 "$1" | tr -d ' \n')" == "89504e470d0a1a0a" ]]
}
cleanup() {
  if [[ -n "${serial:-}" ]]; then
    for state in start failure document editor preview reloaded dark quickstep-anr; do
      target="android-smoke-evidence/native-$state.png"
      if ! timeout 15 adb -s "$serial" exec-out run-as dev.osmanjimenez.markora cat "files/native-$state.png" >"$target" 2>/dev/null || ! test -s "$target" || ! is_png "$target"; then
        rm -f "$target"
      fi
    done
    timeout 25 adb -s "$serial" logcat -d >android-smoke-evidence/logcat.txt || true
    timeout 15 adb -s "$serial" emu kill >>"$log" 2>&1 || true
  fi
  kill "$emulator_pid" 2>/dev/null || true
}
trap cleanup EXIT
timeout 240 adb wait-for-device || unavailable boot-failed
mapfile -t devices < <(adb devices | awk '$2=="device" { print $1 }')
[[ "${#devices[@]}" == 1 && "${devices[0]}" =~ ^emulator-[0-9]+$ ]] || unavailable unexpected-device
serial="${devices[0]}"
adb_cmd() { adb -s "$serial" "$@"; }
[[ "$(adb_cmd shell getprop ro.kernel.qemu | tr -d '\r')" == "1" ||
   "$(adb_cmd shell getprop ro.boot.qemu | tr -d '\r')" == "1" ]] || unavailable unexpected-device
boot=""
for attempt in {1..90}; do
  boot=$(timeout 15 adb -s "$serial" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)
  [[ "$boot" == 1 ]] && break
  kill -0 "$emulator_pid" 2>/dev/null || unavailable boot-failed
  sleep 4
done
[[ "$boot" == 1 ]] || unavailable boot-failed
adb_cmd shell pm path android | grep -q '^package:' || unavailable boot-failed

# No infra fallback below: once the app is installed, test/launch failures are failures.
adb_cmd shell input keyevent 82
# Work around real, captured Quickstep launcher ANRs on this disposable AOSP image.
# Never stop Markora or suppress app ANRs; only isolate the exact system launcher.
if adb_cmd shell pm path com.android.launcher3 | grep -q '^package:'; then
  adb_cmd shell am force-stop com.android.launcher3
  echo 'Isolated disposable AOSP Quickstep launcher before app instrumentation.' | tee -a "$log"
fi
sleep 4
adb_cmd shell settings put global window_animation_scale 0
adb_cmd shell settings put global transition_animation_scale 0
adb_cmd shell settings put global animator_duration_scale 0
apk=android/app/build/outputs/apk/debug/app-debug.apk
test_apk=android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
test -s "$apk"
test -s "$test_apk"
timeout 120 adb -s "$serial" install -r "$apk" | tee -a "$log"
timeout 120 adb -s "$serial" install -r "$test_apk" | tee -a "$log"
if [[ "${PHOTOLAYRA_OTA_FIXTURE:-false}" != true ]]; then
instrument=android-smoke-evidence/instrumentation.txt
timeout 420 adb -s "$serial" shell am instrument -w -r -e class dev.osmanjimenez.markora.WorkspaceSmokeTest dev.osmanjimenez.markora.test/androidx.test.runner.AndroidJUnitRunner | tr -d '\r' | tee "$instrument" | tee -a "$log"
grep -Eq '^OK \(1 test\)' "$instrument"
grep -q '^INSTRUMENTATION_CODE: -1$' "$instrument"
if grep -Eq 'FAILURES!!!|INSTRUMENTATION_FAILED|Process crashed' "$instrument"; then exit 1; fi
for state in editor preview reloaded; do
  timeout 30 adb -s "$serial" exec-out run-as dev.osmanjimenez.markora cat "files/native-$state.png" >"android-smoke-evidence/native-$state.png"
  test -s "android-smoke-evidence/native-$state.png"
  is_png "android-smoke-evidence/native-$state.png"
done
echo "Markora WorkspaceSmokeTest passed on AOSP API $api." | tee -a "$log"
else
  adb_cmd shell pm clear dev.osmanjimenez.markora | grep -Fx Success
  ota=android-smoke-evidence/ota-instrumentation.txt
  timeout 600 adb -s "$serial" shell am instrument -w -r -e class dev.osmanjimenez.markora.ota.MarkoraOtaIntegrationTest dev.osmanjimenez.markora.test/androidx.test.runner.AndroidJUnitRunner | tr -d '\r' | tee "$ota" | tee -a "$log"
  grep -Eq '^OK \(1 test\)' "$ota"
  grep -q '^INSTRUMENTATION_CODE: -1$' "$ota"
  if grep -Eq 'FAILURES!!!|INSTRUMENTATION_FAILED|Process crashed' "$ota"; then exit 1; fi
  echo "Markora OTA fixture passed on AOSP API $api." | tee -a "$log"
fi
if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
  echo "status=passed" >> "$GITHUB_OUTPUT"
  echo "api=$api" >> "$GITHUB_OUTPUT"
fi
