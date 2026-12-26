import { test } from "node:test";
import assert from "node:assert/strict";
import { cloudLogin, identity, callbackCode, redirect } from "./providers.js";
test("Google SDK binds identity to a fresh nonce and never launches browser OAuth", async () => {
  let sent;
  const google = {
    authorize: async ({ nonce }) => {
      sent = nonce;
      return { token: "google-example" };
    },
  };
  const auth = {
    signInWithIdToken: async (credentials) => {
      assert.match(sent, /^[a-f0-9]{64}$/);
      assert.deepEqual(credentials, {
        provider: "google",
        token: "google-example",
        nonce: sent,
      });
      return { data: { session: { user: { id: "example" } } } };
    },
  };
  const client = cloudLogin(
    auth,
    true,
    { open: assert.fail },
    { authorize: assert.fail },
    google,
  );
  assert.equal(await client.start("google"), true);
  const first = sent;
  assert.equal(await client.start("google"), true);
  assert.notEqual(sent, first);
  google.authorize = async () => ({ token: "" });
  await assert.rejects(
    client.start("google"),
    /Google returned no identity token/,
  );
});
test("native Apple login binds each token to the original nonce and requires a session", async () => {
  let nonce,
    response = { data: { session: { user: { id: "abc" } } } };
  const used = new Set();
  const client = cloudLogin(
    {
      signInWithIdToken: async (input) => {
        assert.deepEqual(input, {
          provider: "apple",
          token: "test-token",
          nonce,
        });
        return response;
      },
    },
    true,
    { open: assert.fail },
    {
      authorize: async (input) => {
        nonce = input.nonce;
        assert.match(nonce, /^[a-f0-9]{64}$/);
        assert.ok(!used.has(nonce));
        used.add(nonce);
        return { token: "test-token" };
      },
    },
  );
  assert.equal(await client.start("apple"), true);
  response = { data: {} };
  await assert.rejects(client.start("apple"), /session/);
  response = { error: Error("Rejected by server") };
  await assert.rejects(client.start("apple"), /Rejected/);
  assert.equal(used.size, 3);
});
test("cancelled and empty Apple credentials never reach the token exchange", async () => {
  let attempts = 0;
  const client = cloudLogin({ signInWithIdToken: assert.fail }, true, null, {
    authorize: async () => {
      if (!attempts++) throw Error("Cancelled");
      return {};
    },
  });
  await assert.rejects(client.start("apple"), /Cancelled/);
  await assert.rejects(client.start("apple"), /identity token/);
});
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
