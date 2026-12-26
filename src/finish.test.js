import test from "node:test";
import assert from "node:assert/strict";
import { curve, inspectAudio, audioPeak, duckGain } from "./finish.js";
test("ducking measures foreground RMS, attacks quickly and releases smoothly", () => {
  assert.equal(audioPeak([0.5, -0.5]), 0.5);
  assert.equal(duckGain(1, 0, -36, 0.2, 0.1), 1);
  assert.equal(duckGain(0, 12, -36, 1, 0.1), 1);
  const low = duckGain(0.2, 12, -36, 1, 0.2);
  assert.ok(low > 0.25 && low < 0.26);
  const rising = duckGain(0, 12, -36, low, 0.2);
  assert.ok(rising > low && rising < 0.7);
  assert.ok(duckGain(0, 12, -36, rising, 3) > 0.99);
});
test("detects isolated attacks and waveform peaks", () => {
  const samples = new Float32Array(2000);
  samples.fill(0.7, 500, 525);
  samples.fill(0.8, 1500, 1525);
  const { beats, peaks } = inspectAudio(samples, 1000);
  assert.deepEqual(beats, [0.5, 1.5]);
  assert.equal(peaks.length, 512);
  assert(Math.max(...peaks) > 0.79);
});
test("neutral curves preserve every byte and exposure clips highlights", () => {
  for (let i = 0; i < 3; i++) assert(curve({}, i).every((n, j) => n === j));
  assert.equal(curve({ exposure: 1 }, 0)[100], 200);
  assert.equal(curve({ exposure: 2 }, 0)[180], 255);
});
