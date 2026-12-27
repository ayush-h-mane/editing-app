export function sequenceBy(shots, stats, mode, hook) {
  const list = shots.slice();
  if (mode === "Build energy")
    list.sort((a, b) => stats.get(a.order).motion - stats.get(b.order).motion);
  if (hook && list.length) {
    const best = list.reduce((a, b) => (a.score >= b.score ? a : b));
    list.unshift(list.splice(list.indexOf(best), 1)[0]);
  }
  if (mode === "Match colors") {
    // Greedy nearest neighbour. Keep the opening shot locked.
    for (let i = 1; i < list.length; i++) {
      const last = stats.get(list[i - 1].order).rgb;
      const distance = (c) =>
        stats
          .get(c.order)
          .rgb.reduce((sum, v, j) => sum + (last[j] - v) ** 2, 0);
      let best = i;
      for (let j = i + 1; j < list.length; j++)
        if (distance(list[j]) < distance(list[best])) best = j;
      list.splice(i, 0, list.splice(best, 1)[0]);
    }
  }
  return list;
}
export function joinStyle(a, b) {
  if (Math.max(a.motion, b.motion) > 22) return "Ribbon slide";
  if (Math.abs(a.light - b.light) > 60) return "Soft sweep";
  if (a.face || b.face) return "Dissolve";
  return "Wave wipe";
}
export function trimHighlight(shot, left, right) {
  const d = (shot.end - shot.start) / shot.speed;
  if (
    !Number.isFinite(left + right) ||
    left < 0 ||
    right < 0 ||
    d - left - right < Math.min(0.1, d) - 1e-7
  )
    throw Error("Keep at least 0.1 seconds");
  return {
    ...shot,
    start: shot.start + left * shot.speed,
    end: shot.end - right * shot.speed,
  };
}
