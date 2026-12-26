import { createPrivateKey, sign } from "node:crypto";
import { readFileSync } from "node:fs";

// Never return the private key to the caller or include it in network requests.
export function appleSecret(env, read = readFileSync) {
  const {
    APPLE_TEAM_ID: team,
    APPLE_KEY_ID: kid,
    APPLE_SERVICES_ID: client,
    APPLE_P8_PATH: file,
  } = env;
  if (
    ![team, kid].every((v) => /^[A-Z0-9]{10}$/.test(v)) ||
    !client ||
    !/^[\w-]+(\.[\w-]+)+$/.test(client) ||
    !file?.endsWith(".p8")
  )
    throw Error(
      "Check APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_SERVICES_ID and APPLE_P8_PATH",
    );
  let key;
  try {
    key = createPrivateKey(read(file));
    if (
      key.asymmetricKeyType !== "ec" ||
      key.asymmetricKeyDetails.namedCurve !== "prime256v1"
    )
      throw Error();
  } catch {
    throw Error("Cannot read the Sign in with Apple P-256 key.");
  }
  const iat = Math.floor(Date.now() / 1000);
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const input =
    encode({ alg: "ES256", kid }) +
    "." +
    encode({
      iss: team,
      sub: client,
      aud: "https://appleid.apple.com",
      iat,
      exp: iat + 150 * 86400,
    });
  const signature = sign("sha256", Buffer.from(input), {
    key,
    dsaEncoding: "ieee-p1363",
  });
  return input + "." + signature.toString("base64url");
}
