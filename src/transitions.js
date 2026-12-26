import { clamp, duration } from "./core.js";

export { transitions, transitionTime } from "./core.js";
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
    case "Fan":
      g.beginPath();
      for (let i = 0; i < 4; i++) {
        g.moveTo(w / 2, h / 2);
        g.arc(
          w / 2,
          h / 2,
          Math.hypot(w, h),
          (i * Math.PI) / 2,
          ((i + p) * Math.PI) / 2,
        );
        g.closePath();
      }
      reveal();
      break;
    case "Barn doors":
      g.drawImage(previous, 0, 0, w, h / 2, 0, (-h * p) / 2, w, h / 2);
      g.drawImage(previous, 0, h / 2, w, h / 2, 0, (h * (1 + p)) / 2, w, h / 2);
      break;
    case "Strips":
    case "Venetian": {
      const n = 12;
      for (let i = 0; i < n; i++) {
        const u = Math.min(1, Math.max(0, p * 1.5 - (i * 0.5) / (n - 1)));
        if (name === "Strips")
          g.drawImage(
            previous,
            0,
            (h * i) / n,
            w,
            h / n,
            w * u * (i % 2 ? 1 : -1),
            (h * i) / n,
            w,
            h / n,
          );
        else if (u < 1)
          g.drawImage(
            previous,
            (w * i) / n,
            0,
            w / n,
            h,
            (w * (i + u * 0.5)) / n,
            0,
            (w * (1 - u)) / n,
            h,
          );
      }
      break;
    }
    case "Page turn":
      g.drawImage(previous, 0, 0, w * (1 - p), h);
      g.globalAlpha = Math.sin(p * Math.PI) * 0.65;
      {
        const edge = w * (1 - p);
        const grad = g.createLinearGradient(edge - w * 0.15, 0, edge, 0);
        grad.addColorStop(0, "transparent");
        grad.addColorStop(1, "black");
        g.fillStyle = grad;
        g.fillRect(edge - w * 0.15, 0, w * 0.15, h);
      }
      break;
    case "Diamond wipe":
      g.beginPath();
      g.moveTo(w / 2, h * (0.5 - p));
      g.lineTo(w * (0.5 + p), h / 2);
      g.lineTo(w / 2, h * (0.5 + p));
      g.lineTo(w * (0.5 - p), h / 2);
      g.closePath();
      reveal();
      break;
    case "Whip right":
      g.drawImage(g.canvas, -w * (1 - p), 0);
      g.drawImage(previous, w * p, 0, w, h);
      break;
    case "Slide down":
      g.drawImage(g.canvas, 0, -h * (1 - p));
      g.drawImage(previous, 0, h * p, w, h);
      break;
    case "Checker":
      g.beginPath();
      for (let i = 0; i < 10; i++)
        for (let j = 0; j < 6; j++) {
          const a = Math.min(1, Math.max(0, p * 2 - ((i + j) % 2)));
          if (a > 0) g.rect((i * w) / 10, (j * h) / 6, (w * a) / 10, h / 6);
        }
      reveal();
      break;
    case "Spin out":
      g.translate(w / 2, h / 2);
      g.rotate(p * p * Math.PI);
      g.scale(1 - p, 1 - p);
      g.globalAlpha = 1 - p * p;
      g.drawImage(previous, -w / 2, -h / 2, w, h);
      break;
    case "Lens zoom": {
      const scale = 1 + (1 - p) ** 2;
      g.drawImage(
        g.canvas,
        (-w * (scale - 1)) / 2,
        (-h * (scale - 1)) / 2,
        w * scale,
        h * scale,
      );
      g.globalAlpha = 1 - p;
      g.drawImage(previous, -w * p, -h * p, w * (1 + 2 * p), h * (1 + 2 * p));
      break;
    }
    case "Curtains":
      g.drawImage(previous, 0, 0, w / 2, h, (-w * p) / 2, 0, w / 2, h);
      g.drawImage(previous, w / 2, 0, w / 2, h, (w * (1 + p)) / 2, 0, w / 2, h);
      break;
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
