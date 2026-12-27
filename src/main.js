import { repeats, fitTime, rhythm } from "./rhythm.js";
import { sequenceBy, joinStyle, trimHighlight } from "./flow.js";
import { Captions } from "lucide";
import {
  suggestLines,
  ordered,
  isCaption,
  splitLine,
  combine,
  shiftLines,
  spokenEdit,
  paintWords,
} from "./transcript.js";
import { Diamond } from "lucide";
import {
  camera,
  setCamera,
  sourceTime,
  near,
  controls,
  curves,
  directShot,
} from "./camera.js";
import { arrange, advance, overlap, startOf } from "./core.js";
import { GalleryHorizontalEnd } from "lucide";
import { transitions, transitionTime, ease, blend } from "./transitions.js";
import { WandSparkles, Blend, Orbit } from "lucide";
import {
  animate,
  fx,
  tone,
  filters,
  effects,
  motions,
  entrances,
} from "./styles.js";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { cloudLogin, identity, providerList } from "./providers.js";
import { speechCuts } from "./silence.js";
import { pack, unpack } from "./archive.js";
import { compileLut } from "./lut.js";
import { detectScenes, candidates, segments } from "./scenes.js";
import { audioPeak, duckGain } from "./finish.js";
import { Workflow } from "lucide";
import { vault, signedIn, login } from "./vault.js";
import { match, processFrame, cueList } from "./studio.js";
import { scope, grade, inspectAudio, waveform, mixer } from "./finish.js";
let mix;
import { Layers } from "lucide";
import {
  properties,
  pose,
  keyAt,
  composite,
  parseCaptions,
  subtitles,
  strength,
} from "./composite.js";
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
import { Capacitor, registerPlugin } from "@capacitor/core";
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
  "AI Cut": Sparkles,
  Captions,
  Effects: WandSparkles,
  Filters: Blend,
  Animate: Orbit,
  Keyframes: Diamond,
  Transitions: GalleryHorizontalEnd,
  Layers,
  Nodes: Workflow,
  Text: Type,
  Audio: Music,
  Color: Palette,
};
const logo = '<span class="logo">' + icon(Leaf) + "</span>";
document.body.innerHTML = `<div id="app"><header>${logo}<b class="desktop">Spliceleaf</b><span class="gap"></span><input aria-label="Project name" id="title" maxlength="64"><div class="grow"></div>${btn("save", Save, "Save draft")}${btn("load", FolderOpen, "Open draft")}${btn("login", User, "Account")}${btn("export", ArrowUpRight, "Export", "primary", true)}</header><main><nav>${Object.entries(
  tabs,
)
  .map(([k, i]) => btn(k, i, k, "tab", true))
  .join(
    "",
  )}</nav><aside class="fold"><div class="spread"><h2 id="section"></h2>${btn("fold", X, "Close panel", "mobile plain")}</div><div id="panel"></div></aside><div id="viewer"><div class="spread"><button class="plain" id="still" title="Save current frame as PNG">Save frame</button><select aria-label="Aspect ratio" id="ratio">${["16:9", "9:16", "1:1", "4:5", "4:3", "21:9"].map((x) => "<option>" + x + "</option>").join("")}</select></div><div class="frame"><canvas id="canvas"></canvas></div><div class="controls"><span id="time" class="time"></span><small id="length"></small><div class="grow"></div>${btn("back", SkipBack, "Start")}${btn("play", Play, "Play or pause", "play")}${btn("next", SkipForward, "Next cut")}<div class="grow"></div>${btn("full", Maximize, "Fullscreen")}</div></div></main><div id="timeline"><div id="tools">${btn("undo", Undo2, "Undo")}${btn("redo", Redo2, "Redo")}<span class="gap"></span>${btn("cut", Scissors, "Split", "plain", true)}${btn("copy", Copy, "Duplicate")}${btn("remove", Trash2, "Delete")}${btn("left", ChevronLeft, "Move left")}${btn("right", ChevronRight, "Move right")}<div class="grow"></div>${btn("magic", Sparkles, "AI Cut", "ai desktop", true)}${icon(ZoomOut)}<input aria-label="Timeline zoom" type="range" min="1" max="18" value="1" id="zoom">${icon(ZoomIn)}</div><div id="scroll"><div id="strip"><div id="ruler"></div><div id="tracks"></div><div id="head"></div></div></div></div></div><dialog id="box"></dialog><input id="file" type="file" accept="video/*,audio/*,image/*" multiple hidden><div id="toast" hidden></div>`;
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
  at = (i) => startOf(state.clips, i);
