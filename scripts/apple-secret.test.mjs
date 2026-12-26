import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, verify } from "node:crypto";
import { appleSecret } from "./apple-secret.mjs";

const env = {
  APPLE_TEAM_ID: "EXAMPLE123",
  APPLE_KEY_ID: "EXAMPLE456",
  APPLE_SERVICES_ID: "example.editor",
  APPLE_P8_PATH: "test.p8",
};
test("Apple client token has a verified ES256 signature and bounded validity", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ec", {
    namedCurve: "prime256v1",
  });
  const jwt = appleSecret(env, () =>
    privateKey.export({ format: "pem", type: "pkcs8" }),
  );
  const [h, p, s] = jwt.split(".");
  const parse = (x) => JSON.parse(Buffer.from(x, "base64url"));
  assert.deepEqual(parse(h), { alg: "ES256", kid: env.APPLE_KEY_ID });
  const payload = parse(p);
  assert.equal(payload.iss, env.APPLE_TEAM_ID);
  assert.equal(payload.sub, env.APPLE_SERVICES_ID);
  assert.equal(payload.aud, "https://appleid.apple.com");
  assert.equal(payload.exp - payload.iat, 150 * 86400);
  assert.ok(
    verify(
      "sha256",
      Buffer.from(h + "." + p),
      { key: publicKey, dsaEncoding: "ieee-p1363" },
      Buffer.from(s, "base64url"),
    ),
  );
});
test("missing team and malformed key fail before configuration", () => {
  assert.throws(
    () => appleSecret({ ...env, APPLE_TEAM_ID: "" }, assert.fail),
    /APPLE_TEAM_ID/,
  );
  assert.throws(() => appleSecret(env, () => Buffer.from("invalid")), /P-256/);
});
