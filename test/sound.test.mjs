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

test("files attached to a note are told to the AI", () => {
  const m = buildMessage([{ text: "תכניס את השיר הזה לרקע", time: null, attach: [{ path: ".live-cut/refs/song.mp3" }, { path: ".live-cut/refs/look.png" }] }]);
  assert.match(m, /attached \.live-cut\/refs\/song.mp3: open it before changing anything\. If the note asks to put it in the video, copy it into the project/);
  assert.match(m, /attached \.live-cut\/refs\/look.png/);
});

