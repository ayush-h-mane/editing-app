import "./style.css";
import {
  createElement,
  Leaf,
  Film,
  Music,
  Type,
  SlidersHorizontal,
  Sparkles,
  Scissors,
  Undo2,
  Redo2,
  Trash2,
  Copy,
  ChevronLeft,
  ChevronRight,
  Upload,
  Download,
  Play,
  Pause,
  Save,
  User,
  Plus,
  X,
  Maximize,
  SkipBack,
  SkipForward,
  SlidersVertical,
  FolderOpen,
  ZoomIn,
  ZoomOut,
  Palette,
  ArrowUpRight,
} from "lucide";
import { clamp, duration, total, position, split } from "./core";
import { vista } from "./demo";
import { Capacitor } from "@capacitor/core";
const $ = (id) => document.getElementById(id),
  html = (id, s) => ($(id).innerHTML = s),
  icon = (i) => createElement(i).outerHTML;
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const btn = (id, i, name, cls = "plain", show = false) =>
  '<button class="' +
  cls +
  '" id="' +
  id +
  '" aria-label="' +
  name +
  '" title="' +
  name +
  '">' +
  icon(i) +
  (show ? name : "") +
  "</button>";
const tabs = {
  Media: Film,
  Clip: SlidersHorizontal,
  Text: Type,
  Audio: Music,
  Color: Palette,
  "AI Cut": Sparkles,
};
const logo = '<span class="logo">' + icon(Leaf) + "</span>";
document.body.innerHTML = `<div id="app"><header>${logo}<b class="desktop">Spliceleaf</b><span class="gap"></span><input aria-label="Project name" id="title" maxlength="64"><div class="grow"></div>${btn("save", Save, "Save draft")}${btn("load", FolderOpen, "Open draft")}${btn("login", User, "Account")}${btn("export", ArrowUpRight, "Export", "primary", true)}</header><main><nav>${Object.entries(
  tabs,
)
  .map(([k, i]) => btn(k, i, k, "tab", true))
  .join(
    "",
  )}</nav><aside class="fold"><div class="spread"><h2 id="section"></h2>${btn("fold", X, "Close panel", "mobile plain")}</div><div id="panel"></div></aside><div id="viewer"><div class="spread"><small>Preview</small><select aria-label="Aspect ratio" id="ratio">${["16:9", "9:16", "1:1", "4:5", "4:3", "21:9"].map((x) => "<option>" + x + "</option>").join("")}</select></div><div class="frame"><canvas id="canvas"></canvas></div><div class="controls"><span id="time" class="time"></span><small id="length"></small><div class="grow"></div>${btn("back", SkipBack, "Start")}${btn("play", Play, "Play or pause", "play")}${btn("next", SkipForward, "Next cut")}<div class="grow"></div>${btn("full", Maximize, "Fullscreen")}</div></div></main><div id="timeline"><div id="tools">${btn("undo", Undo2, "Undo")}${btn("redo", Redo2, "Redo")}<span class="gap"></span>${btn("cut", Scissors, "Split", "plain", true)}${btn("copy", Copy, "Duplicate")}${btn("remove", Trash2, "Delete")}${btn("left", ChevronLeft, "Move left")}${btn("right", ChevronRight, "Move right")}<div class="grow"></div>${btn("magic", Sparkles, "AI Cut", "ai desktop", true)}${icon(ZoomOut)}<input aria-label="Timeline zoom" type="range" min="1" max="18" value="1" id="zoom">${icon(ZoomIn)}</div><div id="scroll"><div id="strip"><div id="ruler"></div><div id="tracks"></div><div id="head"></div></div></div></div></div><dialog id="box"></dialog><input id="file" type="file" accept="video/*,audio/*,image/*" multiple hidden><div id="toast" hidden></div>`;
const canvas = $("canvas"),
  g = canvas.getContext("2d"),
  aside = document.querySelector("aside"),
  box = $("box");
let state = {
    name: "Golden hour",
    ratio: "16:9",
    clips: [],
    texts: [],
    music: null,
  },
  sources = new Map(),
  history = [],
  future = [],
  index = 0,
  textIndex = 0,
  t = 0,
  tab = "Media",
  running = false,
  timer,
  recorder,
  ctx,
  bus,
  raf,
  last,
  active,
  dirty = false;
const current = () => state.clips[index],
  src = (c) => sources.get(c?.id),
  end = () => total(state.clips),
  at = (i) => total(state.clips.slice(0, i));
const clock = (x) =>
  [Math.floor(x / 60), Math.floor(x % 60), Math.floor((x * 100) % 100)]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
