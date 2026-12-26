import assert from "node:assert/strict";
import test from "node:test";
import { connectedPhone, developmentTeam } from "./detect-iphone.mjs";
test("selects only one available USB iPhone, never simulators or network devices", () => {
  const phone = {
    available: true,
    simulator: false,
    interface: "usb",
    platform: "com.apple.platform.iphoneos",
    modelCode: "iPhone15,4",
    identifier: "1".repeat(24),
  };
  const skipped = [
    { simulator: true },
    { available: false },
    { interface: "network" },
    { modelCode: "iPad12,1" },
  ].map((p) => ({ ...phone, ...p, identifier: "2".repeat(24) }));
  assert.throws(() => connectedPhone(skipped), /IPHONE_UDID/);
  assert.equal(connectedPhone([...skipped, phone]), phone.identifier);
  assert.throws(
    () => connectedPhone([phone, { ...phone, identifier: "3".repeat(24) }]),
    /IPHONE_UDID/,
  );
});
test("matches the keychain development identity to a certificate team without choosing among teams", () => {
  const cert = {
    fingerprint: Array(20).fill("AB").join(":"),
    subject: "CN=Apple Development: Test\nOU=EXAMPLE123\nC=US",
  };
  const identity = "  1) " + "AB".repeat(20) + ' "Apple Development: Test"';
  assert.equal(developmentTeam(identity, [cert]), "EXAMPLE123");
  assert.throws(
    () =>
      developmentTeam(identity.replace("Development", "Distribution"), [cert]),
    /APPLE_TEAM_ID/,
  );
  assert.throws(
    () =>
      developmentTeam(identity, [cert, { ...cert, subject: "OU=EXAMPLE456" }]),
    /APPLE_TEAM_ID/,
  );
});
