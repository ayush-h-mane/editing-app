import test from "node:test";
import assert from "node:assert/strict";
import { check, checkRoutes } from "./check-auth.mjs";
test("provider checks inspect both clients without following redirects or sending SMS", async () => {
  const challenges = new Set();
  const probe = async (url, opts) => {
    assert.equal(url.origin, config.VITE_SUPABASE_URL);
    if (url.pathname === "/auth/v1/settings")
      return Response.json({
        external: { google: true, apple: true, phone: true },
        disable_signup: false,
      });
    assert.equal(url.pathname, "/auth/v1/authorize");
    assert.equal(opts.redirect, "manual");
    assert.equal(url.searchParams.get("code_challenge_method"), "s256");
    challenges.add(url.searchParams.get("code_challenge"));
    const provider = url.searchParams.get("provider");
    assert(["google", "apple"].includes(provider));
    const dest = new URL(
      provider === "google"
        ? "https://accounts.google.com/o/oauth2/v2/auth"
        : "https://appleid.apple.com/auth/authorize",
    );
    dest.search = new URLSearchParams({
      client_id: "example",
      state: "random",
      redirect_uri: config.VITE_SUPABASE_URL + "/auth/v1/callback",
    });
    return Response.redirect(dest);
  };
  assert.equal((await checkRoutes(config, probe)).length, 4);
  assert.equal(challenges.size, 4);
  await assert.rejects(
    checkRoutes(config, (url, opts) =>
      url.pathname.endsWith("settings")
        ? probe(url, opts)
        : Response.redirect("https://other.example/"),
    ),
    /unexpected/,
  );
});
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