const on = (id, f) => ($(id).onclick = f);
function toast(message) {
  clearTimeout(timer);
  $("toast").hidden = false;
  $("toast").textContent = message;
  timer = setTimeout(() => ($("toast").hidden = true), 3500);
}
function modal(title, body, close = true) {
  stop();
  html(
    "box",
    '<div class="spread"><h2>' +
      title +
      "</h2>" +
      (close ? btn("close", X, "Close") : "") +
      "</div>" +
      body +
      '<p id="status"></p>',
  );
  if (close) on("close", () => box.close());
  box.oncancel = (e) => {
    if (!close) e.preventDefault();
  };
  box.showModal();
}
function remember() {
  dirty = true;
  history.push(structuredClone(state));
  if (history.length > 60) history.shift();
  future = [];
}
function change(f) {
  stop();
  remember();
  f();
  refresh();
}
function restore(from, to) {
  if (from.length) {
    stop();
    to.push(state);
    state = from.pop();
    dirty = true;
    refresh();
  }
}
const clip = (id, len) => ({
  id,
  start: 0,
  end: len,
  speed: 1,
  volume: 1,
  fade: 0,
  scale: 100,
  pan: 0,
  lift: 0,
  push: 0,
  rotate: 0,
  mirror: false,
  fill: false,
  brightness: 100,
  contrast: 100,
  saturate: 100,
  hue: 0,
  blur: 0,
  sepia: 0,
});
function thumbnail(v) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 144;
  const a = c.getContext("2d");
  if (v) a.drawImage(v, 0, 0, 256, 144);
  else vista(a, 256, 144, 0);
  return c.toDataURL("image/jpeg", 0.8);
}
sources.set("demo", {
  type: "demo",
  name: "Alpine dusk",
  length: 12,
  thumb: thumbnail(),
});
state.clips = [clip("demo", 12)];
async function source(file, id = crypto.randomUUID()) {
  const type = file.type.split("/")[0];
  if (!["video", "image", "audio"].includes(type))
    throw Error("Unsupported file");
  const element = document.createElement(type === "image" ? "img" : type),
    url = URL.createObjectURL(file);
  element.playsInline = true;
  element.preload = "auto";
  await new Promise((resolve, reject) => {
    element[type === "image" ? "onload" : "onloadeddata"] = resolve;
    element.onerror = () => reject(Error("Cannot decode " + file.name));
    element.src = url;
  });
  let length = type === "image" ? 5 : element.duration;
  if (!Number.isFinite(length) && type !== "image") {
    element.currentTime = 1e8;
    await new Promise((r) => {
      element.onseeked = r;
      setTimeout(r, 1700);
    });
    length = element.duration;
    element.currentTime = 0;
  }
  if (!Number.isFinite(length) || length < 0.08)
    throw Error("Invalid duration");
  const s = {
    file,
    type,
    element,
    url,
    length,
    name: file.name,
    thumb: type === "audio" ? "" : thumbnail(element),
  };
  sources.set(id, s);
  return id;
}
function add(id) {
  change(() => {
    const s = sources.get(id);
    if (s.type === "audio") {
      state.music = { id, volume: 0.55, offset: 0, delay: 0 };
      tab = "Audio";
      return;
    }
    if (state.clips.every((c) => c.id === "demo")) {
      state.clips = [];
      if (state.name === "Golden hour") state.name = "New project";
    }
    index = state.clips.length;
    t = end();
    state.clips.push(clip(id, s.length));
    tab = "Media";
  });
}
async function ingest(files) {
  stop();
  for (const file of Array.from(files)) {
    try {
      add(await source(file));
    } catch (e) {
      toast(e.message);
    }
  }
  $("file").value = "";
  aside.classList.add("fold");
}
$("file").onchange = (e) => ingest(e.target.files);
window.ondragover = (e) => e.preventDefault();
window.ondrop = (e) => {
  e.preventDefault();
  if (!box.open) ingest(e.dataTransfer.files);
};
function resize(size = 720) {
  let [a, b] = state.ratio.split(":").map(Number);
  canvas.width = Math.round((size * Math.max(1, a / b)) / 2) * 2;
  canvas.height = Math.round((size * Math.max(1, b / a)) / 2) * 2;
  canvas.style.setProperty("--ratio", a / b);
}
const scenic = Object.assign(document.createElement("canvas"), {
    width: 1280,
    height: 720,
  }),
  landscape = scenic.getContext("2d");
