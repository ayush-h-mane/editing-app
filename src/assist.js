import { signature, samplesFor } from "./rhythm.js";
import { plan, pacing, rankFrame, highlightBins } from "./core.js";
import { vista } from "./demo.js";
import { waitFor, difference } from "./scenes.js";
let loading;
const luma = (pixels, i) =>
  pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114;
async function loadModel() {
  const { FaceDetector, FilesetResolver } =
    await import("@mediapipe/tasks-vision");
  return FaceDetector.createFromOptions(
    await FilesetResolver.forVisionTasks(import.meta.env.BASE_URL + "wasm"),
    {
      baseOptions: { modelAssetPath: import.meta.env.BASE_URL + "face.tflite" },
      minDetectionConfidence: 0.52,
    },
  );
}
export async function analyze(
  list,
  sources,
  seconds,
  length,
  progress,
  signal,
  mode,
  sceneAware = true,
) {
  let frames = [],
    count = 0;
  const ctx = Object.assign(document.createElement("canvas"), {
    width: 240,
    height: 136,
  }).getContext("2d", { willReadFrequently: true });
  const settings = pacing(list, seconds, length);
  let detector;
  if (list.some((c) => sources.get(c.id).type !== "demo")) {
    loading ??= loadModel().catch(() => {
      loading = null;
      return null;
    });
    detector = await Promise.race([
      loading,
      new Promise((resolve) => setTimeout(resolve, 5000)),
    ]);
  }
  const sampleCount = (c) =>
    Math.min(120, Math.max(3, Math.ceil((c.end - c.start) * 3)));
  const expected = list.reduce((sum, c) => sum + sampleCount(c), 0);
  const thumbs = new Map(),
    facesByClip = new Map();
  for (const c of list) {
    signal.throwIfAborted();
    const focus = [];
    facesByClip.set(c, focus);
    const { element, type, url } = sources.get(c.id);
    const v = type === "video" ? document.createElement("video") : element;
    let prev;
    try {
      if (type === "video") {
        v.playsInline = true;
        v.muted = true;
        v.preload = "auto";
        await waitFor(v, "loadeddata", signal, () => {
          v.src = url;
          v.load();
        });
      }
      const samples = sampleCount(c);
      for (let k = 0; k < samples; k++) {
        signal.throwIfAborted();
        const t = c.start + ((c.end - c.start) * (k + 0.5)) / samples;
        progress(++count, expected);
        if (type === "video" && (v.currentTime !== t || v.seeking))
          await waitFor(v, "seeked", signal, () => (v.currentTime = t));
        if (type === "demo") vista(ctx, 240, 136, t);
        else ctx.drawImage(v, 0, 0, 240, 136);
        if (count % 8 === 0)
          await new Promise((resolve) => setTimeout(resolve, 0));
        const data = ctx.getImageData(0, 0, 240, 136).data;
        const rgb = [0, 0, 0];
        let motion = 0,
          light = 0,
          detail = 0;
        for (let j = 4; j < data.length; j += 16) {
          const y = luma(data, j);
          light += y;
          rgb[0] += data[j];
          rgb[1] += data[j + 1];
          rgb[2] += data[j + 2];
          detail += Math.abs(y - luma(data, j - 4));
          if (prev)
            motion +=
              (Math.abs(prev[j] - data[j]) +
                Math.abs(prev[j + 1] - data[j + 1]) +
                Math.abs(prev[j + 2] - data[j + 2])) /
              3;
        }
        const boundary = sceneAware && !!prev && difference(prev, data) > 0.27;
        prev = data;
        let face = 0;
        try {
          const detections = detector?.detect(ctx.canvas).detections || [];
          face = detections.length;
          const rect = detections
            .map((d) => d.boundingBox)
            .filter(Boolean)
            .sort((a, b) => b.width * b.height - a.width * a.height)[0];
          if (rect)
            focus.push({
              time: t,
              x: (rect.originX + rect.width / 2) / 240,
              y: (rect.originY + rect.height / 2) / 136,
            });
        } catch {
          detector = null;
        }
        if (expected <= 240 || k % Math.ceil(samples / 10) === 0)
          thumbs.set(count, ctx.canvas.toDataURL("image/jpeg", 0.65));
        // A hard cut is a change of shot, not subject movement.
        const m = boundary ? 0 : motion / 8160;
        frames.push({
          c,
          t,
          order: count,
          face,
          boundary,
          signature: signature(data, 240, 136),
          stats: {
            motion: m,
            light: light / 8160,
            face,
            rgb: rgb.map((x) => x / 8160),
          },
          m,
          score: rankFrame(
            { face, m, light: light / 8160, detail: detail / 4080 },
            mode,
          ),
        });
      }
    } finally {
      if (type === "video") {
        v.removeAttribute("src");
        v.load();
      }
    }
  }
  if (sceneAware) highlightBins(frames);
  const shots = plan(frames, settings.seconds, settings.length);
  for (const shot of shots) shot.score = frames[shot.order - 1].score;
  return {
    shots,
    samples: new Map(
      shots.map((s) => [
        s.order,
        samplesFor(
          s,
          frames.filter((f) => f.c === frames[s.order - 1].c),
        ),
      ]),
    ),
    stats: new Map(shots.map((s) => [s.order, frames[s.order - 1].stats])),
    focus: new Map(
      shots.map((s) => [s.order, facesByClip.get(frames[s.order - 1].c)]),
    ),
    scenes: new Set(frames.map((f) => f.bin)).size,
    thumbs,
    faces: frames.filter((f) => f.face).length,
    ai: !!detector,
    count,
    fast: frames.filter((f) => f.m > 22).length > count * 0.3,
  };
}
