import { createServer } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
process.env.VITE_SUPABASE_URL = "https://studio-test.supabase.co";
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "mock-browser-key";
const only = process.argv[2];
if (only) assert(["google", "apple", "phone"].includes(only));
process.env.VITE_AUTH_PROVIDERS = only || "google,apple,phone";
const server = await createServer({
  server: { host: "127.0.0.1", port: 4238, strictPort: true },
  plugins: [],
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--disable-gpu"],
  });
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(25000);
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  const origin = "http://127.0.0.1:4238";
  const user = {
    id: "tester",
    phone: "+12025550119",
    aud: "authenticated",
    role: "authenticated",
    app_metadata: {},
    user_metadata: {},
  };
  const session = {
    access_token: "test-token",
    refresh_token: "test-refresh",
    user,
    token_type: "bearer",
    expires_in: 3600,
  };
  const calls = [];
  await p.route("https://studio-test.supabase.co/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname.split("/").at(-1);
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204 });
    const body = req.postDataJSON() || {};
    calls.push({ path, body });
    if (path === "authorize") {
      const back = url.searchParams.get("redirect_to");
      assert.equal(back, origin + "/");
      assert(url.searchParams.get("code_challenge"));
      calls.at(-1).provider = url.searchParams.get("provider");
      return route.fulfill({
        status: 302,
        headers: { location: back + "?code=example" },
      });
    }
    if (path === "verify" && body.token === "000000")
      return route.fulfill({ status: 403, json: { message: "Expired code" } });
    return route.fulfill({
      json:
        path === "verify" || path === "token"
          ? session
          : path === "user"
            ? user
            : {},
    });
  });
  const click = (id) => p.locator("#" + id).click();
  await p.goto(origin);
  await p.waitForSelector("#identity");
  for (const name of ["google", "apple"]) {
    assert.equal(
      await p.locator("#" + name).count(),
      !only || only === name ? 1 : 0,
    );
  }
  const sms = !only || only === "phone";
  assert.equal(
    await p.locator("#identity").getAttribute("type"),
    sms ? "text" : "email",
  );
  for (const provider of ["google", "apple"].filter(
    (name) => !only || only === name,
  )) {
    await click(provider);
    await p.waitForFunction(() =>
      Object.keys(localStorage).some((k) => k.endsWith("-auth-token")),
    );
    assert(calls.some((c) => c.provider === provider));
    assert(calls.some((c) => c.path === "token" && c.body.code_verifier));
    await click("login");
    await click("logout");
    await p.waitForSelector("#send");
    console.log(provider, "PKCE test passed");
  }
  if (!sms) {
    await p.fill("#identity", user.phone);
    await click("send");
    await p.waitForFunction(() =>
      document.querySelector("#status").textContent.includes("email address"),
    );
    assert.equal(
      calls.some((c) => c.path === "otp"),
      false,
    );
    assert.deepEqual(errors, []);
    console.log("Hidden SMS provider sent no request");
  } else {
    await p.fill("#identity", "555");
    await click("send");
    await p.waitForFunction(() =>
      document.querySelector("#status")?.textContent.includes("country"),
    );
    await p.fill("#identity", "+1 202 555 0119");
    await click("send");
    await p.fill("#code", "000000");
    await click("verify");
    await p.waitForFunction(() =>
      document.querySelector("#status")?.textContent.includes("Expired"),
    );
    await p.fill("#code", "123456");
    await click("verify");
    await p.waitForSelector("dialog", { state: "hidden" });
    assert(
      calls.some(
        (c) =>
          c.path === "otp" && c.body.phone === user.phone && c.body.create_user,
      ),
    );
    await p.waitForSelector(".clip");
    await click("save");
    await p.waitForTimeout(400);
    console.log(await p.textContent("#toast"));
    await p.waitForFunction(() =>
      document.querySelector("#toast").textContent.includes("Saved"),
    );
    await click("load");
    await p.waitForSelector("#draft0");
    await click("close");
    assert.deepEqual(errors, []);
    console.log(
      "Phone validation, failed and successful OTP and cloud draft list passed",
    );
  }
} finally {
  await browser?.close();
  await server.close();
}