function draw() {
  const w = canvas.width,
    h = canvas.height,
    pos = position(state.clips, t);
  g.fillStyle = "black";
  g.fillRect(0, 0, w, h);
  if (!pos) return;
  const { c, offset } = pos,
    s = src(c),
    v = s.element;
  const factor = offset / duration(c),
    zoom = Math.max(0.01, (c.scale + c.push * factor) / 100);
  g.save();
  g.translate(w * (0.5 + c.pan / 100), h * (0.5 + c.lift / 100));
  g.rotate((c.rotate * Math.PI) / 180);
  g.scale(c.mirror ? -zoom : zoom, zoom);
  g.filter =
    "brightness(" +
    c.brightness +
    "%) contrast(" +
    c.contrast +
    "%) saturate(" +
    c.saturate +
    "%) hue-rotate(" +
    c.hue +
    "deg) blur(" +
    (c.blur * h) / 720 +
    "px) sepia(" +
    c.sepia +
    "%)";
  if (c.fade)
    g.globalAlpha = clamp(
      Math.min(offset, duration(c) - offset) / c.fade,
      0,
      1,
    );
  const vw = v?.videoWidth || v?.naturalWidth || 1280,
    vh = v?.videoHeight || v?.naturalHeight || 720;
  const fit = (c.fill ? Math.max : Math.min)(w / vw, h / vh);
  g.scale(fit, fit);
  g.translate(-vw / 2, -vh / 2);
  if (v) g.drawImage(v, 0, 0);
  else {
    vista(landscape, vw, vh, c.start + offset * c.speed);
    g.drawImage(scenic, 0, 0);
  }
  g.restore();
  for (const l of state.texts)
    if (t >= l.start && t <= l.end) {
      g.save();
      const size = (l.size * Math.min(w, h)) / 720;
      g.font = l.weight + " " + size + "px Arial";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = l.color;
      g.shadowColor = "#000b";
      g.shadowBlur = size * 0.12;
      g.shadowOffsetY = size * 0.06;
      let lines = l.body.split("\n");
      lines.forEach((line, i) =>
        g.fillText(
          line,
          (w * l.x) / 100,
          (h * l.y) / 100 + (i - (lines.length - 1) / 2) * size * 1.15,
          w * 0.95,
        ),
      );
      g.restore();
    }
}
function audio() {
  if (!ctx) {
    ctx = new AudioContext();
    bus = ctx.createMediaStreamDestination();
    const silence = ctx.createConstantSource();
    silence.offset.value = 0;
    silence.connect(bus);
    silence.start();
  }
  ctx.resume();
  for (const s of sources.values())
    if (["video", "audio"].includes(s.type) && !s.gain) {
      s.gain = ctx.createGain();
      ctx.createMediaElementSource(s.element).connect(s.gain);
      s.gain.connect(ctx.destination);
      s.gain.connect(bus);
    }
}
function sync(s, time, speed, volume, force) {
  const v = s.element;
  if (s.gain) s.gain.gain.value = volume;
  v.playbackRate = speed;
  if (force || Math.abs(v.currentTime - time) > 0.2) {
    v.onseeked = draw;
    v.currentTime = time;
  }
  if (running && v.paused && !v.ended) v.play().catch(() => {});
}
function paint(force = false) {
  let pos = position(state.clips, t),
    s = src(pos?.c);
  if (active !== pos?.c) {
    src(active)?.element?.pause?.();
    active = pos?.c;
    force = true;
  }
  if (s?.type === "video")
    sync(
      s,
      pos.c.start + pos.offset * pos.c.speed,
      pos.c.speed,
      pos.c.volume,
      force,
    );
  let m = state.music;
  if (m) {
    const time = t - m.delay + m.offset;
    if (t >= m.delay && time < src(m).length)
      sync(src(m), time, 1, m.volume, force);
    else src(m).element.pause();
  }
  draw();
  $("time").textContent = clock(t);
  $("length").textContent = "/ " + clock(end());
  let x = (t / (end() || 1)) * $("strip").clientWidth;
  $("head").style.left = x + "px";
  if (
    running &&
    (x > $("scroll").scrollLeft + $("scroll").clientWidth - 36 ||
      x < $("scroll").scrollLeft)
  )
    $("scroll").scrollLeft = Math.max(0, x - 40);
  if ($("progress")) $("progress").value = t / (end() || 1);
}
function stop() {
  running = false;
  cancelAnimationFrame(raf);
  html("play", icon(Play));
  for (let s of sources.values()) s.element?.pause?.();
  if (recorder?.state === "recording") recorder.stop();
}
function tick(now) {
  now = performance.now();
  if (!running) return;
  t = Math.min(end(), t + (now - last) / 1000);
  last = now;
  paint();
  if (t >= end()) stop();
  else raf = requestAnimationFrame(tick);
}
function play() {
  if (!end()) return;
  if (running) return stop();
  audio();
  if (t >= end()) t = 0;
  running = true;
  html("play", icon(Pause));
  paint(true);
  last = performance.now();
  raf = requestAnimationFrame(tick);
}
function seek(time) {
  stop();
  t = clamp(time, 0, end());
  paint(true);
}
function timeline() {
  $("strip").style.width = 100 * $("zoom").value + "%";
  let d = end() || 1,
    step =
      [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600].find(
        (x) => (x / d) * $("strip").clientWidth > 63,
      ) || d;
  $("strip").style.setProperty("--tick", ((step / d) * 100) / 4 + "%");
  let marks = "";
  for (let x = 0; x < d; x += step)
    marks +=
      '<span style="left:' + (100 * x) / d + '%">' + +x.toFixed(2) + "s</span>";
  html("ruler", marks);
  const layer = (l, i, a = false) =>
    '<div class="layer ' +
    (a ? "sound" : "") +
    '" data-layer="' +
    i +
    '" style="left:' +
    (100 * l.start) / d +
    "%;width:" +
    (100 * Math.max(0, Math.min(d, l.end) - l.start)) / d +
    '%">' +
    esc(l.body) +
    "</div>";
  let m = state.music;
  html(
    "tracks",
    '<div class="track video">' +
      state.clips
        .map(
          (c, i) =>
            '<div data-i="' +
            i +
            '" class="clip ' +
            (i === index ? "selected" : "") +
            '" style="width:' +
            (duration(c) / d) * 100 +
            "%;background-image:url(" +
            src(c).thumb +
            ')"><span>' +
            esc(src(c).name) +
            " • " +
            duration(c).toFixed(1) +
            "s</span></div>",
        )
        .join("") +
      "</div>" +
      state.texts
        .map((l, i) => '<div class="track">' + layer(l, i) + "</div>")
        .join("") +
      (m
        ? '<div class="track">' +
          layer(
            {
              start: m.delay,
              end: m.delay + src(m).length - m.offset,
              body: "♫ " + src(m).name,
            },
            -1,
            true,
          ) +
          "</div>"
        : '<button class="plain dim" id="sound">' +
          icon(Plus) +
          " Add audio</button>"),
  );
  if (!m) on("sound", () => openTab("Audio"));
  $("undo").disabled = !history.length;
  $("redo").disabled = !future.length;
}
function scrub(e) {
  const r = $("strip").getBoundingClientRect();
  seek(((e.clientX - r.left) / r.width) * end());
}
$("ruler").style.touchAction = "none";
$("ruler").onpointerdown = (e) => {
  $("ruler").setPointerCapture(e.pointerId);
  scrub(e);
};
$("ruler").onpointermove = (e) => {
  if ($("ruler").hasPointerCapture(e.pointerId)) scrub(e);
};
$("tracks").onclick = (e) => {
  let el = e.target.closest("[data-i],[data-layer]");
  if (!el) return;
  scrub(e);
  if (el.dataset.i != null) {
    index = +el.dataset.i;
    timeline();
    openTab("Clip");
  } else if (+el.dataset.layer < 0) openTab("Audio");
  else {
    textIndex = +el.dataset.layer;
    openTab("Text");
  }
};
function refresh() {
  index = clamp(index, 0, Math.max(0, state.clips.length - 1));
  textIndex = clamp(textIndex, 0, Math.max(0, state.texts.length - 1));
  t = clamp(t, 0, end());
  $("title").value = state.name;
  $("ratio").value = state.ratio;
  resize();
  timeline();
  panel();
  paint(true);
}
function openTab(k) {
  tab = k;
  aside.classList.remove("fold");
  aside.scrollTop = 0;
  panel();
}
Object.keys(tabs).forEach((k) => on(k, () => openTab(k)));
on("fold", () => aside.classList.add("fold"));
on("magic", () => openTab("AI Cut"));
$("title").onchange = (e) =>
  change(() => (state.name = e.target.value || "New project"));
