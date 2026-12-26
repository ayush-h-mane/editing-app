import { chromium, webkit, devices } from "playwright";
import assert from "node:assert/strict";
import { preview } from "vite";
const live = process.argv.includes("--live");
const server = live
  ? null
  : await preview({
      preview: { host: "127.0.0.1", port: 4241, strictPort: true },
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
        : "http://127.0.0.1:4241/",
      { waitUntil: "domcontentloaded", timeout: 60000 },
    );
    const click = (id) => p.click('[id="' + id + '"]');
    const choose = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    await click("guest");
    await click("AI Cut");
    await click("analyze");
    await p.waitForSelector("#apply");
    await click("apply");
    assert((await p.locator(".clip").count()) >= 2);
    await click("undo");
    await click("Filters");
    await choose("Noir");
    await p.locator("[data-key=filterMix]").press("End");
    const pixel = (x, y) =>
      p.evaluate(
        ([x, y]) => {
          const canvas = document.getElementById("canvas");
          return [
            ...canvas
              .getContext("2d")
              .getImageData(x * canvas.width, y * canvas.height, 1, 1).data,
          ];
        },
        [x, y],
      );
    const center = await pixel(0.5, 0.5);
    assert.equal(center[0], center[2]);
    assert(center[0] > 15);
    await click("Effects");
    await choose("Letterbox");
    assert.equal((await pixel(0.5, 0.05))[0], 0);
    await click("undo");
    assert((await pixel(0.5, 0.05))[0] > 0);
    await click("redo");
    await click("Animate");
    await choose("Handheld");
    await p.waitForTimeout(260);
    await click("back");
    await choose("Out");
    await choose("Rise");
    await p.waitForTimeout(180);
    await click("back");
    await choose("In");
    await choose("Bounce");
    await p.waitForTimeout(200);
    await click("back");
    if (!mobile) {
      await click("Clip");
      await p.locator("[data-key=end]").evaluate((el) => {
        el.value = 2;
        el.dispatchEvent(new Event("input"));
        el.dispatchEvent(new Event("change"));
      });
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
        for (const t of [0.14, 1, 1.9]) {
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
      const [top, mid] = samples[1];
      assert(top[0] < 10 && mid[0] > 20 && Math.abs(mid[0] - mid[2]) < 7);
      assert(samples[2][1][0] < 12);
    }
    assert.deepEqual(errors, []);
    console.log(
      mobile ? "WebKit mobile" : "Desktop Chrome",
      "AI demo, filter, effect, undo and motion passed",
    );
  } finally {
    await browser.close();
  }
}
await server?.close();
