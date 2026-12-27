#!/usr/bin/env bash
# Builds a signed release APK on this laptop, without any cloud service (plan §19).
#   npm run apk                    → arm64 phones (almost all of them)
#   npm run apk -- x86_64          → an emulator
set -euo pipefail
cd "$(dirname "$0")/.."

export JAVA_HOME="${JAVA_HOME:-$HOME/Android/jdk-17}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export EXPO_NO_TELEMETRY=1
abi="${1:-arm64-v8a}"

# The key lives outside the repository. Android only updates an app signed with the same key,
# so this script never creates one: a new key would mean uninstalling, which deletes all data.
keys="${THE_SYSTEM_KEYS:-$HOME/.the-system-keys}"
for file in release.p12 password; do
  [[ -f "$keys/$file" ]] || { echo "Missing $keys/$file. Restore it from your copy, or see plan.md §19." >&2; exit 1; }
done

npx expo prebuild --platform android --clean --no-install
# metro.config.js swaps the other sounds. This one plays with phone notifications, so Android needs it as well.
[[ ! -f sound/notice.wav ]] || cp sound/notice.wav android/app/src/main/res/raw/notice.wav
android/gradlew -p android assembleRelease -PreactNativeArchitectures="$abi"

version="$(node -p "const { expo } = require('./app.json'); expo.version + '-' + expo.android.versionCode")"
tools="$ANDROID_HOME/build-tools/$(ls "$ANDROID_HOME/build-tools" | sort -V | tail -1)"
out="dist/the-system-$version-$abi.apk"
mkdir -p dist
"$tools/apksigner" sign --v4-signing-enabled false --ks "$keys/release.p12" --ks-pass "file:$keys/password" \
  --out "$out" android/app/build/outputs/apk/release/app-release.apk
"$tools/apksigner" verify --print-certs "$out" | grep 'SHA-256'
ls -lh "$out"
