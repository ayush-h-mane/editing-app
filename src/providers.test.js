import { test } from "node:test";
import assert from "node:assert/strict";
import { cloudLogin, identity, callbackCode, redirect } from "./providers.js";
test("only international phone numbers and email are accepted", () => {
  assert.deepEqual(identity("+1 (202) 555-0119"), { phone: "+12025550119" });
  assert.deepEqual(identity(" example@example.test "), {
    email: "example@example.test",
  });
  for (const input of ["01234", "+0123456789", "a@b", "+14155552671000000009"])
    assert.throws(() => identity(input));
});
test("native browsers receive Google and Apple URLs, only matching callbacks exchange codes", async () => {
  const calls = [],
    browser = {
      open: (o) => calls.push(o.url),
      close: async () => calls.push("closed"),
    };
  const service = {
    signInWithOAuth: async ({ provider, options }) => {
      assert.equal(options.redirectTo, redirect);
      assert.equal(options.skipBrowserRedirect, true);
      return { data: { url: "https://example.test/" + provider } };
    },
    exchangeCodeForSession: async (code) => {
      calls.push(code);
      return { data: {} };
    },
  };
  const client = cloudLogin(service, true, browser);
  for (const provider of ["google", "apple"]) {
    await client.start(provider);
    await Promise.all([
      client.resume(redirect + "?code=single"),
      client.resume(redirect + "?code=single"),
    ]);
  }
  assert.deepEqual(calls, [
    "https://example.test/google",
    "single",
    "closed",
    "https://example.test/apple",
    "single",
    "closed",
  ]);
  for (const url of [
    "https://auth/callback?code=bad",
    redirect + "?code=a&code=b",
    redirect + "#access_token=test",
    redirect + "/extra?code=x",
  ])
    assert.equal(callbackCode(url), null);
  assert.throws(() => callbackCode(redirect + "?error=cancelled"));
});
test("OTP creates a new user or signs in an existing one and propagates verification errors", async () => {
  const calls = [];
  const client = cloudLogin({
    signInWithOtp: async (o) => {
      calls.push(o);
      return { data: {} };
    },
    verifyOtp: async (o) => {
      calls.push(o);
      if (o.token === "111111") return { error: Error("Expired") };
      return { data: {} };
    },
  });
  for (const value of ["+12025550119", "sample@example.test"]) {
    const data = identity(value);
    await client.send(data);
    assert.equal(calls.at(-1).options.shouldCreateUser, true);
    await client.verify(data, "123456");
    assert.equal(calls.at(-1).type, data.email ? "email" : "sms");
    await assert.rejects(client.verify(data, "111111"), /Expired/);
    assert.throws(() => client.verify(data, "bad"));
  }
});
