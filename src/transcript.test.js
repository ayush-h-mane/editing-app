import test from "node:test";
import assert from "node:assert/strict";
import {
  ordered,
  splitLine,
  combine,
  shiftLines,
  spokenEdit,
  activeWord,
  suggestLines,
} from "./transcript.js";
import { total } from "./core.js";
import { parseCaptions, subtitles } from "./composite.js";
const clips = [
  { start: 5, end: 13, speed: 2 },
  {
    start: 2,
    end: 7,
    speed: 1,
    transition: "Dissolve",
    transitionSeconds: 0.5,
  },
];
const line = (start, end, body = "First second") => ({
  start,
  end,
  body,
  caption: true,
});
test("transcript honors clip speed and incoming overlap", () => {
  const { list, texts } = spokenEdit(clips, [line(3, 4)]);
  assert.deepEqual(
    list.map((c) => [c.start, c.end, c.transition]),
    [
      [11, 12, "None"],
      [2, 2.5, "None"],
    ],
  );
  assert.equal(total(list), 1);
  assert.deepEqual(texts, [line(0, 1)]);
});
test("merged handles and disjoint ranges preserve caption offsets", () => {
  const edit = spokenEdit(clips, [line(8, 9), line(0, 1), line(1.25, 2)], 0.25);
  assert.equal(edit.groups, 2);
  assert.equal(total(edit.list), 3);
  assert.deepEqual(edit.texts, [line(0, 1), line(1.25, 2), line(2.5, 3)]);
  assert.throws(() => spokenEdit(clips, []));
  assert.throws(() => spokenEdit(clips, [line(9, 10)]));
  assert.throws(() => spokenEdit(clips, [{ ...line(1, 2), fromMusic: true }]));
});
test("split, merge and offset validate edits", () => {
  const c = line(1, 3);
  const [a, b] = splitLine(c, 5, 1.4);
  assert.equal(a.end, 1.4);
  assert.deepEqual(shiftLines([combine(a, b)], -1), [
    { ...line(0, 2), fromMusic: false },
  ]);
  assert.throws(() => shiftLines([c], -2));
  assert.throws(() => splitLine(c, 0, 0));
  assert.equal(activeWord(c.body, 0.2), 0);
  assert.equal(activeWord(c.body, 0.8), 1);
});
test("subtitle exports exclude titles and preserve literal VTT text", () => {
  const c = line(1, 2, "<Hello> & world");
  const vtt = subtitles(ordered([{ body: "Title" }, c]), true);
  assert.ok(vtt.startsWith("WEBVTT"));
  assert.ok(!vtt.includes("Title"));
  assert.equal(parseCaptions(vtt)[0].body, c.body);
});
test("suggestions ignore repeated phrases, music and filler within budget", () => {
  const a = line(0, 2, "Hello world"),
    b = line(3, 4, "Color theory");
  assert.deepEqual(
    suggestLines(
      [
        a,
        b,
        line(4, 5, "um"),
        line(5, 6, "Hello world!"),
        { ...line(6, 7), fromMusic: true },
      ],
      3,
    ),
    [a, b],
  );
  assert.deepEqual(suggestLines([a, b], 1), [b]);
});
