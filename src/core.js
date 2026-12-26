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
  const result = [];
  for (const f of [...frames].sort((a, b) => b.score - a.score)) {
    const speed = f.c.speed || 1;
    let width = Math.min(
      length * speed,
      (seconds - total(result)) * speed,
      f.c.end - f.c.start,
    );
    if (width < 0.08) continue;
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
      speed,
      order: f.order,
      fade: Math.min(0.12, width / speed / 6),
    });
    if (total(result) >= seconds - 0.001 || result.length >= 100) break;
  }
  return result.sort((a, b) => a.order - b.order);
}

export function pacing(list, target, pace) {
  const available = total(list);
  const seconds =
    target > 0
      ? Math.min(target, available)
      : Math.min(30, Math.max(0.12, available * 0.55));
  const length = Math.min(
    pace,
    seconds / (seconds >= 1.2 ? 3 : seconds >= 0.5 ? 2 : 1),
  );
  return { seconds, length };
}
