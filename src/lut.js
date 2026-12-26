import { clamp } from "./core.js";

// .cube stores the red coordinate fastest, followed by green, then blue.
export function parseCube(text) {
  if (typeof text !== "string" || text.length > 4 * 1024 * 1024)
    throw Error("Choose a .cube file under 4 MiB");
  let size,
    values,
    cursor = 0;
  const domain = { DOMAIN_MIN: [0, 0, 0], DOMAIN_MAX: [1, 1, 1] };
  for (const raw of text.split(/\r\n?|\n/)) {
    const line = raw.split("#", 1)[0].trim();
    if (!line) continue;
    const parts = line.split(/\s+/);
    if (parts[0] === "TITLE") continue;
    if (parts[0] === "LUT_3D_SIZE") {
      if (
        values ||
        parts.length !== 2 ||
        !Number.isInteger(+parts[1]) ||
        +parts[1] < 2 ||
        +parts[1] > 33
      )
        throw Error("Use a 3D LUT with a grid size from 2 to 33");
      size = +parts[1];
      values = new Float32Array(size ** 3 * 3);
      continue;
    }
    const field = Object.hasOwn(domain, parts[0]) ? parts.shift() : null;
    const row = parts.map(Number);
    if (
      row.length !== 3 ||
      row.some((v) => !Number.isFinite(v) || Math.abs(v) > 65536)
    )
      throw Error("Invalid .cube row");
    if (field) {
      domain[field] = row;
      continue;
    }
    if (!values || cursor >= values.length) throw Error("Unexpected LUT data");
    values.set(row, cursor);
    cursor += 3;
  }
  if (!values || cursor !== values.length) throw Error("Incomplete 3D LUT");
  const axes = domain.DOMAIN_MIN.map((lo, axis) => {
    const hi = domain.DOMAIN_MAX[axis];
    if (hi <= lo) throw Error("Invalid LUT domain");
    const index = new Uint32Array(256),
      weight = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = clamp((i / 255 - lo) / (hi - lo), 0, 1) * (size - 1),
        base = Math.min(Math.floor(x), size - 2);
      index[i] = base * 3 * size ** axis;
      weight[i] = x - base;
    }
    return { index, weight };
  });
  return { size, values, axes };
}
const compiled = new WeakMap();
export function compileLut(table) {
  if (!compiled.has(table)) compiled.set(table, parseCube(table.text));
  return compiled.get(table);
}
export function applyLut(
  pixels,
  { size, values: v, axes: [r, g, b] },
  strength = 1,
) {
  const dy = 3 * size,
    dz = dy * size,
    mix = clamp(strength, 0, 1);
  for (let i = 0; i < pixels.length; i += 4) {
    const red = pixels[i],
      green = pixels[i + 1],
      blue = pixels[i + 2];
    const base = r.index[red] + g.index[green] + b.index[blue];
    const x = r.weight[red],
      y = g.weight[green],
      z = b.weight[blue];
    for (let c = 0; c < 3; c++) {
      const a = base + c,
        d = a + dy,
        e = a + dz,
        f = e + dy;
      const near =
        (v[a] * (1 - x) + v[a + 3] * x) * (1 - y) +
        (v[d] * (1 - x) + v[d + 3] * x) * y;
      const far =
        (v[e] * (1 - x) + v[e + 3] * x) * (1 - y) +
        (v[f] * (1 - x) + v[f + 3] * x) * y;
      pixels[i + c] =
        pixels[i + c] * (1 - mix) + 255 * mix * (near * (1 - z) + far * z);
    }
  }
}
