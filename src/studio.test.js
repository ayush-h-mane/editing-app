import test from "node:test";
import assert from "node:assert/strict";
import { match, evaluate, cueList } from "./studio.js";
test("patch search follows two-axis movement", () => {
  const frame = (x, y) => {
    const data = new Uint8Array(64 * 64 * 4);
    for (let i = -4; i <= 4; i++)
      for (let j = -5; j <= 5; j++) data[4 * ((y + i) * 64 + x + j)] = 240;
    return data;
  };
  const p = match(frame(23, 21), frame(29, 19), 64, 64, 23, 21);
  assert.equal(p.x, 29);
  assert.equal(p.y, 19);
});
test("branch, merge, bypass and reject forward references", () => {
  const nodes = [
    { id: "A", a: "Source", b: "Source" },
    { id: "B", a: "A", b: "Source" },
  ];
  const add = (_, a, b) => a + b;
  assert.equal(evaluate(nodes, 1, add, "B"), 3);
  nodes[0].disabled = true;
  assert.equal(evaluate(nodes, 1, add, "B"), 2);
  nodes[0].a = "B";
  assert.throws(() => evaluate(nodes, 1, add, "B"));
});
test("captions honor trim duration, timeline offset and speed", () => {
  const [cue] = cueList([{ timestamp: [1, null], text: "A test" }], {
    length: 5,
    start: 3,
    speed: 2,
  });
  assert.equal(cue.start, 3.5);
  assert.equal(cue.end, 5.5);
});
