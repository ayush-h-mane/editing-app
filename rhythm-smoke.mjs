import { chromium, webkit, devices } from "playwright";
import assert from "node:assert/strict";
import { preview } from "vite";
const live = process.argv.includes("--live");
const server = live
  ? null
  : await preview({
      preview: { host: "127.0.0.1", port: 4273, strictPort: true },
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
        : "http://127.0.0.1:4273/",
      { waitUntil: "domcontentloaded", timeout: 60000 },
    );
    const click = (id) => p.click('[id="' + id + '"]');
    const choose = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    await click("guest");
    await click("Clip");
    await p
      .locator("details")
      .filter({ has: p.locator("#clipSeconds") })
      .locator("summary")
      .click();
    await p.fill("#clipSeconds", "6");
    await click("fitSeconds");
    assert.match(await p.innerText("#length"), /00:06:00/);
    await click("undo");
    await click("AI Cut");
    await click("analyze");
    await p.waitForSelector("#apply");
    await p.selectOption("#rhythm", "Accelerate");
    await p.selectOption("#autoTransition", "Luma fade");
    await p.fill("#fitCut", "0.1");
    assert(await p.isDisabled("#apply"));
    assert(await p.isDisabled("#audition"));
    await p.fill("#fitCut", "4");
    assert.match(await p.innerText("#apply"), /4.0 s/);
    await click("audition");
    await p.waitForSelector("#reviewFrame:visible");
    await click("audition");
    await click("apply");
    const length = await p.innerText("#length");
    assert.match(length, /00:04:00/);
    await click("Effects");
    await p.click('[data-style="39"]');
    await click("Filters");
    await p.click('[data-style="33"]');
    await click("Animate");
    await p.click('[data-style="30"]');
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
      assert(buffer.length > 5000);
      const seconds = await p.evaluate(async (b) => {
        const v = document.createElement("video");
        v.src = "data:video/mp4;base64," + b;
        await new Promise((yes, no) => {
          v.onloadeddata = yes;
          v.onerror = no;
        });
        return v.duration;
      }, buffer.toString("base64"));
      assert(Math.abs(seconds - 4) < 0.25);
      console.log("MP4 seconds", seconds, length);
    }
    const png = await p
      .locator("#canvas")
      .evaluate((canvas) => canvas.toDataURL().split(",")[1]);
    await p.goto(p.url(), { waitUntil: "domcontentloaded" });
    await p.waitForSelector("#canvas");
    await p.setInputFiles(
      "#file",
      ["repeat1.png", "repeat2.png"].map((name) => ({
        name,
        mimeType: "image/png",
        buffer: Buffer.from(png, "base64"),
      })),
    );
    await p.waitForFunction(
      () => document.querySelectorAll(".clip").length === 2,
    );
    await click("AI Cut");
    await click("analyze");
    await p.waitForSelector("#skipRepeats");
    const checked = () => p.locator("[data-pick]:checked").count();
    const before = await checked();
    assert(before >= 2);
    await click("skipRepeats");
    assert.equal(await checked(), 1);
    await click("skipRepeats");
    assert.equal(await checked(), before);
    assert.deepEqual(errors, []);
    console.log(
      mobile ? "WebKit mobile" : "Desktop Chrome",
      "Clip retiming, fitted cuts and repeat selection passed",
    );
  } finally {
    await browser.close();
  }
}
await server?.close();
