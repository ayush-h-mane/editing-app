import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4204, strictPort: true },
});
let b;
try {
  b = await chromium.launch({
    channel: "chrome",
    args: ["--disable-gpu", "--autoplay-policy=no-user-gesture-required"],
  });
  const p = await b.newPage({
    viewport: { width: 1280, height: 780 },
    serviceWorkers: "block",
  });
  p.setDefaultTimeout(60000);
  p.on("pageerror", console.error);
  p.on("console", (m) => {
    if (["warning", "error"].includes(m.type()))
      console.log(m.text().slice(0, 200));
  });
  await p.goto("http://127.0.0.1:4204", { waitUntil: "domcontentloaded" });
  const click = (id) => {
    console.log(id);
    return p.locator("#" + id).click();
  };
  await click("guest");
  await click("play");
  await p.waitForTimeout(350);
  await p.locator("#ruler").click({ position: { x: 190, y: 12 } });
  console.log(await p.innerText("#time"));
  await click("cut");
  assert.equal(await p.locator(".clip").count(), 2);

  await click("remove");
  await click("Text");
  await click("addText");
  await p.locator("textarea").fill("Test");
  await click("save");
  await click("undo");
  await click("redo");
  await click("export");
  await p.selectOption("#format", "video/webm");
  await click("render");
  await p.waitForTimeout(3800);
  console.log(
    await p.locator("dialog").innerText(),
    await p.innerText("#time"),
    await p.locator("#toast").textContent(),
  );
  await p.waitForSelector("#download", { timeout: 8000 });
  const download = p.waitForEvent("download");
  await click("download");
  const file = await (await download).path();
  console.log("render ok");
  await click("close");
  await click("Media");
  const data = await import("node:fs/promises");
  await p.setInputFiles("#file", {
    name: "test.webm",
    mimeType: "video/webm",
    buffer: await data.readFile(file),
  });
  await p.waitForFunction(() =>
    document.querySelector(".clip")?.textContent.includes("test.webm"),
  );
  await click("magic");
  await click("analyze");
  await p.waitForSelector("#apply", { timeout: 35000 });
  console.log(await p.innerText("dialog"));
  await click("apply");
  await click("load");
  await click("draft0");
  await p.waitForSelector("dialog:not([open])", { state: "attached" });
  await p.setViewportSize({ width: 390, height: 844 });
  if (await p.locator("#fold").isVisible()) await click("fold");
  await click("Color");
  await p.click('[data-look="2"]');
  await click("fold");
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  console.log("mobile layout and draft reload ok");
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await b?.close();
  await server.close?.();
}
