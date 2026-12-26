import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const live = process.argv.includes("--live");
const server = live
  ? null
  : await preview({
      preview: { host: "127.0.0.1", port: 4266, strictPort: true },
    });
const url = live
  ? "https://ayush-h-mane.github.io/editing-app/"
  : "http://127.0.0.1:4266/";

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--disable-gpu"],
});
try {
  const p = await browser.newPage({ serviceWorkers: "block" });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  const click = (id) => p.click('[id="' + id + '"]');
  await click("guest");
  await p.setInputFiles("#file", "fixtures/three-shots.mp4");
  await p.waitForFunction(() =>
    document.querySelector(".video").textContent.includes("three-shots"),
  );
  await click("AI Cut");
  await click("scenes");
  await click("splitScenes");
  await click("Transitions");
  assert.equal(await p.locator("[data-join]").count(), 25);
  await p.click('[data-join="1"]');
  await p.selectOption("#curve", "Linear");
  await click("everyJoin");
  assert.equal(
    await p.locator(".clip").filter({ hasText: "Dissolve" }).count(),
    2,
  );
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
  const frames = await p.evaluate(async (b64) => {
    const v = document.createElement("video");
    v.src = "data:video/mp4;base64," + b64;
    await new Promise((resolve, reject) => {
      v.onloadeddata = resolve;
      v.onerror = reject;
    });
    const g = document.createElement("canvas").getContext("2d");
    const out = [];
    for (let i = 1; i < 21; i++) {
      await new Promise((resolve) => {
        v.onseeked = resolve;
        v.currentTime = i / 10;
      });
      g.drawImage(v, 0, 0, 30, 30);
      out.push([...g.getImageData(12, 12, 1, 1).data].slice(0, 3));
    }
    return out;
  }, buffer.toString("base64"));
  console.log(
    "Decoded transitions",
    frames.filter((rgb) => rgb.filter((v) => v > 30).length > 1),
  );
  assert(frames.some(([r, g, b]) => r > 45 && b > 45 && g < 30));
  assert(frames.some(([r, g, b]) => g > 45 && b > 45 && r < 30));
  await click("Effects");
  await p.getByRole("button", { name: "Film grain", exact: true }).click();
  await p.click('[data-slot="1"]');
  await p.getByRole("button", { name: "Rain", exact: true }).click();
  await p.click('[data-slot="0"]');
  assert.equal(
    await p.innerText('[data-style][aria-pressed="true"]'),
    "Film grain",
  );
  await p.click('[data-slot="1"]');
  assert.equal(await p.innerText('[data-style][aria-pressed="true"]'), "Rain");
  await click("Filters");
  assert.equal(await p.locator("[data-style]").count(), 29);
  await p.getByRole("button", { name: "Glacier", exact: true }).click();
  await click("Animate");
  await p.getByRole("button", { name: "Vertigo", exact: true }).click();
  await click("back");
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
    wav.writeInt16LE(n % 12 < 6 ? 15000 : -15000, 44 + n * 2);
  await p.setInputFiles("#file", {
    name: "transient.wav",
    mimeType: "audio/wav",
    buffer: wav,
  });
  await click("Audio");
  await click("scanAudio");
  await p.waitForSelector("#wave");

  await click("AI Cut");
  await p.selectOption("#priority", "Details");
  await click("analyze");
  await p.check("#beatMatch");
  console.log(await p.textContent("#status"));
  assert.match(await p.textContent("#status"), /[1-9] beat matches/);
  await p.selectOption("#autoTransition", "Clock");
  await click("audition");
  await p.waitForSelector("#reviewFrame:visible");
  await click("apply");
  assert((await p.locator(".clip").filter({ hasText: "Clock" }).count()) > 0);
  await click("undo");
  assert.equal(await p.locator(".clip").count(), 3);
  assert.deepEqual(errors, []);
  console.log(
    "Effect stack, filter, animation, beat snap and transition export passed",
  );
} finally {
  await browser.close();
  await server?.close();
}
