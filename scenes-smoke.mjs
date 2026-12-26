import { chromium, devices } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const live = process.argv.includes("--live");
const server = live
  ? null
  : await preview({
      preview: { host: "127.0.0.1", port: 4265, strictPort: true },
    });
const url = live
  ? "https://ayush-h-mane.github.io/editing-app/"
  : "http://127.0.0.1:4265/";
let desktop, mobile;
try {
  desktop = await chromium.launch({
    channel: "chrome",
    args: ["--disable-gpu"],
  });
  const a = await desktop.newPage({ serviceWorkers: "block" });
  const file = "fixtures/three-shots.mp4";
  async function exercise(p, small) {
    const errors = [];
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 100));
    });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
    await p.click("#guest");
    await p.setInputFiles("#file", file);
    await p.waitForFunction(() =>
      document.querySelector(".video")?.textContent.includes("three-shots."),
    );
    const duration = await p.textContent("#length");
    console.log("Test duration", duration);
    await p.click('[id="AI Cut"]');
    await p.evaluate(() => {
      document.getElementById("scenes").click();
      document.getElementById("stopScan").click();
    });
    assert.equal(await p.locator(".clip").count(), 1);
    await p.click("#scenes");
    await p.waitForSelector("#splitScenes");
    const choices = p.locator("[data-shot]");
    console.log(
      small ? "Mobile Chrome" : "Chrome",
      await p.innerText("#shots"),
    );
    assert.equal(await choices.count(), 2);
    assert.equal(await p.locator("#shots img").count(), 4);
    await choices.first().uncheck();
    await p.selectOption("#sensitivity", ".14");
    assert.equal(await choices.first().isChecked(), false);
    await p.click("#splitScenes");
    assert.equal(await p.locator(".clip").count(), 2);
    assert.equal(await p.textContent("#length"), duration);
    await p.click("#Transitions");
    await p.click('[data-join="1"]');
    await p.selectOption("#curve", "Linear");
    await p.waitForFunction(
      () => {
        const [r, g, b] = document
          .getElementById("canvas")
          .getContext("2d")
          .getImageData(120, 120, 1, 1).data;
        return r < 25 && g > 93 && b > 93 && Math.abs(g - b) < 30;
      },
      null,
      { timeout: 8000 },
    );
    console.log("Same-source blue/green dissolve midpoint passed");
    await p.click("#undo");
    await p.click("#undo");
    await p.click("#undo");
    assert.equal(await p.locator(".clip").count(), 1);
    await p.click('[id="AI Cut"]');
    await p.selectOption("#priority", "Action");
    await p.click("#analyze");
    await p.waitForSelector("#apply");
    const picks = p.locator("[data-pick]");
    assert((await picks.count()) >= 2);
    assert((await p.innerText("dialog")).includes("3 scenes"));
    const first = picks.first().locator("..");
    await first.getByRole("button", { name: "Move shot later" }).click();
    assert.equal(await first.evaluate((el) => el.style.order), "1");
    await first.getByRole("button", { name: "Move shot earlier" }).click();
    assert.equal(await first.evaluate((el) => el.style.order), "0");
    await p.check("#hook");
    await p.selectOption("#autoTransition", "Zoom");
    await p.click("#audition");
    await p.waitForSelector("#reviewFrame:visible");
    await p.click("#audition");
    assert.equal(await p.textContent("#length"), duration);
    await picks.first().uncheck();
    const remaining = (await picks.count()) - 1;
    await p.click("#apply");
    assert.equal(await p.locator(".clip").count(), remaining);
    assert.notEqual(await p.textContent("#length"), duration);
    await p.click("#undo");
    assert.equal(await p.textContent("#length"), duration);
    assert.deepEqual(errors, []);
    console.log("Cancellation, preview, exclusion, timing and undo passed");
  }
  await exercise(a, false);
  mobile = await chromium.launch({ channel: "chrome" });
  const b = await mobile.newPage({
    ...devices["iPhone 13"],
    serviceWorkers: "block",
  });
  await exercise(b, true);
} finally {
  await mobile?.close();
  await desktop?.close();
  await server?.close();
}
