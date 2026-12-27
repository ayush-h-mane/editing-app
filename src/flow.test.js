import test from "node:test";
import assert from "node:assert/strict";
import { sequenceBy, joinStyle, trimHighlight } from "./flow.js";
import { arrange, total } from "./core.js";
const shots = [1, 2, 3].map((order) => ({
  order,
  score: order,
  start: 2,
  end: 6,
  speed: 2,
}));
const stats = new Map([
  [1, { motion: 9, light: 20, rgb: [20, 10, 10] }],
  [2, { motion: 29, light: 25, rgb: [50, 60, 240] }],
  [3, { motion: 4, light: 100, rgb: [25, 10, 10] }],
]);
test("energy, color and hook ordering preserve source list", () => {
  for (const [mode, hook, expected] of [
    ["Build energy", false, [3, 1, 2]],
    ["Match colors", false, [1, 3, 2]],
    ["Match colors", true, [3, 1, 2]],
    ["Current order", false, [1, 2, 3]],
  ]) {
    assert.deepEqual(
      sequenceBy(shots, stats, mode, hook).map((c) => c.order),
      expected,
    );
  }
  assert.deepEqual(sequenceBy([], stats, "Match colors", true), []);
});
test("adaptive transitions use each selected pair and preserve overlap", () => {
  const { list } = arrange(
    [shots[0], shots[2], shots[1]],
    null,
    (a, b) => joinStyle(stats.get(a.order), stats.get(b.order)),
    false,
  );
  assert.deepEqual(
    list.map((x) => x.transition),
    ["None", "Soft sweep", "Ribbon slide"],
  );
  assert.equal(total(list), 5.2);
  assert.equal(
    joinStyle(stats.get(1), { ...stats.get(1), face: 1 }),
    "Dissolve",
  );
  assert.equal(joinStyle(stats.get(1), stats.get(1)), "Wave wipe");
});
test("trim in real seconds is non-destructive and prevents empty shots", () => {
  const c = shots[0];
  assert.deepEqual(trimHighlight(c, 0.25, 0.5), { ...c, start: 2.5, end: 5 });
  assert.equal(c.start, 2);
  for (const pair of [
    [-1, 0],
    [0, NaN],
    [1, 1],
  ])
    assert.throws(() => trimHighlight(c, ...pair));
});
