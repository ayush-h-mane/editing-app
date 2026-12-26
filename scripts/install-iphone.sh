#!/bin/bash
# Run on the paired Mac. Signing credentials stay inside Xcode.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ $(uname) == Darwin ]] || { echo "Requires macOS with Xcode and a paired iPhone."; exit 1; }
if [[ -z "${IPHONE_UDID:-}" ]]; then IPHONE_UDID=$(node scripts/detect-iphone.mjs device); fi
if [[ -z "${APPLE_TEAM_ID:-}" ]]; then APPLE_TEAM_ID=$(node scripts/detect-iphone.mjs team); fi
[[ $APPLE_TEAM_ID =~ ^[A-Z0-9]{10}$ && $IPHONE_UDID =~ ^[a-fA-F0-9-]{20,40}$ ]] || exit 2
bundle=${IOS_BUNDLE_ID:-studio.spliceleaf.editor.$APPLE_TEAM_ID}
apple=NO
rights=""
if [[ "${IOS_NATIVE_APPLE:-false}" == true ]]; then
  bundle=${IOS_BUNDLE_ID:-studio.spliceleaf.editor}
  apple=YES
  rights=App/StudioApple.entitlements
fi
[[ $bundle =~ ^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+$ ]] || exit 2
xcrun devicectl device info details --device "$IPHONE_UDID" >/dev/null
unset PAGES_BASE
npm ci --ignore-scripts --no-audit
npm test
npm run ios
plist=$(python3 -B scripts/google_ios.py)
derived="$HOME/Library/Developer/Xcode/DerivedData/Spliceleaf-$bundle"
xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Debug \
  -destination "platform=iOS,id=$IPHONE_UDID" -derivedDataPath "$derived" \
  -allowProvisioningUpdates -allowProvisioningDeviceRegistration \
  DEVELOPMENT_TEAM="$APPLE_TEAM_ID" SPLICELEAF_APP_ID="$bundle" \
  STUDIO_INFO_PATH="$plist" SPLICELEAF_APPLE="$apple" SPLICELEAF_RIGHTS="$rights" build
app="$derived/Build/Products/Debug-iphoneos/App.app"
test "$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")" = "$bundle"
codesign --verify --deep --strict "$app"
xcrun devicectl device install app --device "$IPHONE_UDID" "$app"
xcrun devicectl device process launch --device "$IPHONE_UDID" "$bundle"
