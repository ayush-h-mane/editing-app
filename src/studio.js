import { clamp } from "./core.js";
export function cueList(chunks, clip) {
  const out = [];
  for (const segment of chunks) {
    const [from, to] = segment.timestamp || [];
    const text = segment.text.trim();
    if (!text || from == null) continue;
    const a = clamp(from, 0, clip.length),
      b = clamp(to ?? clip.length, 0, clip.length);
    if (b <= a) continue;
    const words = text.split(/\s+/),
      n = Math.ceil(words.length / 8);
    for (let j = 0; j < n; j++) {
      const time = (x) => clip.start + (a + ((b - a) * x) / n) / clip.speed;
      out.push({
        start: time(j),
        end: time(j + 1),
        body: words
          .slice(
            Math.floor((j * words.length) / n),
            Math.floor(((j + 1) * words.length) / n),
          )
          .join(" "),
        style: "Box",
        x: 50,
        y: 85,
        size: 40,
        color: "#ffffff",
        weight: 700,
        auto: true,
      });
    }
  }
  return out;
}
export function match(prev, next, w, h, x, y) {
  let best = Infinity,
    point;
  const r = 7;
  for (let j = Math.max(r, y - 14); j <= Math.min(h - r - 1, y + 14); j++)
    for (let i = Math.max(r, x - 14); i <= Math.min(w - r - 1, x + 14); i++) {
      let cost = 0.1 * ((i - x) ** 2 + (j - y) ** 2);
      for (let b = -r; b <= r && cost < best; b++)
        for (let a = -r; a <= r; a++) {
          const p = ((y + b) * w + x + a) * 4,
            q = ((j + b) * w + i + a) * 4;
          cost +=
            Math.abs(prev[p] - next[q]) +
            Math.abs(prev[p + 1] - next[q + 1]) +
            Math.abs(prev[p + 2] - next[q + 2]);
        }
      if (cost < best) {
        best = cost;
        point = { x: i, y: j, error: cost / 675 };
      }
    }
  return point;
}
export function evaluate(nodes, source, run, output) {
  const values = new Map([["Source", source]]);
  for (const n of nodes) {
    if (!values.has(n.a) || !values.has(n.b))
      throw Error("Invalid node connection");
    values.set(
      n.id,
      n.disabled ? values.get(n.a) : run(n, values.get(n.a), values.get(n.b)),
    );
  }
  return values.get(output) || source;
}
const pool = new Map();
export function processFrame(g, nodes, output) {
  if (!nodes?.length) return;
  const src = g.canvas,
    { width: w, height: h } = src;
  const final = evaluate(
    nodes,
    src,
    (n, a, b) => {
      let c = pool.get(n.id);
      if (!c) {
        c = document.createElement("canvas").getContext("2d");
        pool.set(n.id, c);
      }
      if (c.canvas.width !== w || c.canvas.height !== h) {
        c.canvas.width = w;
        c.canvas.height = h;
      }
      c.clearRect(0, 0, w, h);
      c.save();
      const f = n.value / 100;
      if (n.type === "Merge") {
        c.drawImage(a, 0, 0);
        c.globalAlpha = f;
        c.globalCompositeOperation = n.blend;
        c.drawImage(b, 0, 0);
      } else {
        if (n.type === "Mirror") {
          c.translate(w, 0);
          c.scale(-1, 1);
        }
        if (n.type === "Zoom") {
          c.translate((-w * f) / 2, (-h * f) / 2);
          c.scale(1 + f, 1 + f);
        }
        c.filter =
          {
            Blur: "blur(" + (f * h) / 40 + "px)",
            Mono: "grayscale(" + f + ")",
            Invert: "invert(" + f + ")",
            Hue: "hue-rotate(" + 360 * f + "deg)",
            Contrast: "contrast(" + (1 + f * 2) + ")",
          }[n.type] || "none";
        c.drawImage(a, 0, 0);
      }
      c.restore();
      return c.canvas;
    },
    output,
  );
  for (const id of pool.keys())
    if (!nodes.some((n) => n.id === id)) pool.delete(id);
  if (final !== src) g.drawImage(final, 0, 0);
}
