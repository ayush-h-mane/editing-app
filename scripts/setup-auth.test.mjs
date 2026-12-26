import test from "node:test";
import assert from "node:assert/strict";
import { provision } from "./setup-auth.mjs";

const env = {
  SUPABASE_PROJECT_REF: "a".repeat(20),
  VITE_SUPABASE_URL: "https://" + "a".repeat(20) + ".supabase.co",
  VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  SUPABASE_ACCESS_TOKEN: "unit-test",
  GOOGLE_CLIENT_ID: "test.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: "test-only",
  APPLE_SERVICES_ID: "example.test",
  APPLE_CLIENT_SECRET: "test.only.placeholder",
  TWILIO_ACCOUNT_SID: "AC" + "0".repeat(32),
  TWILIO_MESSAGING_SERVICE_SID: "MG" + "0".repeat(32),
  TWILIO_AUTH_TOKEN: "test-only",
};
test("refuse incomplete credentials and unrelated projects before writing", async () => {
  await assert.rejects(
    provision({ ...env, APPLE_CLIENT_SECRET: "" }, assert.fail, true),
    /APPLE_CLIENT_SECRET/,
  );
  await assert.rejects(
    provision(
      env,
      async (_, opts) => {
        assert.equal(opts.method, undefined);
        return Response.json({ name: "unrelated" });
      },
      true,
    ),
    /dedicated/,
  );
});
test("configuration defaults to dry run and uses separate public readiness credentials", async () => {
  const calls = [];
  const send = async (url, opts) => {
    calls.push(String(url));
    assert.equal(opts.redirect, "error");
    if (opts.method === "PATCH") {
      const settings = JSON.parse(opts.body);
      assert.equal(settings.sms_autoconfirm, false);
      assert.equal(settings.external_apple_enabled, true);
      assert.equal(settings.external_google_enabled, true);
      assert.equal(settings.external_phone_enabled, true);
      assert.match(
        settings.uri_allow_list,
        /editing-app\/,studio.spliceleaf.editor:\/\/auth\/callback$/,
      );
      return Response.json({});
    }
    if (url instanceof URL) {
      assert.equal(opts.headers.Authorization, undefined);
      assert.equal(opts.headers.apikey, env.VITE_SUPABASE_PUBLISHABLE_KEY);
      return Response.json({
        external: { google: true, apple: true, phone: true },
        disable_signup: false,
      });
    }
    return Response.json({ name: "spliceleaf" });
  };
  assert.equal((await provision(env, send)).dryRun, true);
  assert.equal(calls.length, 1);
  assert.deepEqual(await provision(env, send, true), {
    google: true,
    apple: true,
    phone: true,
    signup: true,
  });
  assert.equal(calls.length, 4);
});
