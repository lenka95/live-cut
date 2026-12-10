import test from "node:test";
import assert from "node:assert/strict";
import { renderChoice, renderFlags, renderLine } from "../lib/render.mjs";
import { buildMessage } from "../lib/notes.mjs";
import { exportOrder } from "../lib/export.mjs";

test("render settings become the exact flags", () => {
  assert.equal(renderFlags(renderChoice({})), "");
  const r = renderChoice({ quality: "delivery", size: "4k", format: "mov", fps: 30, start: 12.004, end: 31, entry: "compositions/a b.html" }, { entries: ["index.html", "compositions/a b.html"] });
  assert.equal(renderFlags(r), '-c "compositions/a b.html" --quality delivery --resolution 4k --start 12 --end 31 --format mov --prores-profile hq --fps 30');
  assert.equal(renderFlags(renderChoice({ quality: "draft", format: "gif" })), "--quality draft --format gif");
});

test("anything odd from the window is dropped", () => {
  const r = renderChoice({ quality: "; rm -rf /", format: "exe", fps: 17, start: 9, end: 3, entry: "../x.html", size: "8k" }, { entries: ["index.html"] });
  assert.deepEqual(r, { quality: "normal", size: "project", format: "mp4", fps: null });
  assert.equal(renderChoice(null), null);
  assert.equal(renderChoice({ entry: "index.html" }, { entries: ["index.html"] }).entry, undefined);
});

test("the AI gets the settings, and a render isn't a fix in the export", () => {
  const n = { id: "n1", text: "תרנדר", time: null, status: "done", render: renderChoice({ quality: "draft" }) };
  assert.match(buildMessage([n]), /npx hyperframes render --quality draft\./);
  assert.match(renderLine(renderChoice({})), /all defaults/);
  assert.doesNotMatch(buildMessage([n]), /Make the change and stop/);
  assert.equal(exportOrder([n, { id: "n2", text: "fix", status: "done" }]).length, 1);
});

test("quick fix, the frame command, the handoff and the memory reach the AI", async () => {
  const { lastContext, claudeArgs } = await import("../lib/agents/claude.mjs");
  const msg = buildMessage([{ id: "a", text: "bigger", time: null }, { id: "b", text: "x", time: null, handoff: true }], { frameCmd: '"node" "frame.mjs"', memory: "2026-12-10" });
  assert.match(msg, /Make the change and stop\. Don't take pictures/);
  assert.match(msg, /"node" "frame.mjs" --at <seconds>/);
  assert.match(msg, /Write a handoff to \.live-cut\/memory\.md/);
  assert.match(msg, /read \.live-cut\/memory\.md: it's the handoff the previous conversation wrote on 2026-12-10/);
  assert.doesNotMatch(buildMessage([{ id: "a", text: "x", time: null }]), /memory\.md|frame\.mjs/);
  assert.equal(exportOrder([{ id: "b", text: "x", status: "done", handoff: true }]).length, 0);
  const rows = [
    { type: "assistant", message: { usage: { input_tokens: 5, cache_read_input_tokens: 100, cache_creation_input_tokens: 20 } } },
    { type: "assistant", isSidechain: true, message: { usage: { input_tokens: 9 } } },
    { type: "user" },
  ];
  assert.equal(lastContext(rows.map((r) => JSON.stringify(r)).join("\n")), 125);
  assert.equal(lastContext("nothing"), null);
  assert.deepEqual(claudeArgs("id1", false, "sonnet").slice(-4), ["--model", "sonnet", "--resume", "id1"]);
  assert.ok(!claudeArgs(null, false, "gpt; rm").includes("--model"));
});

test("sound only: a fast render, then the sound is taken out", () => {
  const r = renderChoice({ quality: "delivery", size: "4k", format: "mp3", fps: 60, start: 2, end: 9.5 });
  assert.equal(renderFlags(r), "--quality draft --start 2 --end 9.5 -o renders/.live-cut-sound.mp4");
  assert.match(renderLine(r), /sound only, as a MP3 file \(just the part from 2s to 9.5s\)/);
  assert.match(renderLine(r), /libmp3lame -b:a 320k/);
  assert.match(renderLine(renderChoice({ format: "wav" })), /pcm_s16le -ar 48000/);
  // Its own temporary video, and only that one is deleted: never a real render.
  assert.match(renderFlags(r), /-o renders\/\.live-cut-sound\.mp4$/);
  assert.match(renderLine(r), /delete renders\/\.live-cut-sound\.mp4 and nothing else/);
  assert.doesNotMatch(renderLine(r), /delete the video you just rendered/);
});
