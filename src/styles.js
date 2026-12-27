import { clamp } from "./core.js";

// Shadow and highlight colours, saturation and contrast.
const palettes = {
  "Blue hour": [0x191533, 0x9ce5ff, 0.74, 1.21],
  "Sepia print": [0x221408, 0xffe4ac, 0, 1.16],
  Tungsten: [0x180907, 0xffba75, 1.32, 1.18],
  Glacier: [0x0d2540, 0xcefcff, 0.26, 1.32],
  Pastel: [0x594260, 0xfff5cf, 0.75, 0.86],
  Carbon: [0x030506, 0xdfeced, 0.19, 1.68],
  Orchid: [0x200934, 0xffb8d9, 1.3, 1.25],
  Autumn: [0x1f100a, 0xffd6ab, 1.55, 1.12],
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
  Copper: [0x112733, 0xffb481, 0.92, 1.21, 0xa76c4c],
  Silver: [0x0d1420, 0xfffaed, 0, 1.31, 0x91938c],
  Daybreak: [0x261f4a, 0xffefae, 0.87, 1.05, 0xec8d72],
  Marine: [0x071022, 0xfbf4da, 0.86, 1.28, 0x398e95],
  Cobalt: [0x16163d, 0xe6f3ff, 1.15, 1.09, 0x4456a8],
  Olive: [0x081f18, 0xffebc1, 0.68, 1.21, 0x888c4d],
  Peach: [0x492535, 0xfffdde, 0.88, 0.94, 0xf5a883],
  "Teal shadows": [0x031e25, 0xffe4bc, 1.18, 1.21, 0x717369],
  "Dusty lilac": [0x30283e, 0xffefe4, 0.66, 0.92, 0xa68196],
  "Silver bleach": [0x071218, 0xf5ffff, 0.32, 1.74, 0x747773],
  "Red velvet": [0x230813, 0xffeeb9, 1.42, 1.25, 0xc24a38],
  "Cafe noir": [0x171315, 0xffe5be, 0.62, 1.34, 0x795044],
  "Arctic dusk": [0x0b173a, 0xfffafa, 0.9, 1.19, 0x569aba],
  "Mint film": [0x113327, 0xfff8cd, 0.78, 1.04, 0x8cab85],
  "Neon violet": [0x14032f, 0xffe9fa, 1.58, 1.45, 0x94369e],
  Twilight: [0x070f34, 0xffced6, 1.13, 1.24, 0x94468a],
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
  "Film grain",
  "RGB split",
  "Solarize",
  "Bloom",
  "Tunnel",
  "Glitch",
  "Rain",
  "Soft focus",
  "Tilt shift",
  "Radial blur",
  "Split field",
  "Anamorphic",
  "Posterize",
  "Edge ink",
  "Heat haze",
  "Bokeh",
  "Sharpen",
  "Emboss",
  "Duotone",
  "Streaks",
  "VHS drift",
  "Light rays",
  "Lens ripple",
  "Speed streak",
  "Glass flutes",
  "Print dots",
  "Halation",
  "Star filter",
  "Venetian glass",
  "Color fringe",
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
  "Dolly rise",
  "Dolly fall",
  "Whip pan",
  "Vertigo",
  "Pendulum",
  "Swing zoom",
  "Ken Burns",
  "Crane",
  "Rack zoom",
  "Figure eight",
  "Snap pan",
  "Breathing",
  "Parallax pan",
  "Drift zoom",
  "Spiral",
  "Whip tilt",
  "Impact zoom",
  "Diagonal drift",
  "Sway roll",
  "Double pulse",
  "Arc follow",
  "Dolly bounce",
  "Roll drift",
  "Crash pull",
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
  "Stretch",
  "Roll",
  "Tilt",
  "Curtain",
  "Snap",
  "Fold",
  "Elastic",
  "Swing",
  "Diamond",
  "Flip up",
  "Sweep",
  "Shutter",
  "Iris wide",
  "Backspin",
  "Glide",
  "Corner peel",
  "Fan open",
  "Slingshot",
  "Center slit",
  "Card toss",
  "Corner iris",
  "Spring slide",
  "Window blinds",
];
export function tone(g, name, amount) {
  if (!Object.hasOwn(palettes, name) || !amount) return;
  const [dark, light, sat, contrast, mid] = palettes[name];
  const img = g.getImageData(0, 0, g.canvas.width, g.canvas.height),
    d = img.data;
  const table = [16, 8, 0].map((shift) => {
    const a = (dark >> shift) & 255,
      b = (light >> shift) & 255;
    return Uint8ClampedArray.from({ length: 256 }, (_, i) => {
      const x = clamp((i / 255 - 0.5) * contrast + 0.5, 0, 1);
      if (mid === undefined) return a + (b - a) * x;
      const m = (mid >> shift) & 255;
      return a * (1 - x) ** 2 + 2 * x * (1 - x) * m + b * x * x;
    });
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
  const u0 = t / duration;
  const p = c.smoothMotion ? u0 * u0 * (3 - 2 * u0) : u0,
    a = (c.motionMix ?? 65) / 100,
    r = t * 2 * Math.PI * (c.motionRate ?? 1);
  const transform = (scale, x = 0, y = 0, angle = 0) => {
    g.translate(w * (0.5 + x), h * (0.5 + y));
    g.rotate(angle);
    g.scale(scale, scale);
    g.translate(-w / 2, -h / 2);
  };
  switch (c.motion) {
    case "Ken Burns":
      transform(
        1 + a * (0.12 + 0.42 * p),
        a * (0.04 - 0.24 * p),
        a * (0.12 * p - 0.04),
      );
      break;
    case "Crane":
      transform(
        1 + 0.43 * a,
        0.11 * a * Math.sin(p * Math.PI),
        0.2 * a * Math.cos(p * Math.PI),
      );
      break;
    case "Parallax pan":
      transform(
        1 + 0.46 * a,
        a * 0.2 * Math.cos(Math.PI * p),
        a * 0.04 * Math.sin(2 * Math.PI * p),
      );
      break;
    case "Drift zoom":
      transform(
        1 + a * (0.17 + 0.37 * p),
        0.08 * a * Math.sin(r * 0.17),
        0.07 * a * Math.cos(r * 0.21),
      );
      break;
    case "Spiral":
      transform(1 + a * 0.7 * p, 0, 0, a * 0.38 * p);
      break;
    case "Arc follow":
      transform(
        1 + 0.38 * a,
        0.16 * a * Math.cos(Math.PI * p),
        0.13 * a * Math.sin(Math.PI * p),
      );
      break;
    case "Dolly bounce":
      transform(
        1 + a * (0.2 * p + 0.14 * Math.abs(Math.sin(r * 0.5))),
        0,
        a * 0.04 * Math.sin(r * 0.5),
      );
      break;
    case "Roll drift":
      transform(
        1 + 0.5 * a,
        0.065 * a * Math.sin(r * 0.35),
        0,
        0.14 * a * (2 * p - 1),
      );
      break;
    case "Crash pull":
      transform(1 + 0.8 * a * Math.exp(-6 * p));
      break;
    case "Impact zoom":
      transform(1 + a * 0.48 * Math.exp(-140 * (p - 0.42) ** 2));
      break;
    case "Diagonal drift":
      transform(1 + 0.32 * a, (p - 0.5) * a * 0.3, (0.5 - p) * a * 0.3);
      break;
    case "Sway roll":
      transform(
        1 + 0.32 * a,
        0.045 * a * Math.sin(r),
        0,
        0.08 * a * Math.cos(r),
      );
      break;
    case "Double pulse":
      transform(
        1 +
          0.32 *
            a *
            (Math.exp(-190 * (p - 0.27) ** 2) +
              0.65 * Math.exp(-190 * (p - 0.55) ** 2)),
      );
      break;
    case "Whip tilt":
      transform(1 + 0.6 * a, 0, 0.27 * a * Math.tanh(16 * (p - 0.5)));
      break;
    case "Rack zoom":
      transform(1 + (0.58 * a * (1 + Math.tanh(12 * (p - 0.5)))) / 2);
      break;
    case "Figure eight":
      transform(
        1 + 0.27 * a,
        0.12 * a * Math.sin(0.27 * r),
        0.09 * a * Math.sin(0.54 * r),
      );
      break;
    case "Snap pan":
      transform(
        1 + 0.55 * a,
        a *
          0.23 *
          (Math.tanh(30 * (p - 0.25)) - Math.tanh(30 * (p - 0.75)) - 1),
      );
      break;
    case "Breathing":
      transform(1 + 0.065 * a * (1 - Math.cos(0.32 * r)));
      break;
    case "Dolly rise":
    case "Dolly fall":
      transform(
        1 + 0.42 * a,
        0,
        (c.motion === "Dolly rise" ? 1 : -1) * (0.5 - p) * 0.4 * a,
      );
      break;
    case "Whip pan":
      transform(1 + 0.56 * a, 0.26 * a * Math.tanh(15 * (0.5 - p)));
      break;
    case "Vertigo":
      transform(1 + 0.65 * a * p * p, 0, -0.2 * a * p * p, 0.09 * a * p);
      break;
    case "Pendulum":
      transform(
        1 + 0.38 * a,
        0.1 * a * Math.sin(r * 0.34),
        0.03 * a * Math.cos(r * 0.68),
        0.08 * a * Math.sin(r * 0.34),
      );
      break;
    case "Swing zoom":
      transform(
        1 + 0.2 * a * (1 + Math.sin(r * 0.45)),
        0,
        0,
        0.035 * a * Math.cos(r * 0.45),
      );
      break;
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
      case "Fold":
        g.transform(1 - u, 0, 0.22 * u, 1, 0, 0);
        g.globalAlpha *= 1 - u;
        break;
      case "Shutter":
        g.beginPath();
        for (let i = 0; i < 7; i++)
          g.rect(0, (h * i) / 7, w, (h * (1 - u)) / 7);
        g.clip();
        break;
      case "Iris wide":
        g.beginPath();
        g.ellipse(
          w / 2,
          h / 2,
          w * 0.71 * (1 - u),
          h * 0.71 * (1 - u),
          0,
          0,
          Math.PI * 2,
        );
        g.clip();
        break;
      case "Backspin":
        transform(1 + u, 0, 0, -Math.PI * u ** 3 * dir);
        g.globalAlpha *= 1 - u;
        break;
      case "Corner peel":
        g.translate(w * u * dir, h * u);
        transform(1 - u * 0.4, 0, 0, dir * u * 0.65);
        break;
      case "Fan open":
        g.translate(w / 2, h);
        g.rotate(u * dir * 1.55);
        g.translate(-w / 2, -h);
        g.globalAlpha *= 1 - u;
        break;
      case "Slingshot":
        g.translate(w * dir * u * u * (2.4 * u - 1.4), 0);
        transform(1 + 0.15 * Math.sin(u * Math.PI));
        break;
      case "Card toss":
        g.translate(w * 0.65 * dir * u, h * (u * u * 1.6 - 0.45 * u));
        transform(1 - 0.45 * u, 0, 0, dir * u * 1.4);
        g.globalAlpha *= 1 - u * u;
        break;
      case "Corner iris":
        g.beginPath();
        g.arc(dir === 1 ? 0 : w, 0, Math.hypot(w, h) * (1 - u), 0, 2 * Math.PI);
        g.clip();
        break;
      case "Spring slide":
        g.translate(w * dir * u * u * Math.cos(10 * (1 - u)), 0);
        g.globalAlpha *= 1 - u ** 4;
        break;
      case "Window blinds":
        g.beginPath();
        for (let i = 0; i < 10; i++)
          g.rect((w * (i + u / 2)) / 10, 0, (w * (1 - u)) / 10, h);
        g.clip();
        break;
      case "Center slit":
        g.beginPath();
        g.rect((w * u) / 2, 0, w * (1 - u), h);
        g.clip();
        break;
      case "Glide":
        g.translate(w * 0.28 * u * u * dir, h * 0.12 * u * u * dir);
        g.globalAlpha *= 1 - u * u;
        break;
      case "Elastic":
        transform(1 - u ** 3 * Math.cos(16 * (1 - u)));
        break;
      case "Swing":
        g.translate(w / 2, 0);
        g.rotate(dir * u * u * Math.PI * 0.48);
        g.translate(-w / 2, 0);
        g.globalAlpha *= 1 - u * u;
        break;
      case "Diamond":
        g.beginPath();
        g.moveTo(w / 2, h * (u - 0.5));
        g.lineTo(w * (1.5 - u), h / 2);
        g.lineTo(w / 2, h * (1.5 - u));
        g.lineTo(w * (u - 0.5), h / 2);
        g.closePath();
        g.clip();
        break;
      case "Flip up":
        g.translate(0, h * u);
        g.scale(1, 1 - u);
        break;
      case "Sweep":
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(w * 1.4 * (1 - u), 0);
        g.lineTo(w * (1 - 1.4 * u), h);
        g.lineTo(0, h);
        g.closePath();
        g.clip();
        break;
      case "Stretch":
        g.translate((w * u) / 2, 0);
        g.scale(1 - u, 1);
        break;
      case "Roll":
        g.translate(dir * w * u ** 2, 0);
        transform(1, 0, 0, dir * u ** 2 * Math.PI * 1.6);
        break;
      case "Tilt":
        transform(1 + 0.35 * u, 0, 0.8 * dir * u * u, 0.33 * u * dir);
        g.globalAlpha *= 1 - u;
        break;
      case "Curtain":
        g.beginPath();
        g.rect(0, (h * u) / 2, w, h * (1 - u));
        g.clip();
        break;
      case "Snap":
        transform(1 + 0.48 * Math.sin(5 * u) * u, 0, 0, 0.11 * dir * u);
        g.globalAlpha *= 1 - u ** 4;
        break;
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
    case "Edge ink":
    case "Posterize": {
      const im = g.getImageData(0, 0, w, h),
        d = im.data;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          if (name === "Posterize") {
            const steps = 2 + Math.round(14 * (1 - a));
            for (let k = 0; k < 3; k++)
              d[i + k] = (Math.round((d[i + k] * steps) / 255) * 255) / steps;
          } else if (x < w - 1 && y < h - 1) {
            let gradient = 0;
            for (let k = 0; k < 3; k++)
              gradient +=
                Math.abs(d[i + k] - d[i + 4 + k]) +
                Math.abs(d[i + k] - d[i + 4 * w + k]);
            const gain = 1 - a * Math.min(1, gradient / 165);
            for (let k = 0; k < 3; k++) d[i + k] *= gain;
          }
        }
      g.putImageData(im, 0, 0);
      break;
    }
    case "Sharpen":
    case "Emboss":
    case "Duotone": {
      const im = g.getImageData(0, 0, w, h),
        d = im.data;
      const ref = name === "Duotone" ? null : d.slice();
      for (let y = 1; y < h - 1; y++)
        for (let x = 1; x < w - 1; x++) {
          const i = 4 * (y * w + x);
          if (name === "Duotone") {
            const l =
              (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
            d[i] += a * (24 + 222 * l - d[i]);
            d[i + 1] += a * (12 + 166 * l - d[i + 1]);
            d[i + 2] += a * (81 - 20 * l - d[i + 2]);
          } else
            for (let k = i; k < i + 3; k++) {
              const target =
                name === "Emboss"
                  ? 128 + ref[k + 4 * w + 4] - ref[k - 4 * w - 4]
                  : 5 * ref[k] -
                    ref[k - 4] -
                    ref[k + 4] -
                    ref[k - w * 4] -
                    ref[k + w * 4];
              d[k] += a * (target - ref[k]);
            }
        }
      g.putImageData(im, 0, 0);
      break;
    }
    case "Streaks": {
      g.globalCompositeOperation = "screen";
      for (let i = 0; i < 7; i++) {
        const x = ((0.15 * t + i * 0.231) % 1) * 1.6 * w - 0.5 * w;
        const stripe = g.createLinearGradient(x, 0, x + 0.14 * w, 0.045 * w);
        stripe.addColorStop(0, "transparent");
        stripe.addColorStop(0.7, "#ffdb9459");
        stripe.addColorStop(1, "transparent");
        g.fillStyle = stripe;
        g.fillRect(0, 0, w, h);
      }
      break;
    }
    case "Bokeh": {
      g.globalCompositeOperation = "screen";
      g.globalAlpha = a * 0.42;
      for (let i = 1; i <= 18; i++) {
        const x = w * (((i * 0.618) % 1) + 0.08 * Math.sin(t * 0.25 + i)),
          y = h * (1.16 - 1.32 * ((i * 0.355 + t * 0.035) % 1));
        const rad = Math.min(w, h) * (0.024 + 0.009 * (i % 8));
        g.fillStyle = ["#e8a435", "#f2649d", "#42cce2"][i % 3];
        g.beginPath();
        g.arc(x, y, rad, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }
    case "Film grain":
    case "Solarize":
    case "RGB split": {
      const image = g.getImageData(0, 0, w, h),
        d = image.data;
      const distance = 4 * Math.ceil(w * 0.012 * a);
      let seed = (Math.floor(t * 24) + 1) * 127;
      for (let i = 0; i < d.length; i += 4) {
        if (name === "RGB split") {
          const x = i % (4 * w);
          if (x + distance < w * 4) d[i] = d[i + distance];
          const b = d.length - 2 - i;
          if (w * 4 - x - 4 >= distance) d[b] = d[b - distance];
        } else if (name === "Solarize") {
          for (let k = i; k < i + 3; k++)
            if (d[k] > 128) d[k] += (255 - 2 * d[k]) * a;
        } else {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          const v = ((seed >>> 24) - 128) * a * 0.45;
          d[i] += v;
          d[i + 1] += v;
          d[i + 2] += v;
        }
      }
      g.putImageData(image, 0, 0);
      break;
    }
    case "Rain": {
      g.strokeStyle = "#e0f6ffab";
      g.lineWidth = Math.max(0.8, w / 1200);
      g.beginPath();
      for (let i = 1; i < 240; i++) {
        const y = ((i * 0.618 + t * (1 + (i % 4) * 0.13)) % 1) * h;
        const x = ((i * 0.347) % 1) * w - y * 0.09;
        g.moveTo(x, y);
        g.lineTo(x + w * 0.003, y - h * 0.037);
      }
      g.stroke();
      break;
    }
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
      if (name === "Halation" || name === "Star filter") {
        const ctx = buffer.getContext("2d"),
          hi = ctx.getImageData(0, 0, w, h),
          d = hi.data;
        const warm = name === "Halation";
        for (let i = 0; i < d.length; i += 4) {
          const bright = Math.max(
            0,
            (d[i] * 0.3 + d[i + 1] * 0.6 + d[i + 2] * 0.1 - 155) / 100,
          );
          d[i] *= bright;
          d[i + 1] *= bright * (warm ? 0.26 : 1);
          d[i + 2] *= bright * (warm ? 0.09 : 1);
        }
        ctx.putImageData(hi, 0, 0);
        g.globalCompositeOperation = "screen";
        for (let i = 0; i < 16; i++) {
          const angle = warm
            ? i * 2.4
            : (i * Math.PI) / 2 + 0.36 + 0.12 * Math.sin(t * 0.4);
          const dist =
            Math.min(w, h) *
            (warm ? 0.006 * (1 + (i % 3)) : 0.012 * (1 + Math.floor(i / 4)));
          g.globalAlpha = a * (warm ? 0.13 : 0.22 * (1 - i / 18));
          g.drawImage(buffer, dist * Math.cos(angle), dist * Math.sin(angle));
        }
      }
      if (name === "Venetian glass") {
        for (let i = 0; i < 16; i++) {
          const y = (h * i) / 16,
            height = h / 16;

          g.save();
          g.translate(0, 2 * y + height);
          g.scale(1, -1);
          g.drawImage(buffer, 0, y, w, height, 0, y, w, height);
          g.restore();
        }
      }
      if (name === "Color fringe") {
        const img = g.getImageData(0, 0, w, h),
          pixels = img.data;
        const step = Math.max(1, Math.round(w * 0.009));
        for (let y = 0; y < h; y++) {
          const row = y * w * 4;
          for (let x = 0; x < w - step; x++) {
            const i = row + 4 * x,
              j = row + 4 * (w - 1 - x) + 2;
            pixels[i] += a * (pixels[i + 4 * step] - pixels[i]);
            pixels[j] += a * (pixels[j - 4 * step] - pixels[j]);
          }
        }
        g.putImageData(img, 0, 0);
      }
      if (name === "Lens ripple") {
        for (let i = 0; i < 96; i++) {
          const y = Math.round((i * h) / 96),
            height = Math.round(((i + 1) * h) / 96) - y;
          const offset = w * 0.035 * Math.cos((20 * i) / 96 - 5 * t);
          g.drawImage(
            buffer,
            0,
            y,
            w,
            height,
            offset - w * 0.04,
            y,
            w * 1.08,
            height,
          );
        }
      }
      if (name === "Glass flutes") {
        const n = 20;
        for (let i = 0; i < n; i++) {
          const x = (w * i) / n,
            width = w / n;
          g.drawImage(
            buffer,
            x + width * 0.28,
            0,
            width * 0.44,
            h,
            x,
            0,
            width,
            h,
          );
          const grad = g.createLinearGradient(x, 0, x + width, 0);
          grad.addColorStop(0, "#ffffff60");
          grad.addColorStop(0.3, "#ffffff00");
          grad.addColorStop(1, "#00000044");
          g.fillStyle = grad;
          g.fillRect(x, 0, width, h);
        }
      }
      if (name === "Speed streak") {
        for (let j = 1; j <= 10; j++) {
          g.globalAlpha = a * 0.18 * (1 - j / 12);
          g.drawImage(buffer, -w * 0.016 * j, 0, w * (1 + j * 0.016), h);
        }
      }
      if (name === "Print dots") {
        const pitch = Math.max(3, Math.min(w, h) / 65);
        g.fillStyle = "#111020";
        g.beginPath();
        for (let y = 0; y < h; y += pitch)
          for (let x = 0; x < w; x += pitch) {
            const x0 = x + ((Math.round(y / pitch) % 2) * pitch) / 2;
            g.moveTo(x0 + pitch * 0.31, y);
            g.arc(x0, y, pitch * 0.31, 0, Math.PI * 2);
          }
        g.fill();
      }
      if (name === "Light rays") {
        g.globalCompositeOperation = "screen";
        g.globalAlpha = 0.06 * a;
        const x = w * (0.4 + 0.3 * Math.sin(t * 0.48));
        for (let i = 1; i <= 12; i++) {
          const k = i * 0.06;
          g.drawImage(buffer, -x * k, -h * k * 0.2, w * (1 + k), h * (1 + k));
        }
      }
      if (name === "VHS drift") {
        const center = ((t * 0.24) % 1) * h;
        for (let y = 0; y < h; y += 3) {
          const v = (y - center) / (0.038 * h);
          const dx =
            w *
            a *
            (Math.sin(y * 0.5 + t * 12) * 0.003 + 0.1 * Math.exp(-v * v));
          g.drawImage(buffer, 0, y, w, 3, dx, y, w, 3);
        }
        g.fillStyle = "#16133a55";
        for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 1);
      }
      if (name === "Anamorphic") {
        g.globalCompositeOperation = "screen";
        g.globalAlpha = 0.14 * a;
        for (let i = -8; i <= 8; i++) g.drawImage(buffer, i * w * 0.032, 0);
        g.globalAlpha = 0.42 * a;
        const y = h * (0.48 + 0.1 * Math.sin(t * 0.9));
        const flare = g.createLinearGradient(
          0,
          y - h * 0.035,
          0,
          y + h * 0.035,
        );
        flare.addColorStop(0, "transparent");
        flare.addColorStop(0.5, "#598fff");
        flare.addColorStop(1, "transparent");
        g.fillStyle = flare;
        g.fillRect(0, y - h * 0.035, w, h * 0.07);
      }
      if (name === "Split field") {
        g.drawImage(buffer, 0, 0, w / 2, h, w / 2, 0, w / 2, h);
        g.drawImage(buffer, w / 2, 0, w / 2, h, 0, 0, w / 2, h);
      }
      if (name === "Radial blur") {
        g.globalAlpha = 0.16 * a;
        for (let i = 1; i <= 9; i++) {
          const z = i * 0.014 * a;
          g.drawImage(
            buffer,
            (-w * z) / 2,
            (-h * z) / 2,
            w * (1 + z),
            h * (1 + z),
          );
        }
      }
      if (name === "Heat haze") {
        for (let y = 0; y < h; y += 4) {
          const dx = w * 0.012 * a * Math.sin((y / h) * 39 + t * 3.5);
          g.drawImage(buffer, 0, y, w, 4, dx, y, w, 4);
        }
      }
      if (name === "Tilt shift") {
        for (let i = 0; i < 14; i++) {
          const y = (h * i) / 14,
            k = Math.abs((i + 0.5) / 7 - 1);
          if (k < 0.28) continue;
          g.globalAlpha = 0.27 * a * k;
          g.save();
          g.beginPath();
          g.rect(0, y, w, h / 14);
          g.clip();
          for (let j = 0; j < 8; j++) {
            const distance = h * 0.018 * k * k * (1 + (j % 3));
            g.drawImage(
              buffer,
              Math.cos(2.4 * j) * distance,
              Math.sin(2.4 * j) * distance,
            );
          }
          g.restore();
        }
      }
      if (name === "Glitch") {
        const n = Math.floor(t * 10);
        for (let i = 0; i < 9; i++) {
          const y = h * ((n * 0.27 + i * 0.39) % 1),
            dx = w * 0.14 * Math.sin(n * 21 + i) * a;
          g.drawImage(buffer, 0, y, w, h * 0.045, dx, y, w, h * 0.045);
        }
      }
      if (name === "Tunnel") {
        for (let i = 0; i < 5; i++) {
          const k = 1 - (i + (t % 1)) / 5;
          g.globalAlpha = a * Math.min(1, 1.25 * k);
          g.drawImage(
            buffer,
            ((1 - k) * w) / 2,
            ((1 - k) * h) / 2,
            w * k,
            h * k,
          );
        }
      }
      if (name === "Bloom" || name === "Soft focus") {
        if (name === "Bloom") g.globalCompositeOperation = "screen";
        g.globalAlpha = a * 0.16;
        for (let i = 0; i < 12; i++) {
          const r = 0.012 * Math.min(w, h) * (1 + (i % 3));
          g.drawImage(buffer, Math.cos(i * 2.4) * r, Math.sin(i * 2.4) * r);
        }
      }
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
