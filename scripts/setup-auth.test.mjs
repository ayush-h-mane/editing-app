import test from "node:test";
import assert from "node:assert/strict";
import { provision } from "./setup-auth.mjs";
import { readyFor, providerList } from "../src/providers.js";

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
test("single provider setup leaves the other providers untouched", async () => {
  for (const name of ["google", "apple", "phone"]) {
    const cfg = { ...env, VITE_AUTH_PROVIDERS: name };
    if (name !== "apple") delete cfg.APPLE_CLIENT_SECRET;
    if (name !== "google") delete cfg.GOOGLE_CLIENT_ID;
    if (name !== "phone") delete cfg.TWILIO_ACCOUNT_SID;
    const flags = await provision(
      cfg,
      async (url, opts) => {
        if (opts.method === "PATCH") {
          const patch = JSON.parse(opts.body);
          assert.deepEqual(
            Object.keys(patch).filter(
              (key) => key.startsWith("external_") && key.endsWith("_enabled"),
            ),
            ["external_" + name + "_enabled"],
          );
          assert.equal("sms_twilio_auth_token" in patch, name === "phone");
          return Response.json({});
        }
        if (url instanceof URL)
          return Response.json({
            external: { [name]: true },
            disable_signup: false,
          });
        return Response.json({ name: "spliceleaf" });
      },
      true,
    );
    assert.equal(readyFor(cfg, flags), true);
    assert.equal(readyFor(env, flags), false);
    assert.equal(readyFor(cfg, { ...flags, signup: false }), false);
  }
  assert.throws(() => providerList("apple,unknown"));
});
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
      assert.equal(
        settings.external_apple_additional_client_ids,
        "studio.spliceleaf.editor",
      );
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
  assert.deepEqual(
    await provision({ ...env, IOS_NATIVE_APPLE: "true" }, send, true),
    {
      google: true,
      apple: true,
      phone: true,
      signup: true,
    },
  );
  assert.equal(calls.length, 4);
});
