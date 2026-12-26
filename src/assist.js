import { FaceDetector, FilesetResolver } from "@mediapipe/tasks-vision";
import { plan } from "./core";
let detector;
export async function analyze(
  list,
  sources,
  seconds,
  length,
  progress,
  signal,
) {
  let frames = [],
    count = 0;
  const ctx = Object.assign(document.createElement("canvas"), {
    width: 240,
    height: 136,
  }).getContext("2d", { willReadFrequently: true });
  try {
    detector ??= await FaceDetector.createFromOptions(
      await FilesetResolver.forVisionTasks(import.meta.env.BASE_URL + "wasm"),
      {
        baseOptions: { modelAssetPath: import.meta.env.BASE_URL + "face.tflite" },
        minDetectionConfidence: 0.52,
      },
    );
  } catch (e) {
    console.warn(e);
  }
  for (const c of list) {
    let { element: v, type } = sources.get(c.id),
      prev;
    if (type !== "video") continue;
    const samples = Math.min(120, Math.ceil((c.end - c.start) * 3));
    for (let k = 0; k < samples; k++) {
      signal.throwIfAborted();
      const t = c.start + ((c.end - c.start) * (k + 0.5)) / samples;
      progress(++count);
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          v.onseeked = null;
          reject(Error("Frame read timed out"));
        }, 6000);
        v.onseeked = () => {
          clearTimeout(timer);
          v.onseeked = null;
          resolve();
        };
        v.currentTime = t;
      });
      ctx.drawImage(v, 0, 0, 240, 136);
      const data = ctx.getImageData(0, 0, 240, 136).data;
      let motion = 0,
        light = 0,
        detail = 0;
      for (let j = 4; j < data.length; j += 16) {
        light += data[j + 1];
        detail += Math.abs(data[j] - data[j - 4]);
        if (prev) motion += Math.abs(prev[j] - data[j]);
      }
      prev = data;
      let face = detector?.detect(ctx.canvas).detections.length || 0;
      const m = motion / 8160;
      frames.push({
        c,
        t,
        order: count,
        face,
        m,
        score:
          (face ? 42 : 0) +
          Math.min(m, 40) +
          Math.min(detail / 4080, 25) -
          Math.abs(light / 8160 - 128) * 0.27,
      });
    }
  }
  const shots = plan(frames, seconds, length);
  return {
    shots,
    faces: frames.filter((f) => f.face).length,
    ai: !!detector,
    count,
    fast: frames.filter((f) => f.m > 22).length > count * 0.3,
  };
}
