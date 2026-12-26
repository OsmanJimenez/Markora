#!/usr/bin/env bash
set -euo pipefail

MARKER=android/debug-release.json
PACKAGE=$(jq -er '.packageId' "$MARKER")
VERSION=$(jq -er '.versionName' "$MARKER")
CODE=$(jq -er '.versionCode' "$MARKER")
PREVIEW=$(jq -er '.preview' "$MARKER")
TAG=$(jq -er '.tag' "$MARKER")
ASSET=$(jq -er '.asset' "$MARKER")

[[ "$PACKAGE" == dev.osmanjimenez.markora ]]
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
[[ "$CODE" =~ ^[1-9][0-9]*$ ]]
[[ "$PREVIEW" =~ ^[1-9][0-9]*$ ]]
[[ "$TAG" == "android-debug-$VERSION-preview.$PREVIEW" ]]
[[ "$ASSET" == "markora-$VERSION-debug.apk" ]]
[[ "$(node -p "require('./package.json').version")" == "$VERSION" ]]
grep -Fq "versionName \"$VERSION\"" android/app/build.gradle
grep -Fq "versionCode $CODE" android/app/build.gradle

APK=release-input/android/app/build/outputs/apk/debug/app-debug.apk
CHECKSUM=release-input/markora-debug.sha256
test -s "$APK"
test -s "$CHECKSUM"
[[ "$(find release-input -type f -name '*.apk' | wc -l)" -eq 1 ]]
EXPECTED=$(awk 'NF == 2 && $2 == "android/app/build/outputs/apk/debug/app-debug.apk" { print $1 }' "$CHECKSUM")
[[ "$EXPECTED" =~ ^[a-f0-9]{64}$ ]]
[[ "$(sha256sum "$APK" | cut -d' ' -f1)" == "$EXPECTED" ]]

SDK_TOOLS="$ANDROID_HOME/build-tools/36.0.0"
BADGING=$("$SDK_TOOLS/aapt" dump badging "$APK")
PACKAGE_LINE=$(printf '%s\n' "$BADGING" | sed -n '/^package:/p')
[[ "$PACKAGE_LINE" == *"name='$PACKAGE'"* ]]
[[ "$PACKAGE_LINE" == *"versionCode='$CODE'"* ]]
[[ "$PACKAGE_LINE" == *"versionName='$VERSION'"* ]]
MANIFEST=$("$SDK_TOOLS/aapt" dump xmltree "$APK" AndroidManifest.xml)
printf '%s\n' "$MANIFEST" | grep 'android:debuggable.*0xffffffff'
CERTS=$("$SDK_TOOLS/apksigner" verify --print-certs "$APK")
DN=$(printf '%s\n' "$CERTS" | grep '^Signer #1 certificate DN:')
[[ "$DN" == *"CN=Android Debug"* && "$DN" == *"O=Android"* && "$DN" == *"C=US"* ]]
PERMISSIONS=$("$SDK_TOOLS/aapt" dump permissions "$APK")
if grep -Eq 'android.permission.(INTERNET|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE|MANAGE_EXTERNAL_STORAGE|POST_NOTIFICATIONS)|com.google.android.gms.permission.AD_ID' <<<"$PERMISSIONS"; then
  echo "Unexpected permission in public debug APK" >&2
  exit 1
fi

mkdir -p release-ready
cp "$APK" "release-ready/$ASSET"
(cd release-ready && sha256sum "$ASSET" > "$ASSET.sha256")
if [[ "${GITHUB_ACTIONS:-}" == true ]]; then
  [[ -n "${CI_ANDROID_RUNTIME_STATUS:-}" ]]
  if [[ "$CI_ANDROID_RUNTIME_STATUS" == unavailable ]]; then
    [[ -n "${CI_ANDROID_RUNTIME_REASON:-}" ]]
  fi
fi
runtime_status="${CI_ANDROID_RUNTIME_STATUS:-unavailable}"
runtime_api="${CI_ANDROID_RUNTIME_API:-}"
runtime_reason="${CI_ANDROID_RUNTIME_REASON:-local-no-emulator}"
case "$runtime_status" in
  passed)
    [[ "$runtime_api" == 35 || "$runtime_api" == 34 ]]
    runtime_note="Prueba instrumentada en emulador AOSP API $runtime_api aprobada; no equivale a una prueba en dispositivo físico."
    ;;
  unavailable)
    [[ "$runtime_reason" =~ ^[a-z0-9-]+$ ]]
    runtime_note="Validación en emulador no disponible ($runtime_reason). El APK se ha compilado e inspeccionado; el dispositivo físico y los flujos nativos no se certifican."
    ;;
  *)
    echo "Estado de ejecución Android inválido; no publicar." >&2
    exit 1
    ;;
esac
cat > release-ready/release-notes.md <<NOTES
## Markora Android $VERSION · preview $PREVIEW
APK **debug temporal**, para instalación y pruebas voluntarias. No es una publicación en Google Play ni una versión de producción.

- Identificador: $PACKAGE, versión $VERSION (código $CODE).
- $runtime_note
- Incluye recursos locales; la exportación se realiza mediante el selector de archivos Android.
- Firma de depuración automática. Una futura descarga puede utilizar otra clave; **exporta tus documentos antes de desinstalar o reinstalar**. Desinstalar elimina los datos internos de Markora.
- Comprueba el SHA-256 adjunto antes de instalar.
- No se requiere una cuenta de Markora. Sigue las precauciones del dispositivo al instalar APKs fuera de la tienda.
NOTES
printf '%s\n' "Verified debug APK $PACKAGE $VERSION/$CODE $EXPECTED"
