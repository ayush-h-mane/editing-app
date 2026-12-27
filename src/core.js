export const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
export const duration = (c) => (c.end - c.start) / c.speed;
export const transitions = [
  "None",
  "Dissolve",
  "Push left",
  "Push up",
  "Diagonal",
  "Aperture",
  "Shutters",
  "Split",
  "Zoom",
  "Film burn",
  "Clock",
  "Tiles",
  "Dip black",
  "Whip right",
  "Slide down",
  "Checker",
  "Spin out",
  "Lens zoom",
  "Curtains",
  "Fan",
  "Barn doors",
  "Strips",
  "Page turn",
  "Venetian",
  "Diamond wipe",
  "Wave wipe",
  "Ribbon slide",
  "Pinwheel tiles",
  "Curtain lift",
  "Soft sweep",
  "Split zoom",
  "Luma fade",
  "Defocus",
  "Film roll",
  "Chevron sweep",
  "Iris spin",
  "Stretch pull",
];
export function transitionTime(c) {
  return c && transitions.includes(c.transition) && c.transition !== "None"
    ? Math.min(duration(c), clamp(c.transitionSeconds ?? 0.45, 0.05, 3))
    : 0;
}

// Each neighbouring cut can consume at most half the same clip. Two
// simultaneous players are therefore sufficient even for very short edits.
export function overlap(prev, c) {
  if (!prev || !c) return 0;
  return Math.min(transitionTime(c), duration(prev) / 2, duration(c) / 2);
}
export const advance = (list, i) =>
  duration(list[i]) - overlap(list[i], list[i + 1]);
export function startOf(list, i) {
  let time = 0;
  for (let j = 0; j < Math.min(i, list.length); j++) time += advance(list, j);
  return time;
}
export const total = (list) => startOf(list, list.length);
export function position(list, t) {
  for (let i = 0; i < list.length; i++) {
    const d = advance(list, i);
    if (t < d || i === list.length - 1) {
      const c = list[i],
        prev = list[i - 1],
        span = overlap(prev, c),
        offset = clamp(t, 0, d);
      const tail =
        offset < span
          ? {
              c: prev,
              offset: duration(prev) - span + offset,
              progress: offset / span,
            }
          : null;
      return { i, c, offset, tail };
    }
    t -= d;
  }
}
export function split(list, t) {
  let pos = position(list, t);
  if (
    !pos ||
    pos.tail ||
    pos.offset < 0.08 ||
    advance(list, pos.i) - pos.offset < 0.08
  )
    return false;
  const { c, i, offset } = pos,
    cut = c.start + offset * c.speed;
  const left = { ...c, end: cut },
    right = { ...c, start: cut, transition: "None" };
  if (
    overlap(list[i - 1], left) !== overlap(list[i - 1], c) ||
    overlap(right, list[i + 1]) !== overlap(c, list[i + 1])
  )
    return false;
  list.splice(i, 1, left, right);
  return true;
}
// Partition each source into sampled scenes. Rank one highlight per scene
// before filling the rest so one long action shot cannot crowd out others.
export function highlightBins(frames) {
  let bin, prev;
  for (const f of frames) {
    if (!prev || prev.c !== f.c || f.boundary) {
      const start = prev && prev.c === f.c ? (prev.t + f.t) / 2 : f.c.start;
      if (prev && prev.c === f.c) bin.end = start;
      bin = { start, end: f.c.end };
    }
    f.bin = bin;
    prev = f;
  }
  return frames;
}
export function plan(frames, seconds, length) {
  const result = [];
  const ranked = [...frames].sort((a, b) => b.score - a.score);
  const seen = new Set(),
    primary = [],
    rest = [];
  for (const f of ranked) {
    if (f.bin && !seen.has(f.bin)) {
      primary.push(f);
      seen.add(f.bin);
    } else rest.push(f);
  }
  for (const f of [...primary, ...rest]) {
    const bounds = f.bin ?? f.c;
    const speed = f.c.speed || 1;
    let width = Math.min(
      length * speed,
      (seconds - total(result)) * speed,
      bounds.end - bounds.start,
    );
    if (width < 0.08) continue;
    let start = clamp(f.t - width * 0.4, bounds.start, bounds.end - width);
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
    c.transition = i
      ? typeof style === "function"
        ? style(list[i - 1], c)
        : style
      : "None";
    c.transitionSeconds = Math.min(
      0.4,
      duration(c) * 0.35,
      i ? duration(list[i - 1]) * 0.35 : 0.4,
    );
  });
  list.forEach((c, i) => {
    if (i + 1 < list.length) {
      const end = elapsed + duration(c) - overlap(c, list[i + 1]) / 2;
      const beat = beats.findLast((b) => b <= end + 0.00001);
      if (
        beat !== undefined &&
        end - beat <= Math.min(0.4, duration(c) * 0.27) &&
        beat - elapsed >= 0.18
      ) {
        c.end = Math.min(
          c.end,
          c.start + (beat - elapsed + overlap(c, list[i + 1]) / 2) * c.speed,
        );
        snapped++;
      }
    }
    elapsed += advance(list, i);
  });
  return { list, snapped };
}
