import { chromium, webkit, devices } from "playwright";
import assert from "node:assert/strict";
import { preview } from "vite";
const live = process.argv.includes("--live");
const server = live
  ? null
  : await preview({
      preview: { host: "127.0.0.1", port: 4243, strictPort: true },
    });
for (const mobile of [false, true]) {
  const browser = mobile
    ? await webkit.launch()
    : await chromium.launch({ channel: "chrome", args: ["--disable-gpu"] });
  try {
    const p = await browser.newPage({
      ...(mobile ? devices["iPhone 13"] : {}),
      serviceWorkers: "block",
    });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    p.setDefaultTimeout(15000);
    await p.goto(
      live
        ? "https://ayush-h-mane.github.io/editing-app/"
        : "http://127.0.0.1:4243/",
      { waitUntil: "domcontentloaded", timeout: 60000 },
    );
    const click = (id) => p.click('[id="' + id + '"]');
    const choose = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    await click("guest");
    await click("AI Cut");
    await click("analyze");
    await p.waitForSelector("#apply");

    await p.selectOption("#autoMoves", "Alternate zoom");
    await click("apply");
    await click("Keyframes");
    assert.equal(await p.locator("[data-point]").count(), 2);
    await p.locator("[data-point]").last().click();
    assert.equal(await p.inputValue("#cam-zoom"), "123");
    await click("undo");
    await click("Clip");
    const range = async (selector, value) =>
      p.locator(selector).evaluate((el, v) => {
        el.value = v;
        el.dispatchEvent(new Event("input"));
        el.dispatchEvent(new Event("change"));
      }, value);
    await range("[data-key=end]", 2);
    await click("back");
    await click("Keyframes");
    await click("addPoint");
    await p.selectOption("#cameraCurve", "Linear");
    await range("#cameraTime", 2);
    await range("#cam-alpha", 0);
    assert.equal(await p.locator("[data-point]").count(), 2);
    await range("#cameraTime", 1);
    assert.equal(await p.inputValue("#cam-alpha"), "50");
    await range("#cam-zoom", 150);
    assert.equal(await p.locator("[data-point]").count(), 3);
    await click("removePoint");
    assert.equal(await p.locator("[data-point]").count(), 2);
    await click("undo");
    assert.equal(await p.locator("[data-point]").count(), 3);
    await click("redo");
    if (!mobile) {
      await click("export");
      await p.selectOption("#format", "video/mp4");
      await p.selectOption("#size", "480");
      await click("render");
      await p.waitForSelector("#download");
      const pending = p.waitForEvent("download");
      await click("download");
      const path = await (await pending).path();
      await click("close");
      const buffer = await (await import("node:fs/promises")).readFile(path);
      const samples = await p.evaluate(async (b64) => {
        const video = document.createElement("video");
        video.src = "data:video/mp4;base64," + b64;
        await new Promise((yes, no) => {
          video.onloadeddata = yes;
          video.onerror = no;
        });
        const g = Object.assign(document.createElement("canvas"), {
          width: 160,
          height: 90,
        }).getContext("2d");
        const result = [];
        for (const t of [0.2, 1, 1.8]) {
          await new Promise((yes) => {
            video.onseeked = yes;
            video.currentTime = t;
          });
          g.drawImage(video, 0, 0, 160, 90);
          result.push(
            [4, 45].map((y) => [...g.getImageData(80, y, 1, 1).data]),
          );
        }
        return result;
      }, buffer.toString("base64"));
      console.log("MP4 samples", JSON.stringify(samples));

      const brightness = samples.map(
        (pair) => pair[1][0] + pair[1][1] + pair[1][2],
      );
      assert(
        brightness[0] > brightness[1] * 1.3 &&
          brightness[1] > brightness[2] * 1.6,
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      mobile ? "WebKit mobile" : "Desktop Chrome",
      "AI camera moves, easing, manual keyframes and undo passed",
    );
  } finally {
    await browser.close();
  }
}
await server?.close();
