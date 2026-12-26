import test from "node:test";
import assert from "node:assert/strict";
import { difference, candidates, segments } from "./scenes.js";
import { total, duration } from "./core.js";
const clip = {
  id: "original",
  start: 5,
  end: 15,
  speed: 2,
  volume: 0.7,
  rotate: 90,
};
test("scene scores separate hard cuts from small changes", () => {
  assert.equal(difference([0, 0, 0, 255], [255, 255, 255, 255]), 1);
  assert(difference([10, 20, 30, 255], [12, 24, 30, 255]) < 0.14);
});
test("strongest cut wins near neighbours and shot length follows speed", () => {
  const frames = [
    { score: 0.8, time: 5.1 },
    { score: 0.4, time: 8 },
    { score: 0.6, time: 8.4 },
    { score: 0.2, time: 11 },
    { score: 0.6, time: 14.9 },
  ];
  assert.deepEqual(
    candidates(frames, clip, 0.3, 0.5).map((f) => f.time),
    [8.4],
  );
  assert.deepEqual(
    candidates(frames, clip, 0.14, 1).map((f) => f.time),
    [8.4, 11],
  );
});
test("splits preserve trim, playback, duration and settings without duplicates", () => {
  const parts = segments(clip, [10, 5, 15, 8, 8, 99]);
  assert.deepEqual(
    parts.map((c) => [c.start, c.end]),
    [
      [5, 8],
      [8, 10],
      [10, 15],
    ],
  );
  assert.equal(total(parts), duration(clip));
  assert.ok(
    parts.every((c) => c.id === clip.id && c.rotate === 90 && c.volume === 0.7),
  );
});
