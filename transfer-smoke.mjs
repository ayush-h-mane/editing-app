import assert from "node:assert/strict";
import { chromium, webkit, devices } from "playwright";
import { preview } from "vite";

const live = process.argv.includes("--live");
const server = live
  ? null
  : await preview({
      preview: { host: "127.0.0.1", port: 4257, strictPort: true },
    });
const url = live
  ? "https://ayush-h-mane.github.io/editing-app/"
  : "http://127.0.0.1:4257/";
let desktop, phone;
const errors = [];
async function open(browser, settings = {}) {
  const page = await browser.newPage({ ...settings, serviceWorkers: "block" });
  page.setDefaultTimeout(20000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(url, {
    waitUntil: "domcontentloaded",
    timeout: live ? 60000 : 20000,
  });
  await page.locator("#guest").click();
  return page;
}
try {
  desktop = await chromium.launch({ channel: "chrome" });
  const a = await open(desktop);
  await a.click("#Text");
  await a.click("#addText");
  const caption = "Transfer · 🎬 <title>";
  await a.fill("textarea", caption);
  await a.click("#Layers");
  await a.setInputFiles("#overlay", "public/icon192.png");
  await a.waitForSelector(".overlayTrack");
  await a.click("#setKey");
  await a.click("#Nodes");
  await a.selectOption("#kind", "Invert");
  await a.click("#plusNode");
  await a.click("#Color");
  await a.setInputFiles("#cube", {
    name: "swap.cube",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "LUT_3D_SIZE 2\n0 0 0\n0 0 1\n0 1 0\n0 1 1\n1 0 0\n1 0 1\n1 1 0\n1 1 1",
    ),
  });
  await a.waitForSelector("#clearLut");
  await a.locator("[data-key=lutMix]").press("ArrowLeft");
  await a.click("#Effects");
  await a.getByRole("button", { name: "Rain", exact: true }).click();
  await a.click('[data-slot="1"]');
  await a.getByRole("button", { name: "Glitch", exact: true }).click();
  await a.click("#copy");
  await a.click("#Transitions");
  await a.getByRole("button", { name: "Diagonal", exact: true }).click();
  await a.click("#back");
  await a.selectOption("#curve", "Decelerate");
  await a.click("#load");
  const downloading = a.waitForEvent("download");
  await a.click("#archive");
  const artifact = await downloading;
  const path = await artifact.path();
  phone = await webkit.launch();
  // A stalled database must not prevent file-based project recovery.
  const stalled = await phone.newPage({
    ...devices["iPhone 13"],
    serviceWorkers: "block",
  });
  await stalled.addInitScript(() => {
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (name, ...rest) {
      if (name === "spliceleaf") return {};
      return open.call(this, name, ...rest);
    };
  });
  await stalled.goto(url, { waitUntil: "domcontentloaded" });
  await stalled.click("#guest");
  await stalled.click("#load");
  assert.equal(await stalled.innerText("#draftList"), "Loading drafts…");
  await stalled.setInputFiles("#restoreProject", path);
  await stalled.waitForSelector("dialog", { state: "hidden" });
  assert.equal(await stalled.locator(".overlayTrack").count(), 1);
  await stalled.close();
  console.log("Mobile project recovery passed with stalled draft storage");
  const b = await open(phone, devices["iPhone 13"]);
  await b.click("#load");
  const input = b.locator("dialog[open] #restoreProject");
  await input.setInputFiles({
    name: "broken.leaf",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("LEAF0001"),
  });
  await b.waitForSelector("#status:not(:empty)");
  await b.waitForFunction(() =>
    document.getElementById("status").textContent.includes("Invalid"),
  );
  await input.setInputFiles(path);
  await b.waitForSelector("dialog", { state: "hidden" });
  assert.equal(await b.locator(".overlayTrack").count(), 1);
  await b.click("#Text");
  assert.equal(await b.inputValue("textarea"), caption);
  await b.click("#Layers");
  assert.equal(await b.locator("[data-jump]").count(), 1);
  await b.click("#Nodes");
  assert.equal(await b.locator(".node").count(), 2);
  await b.click("#Color");
  assert.equal(await b.inputValue("[data-key=lutMix]"), "99");
  await b.click("#Effects");
  assert.equal(await b.innerText('[data-style][aria-pressed="true"]'), "Rain");
  await b.click('[data-slot="1"]');
  assert.equal(
    await b.innerText('[data-style][aria-pressed="true"]'),
    "Glitch",
  );
  await b.click("#Transitions");
  assert.equal(
    await b.innerText('[data-join][aria-pressed="true"]'),
    "Diagonal",
  );
  assert.equal(await b.inputValue("#curve"), "Decelerate");
  await b.click("#fold");
  await b.click("#undo");
  assert.equal(await b.locator(".overlayTrack").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Chrome to mobile WebKit passed: invalid file recovery, caption, image, keyframe, node, stacked effects, transition, easing and Undo",
  );
} finally {
  await phone?.close();
  await desktop?.close();
  await server?.close();
}
