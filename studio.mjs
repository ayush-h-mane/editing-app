import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4213, strictPort: true },
});
let b;
try {
  b = await chromium.launch({
    channel: "chrome",
    args: ["--disable-gpu", "--autoplay-policy=no-user-gesture-required"],
  });
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("console", (m) => {
    if (["warning", "error"].includes(m.type()))
      console.log(m.text().slice(0, 260));
  });
  p.on("response", (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url());
  });
  await p.goto("http://127.0.0.1:4213");
  const click = (id) => p.locator("#" + id).click();
  const access = async (id, password = "example-testing-only") => {
    await p.fill("#identity", "user@example.test");
    await p.fill("#password", password);
    await click(id);
  };
  await access("signUp");
  await p.waitForSelector("dialog", { state: "hidden" });
  console.log("signup");
  await click("Nodes");
  await p.selectOption("#kind", "Invert");
  await click("plusNode");
  await p.selectOption("#kind", "Merge");
  await click("plusNode");
  assert.equal(await p.locator(".node").count(), 3);
  await click("fold");
  if (process.argv[2]) {
    await p.setInputFiles("#file", process.argv[2]);
    await p.waitForFunction(() => document.querySelector(".sound"));
    await click("Text");
    await p.selectOption("#speechSource", "Audio");
    await click("autoCaption");
    await p.waitForSelector("dialog", { state: "hidden", timeout: 150000 });
    console.log("caption status", await p.textContent("#toast"));
    const body = await p.locator("textarea").inputValue();
    console.log(body);
    assert.match(body, /video|studio|welcome/i);
    await click("fold");
  }
  await click("save");
  await p.waitForFunction(() =>
    document.getElementById("toast").textContent.includes("Saved"),
  );
  await click("login");
  await click("logout");
  await access("signIn", "incorrect-password");
  await p.waitForFunction(() =>
    document.getElementById("status")?.textContent.includes("match"),
  );
  await access("signIn");
  await p.waitForSelector("dialog", { state: "hidden" });
  await click("load");
  await click("draft0");
  await p.waitForSelector("dialog", { state: "hidden" });
  await click("Nodes");
  assert.equal(await p.locator(".node").count(), 3);
  if (process.argv[2]) assert.equal(await p.locator(".sound").count(), 1);
  assert.deepEqual(errors, []);
  console.log("account lock, unlock and encrypted timeline restored");
} finally {
  await b?.close();
  await server.close();
}
