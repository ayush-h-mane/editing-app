import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const live = process.argv.includes("--live");
const server = live
  ? null
  : await preview({
      preview: { host: "127.0.0.1", port: 4267, strictPort: true },
    });
const url = live
  ? "https://ayush-h-mane.github.io/editing-app/"
  : "http://127.0.0.1:4267/";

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
  await p.setInputFiles("#file", "fixtures/moving-bars.mp4");
  await p.waitForFunction(() =>
    document.querySelector(".video").textContent.includes("moving-bars"),
  );

  if (process.argv.includes("--separate")) {
    // Import independent assets and trim to complementary ranges. This
    // exercises the ordinary two-player path as well as the split-source one.
    const trim = async (key) => {
      await click("Clip");
      await p.locator('[data-key="' + key + '"]').evaluate((el) => {
        el.value = "2";
        el.dispatchEvent(new Event("input"));
        el.dispatchEvent(new Event("change"));
      });
    };
    await trim("end");
    await p.setInputFiles("#file", "fixtures/moving-bars.mp4");
    await p.waitForFunction(
      () => document.querySelectorAll(".clip").length === 2,
    );
    await trim("start");
  } else {
    await p.locator("#ruler").click();
    await click("cut");
  }
  assert.equal(await p.locator(".clip").count(), 2);
  await click("Transitions");
  await p.click('[data-join="1"]');
  await p.selectOption("#curve", "Linear");
  await p.locator("#span").evaluate((e) => {
    e.value = "1";
    e.dispatchEvent(new Event("change"));
  });
  const duration = await p.textContent("#length");
  console.log("Overlap duration", duration);
  assert.match(duration, /00:03:0/);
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

  const result = await p.evaluate(async (b64) => {
    const v = document.createElement("video");
    v.src = "data:video/mp4;base64," + b64;
    await new Promise((resolve, reject) => {
      v.onloadeddata = resolve;
      v.onerror = reject;
    });
    const g = Object.assign(document.createElement("canvas"), {
      width: 320,
      height: 180,
    }).getContext("2d");
    const bars = [];
    for (const t of [1.25, 1.5, 1.75]) {
      await new Promise((resolve) => {
        v.onseeked = resolve;
        v.currentTime = t;
      });
      g.drawImage(v, 0, 0, 320, 180);
      bars.push(
        [0, 1].map((c) => {
          const data = g.getImageData(0, c ? 130 : 50, 320, 1).data;
          let sum = 0,
            n = 0;
          for (let x = 0; x < 320; x++)
            if (data[x * 4 + c] > 20) {
              sum += x;
              n++;
            }
          return n ? sum / n : -1;
        }),
      );
    }
    const ctx = new OfflineAudioContext(1, 1, 16000);
    const samples = (
      await ctx.decodeAudioData(await (await fetch(v.src)).arrayBuffer())
    ).getChannelData(0);
    const levels = [1.25, 1.75].map((t) =>
      [420, 920].map((hz) => {
        let re = 0,
          im = 0;
        for (let i = t * 16000 - 800; i < t * 16000 + 800; i++) {
          re += samples[i] * Math.cos((i * 2 * Math.PI * hz) / 16000);
          im += samples[i] * Math.sin((i * 2 * Math.PI * hz) / 16000);
        }
        return Math.hypot(re, im) / 800;
      }),
    );
    return { bars, levels, length: samples.length, v: v.duration };
  }, buffer.toString("base64"));
  console.log(result);
  for (const c of [0, 1]) {
    assert(result.bars.every((pair) => pair[c] > 0));
    assert(result.bars[2][c] - result.bars[0][c] > 28);
  }
  assert(result.levels[0][0] > result.levels[1][0] * 1.5);
  assert(result.levels[1][1] > result.levels[0][1] * 1.5);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server?.close();
}
