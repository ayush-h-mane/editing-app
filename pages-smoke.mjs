import { chromium, webkit, devices } from "playwright";
import assert from "node:assert/strict";

const url = "https://ayush-h-mane.github.io/editing-app/";
const safari = process.argv.includes("--webkit");
const browser = safari
  ? await webkit.launch()
  : await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage(devices["iPhone 13"]);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400)
      console.error(response.status(), response.url());
  });
  assert.equal((await page.goto(url)).status(), 200);
  const manifest = await page.evaluate(async () =>
    (await fetch(document.querySelector('link[rel="manifest"]').href)).json(),
  );
  assert.equal(manifest.display, "standalone");
  assert.equal(new URL(manifest.start_url, url).href, url);
  assert.equal(new URL(manifest.scope, url).href, url);
  await page.locator("#guest").tap();
  await page.locator("#Text").tap();
  await page.locator("#addText").tap();
  console.log("Standalone manifest and touch editing passed");
  await page.evaluate(() =>
    Promise.race([
      navigator.serviceWorker.ready.then((r) => r.scope),
      new Promise((_, reject) =>
        setTimeout(() => reject(Error("Worker timeout")), 180000),
      ),
    ]),
  );
  await page.reload();
  assert.equal(
    await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL),
    url + "sw.js",
  );
  await page.context().setOffline(true);
  await page.reload();
  await page.locator("#Text").tap();
  await page.locator("#addText").tap();
  for (const file of ["face.tflite", "speech/config.json", "icon192.png"]) {
    assert.ok(
      await page.evaluate(async (path) => (await fetch(path)).ok, file),
    );
  }
  assert.deepEqual(errors, []);
  console.log("Offline reload, touch editing and cached assets passed");
} finally {
  await browser.close();
}
