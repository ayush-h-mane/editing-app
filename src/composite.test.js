import test from "node:test";
import assert from "node:assert/strict";
import {
  pose,
  keyAt,
  knockout,
  strength,
  subtitles,
  parseCaptions,
} from "./composite.js";
test("keyframes support hold, linear, smooth and replacement", () => {
  const l = { keys: [], x: 0, volume: 1 };
  keyAt(l, 0);
  keyAt(l, 4, { x: 100, volume: 0 });
  assert.equal(pose(l, 1).x, 25);
  assert.equal(pose(l, 2).volume, 0.5);
  l.ease = "Smooth";
  assert.equal(pose(l, 1).x, 15.625);
  l.ease = "Hold";
  assert.equal(pose(l, 1).x, 0);
  keyAt(l, 4, { x: 55 });
  assert.equal(l.keys.length, 2);
  assert.equal(pose(l, 9).x, 55);
});
test("keying preserves non-green pixels and audio fades at both boundaries", () => {
  const data = new Uint8ClampedArray([0, 255, 0, 255, 255, 0, 0, 255]);
  knockout(data, "#00ff00", 60);
  assert.equal(data[3], 0);
  assert.equal(data[7], 255);
  for (let time of [0.5, 3.5])
    assert.equal(strength({ fade: 1, length: 4 }, time), 0.5);
});
test("multiline VTT to SRT and back", () => {
  const a = parseCaptions(
    "WEBVTT\n\n00:01.205 --> 00:03.456 align:center\nOne\nTwo",
  );
  assert.equal(a[0].body, "One\nTwo");
  assert.deepEqual(parseCaptions(subtitles(a)), a);
});
