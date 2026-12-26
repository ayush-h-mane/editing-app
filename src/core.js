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
      fade: 0,
      transition: "None",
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

export function rankFrame({ face, m, light, detail }, mode) {
  const action = Math.min(48, m),
    texture = Math.min(detail, 30);
  const exposure = Math.abs(light - 128) * 0.27;
  const priority =
    mode === "People"
      ? 94
      : mode === "Action"
        ? 8
        : mode === "Details"
          ? 0
          : 42;
  const movement =
    mode === "Details"
      ? -action * 0.7
      : mode === "Action"
        ? action * 1.85
        : action;
  return (
    (face ? priority : 0) +
    movement +
    texture * (mode === "Details" ? 2.3 : 1) -
    exposure
  );
}

// Shorten a shot only when a nearby beat falls inside its tail. Never
// extend past the selected source range or snap past the end of the track.
export function arrange(shots, music, style, hook) {
  const list = shots.map((c) => ({ ...c }));
  if (hook && list.length) {
    const best = list.reduce((a, b) => (a.score >= b.score ? a : b));
    list.splice(list.indexOf(best), 1);
    list.unshift(best);
  }
  const beats = (music?.beats || [])
    .filter((b) => b >= music.offset)
    .map((b) => b - music.offset + music.delay);
  let elapsed = 0,
    snapped = 0;
  list.forEach((c, i) => {
    delete c.score;
    c.transition = i ? style : "None";
    c.transitionSeconds = Math.min(0.4, duration(c) * 0.35);
    if (i + 1 < list.length) {
      const end = elapsed + duration(c);
      const beat = beats.findLast((b) => b <= end + 0.00001);
      if (
        beat !== undefined &&
        end - beat <= Math.min(0.4, duration(c) * 0.27) &&
        beat - elapsed >= 0.18
      ) {
        c.end = Math.min(c.end, c.start + (beat - elapsed) * c.speed);
        snapped++;
      }
    }
    elapsed += duration(c);
  });
  return { list, snapped };
}