$("ratio").onchange = (e) => change(() => (state.ratio = e.target.value));
$("zoom").oninput = () => {
  timeline();
  paint();
};
on("play", play);
on("back", () => seek(0));
on("next", () => seek(at((position(state.clips, t)?.i ?? 0) + 1)));
on("full", () =>
  canvas.requestFullscreen?.().catch(() => toast("Fullscreen unavailable")),
);
on("undo", () => restore(history, future));
on("redo", () => restore(future, history));
on("cut", () =>
  change(() => {
    let i = position(state.clips, t)?.i;
    if (split(state.clips, t)) index = i + 1;
    else toast("Place the playhead inside a clip");
  }),
);
on(
  "copy",
  () =>
    current() &&
    change(() => {
      state.clips.splice(index + 1, 0, { ...current() });
      t = at(++index);
    }),
);
on(
  "remove",
  () =>
    current() &&
    change(() => {
      state.clips.splice(index, 1);
      index = Math.max(0, index - 1);
      t = at(index);
    }),
);
for (let [key, n] of [
  ["left", -1],
  ["right", 1],
])
  on(
    key,
    () =>
      state.clips[index + n] &&
      change(() => {
        let a = state.clips;
        a.splice(index + n, 0, a.splice(index, 1)[0]);
        index += n;
        t = at(index);
      }),
  );
