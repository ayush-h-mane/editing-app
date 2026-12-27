import test from "node:test";
import assert from "node:assert/strict";
import {
  arrange,
  rankFrame,
  total,
  position,
  startOf,
  split,
  highlightBins,
  plan,
} from "./core.js";
import { ease, transitionTime, transitions } from "./transitions.js";
test("transition lengths respect trim and speed, easing is bounded", () => {
  assert.equal(transitions.length, 37);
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
  assert(Math.abs(list[0].end - 4.95) < 0.00001);
  assert.equal(list[0].transition, "None");
  assert.equal(list[1].transition, "Push up");
  assert(Math.abs(total(list) - 1.625) < 0.00001);
  assert.equal(clips[1].end, 5);
  assert.equal(arrange(clips, null, "None", false).list[0].start, 0);
});

test("moving overlaps run both clocks at their own speed and never triple mix", () => {
  const clips = [
    { start: 2, end: 6, speed: 2 },
    { start: 0, end: 1, speed: 1, transition: "Zoom", transitionSeconds: 2 },
    {
      start: 3,
      end: 7,
      speed: 1,
      transition: "Dissolve",
      transitionSeconds: 2,
    },
  ];
  assert.equal(startOf(clips, 1), 1.5);
  assert.equal(startOf(clips, 2), 2);
  assert.equal(total(clips), 6);
  for (const time of [1.6, 1.7, 1.8]) {
    const pos = position(clips, time);
    assert.equal(pos.i, 1);
    assert.equal(pos.tail.offset, time);
    assert.equal(pos.offset, time - 1.5);
    assert.equal(pos.tail.progress, (time - 1.5) * 2);
  }
  assert.equal(position(clips, 2).tail.c, clips[1]);
  assert.equal(position(clips, 2.5).tail, null);
  assert.equal(split(clips, 1.75), false);
  assert(split(clips, 4));
  assert.equal(total(clips), 6);
  assert.equal(clips.at(-1).transition, "None");
});
test("scene-aware selection respects shot boundaries and prefers different scenes", () => {
  const c = { id: 1, start: 2, end: 9, speed: 1 };
  const frames = [2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5].map((t, i) => ({
    c,
    t,
    order: i,
    score: [10, 9, 20, 1, 2, 3, 4][i],
    boundary: i === 3,
  }));
  const shots = plan(highlightBins(frames), 3, 1.5);
  assert.equal(shots.length, 2);
  assert(shots[0].end <= 5);
  assert(shots[1].start >= 5);
  assert.equal(total(shots), 3);
});
