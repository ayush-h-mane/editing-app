import { chromium, webkit, devices } from "playwright";
import assert from "node:assert/strict";
import { preview } from "vite";
const live = process.argv.includes("--live");
const server = live
  ? null
  : await preview({
      preview: { host: "127.0.0.1", port: 4262, strictPort: true },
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
        : "http://127.0.0.1:4262/",
      { waitUntil: "domcontentloaded", timeout: 60000 },
    );
    const click = (id) => p.click('[id="' + id + '"]');
    const choose = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    await click("guest");
    await click("AI Cut");
    await click("analyze");
    await p.waitForSelector("#apply");

    const first = p.locator("#suggestions details").first();
    await first.locator("summary").click();
    const input = first.locator("input").first();
    const initial = await p.innerText("#apply");
    await input.fill("0.3");
    await input.blur();
    assert.notEqual(await p.innerText("#apply"), initial);
    await input.fill("100");
    await input.blur();
    assert.equal(await input.inputValue(), "0.3");
    await p.selectOption("#flowOrder", "Build energy");
    await p.selectOption("#autoTransition", "Adaptive");
    assert.match(
      await p.innerText("#suggestions"),
      /Wave wipe|Soft sweep|Dissolve|Ribbon slide/,
    );
    await p.selectOption("#flowOrder", "Match colors");
    await click("audition");
    await p.waitForSelector("#reviewFrame:visible");
    await click("audition");
    await click("apply");
    const length = await p.innerText("#length");
    await click("Transitions");
    await p.click('[data-join="26"]');
    await click("Effects");
    await p.click('[data-style="35"]');
    await click("Filters");
    await p.click('[data-style="29"]');
    await click("Animate");
    await p.click('[data-style="26"]');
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
      assert(seconds > 1 && seconds < 8);
      console.log("MP4 seconds", seconds, length);
    }
    await click("undo");
    assert.deepEqual(errors, []);
    console.log(
      mobile ? "WebKit mobile" : "Desktop Chrome",
      "Adaptive cuts, trimming and presets passed",
    );
  } finally {
    await browser.close();
  }
}
await server?.close();
