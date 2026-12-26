#!/usr/bin/env bash
set -euo pipefail
mkdir -p android-smoke-evidence
IMAGE='system-images;android-36;google_apis;x86_64'
sdkmanager emulator "$IMAGE"
echo no | avdmanager create avd --force --name markora-smoke --package "$IMAGE" --device pixel_6
"$ANDROID_HOME/emulator/emulator" -avd markora-smoke -no-window -no-audio -no-snapshot -no-boot-anim -gpu swiftshader_indirect -memory 2048 >android-smoke-evidence/emulator.log 2>&1 &
emulator_pid=$!
trap 'adb logcat -d >android-smoke-evidence/logcat.txt || true; kill "$emulator_pid" || true' EXIT
timeout 240 adb wait-for-device
booted=false
for attempt in $(seq 1 80); do
  if [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] &&
     adb shell pm path android >/dev/null 2>&1; then
    booted=true
    break
  fi
  sleep 3
done
if [ "$booted" != true ]; then
  echo "::error::Android emulator boot infrastructure failed; native execution NOT verified."
  exit 1
fi
adb shell input keyevent 82
adb shell wm size 1080x1920
adb shell wm density 480
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb install -r android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb shell am instrument -w -r dev.osmanjimenez.markora.test/androidx.test.runner.AndroidJUnitRunner | tee android-smoke-evidence/instrumentation.txt
grep -q 'OK (1 test)' android-smoke-evidence/instrumentation.txt
for state in editor preview reloaded; do
  adb exec-out run-as dev.osmanjimenez.markora cat "files/native-$state.png" > "android-smoke-evidence/native-$state.png"
  test -s "android-smoke-evidence/native-$state.png"
done
