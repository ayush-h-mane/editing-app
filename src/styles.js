import { clamp } from "./core.js";

// Shadow and highlight colours, saturation and contrast.
const palettes = {
  Noir: [0x070707, 0xffffff, 0, 1.25],
  Cyanotype: [0x081843, 0xc2faff, 0, 1.15],
  Honey: [0x30140e, 0xffe399, 0.82, 1.15],
  Porcelain: [0x21244a, 0xfff1ed, 0.63, 0.96],
  Lagoon: [0x012b39, 0xffddac, 1.22, 1.23],
  Rose: [0x3b0f36, 0xffc4cf, 1, 1.05],
  Emerald: [0x042820, 0xe2ffba, 0.94, 1.18],
  Desert: [0x34110c, 0xffd09b, 0.48, 1.12],
  Midnight: [0x05091c, 0x9fcfff, 1, 1.25],
  Chrome: [0x0a1520, 0xeafaff, 0.43, 1.46],
  Faded: [0x433934, 0xfff2d3, 0.72, 0.96],
  Electric: [0x160032, 0xffedff, 1.72, 1.36],
};
export const filters = ["None", ...Object.keys(palettes)];
export const effects = [
  "None",
  "Vignette",
  "Light leak",
  "Mosaic",
  "Mirror",
  "Kaleidoscope",
  "Camcorder",
  "Echo",
  "Prism",
  "Letterbox",
  "Snow",
  "Dust",
  "Halftone",
];
export const motions = [
  "None",
  "Push in",
  "Pull out",
  "Drift left",
  "Drift right",
  "Float",
  "Heartbeat",
  "Handheld",
  "Rock",
  "Orbit",
];
export const entrances = [
  "None",
  "Fade",
  "Slide",
  "Rise",
  "Drop",
  "Spin",
  "Punch",
  "Bounce",
  "Wipe",
  "Iris",
];
export function tone(g, name, amount) {
  if (!Object.hasOwn(palettes, name) || !amount) return;
  const [dark, light, sat, contrast] = palettes[name];
  const img = g.getImageData(0, 0, g.canvas.width, g.canvas.height),
    d = img.data;
  const table = [16, 8, 0].map((shift) => {
    const a = (dark >> shift) & 255,
      b = (light >> shift) & 255;
    return Uint8ClampedArray.from(
      { length: 256 },
      (_, i) => a + (b - a) * clamp((i / 255 - 0.5) * contrast + 0.5, 0, 1),
    );
  });
  for (let i = 0; i < d.length; i += 4) {
    const y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    for (let j = 0; j < 3; j++) {
      const v = d[i + j];
      d[i + j] =
        v +
        (table[j][clamp(Math.round(y + (v - y) * sat), 0, 255)] - v) * amount;
    }
  }
  g.putImageData(img, 0, 0);
}

