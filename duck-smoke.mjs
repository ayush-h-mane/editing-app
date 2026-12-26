import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { preview } from "vite";

// Separate steady test frequencies allow measurement after the WebM codec.
function signal(hz, start, end) {
  const rate = 16000,
    n = 12 * rate,
    wav = Buffer.alloc(44 + 2 * n);
  wav.write("RIFF");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(2 * rate, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(n * 2, 40);
  for (let i = start * rate; i < end * rate; i++)
    wav.writeInt16LE(
      Math.round(7000 * Math.sin((2 * Math.PI * hz * i) / rate)),
      44 + i * 2,
    );
  return { name: hz + ".wav", mimeType: "audio/wav", buffer: wav };
}
const server = await preview({
  preview: { host: "127.0.0.1", port: 4262, strictPort: true },
});
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"],
  });
  const p = await browser.newPage({ serviceWorkers: "block" });
  const click = (id) => p.click("#" + id);
  await p.goto("http://127.0.0.1:4262/");
  await click("guest");
  await p.setInputFiles("#file", signal(400, 0, 12));
  await click("Audio");
  await p.locator("[data-key=duck]").press("End");
  await click("Layers");
  await p.setInputFiles("#overlay", signal(1200, 3, 7));
  await p.waitForSelector(".overlayTrack");
  await click("export");
  await p.selectOption("#size", "480");
  await p.selectOption("#format", "video/webm");
  await click("render");
  await p.waitForSelector("#download");
  const dl = p.waitForEvent("download");
  await click("download");
  const bytes = await readFile(await (await dl).path());
  const levels = await p.evaluate(async (data) => {
    const context = new OfflineAudioContext(1, 1, 16000);
    const audio = await context.decodeAudioData(
      Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer,
    );
    const samples = audio.getChannelData(0);
    function measure(hz, t) {
      let x = 0,
        y = 0;
      for (let i = t * 16000; i < (t + 1) * 16000; i++) {
        const angle = (2 * Math.PI * hz * i) / 16000;
        x += samples[i] * Math.cos(angle);
        y += samples[i] * Math.sin(angle);
      }
      return Math.hypot(x, y) / 8000;
    }
    return {
      before: measure(400, 1),
      during: measure(400, 5),
      after: measure(400, 9),
      foreground: measure(1200, 5),
    };
  }, bytes.toString("base64"));
  console.log(levels);
  assert(levels.before > 0.02 && levels.foreground > 0.02);
  assert(levels.during < levels.before * 0.15);
  assert(levels.after > levels.before * 0.8);
} finally {
  await browser?.close();
  await server.close();
}
