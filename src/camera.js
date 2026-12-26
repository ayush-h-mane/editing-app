import { clamp } from "./core.js";
export const controls = [
  ["zoom", "Zoom", 25, 400, 100],
  ["x", "Horizontal", -100, 100, 0],
  ["y", "Vertical", -100, 100, 0],
  ["angle", "Rotation", -360, 360, 0],
  ["alpha", "Opacity", 0, 100, 100],
  ["gain", "Audio level", 0, 200, 100],
  ["effects", "Effect strength", 0, 100, 100],
];
export const curves = ["Linear", "Smooth", "Ease in", "Ease out", "Hold"];
export const neutral = Object.fromEntries(
  controls.map(([k, , , , v]) => [k, v]),
);
export const sourceTime = (c, offset) =>
  clamp(c.start + offset * c.speed, c.start, c.end);
export const near = (a, b) => Math.abs(a - b) < 0.0001;
export function camera(c, offset) {
  const keys = c.cameraKeys;
  if (!keys?.length) return neutral;
  const time = sourceTime(c, offset);
  let lo = 0,
    hi = keys.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (keys[mid].time < time) lo = mid + 1;
    else hi = mid;
  }
  const a = keys[lo - 1],
    b = keys[lo];
  if (!b) return a;
  if (!a || near(time, b.time)) return b;
  const u = (time - a.time) / (b.time - a.time);
  const v =
    a.curve === "Hold"
      ? 0
      : a.curve === "Smooth"
        ? u * u * (3 - 2 * u)
        : a.curve === "Ease in"
          ? u * u
          : a.curve === "Ease out"
            ? 1 - (1 - u) ** 2
            : u;
  const result = { curve: a.curve };
  for (const [key] of controls) result[key] = a[key] + (b[key] - a[key]) * v;
  return result;
}
export function setCamera(c, offset, patch = {}) {
  const time = sourceTime(c, offset);
  const key = { curve: "Smooth", ...camera(c, offset), ...patch, time };
  const keys = (c.cameraKeys || []).filter((k) => !near(k.time, time));
  if (!c.cameraKeys?.length && !near(c.start, time))
    keys.push({ ...neutral, curve: "Smooth", time: c.start });
  c.cameraKeys = [...keys, key].sort((a, b) => a.time - b.time);
}
export function validKeys(keys) {
  return (
    Array.isArray(keys) &&
    keys.length <= 10000 &&
    keys.every(
      (k, i) =>
        k &&
        Number.isFinite(k.time) &&
        k.time >= 0 &&
        (!i || k.time > keys[i - 1].time) &&
        curves.includes(k.curve) &&
        controls.every(
          ([key, , min, max]) =>
            Number.isFinite(k[key]) && k[key] >= min && k[key] <= max,
        ),
    )
  );
}
// Build editable moves from the same sample times used for ranking. Respect
// any existing animation and keep the crop within the scaled frame.
export function directShot(c, mode, points = [], index = 0) {
  if (!mode || mode === "Off" || c.cameraKeys?.length) return c;
  const next = { ...c },
    len = (c.end - c.start) / c.speed;
  if (mode === "Follow faces") {
    const samples = points.filter((p) => p.time >= c.start && p.time <= c.end);
    if (!samples.length) return c;
    let x = 0,
      y = 0;
    samples.forEach((p, i) => {
      const weight = i === 0 ? 1 : 0.46;
      x += weight * (clamp((0.5 - p.x) * 135, -17, 17) - x);
      y += weight * (clamp((0.42 - p.y) * 135, -17, 17) - y);
      setCamera(next, i ? (p.time - c.start) / c.speed : 0, {
        zoom: 135,
        x,
        y,
      });
    });
  } else if (mode === "Punch in") {
    setCamera(next, 0, { zoom: 128, curve: "Ease out" });
    setCamera(next, Math.min(0.35, len * 0.65), { zoom: 100 });
  } else {
    setCamera(next, 0, { zoom: index % 2 ? 123 : 100 });
    setCamera(next, len, { zoom: index % 2 ? 100 : 123 });
  }
  return next;
}