const clock = (x) => {
  const ticks = Math.floor(x * 100 + 1e-6);
  return [Math.floor(ticks / 6000), Math.floor(ticks / 100) % 60, ticks % 100]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
};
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
  }).catch((error) => {
    URL.revokeObjectURL(url);
    throw error;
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
  if (!Number.isFinite(length) || length < 0.08) {
    URL.revokeObjectURL(url);
    throw Error("Invalid duration");
  }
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
  if (layers().some((l) => l.id === id)) {
    source(sources.get(id).file)
      .then(add)
      .catch((e) => toast(e.message));
    return;
  }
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
  const forCut = tab === "AI Cut";
  for (const file of Array.from(files)) {
    try {
      add(await source(file));
    } catch (e) {
      toast(e.message);
    }
  }
  $("file").value = "";
  if (forCut) return openTab("AI Cut");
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
const outgoing = document.createElement("canvas");
// Alternate players on repeated sources so an edit can mix two different
// ranges from the same URL without changing either playback clock.
function player(i) {
  const list = state.clips,
    c = list[i],
    s = src(c);
  if (
    s?.type !== "video" ||
    i % 2 === 0 ||
    !(
      (list[i - 1]?.id === c.id && overlap(list[i - 1], c)) ||
      (list[i + 1]?.id === c.id && overlap(c, list[i + 1]))
    )
  )
    return s;
  if (!s.other) {
    const element = document.createElement("video");
    element.playsInline = true;
    element.preload = "auto";
    element.src = s.url;
    s.other = { element, type: "video" };
  }
  return s.other;
}
let fading;
function connectAudio(s) {
  if (ctx && !s.gain) {
    s.gain = ctx.createGain();
    ctx.createMediaElementSource(s.element).connect(s.gain);
    s.gain.connect(mix.input);
  }
}
function renderClip(g, c, offset, v, baseOnly) {
  const { width: w, height: h } = g.canvas;
  g.fillStyle = "black";
  g.fillRect(0, 0, w, h);
  const path = camera(c, offset);
  const factor = offset / duration(c),
    zoom =
      (Math.max(0.01, (c.scale + c.push * factor) / 100) * path.zoom) / 100;
  g.save();
  if (baseOnly !== true) animate(g, c, offset, duration(c));
  g.globalAlpha *= path.alpha / 100;
  g.translate(
    w * (0.5 + (c.pan + path.x) / 100),
    h * (0.5 + (c.lift + path.y) / 100),
  );
  g.rotate(((c.rotate + path.angle) * Math.PI) / 180);
  g.scale(c.mirror ? -zoom : zoom, zoom);
  if (
    c.brightness !== 100 ||
    c.contrast !== 100 ||
    c.saturate !== 100 ||
    c.hue ||
    c.blur ||
    c.sepia
  )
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
  if (c.fade && baseOnly !== true)
    g.globalAlpha *= clamp(
      Math.min(offset, duration(c) - offset) / c.fade,
      0,
      1,
    );
  const vw = v?.videoWidth || v?.naturalWidth || 1280,
    vh = v?.videoHeight || v?.naturalHeight || 720;
  const fit = (c.fill ? Math.max : Math.min)(w / vw, h / vh);
  g.scale(fit, fit);
  g.translate(-vw / 2, -vh / 2);
  if (v) {
    if (v.readyState === undefined || v.readyState >= 2) g.drawImage(v, 0, 0);
  } else {
    vista(landscape, vw, vh, c.start + offset * c.speed);
    g.drawImage(scenic, 0, 0);
  }
  g.restore();
  grade(g, c, c.lut && c.lut !== "none" ? state.luts?.[c.lut] : null);
  if (baseOnly === true) return;
  tone(g, c.filterName, ((c.filterMix ?? 80) * path.effects) / 10000);
  fx(g, c.fxName, ((c.fxMix ?? 75) * path.effects) / 10000, offset);
  fx(g, c.secondFx, ((c.secondMix ?? 60) * path.effects) / 10000, offset);
}
function draw(baseOnly = false) {
  const w = canvas.width,
    h = canvas.height,
    pos = position(state.clips, t);
  g.fillStyle = "black";
  g.fillRect(0, 0, w, h);
  if (!pos) return;
  const { c, offset, tail } = pos;
  const v = (baseOnly === true ? src(c) : player(pos.i)).element;
  renderClip(g, c, offset, v, baseOnly);
  if (baseOnly === true) return;
  if (tail) {
    if (outgoing.width !== w || outgoing.height !== h) {
      outgoing.width = w;
      outgoing.height = h;
    }
    renderClip(
      outgoing.getContext("2d"),
      tail.c,
      tail.offset,
      player(pos.i - 1).element,
      false,
    );
    blend(g, outgoing, c.transition, ease(tail.progress, c.transitionCurve));
  }
  if ($("histogram") && !recorder) scope($("histogram"), canvas);
  for (const layer of layers()) {
    const local = t - layer.start,
      s = src(layer);
    if (
      !layer.hidden &&
      local >= 0 &&
      local <= layer.length &&
      s.type !== "audio"
    )
      composite(g, layer, s.element, local);
  }
  processFrame(g, state.nodes, state.output);
  for (const l of state.texts)
    if (t >= l.start && t < l.end) {
      g.save();
      const size = (l.size * Math.min(w, h)) / 720;
      g.font = l.weight + " " + size + "px Arial";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = l.color;
      g.shadowColor = "#000b";
      g.shadowBlur = size * 0.12;
      g.shadowOffsetY = size * 0.06;
      const reveal = clamp((t - l.start) / 0.45, 0, 1);
      if (l.style === "Fade")
        g.globalAlpha = Math.min(reveal, clamp((l.end - t) / 0.45, 0, 1));
      if (l.style === "Slide") g.translate(0, size * (1 - reveal) ** 2);
      if (l.style === "Pop") {
        const f = 0.6 + 0.4 * reveal + 0.15 * Math.sin(Math.PI * reveal);
        g.translate((w * l.x) / 100, (h * l.y) / 100);
        g.scale(f, f);
        g.translate((-w * l.x) / 100, (-h * l.y) / 100);
      }
      const body =
        l.style === "Typewriter"
          ? Array.from(l.body)
              .slice(0, Math.ceil((t - l.start) * 22))
              .join("")
          : l.body;
      if (l.style === "Highlight") {
        paintWords(g, l, t, w, h, size);
        g.restore();
        continue;
      }
      let lines = body.split("\n");
      if (l.style === "Box") {
        g.save();
        g.fillStyle = "#080a10c9";
        let width = Math.min(
          w * 0.98,
          Math.max(...lines.map((line) => g.measureText(line).width)) +
            size * 0.7,
        );
        let height = lines.length * size * 1.15 + size * 0.35;
        g.fillRect(
          (w * l.x) / 100 - width / 2,
          (h * l.y) / 100 - height / 2,
          width,
          height,
        );
        g.restore();
      }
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
  if (!window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    bus = ctx.createMediaStreamDestination();
    const silence = ctx.createConstantSource();
    silence.offset.value = 0;
    silence.connect(bus);
    silence.start();
    mix = mixer(ctx, bus);
  }
  ctx.resume();
  for (const s of sources.values())
    if (["video", "audio"].includes(s.type)) connectAudio(s);
}
function sync(s, time, speed, volume, force) {
  const v = s.element;
  connectAudio(s);
  if (s.gain) s.gain.gain.value = volume;
  else if (!window.AudioContext) v.volume = clamp(volume, 0, 1);
  v.playbackRate = speed;
  if (force || Math.abs(v.currentTime - time) > 0.2) {
    v.onseeked = draw;
    v.currentTime = time;
  }
  if (running && v.paused && (!v.ended || force)) v.play().catch(() => {});
}
let attenuation = 1,
  lastMixTime = 0;
const meterSamples = new Float32Array(1024);
function foregroundLevel(source) {
  if (
    !source?.gain ||
    !running ||
    source.element.paused ||
    source.element.seeking
  )
    return 0;
  if (!source.meter) {
    source.meter = ctx.createAnalyser();
    source.meter.fftSize = meterSamples.length;
    source.gain.connect(source.meter);
  }
  source.meter.getFloatTimeDomainData(meterSamples);
  return audioPeak(meterSamples);
}
function paint(force = false) {
  mix?.update(state.mix || {});
  const pos = position(state.clips, t),
    s = pos && player(pos.i);
  const tail = pos?.tail,
    prev = tail && player(pos.i - 1);
  const switched = active !== pos?.c;
  if (switched || fading !== prev) {
    for (const source of sources.values())
      if (source.type === "video") {
        for (const stream of [source, source.other])
          if (
            stream &&
            stream !== s &&
            stream !== prev &&
            !layers().some((l) => src(l) === stream)
          )
            stream.element.pause();
      }
    active = pos?.c;
    fading = prev;
  }
  const progress = tail ? tail.progress : 1;
  if (prev?.type === "video")
    sync(
      prev,
      tail.c.start + tail.offset * tail.c.speed,
      tail.c.speed,
      (tail.c.volume * (1 - progress) * camera(tail.c, tail.offset).gain) / 100,
      force,
    );
  if (s?.type === "video")
    sync(
      s,
      pos.c.start + pos.offset * pos.c.speed,
      pos.c.speed,
      (pos.c.volume * progress * camera(pos.c, pos.offset).gain) / 100,
      force || (switched && !tail),
    );
  // Prime the next decoder while its neighbour is still playing.
  const next = state.clips[(pos?.i ?? -1) + 1];
  if (
    pos &&
    !tail &&
    transitionTime(next) &&
    advance(state.clips, pos.i) - pos.offset < 1.5
  ) {
    const incoming = player(pos.i + 1);
    if (incoming.type === "video" && incoming !== s) {
      connectAudio(incoming);
      const v = incoming.element;
      if (!v.seeking && Math.abs(v.currentTime - next.start) > 0.01)
        v.currentTime = next.start;
    }
  }
  const m = state.music;
  let foreground = m?.duck
    ? Math.max(foregroundLevel(s), foregroundLevel(prev))
    : 0;
  for (const layer of layers()) {
    const local = t - layer.start,
      s = src(layer);
    if (s.type === "image") continue;
    if (layer.hidden || local < 0 || local >= layer.length) {
      s.element.pause();
      continue;
    }
    sync(
      s,
      local + layer.offset,
      1,
      pose(layer, local).volume * strength(layer, local),
      force || s.element.paused,
    );
    if (m?.duck) foreground = Math.max(foreground, foregroundLevel(s));
  }
  if (m) {
    const now = ctx?.currentTime ?? 0;
    attenuation = running
      ? duckGain(
          foreground,
          m.duck,
          m.duckThreshold ?? -36,
          attenuation,
          now - lastMixTime,
        )
      : 1;
    lastMixTime = now;
    const time = t - m.delay + m.offset;
    if (t >= m.delay && time < src(m).length)
      sync(
        src(m),
        time,
        1,
        m.volume *
          attenuation *
          strength(
            {
              fade: m.fade,
              length: Math.min(end() - m.delay, src(m).length - m.offset),
            },
            t - m.delay,
          ),
        force,
      );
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
  if (tab === "Keyframes" && $("cameraTime") && !box.open) updateCameraPanel();
}
function stop() {
  attenuation = 1;
  lastMixTime = ctx?.currentTime ?? 0;
  running = false;
  cancelAnimationFrame(raf);
  html("play", icon(Play));
  for (let s of sources.values()) {
    s.element?.pause?.();
    s.other?.element.pause();
  }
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
  if (state.music?.beats)
    for (const beat of state.music.beats) {
      const time = beat - state.music.offset + state.music.delay;
      if (beat >= state.music.offset && time < d)
        marks += '<i class="beat" style="left:' + (time * 100) / d + '%"></i>';
    }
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
            (advance(state.clips, i) / d) * 100 +
            "%;background-image:url(" +
            src(c).thumb +
            ')"><span>' +
            (i && transitionTime(c) ? "◆ " + esc(c.transition) + " · " : "") +
            esc(src(c).name) +
            " • " +
            duration(c).toFixed(1) +
            "s</span>" +
            (c.cameraKeys || [])
              .filter((k) => k.time >= c.start && k.time <= c.end)
              .map(
                (k) =>
                  '<i class="keyDot" style="left:' +
                  Math.min(
                    98,
                    ((k.time - c.start) * 100) /
                      c.speed /
                      advance(state.clips, i),
                  ) +
                  '%"></i>',
              )
              .join("") +
            "</div>",
        )
        .join("") +
      "</div>" +
      layers()
        .map(
          (l, i) =>
            '<div class="track overlayTrack">' +
            layer(
              {
                start: l.start,
                end: l.start + l.length,
                body: (l.hidden ? "○ " : "") + src(l).name,
              },
              -2 - i,
              src(l).type === "audio",
            ) +
            "</div>",
        )
        .reverse()
        .join("") +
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
  if (skipTrackClick) return;
  let el = e.target.closest("[data-i],[data-layer]");
  if (!el) return;
  scrub(e);
  if (el.dataset.i != null) {
    index = +el.dataset.i;
    timeline();
    openTab("Clip");
  } else if (+el.dataset.layer <= -2) {
    layerIndex = -2 - Number(el.dataset.layer);
    openTab("Layers");
  } else if (+el.dataset.layer < 0) openTab("Audio");
  else {
    textIndex = +el.dataset.layer;
    openTab("Text");
  }
};
function refresh() {
  if (state.luts) {
    const used = new Set(state.clips.map((c) => c.lut));
    for (const id of Object.keys(state.luts))
      if (!used.has(id)) delete state.luts[id];
    if (!Object.keys(state.luts).length) delete state.luts;
  }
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
  if (
    k === "Keyframes" &&
    current() &&
    (t < at(index) || t > at(index) + duration(current()))
  )
    seek(at(index));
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
    else toast("Split inside a clip, away from transitions and edges");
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
let layerIndex = 0;
const layers = () => (state.layers ??= []);
function layerPanel() {
  const list = layers();
  layerIndex = clamp(layerIndex, 0, Math.max(0, list.length - 1));
  const l = list[layerIndex];
  const choices = (key, label, items) =>
    "<label>" +
    label +
    '<select data-setting="' +
    key +
    '">' +
    items
      .map(
        (v) =>
          "<option " + (l[key] === v ? "selected" : "") + ">" + v + "</option>",
      )
      .join("") +
    "</select></label>";
  let view =
    '<label class="file">＋ Add overlay or audio<input type="file" hidden id="overlay" accept="video/*,image/*,audio/*" multiple></label>';
  view += list
    .map(
      (a, i) =>
        '<button class="wide pick ' +
        (i === layerIndex ? "active" : "") +
        '" data-pick="' +
        i +
        '">' +
        (a.hidden ? "○ " : "") +
        (i + 1) +
        " · " +
        esc(src(a).name) +
        "</button>",
    )
    .reverse()
    .join("");
  if (!l)
    view +=
      "<p>Add a base clip in Media first. Stack video, photo and sound files here. Higher rows appear in front.</p>";
  if (l) {
    const local = clamp(t - l.start, 0, l.length),
      currentPose = pose(l, local),
      s = src(l);
    const range = (key, label, min, max, step = 1) => {
      const value = properties.includes(key) ? currentPose[key] : l[key];
      return (
        "<label><output>" +
        Number(value.toFixed(2)) +
        "</output>" +
        label +
        '<input data-control="' +
        key +
        '" type="range" step="' +
        step +
        '" min="' +
        min +
        '" max="' +
        max +
        '" value="' +
        value +
        '"></label>'
      );
    };
    view +=
      '<div class="grid">' +
      action("hideLayer", l.hidden ? "Show" : "Hide") +
      action("raise", "To front") +
      "</div>";
    view +=
      '<label>Layer playhead<input id="localTime" type="range" min="0" max="' +
      l.length +
      '" step=".01" value="' +
      local +
      '"></label><div class="grid">' +
      action("setKey", "◆ " + local.toFixed(2) + " s", "primary") +
      action("removeKey", "Delete key") +
      "</div>";
    view +=
      '<div class="keys">' +
      l.keys
        .map(
          (k, i) =>
            '<button data-jump="' +
            i +
            '" class="' +
            (Math.abs(k.time - local) < 0.006 ? "active" : "") +
            '">◆ ' +
            k.time.toFixed(2) +
            "</button>",
        )
        .join("") +
      "</div><small>Drag the preview to position. Add a key, move the layer playhead, then adjust a transform or volume to create another key.</small>";
    if (l.keys.length)
      view += choices("ease", "Interpolation", ["Linear", "Smooth", "Hold"]);
    if (s.type !== "audio")
      view +=
        range("x", "Horizontal (%)", -50, 150) +
        range("y", "Vertical (%)", -50, 150) +
        range("scale", "Scale (%)", 1, 400) +
        range("rotation", "Rotation (°)", -360, 360) +
        range("opacity", "Opacity (%)", 0, 100) +
        choices("mask", "Mask", [
          "None",
          "Circle",
          "Ellipse",
          "Rounded",
          "Diamond",
        ]) +
        choices("blend", "Blend", [
          "source-over",
          "screen",
          "multiply",
          "overlay",
          "lighten",
          "darken",
          "difference",
          "color-dodge",
          "soft-light",
        ]) +
        '<label>Chroma key<input type="color" data-setting="color" value="' +
        l.color +
        '"></label>' +
        range("tolerance", "Key tolerance · 0 disables", 0, 250);
    if (s.type !== "image") view += range("volume", "Gain", 0, 2, 0.01);
    view +=
      range(
        "fade",
        "Audio / visual fade (s)",
        0,
        Math.min(5, l.length / 2),
        0.01,
      ) +
      range("start", "Timeline start (s)", 0, Math.max(0, end() - 0.08), 0.01) +
      range(
        "length",
        "Duration (s)",
        0.08,
        s.type === "image" ? Math.max(0.08, end()) : s.length - l.offset,
        0.01,
      );
    if (s.type !== "image")
      view += range("offset", "Source in (s)", 0, s.length - 0.08, 0.01);
    view += action("dropLayer", "Remove layer");
  }
  if (l && src(l).type !== "audio")
    view = action("trackMotion", "Track motion", "primary") + view;
  html("panel", view);
  if ($("trackMotion")) on("trackMotion", () => trackLayer(l));
  $("overlay").onchange = async (e) => {
    if (!end()) return toast("Add a base clip in Media");
    stop();
    for (const file of Array.from(e.target.files)) {
      try {
        const id = await source(file),
          s = sources.get(id);
        change(() => {
          if (t > end() - 0.08) t = 0;
          layerIndex =
            layers().push({
              id,
              start: t,
              length: Math.min(end() - t, s.length),
              offset: 0,
              volume: 1,
              fade: 0,
              x: 50,
              y: 50,
              scale: 50,
              rotation: 0,
              opacity: 100,
              blend: "source-over",
              mask: "None",
              color: "#00ff00",
              tolerance: 0,
              ease: "Linear",
              keys: [],
            }) - 1;
        });
      } catch (e) {
        toast(e.message);
      }
    }
  };
  if (!l) return;
  const local = () => clamp(t - l.start, 0, l.length);
  const jump = (time) => {
    seek(l.start + time);
    panel();
  };
  document.querySelectorAll("[data-pick]").forEach(
    (el) =>
      (el.onclick = () => {
        layerIndex = +el.dataset.pick;
        seek(list[layerIndex].start);
        panel();
      }),
  );
  document
    .querySelectorAll("[data-jump]")
    .forEach((el) => (el.onclick = () => jump(l.keys[+el.dataset.jump].time)));
  $("localTime").oninput = (e) => seek(l.start + Number(e.target.value));
  $("localTime").onchange = panel;
  on("setKey", () => change(() => keyAt(l, local())));
  on("removeKey", () =>
    change(() => {
      const values = pose(l, local());
      l.keys = l.keys.filter((k) => Math.abs(k.time - local()) > 0.006);
      if (!l.keys.length) for (const k of properties) l[k] = values[k];
    }),
  );
  on("dropLayer", () => change(() => list.splice(layerIndex, 1)));
  on("hideLayer", () => change(() => (l.hidden = !l.hidden)));
  on("raise", () =>
    change(() => {
      list.splice(layerIndex, 1);
      layerIndex = list.push(l) - 1;
    }),
  );
  document
    .querySelectorAll("[data-setting]")
    .forEach(
      (el) =>
        (el.onchange = () => change(() => (l[el.dataset.setting] = el.value))),
    );
  document.querySelectorAll("[data-control]").forEach((el) => {
    let editing = false;
    el.oninput = () => {
      stop();
      if (!editing) {
        remember();
        editing = true;
      }
      const k = el.dataset.control,
        value = +el.value;
      if (t < l.start || t > l.start + l.length) t = l.start;
      if (properties.includes(k) && l.keys.length)
        keyAt(l, local(), { [k]: value });
      else l[k] = value;
      if (k === "offset")
        l.length = Math.min(l.length, src(l).length - l.offset);
      if (k === "start" || k === "offset") t = l.start;
      if (k === "length") t = Math.min(end(), l.start + l.length - 0.01);
      el.previousElementSibling.textContent = el.value;
      timeline();
      paint(true);
    };
    el.onchange = panel;
  });
}
const chosenCues = new WeakSet();
function transcriptPanel() {
  const cues = ordered(state.texts);
  const currentIndex = Math.max(0, cues.indexOf(state.texts[textIndex]));
  const cue = cues[currentIndex];
  const tools =
    '<label>Speech source<select id="speechSource"><option>Video</option><option>Audio</option></select></label>' +
    action("autoCaption", "Auto captions · English", "primary") +
    '<label class="file">Import SRT / VTT<input type="file" id="captions" hidden accept=".srt,.vtt"></label>';
  if (!cue) {
    html(
      "panel",
      "<p>Generate or import captions. Select lines to keep the matching parts of your video.</p>" +
        tools +
        action("manualCue", "Add caption here"),
    );
    captionTools();
    on("manualCue", newCue);
    return;
  }
  const styles = [
    "Box",
    "Highlight",
    "Plain",
    "Pop",
    "Fade",
    "Slide",
    "Typewriter",
  ];
  html(
    "panel",
    '<div class="cueSearch"><input id="findCue" type="search" placeholder="Search captions" aria-label="Search captions"><button id="selectVisible">Select all</button></div>' +
      '<div id="cueRows"></div><div class="spread"><small id="selectionCount"></small><button id="clearChecks" class="plain">Clear</button></div>' +
      '<div class="grid"><select id="lineBudget" aria-label="Maximum speech duration"><option value="15">15 seconds</option><option value="30">30 seconds</option><option value="60">60 seconds</option></select>' +
      action("suggestLines", "Suggest lines") +
      "</div><small>Suggest lines favors distinctive words in search results and skips repeats. Suggestions replace checked lines.</small>" +
      action("makeCut", "Review transcript cut", "primary") +
      "<h3>Line " +
      (currentIndex + 1) +
      " of " +
      cues.length +
      '</h3><textarea id="cueBody" aria-label="Caption text" rows="3">' +
      esc(cue.body) +
      "</textarea>" +
      '<div class="grid"><label>In (seconds)<input id="cueIn" type="number" min="0" step="0.01" value="' +
      +cue.start.toFixed(4) +
      '"></label><label>Out (seconds)<input id="cueOut" type="number" step="0.01" min="0" value="' +
      +cue.end.toFixed(4) +
      '"></label></div>' +
      '<div class="grid">' +
      action("saveCue", "Save line") +
      action("manualCue", "Add here") +
      '</div><div class="grid">' +
      action("splitCue", "Split at cursor") +
      action("mergeCue", "Merge next") +
      "</div>" +
      "<small>Split uses the playhead inside this line, or estimates time from the cursor position.</small>" +
      action("deleteCue", "Delete line") +
      '<h3>All captions</h3><label>Style<select id="cueStyle">' +
      styles
        .map(
          (k) =>
            "<option " +
            (cue.style === k ? "selected" : "") +
            ">" +
            k +
            "</option>",
        )
        .join("") +
      "</select></label>" +
      '<label>Highlight color<input type="color" id="cueAccent" value="' +
      esc(cue.accent || "#bcfc5a") +
      '"></label>' +
      action("styleCues", "Apply style to captions") +
      "<small>Word highlights use estimated timing within each line.</small>" +
      '<label>Shift timing by seconds<input type="number" step="0.1" id="delayCues" value="0"></label>' +
      action("shiftCues", "Shift all captions") +
      '<div class="grid">' +
      action("cueSrt", "Save SRT") +
      action("cueVtt", "Save VTT") +
      "</div><details><summary>Import or transcribe</summary>" +
      tools +
      "</details>",
  );
  captionTools();
  on("manualCue", newCue);
  const count = () => {
    const n = cues.filter((x) => chosenCues.has(x)).length;
    $("selectionCount").textContent = n + " of " + cues.length + " selected";
    $("makeCut").disabled = !n;
  };
  const filtered = () =>
    cues.filter((x) =>
      x.body
        .toLocaleLowerCase()
        .includes($("findCue").value.trim().toLocaleLowerCase()),
    );
  function rows() {
    const visible = filtered();
    $("selectVisible").textContent = $("findCue").value
      ? "Select results"
      : "Select all";
    $("cueRows").replaceChildren();
    for (const item of visible) {
      const row = document.createElement("div"),
        check = document.createElement("input"),
        jump = document.createElement("button");
      row.className = "cueRow" + (item === cue ? " active" : "");
      check.type = "checkbox";
      check.setAttribute("aria-label", "Keep " + item.body);
      check.checked = chosenCues.has(item);
      check.onchange = () => {
        if (check.checked) chosenCues.add(item);
        else chosenCues.delete(item);
        count();
      };
      jump.innerHTML =
        "<small>" + clock(item.start) + "</small>" + esc(item.body);
      jump.onclick = () => {
        const search = $("findCue").value;
        textIndex = state.texts.indexOf(item);
        seek(item.start);
        transcriptPanel();
        $("findCue").value = search;
        $("findCue").oninput();
      };
      row.append(check, jump);
      $("cueRows").append(row);
    }
    const selected = $("cueRows").querySelector(".active");
    if (selected) $("cueRows").scrollTop = selected.offsetTop;
    if (!visible.length) $("cueRows").textContent = "No matching lines";
    count();
  }
  rows();
  $("findCue").oninput = rows;
  on("suggestLines", () => {
    const picks = suggestLines(
      filtered().filter((c) => c.start < end()),
      +$("lineBudget").value,
    );
    if (!picks.length)
      return toast(
        "No matching video captions fit. Try a longer duration or clear search.",
      );
    for (const x of cues) chosenCues.delete(x);
    for (const x of picks) chosenCues.add(x);
    rows();
  });
  on("selectVisible", () => {
    for (const x of filtered()) chosenCues.add(x);
    rows();
  });
  on("clearChecks", () => {
    for (const x of cues) chosenCues.delete(x);
    rows();
  });
  on("makeCut", () => reviewTranscript(cues.filter((c) => chosenCues.has(c))));
  function read() {
    const body = $("cueBody").value.trim(),
      start = $("cueIn").valueAsNumber,
      end = $("cueOut").valueAsNumber;
    if (
      !body ||
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      end - start < 0.01
    )
      throw Error("Enter text and a valid time range.");
    return { ...cue, start, end, body };
  }
  function replace(n, fn) {
    try {
      const old = cues.slice(currentIndex, currentIndex + n),
        items = fn();
      change(() => {
        state.texts = state.texts.filter((x) => !old.includes(x));
        if (old.some((x) => chosenCues.has(x)))
          for (const x of items) chosenCues.add(x);
        state.texts.push(...items);
        textIndex = Math.max(
          0,
          state.texts.indexOf(
            items[0] || cues[currentIndex + 1] || cues[currentIndex - 1],
          ),
        );
        t = items[0]?.start ?? t;
      });
    } catch (e) {
      toast(e.message);
    }
  }
  on("saveCue", () => replace(1, () => [read()]));
  on("splitCue", () =>
    replace(1, () =>
      splitLine(
        read(),
        $("cueBody").selectionStart -
          ($("cueBody").value.length - $("cueBody").value.trimStart().length),
        t,
      ),
    ),
  );
  on("mergeCue", () =>
    replace(2, () => [combine(read(), cues[currentIndex + 1])]),
  );
  $("mergeCue").disabled = currentIndex === cues.length - 1;
  on("deleteCue", () => replace(1, () => []));
  on("styleCues", () =>
    change(() => {
      for (const c of cues) {
        c.style = $("cueStyle").value;
        c.accent = $("cueAccent").value;
      }
      t = cue.start;
    }),
  );
  on("shiftCues", () => {
    try {
      const shifted = shiftLines(cues, $("delayCues").valueAsNumber);
      change(() => {
        cues.forEach((c, i) => Object.assign(c, shifted[i]));
        t = cue.start;
      });
    } catch (e) {
      toast(e.message);
    }
  });
  for (const web of [true, false])
    on(web ? "cueVtt" : "cueSrt", () =>
      deliver(
        new Blob([subtitles(cues, web)], {
          type: web ? "text/vtt" : "application/x-subrip",
        }),
        web ? "captions.vtt" : "captions.srt",
      ).catch((e) => toast(e.message)),
    );
}
function newCue() {
  if (!end()) return toast("Add a clip first");
  change(() => {
    if (t >= end() - 0.05) t = 0;
    textIndex =
      state.texts.push({
        caption: true,
        start: t,
        end: Math.min(end(), t + 2),
        body: "New caption",
        x: 50,
        y: 85,
        style: "Box",
        size: 40,
        weight: 700,
        color: "#ffffff",
      }) - 1;
    tab = "Captions";
  });
}
function reviewTranscript(chosen) {
  modal(
    "Review transcript cut",
    '<label>Keep space around lines<select id="padding"><option value="0">Exact timing</option><option value=".1">0.1 seconds</option><option value=".25">0.25 seconds</option></select></label><div id="cutSummary"></div><small>Selected captions move with the picture. Cuts replace transitions. Other titles, overlays and background audio keep their original timing. Undo restores the project.</small>' +
      action("commitCut", "Keep selected lines", "primary"),
  );
  const review = () => {
    try {
      const edit = spokenEdit(state.clips, chosen, +$("padding").value);
      $("commitCut").disabled = false;
      html(
        "cutSummary",
        "<p>" +
          edit.groups +
          " sections · " +
          end().toFixed(2) +
          " s to " +
          total(edit.list).toFixed(2) +
          " s</p><div class=cueReview>" +
          edit.texts
            .map(
              (c) =>
                "<p><small>" +
                clock(c.start) +
                "</small> " +
                esc(c.body) +
                "</p>",
            )
            .join("") +
          "</div>",
      );
      on("commitCut", () => {
        box.close();
        change(() => {
          state.clips = edit.list;
          state.texts = state.texts.filter((c) => !isCaption(c));
          textIndex = state.texts.length;
          state.texts.push(...edit.texts);
          index = t = 0;
        });
      });
    } catch (e) {
      $("commitCut").disabled = true;
      $("cutSummary").textContent = e.message;
    }
  };
  $("padding").onchange = review;
  review();
}
function captionTools() {
  on("autoCaption", autoCaption);
  $("captions").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const cues = parseCaptions(await file.text());
    if (!cues.length) return toast("No timed captions found");
    change(() => {
      textIndex = state.texts.length;
      state.texts.push(...cues);
      t = cues[0].start;
    });
  };
  if ($("srt"))
    on("srt", () => {
      if (!state.texts.length) return toast("Add a title or subtitle first");
      deliver(
        new Blob([subtitles(state.texts)], { type: "application/x-subrip" }),
        "captions.srt",
      ).catch((e) => toast(e.message));
    });
}

let second = false;
let motionMode = "motion";
function stylePanel(c, range) {
  const [key, choices, mix, initial] =
    tab === "Effects"
      ? second
        ? ["secondFx", effects, "secondMix", 60]
        : ["fxName", effects, "fxMix", 75]
      : tab === "Filters"
        ? ["filterName", filters, "filterMix", 80]
        : [
            motionMode,
            motionMode === "motion" ? motions : entrances,
            "motionMix",
            65,
          ];
  const isEdge = key === "entry" || key === "exit";
  const timing = isEdge ? "animSeconds" : mix;
  const value = c[timing] ?? (isEdge ? 0.6 : initial);
  const control = range(
    timing,
    isEdge ? "Duration (s)" : "Intensity",
    isEdge ? 0.1 : 0,
    isEdge ? 3 : 100,
    isEdge ? 0.05 : 1,
  );
  const modes =
    tab === "Effects"
      ? '<div class="modeRow"><button data-slot="0" class="' +
        (!second ? "active" : "") +
        '">Effect 1</button><button data-slot="1" class="' +
        (second ? "active" : "") +
        '">Effect 2</button></div>'
      : tab === "Animate"
        ? '<div class="modeRow">' +
          [
            ["entry", "In"],
            ["motion", "Loop"],
            ["exit", "Out"],
          ]
            .map(
              ([k, text]) =>
                '<button data-mode="' +
                k +
                '" class="' +
                (key === k ? "active" : "") +
                '">' +
                text +
                "</button>",
            )
            .join("") +
          "</div>"
        : "";
  const cards = choices
    .map(
      (name, i) =>
        '<button class="styleTile" data-style="' +
        i +
        '" aria-pressed="' +
        ((c[key] || "None") === name) +
        '"><canvas width="144" height="86"></canvas>' +
        name +
        "</button>",
    )
    .join("");
  html(
    "panel",
    modes +
      control +
      '<div class="styleGrid">' +
      cards +
      "</div>" +
      (key === "motion"
        ? range("motionRate", "Loop speed", 0.2, 3, 0.1) +
          '<label class="switch"><input type="checkbox" id="smoothMotion" ' +
          (c.smoothMotion ? "checked" : "") +
          ">Ease camera movement</label>"
        : "") +
      action("allStyles", "Apply to all clips"),
  );
  document.querySelectorAll("[data-slot]").forEach(
    (el) =>
      (el.onclick = () => {
        second = el.dataset.slot === "1";
        panel();
      }),
  );
  if ($("smoothMotion")) {
    $("smoothMotion").onchange = (e) =>
      change(() => (c.smoothMotion = e.target.checked));
    $("valmotionRate").textContent = c.motionRate ?? 1;
    document.querySelector("[data-key=motionRate]").value = c.motionRate ?? 1;
  }
  $("val" + timing).textContent = value;
  document.querySelector("[data-key=" + timing + "]").value = value;
  document.querySelectorAll("[data-mode]").forEach(
    (el) =>
      (el.onclick = () => {
        motionMode = el.dataset.mode;
        panel();
      }),
  );
  const image = new Image();
  const tiles = [...document.querySelectorAll("[data-style]")];
  image.onload = () =>
    tiles.forEach((el, i) => {
      if (!el.isConnected) return;
      const ctx = el.firstElementChild.getContext("2d");
      const name = choices[i];
      ctx.fillStyle = "#101116";
      ctx.fillRect(0, 0, 144, 86);
      ctx.save();
      if (tab === "Animate")
        animate(
          ctx,
          { [key]: name, motionMix: 90 },
          key === "exit" ? 1.82 : 0.18,
          2,
        );
      ctx.drawImage(image, 0, 0, 144, 86);
      ctx.restore();
      if (key === "filterName") tone(ctx, name, 1);
      if (key === "fxName" || key === "secondFx") fx(ctx, name, 0.85, 0.6);
    });
  image.src = src(c).thumb;
  tiles.forEach(
    (el, i) =>
      (el.onclick = () => {
        change(() => {
          c[key] = choices[i];
          c[timing] = value;
          if (tab === "Animate")
            t =
              key === "exit"
                ? Math.max(at(index), at(index + 1) - value - 0.25)
                : at(index);
          else if (t < at(index) || t >= at(index + 1)) t = at(index);
        });
        if (tab === "Animate") play();
      }),
  );
  on("allStyles", () => {
    change(() => {
      for (const item of state.clips) {
        item[key] = c[key] || "None";
        item[timing] = value;
        if (key === "motion") {
          item.motionRate = c.motionRate ?? 1;
          item.smoothMotion = !!c.smoothMotion;
        }
      }
    });
    toast("Applied to " + state.clips.length + " clips");
  });
}
function transitionPanel() {
  const list = state.clips;
  if (list.length < 2) {
    html(
      "panel",
      "<p>Transitions connect two clips. Add another clip, split at the playhead or let AI Cut find highlights.</p>" +
        action("autoJoin", "Open AI Cut", "primary") +
        picker("Import media"),
    );
    on("autoJoin", () => openTab("AI Cut"));
    return;
  }
  const i = Math.max(index, 1),
    c = list[i],
    span = overlap(list[i - 1], c);
  const sec = c.transitionSeconds ?? 0.45;
  const opts = (arr, selected) =>
    arr
      .map(
        (k) =>
          "<option " +
          (k === selected ? "selected" : "") +
          ">" +
          k +
          "</option>",
      )
      .join("");
  html(
    "panel",
    '<label>Cut<select id="join">' +
      list
        .slice(1)
        .map(
          (item, j) =>
            '<option value="' +
            (j + 1) +
            '" ' +
            (j + 1 === i ? "selected" : "") +
            ">" +
            (j + 1) +
            " → " +
            (j + 2) +
            " · " +
            esc(src(item).name) +
            "</option>",
        )
        .join("") +
      "</select></label>" +
      '<label><output id="spanValue">' +
      sec.toFixed(2) +
      '</output>Duration (s)<input id="span" type="range" min=".05" max="3" step=".05" value="' +
      sec +
      '"></label>' +
      '<label>Easing<select id="curve">' +
      opts(
        ["Smooth", "Linear", "Accelerate", "Decelerate"],
        c.transitionCurve,
      ) +
      "</select></label>" +
      '<div class="styleGrid">' +
      transitions
        .map(
          (name, k) =>
            '<button class="styleTile" data-join="' +
            k +
            '" aria-pressed="' +
            ((c.transition || "None") === name) +
            '"><canvas width="144" height="86"></canvas>' +
            name +
            "</button>",
        )
        .join("") +
      "</div>" +
      "<small>Overlap · " +
      span.toFixed(2) +
      " s</small>" +
      action("previewJoin", "Play cut") +
      action("everyJoin", "Apply to all cuts") +
      "<small>Both clips play together with an audio crossfade. Each overlap shortens the timeline by up to half the shorter clip.</small>",
  );
  const preview = () => {
    seek(Math.max(0, at(i) - 0.45));
    play();
  };
  on("previewJoin", preview);
  $("join").onchange = (e) => {
    index = +e.target.value;
    seek(at(index));
    timeline();
    panel();
  };
  $("span").oninput = (e) =>
    ($("spanValue").textContent = (+e.target.value).toFixed(2));
  const set = (name, all = false) => {
    const seconds = +$("span").value,
      curve = $("curve").value;
    change(() => {
      index = i;
      for (const item of all ? list.slice(1) : [c])
        Object.assign(item, {
          transition: name,
          transitionSeconds: seconds,
          transitionCurve: curve,
        });
      t = at(i) + overlap(list[i - 1], c) / 2;
    });
  };
  $("span").onchange = $("curve").onchange = () =>
    set(c.transition || "Dissolve");
  on("everyJoin", () => set(c.transition || "None", true));
  const tiles = [...document.querySelectorAll("[data-join]")];
  tiles.forEach(
    (el, k) =>
      (el.onclick = () => {
        set(transitions[k]);
        preview();
      }),
  );
  const a = new Image(),
    b = new Image();
  a.src = src(list[i - 1]).thumb;
  b.src = src(c).thumb;
  Promise.all([a.decode(), b.decode()])
    .then(() =>
      tiles.forEach((el, k) => {
        if (!el.isConnected) return;
        const ctx = el.firstElementChild.getContext("2d");
        ctx.drawImage(b, 0, 0, 144, 86);
        ctx.fillStyle = "#31659480";
        ctx.fillRect(0, 0, 144, 86);
        blend(ctx, a, transitions[k], 0.46);
      }),
    )
    .catch(() => {});
}
function keyOffset() {
  return clamp(t - at(index), 0, duration(current()));
}
function updateCameraPanel() {
  const c = current(),
    off = keyOffset(),
    v = camera(c, off),
    time = sourceTime(c, off);
  $("cameraTime").value = off;
  $("cameraClock").textContent = off.toFixed(2) + " s";
  $("cameraCurve").value = v.curve || "Smooth";
  for (const [key] of controls) {
    const output = $("out-" + key);
    output.textContent = +v[key].toFixed(2);
    const input = $("cam-" + key);
    if (document.activeElement !== input || running) input.value = v[key];
  }
  let has = false;
  document.querySelectorAll("[data-point]").forEach((el) => {
    const hit = near(+el.dataset.point, time);
    el.classList.toggle("active", hit);
    has ||= hit;
  });
  $("removePoint").disabled = !has;
  $("addPoint").disabled = has;
}
function cameraPanel(c) {
  if (!c) return html("panel", picker("Import media"));
  const keys = (c.cameraKeys || []).filter(
    (k) => k.time >= c.start && k.time <= c.end,
  );
  html(
    "panel",
    "<strong>" +
      esc(src(c).name) +
      '</strong><label><output id="cameraClock"></output>Clip time<input type="range" id="cameraTime" step="any" min="0" max="' +
      duration(c) +
      '"></label>' +
      '<div class="keyStrip">' +
      keys
        .map(
          (k) =>
            '<button data-point="' +
            k.time +
            '">◆ ' +
            ((k.time - c.start) / c.speed).toFixed(2) +
            "</button>",
        )
        .join("") +
      "</div>" +
      '<div class="grid">' +
      action("addPoint", "Add key", "primary") +
      action("removePoint", "Delete key") +
      "</div>" +
      '<label>To next key<select id="cameraCurve">' +
      curves.map((v) => "<option>" + v + "</option>").join("") +
      "</select></label>" +
      "<small>Drag the picture or adjust a slider to set a key. Changes are relative to Clip controls.</small>" +
      controls
        .map(
          ([k, label, min, max]) =>
            '<label><output id="out-' +
            k +
            '"></output>' +
            label +
            '<input type="range" id="cam-' +
            k +
            '" min="' +
            min +
            '" max="' +
            max +
            '" step="0.5"></label>',
        )
        .join("") +
      action("clearPath", "Clear animation keys"),
  );
  const jump = (off) => {
    seek(at(index) + off);
    updateCameraPanel();
  };
  $("cameraTime").oninput = (e) => jump(+e.target.value);
  document
    .querySelectorAll("[data-point]")
    .forEach(
      (el) =>
        (el.onclick = () => jump((+el.dataset.point - c.start) / c.speed)),
    );
  function edit(patch) {
    const off = keyOffset();
    change(() => {
      t = at(index) + off;
      setCamera(c, off, patch);
    });
  }
  on("addPoint", () => edit({}));
  on("removePoint", () =>
    change(() => {
      const time = sourceTime(c, keyOffset());
      c.cameraKeys = c.cameraKeys.filter((k) => !near(k.time, time));
    }),
  );
  on("clearPath", () => change(() => delete c.cameraKeys));
  $("cameraCurve").onchange = (e) => edit({ curve: e.target.value });
  for (const [key] of controls) {
    const el = $("cam-" + key);
    let editing = false;
    el.oninput = () => {
      stop();
      if (!editing) remember();
      editing = true;
      const off = keyOffset();
      t = at(index) + off;
      setCamera(c, off, { [key]: +el.value });
      timeline();
      paint(true);
    };
    el.onchange = () => {
      editing = false;
      cameraPanel(c);
    };
  }
  updateCameraPanel();
}
function panel() {
  let c = current(),
    target = c,
    s = "",
    l = state.texts[textIndex],
    m = state.music;
  canvas.classList.toggle(
    "moveable",
    tab === "Layers" || tab === "Text" || tab === "Keyframes",
  );
  $("section").textContent = tab;
  Object.keys(tabs).forEach((k) => $(k).classList.toggle("active", k === tab));
  if (tab === "Captions") return transcriptPanel();
  if (tab === "Keyframes") return cameraPanel(c);
  if (tab === "Transitions") return transitionPanel();
  if (tab === "Nodes") return graphPanel();
  if (tab === "Layers") return layerPanel();
  const range = (key, label, min, max, step = 1) =>
    '<label><output id="val' +
    key +
    '">' +
    Number((target[key] ?? 0).toFixed(2)) +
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
    (target[key] ?? 0) +
    '"></label>';
  const styling = c && ["Effects", "Filters", "Animate"].includes(tab);
  if (styling) stylePanel(c, range);
  else if (tab === "Media" || tab === "Audio") {
    const assets = [...sources].filter(([id, a]) =>
      tab === "Audio"
        ? a.type === "audio"
        : a.type !== "audio" && (id !== "demo" || sources.size === 1),
    );
    s = picker(tab === "Media" ? "Import media" : "Import audio");
    if (tab === "Audio" && src(c)?.type === "video")
      s += action("silence", "Remove pauses from selected clip");
    if (tab === "Audio" && m) {
      target = m;
      s +=
        "<h3>" +
        esc(src(m).name) +
        "</h3>" +
        range("volume", "Volume", 0, 2, 0.01) +
        range("offset", "Skip intro (s)", 0, src(m).length, 0.01) +
        range("delay", "Timeline start (s)", 0, end(), 0.01) +
        range("fade", "Fade in / out (s)", 0, 8, 0.05) +
        range("duck", "Auto-duck background (dB)", 0, 30) +
        (m.duck
          ? range("duckThreshold", "Trigger level (dB)", -60, -6) +
            "<small>Reduces music when video or layer audio rises above the trigger.</small>"
          : "") +
        action("scanAudio", "Analyze waveform and beats") +
        (m.peaks
          ? '<canvas class="monitor" width="512" height="100" id="wave"></canvas><small>' +
            m.beats.length +
            " detected accents · tap waveform to seek</small>" +
            action("beatCut", "Split video on accents")
          : "") +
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
      picker("Import for AI Cut") +
      '<p>Pick highlights from your timeline. Auto keeps about half the footage, up to 30 seconds.</p><label>Target length<select id="seconds"><option value="0">Auto</option><option>3</option><option>6</option><option>10</option><option>15</option><option>30</option><option>60</option></select></label><label>Pacing<select id="pace"><option value="1.5">Fast · 1.5 s</option><option selected value="3">Balanced · 3 s</option><option value="6">Slow · 6 s</option></select></label>' +
      '<label>Shot priority<select id="priority"><option>Balanced</option><option>Action</option><option>People</option><option>Details</option></select></label>' +
      '<label class="switch"><input id="sceneAware" type="checkbox" checked>Keep highlights within detected scenes</label>' +
      action("analyze", "Find highlights", "primary") +
      action("transcript", "Cut by transcript") +
      "<small>Review shots before replacing the timeline. Analysis runs on this device.</small>" +
      "<h3>Scene detection</h3><small>Split the selected video at changes of shot. Keep the full duration.</small>" +
      action("scenes", "Find scene cuts");
  } else if (tab === "Text") {
    target = l;
    s =
      action("addText", "＋ Add title", "primary") +
      '<label>Speech source<select id="speechSource"><option>Video</option><option>Audio</option></select></label>' +
      action("autoCaption", "Auto captions · English") +
      '<label class="file">Import SRT / VTT<input type="file" id="captions" hidden accept=".srt,.vtt"></label>' +
      action("transcript", "Edit captions and cut by transcript") +
      action("srt", "Export text as SRT") +
      (l
        ? '<label>Title style<select data-key="style">' +
          ["Plain", "Box", "Fade", "Slide", "Pop", "Typewriter"]
            .map(
              (v) =>
                "<option " +
                (l.style === v ? "selected" : "") +
                ">" +
                v +
                "</option>",
            )
            .join("") +
          "</select></label>"
        : "") +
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
      action("goKeys", "◆ Animate with keyframes") +
      range("start", "In (s)", 0, c.end - 0.08, 0.01) +
      range("end", "Out (s)", c.start + 0.08, src(c).length, 0.01) +
      range("speed", "Playback speed", 0.25, 4, 0.05) +
      '<details><summary>Fit clip to duration</summary><label>Seconds before overlap<input id="clipSeconds" type="number" min=".01" step=".01" value="' +
      duration(c).toFixed(3) +
      '"></label>' +
      action("fitSeconds", "Adjust speed") +
      "</details>" +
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
      '<label>Entry effect<select data-key="entry">' +
      entrances
        .map(
          (v) =>
            "<option " +
            (c.entry === v ? "selected" : "") +
            ">" +
            v +
            "</option>",
        )
        .join("") +
      "</select></label>" +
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
      range("sepia", "Sepia", 0, 100) +
      range("exposure", "Exposure (stops)", -2, 2, 0.05) +
      range("warmth", "Warmth", -70, 70) +
      range("shadows", "Shadows", -90, 90) +
      range("highlights", "Highlights", -90, 90) +
      range("vignette", "Vignette", 0, 100) +
      '<label>Import 3D LUT (.cube)<input id="cube" type="file" accept=".cube,text/plain"></label>' +
      (state.luts?.[c.lut]
        ? "<small>" +
          esc(state.luts[c.lut].name) +
          "</small>" +
          range("lutMix", "LUT strength (%)", 0, 100) +
          action("clearLut", "Remove LUT")
        : "") +
      action("copyGrade", "Apply grade to all clips") +
      action("neutral", "Reset grade");
    s =
      '<canvas class="monitor" id="histogram" width="256" height="96"></canvas><small>RGB histogram · base track</small>' +
      s;
  }
  if (tab === "Audio") {
    const params = (state.mix ??= { master: 1 });
    s +=
      "<h3>Master mix</h3>" +
      [
        ["master", "Output", 0, 2, 0.01],
        ["balance", "Stereo balance", -1, 1, 0.01],
        ["bass", "Bass (dB)", -12, 12, 1],
        ["mid", "Mid (dB)", -12, 12, 1],
        ["treble", "Treble (dB)", -12, 12, 1],
      ]
        .map(
          ([key, label, min, max, step]) =>
            "<label><output>" +
            (params[key] ?? 0) +
            "</output>" +
            label +
            '<input type="range" data-mix="' +
            key +
            '" min="' +
            min +
            '" max="' +
            max +
            '" step="' +
            step +
            '" value="' +
            (params[key] ?? 0) +
            '"></label>',
        )
        .join("") +
      action("resetMix", "Reset mix");
  }
  if (!styling) html("panel", s);
  if ($("histogram")) scope($("histogram"), canvas);
  if ($("wave")) {
    waveform($("wave"), m);
    on("wave", (e) =>
      seek(
        m.delay +
          Math.max(
            0,
            (e.offsetX / $("wave").clientWidth) * m.seconds - m.offset,
          ),
      ),
    );
  }
  document.querySelectorAll("[data-mix]").forEach((el) => {
    let editing = false;
    el.oninput = () => {
      if (!editing) remember();
      editing = true;
      state.mix[el.dataset.mix] = +el.value;
      el.previousElementSibling.textContent = el.value;
      mix?.update(state.mix);
      $("undo").disabled = false;
      $("redo").disabled = true;
    };
    el.onchange = () => (editing = false);
  });

  if (tab === "Text") captionTools();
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
  bind("goKeys", () => openTab("Keyframes"));
  bind("fit", () => change(() => (c.fill = !c.fill)));
  bind("flip", () => change(() => (c.mirror = !c.mirror)));
  bind("fitSeconds", () => {
    try {
      const [next] = fitTime([c], $("clipSeconds").valueAsNumber);
      change(() => {
        state.clips[index] = next;
        t = at(index);
      });
    } catch (error) {
      toast(error.message);
    }
  });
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
  bind("transcript", () => openTab("Captions"));
  bind("analyze", analyze);
  bind("scenes", sceneReview);
  bind("silence", trimPauses);
  bind("resetMix", () => change(() => (state.mix = { master: 1 })));
  bind("scanAudio", async () => {
    stop();
    const s = src(m);
    try {
      if (s.length > 1200) throw Error("Choose a track under 20 minutes");
      $("scanAudio").disabled = true;
      $("scanAudio").textContent = "Analyzing…";
      const decoder = new OfflineAudioContext(1, 1, 22050);
      const buffer = await decoder.decodeAudioData(await s.file.arrayBuffer());
      const results = inspectAudio(buffer.getChannelData(0), buffer.sampleRate);
      if (m === state.music)
        change(() => Object.assign(m, results, { seconds: buffer.duration }));
    } catch (e) {
      toast("Cannot analyze track · " + e.message);
      panel();
    }
  });
  bind("beatCut", () =>
    change(() => {
      let count = 0;
      for (const b of m.beats) {
        const time = b - m.offset + m.delay;
        if (b >= m.offset && time < end() && split(state.clips, time)) count++;
        if (count === 200) break;
      }
      toast(count + " cuts added");
    }),
  );
  const neutral = {
    lut: "none",
    lutMix: 100,
    brightness: 100,
    contrast: 100,
    saturate: 100,
    hue: 0,
    blur: 0,
    sepia: 0,
    exposure: 0,
    warmth: 0,
    shadows: 0,
    highlights: 0,
    vignette: 0,
  };
  bind("neutral", () => change(() => Object.assign(c, neutral)));
  bind("clearLut", () =>
    change(() => {
      c.lut = "none";
      c.lutMix = 100;
    }),
  );
  if ($("cube"))
    $("cube").onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      stop();
      try {
        if (file.size > 4 * 1024 * 1024)
          throw Error("Choose a .cube file under 4 MiB");
        const table = { name: file.name, text: await file.text() };
        compileLut(table);
        if (!e.target.isConnected || current() !== c) return;
        change(() => {
          const id =
            Object.keys(state.luts ?? {}).find(
              (key) => state.luts[key].text === table.text,
            ) ?? crypto.randomUUID();
          (state.luts ??= {})[id] = table;
          c.lut = id;
          c.lutMix = 100;
        });
      } catch (error) {
        e.target.value = "";
        toast(error.message);
      }
    };
  bind("copyGrade", () =>
    change(() => {
      for (const item of state.clips)
        for (const k in neutral) item[k] = c[k] ?? neutral[k];
    }),
  );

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
      if (key === "duck") target.duckThreshold ??= -36;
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
async function trimPauses() {
  const c = current(),
    media = src(c);
  if (media.length > 1200) return toast("Choose a video under 20 minutes");
  modal("Remove pauses", '<p id="decoding">Reading the selected clip…</p>');
  const marker = $("decoding");
  const active = () => marker.isConnected && box.open && current() === c;
  try {
    const decoder = new OfflineAudioContext(1, 1, 16000);
    const audio = await decoder.decodeAudioData(await media.file.arrayBuffer());
    if (!active()) return;
    marker.innerHTML =
      '<label>Silence threshold (dB)<select id="floor"><option>-30</option><option selected>-40</option><option>-50</option><option>-60</option></select></label><label>Minimum pause (seconds)<select id="gap"><option>0.35</option><option selected>0.5</option><option>0.75</option><option>1</option><option>2</option></select></label><small>Leaves 120 ms at cut edges. Titles, overlays and music stay at their original times.</small>' +
      action("keepSpeech", "Apply cuts", "primary");
    let cuts;
    function preview() {
      $("keepSpeech").disabled = true;
      try {
        cuts = speechCuts(c, audio, +$("floor").value, +$("gap").value);
        const removed = duration(c) - total(cuts);
        $("status").textContent = !cuts.length
          ? "No sound above this threshold."
          : removed < 0.01
            ? "No long pauses found."
            : "Keep " +
              cuts.length +
              " segments · remove " +
              removed.toFixed(2) +
              " s";
        $("keepSpeech").disabled = !cuts.length || removed < 0.01;
      } catch (e) {
        $("status").textContent = e.message;
      }
    }
    $("floor").onchange = $("gap").onchange = preview;
    on("keepSpeech", () => {
      if (!active() || !cuts?.length) return;
      box.close();
      change(() => {
        state.clips.splice(index, 1, ...cuts);
        t = at(index);
      });
    });
    preview();
  } catch {
    if (active())
      marker.textContent =
        "No readable audio. Try a video with a supported audio track.";
  }
}
async function sceneReview() {
  const clip = current(),
    media = src(clip);
  if (media?.type !== "video") return toast("Select an imported video first");
  const controller = new AbortController();
  modal(
    "Finding scene cuts",
    '<progress max="1" value="0" id="scanProgress"></progress>' +
      action("stopScan", "Cancel"),
    false,
  );
  const meter = $("scanProgress");
  on("stopScan", () => {
    controller.abort();
    box.close();
  });
  try {
    const frames = await detectScenes(
      media.url,
      clip,
      controller.signal,
      (value) => (meter.value = value),
    );
    if (controller.signal.aborted || !meter.isConnected) return;
    if (clip !== current()) {
      box.close();
      return;
    }
    modal(
      "Review scene cuts",
      '<div class="grid"><label>Sensitivity<select id="sensitivity"><option value=".36">Low</option><option selected value=".23">Medium</option><option value=".14">High</option></select></label>' +
        '<label>Shortest shot<select id="minShot"><option value=".25">0.25 s</option><option selected value=".5">0.5 s</option><option value="1">1 s</option><option value="2">2 s</option></select></label></div>' +
        '<div id="shots"></div><small>Times are on the timeline. Up to 100 cuts. Clip fades and animations restart at each split.</small>' +
        action("splitScenes", "Apply cuts", "primary"),
    );
    let choices = [];
    const excluded = new Set();
    const selected = () =>
      choices.filter((f) => !excluded.has(f)).map((f) => f.time);
    function update() {
      const count = selected().length;
      $("splitScenes").disabled = !count;
      $("splitScenes").textContent = count
        ? "Apply " + count + (count === 1 ? " cut" : " cuts")
        : "No cuts selected";
    }
    function review() {
      choices = candidates(
        frames,
        clip,
        +$("sensitivity").value,
        +$("minShot").value,
      );
      $("shots").innerHTML =
        choices
          .map(
            (f, i) =>
              '<label><input type="checkbox" data-shot="' +
              i +
              '" ' +
              (excluded.has(f) ? "" : "checked") +
              '><img alt="Before" src="' +
              f.before +
              '"><img alt="After" src="' +
              f.after +
              '"><span>' +
              clock(at(index) + (f.time - clip.start) / clip.speed) +
              "</span></label>",
          )
          .join("") ||
        "<p>No cuts found. Try higher sensitivity or a shorter minimum shot.</p>";
      update();
    }
    $("shots").onchange = (e) => {
      const frame = choices[+e.target.dataset.shot];
      if (e.target.checked) excluded.delete(frame);
      else excluded.add(frame);
      update();
    };
    $("sensitivity").onchange = $("minShot").onchange = review;
    on("splitScenes", () => {
      if (clip !== current() || !selected().length) return;
      const parts = segments(clip, selected());
      box.close();
      change(() => {
        state.clips.splice(index, 1, ...parts);
        t = at(index);
      });
      aside.classList.add("fold");
      toast(parts.length + " scenes · Undo to restore the original clip");
    });
    review();
  } catch (error) {
    if (!controller.signal.aborted) {
      box.close();
      toast(error.message);
    }
  }
}
async function analyze() {
  if (!state.clips.length) return toast("Import a video to analyze");
  const abort = new AbortController();
  modal(
    "Finding highlights",
    '<progress id="aiProgress" max="1"></progress><small>Loading on-device analysis…</small>' +
      action("cancel", "Cancel"),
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
      (n, expected) => {
        if (abort.signal.aborted) return;
        $("aiProgress").value = n / expected;
        $("aiProgress").nextElementSibling.textContent =
          n + " / " + expected + " frames sampled";
      },
      abort.signal,
      $("priority").value,
      $("sceneAware").checked,
    );
    if (abort.signal.aborted) return;
    const { shots, thumbs, faces, ai, count, fast } = result;
    if (!shots.length) throw Error("No usable shots");
    const duplicates = repeats(shots, result.samples);
    modal(
      "Suggested cut",
      "<p>" +
        count +
        " frames sampled · " +
        ($("sceneAware").checked ? result.scenes + " scenes · " : "") +
        (ai ? faces + " with faces" : "Motion, light and detail analysis") +
        "</p><p>" +
        (fast
          ? "Open on movement. Cut on action, then hold the final frame longer."
          : faces
            ? "Lead with a face. Alternate detail shots and wider scenes, then return to the subject."
            : "Open wide, move into details and finish with a steady shot.") +
        "</p>" +
        '<label>Shot order<select id="flowOrder"><option>Current order</option><option>Build energy</option><option>Match colors</option></select></label><small>Build energy puts calmer shots first. Match colors groups similar tones.</small>' +
        '<label>Playback rhythm<select id="rhythm"><option>Original</option><option>Accelerate</option><option>Slow finish</option><option>Alternate</option></select></label>' +
        '<label>Fit cut to seconds<input id="fitCut" type="number" placeholder="Optional" min=".01" step=".01"></label><small id="fitNote">Adjusts clip speeds including source audio. Leave empty for beat matching.</small>' +
        (duplicates.size
          ? '<label class="switch"><input type="checkbox" id="skipRepeats">Skip similar shots (' +
            duplicates.size +
            ")</label><small>Compares three samples per original shot and keeps the highest score. You can recheck any shot.</small>"
          : "") +
        '<label>Camera moves<select id="autoMoves"><option>Off</option><option>Alternate zoom</option><option>Punch in</option>' +
        (faces ? "<option>Follow faces</option>" : "") +
        "</select></label><small>Creates editable keys on clips without an existing keyframe path.</small>" +
        '<label>Transitions<select id="autoTransition"><option>None</option><option>Adaptive</option>' +
        transitions
          .slice(1)
          .map((name) => "<option>" + name + "</option>")
          .join("") +
        "</select></label>" +
        '<label class="switch"><input id="hook" type="checkbox">Lead with the highest scoring shot</label>' +
        (state.music?.beats?.length
          ? '<label class="switch"><input id="beatMatch" type="checkbox">Trim cuts to nearby beats</label>'
          : "<small>Analyze a soundtrack in Audio to enable beat matching.</small>") +
        action("audition", "Preview cut") +
        '<canvas id="reviewFrame" hidden></canvas><div id="suggestions">' +
        shots
          .map(
            (c, i) =>
              '<div class="highlight"><input aria-label="Include shot" type="checkbox" checked data-pick="' +
              i +
              '"><img alt="" src="' +
              (thumbs.get(c.order) || src(c).thumb) +
              '"><span>' +
              esc(src(c).name) +
              "<br>" +
              c.start.toFixed(2) +
              " – " +
              c.end.toFixed(2) +
              " s</span></div>",
          )
          .join("") +
        "</div><small>Replaces the visual track. Titles and audio retain their current timing. Undo restores the sequence.</small>" +
        action(
          "apply",
          "Apply " + total(shots).toFixed(1) + " s cut",
          "primary",
        ),
    );
    const picks = [...box.querySelectorAll("[data-pick]")];
    const trimmed = shots.slice();
    let sequence = shots.map((_, i) => i);
    const chosen = () => {
      const cut = arrange(
        rhythm(
          sequenceBy(
            sequence.filter((i) => picks[i].checked).map((i) => trimmed[i]),
            result.stats,
            $("flowOrder").value,
            $("hook").checked,
          ),
          $("rhythm").value,
        ),
        $("beatMatch")?.checked && !$("fitCut").value ? state.music : null,
        $("autoTransition").value === "Adaptive"
          ? (a, b) =>
              joinStyle(result.stats.get(a.order), result.stats.get(b.order))
          : $("autoTransition").value,
        false,
      );
      if ($("fitCut").value || $("fitCut").validity.badInput) {
        try {
          cut.list = fitTime(cut.list, $("fitCut").valueAsNumber);
        } catch (err) {
          cut.error = err.message;
        }
      }
      cut.list = cut.list.map((c, i) =>
        directShot(c, $("autoMoves").value, result.focus.get(c.order), i),
      );
      return cut;
    };
    const frame = $("reviewFrame"),
      button = $("audition");
    let saved, previewRaf;
    function restoreOriginal() {
      if (!saved) return;
      cancelAnimationFrame(previewRaf);
      stop();
      state = saved.project;
      t = saved.time;
      saved = null;
      frame.hidden = true;
      button.textContent = "Preview cut";
      paint(true);
    }
    function mirror() {
      if (!box.open || !running || !frame.isConnected) return restoreOriginal();
      frame.getContext("2d").drawImage(canvas, 0, 0, frame.width, frame.height);
      previewRaf = requestAnimationFrame(mirror);
    }
    button.onclick = () => {
      if (saved) return restoreOriginal();
      const clips = chosen().list;
      if (!clips.length) return;
      saved = { project: state, time: t };
      state = { ...state, clips };
      t = 0;
      frame.width = canvas.width / 2;
      frame.height = canvas.height / 2;
      frame.hidden = false;
      button.textContent = "Stop preview";
      try {
        play();
        mirror();
        button.scrollIntoView({ block: "start" });
      } catch (e) {
        restoreOriginal();
        $("status").textContent = e.message;
      }
    };
    on("close", () => {
      restoreOriginal();
      box.close();
    });
    box.oncancel = restoreOriginal;
    function update() {
      restoreOriginal();
      const { list, snapped, error } = chosen();
      if ($("beatMatch")) $("beatMatch").disabled = !!$("fitCut").value;
      $("fitNote").textContent =
        error ||
        ($("fitCut").value
          ? "Fitting includes overlaps. Clear duration to use beat matching."
          : "Speed changes affect source audio. Fit uses 0.25x to 4x playback.");
      $("fitNote").style.color = error ? "#ffa38c" : "";
      button.disabled = !!error || !list.length;
      $("apply").disabled = !!error || !list.length;
      $("apply").textContent = "Apply " + total(list).toFixed(1) + " s cut";
      $("status").textContent =
        list.length +
        " shots" +
        ($("beatMatch")?.checked && !$("fitCut").value
          ? " · " + snapped + " beat matches"
          : "");
      for (const pick of picks) {
        const orig = trimmed[+pick.dataset.pick],
          n = list.findIndex((c) => c.order === orig.order);
        const label = pick.closest(".highlight");
        if (!label.querySelector("button")) {
          for (const step of [-1, 1]) {
            const move = document.createElement("button");
            move.type = "button";
            move.textContent = step === 1 ? "↓" : "↑";
            move.setAttribute(
              "aria-label",
              step === 1 ? "Move shot later" : "Move shot earlier",
            );
            move.onclick = (e) => {
              e.preventDefault();
              const selected = chosen().list.map((c) =>
                shots.findIndex((item) => item.order === c.order),
              );
              const from = selected.indexOf(+pick.dataset.pick),
                to = from + step;
              if (from < 0 || to < 0 || to >= selected.length) return;
              [selected[from], selected[to]] = [selected[to], selected[from]];
              sequence = [
                ...selected,
                ...sequence.filter((i) => !picks[i].checked),
              ];
              $("hook").checked = false;
              $("flowOrder").value = "Current order";
              update();
            };
            label.append(move);
          }
        }
        if (!label.querySelector("details")) {
          const k = +pick.dataset.pick,
            base = shots[k],
            width = (base.end - base.start) / base.speed;
          const detail = document.createElement("details");
          detail.innerHTML =
            '<summary>Trim shot</summary><div class="grid">' +
            ["Start", "End"]
              .map(
                (side) =>
                  "<label>Remove from " +
                  side.toLowerCase() +
                  ' (s)<input type="number" min="0" step="0.01" value="0" max="' +
                  Math.max(0, width - 0.1) +
                  '"></label>',
              )
              .join("") +
            "</div><small></small>";
          const fields = [...detail.querySelectorAll("input")];
          let prior = [0, 0];
          for (const field of fields)
            field.onchange = () => {
              const values = fields.map((f) => f.valueAsNumber);
              try {
                trimmed[k] = trimHighlight(base, ...values);
                prior = values;
                detail.querySelector("small").textContent = "";
                update();
              } catch (e) {
                fields.forEach((f, i) => (f.value = prior[i]));
                detail.querySelector("small").textContent = e.message;
              }
            };
          label.append(detail);
        }
        const [up, down] = label.querySelectorAll("button");
        up.disabled = n < 1;
        down.disabled = n < 0 || n === list.length - 1;
        label.style.order = n < 0 ? list.length : n;
        label.querySelector("span").textContent =
          (n >= 0 ? n + 1 + ". " : "") +
          src(orig).name +
          " · " +
          orig.start.toFixed(2) +
          " – " +
          (list[n] || orig).end.toFixed(2) +
          " s" +
          (n >= 0 ? " · " + list[n].speed.toFixed(2) + "x" : "") +
          (duplicates.has(orig.order) ? " · Similar" : "") +
          (n > 0 && list[n].transition !== "None"
            ? " · " + list[n].transition
            : "");
      }
    }
    $("fitCut").oninput = update;
    if ($("skipRepeats")) {
      let previous = [];
      $("skipRepeats").onchange = () => {
        const skip = $("skipRepeats").checked;
        if (skip) previous = picks.map((p) => p.checked);
        picks.forEach((p, i) => {
          if (duplicates.has(shots[i].order))
            p.checked = skip ? false : previous[i];
        });
        update();
      };
    }
    for (const el of [
      $("rhythm"),
      $("flowOrder"),
      ...picks,
      $("hook"),
      $("beatMatch"),
      $("autoTransition"),
      $("autoMoves"),
    ])
      if (el) el.onchange = update;
    update();
    on("apply", () => {
      restoreOriginal();
      box.close();
      change(() => {
        state.clips = chosen().list;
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
  const req = indexedDB.open("spliceleaf", 3);
  req.onupgradeneeded = () => {
    for (const name of ["drafts", "profiles", "private", "names", "cloud"])
      if (!req.result.objectStoreNames.contains(name))
        req.result.createObjectStore(name);
  };
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
async function store(method, ...args) {
  if (!cloudUser) return vault(request, method, ...args);
  const current = (await auth.getSession()).data.session?.user.id;
  if (current !== cloudUser) throw Error("Sign in again to access drafts.");
  if (method === "getAllKeys")
    return (
      await request(
        "cloud",
        method,
        IDBKeyRange.bound([current], [current, []]),
      )
    ).map((k) => k[1]);
  if (method === "get") return request("cloud", method, [current, args[0]]);
  return request("cloud", "put", args[0], [current, args[1]]);
}
async function request(table, method, ...args) {
  const database = await db;
  return new Promise((resolve, reject) => {
    const tx = database.transaction(
        table,
        ["put", "add"].includes(method) ? "readwrite" : "readonly",
      ),
      request = tx.objectStore(table)[method](...args);
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}
function projectData() {
  const ids = new Set(
    [...state.clips, ...layers(), state.music].filter(Boolean).map((c) => c.id),
  );
  const files = [...ids]
    .filter((id) => id !== "demo")
    .map((id) => [id, sources.get(id).file]);
  return { state: structuredClone(state), files };
}
on("save", async () => {
  stop();
  try {
    await store("put", projectData(), state.name);
    dirty = false;
    toast("Saved on this device · " + state.name);
  } catch (e) {
    toast("Draft save failed · " + e.message);
  }
});
on("load", async () => {
  modal(
    "Projects",
    action("archive", "Export editable project") +
      '<label>Open a .leaf project<input id="restoreProject" type="file"></label><small>Project files include original media and are unencrypted. Open only trusted files.</small><h3>Local drafts</h3>' +
      '<div id="draftList" aria-live="polite">Loading drafts…</div>',
  );
  const list = $("draftList");
  const open = () => box.open && list.isConnected;
  try {
    on("archive", async () => {
      try {
        const archive = pack(projectData());
        await deliver(
          archive,
          (state.name.replace(/[^a-z0-9_-]/gi, "_") || "project") + ".leaf",
        );
      } catch (e) {
        if (open()) $("status").textContent = e.message;
      }
    });
    $("restoreProject").onchange = async (e) => {
      const picker = e.target,
        file = picker.files[0];
      if (!file) return;
      const added = [];
      picker.disabled = true;
      list.inert = true;
      const buttons = [...box.querySelectorAll("button:not(#close)")];
      buttons.forEach((button) => (button.disabled = true));
      const status = $("status");
      status.textContent = "Checking project…";
      const active = () => picker.isConnected && box.open;
      try {
        const draft = await unpack(file);
        for (const [id, f] of draft.files) {
          if (!active()) throw Error("Cancelled");
          status.textContent = "Opening " + f.name;
          await source(f, id);
          added.push(id);
        }
        if (!active()) throw Error("Cancelled");
        const previous = state;
        try {
          change(() => {
            state = draft.state;
            index = textIndex = layerIndex = t = 0;
            tab = "Media";
          });
        } catch (error) {
          state = previous;
          refresh();
          throw error;
        }
        box.close();
        toast("Project opened · Save to keep a local copy");
      } catch (err) {
        for (const id of added) {
          URL.revokeObjectURL(sources.get(id).url);
          sources.delete(id);
        }
        status.textContent = err.message;
        picker.disabled = false;
        list.inert = false;
        buttons.forEach((button) => (button.disabled = false));
        picker.value = "";
      }
    };
    const keys = await store("getAllKeys");
    if (!open()) return;
    list.innerHTML = keys.length
      ? keys.map((k, i) => action("draft" + i, esc(k))).join("")
      : "<p>Save a project to open it here.</p>";
    keys.forEach((k, i) =>
      on("draft" + i, async () => {
        try {
          list.inert = true;
          $("restoreProject").disabled = true;
          const draft = await store("get", k);
          if (!open()) return;
          for (let [id, file] of draft.files)
            if (!sources.has(id)) await source(file, id);
          if (!open()) return;
          box.close();
          change(() => {
            state = draft.state;
            index = t = 0;
            tab = "Media";
          });
          dirty = false;
        } catch (e) {
          if (!open()) return;
          list.inert = false;
          $("restoreProject").disabled = false;
          $("status").textContent = e.message;
        }
      }),
    );
  } catch (e) {
    if (open()) list.textContent = "Local drafts unavailable · " + e.message;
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
on("still", () => {
  stop();
  draw();
  canvas.toBlob(
    (blob) =>
      blob
        ? deliver(blob, "frame-" + Math.round(t * 1000) + ".png").catch((e) =>
            toast(e.message),
          )
        : toast("Unable to save frame"),
    "image/png",
  );
});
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
    '<label>Resolution<select id="size"><option value="720">720p</option><option value="1080">1080p</option><option value="480">480p</option><option value="2160">2160p</option></select></label><label>Format<select id="format">' +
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
      "</select></label><label>Target frame rate<select id=fps><option>30</option><option>24</option><option>25</option><option>50</option><option>60</option></select></label><p>Duration · " +
      clock(end()) +
      " · No watermark<br>Keep this screen active until recording finishes.</p>" +
      action("render", "Start export", "primary"),
  );
  async function encode({ fps, size, format }, retry = false) {
    let cancelled = false,
      stream;
    try {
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
      if (ctx) {
        // Wait for the actual audio render clock before starting capture.
        const origin = ctx.currentTime,
          deadline = performance.now() + 7000;
        while (
          !cancelled &&
          ctx.currentTime - origin < 0.09 &&
          performance.now() < deadline
        )
          await new Promise((resolve) => setTimeout(resolve, 20));
        if (cancelled) return;
        if (ctx.currentTime === origin)
          throw Error(
            "Audio engine did not start. Check audio output and retry.",
          );
      }
      resize(size);
      seek(0);
      const v = src(state.clips[0]).element;
      if (v?.seeking)
        await Promise.race([
          new Promise((r) => v.addEventListener("seeked", r, { once: true })),
          new Promise((r) => setTimeout(r, 2500)),
        ]);
      if (cancelled) return;
      stream = canvas.captureStream(fps);
      const hasAudio =
        retry ||
        state.music ||
        layers().some((l) => !l.hidden && src(l).type !== "image") ||
        state.clips.some((c) => src(c).type === "video");
      if (hasAudio && !bus)
        throw Error("Audio export requires Web Audio support");
      if (hasAudio) stream.addTrack(bus.stream.getAudioTracks()[0].clone());
      const chunks = [];
      recorder = new MediaRecorder(stream, {
        mimeType: hasAudio
          ? formats.find(
              (f) =>
                f.startsWith(format) &&
                (!(size > 720 || fps > 30) || !f.includes("avc1.42001f")),
            ) || format
          : format === "video/mp4"
            ? [
                "video/mp4;codecs=avc1.42001f",
                "video/mp4;codecs=vp9",
                "video/mp4",
              ].find(
                (f) =>
                  MediaRecorder.isTypeSupported(f) &&
                  (!(size > 720 || fps > 30) || !f.includes("42001f")),
              )
            : format,
        videoBitsPerSecond:
          (size >= 2160 ? 36000000 : size >= 1080 ? 11000000 : 5500000) *
          (fps > 30 ? 1.5 : 1),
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
          if (!retry) return encode({ fps, size, format }, true);
          return toast(
            "Encoder returned no video. Try a lower resolution or a different format.",
          );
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
  }
  on("render", () =>
    encode({
      fps: +$("fps").value,
      size: +$("size").value,
      format: $("format").value,
    }),
  );
});
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const auth =
  url && key
    ? (await import("@supabase/supabase-js")).createClient(url, key, {
        auth: {
          flowType: "pkce",
          detectSessionInUrl: !native,
          persistSession: true,
          autoRefreshToken: true,
        },
      }).auth
    : null;
function graphPanel() {
  const nodes = (state.nodes ??= []);
  const opts = (items, v) =>
    items
      .map(
        (k) => "<option " + (k === v ? "selected" : "") + ">" + k + "</option>",
      )
      .join("");
  const inputs = ["Source"];
  const types = [
    "Blur",
    "Mono",
    "Invert",
    "Contrast",
    "Hue",
    "Mirror",
    "Zoom",
    "Merge",
  ];
  let view =
    '<small>Source combines the base and overlays. Titles render after the selected output.</small><div class="node">Source</div>';
  nodes.forEach((n, i) => {
    view +=
      '<div class="node"><b>' +
      n.id +
      " · " +
      n.type +
      '</b><label>Input A<select data-route="a" data-n="' +
      i +
      '">' +
      opts(inputs, n.a) +
      "</select></label>" +
      (n.type === "Merge"
        ? '<label>Input B<select data-route="b" data-n="' +
          i +
          '">' +
          opts(inputs, n.b) +
          '</select></label><label>Blend<select data-route="blend" data-n="' +
          i +
          '">' +
          opts(
            [
              "source-over",
              "screen",
              "multiply",
              "overlay",
              "difference",
              "lighten",
            ],
            n.blend,
          ) +
          "</select></label>"
        : "") +
      (n.type === "Mirror"
        ? ""
        : '<label>Amount<input data-amount="' +
          i +
          '" type="range" value="' +
          n.value +
          '"></label>') +
      '<div class="grid"><button data-toggle="' +
      i +
      '">' +
      (n.disabled ? "Enable" : "Bypass") +
      '</button><button data-delete="' +
      i +
      '">Remove</button></div></div>';
    inputs.push(n.id);
  });
  html(
    "panel",
    view +
      '<label>Output<select id="output">' +
      opts(inputs, state.output) +
      '</select></label><div class="grid"><select id="kind">' +
      opts(types) +
      "</select>" +
      action("plusNode", "Add node", "primary") +
      "</div>",
  );
  on("plusNode", () =>
    change(() => {
      const type = $("kind").value,
        id = "N" + (1 + Math.max(0, ...nodes.map((n) => +n.id.slice(1))));
      const prev = state.output || "Source";
      nodes.push({
        id,
        type,
        a: type === "Merge" ? "Source" : prev,
        b: prev,
        blend: "source-over",
        value: 50,
      });
      state.output = id;
    }),
  );
  $("output").onchange = (e) => change(() => (state.output = e.target.value));
  for (const el of document.querySelectorAll("[data-route]"))
    el.onchange = () =>
      change(() => (nodes[el.dataset.n][el.dataset.route] = el.value));
  for (const el of document.querySelectorAll("[data-amount]")) {
    let started = false;
    el.oninput = () => {
      if (!started) {
        stop();
        remember();
        started = true;
      }
      nodes[el.dataset.amount].value = +el.value;
      draw();
    };
    el.onchange = () => {
      started = false;
      timeline();
    };
  }
  for (const el of document.querySelectorAll("[data-toggle]"))
    el.onclick = () =>
      change(() => {
        const n = nodes[el.dataset.toggle];
        n.disabled = !n.disabled;
      });
  for (const el of document.querySelectorAll("[data-delete]"))
    el.onclick = () =>
      change(() => {
        const [old] = nodes.splice(+el.dataset.delete, 1);
        for (const n of nodes)
          for (const k of ["a", "b"]) if (n[k] === old.id) n[k] = old.a;
        if (state.output === old.id) state.output = old.a;
      });
}
async function autoCaption() {
  const useMusic = $("speechSource").value === "Audio";
  const items = useMusic
    ? state.music
      ? [
          {
            file: src(state.music).file,
            start: state.music.delay,
            offset: state.music.offset,
            length: Math.min(
              src(state.music).length - state.music.offset,
              end() - state.music.delay,
            ),
            speed: 1,
          },
        ]
      : []
    : state.clips.flatMap((c, i) =>
        src(c).type === "video"
          ? [
              {
                file: src(c).file,
                start: at(i),
                offset: c.start,
                length: c.end - c.start,
                speed: c.speed,
              },
            ]
          : [],
      );
  if (!items.length)
    return toast("Import a video or select a background audio track.");
  modal(
    "Auto captions",
    "<progress></progress>" + action("cancel", "Cancel"),
    false,
  );
  let worker,
    cancelled = false;
  const finish = () => {
    cancelled = true;
    worker?.terminate();
    box.close();
  };
  on("cancel", finish);
  try {
    const jobs = [];
    for (const [i, c] of items.entries()) {
      $("status").textContent =
        "Decoding audio " + (i + 1) + " / " + items.length;
      const decoder = new OfflineAudioContext(1, 1, 16000);
      const audio = await decoder.decodeAudioData(await c.file.arrayBuffer());
      if (cancelled) return;
      const start = Math.round(c.offset * 16000),
        len = Math.round(c.length * 16000);
      const samples = new Float32Array(len);
      for (let k = 0; k < audio.numberOfChannels; k++) {
        const part = audio.getChannelData(k).subarray(start, start + len);
        for (let j = 0; j < part.length; j++)
          samples[j] += part[j] / audio.numberOfChannels;
      }
      if (samples.some((x) => Math.abs(x) > 0.004))
        jobs.push({ ...c, file: undefined, samples });
    }
    if (!jobs.length) throw Error("No audible sound detected");
    $("status").textContent = "Loading English speech recognition…";
    worker = new Worker(new URL("./transcribe.js", import.meta.url), {
      type: "module",
    });
    const cues = [];
    worker.onerror = (e) => {
      finish();
      toast(e.message || "Could not start speech recognition");
    };
    worker.onmessage = ({ data }) => {
      if (cancelled) return;
      if (data.error) {
        finish();
        toast(data.error);
        return;
      }
      if (data.progress)
        $("status").textContent =
          "Transcribing " + data.progress + " / " + jobs.length;
      if (data.chunks)
        cues.push(
          ...cueList(data.chunks, jobs[data.i]).map((c) => ({
            ...c,
            fromMusic: useMusic,
          })),
        );
      if (data.done) {
        finish();
        if (!cues.length) return toast("No speech recognized");
        change(() => {
          state.texts = state.texts.filter((l) => !l.auto);
          textIndex = state.texts.length;
          state.texts.push(...cues);
          t = cues[0].start;
        });
        toast(cues.length + " English captions generated");
      }
    };
    worker.postMessage(
      jobs,
      jobs.map((j) => j.samples.buffer),
    );
  } catch (e) {
    if (!cancelled) {
      finish();
      toast(e.message);
    }
  }
}
async function trackLayer(l) {
  const start = Math.max(t, l.start),
    pos = position(state.clips, start);
  if (!pos || src(pos.c).type !== "video" || l.start + l.length - start < 0.1)
    return toast("Place the playhead where this layer overlaps a video.");
  const limit = Math.min(l.length + l.start, at(pos.i + 1), start + 30);
  modal(
    "Track motion",
    '<p>Tap a detailed point to attach the layer center. This replaces position keys in the tracked range, up to 30 seconds or the next cut.</p><canvas id="target"></canvas><p id="report"></p>' +
      action("stopTrack", "Cancel"),
    false,
  );
  let cancelled = false;
  const done = () => {
    cancelled = true;
    box.close();
    paint(true);
  };
  on("stopTrack", done);
  const thumb = $("target"),
    w = (thumb.width = 240),
    h = (thumb.height = Math.round((w * canvas.height) / canvas.width)),
    a = thumb.getContext("2d", { willReadFrequently: true });
  const video = src(pos.c).element;
  const sample = async (time) => {
    const seconds = pos.c.start + (time - at(pos.i)) * pos.c.speed;
    if (video.seeking || Math.abs(video.currentTime - seconds) > 0.001)
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          video.onseeked = null;
          reject(Error("Video seek timed out"));
        }, 6000);
        video.onseeked = () => {
          clearTimeout(timer);
          video.onseeked = null;
          resolve();
        };
        video.currentTime = seconds;
      });
    if (cancelled) throw Error("Cancelled");
    const before = t;
    try {
      t = time;
      draw(true);
      a.drawImage(canvas, 0, 0, w, h);
    } finally {
      t = before;
    }
    return a.getImageData(0, 0, w, h).data;
  };
  try {
    let prev = await sample(start);
    thumb.onclick = async (e) => {
      thumb.onclick = null;
      let x = clamp(Math.round((e.offsetX * w) / thumb.clientWidth), 7, w - 8),
        y = clamp(Math.round((e.offsetY * h) / thumb.clientHeight), 7, h - 8);
      const points = [];
      try {
        for (let i = 0; start + i / 10 < limit; i++) {
          const time = start + i / 10;
          if (i) {
            const next = await sample(time),
              p = match(prev, next, w, h, x, y);
            if (!p || p.error > 46) break;
            x = p.x;
            y = p.y;
            prev = next;
          }
          points.push({
            time: time - l.start,
            x: (100 * x) / w,
            y: (100 * y) / h,
          });
          a.strokeStyle = "#bafd65";
          a.strokeRect(x - 7, y - 7, 14, 14);
          $("report").textContent = points.length + " samples";
        }
        if (points.length < 2)
          throw Error("Tracking lost. Select a more distinctive point.");
        const keys = l.keys.filter(
          (k) => k.time < points[0].time || k.time > points.at(-1).time,
        );
        for (const p of points) {
          const v = pose(l, p.time);
          keys.push({
            ...Object.fromEntries(properties.map((k) => [k, v[k]])),
            ...p,
          });
        }
        done();
        change(() => {
          l.keys = keys.sort((a, b) => a.time - b.time);
          t = start;
        });
        toast(points.length + " motion keys added");
      } catch (e) {
        if (!cancelled) {
          done();
          toast(e.message);
        }
      }
    };
  } catch (e) {
    if (!cancelled) {
      done();
      toast(e.message);
    }
  }
}
function localAccount() {
  if (signedIn()) {
    modal(
      "Device profile",
      "<p>" +
        esc(signedIn()) +
        "</p><p>Save any changes before signing out. Unsaved edits will be cleared.</p>" +
        action("logout", "Sign out"),
    );
    on("logout", () => {
      dirty = false;
      localStorage.removeItem("guest");
      location.reload();
    });
    return;
  }
  modal(
    "Welcome to Spliceleaf",
    '<p>Device-only account. Email is your username. Passwords cannot be recovered. Save guest work before switching profiles.</p><form id="access"><label>Email<input type="email" id="identity" autocomplete="username" required></label><label>Password<input type="password" id="password" minlength="12" placeholder="12 characters minimum" required></label>' +
      action("signIn", "Sign in", "primary") +
      action("signUp", "Create account") +
      "</form>" +
      action("guest", "Continue as guest"),
  );
  on("guest", () => {
    localStorage.setItem("guest", "1");
    box.close();
  });
  $("access").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    if (form.dataset.busy) return;
    form.dataset.busy = "1";
    try {
      await login(
        $("identity").value,
        $("password").value,
        e.submitter?.id === "signUp",
        request,
      );
      localStorage.removeItem("guest");
      for (const [id, s] of sources)
        if (id !== "demo") {
          URL.revokeObjectURL(s.url);
          sources.delete(id);
        }
      state = {
        name: "Golden hour",
        ratio: "16:9",
        clips: [clip("demo", 12)],
        texts: [],
        music: null,
      };
      history = [];
      future = [];
      dirty = false;
      index = textIndex = layerIndex = t = 0;
      tab = "Media";
      active = null;
      box.close();
      html("box", "");
      refresh();
      toast("Signed in on this device");
    } catch (e) {
      $("status").textContent = e.message;
      delete form.dataset.busy;
    }
  };
}

const appleLogin =
  Capacitor.getPlatform() === "ios" &&
  Capacitor.isPluginAvailable("StudioAppleLogin")
    ? registerPlugin("StudioAppleLogin")
    : null;
const googleLogin =
  Capacitor.getPlatform() === "ios" &&
  Capacitor.isPluginAvailable("StudioGoogleLogin")
    ? registerPlugin("StudioGoogleLogin")
    : null;
const cloud = auth
  ? cloudLogin(auth, native, Browser, appleLogin, googleLogin)
  : null;
const enabledProviders = auth
  ? providerList(import.meta.env.VITE_AUTH_PROVIDERS)
  : [];
let cloudUser = null;
function completeLogin() {
  localStorage.removeItem("guest");
  dirty = false;
  location.reload();
}
async function account() {
  if (!auth) return localAccount();
  const user = (await auth.getSession()).data.session?.user;
  if (user) {
    modal(
      "Signed in",
      "<p>" +
        esc(user.email || user.phone || "Connected account") +
        "</p><p>Drafts stay on this device. Save your work before signing out.</p>" +
        action("logout", "Sign out"),
    );
    on("logout", async () => {
      const { error } = await auth.signOut({ scope: "local" });
      if (error) $("status").textContent = error.message;
      else completeLogin();
    });
    return;
  }
  modal(
    "Sign in or sign up",
    logo +
      "<p>New here? Your first successful sign-in creates your account. Save any guest edits first.</p>" +
      (enabledProviders.includes("google")
        ? action("google", "Continue with Google")
        : "") +
      (enabledProviders.includes("apple")
        ? action("apple", "Sign in with Apple")
        : "") +
      (enabledProviders.includes("phone")
        ? '<label>Phone with country code or email<input id="identity" type="text" autocomplete="username" placeholder="+91… or your@email.com"></label>'
        : '<label>Email<input id="identity" type="email" autocomplete="email" placeholder="your@email.com"></label>') +
      action("send", "Send login code", "primary") +
      action("guest", "Continue as guest"),
  );
  on("guest", () => {
    localStorage.setItem("guest", "1");
    box.close();
  });
  const run = (id, fn) =>
    on(id, async () => {
      const el = $(id),
        status = $("status");
      if (dirty) {
        status.textContent = "Save your draft first to avoid losing edits.";
        return;
      }
      el.disabled = true;
      status.textContent = "Connecting…";
      try {
        await fn();
        status.textContent = "";
      } catch (e) {
        status.textContent = e.message;
      } finally {
        el.disabled = false;
      }
    });
  for (const provider of enabledProviders.filter((name) => name !== "phone"))
    run(provider, async () => {
      if (await cloud.start(provider)) completeLogin();
    });
  run("send", async () => {
    const data = identity($("identity").value);
    if (data.phone && !enabledProviders.includes("phone"))
      throw Error("Enter an email address.");
    await cloud.send(data);
    modal(
      "Enter your code",
      "<p>Sent to " +
        esc(data.phone || data.email) +
        '</p><label>Verification code<input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10"></label>' +
        action("verify", "Verify and continue", "primary") +
        action("resend", "Resend code") +
        action("another", "Change phone or email"),
    );
    on("another", account);
    const cooldown = () => {
      const el = $("resend");
      el.disabled = true;
      let seconds = 60;
      const tick = setInterval(() => {
        if (!el.isConnected || !--seconds) {
          clearInterval(tick);
          el.disabled = false;
          el.textContent = "Resend code";
        } else el.textContent = "Resend in " + seconds + "s";
      }, 1000);
    };
    cooldown();
    on("resend", async () => {
      try {
        cooldown();
        await cloud.send(data);
        $("status").textContent = "Code sent.";
      } catch (e) {
        $("status").textContent = e.message;
      }
    });
    run("verify", async () => {
      await cloud.verify(data, $("code").value);
      completeLogin();
    });
  });
}
if (native && cloud) {
  const handle = async ({ url }) => {
    try {
      if (await cloud.resume(url)) completeLogin();
    } catch (e) {
      toast(e.message);
    }
  };
  await App.addListener("appUrlOpen", handle);
  const launch = await App.getLaunchUrl();
  if (launch && !(await auth.getSession()).data.session) await handle(launch);
  await App.addListener("appStateChange", ({ isActive }) =>
    isActive ? auth.startAutoRefresh() : auth.stopAutoRefresh(),
  );
}
cloudUser = (await auth?.getSession())?.data.session?.user?.id;
if (auth)
  auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT" && cloudUser && !dirty) completeLogin();
    if (session && cloudUser && session.user.id !== cloudUser)
      location.reload();
  });

on("login", account);
refresh();
if (!localStorage.getItem("guest") && !(await auth?.getSession())?.data.session)
  account();
let gesture = null,
  skipTrackClick = false;
function beginDrag(e, render, track = false) {
  if (!e.isPrimary || e.button !== 0 || gesture) return;
  const node = track ? e.target.closest("[data-layer]") : e.currentTarget;
  node.setPointerCapture(e.pointerId);
  gesture = {
    node,
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    render,
    track,
    changed: false,
  };
}
function moveDrag(e) {
  if (!gesture || e.pointerId !== gesture.id) return;
  const dx = e.clientX - gesture.x,
    dy = e.clientY - gesture.y;
  if (!gesture.changed) {
    if (Math.hypot(dx, dy) < 4) return;
    stop();
    remember();
    gesture.changed = true;
  }
  gesture.render(dx, dy);
}
function finishDrag(e) {
  if (!gesture || e.pointerId !== gesture.id) return;
  const { changed, track } = gesture;
  gesture = null;
  if (!changed) return;
  if (track) {
    skipTrackClick = true;
    setTimeout(() => (skipTrackClick = false), 250);
  }
  timeline();
  panel();
  paint(true);
}
for (const node of [canvas, $("tracks")]) {
  node.onpointermove = moveDrag;
  node.onpointerup =
    node.onpointercancel =
    node.onlostpointercapture =
      finishDrag;
}
canvas.onpointerdown = (e) => {
  if (tab === "Keyframes" && current()) {
    const c = current(),
      off = keyOffset(),
      p = camera(c, off),
      r = canvas.getBoundingClientRect();
    const coord = (n) =>
      clamp(Math.abs(n) < 1 ? 0 : Math.round(n * 10) / 10, -100, 100);
    beginDrag(e, (dx, dy) => {
      t = at(index) + off;
      setCamera(c, off, {
        x: coord(p.x + (dx * 100) / r.width),
        y: coord(p.y + (dy * 100) / r.height),
      });
      updateCameraPanel();
      draw();
    });
    return;
  }
  const layer = tab === "Layers" ? layers()[layerIndex] : null;
  const item = layer || (tab === "Text" ? state.texts[textIndex] : null);
  if (
    !item ||
    item.hidden ||
    t < item.start ||
    t > (layer ? layer.start + layer.length : item.end) ||
    (layer && src(layer).type === "audio")
  )
    return;
  const rect = canvas.getBoundingClientRect(),
    time = t - item.start,
    { x, y } = layer ? pose(layer, time) : item;
  beginDrag(e, (dx, dy) => {
    const coord = (v) =>
      clamp(Math.abs(v - 50) < 1 ? 50 : Math.round(v), 0, 100);
    const patch = {
      x: coord(x + (dx * 100) / rect.width),
      y: coord(y + (dy * 100) / rect.height),
    };
    if (layer?.keys.length) keyAt(layer, time, patch);
    else Object.assign(item, patch);
    draw();
  });
};
$("tracks").onpointerdown = (e) => {
  skipTrackClick = false;
  const el = e.target.closest("[data-layer]");
  if (!el) return;
  const i = Number(el.dataset.layer),
    l = i === -1 ? state.music : i < -1 ? layers()[-2 - i] : state.texts[i];
  const k = i === -1 ? "delay" : "start",
    from = l[k],
    span = i >= 0 ? l.end - l.start : 0;
  const width = $("strip").clientWidth,
    d = end();
  const cuts = [0, t];
  let sum = 0;
  for (let i = 0; i < state.clips.length; i++) {
    sum += advance(state.clips, i);
    cuts.push(sum);
  }
  if (state.music?.beats)
    for (const b of state.music.beats)
      if (b >= state.music.offset)
        cuts.push(b + state.music.delay - state.music.offset);
  beginDrag(
    e,
    (dx) => {
      let start = from + (dx * d) / width;
      const nearest = cuts.reduce((a, b) =>
        Math.abs(b - start) < Math.abs(a - start) ? b : a,
      );
      if ((Math.abs(nearest - start) * width) / d < 6) start = nearest;
      start = clamp(start, 0, Math.max(0, d - Math.max(span, 0.05)));
      l[k] = start;
      if (i >= 0) l.end = start + span;
      t = start;
      el.style.left = (start * 100) / d + "%";
      paint(true);
    },
    true,
  );
};
