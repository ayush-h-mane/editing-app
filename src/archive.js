import { validKeys } from "./camera.js";
import { compileLut } from "./lut.js";
// A fixed-size prefix, bounded JSON manifest, then unmodified media bytes.
const magic = "LEAF0001";
const maxHeader = 8 * 1024 * 1024;
function valid(ok) {
  if (!ok) throw Error("Invalid or unsupported Spliceleaf project.");
}
function list(items, limit) {
  valid(Array.isArray(items) && items.length <= limit);
  return items;
}
function record(item) {
  valid(item && typeof item === "object" && !Array.isArray(item));
  for (const [k, v] of Object.entries(item)) {
    valid(/^[a-zA-Z][a-zA-Z0-9]*$/.test(k) && !(k in Object.prototype));
    if (k === "cameraKeys") valid(validKeys(v));
    else if (k === "keys") list(v, 50000).forEach(record);
    else if (k === "peaks" || k === "beats")
      valid(list(v, 50000).every(Number.isFinite));
    else if (k === "body") valid(typeof v === "string");
    else if (typeof v === "string") valid(/^[a-zA-Z0-9 #_.-]{1,100}$/.test(v));
    else
      valid(
        typeof v === "boolean" || (Number.isFinite(v) && Math.abs(v) <= 1e7),
      );
  }
}
function validate(state, media) {
  valid(typeof state?.name === "string" && state.name.length <= 256);
  valid(["16:9", "9:16", "1:1", "4:5", "4:3", "21:9"].includes(state.ratio));
  valid(
    Object.keys(state).every((k) =>
      [
        "name",
        "ratio",
        "clips",
        "texts",
        "music",
        "layers",
        "nodes",
        "output",
        "mix",
        "luts",
      ].includes(k),
    ),
  );
  const ids = new Map([["demo", "video"]]);
  for (const [id, name, type, size] of list(media, 500)) {
    valid(
      typeof id === "string" && /^[a-z0-9-]{1,64}$/i.test(id) && !ids.has(id),
    );
    valid(
      typeof name === "string" && name.length <= 1024 && !/[\\/\0]/.test(name),
    );
    valid(
      typeof type === "string" &&
        /^(video|audio|image)\/[a-z0-9.+-]+$/i.test(type),
    );
    valid(Number.isSafeInteger(size) && size > 0);
    ids.set(id, type.split("/")[0]);
  }
  const span = (item) => {
    record(item);
    valid(
      Number.isFinite(item.start) &&
        item.start >= 0 &&
        Number.isFinite(item.end) &&
        item.end >= item.start,
    );
  };
  valid(list(state.clips, 10000).length > 0);
  if (state.luts !== undefined) {
    valid(
      state.luts &&
        typeof state.luts === "object" &&
        !Array.isArray(state.luts),
    );
    for (const [id, table] of Object.entries(state.luts)) {
      valid(
        /^[a-f0-9-]{36}$/.test(id) &&
          typeof table?.name === "string" &&
          table.name.length <= 1024,
      );
      compileLut(table);
    }
  }
  for (const c of state.clips) {
    span(c);
    if (c.lut !== undefined && c.lut !== "none")
      valid(
        Object.hasOwn(state.luts ?? {}, c.lut) &&
          Number.isFinite(c.lutMix) &&
          c.lutMix >= 0 &&
          c.lutMix <= 100,
      );
    valid(
      ["image", "video"].includes(ids.get(c.id)) &&
        c.end > c.start &&
        Number.isFinite(c.speed) &&
        c.speed >= 0.01 &&
        c.speed <= 100,
    );
  }
  for (const t of list(state.texts, 50000)) {
    span(t);
    valid(typeof t.body === "string");
  }
  for (const layer of list(
    state.layers === undefined ? [] : state.layers,
    1000,
  )) {
    record(layer);
    valid(
      Array.isArray(layer.keys) &&
        ids.has(layer.id) &&
        layer.id !== "demo" &&
        Number.isFinite(layer.length) &&
        Number.isFinite(layer.start),
    );
  }
  if (state.music != null) {
    record(state.music);
    valid(
      ids.get(state.music.id) === "audio" &&
        (!state.music.peaks || state.music.beats),
    );
  }
  if (state.mix !== undefined) record(state.mix);
  const routes = new Set(["Source"]);
  for (const n of list(state.nodes === undefined ? [] : state.nodes, 100)) {
    record(n);
    valid(
      /^N\d+$/.test(n.id) &&
        !routes.has(n.id) &&
        routes.has(n.a) &&
        routes.has(n.b),
    );
    routes.add(n.id);
  }
  valid(state.output === undefined || routes.has(state.output));
}
export function pack({ state, files }) {
  const media = files.map(([id, f]) => [id, f.name, f.type, f.size]);
  validate(state, media);
  const header = new TextEncoder().encode(JSON.stringify({ state, media }));
  valid(header.length <= maxHeader);
  return new Blob(
    [
      magic,
      String(header.length).padStart(8, "0"),
      header,
      ...files.map(([, f]) => f),
    ],
    { type: "application/octet-stream" },
  );
}
export async function unpack(blob) {
  const prefix = await blob.slice(0, 16).text();
  valid(prefix.startsWith(magic) && /^\d{8}$/.test(prefix.slice(8)));
  const count = Number(prefix.slice(8));
  valid(count > 0 && count <= maxHeader && count + 16 <= blob.size);
  let offset = 16 + count;
  const { state, media } = JSON.parse(await blob.slice(16, offset).text());
  validate(state, media);
  const remap = new Map([["demo", "demo"]]);
  const files = media.map(([id, name, type, size]) => {
    valid(offset + size <= blob.size);
    const file = new File([blob.slice(offset, offset + size)], name, { type });
    offset += size;
    remap.set(id, crypto.randomUUID());
    return [remap.get(id), file];
  });
  valid(offset === blob.size);
  for (const item of [...state.clips, ...(state.layers || []), state.music])
    if (item) item.id = remap.get(item.id);
  return { state, files };
}
