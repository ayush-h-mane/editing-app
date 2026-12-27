import { chromium, webkit, devices } from "playwright";
import assert from "node:assert/strict";
import { preview } from "vite";
const live = process.argv.includes("--live");
const server = live
  ? null
  : await preview({
      preview: { host: "127.0.0.1", port: 4270, strictPort: true },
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
        : "http://127.0.0.1:4270/",
      { waitUntil: "domcontentloaded", timeout: 60000 },
    );
    const click = (id) => p.click('[id="' + id + '"]');
    const choose = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    await click("guest");

    await click("Text");
    await click("addText");
    await click("Captions");
    await p.setInputFiles("#captions", {
      name: "spoken.srt",
      mimeType: "text/plain",
      buffer: Buffer.from(
        "1\n00:00:01,000 --> 00:00:02,000\nAlpha starts\n\n2\n00:00:03,000 --> 00:00:04,000\nSkip this\n\n3\n00:00:06,000 --> 00:00:07,500\nAlpha ends",
      ),
    });
    await p.fill("#cueBody", "Alpha begins");
    await click("saveCue");
    await p.locator("#cueBody").evaluate((e) => e.setSelectionRange(5, 5));
    await click("splitCue");
    assert.equal(await p.locator(".cueRow").count(), 4);
    await click("mergeCue");
    assert.equal(await p.inputValue("#cueBody"), "Alpha begins");
    await p.fill("#delayCues", "0.2");
    await click("shiftCues");
    assert.equal(await p.inputValue("#cueIn"), "1.2");
    await p.selectOption("#cueStyle", "Highlight");
    await click("styleCues");
    await p.fill("#findCue", "alpha");
    await click("suggestLines");
    await click("makeCut");
    assert.match(await p.innerText("#cutSummary"), /2 sections.*2\.50 s/);
    await p.selectOption("#padding", ".1");
    assert.match(await p.innerText("#cutSummary"), /2\.90 s/);
    await p.selectOption("#padding", "0");
    await click("commitCut");
    assert.equal(await p.locator(".cueRow").count(), 2);
    if (!mobile) {
      for (const id of ["cueVtt", "cueSrt"]) {
        const dl = p.waitForEvent("download");
        await click(id);
        const text = await (
          await import("node:fs/promises")
        ).readFile(await (await dl).path(), "utf8");
        assert.equal(text.startsWith("WEBVTT"), id === "cueVtt");
        assert.equal(text.split("-->").length, 3);
        assert.match(text, /Alpha begins/);
        assert.match(text, /Alpha ends/);
        assert.doesNotMatch(text, /Skip this/);
      }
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
          width: 480,
          height: 270,
        }).getContext("2d");
        const result = [];
        for (const t of [0.2, 1, 1.8]) {
          await new Promise((yes) => {
            video.onseeked = yes;
            video.currentTime = t;
          });
          g.drawImage(video, 0, 0, 480, 270);

          const pixels = g.getImageData(0, 180, 480, 90).data;
          let green = 0;
          for (let i = 0; i < pixels.length; i += 4)
            if (pixels[i] > 130 && pixels[i + 1] > 190 && pixels[i + 2] < 145)
              green++;
          result.push(green);
        }
        return result;
      }, buffer.toString("base64"));
      console.log("Highlight pixels", samples);
      assert(samples.every((n) => n > 5));
    }
    await click("undo");
    assert.equal(await p.locator(".cueRow").count(), 3);
    assert.deepEqual(errors, []);
    console.log(
      mobile ? "WebKit mobile" : "Desktop Chrome",
      "Transcript editing and undo passed",
    );
  } finally {
    await browser.close();
  }
}
await server?.close();