export function animate(g, c, t, duration) {
  const { width: w, height: h } = g.canvas;
  const p = t / duration,
    a = (c.motionMix ?? 65) / 100,
    r = t * 2 * Math.PI;
  const transform = (scale, x = 0, y = 0, angle = 0) => {
    g.translate(w * (0.5 + x), h * (0.5 + y));
    g.rotate(angle);
    g.scale(scale, scale);
    g.translate(-w / 2, -h / 2);
  };
  switch (c.motion) {
    case "Push in":
      transform(1 + 0.45 * a * p);
      break;
    case "Pull out":
      transform(1 + 0.45 * a * (1 - p));
      break;
    case "Drift left":
    case "Drift right":
      transform(
        1 + 0.4 * a,
        (c.motion === "Drift left" ? 1 : -1) * (0.5 - p) * 0.4 * a,
      );
      break;
    case "Float":
      transform(1 + 0.15 * a, 0, 0.07 * a * Math.sin(r * 0.4));
      break;
    case "Heartbeat":
      transform(1 + a * 0.16 * (0.5 + 0.5 * Math.cos(r * 1.6)) ** 4);
      break;
    case "Handheld":
      transform(
        1 + 0.11 * a,
        0.024 * a * Math.sin(r * 5.2),
        0.032 * a * Math.sin(r * 3.7),
        0.012 * a * Math.sin(r * 6.2),
      );
      break;
    case "Rock":
      transform(1 + 0.22 * a, 0, 0, 0.08 * a * Math.sin(r * 0.45));
      break;
    case "Orbit":
      transform(
        1 + 0.32 * a,
        0.14 * a * Math.cos(r * 0.32),
        0.14 * a * Math.sin(r * 0.32),
      );
      break;
  }
  const span = Math.min(
    c.animSeconds ?? 0.6,
    c.exit && c.exit !== "None" && c.entry && c.entry !== "None"
      ? duration / 2
      : duration,
  );
  for (const [style, elapsed, dir] of [
    [c.entry, t, 1],
    [c.exit, duration - t, -1],
  ]) {
    if (elapsed >= span || span <= 0) continue;
    const u = 1 - elapsed / span;
    switch (style) {
      case "Fade":
        g.globalAlpha *= 1 - u;
        break;
      case "Slide":
        g.translate(-w * u ** 3 * dir, 0);
        break;
      case "Rise":
      case "Drop":
        g.translate(0, h * u ** 3 * dir * (style === "Rise" ? 1 : -1));
        break;
      case "Spin":
        transform(1 - 0.8 * u, 0, 0, u * u * Math.PI * dir);
        break;
      case "Punch":
        transform(1 + 1.2 * u ** 3);
        g.globalAlpha *= 1 - u * u;
        break;
      case "Bounce":
        transform(1 + 1.7 * u * u - 2.7 * u ** 3);
        break;
      case "Wipe":
      case "Iris":
        g.beginPath();
        if (style === "Wipe") g.rect(dir === 1 ? 0 : w * u, 0, w * (1 - u), h);
        else
          g.arc(w / 2, h / 2, (Math.hypot(w, h) * (1 - u)) / 2, 0, Math.PI * 2);
        g.clip();
    }
  }
}
let buffer;
export function fx(g, name, a, t) {
  if (!a || !name || name === "None") return;
  const { width: w, height: h } = g.canvas;
  g.save();
  g.globalAlpha = a;
  const circle = (x, y, r, color) => {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, "transparent");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  };
  switch (name) {
    case "Vignette": {
      const grad = g.createRadialGradient(
        w / 2,
        h / 2,
        0.15 * Math.min(w, h),
        w / 2,
        h / 2,
        0.51 * Math.hypot(w, h),
      );
      grad.addColorStop(0, "transparent");
      grad.addColorStop(1, "#000");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      break;
    }
    case "Light leak":
      g.globalCompositeOperation = "screen";
      circle(
        w * (0.15 + 0.19 * Math.sin(t * 2)),
        h * 0.78,
        w * 0.63,
        "#ff5114",
      );
      circle(w * (0.93 + 0.15 * Math.cos(t)), h * 0.14, w * 0.45, "#fa3888");
      break;
    case "Letterbox":
      g.globalAlpha = 1;
      g.fillStyle = "black";
      g.fillRect(0, 0, w, h * a * 0.2);
      g.fillRect(0, h * (1 - a * 0.2), w, h * a * 0.2);
      break;
    case "Camcorder":
    case "Halftone": {
      const step = Math.max(4, Math.round(h / 100));
      g.fillStyle = "#050517";
      for (let y = 0; y < h; y += step) {
        if (name === "Camcorder") g.fillRect(0, y, w, step * 0.34);
        else
          for (let x = 0; x < w; x += step)
            g.fillRect(x, y, step * 0.52, step * 0.52);
      }
      if (name === "Camcorder") {
        g.fillStyle = "#ffffff38";
        g.fillRect(0, h * ((t * 0.42) % 1), w, h * 0.08);
      }
      break;
    }
    case "Snow":
    case "Dust": {
      g.fillStyle = "#fff";
      let seed = name === "Snow" ? 42 : Math.floor(t * 12) + 1;
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 180; i++) {
        const x = rand(),
          y = rand(),
          s = rand();
        g.beginPath();
        g.arc(
          w * (x + 0.022 * Math.sin(t * 2 + i)),
          h * ((y + t * (0.06 + s * 0.18)) % 1),
          Math.max(0.6, h * (0.001 + 0.004 * s * s)),
          0,
          Math.PI * 2,
        );
        g.fill();
      }
      break;
    }
    default: {
      buffer ??= document.createElement("canvas");
      const shrink =
        name === "Mosaic" ? 1 + Math.floor((a * Math.min(w, h)) / 24) : 1;
      const bw = Math.ceil(w / shrink),
        bh = Math.ceil(h / shrink);
      if (buffer.width !== bw || buffer.height !== bh) {
        buffer.width = bw;
        buffer.height = bh;
      }
      buffer.getContext("2d").drawImage(g.canvas, 0, 0, bw, bh);
      if (name === "Mosaic") {
        g.imageSmoothingEnabled = false;
        g.globalAlpha = 1;
        g.drawImage(buffer, 0, 0, w, h);
      }
      if (name === "Mirror" || name === "Kaleidoscope") {
        g.translate(w, 0);
        g.scale(-1, 1);
        g.drawImage(buffer, 0, 0, w / 2, h, 0, 0, w / 2, h);
        if (name === "Kaleidoscope") {
          g.translate(0, h);
          g.scale(1, -1);
          g.drawImage(g.canvas, 0, 0, w, h / 2, 0, 0, w, h / 2);
        }
      }
      if (name === "Echo" || name === "Prism") {
        g.globalAlpha = a * 0.45;
        if (name === "Prism") g.globalCompositeOperation = "screen";
        for (const side of [-1, 1])
          g.drawImage(buffer, w * side * (0.04 + 0.03 * Math.cos(3 * t)), 0);
      }
    }
  }
  g.restore();
}
