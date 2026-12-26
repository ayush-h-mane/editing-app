import test from "node:test";
import assert from "node:assert/strict";
import { parseCube, applyLut } from "./lut.js";
const cube =
  'TITLE "Swap red and blue"\n# comment\nLUT_3D_SIZE 2\n0 0 0\n0 0 1\n0 1 0\n0 1 1\n1 0 0\n1 0 1\n1 1 0\n1 1 1';
test("trilinear color mapping keeps alpha, endpoints and intermediate values", () => {
  const pixels = new Uint8ClampedArray([255, 0, 0, 200, 10, 90, 200, 128]);
  applyLut(pixels, parseCube(cube));
  assert.deepEqual([...pixels], [0, 0, 255, 200, 200, 90, 10, 128]);
  applyLut(pixels, parseCube(cube), 0.5);
  assert.deepEqual([...pixels.slice(4)], [105, 90, 105, 128]);
});
test("nonstandard domains are clamped, damaged tables fail", () => {
  const pixels = new Uint8ClampedArray([100, 255, 0, 255]);
  applyLut(pixels, parseCube("DOMAIN_MIN 0.5 0 0\n" + cube));
  assert.deepEqual([...pixels], [0, 255, 0, 255]);
  for (const text of [
    "",
    cube.slice(0, -1),
    cube + "\n0 0 0",
    "LUT_3D_SIZE 1000000",
    "DOMAIN_MAX 0 1 1\n" + cube,
  ])
    assert.throws(() => parseCube(text));
});
