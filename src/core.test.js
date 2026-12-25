import test from "node:test";
import assert from "node:assert/strict";
import { split, total, position, plan } from "./core.js";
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
