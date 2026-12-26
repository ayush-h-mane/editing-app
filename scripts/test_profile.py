"""Tests for provisioning checks. No private keys or real device identifiers."""
import datetime
import hashlib
import unittest

from profile import authorize
from google_ios import configure


class ProfileTests(unittest.TestCase):
    def test_google_callback_preserves_existing_urls(self):
        web = "web-client.apps.googleusercontent.com"
        ios = "ios-client.apps.googleusercontent.com"
        original = {"CFBundleURLTypes": [{"CFBundleURLSchemes": ["studio.spliceleaf.editor"]}]}
        self.assertIsNone(configure(original, None, web))
        for invalid in [None, ios, "bad"]:
            with self.assertRaises(ValueError):
                configure(original, ios, invalid)
        result = configure(original, ios, web)
        self.assertEqual(result["GIDServerClientID"], web)
        self.assertEqual(result["GIDClientID"], ios)
        self.assertEqual(result["CFBundleURLTypes"][0], original["CFBundleURLTypes"][0])
        self.assertEqual(result["CFBundleURLTypes"][1]["CFBundleURLSchemes"], ["com.googleusercontent.apps.ios-client"])

    def setUp(self):
        self.bundle = "studio.spliceleaf.editor"
        self.identity = hashlib.sha1(b"sample-cert").hexdigest().upper()
        self.profile = {
            "Platform": ["iOS"],
            "TeamIdentifier": ["APPTEAM"],
            "ApplicationIdentifierPrefix": ["APPTEAM"],
            "ProvisionedDevices": ["test-phone"],
            "DeveloperCertificates": [b"sample-cert"],
            "ExpirationDate": datetime.datetime(2100, 1, 1),
            "Entitlements": {
                "application-identifier": "APPTEAM." + self.bundle,
                "com.apple.developer.team-identifier": "APPTEAM",
                "get-task-allow": False,
                "unneeded": True,
            },
        }

    def test_registered_device_profile(self):
        identity, rights = authorize(self.profile, self.bundle, self.identity)
        self.assertEqual(identity, self.identity)
        self.assertFalse(rights["get-task-allow"])
        self.assertNotIn("unneeded", rights)

    def test_apple_login_is_explicit_and_requires_entitlement(self):
        apple = "com.apple.developer.applesignin"
        with self.assertRaisesRegex(ValueError, "Sign in with Apple"):
            authorize(self.profile, self.bundle, self.identity, True)
        self.profile["Entitlements"][apple] = ["Default"]
        self.assertEqual(authorize(self.profile, self.bundle, self.identity, True)[1][apple], ["Default"])
        self.assertNotIn(apple, authorize(self.profile, self.bundle, self.identity)[1])

    def test_invalid_profiles(self):
        for patch in [
            {"ExpirationDate": datetime.datetime(2000, 1, 1)},
            {"TeamIdentifier": ["OTHERTEAM"]},
            {"ProvisionedDevices": []},
            {"DeveloperCertificates": [b"other-cert"]},
            {"Platform": ["tvOS"]},
        ]:
            with self.subTest(patch=patch), self.assertRaises(ValueError):
                authorize({**self.profile, **patch}, self.bundle, self.identity)
        with self.assertRaises(ValueError):
            authorize(self.profile, "other.bundle", self.identity)


if __name__ == "__main__":
    unittest.main()
