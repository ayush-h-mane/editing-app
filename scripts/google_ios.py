"""Generate an iPhone Info.plist with public Google client IDs only."""
import os
from pathlib import Path
import plistlib
import re


def configure(info, ios, web):
    if not ios:
        return None
    pattern = r"[a-zA-Z0-9-]+\.apps\.googleusercontent\.com"
    if ios == web or not all(re.fullmatch(pattern, v or "") for v in (ios, web)):
        raise ValueError("Set distinct GOOGLE_IOS_CLIENT_ID and GOOGLE_CLIENT_ID OAuth client IDs")
    scheme = ".".join(reversed(ios.split(".")))
    return {
        **info,
        "GIDClientID": ios,
        "GIDServerClientID": web,
        "CFBundleURLTypes": [
            *info["CFBundleURLTypes"],
            {"CFBundleURLSchemes": [scheme]},
        ],
    }


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1] / "ios/App/App"
    settings = configure(
        plistlib.loads((root / "Info.plist").read_bytes()),
        os.environ.get("GOOGLE_IOS_CLIENT_ID"), os.environ.get("GOOGLE_CLIENT_ID")
    )
    if settings:
        (root / "StudioGoogle.plist").write_bytes(plistlib.dumps(settings))
        print("App/StudioGoogle.plist")
    else:
        print("App/Info.plist")