window.onresize = () => {
  timeline();
  paint();
};
window.onkeydown = (e) => {
  if (box.open || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const action = {
    " ": "play",
    s: "cut",
    Delete: "remove",
    z: e.shiftKey ? "redo" : "undo",
    y: "redo",
    ArrowLeft: -1,
    ArrowRight: 1,
  }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (!action || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  if (typeof action === "number") seek(t + action / 30);
  else $(action).click();
};

const action = (id, label, cls = "") =>
  '<button class="wide ' + cls + '" id="' + id + '">' + label + "</button>";
const picker = (label) =>
  '<label class="file" for="file">' + icon(Upload) + label + "</label>";
function panel() {
  let c = current(),
    target = c,
    s = "",
    l = state.texts[textIndex],
    m = state.music;
  $("section").textContent = tab;
  Object.keys(tabs).forEach((k) => $(k).classList.toggle("active", k === tab));
  const range = (key, label, min, max, step = 1) =>
    '<label><output id="val' +
    key +
    '">' +
    Number(target[key].toFixed(2)) +
    "</output>" +
    label +
    '<input type="range" data-key="' +
    key +
    '" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" value="' +
    target[key] +
    '"></label>';
  if (tab === "Media" || tab === "Audio") {
    const assets = [...sources].filter(([id, a]) =>
      tab === "Audio"
        ? a.type === "audio"
        : a.type !== "audio" && (id !== "demo" || sources.size === 1),
    );
    s = picker(tab === "Media" ? "Import media" : "Import audio");
    if (tab === "Audio" && m) {
      target = m;
      s +=
        "<h3>" +
        esc(src(m).name) +
        "</h3>" +
        range("volume", "Volume", 0, 2, 0.01) +
        range("offset", "Skip intro (s)", 0, src(m).length, 0.01) +
        range("delay", "Timeline start (s)", 0, end(), 0.01) +
        action("clearMusic", "Remove audio");
    }
    s +=
      "<h3>Library · " +
      assets.length +
      '</h3><div class="grid">' +
      assets
        .map(
          ([id, a]) =>
            '<button data-id="' +
            id +
            '" class="asset">' +
            (a.thumb ? '<img src="' + a.thumb + '" alt="">' : "") +
            "<span>＋ " +
            esc(a.name) +
            "</span></button>",
        )
        .join("") +
      "</div><p>Choose a file to append it to the timeline. Your media stays on this device.</p>";
    if (tab === "Media")
      s +=
        action("new", "New project") +
        "<small>Drag files here or tap Import. The first visual import replaces the demo.</small>";
  } else if (tab === "AI Cut") {
    s =
      '<p>Find highlights using on-device face detection, motion and lighting. Review the suggested sequence before applying.</p><label>Target length<select id="seconds"><option>15</option><option>30</option><option>60</option></select></label><label>Pacing<select id="pace"><option value="1.5">Fast · 1.5 s</option><option selected value="3">Balanced · 3 s</option><option value="6">Slow · 6 s</option></select></label>' +
      action("analyze", "Analyze videos", "primary") +
      "<small>Uses imported video clips only. Timing may be shorter for limited footage.</small>";
  } else if (tab === "Text") {
    target = l;
    s =
      action("addText", "＋ Add title", "primary") +
      state.texts
        .map(
          (a, i) =>
            '<button data-text="' +
            i +
            '" class="wide ' +
            (i === textIndex ? "active" : "") +
            '">' +
            esc(a.body.slice(0, 18)) +
            "</button>",
        )
        .join("");
    if (l)
      s +=
        '<label>Text<textarea data-key="body" rows="2">' +
        esc(l.body) +
        '</textarea></label><label>Color<input type="color" data-key="color" value="' +
        l.color +
        '"></label>' +
        range("size", "Size", 12, 180) +
        range("weight", "Weight", 100, 900, 100) +
        range("x", "Horizontal", 0, 100) +
        range("y", "Vertical", 0, 100) +
        range("start", "Start (s)", 0, Math.max(0, l.end - 0.05), 0.01) +
        range(
          "end",
          "End (s)",
          l.start + 0.05,
          Math.max(end(), l.start + 0.05),
          0.01,
        ) +
        action("deleteText", "Remove title");
  } else if (!c) s = picker("Import media");
  else if (tab === "Clip") {
    s =
      "<strong>" +
      esc(src(c).name) +
      "</strong>" +
      range("start", "In (s)", 0, c.end - 0.08, 0.01) +
      range("end", "Out (s)", c.start + 0.08, src(c).length, 0.01) +
      range("speed", "Playback speed", 0.25, 4, 0.05) +
      range("volume", "Volume", 0, 2, 0.01) +
      range("fade", "Fade in / out (s)", 0, 3, 0.05) +
      '<div class="grid">' +
      action("fit", c.fill ? "Fit frame" : "Fill frame") +
      action("flip", "Mirror", c.mirror ? "active" : "") +
      "</div>" +
      range("scale", "Scale (%)", 10, 400) +
      range("push", "End zoom change", -Math.min(90, c.scale - 1), 200) +
      range("pan", "Horizontal", -100, 100) +
      range("lift", "Vertical", -100, 100) +
      range("rotate", "Rotation", -180, 180) +
      action("reset", "Reset clip");
  } else {
    s =
      '<div class="grid">' +
      ["Original", "Amber", "Noir", "Punch", "Dream", "Cool"]
        .map((k, i) => '<button data-look="' + i + '">' + k + "</button>")
        .join("") +
      "</div>" +
      range("brightness", "Brightness", 0, 200) +
      range("contrast", "Contrast", 0, 200) +
      range("saturate", "Saturation", 0, 250) +
      range("hue", "Hue", -180, 180) +
      range("blur", "Blur", 0, 20, 0.2) +
      range("sepia", "Sepia", 0, 100);
  }
  html("panel", s);
  const bind = (id, f) => {
    if ($(id)) on(id, f);
  };
  bind("new", () => {
    modal(
      "Start a new timeline?",
      action("confirmNew", "Clear timeline", "primary") +
        "<small>Your media library will stay available.</small>",
    );
    on("confirmNew", () => {
      box.close();
      change(() => {
        state = {
          name: "New project",
          ratio: "16:9",
          clips: [],
          texts: [],
          music: null,
        };
        index = t = 0;
      });
    });
  });
  bind("fit", () => change(() => (c.fill = !c.fill)));
  bind("flip", () => change(() => (c.mirror = !c.mirror)));
  bind("reset", () =>
    change(() => (state.clips[index] = clip(c.id, src(c).length))),
  );
  bind("addText", () => {
    if (!end()) return toast("Add video or an image first");
    change(() => {
      if (t >= end() - 0.05) t = 0;
      textIndex =
        state.texts.push({
          body: "Your title",
          start: t,
          end: Math.min(t + 3, end()),
          size: 68,
          color: "#ffffff",
          x: 50,
          y: 75,
          weight: 700,
        }) - 1;
    });
  });
  bind("deleteText", () => change(() => state.texts.splice(textIndex, 1)));
  bind("clearMusic", () => change(() => (state.music = null)));
  bind("analyze", analyze);
  document
    .querySelectorAll("[data-id]")
    .forEach((el) => (el.onclick = () => add(el.dataset.id)));
  document.querySelectorAll("[data-text]").forEach(
    (el) =>
      (el.onclick = () => {
        textIndex = +el.dataset.text;
        seek(state.texts[textIndex].start);
        panel();
      }),
  );
  document.querySelectorAll("[data-look]").forEach(
    (el) =>
      (el.onclick = () =>
        change(() => {
          let [brightness, contrast, saturate, hue, blur, sepia] = [
            [100, 100, 100, 0, 0, 0],
            [110, 110, 130, -8, 0, 35],
            [100, 140, 0, 0, 0, 0],
            [103, 123, 155, 0, 0, 0],
            [120, 85, 110, 8, 1, 12],
            [98, 116, 82, 24, 0, 0],
          ][el.dataset.look];
          Object.assign(c, {
            brightness,
            contrast,
            saturate,
            hue,
            blur,
            sepia,
          });
        })),
  );
  document.querySelectorAll("[data-key]").forEach((el) => {
    const key = el.dataset.key;
    let editing = false;
    el.oninput = () => {
      stop();
      if (!editing) {
        remember();
        editing = true;
      }
      target[key] = el.type === "range" ? +el.value : el.value;
      if ($("val" + key)) $("val" + key).textContent = el.value;
      if (target === c) {
        if (key === "end") t = at(index + 1) - 0.03;
        else if (key === "start" || t < at(index) || t >= at(index + 1))
          t = at(index);
      }
      if (target === l) t = key === "end" ? l.end - 0.01 : l.start;
      timeline();
      paint(true);
    };
    el.onchange = () => {
      editing = false;
      if (el.type === "range") panel();
    };
  });
}
async function analyze() {
  if (!state.clips.some((c) => src(c).type === "video"))
    return toast("Import a video to analyze");
  const abort = new AbortController();
  modal(
    "Finding highlights",
    "<progress></progress>" + action("cancel", "Cancel"),
    false,
  );
  on("cancel", () => {
    abort.abort();
    box.close();
    paint(true);
  });
  try {
    const result = await (
      await import("./assist")
    ).analyze(
      state.clips,
      sources,
      +$("seconds").value,
      +$("pace").value,
      (n) => ($("status").textContent = n + " frames sampled"),
      abort.signal,
    );
    if (abort.signal.aborted) return;
    const { shots, faces, ai, count, fast } = result;
    if (!shots.length) throw Error("No usable shots");
    modal(
      "Suggested cut",
      "<p>" +
        count +
        " frames sampled · " +
        (ai
          ? faces + " with faces"
          : "Motion and lighting only. Face model unavailable.") +
        "</p><p>" +
        (fast
          ? "Open on movement. Cut on action, then hold the final frame longer."
          : faces
            ? "Lead with a face. Alternate detail shots and wider scenes, then return to the subject."
            : "Open wide, move into details and finish with a steady shot.") +
        "</p>" +
        shots
          .map(
            (c, i) =>
              "<p>" +
              (i + 1) +
              ". " +
              esc(src(c).name) +
              " · " +
              c.start.toFixed(2) +
              " – " +
              c.end.toFixed(2) +
              " s</p>",
          )
          .join("") +
        "<small>Replaces the visual track. Titles and audio retain their current timing. Undo restores the sequence.</small>" +
        action(
          "apply",
          "Apply " + total(shots).toFixed(1) + " s cut",
          "primary",
        ),
    );
    on("apply", () => {
      box.close();
      change(() => {
        state.clips = shots;
        index = t = 0;
        tab = "Clip";
      });
      aside.classList.add("fold");
    });
  } catch (e) {
    if (!abort.signal.aborted) {
      box.close();
      toast(e.message);
    }
  } finally {
    paint(true);
  }
}

const db = new Promise((resolve, reject) => {
  const req = indexedDB.open("spliceleaf", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("drafts");
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
async function store(method, ...args) {
  const database = await db;
  return new Promise((resolve, reject) => {
    const tx = database.transaction(
        "drafts",
        method === "put" ? "readwrite" : "readonly",
      ),
      request = tx.objectStore("drafts")[method](...args);
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}
on("save", async () => {
  stop();
  try {
    const ids = new Set(
      [...state.clips, state.music].filter(Boolean).map((c) => c.id),
    );
    const files = [...ids]
      .filter((id) => id !== "demo")
      .map((id) => [id, sources.get(id).file]);
    await store("put", { state, files }, state.name);
    dirty = false;
    toast("Saved on this device · " + state.name);
  } catch (e) {
    toast("Draft save failed · " + e.message);
  }
});
on("load", async () => {
  try {
    const keys = await store("getAllKeys");
    modal(
      "Local drafts",
      keys.length
        ? keys.map((k, i) => action("draft" + i, esc(k))).join("")
        : "<p>Save a project to open it here.</p>",
    );
    keys.forEach((k, i) =>
      on("draft" + i, async () => {
        try {
          const draft = await store("get", k);
          for (let [id, file] of draft.files)
            if (!sources.has(id)) await source(file, id);
          box.close();
          change(() => {
            state = draft.state;
            index = t = 0;
            tab = "Media";
          });
          dirty = false;
        } catch (e) {
          $("status").textContent = e.message;
        }
      }),
    );
  } catch (e) {
    toast(e.message);
  }
});
window.onbeforeunload = (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
};
const native = Capacitor.isNativePlatform();
let downloadUrl;
async function deliver(blob, name) {
  if (native) {
    const { Filesystem, Directory } = await import("@capacitor/filesystem"),
      { Share } = await import("@capacitor/share");
    for (let i = 0; i < blob.size; i += 786432) {
      let data = await new Promise((resolve, reject) => {
        let r = new FileReader();
        r.onload = () => resolve(r.result.split(",")[1]);
        r.onerror = reject;
        r.readAsDataURL(blob.slice(i, i + 786432));
      });
      await Filesystem[i ? "appendFile" : "writeFile"]({
        path: name,
        directory: Directory.Cache,
        data,
      });
    }
    const { uri } = await Filesystem.getUri({
      path: name,
      directory: Directory.Cache,
    });
    await Share.share({ title: name, files: [uri] });
  } else {
    URL.revokeObjectURL(downloadUrl);
    downloadUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = downloadUrl;
    a.download = name;
    a.click();
  }
}
on("export", () => {
  if (!end()) return toast("Add a clip first");
  const formats = [
    "video/mp4;codecs=avc1.42001f,mp4a.40.2",
    "video/mp4",
    "video/webm;codecs=vp9,opus",
    "video/webm",
  ].filter((f) => window.MediaRecorder?.isTypeSupported(f));
  if (!formats.length || !canvas.captureStream)
    return toast("Video recording is unavailable in this browser");
  modal(
    "Export video",
    '<label>Resolution<select id="size"><option value="720">720p</option><option value="1080">1080p</option><option value="480">480p</option></select></label><label>Format<select id="format">' +
      [...new Set(formats.map((f) => f.split(";")[0]))]
        .map(
          (f) =>
            '<option value="' +
            f +
            '">' +
            f.slice(6).toUpperCase() +
            "</option>",
        )
        .join("") +
      "</select></label><p>30 fps target · " +
      clock(end()) +
      " · No watermark<br>Keep this screen active until recording finishes.</p>" +
      action("render", "Start export", "primary"),
  );
  on("render", async () => {
    let cancelled = false,
      stream;
    try {
      const size = +$("size").value,
        format = $("format").value;
      modal(
        "Exporting",
        '<progress id="progress" value="0" max="1"></progress>' +
          action("cancel", "Cancel"),
        false,
      );
      on("cancel", () => {
        cancelled = true;
        stop();
        box.close();
        resize();
        seek(0);
      });
      audio();
      resize(size);
      seek(0);
      const v = src(state.clips[0]).element;
      if (v?.seeking)
        await Promise.race([
          new Promise((r) => v.addEventListener("seeked", r, { once: true })),
          new Promise((r) => setTimeout(r, 2500)),
        ]);
      if (cancelled) return;
      stream = canvas.captureStream(30);
      const hasAudio =
        state.music || state.clips.some((c) => src(c).type === "video");
      if (hasAudio) stream.addTrack(bus.stream.getAudioTracks()[0].clone());
      const chunks = [];
      recorder = new MediaRecorder(stream, {
        mimeType: hasAudio ? formats.find((f) => f.startsWith(format)) : format,
        videoBitsPerSecond: size >= 1080 ? 11000000 : 5500000,
      });
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onerror = (e) => {
        cancelled = true;
        stop();
        box.close();
        toast(e.error.message);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        recorder = null;
        resize();
        seek(0);
        if (cancelled) return;
        const blob = new Blob(chunks, { type: format }),
          name =
            (state.name.replace(/[^a-z0-9_-]/gi, "_") || "export") +
            "." +
            format.slice(6);
        if (!blob.size) {
          box.close();
          return toast("Encoder returned no video");
        }
        modal(
          "Export ready",
          "<p>" +
            esc(name) +
            " · " +
            (blob.size / 1e6).toFixed(2) +
            " MB</p>" +
            action(
              "download",
              native ? "Save or share" : "Download video",
              "primary",
            ),
        );
        on("download", () =>
          deliver(blob, name).catch(
            (e) => ($("status").textContent = e.message),
          ),
        );
      };
      recorder.start(500);
      play();
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      box.close();
      resize();
      seek(0);
      toast("Export failed · " + e.message);
    }
  });
});
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const auth =
  url && key
    ? (await import("@supabase/supabase-js")).createClient(url, key).auth
    : null;
async function account() {
  const user = (await auth?.getSession())?.data.session?.user;
  if (user) {
    modal(
      "Account",
      "<p>" +
        esc(user.email || user.phone) +
        "</p>" +
        action("logout", "Sign out"),
    );
    on("logout", async () => {
      await auth.signOut();
      box.close();
      localStorage.removeItem("guest");
      account();
    });
    return;
  }
  modal(
    "Welcome to Spliceleaf",
    logo +
      "<p>Sign in or create an account. Drafts stay on this device.</p>" +
      (auth
        ? (native
            ? ""
            : action("google", "Continue with Google") +
              action("apple", "Continue with Apple")) +
          '<label>Email or mobile number<input id="identity" placeholder="Email or +country code and number"></label>' +
          action("send", "Send code", "primary")
        : "<p>Google, Apple, phone and email sign-in are not configured in this build.</p>") +
      action("guest", "Continue as guest", auth ? "" : "primary"),
  );
  on("guest", () => {
    localStorage.setItem("guest", "1");
    box.close();
  });
  if (!auth) return;
  for (const provider of ["google", "apple"])
    if (!native)
      on(provider, async () => {
        const { error } = await auth.signInWithOAuth({
          provider,
          options: { redirectTo: location.origin },
        });
        if (error) $("status").textContent = error.message;
      });
  on("send", async () => {
    const value = $("identity").value.trim(),
      email = value.includes("@"),
      data = email ? { email: value } : { phone: value };
    const { error } = await auth.signInWithOtp(data);
    if (error) {
      $("status").textContent = error.message;
      return;
    }
    modal(
      "Enter your code",
      '<label>Verification code<input id="code" inputmode="numeric"></label>' +
        action("verify", "Verify", "primary"),
    );
    on("verify", async () => {
      const { error } = await auth.verifyOtp({
        ...data,
        token: $("code").value.trim(),
        type: email ? "email" : "sms",
      });
      if (error) $("status").textContent = error.message;
      else box.close();
    });
  });
}
on("login", account);
refresh();
if (!localStorage.getItem("guest") && !(await auth?.getSession())?.data.session)
  account();
