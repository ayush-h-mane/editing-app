import test from "node:test";
import assert from "node:assert/strict";
import { signature, samplesFor, repeats, rhythm, fitTime } from "./rhythm.js";
import { total } from "./core.js";
const list = [0.5, 1, 2].map((speed, i) => ({
  speed,
  start: 1,
  end: 4,
  transition: "Luma fade",
  transitionSeconds: 1,
  order: i,
  score: i,
}));
test("fit includes changing overlaps, clamps speeds and preserves media times", () => {
  for (const time of [1.5, 2.7, 4, 8, 27, 34]) {
    const cut = fitTime(list, time);
    assert(Math.abs(total(cut) - time) < 1e-8);
    assert.ok(
      cut.every(
        (c) => c.speed >= 0.25 && c.speed <= 4 && c.start === 1 && c.end === 4,
      ),
    );
  }
  assert.equal(list[0].speed, 0.5);
  for (const time of [0, 1, 35, NaN]) assert.throws(() => fitTime(list, time));
});
test("rhythm follows selection order without altering original rates", () => {
  const speeds = (mode) => rhythm(list, mode).map((c) => c.speed);
  assert.deepEqual(speeds("Accelerate"), [0.5, 1.5, 4]);
  assert.deepEqual(speeds("Alternate"), [0.5, 1.5, 2]);
  assert.deepEqual(speeds("Slow finish"), [0.5, 0.8, 1.2]);
  assert.deepEqual(speeds("Original"), [0.5, 1, 2]);
});
test("visual grouping compares spatial patterns at three moments and keeps the highest score", () => {
  const pixels = new Uint8Array(32 * 16 * 4);
  pixels.fill(210, 0, pixels.length / 2);
  const a = signature(pixels, 32, 16),
    b = signature(pixels.reverse(), 32, 16);
  const samples = new Map([
    [0, [a, a, a]],
    [1, [a, b, a]],
    [2, [a, a, a]],
  ]);
  assert.deepEqual([...repeats(list, samples)], [0]);
  assert.deepEqual([...repeats(list, new Map())], []);
  assert.deepEqual(
    samplesFor(
      list[0],
      [0, 1, 2, 3, 5].map((t) => ({ t, signature: t })),
    ),
    [1, 2, 3],
  );
});
test("single clip fit achieves exact time and keeps trim", () => {
  const [c] = fitTime([list[0]], 1.5);
  assert.equal(c.speed, 2);
  assert.equal(c.end, 4);
});
