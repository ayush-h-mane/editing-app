import test from "node:test";
import assert from "node:assert/strict";
import { curve, inspectAudio } from "./finish.js";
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
