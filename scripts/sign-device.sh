#!/bin/bash
set -euo pipefail
umask 077
app=Payload/App.app
[[ "$(uname)" == Darwin && -f "$app/App" ]]
: "${IOS_P12_BASE64:?Missing signing identity}" "${IOS_PROFILE_BASE64:?Missing profile}" "${IOS_P12_PASSWORD:?Missing certificate password}"
tmp=$(mktemp -d)
keychain="$tmp/build.keychain-db"
cleanup() {
  security delete-keychain "$keychain" >/dev/null 2>&1 || true
  rm -f "$tmp/cert.p12" "$tmp/profile" "$tmp/profile.plist" "$tmp/rights.plist"
}
trap cleanup EXIT
printf '%s' "$IOS_P12_BASE64" | base64 -D > "$tmp/cert.p12"
printf '%s' "$IOS_PROFILE_BASE64" | base64 -D > "$tmp/profile"
security cms -D -i "$tmp/profile" -o "$tmp/profile.plist"
password=$(openssl rand -hex 24)
security create-keychain -p "$password" "$keychain"
security unlock-keychain -p "$password" "$keychain"
security import "$tmp/cert.p12" -k "$keychain" -P "$IOS_P12_PASSWORD" -T /usr/bin/codesign
unset IOS_P12_PASSWORD IOS_P12_BASE64 IOS_PROFILE_BASE64
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$password" "$keychain" >/dev/null
security list-keychains -d user -s "$keychain"
identity=$(python3 scripts/profile.py "$tmp/profile.plist" "$app/Info.plist" "$tmp/rights.plist" "$keychain")
cp "$tmp/profile" "$app/embedded.mobileprovision"
for framework in "$app"/Frameworks/*.framework "$app"/Frameworks/*.dylib; do
  [[ -e "$framework" ]] || continue
  codesign --force --sign "$identity" --keychain "$keychain" --timestamp=none "$framework"
done
codesign --force --sign "$identity" --keychain "$keychain" --timestamp=none --entitlements "$tmp/rights.plist" --generate-entitlement-der "$app"
codesign --verify --deep --strict "$app"
ditto -c -k --keepParent --norsrc Payload Spliceleaf-signed.ipa
unzip -tq Spliceleaf-signed.ipa
