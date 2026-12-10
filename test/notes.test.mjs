import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { canCompare, cleanFrame, isPicture } from "../lib/notes.mjs";

const done = { status: "done", time: 2.5, source: "live", entry: "index.html", picture: ".live-cut/frames/n1.png", changed: { count: 1 } };

test("before / after is offered for a finished change to a live preview that has a picture", () => {
  assert.equal(canCompare(done), true);
  assert.equal(canCompare({ ...done, picture: undefined, before: ".live-cut/frames/fabc.png" }), true);
  // Notes from before the files were counted have no "changed" at all.
  assert.equal(canCompare({ ...done, changed: undefined }), true);
  assert.equal(canCompare({ ...done, status: "unknown" }), true);
});

test("no before / after when there is nothing to compare", () => {
  assert.equal(canCompare(null), false);
  assert.equal(canCompare({ ...done, status: "sent" }), false);
  assert.equal(canCompare({ ...done, status: "failed" }), false);
  assert.equal(canCompare({ ...done, undone: 123 }), false);
  assert.equal(canCompare({ ...done, time: null }), false);
  assert.equal(canCompare({ ...done, source: "renders/out.mp4" }), false);
  assert.equal(canCompare({ ...done, picture: undefined }), false);
  assert.equal(canCompare({ ...done, changed: { count: 0 } }), false);
});

test("only a frame the tool itself took is kept as the clean 'before'", () => {
  assert.equal(cleanFrame(".live-cut/frames/fmxg0fcncc8dc.png"), ".live-cut/frames/fmxg0fcncc8dc.png");
  assert.equal(cleanFrame(".live-cut/frames/../../secret.png"), null);
  assert.equal(cleanFrame("index.html"), null);
  assert.equal(cleanFrame(".live-cut/frames/n123.png"), null);
  assert.equal(cleanFrame(undefined), null);
});

test("a macOS helper file saved in place of a frame is not a picture", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "live-cut-"));
  try {
    await writeFile(path.join(dir, "a.png"), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]));
    await writeFile(path.join(dir, "b.jpg"), Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]));
    await writeFile(path.join(dir, "c.png"), Buffer.from([0x00, 0x05, 0x16, 0x07, 0x00, 0x02]));
    assert.equal(await isPicture(path.join(dir, "a.png")), true);
    assert.equal(await isPicture(path.join(dir, "b.jpg")), true);
    assert.equal(await isPicture(path.join(dir, "c.png")), false);
    assert.equal(await isPicture(path.join(dir, "missing.png")), false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("where the Claude app keeps its chat records, per system", async () => {
  const { appSessionsDirs } = await import("../lib/agents/claude.mjs");
  assert.deepEqual(appSessionsDirs("darwin", {}, "/Users/me"), ["/Users/me/Library/Application Support/Claude/claude-code-sessions"]);
  assert.deepEqual(appSessionsDirs("linux", {}, "/home/me"), ["/home/me/.config/Claude/claude-code-sessions"]);
  const win = appSessionsDirs("win32", { APPDATA: "C:\\Users\\me\\AppData\\Roaming", LOCALAPPDATA: "C:\\Users\\me\\AppData\\Local" }, "C:\\Users\\me");
  assert.equal(win[0], "C:\\Users\\me\\AppData\\Roaming\\Claude\\claude-code-sessions");
  assert.equal(win[1], "C:\\Users\\me\\AppData\\Local\\Claude\\claude-code-sessions");
  assert.equal(win[2], "C:\\Users\\me\\AppData\\Local\\Packages");
});

test("renderEntry: a render belongs to the composition next to its renders folder", async () => {
  const { renderEntry, compareEntry, canCompare } = await import("../lib/notes.mjs");
  assert.equal(renderEntry("renders/a.mp4", ["index.html", "intro/index.html"]), "index.html");
  assert.equal(renderEntry("intro/renders/a.mp4", ["index.html", "intro/index.html"]), "intro/index.html");
  assert.equal(renderEntry("other/renders/a.mp4", ["index.html"]), null);
  assert.equal(renderEntry("video.mp4", ["index.html"]), null);
  assert.equal(renderEntry("renders/a.mp4", []), null);
  const onRender = { status: "done", time: 2, source: "renders/a.mp4", entry: null, picture: "p.jpg", cmpEntry: "index.html" };
  assert.equal(compareEntry(onRender), "index.html");
  assert.equal(canCompare(onRender), true);
  assert.equal(canCompare({ ...onRender, cmpEntry: undefined }), false);
});
