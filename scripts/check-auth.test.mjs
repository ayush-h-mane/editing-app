import test from "node:test";
import assert from "node:assert/strict";
import { check } from "./check-auth.mjs";
const config = {
  VITE_SUPABASE_URL: "https://example.supabase.co",
  VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_example",
};
test("readiness rejects missing configuration, untrusted endpoints and privileged keys before network access", async () => {
  for (const c of [
    {},
    { ...config, VITE_SUPABASE_URL: "https://example.supabase.co.fake.test" },
    { ...config, VITE_SUPABASE_PUBLISHABLE_KEY: "sb_secret_fake" },
  ]) {
    let contacted = false;
    await assert.rejects(
      check(c, () => {
        contacted = true;
      }),
    );
    assert.equal(contacted, false);
  }
});
test("readiness treats missing flags and disabled registration as unavailable", async () => {
  const a = await check(config, async (url, options) => {
    assert.equal(url.pathname, "/auth/v1/settings");
    assert.equal(options.redirect, "error");
    return Response.json({
      external: { google: true, apple: false },
      disable_signup: true,
    });
  });
  assert.deepEqual(a, {
    google: true,
    apple: false,
    phone: false,
    signup: false,
  });
});
