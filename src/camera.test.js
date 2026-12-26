import test from "node:test";
import assert from "node:assert/strict";
import { camera, setCamera, directShot, validKeys } from "./camera.js";
import { split } from "./core.js";
test("keys stay anchored to source frames after trims, splits and speed changes", () => {
  const c = { start: 2, end: 10, speed: 2 };
  setCamera(c, 0, { zoom: 100, curve: "Linear" });
  setCamera(c, 4, { zoom: 200, gain: 0 });
  assert.equal(camera(c, 2).zoom, 150);
  assert.equal(camera(c, 2).gain, 50);
  const clips = [c];
  split(clips, 2);
  assert.equal(camera(clips[1], 0).zoom, 150);
  setCamera(clips[1], 0, { zoom: 175 });
  assert.equal(camera(clips[0], 2).zoom, 150);
  assert.equal(camera({ ...c, start: 4, speed: 1 }, 2).zoom, 150);
  assert(validKeys(c.cameraKeys));
  assert(!validKeys([{ time: 0 }]));
});
test("linear, eased and held moves interpolate independently", () => {
  const c = { start: 0, end: 4, speed: 1 };
  setCamera(c, 4, { x: 100 });
  for (const [curve, x] of [
    ["Linear", 50],
    ["Hold", 0],
    ["Ease in", 25],
    ["Ease out", 75],
  ]) {
    setCamera(c, 0, { curve });
    assert.equal(camera(c, 2).x, x);
  }
});
test("auto moves respect original keys and bound face movement", () => {
  const c = { start: 1, end: 5, speed: 1 };
  assert.equal(directShot(c, "Follow faces"), c);
  const move = directShot(c, "Follow faces", [
    { time: 1.1, x: 0, y: 1 },
    { time: 4, x: 0.8, y: 0.5 },
  ]);
  assert.equal(camera(move, 0).x, 17);
  assert.equal(camera(move, 0).y, -17);
  assert.equal(directShot(move, "Punch in"), move);
  assert.equal(camera(directShot(c, "Alternate zoom"), 4).zoom, 123);
  assert.equal(c.cameraKeys, undefined);
});
