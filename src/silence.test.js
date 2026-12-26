import test from "node:test";
import assert from "node:assert/strict";
import { speechCuts } from "./silence.js";
const clip = { start: 1, end: 5, speed: 2, grade: { exposure: 1 } };
const right = new Float32Array(6000);
const audio = {
  sampleRate: 1000,
  length: right.length,
  numberOfChannels: 2,
  getChannelData: (i) => (i ? right : new Float32Array(right.length)),
};
test("silence trim respects source bounds, stereo, padding and speed", () => {
  right.fill(1, 0, 800).fill(0.4, 1100, 2000).fill(0.4, 3000, 4200);
  const cuts = speechCuts(clip, audio);
  assert.deepEqual(
    cuts.map((c) => [c.start, c.end, c.speed]),
    [
      [1, 2.12, 2],
      [2.88, 4.32, 2],
    ],
  );
  assert.notEqual(cuts[0].grade, cuts[1].grade);
  assert.deepEqual(speechCuts(clip, audio, -40, 1.2), [clip]);
});
test("quiet clips cannot produce an empty timeline or trim missing audio", () => {
  right.fill(0.001);
  assert.deepEqual(speechCuts(clip, audio), []);
  assert.deepEqual(speechCuts(clip, audio, -65), [clip]);
  assert.throws(
    () => speechCuts(clip, { ...audio, length: 2000 }),
    /entire clip/,
  );
});
