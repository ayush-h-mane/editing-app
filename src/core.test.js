import test from "node:test";
import assert from "node:assert/strict";
import { split, total, position, plan, pacing } from "./core.js";
test("split respects speed and trim", () => {
  const a = [{ id: 1, start: 2, end: 10, speed: 2 }];
  assert(split(a, 1.5));
  assert.equal(a[0].end, 5);
  assert.equal(a[1].start, 5);
  assert.equal(total(a), 4);
  assert.equal(position(a, 1.5).i, 1);
  assert(!split(a, 0));
  assert(!split(a, 4));
});
test("highlight selection rejects overlap and keeps chronology", () => {
  const c = { id: 1, start: 1, end: 10, speed: 1 };
  const frames = [2, 2.1, 7].map((t) => ({ t, c, order: t, score: t }));
  let result = plan(frames, 6, 3);
  assert.equal(total(result), 6);
  assert(result[0].end <= result[1].start);
  assert(result.every((x) => x.start >= 1 && x.end <= 10));
});

test("automatic highlights shorten short clips and respect playback speed", () => {
  const c = { id: 1, start: 2, end: 8, speed: 2 };
  const { seconds, length } = pacing([c], 0, 3);
  const clips = plan(
    [2.5, 4.5, 6.5].map((t, i) => ({ t, c, score: i, order: i })),
    seconds,
    length,
  );
  assert.equal(clips.length, 3);
  assert(
    clips.every((clip) => clip.speed === 2 && clip.start >= 2 && clip.end <= 8),
  );
  assert(Math.abs(total(clips) - 1.65) < 0.001);
});
test("short sources do not block longer ones or exhaust the shot budget", () => {
  const frames = [0.08, 0.3, 0.5, 3].map((end, i) => ({
    c: { id: i, speed: 1, start: 0, end },
    t: 0.02,
    score: 4 - i,
    order: i,
  }));
  const clips = plan(frames, 2, 2);
  assert.equal(total(clips), 2);
});
