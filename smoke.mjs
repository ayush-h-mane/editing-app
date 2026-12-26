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
  p.setDefaultTimeout(18000);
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
  await click("back");
  await click("Layers");
  await p.setInputFiles("#overlay", "public/icon192.png");
  const rect = await p.locator("#canvas").boundingBox();
  await p.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await p.mouse.down();
  await p.mouse.move(rect.x + rect.width * 0.61, rect.y + rect.height / 2, {
    steps: 4,
  });
  await p.mouse.up();
  assert.equal(await p.locator("[data-control=x]").inputValue(), "61");
  await click("setKey");
  await p.locator("#localTime").press("End");
  await p.locator("[data-control=x]").press("ArrowRight");
  assert.equal(await p.locator("[data-jump]").count(), 2);
  await p.selectOption("[data-setting=mask]", "Circle");
  await click("Text");
  await p.setInputFiles("#captions", {
    name: "sample.vtt",
    mimeType: "text/vtt",
    buffer: Buffer.from("WEBVTT\n\n00:00.000 --> 00:01.500\nCaption"),
  });
  await p.waitForSelector('[data-text="1"]');
  const subtitleDownload = p.waitForEvent("download");
  await click("srt");
  assert.equal((await subtitleDownload).suggestedFilename(), "captions.srt");
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const wav = Buffer.alloc(32044);
  wav.write("RIFF");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(32000, 40);
  for (let n = 4000; n < 4200; n++)
    wav.writeInt16LE(n % 2 ? 15000 : -15000, 44 + n * 2);
  await p.setInputFiles("#file", {
    name: "transient.wav",
    mimeType: "audio/wav",
    buffer: wav,
  });
  await click("Audio");
  await click("scanAudio");
  await p.waitForSelector("#wave");
  await p.locator("[data-key=duck]").press("End");
  assert.equal(await p.inputValue("[data-key=duckThreshold]"), "-36");
  await p.locator("[data-key=duckThreshold]").press("ArrowUp");
  assert.equal(await p.inputValue("[data-key=duckThreshold]"), "-35");
  await p.locator("[data-mix=bass]").press("ArrowRight");
  await click("Color");
  await p.locator("[data-key=warmth]").press("ArrowRight");
  await click("copyGrade");
  const still = p.waitForEvent("download");
  await click("still");
  assert((await still).suggestedFilename().endsWith(".png"));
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
  await click("Audio");
  await click("silence");
  await p.waitForSelector("#keepSpeech");
  await p.selectOption("#gap", "0.35");
  console.log("Pause analysis", await p.innerText("#status"));
  assert(await p.locator("#keepSpeech").isEnabled());
  const beforeTrim = await p.innerText("#length");
  await click("keepSpeech");
  assert.notEqual(await p.innerText("#length"), beforeTrim);
  await click("undo");
  assert.equal(await p.innerText("#length"), beforeTrim);
  await click("magic");
  await click("analyze");
  await p.waitForSelector("#apply", { timeout: 35000 });
  console.log(await p.innerText("dialog"));
  const shotCount = await p.locator("[data-pick]:checked").count();
  assert(shotCount > 0);
  await click("apply");
  assert.equal(await p.locator(".video .clip").count(), shotCount);
  await click("Layers");
  await click("trackMotion");
  await p.waitForFunction(() => !!document.getElementById("target")?.onclick);
  const target = await p.locator("#target").boundingBox();
  await p.mouse.click(
    target.x + target.width * 0.65,
    target.y + target.height * 0.51,
  );
  await p.waitForSelector("dialog", { state: "hidden", timeout: 30000 });
  console.log(await p.textContent("#toast"));
  assert((await p.locator("[data-jump]").count()) > 2);
  console.log("tracked", await p.locator("[data-jump]").count(), "keys");
  await p.setInputFiles("#overlay", {
    name: "top.webm",
    mimeType: "video/webm",
    buffer: await data.readFile(file),
  });
  await p.waitForSelector('[data-pick="1"]');
  await click("export");
  await p.selectOption("#fps", "24");
  await click("render");
  await p.waitForSelector("#download", { timeout: 15000 });
  console.log(await p.innerText("dialog"));
  const mp4 = p.waitForEvent("download");
  await click("download");
  const out = await mp4;
  assert(out.suggestedFilename().endsWith(".mp4"));
  await click("close");
  await click("Media");
  await p.setInputFiles("#file", {
    name: "roundtrip.mp4",
    mimeType: "video/mp4",
    buffer: await data.readFile(await out.path()),
  });
  await p.waitForFunction(() =>
    document.querySelector(".video")?.textContent.includes("roundtrip.mp4"),
  );
  await click("load");
  const projectDownload = p.waitForEvent("download", { timeout: 5000 });
  await click("archive");
  const project = await projectDownload;
  assert(project.suggestedFilename().endsWith(".leaf"));
  await click("close");
  await click("remove");
  assert.equal(await p.locator(".video .clip").count(), shotCount);
  await click("load");
  await p.setInputFiles("dialog[open] #restoreProject", await project.path());
  await p.waitForSelector("dialog:not([open])", { state: "attached" });
  assert.equal(await p.locator(".video .clip").count(), shotCount + 1);
  assert.equal(await p.locator(".overlayTrack").count(), 2);
  await click("undo");
  assert.equal(await p.locator(".video .clip").count(), shotCount);
  await click("load");
  await click("draft0");
  await p.waitForSelector("dialog:not([open])", { state: "attached" });
  await p.setViewportSize({ width: 390, height: 844 });
  if (await p.locator("#fold").isVisible()) await click("fold");
  assert.equal(await p.locator(".overlayTrack").count(), 1);
  await click("Layers");
  assert.equal(await p.locator("[data-jump]").count(), 2);
  await click("Color");
  await p.click('[data-look="2"]');
  await click("fold");
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log("mobile layout and draft reload ok");
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await b?.close();
  await server.close?.();
}
