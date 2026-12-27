import { total, clamp } from "./core.js";

// Average colors over an 8 x 4 grid to retain coarse spatial information.
export function signature(data, w, h) {
  const result = new Uint8Array(96);
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 8; x++) {
      const sums = [0, 0, 0];
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          const pos =
            4 *
            (Math.floor(((4 * y + j + 0.5) * h) / 16) * w +
              Math.floor(((4 * x + i + 0.5) * w) / 32));
          for (let k = 0; k < 3; k++) sums[k] += data[pos + k];
        }
      for (let k = 0; k < 3; k++)
        result[(8 * y + x) * 3 + k] = Math.round(sums[k] / 16);
    }
  return result;
}
export function samplesFor(shot, frames) {
  const inside = frames.filter((f) => f.t >= shot.start && f.t <= shot.end);
  if (!inside.length) return [];
  return [0.15, 0.5, 0.85].map(
    (p) => inside[Math.floor(inside.length * p)].signature,
  );
}
function similar(a, b) {
  if (!a?.length || a.length !== b?.length) return false;
  return a.every((v, i) => {
    let sum = 0;
    for (let j = 0; j < v.length; j++) sum += (v[j] - b[i][j]) ** 2;
    return sum <= v.length * 100;
  });
}
export function repeats(shots, samples) {
  const kept = [],
    duplicates = new Set();
  for (const s of [...shots].sort((a, b) => b.score - a.score)) {
    if (kept.some((k) => similar(samples.get(k.order), samples.get(s.order))))
      duplicates.add(s.order);
    else kept.push(s);
  }
  return duplicates;
}
export function rhythm(shots, mode) {
  return shots.map((s, i) => {
    const p = shots.length > 1 ? i / (shots.length - 1) : 0;
    const factor =
      mode === "Accelerate"
        ? 1 + p
        : mode === "Slow finish"
          ? 1 - 0.4 * p
          : mode === "Alternate"
            ? i % 2
              ? 1.5
              : 1
            : 1;
    return factor === 1 ? s : { ...s, speed: clamp(s.speed * factor, 0.25, 4) };
  });
}
export function fitTime(shots, seconds) {
  if (!shots.length) return [];
  const scaled = (factor) =>
    shots.map((c) => ({ ...c, speed: clamp(c.speed * factor, 0.25, 4) }));
  let lo = 0,
    hi = 4 / Math.min(...shots.map((c) => c.speed));
  const min = total(scaled(hi)),
    max = total(scaled(lo));
  if (
    !Number.isFinite(seconds) ||
    seconds <= 0 ||
    seconds < min - 1e-7 ||
    seconds > max + 1e-7
  )
    throw Error(
      "Choose a duration between " +
        Math.ceil(min * 100 - 1e-6) / 100 +
        " and " +
        Math.floor(max * 100 + 1e-6) / 100 +
        " seconds.",
    );
  for (let i = 0; i < 44; i++) {
    const mid = (lo + hi) / 2;
    if (total(scaled(mid)) > seconds) lo = mid;
    else hi = mid;
  }
  return scaled(hi);
}
