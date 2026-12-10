import test from "node:test";
import assert from "node:assert/strict";
import { editChoice, editLine, voiceFilters } from "../lib/sound.mjs";
import { buildMessage } from "../lib/notes.mjs";

test("fix sound: only known choices, and an exact instruction for the AI", () => {
  assert.equal(editChoice({ kind: "cut", a: 2 }), null);
  assert.equal(editChoice({ kind: "sound", opts: [] }), null);
  const s = editChoice({ kind: "sound", opts: ["clean", "duck", "bogus"], src: "video.mp4" });
  assert.deepEqual(s.opts, ["clean", "duck"]);
  assert.match(editLine(s), /afftdn.*-fixed.*never overwrite the original.*Lower the music under speech/s);
  assert.equal(editChoice({ kind: "sound", opts: ["clean"], src: "../x.mp4" }).src, null);
  assert.equal(voiceFilters(["level"]).includes("loudnorm=I=-14"), true);
});

test("a dragged-in file and a reference are told to the AI", () => {
  const m = buildMessage([{ text: "מוזיקה לרקע", time: null, attach: [{ path: "assets/song.mp3", at: 12, kind: "asset" }, { path: ".live-cut/refs/look.png", at: null, kind: "ref" }] }]);
  assert.match(m, /dragged the file assets\/song.mp3 into the video at 12s/);
  assert.match(m, /attached \.live-cut\/refs\/look.png as a reference/);
});

