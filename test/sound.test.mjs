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

test("a conversation Live Cut continued as a copy leads back to the one it was copied from", async () => {
  const { mkdtemp, mkdir, writeFile } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const { parentOf } = await import("../lib/agents/claude.mjs");
  const home = await mkdtemp(path.join(tmpdir(), "lc-home-"));
  await mkdir(path.join(home, "projects", "-x"), { recursive: true });
  const line = { type: "derived-from", sessions: [{ type: "claude_code_session", id: "aaaaaaaa-1", via: "fork" }, { type: "claude_code_session", id: "bbbbbbbb-2", via: "subprocess" }] };
  await writeFile(path.join(home, "projects", "-x", "cccccccc-3.jsonl"), `{"type":"custom-title"}\n${JSON.stringify(line)}\n`);
  assert.equal(await parentOf("cccccccc-3", home), "aaaaaaaa-1");
  assert.equal(await parentOf("dddddddd-4", home), null);
});
