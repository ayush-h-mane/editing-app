// Compare both spatial detail and overall colour. A pan changes the former
// much more than the latter, so it scores less than a change of shot.
export function difference(a, b) {
  const histogram = new Int32Array(64);
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) {
    const r = a[i] - b[i],
      g = a[i + 1] - b[i + 1],
      blue = a[i + 2] - b[i + 2];
    sum += r * r + g * g + blue * blue;
    histogram[(a[i] >> 6) * 16 + (a[i + 1] >> 6) * 4 + (a[i + 2] >> 6)]++;
    histogram[(b[i] >> 6) * 16 + (b[i + 1] >> 6) * 4 + (b[i + 2] >> 6)]--;
  }
  const n = a.length / 4;
  let distance = 0;
  for (const bin of histogram) distance += Math.abs(bin);
  return (Math.sqrt(sum / (3 * n)) / 255) * (0.4 + (0.6 * distance) / (2 * n));
}

export function candidates(frames, clip, threshold, minSeconds) {
  const gap = minSeconds * clip.speed;
  const selected = [];
  const sorted = frames
    .filter(
      (f) =>
        f.score >= threshold &&
        f.time - clip.start >= gap &&
        clip.end - f.time >= gap,
    )
    .sort((a, b) => b.score - a.score);
  for (const f of sorted) {
    if (selected.every((other) => Math.abs(f.time - other.time) >= gap))
      selected.push(f);
    if (selected.length === 100) break;
  }
  return selected.sort((a, b) => a.time - b.time);
}

export function segments(clip, times) {
  const bounds = [
    clip.start,
    ...new Set(
      times.filter((t) => t > clip.start && t < clip.end).sort((a, b) => a - b),
    ),
    clip.end,
  ];
  return bounds
    .slice(1)
    .map((end, i) => ({
      ...clip,
      transition: i ? "None" : clip.transition,
      start: bounds[i],
      end,
    }));
}

export function waitFor(video, event, signal, begin) {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    function finish(error) {
      clearTimeout(timer);
      video.removeEventListener(event, ready);
      video.removeEventListener("error", fail);
      signal.removeEventListener("abort", fail);
      if (error) reject(error);
      else resolve();
    }
    const ready = () => finish();
    const fail = () =>
      finish(Error("Cannot read the video frame. Try another clip."));
    const timer = setTimeout(fail, 12000);
    video.addEventListener(event, ready);
    video.addEventListener("error", fail);
    signal.addEventListener("abort", fail);
    try {
      begin();
    } catch (e) {
      finish(e);
    }
  });
}

export async function detectScenes(url, clip, signal, progress) {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  const canvas = Object.assign(document.createElement("canvas"), {
    width: 96,
    height: 54,
  });
  const g = canvas.getContext("2d", { willReadFrequently: true });
  const read = async (time) => {
    if (video.currentTime !== time || video.seeking)
      await waitFor(video, "seeked", signal, () => (video.currentTime = time));
    signal.throwIfAborted();
    g.drawImage(video, 0, 0, 96, 54);
    return g.getImageData(0, 0, 96, 54);
  };
  const thumb = (image) => {
    g.putImageData(image, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.72);
  };
  try {
    await waitFor(video, "loadeddata", signal, () => (video.src = url));
    const span = clip.end - clip.start;
    const samples = Math.min(1200, Math.max(2, Math.ceil(span * 5)));
    const changes = [];
    let lastTime = clip.start,
      prev = await read(lastTime);
    for (let i = 1; i <= samples; i++) {
      const time = clip.start + ((span - 0.001) * i) / samples;
      const frame = await read(time);
      const score = difference(prev.data, frame.data);
      if (score >= 0.14) {
        let lo = lastTime,
          hi = time;
        for (let j = 0; j < 7 && hi - lo > 1 / 60; j++) {
          const mid = (lo + hi) / 2,
            probe = await read(mid);
          if (
            difference(prev.data, probe.data) <
            difference(probe.data, frame.data)
          )
            lo = mid;
          else hi = mid;
        }
        changes.push({
          time: hi,
          score,
          before: thumb(prev),
          after: thumb(frame),
        });
      }
      prev = frame;
      lastTime = time;
      progress(i / samples);
    }
    return changes;
  } finally {
    video.removeAttribute("src");
    video.load();
  }
}
