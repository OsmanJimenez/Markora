#!/usr/bin/env bash
set -euo pipefail
[[ "${GITHUB_EVENT_NAME:-}" == push ]]
[[ "${GITHUB_REF:-}" == refs/heads/main ]]
[[ -n "${GH_TOKEN:-}" ]]
[[ "${GITHUB_REPOSITORY:-}" == OsmanJimenez/Markora ]]
[[ "${GITHUB_SHA:-}" =~ ^[a-f0-9]{40}$ ]]
TAG=$(jq -er '.tag' android/debug-release.json)
ASSET=$(jq -er '.asset' android/debug-release.json)
VERSION=$(jq -er '.versionName' android/debug-release.json)
PREVIEW=$(jq -er '.preview' android/debug-release.json)
[[ "$TAG" == "android-debug-$VERSION-preview.$PREVIEW" ]]
[[ "$ASSET" == "markora-$VERSION-debug.apk" ]]
test -s "release-ready/$ASSET"
test -s "release-ready/$ASSET.sha256"
(cd release-ready && sha256sum -c "$ASSET.sha256")

# Never replace an existing public tag, release, or draft. Investigate any
# interrupted release before re-running; do not silently overwrite assets.
if gh release view "$TAG" --repo "$GITHUB_REPOSITORY" >/dev/null 2>&1; then
    echo "Release already exists: $TAG. Refusing to overwrite." >&2
    exit 1
fi
if [[ -n "$(git ls-remote --tags origin "refs/tags/$TAG")" ]]; then
    echo "Tag already exists: $TAG. Refusing to overwrite." >&2
    exit 1
fi

gh release create "$TAG" "release-ready/$ASSET" "release-ready/$ASSET.sha256" \
    --repo "$GITHUB_REPOSITORY" --target "$GITHUB_SHA" --draft --prerelease \
    --title "Markora Android $VERSION · debug preview $PREVIEW" \
    --notes-file release-ready/release-notes.md

# Publish only after both assets have exactly the expected sizes.
release_json=$(gh release view "$TAG" --repo "$GITHUB_REPOSITORY" --json isDraft,isPrerelease,targetCommitish,assets)
apk_size=$(stat -c %s "release-ready/$ASSET")
sha_size=$(stat -c %s "release-ready/$ASSET.sha256")
jq -e --arg apk "$ASSET" --arg sha "$ASSET.sha256" --argjson apk_size "$apk_size" --argjson sha_size "$sha_size" --arg commit "$GITHUB_SHA" '
  .isDraft == true and .isPrerelease == true and .targetCommitish == $commit and
  (.assets | length) == 2 and
  any(.assets[]; .name == $apk and .size == $apk_size) and
  any(.assets[]; .name == $sha and .size == $sha_size)
' <<<"$release_json" >/dev/null
gh release edit "$TAG" --repo "$GITHUB_REPOSITORY" --draft=false --prerelease
gh release view "$TAG" --repo "$GITHUB_REPOSITORY" --json url,isDraft,isPrerelease
