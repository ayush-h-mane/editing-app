import { clamp } from "./core.js";
import { applyLut, compileLut } from "./lut.js";
export function audioPeak(samples) {
  let energy = 0;
  for (const v of samples) energy += v * v;
  return Math.sqrt(energy / Math.max(1, samples.length));
}
export function duckGain(level, depth, threshold, previous, elapsed) {
  if (!depth) return 1;
  const db = 20 * Math.log10(Math.max(1e-8, level));
  const amount = clamp((db - threshold) / 6, 0, 1);
  const target = 10 ** ((-clamp(depth, 0, 30) * amount) / 20);
  const response = target < previous ? 0.035 : 0.35;
  return (
    target + (previous - target) * Math.exp(-Math.max(0, elapsed) / response)
  );
}
export function inspectAudio(samples, rate) {
  const hop = Math.max(1, Math.round(rate * 0.025)),
    energy = [],
    peaks = new Float32Array(512);
  for (let i = 0; i < samples.length; i += hop) {
    let sum = 0;
    for (let j = i; j < Math.min(i + hop, samples.length); j++) {
      const k = Math.floor((j / samples.length) * 512);
      peaks[k] = Math.max(peaks[k], Math.abs(samples[j]));
      sum += samples[j] * samples[j];
    }
    energy.push(Math.sqrt(sum / hop));
  }
  const beats = [];
  for (let i = 1; i < energy.length - 1; i++) {
    const prev = energy.slice(Math.max(0, i - 12), i);
    const baseline = prev.reduce((a, b) => a + b, 0) / prev.length;
    const t = (i * hop) / rate;
    if (
      energy[i] > 0.035 &&
      energy[i] > baseline * 1.6 &&
      energy[i] > energy[i - 1] * 1.3 &&
      energy[i] >= energy[i + 1] &&
      t - (beats.at(-1) ?? -1) > 0.23
    )
      beats.push(t);
  }
  return { beats, peaks: Array.from(peaks) };
}
export function waveform(canvas, m) {
  const g = canvas.getContext("2d");
  g.fillStyle = "#1a252b";
  g.fillRect(0, 0, 512, 100);
  g.fillStyle = "#6ed6b0";
  m.peaks.forEach((v, i) => g.fillRect(i, 50 - v * 48, 1, 1 + 96 * v));
  g.fillStyle = "#ffcb72";
  for (const t of m.beats) g.fillRect((t / m.seconds) * 512, 0, 1, 100);
}
export function curve(c, channel) {
  const temp = (c.warmth || 0) * [1, 0, -1][channel],
    gain = 2 ** (c.exposure || 0);
  return Uint8ClampedArray.from({ length: 256 }, (_, v) => {
    const a = clamp((v * gain) / 255, 0, 1);
    return (
      a * 255 +
      temp * 4 * a * (1 - a) +
      (c.shadows || 0) * (1 - a) ** 3 +
      (c.highlights || 0) * a ** 3
    );
  });
}
export function grade(g, c, table) {
  const { width: w, height: h } = g.canvas;
  const adjust = c.shadows || c.highlights || c.warmth || c.exposure;
  const lut = table && c.lutMix !== 0 && compileLut(table);
  if (adjust || lut) {
    const image = g.getImageData(0, 0, w, h),
      p = image.data;
    if (adjust) {
      const [r, green, b] = [0, 1, 2].map((i) => curve(c, i));
      for (let i = 0; i < p.length; i += 4) {
        p[i] = r[p[i]];
        p[i + 1] = green[p[i + 1]];
        p[i + 2] = b[p[i + 2]];
      }
    }
    if (lut) applyLut(p, lut, (c.lutMix ?? 100) / 100);
    g.putImageData(image, 0, 0);
  }
  if (c.vignette) {
    const gradient = g.createRadialGradient(
      w / 2,
      h / 2,
      Math.min(w, h) * 0.19,
      w / 2,
      h / 2,
      Math.hypot(w, h) / 2,
    );
    gradient.addColorStop(0, "transparent");
    gradient.addColorStop(1, "rgba(0,0,0," + c.vignette / 100 + ")");
    g.save();
    g.fillStyle = gradient;
    g.fillRect(0, 0, w, h);
    g.restore();
  }
}
export function scope(canvas, source) {
  const g = canvas.getContext("2d", { willReadFrequently: true });
  g.drawImage(source, 0, 0, 256, 96);
  const data = g.getImageData(0, 0, 256, 96).data;
  g.fillStyle = "#111319";
  g.fillRect(0, 0, 256, 96);
  g.globalCompositeOperation = "screen";
  for (let i = 0; i < 3; i++) {
    const bins = new Uint32Array(256);
    for (let j = i; j < data.length; j += 4) bins[data[j]]++;
    g.fillStyle = ["#fa4848", "#3bea82", "#4d76fa"][i];
    const max = Math.log(1 + Math.max(...bins));
    bins.forEach((count, x) =>
      g.fillRect(x, 96, 1, (-94 * Math.log(1 + count)) / max),
    );
  }
  g.globalCompositeOperation = "source-over";
}
export function mixer(ctx, bus) {
  const input = ctx.createGain(),
    out = ctx.createGain(),
    pan = ctx.createStereoPanner();
  const eq = ["lowshelf", "peaking", "highshelf"].map((type, i) => {
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = [160, 1500, 6500][i];
    return filter;
  });
  input.connect(eq[0]).connect(eq[1]).connect(eq[2]).connect(pan).connect(out);
  out.connect(ctx.destination);
  out.connect(bus);
  return {
    input,
    update(m) {
      eq.forEach((filter, i) =>
        filter.gain.setTargetAtTime(
          m[["bass", "mid", "treble"][i]] || 0,
          ctx.currentTime,
          0.01,
        ),
      );
      pan.pan.setTargetAtTime(m.balance || 0, ctx.currentTime, 0.01);
      out.gain.setTargetAtTime(m.master ?? 1, ctx.currentTime, 0.01);
    },
  };
}
