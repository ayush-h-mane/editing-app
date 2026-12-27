import { advance, clamp, total } from "./core.js";
export const isCaption = (c) => !!(c.caption || c.auto);
export const ordered = (items) =>
  items.filter(isCaption).sort((a, b) => a.start - b.start || a.end - b.end);
export function splitLine(c, index, time) {
  const before = c.body.slice(0, index).trim(),
    after = c.body.slice(index).trim();
  if (!before || !after) throw Error("Place the cursor between two words.");
  const pivot =
    time > c.start + 0.05 && time < c.end - 0.05
      ? time
      : c.start +
        ((c.end - c.start) * before.length) / (before.length + after.length);
  if (Math.min(pivot - c.start, c.end - pivot) < 0.05)
    throw Error("Not enough time to split this caption.");
  return [
    { ...c, end: pivot, body: before },
    { ...c, start: pivot, body: after },
  ];
}
export function combine(a, b) {
  if (!b) throw Error("Select a caption with another line after it.");
  return {
    ...a,
    body: a.body.trim() + " " + b.body.trim(),
    end: Math.max(a.end, b.end),
    fromMusic: !!(a.fromMusic || b.fromMusic),
  };
}
export function shiftLines(list, delta) {
  if (!Number.isFinite(delta) || list.some((c) => c.start + delta < -0.00001))
    throw Error("The first caption cannot start before zero.");
  return list.map((c) => ({
    ...c,
    start: Math.max(0, c.start + delta),
    end: c.end + delta,
  }));
}

// Build a hard-cut sequence from the union of the selected time intervals.
// The incoming clip owns overlap time, exactly as it does on the timeline.
export function spokenEdit(clips, chosen, padding = 0) {
  if (!chosen.length) throw Error("Select at least one caption.");
  if (chosen.some((c) => c.fromMusic))
    throw Error(
      "These captions follow background audio. Use video captions to cut the picture.",
    );
  const length = total(clips),
    groups = [],
    list = [],
    texts = [];
  for (const c of [...chosen].sort((a, b) => a.start - b.start)) {
    if (c.start >= length || c.end <= c.start)
      throw Error("A selected line falls outside the video.");
    const start = Math.max(0, c.start - padding),
      end = Math.min(length, c.end + padding);
    const previous = groups.at(-1);
    if (previous && previous.end >= start - 0.00001) {
      previous.end = Math.max(previous.end, end);
      previous.cues.push(c);
    } else groups.push({ start, end, cues: [c] });
  }
  let at = 0,
    first = 0,
    sourceStart = 0;
  for (const group of groups) {
    const { start, end, cues } = group;
    while (
      first < clips.length &&
      sourceStart + advance(clips, first) <= start
    ) {
      sourceStart += advance(clips, first++);
    }
    let time = sourceStart;
    for (let i = first; i < clips.length && time < end; i++) {
      const c = clips[i],
        next = time + advance(clips, i);
      const a = Math.max(start, time),
        b = Math.min(end, next);
      if (b - a > 0.000001)
        list.push({
          ...c,
          transition: "None",
          start: c.start + (a - time) * c.speed,
          end: Math.min(c.end, c.start + (b - time) * c.speed),
        });
      time = next;
    }
    for (const c of cues)
      texts.push({
        ...c,
        start: at + (c.start - start),
        end: at + Math.min(end, c.end) - start,
      });
    at += end - start;
  }
  if (!list.length || list.length > 10000)
    throw Error("Select a shorter section of the transcript.");
  return { list, texts, groups: groups.length };
}
export function activeWord(body, progress) {
  const words = Array.from(body.matchAll(/\S+/gu));
  if (!words.length) return -1;
  const lengths = words.map((m) => Math.max(2, Array.from(m[0]).length));
  let remaining = clamp(progress, 0, 1) * lengths.reduce((a, b) => a + b, 0);
  for (let i = 0; i < words.length; i++) {
    remaining -= lengths[i];
    if (remaining < 0) return i;
  }
  return words.length - 1;
}
export function paintWords(g, c, t, w, h, size) {
  const words = c.body.match(/\S+/gu) || [];
  const chosen = activeWord(c.body, (t - c.start) / (c.end - c.start));
  const space = g.measureText(" ").width,
    rows = [];
  for (const [i, word] of words.entries()) {
    const width = Math.min(g.measureText(word).width, w * 0.9);
    let row = rows.at(-1);
    if (!row || row.width + space + width > w * 0.9) {
      row = { words: [], width: 0 };
      rows.push(row);
    }
    row.words.push({ i, word, width });
    row.width += width + (row.words.length > 1 ? space : 0);
  }
  const dy = size * 1.24,
    mid = clamp(
      (h * c.y) / 100,
      (rows.length * dy) / 2,
      Math.max((rows.length * dy) / 2, h - (rows.length * dy) / 2),
    );
  g.lineJoin = "round";
  g.lineWidth = size * 0.12;
  g.strokeStyle = "#0b1017";
  for (const [j, row] of rows.entries()) {
    let x = clamp((w * c.x) / 100 - row.width / 2, 0, w - row.width);
    const y = mid + (j - (rows.length - 1) / 2) * dy;
    for (const { i, word, width } of row.words) {
      const cx = x + width / 2;
      g.fillStyle = i === chosen ? c.accent || "#bcfc5a" : c.color;
      g.strokeText(word, cx, y, width);
      g.fillText(word, cx, y, width);
      x += width + space;
    }
  }
}

// Favor specific vocabulary and avoid repeated lines. Never modify the timeline here.
export function suggestLines(lines, seconds) {
  const seen = new Set(),
    freq = new Map(),
    ranked = [];
  for (const cue of lines) {
    if (cue.fromMusic) continue;
    const words = cue.body.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
    const key = words.join(" ");
    if (seen.has(key)) continue;
    seen.add(key);
    const terms = [
      ...new Set(
        words.filter(
          (w) =>
            !/^(um+|uh+|hmm+|the|and|to|a|an|so|is|of|it|like|you|know)$/u.test(
              w,
            ),
        ),
      ),
    ];
    if (!terms.length) continue;
    for (const w of terms) freq.set(w, (freq.get(w) || 0) + 1);
    ranked.push({ cue, terms, d: cue.end - cue.start });
  }
  for (const r of ranked)
    r.score =
      r.terms.reduce((sum, w) => sum + 1 / freq.get(w), 0) /
      Math.sqrt(Math.max(1, r.d));
  const chosen = [];
  for (const { cue, d } of ranked.sort((a, b) => b.score - a.score)) {
    if (d <= seconds) {
      chosen.push(cue);
      seconds -= d;
    }
  }
  return chosen.sort((a, b) => a.start - b.start);
}
