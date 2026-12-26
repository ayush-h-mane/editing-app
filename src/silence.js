// Keep source times so the original media and playback rate survive the edit.
export function speechCuts(clip, audio, db = -40, gap = 0.5) {
  const rate = audio.sampleRate;
  const channels = Array.from({ length: audio.numberOfChannels }, (_, i) =>
    audio.getChannelData(i),
  );
  const from = Math.round(clip.start * rate);
  const to = Math.round(clip.end * rate);
  const frame = Math.max(1, Math.round(rate * 0.02));
  if (!channels.length || to > audio.length + frame * 3)
    throw Error("The audio does not cover the entire clip.");
  const floor = 10 ** (db / 10);
  const runs = [];
  for (let i = from; i < to; i += frame) {
    const stop = Math.min(to, i + frame, audio.length);
    const loud = channels.some((samples) => {
      let energy = 0;
      for (let j = i; j < stop; j++) energy += samples[j] ** 2;
      return energy > (stop - i) * floor && stop > i;
    });
    if (!loud) continue;
    const last = runs.at(-1);
    if (last && i - last.end < gap * rate) last.end = stop;
    else runs.push({ start: i, end: stop });
  }
  if (runs.length > 200)
    throw Error("Too many cuts. Increase the minimum pause.");
  return runs.map(({ start, end }, i) => ({
    ...structuredClone(clip),
    ...(i ? { transition: "None" } : {}),
    start: start - from < gap * rate ? clip.start : start / rate - 0.12,
    end: to - end < gap * rate ? clip.end : end / rate + 0.12,
  }));
}
