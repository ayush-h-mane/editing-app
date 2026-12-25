export const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
export const duration = (c) => (c.end - c.start) / c.speed;
export const total = (list) => list.reduce((a, c) => a + duration(c), 0);
export function position(list, t) {
  for (let i = 0; i < list.length; i++) {
    let d = duration(list[i]);
    if (t < d || i === list.length - 1)
      return { i, c: list[i], offset: clamp(t, 0, d) };
    t -= d;
  }
}
export function split(list, t) {
  let pos = position(list, t);
  if (!pos || pos.offset < 0.08 || duration(pos.c) - pos.offset < 0.08)
    return false;
  const { c, i, offset } = pos,
    cut = c.start + offset * c.speed;
  list.splice(i, 1, { ...c, end: cut }, { ...c, start: cut });
  return true;
}
export function plan(frames, seconds, length) {
  const n = Math.ceil(seconds / length),
    result = [];
  for (const f of [...frames].sort((a, b) => b.score - a.score)) {
    let width = Math.min(length, seconds - total(result), f.c.end - f.c.start);
    if (width < 0.1) break;
    let start = clamp(f.t - width * 0.4, f.c.start, f.c.end - width);
    if (
      result.some(
        (r) => r.id === f.c.id && start < r.end && start + width > r.start,
      )
    )
      continue;
    result.push({
      ...f.c,
      start,
      end: start + width,
      speed: 1,
      order: f.order,
      fade: 0.12,
    });
    if (result.length === n) break;
  }
  return result.sort((a, b) => a.order - b.order);
}
