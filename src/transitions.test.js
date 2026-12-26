import test from "node:test";
import assert from "node:assert/strict";
import { arrange, rankFrame, total } from "./core.js";
import { ease, transitionTime, transitions } from "./transitions.js";
test("transition lengths respect trim and speed, easing is bounded", () => {
  assert.equal(transitions.length, 13);
  const c = {
    start: 3,
    end: 4,
    speed: 2,
    transition: "Zoom",
    transitionSeconds: 1,
  };
  assert.equal(transitionTime(c), 0.5);
  assert.equal(transitionTime({ ...c, transition: "None" }), 0);
  for (const kind of ["Linear", "Accelerate", "Decelerate", "Smooth"]) {
    const values = [-0.3, 0, 0.2, 0.5, 0.7, 1, 1.3].map((p) => ease(p, kind));
    assert.deepEqual(
      values,
      [...values].sort((a, b) => a - b),
    );
    assert.equal(values[0], 0);
    assert.equal(values.at(-1), 1);
  }
});
test("shot priorities reward faces, action and stable detail separately", () => {
  const person = { face: 1, m: 0, light: 128, detail: 4 },
    action = { face: 0, m: 38, light: 128, detail: 2 },
    still = { face: 0, m: 0, light: 128, detail: 21 };
  for (const [priority, best] of [
    ["People", person],
    ["Action", action],
    ["Details", still],
  ])
    assert.equal(
      [person, action, still].sort(
        (a, b) => rankFrame(b, priority) - rankFrame(a, priority),
      )[0],
      best,
    );
});
test("music offset, delay and speed determine cut timing after moving the hook", () => {
  const clips = [
    { start: 0, end: 1, score: 2, speed: 1 },
    { start: 3, end: 5, score: 8, speed: 2 },
  ];
  const { list, snapped } = arrange(
    clips,
    { delay: 0.25, offset: 2, beats: [1.9, 2.55, 4] },
    "Push up",
    true,
  );
  assert.equal(snapped, 1);
  assert.equal(list[0].start, 3);
  assert.equal(list[0].end, 4.6);
  assert.equal(list[0].transition, "None");
  assert.equal(list[1].transition, "Push up");
  assert(Math.abs(total(list) - 1.8) < 0.00001);
  assert.equal(clips[1].end, 5);
  assert.equal(arrange(clips, null, "None", false).list[0].start, 0);
});
