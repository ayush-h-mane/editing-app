import { setCamera } from "./camera.js";
import test from "node:test";
import assert from "node:assert/strict";
import { pack, unpack } from "./archive.js";
function sample() {
  const file = new File([new Uint8Array([0, 255, 12])], "café.mp4", {
    type: "video/mp4",
  });
  const part = { id: "sample", start: 1, end: 2, speed: 1 };
  return {
    state: {
      name: "Project 🎬",
      ratio: "9:16",
      clips: [part, { ...part }],
      texts: [{ start: 0, end: 1, body: "<title>" }],
      nodes: [{ id: "N1", type: "Blur", a: "Source", b: "Source", value: 12 }],
      output: "N1",
    },
    files: [["sample", file]],
  };
}
test("archive keeps media bytes, text and routing with fresh shared source IDs", async () => {
  const project = sample(),
    restored = await unpack(pack(project));
  assert.equal(restored.state.name, project.state.name);
  assert.deepEqual(restored.state.nodes, project.state.nodes);
  assert.deepEqual(restored.state.texts, project.state.texts);
  const [[id, file]] = restored.files;
  assert.notEqual(id, "sample");
  assert.ok(restored.state.clips.every((c) => c.id === id));
  assert.equal(file.name, "café.mp4");
  assert.deepEqual(
    await file.arrayBuffer(),
    await project.files[0][1].arrayBuffer(),
  );
});
test("reject malformed, oversized and truncated project files", async () => {
  const blob = pack(sample());
  for (const bad of [
    blob.slice(0, -1),
    new Blob([blob, "extra"]),
    new Blob(["LEAF000199999999"]),
    new Blob(["bad"]),
  ])
    await assert.rejects(unpack(bad));
});
test("reject unknown sources, invalid speeds and unsafe node fields", () => {
  for (const mutate of [
    (p) => (p.files = []),
    (p) => (p.state.clips[0].speed = 0),
    (p) => (p.state.nodes[0].type = "<img>"),
    (p) => (p.state.nodes[0].a = "N1"),
  ]) {
    const p = sample();
    mutate(p);
    assert.throws(() => pack(p));
  }
});

test("portable projects retain primary video keys and reject invalid gains", async () => {
  const project = sample(),
    c = project.state.clips[0];
  setCamera(c, 0.5, { gain: 70, zoom: 180 });
  const restored = await unpack(pack(project));
  assert.deepEqual(restored.state.clips[0].cameraKeys, c.cameraKeys);
  c.cameraKeys[0].gain = 1000;
  await assert.rejects(async () => unpack(pack(project)));
});
