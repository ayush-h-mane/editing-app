"""Validate the provided device profile before signing on an ephemeral macOS runner."""
import datetime
import hashlib
import plistlib
import subprocess
import sys


def authorize(profile, bundle, identities):
    if not profile.get("ProvisionedDevices") or "iOS" not in profile["Platform"]:
        raise ValueError("A development or ad hoc iOS profile with registered devices is required")
    if profile["ExpirationDate"] <= datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None):
        raise ValueError("Apple profile expired")
    team = profile["TeamIdentifier"][0]
    app_id = profile["ApplicationIdentifierPrefix"][0] + "." + bundle
    rights = profile["Entitlements"]
    if rights["application-identifier"] != app_id or rights["com.apple.developer.team-identifier"] != team:
        raise ValueError("Wrong App ID or Apple team")
    for cert in profile["DeveloperCertificates"]:
        fingerprint = hashlib.sha1(cert).hexdigest().upper()
        if fingerprint in identities:
            return fingerprint, {
                "application-identifier": app_id,
                "com.apple.developer.team-identifier": team,
                "get-task-allow": bool(rights.get("get-task-allow")),
            }
    raise ValueError("The identity does not match a valid profile certificate")


if __name__ == "__main__":
    _, profile_path, info_path, entitlements_path, chain = sys.argv
    identities = subprocess.check_output(
        ["security", "find-identity", "-v", "-p", "codesigning", chain], text=True
    )
    with open(profile_path, "rb") as prof, open(info_path, "rb") as info:
        fingerprint, entitlements = authorize(
            plistlib.load(prof), plistlib.load(info)["CFBundleIdentifier"], identities
        )
    with open(entitlements_path, "wb") as output:
        plistlib.dump(entitlements, output)
    print(fingerprint)
