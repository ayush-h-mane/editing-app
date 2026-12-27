import { clamp } from "./core.js";
export const properties = ["x", "y", "scale", "rotation", "opacity", "volume"];
export function pose(layer, time) {
  const list = layer.keys;
  if (!list.length) return layer;
  const i = list.findIndex((k) => k.time >= time);
  if (i < 0) return list.at(-1);
  if (i === 0 || list[i].time === time) return list[i];
  const a = list[i - 1],
    b = list[i],
    u = (time - a.time) / (b.time - a.time);
  const f =
    layer.ease === "Hold"
      ? 0
      : layer.ease === "Smooth"
        ? u * u * (3 - 2 * u)
        : u;
  return Object.fromEntries(
    properties.map((k) => [k, a[k] + (b[k] - a[k]) * f]),
  );
}
export function keyAt(layer, time, patch = {}) {
  const frame = {
    time,
    ...Object.fromEntries(properties.map((k) => [k, pose(layer, time)[k]])),
    ...patch,
  };
  layer.keys = layer.keys
    .filter((k) => Math.abs(time - k.time) > 0.005)
    .concat(frame)
    .sort((a, b) => a.time - b.time);
}
export function strength(l, time) {
  return l.fade ? clamp(Math.min(time, l.length - time) / l.fade, 0, 1) : 1;
}
export function knockout(data, color, radius) {
  const rgb = parseInt(color.slice(1), 16),
    r = rgb >> 16,
    g = (rgb >> 8) & 255,
    b = rgb & 255;
  for (let i = 0; i < data.length; i += 4) {
    const d =
      (data[i] - r) ** 2 + (data[i + 1] - g) ** 2 + (data[i + 2] - b) ** 2;
    if (d < (radius + 32) ** 2)
      data[i + 3] *= clamp((Math.sqrt(d) - radius) / 32, 0, 1);
  }
}
let scratch;
export function composite(ctx, l, v, time) {
  const { width: w, height: h } = ctx.canvas;
  const p = pose(l, time),
    vw = v.videoWidth || v.naturalWidth,
    vh = v.videoHeight || v.naturalHeight;
  if (!vw || !vh || v.readyState < 2) return;
  const scale = (Math.min(w / vw, h / vh) * p.scale) / 100,
    a = vw * scale,
    b = vh * scale;
  ctx.save();
  ctx.globalAlpha = (p.opacity / 100) * strength(l, time);
  ctx.globalCompositeOperation = l.blend;
  ctx.translate((p.x * w) / 100, (p.y * h) / 100);
  ctx.rotate((p.rotation * Math.PI) / 180);
  if (l.mask !== "None") {
    ctx.beginPath();
    if (l.mask === "Ellipse")
      ctx.ellipse(0, 0, a / 2, b / 2, 0, 0, 2 * Math.PI);
    else if (l.mask === "Circle")
      ctx.arc(0, 0, Math.min(a, b) / 2, 0, Math.PI * 2);
    else if (l.mask === "Diamond") {
      ctx.moveTo(0, -b / 2);
      ctx.lineTo(a / 2, 0);
      ctx.lineTo(0, b / 2);
      ctx.lineTo(-a / 2, 0);
    } else ctx.roundRect(-a / 2, -b / 2, a, b, Math.min(a, b) * 0.14);
    ctx.clip();
  }
  if (l.tolerance) {
    scratch ??= document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true });
    const ratio = Math.min(1, 1280 / Math.max(vw, vh)),
      sw = Math.max(1, Math.round(vw * ratio)),
      sh = Math.max(1, Math.round(vh * ratio));
    if (scratch.canvas.width !== sw || scratch.canvas.height !== sh) {
      scratch.canvas.width = sw;
      scratch.canvas.height = sh;
    }
    scratch.clearRect(0, 0, sw, sh);
    scratch.drawImage(v, 0, 0, sw, sh);
    const img = scratch.getImageData(0, 0, sw, sh);
    knockout(img.data, l.color, l.tolerance);
    scratch.putImageData(img, 0, 0);
    v = scratch.canvas;
  }
  ctx.drawImage(v, -a / 2, -b / 2, a, b);
  ctx.restore();
}
function timestamp(s) {
  let ms = Math.round(s * 1000);
  return (
    [
      Math.floor(ms / 3600000),
      Math.floor(ms / 60000) % 60,
      Math.floor(ms / 1000) % 60,
    ]
      .map((n) => String(n).padStart(2, "0"))
      .join(":") +
    "," +
    String(ms % 1000).padStart(3, "0")
  );
}
export function subtitles(titles, web = false) {
  const stamp = (s) => (web ? timestamp(s).replace(",", ".") : timestamp(s));
  return (
    (web ? "WEBVTT\r\n\r\n" : "") +
    [...titles]
      .filter((l) => l.body.trim())
      .sort((a, b) => a.start - b.start)
      .map((l, i) =>
        [
          i + 1,
          stamp(l.start) + " --> " + stamp(l.end),
          web
            ? l.body
                .trim()
                .replaceAll("&", "&amp;")
                .replaceAll("<", "&lt;")
                .replaceAll(">", "&gt;")
            : l.body.trim(),
        ].join("\r\n"),
      )
      .join("\r\n\r\n")
  );
}
export function parseCaptions(text) {
  const seconds = (s) =>
    s
      .replace(",", ".")
      .split(":")
      .reduce((a, n) => 60 * a + Number(n), 0);
  return text
    .replaceAll("\r", "")
    .split(/\n[ \t]*\n/)
    .flatMap((block) => {
      const lines = block.trim().split("\n"),
        i = lines.findIndex((line) => line.includes("-->"));
      if (i < 0) return [];
      const [from, to] = lines[i].trim().split(/\s+-->\s+/);
      if (!to) return [];
      const start = seconds(from),
        end = seconds(to.split(/\s/)[0]),
        body = lines
          .slice(i + 1)
          .join("\n")
          .replace(/<[^>]*>/g, "")
          .replaceAll("&lt;", "<")
          .replaceAll("&gt;", ">")
          .replaceAll("&amp;", "&")
          .trim();
      return Number.isFinite(end) && end > start && start >= 0 && body
        ? [
            {
              start,
              end,
              body,
              caption: true,
              x: 50,
              y: 85,
              size: 40,
              weight: 700,
              color: "#ffffff",
              style: "Box",
            },
          ]
        : [];
    });
}
