import { clamp, duration } from "./core.js";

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
];
export function transitionTime(c) {
  return c && transitions.includes(c.transition) && c.transition !== "None"
    ? Math.min(duration(c), clamp(c.transitionSeconds ?? 0.45, 0.05, 3))
    : 0;
}
export function ease(p, curve) {
  p = clamp(p, 0, 1);
  if (curve === "Linear") return p;
  if (curve === "Accelerate") return p * p;
  if (curve === "Decelerate") return 1 - (1 - p) ** 2;
  return p * p * (3 - 2 * p);
}

// The incoming frame is already on the destination. Composite the outgoing
// frame over it before titles, secondary tracks and the node graph.
export function blend(g, previous, name, p) {
  if (name === "None" || p >= 1) return;
  const { width: w, height: h } = g.canvas;
  g.save();
  const full = () => g.drawImage(previous, 0, 0, w, h);
  const reveal = () => {
    g.rect(0, 0, w, h);
    g.clip("evenodd");
    full();
  };
  switch (name) {
    case "Push left":
    case "Push up": {
      const x = name === "Push left" ? w : 0,
        y = x ? 0 : h;
      g.drawImage(g.canvas, x * (1 - p), y * (1 - p));
      g.drawImage(previous, -x * p, -y * p, w, h);
      break;
    }
    case "Aperture":
      g.beginPath();
      g.arc(w / 2, h / 2, (Math.hypot(w, h) * p) / 2, 0, Math.PI * 2);
      g.closePath();
      reveal();
      break;
    case "Diagonal":
      g.beginPath();
      g.moveTo(-w, 0);
      g.lineTo(w * 1.4 * p, 0);
      g.lineTo(w * (1.4 * p - 0.4), h);
      g.lineTo(-w, h);
      g.closePath();
      reveal();
      break;
    case "Shutters":
    case "Split": {
      const n = name === "Split" ? 1 : 9;
      g.beginPath();
      for (let i = 0; i < n; i++)
        g.rect(((i + 0.5 - p / 2) * w) / n, 0, (w * p) / n, h);
      reveal();
      break;
    }
    case "Clock":
      g.beginPath();
      g.moveTo(w / 2, h / 2);
      g.arc(
        w / 2,
        h / 2,
        Math.hypot(w, h),
        -Math.PI / 2,
        (2 * p - 0.5) * Math.PI,
      );
      g.closePath();
      reveal();
      break;
    case "Tiles":
      g.beginPath();
      for (let i = 0; i < 12; i++)
        for (let j = 0; j < 8; j++) {
          const a = clamp((p - (i + j) / 24) * 4, 0, 1);
          if (a)
            g.rect(
              ((i + 0.5 - a / 2) * w) / 12,
              ((j + 0.5 - a / 2) * h) / 8,
              (w * a) / 12,
              (h * a) / 8,
            );
        }
      reveal();
      break;
    case "Zoom":
      g.globalAlpha = 1 - p;
      g.drawImage(
        previous,
        (-w * p) / 2,
        (-h * p) / 2,
        w * (1 + p),
        h * (1 + p),
      );
      break;
    case "Film burn":
      g.globalAlpha = 1 - p;
      full();
      g.globalAlpha = Math.sin(Math.PI * p);
      g.globalCompositeOperation = "screen";
      {
        const grad = g.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, "#ff4c05");
        grad.addColorStop(p, "#fff6ca");
        grad.addColorStop(1, "#b10a41");
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
      }
      break;
    case "Dip black":
      if (p < 0.5) full();
      g.globalAlpha = 1 - Math.abs(2 * p - 1);
      g.fillStyle = "#000";
      g.fillRect(0, 0, w, h);
      break;
    default:
      g.globalAlpha = 1 - p;
      full();
  }
  g.restore();
}

// Keep only the two cuts nearest playback. Independent decoders allow an
// edit between two segments of the same media without seeking the player.
const cache = new Map();
export function hold(c, source, refresh) {
  if (source.type !== "video") return source.element;
  const time = Math.max(c.start, c.end - 0.035);
  let item = cache.get(c);
  if (!item || item.url !== source.url || item.time !== time) {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    item = { v, time, url: source.url, ready: false };
    cache.set(c, item);
    v.onloadedmetadata = () => {
      v.currentTime = time;
    };
    v.onseeked = () => {
      item.ready = true;
      refresh();
    };
    v.src = source.url;
  }
  cache.delete(c);
  cache.set(c, item);
  if (cache.size > 2) {
    const key = cache.keys().next().value,
      old = cache.get(key).v;
    cache.delete(key);
    old.onloadedmetadata = old.onseeked = null;
    old.removeAttribute("src");
    old.load();
  }
  return item.ready ? item.v : null;
}
