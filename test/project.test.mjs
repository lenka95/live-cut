import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { scanProject, videoRefs, videoKind } from "../lib/project.mjs";

test("videoRefs resolves what a page plays against the page's own folder", () => {
  const refs = videoRefs(`<video src="assets/a.mp4"></video><video src='../b%20c.mov'></video><a href="https://x.com/z.mp4">`, "scenes/index.html");
  assert.deepEqual([...refs].sort(), ["b c.mov", "scenes/assets/a.mp4"]);
});

test("videoKind: renders folder wins, then footage the video plays, then the rest", () => {
  const used = new Set(["video.mp4", "renders/x.mp4"]);
  assert.equal(videoKind("renders/x.mp4", used), "render");
  assert.equal(videoKind("sub/renders/y.mp4", used), "render");
  assert.equal(videoKind("video.mp4", used), "source");
  assert.equal(videoKind("assets/spare.mp4", used), "other");
});

test("scanProject sorts videos into kinds and leaves backup folders out", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "lc-scan-"));
  try {
    for (const d of ["renders", "assets", "demo-backup/renders", "old"]) await mkdir(path.join(root, d), { recursive: true });
    await writeFile(path.join(root, "index.html"), `<div data-composition-id="main"><video src="video.mp4"></video><video src="./assets/clip.mp4"></video></div>`);
    await writeFile(path.join(root, "demo-backup", "index.html"), `<div data-composition-id="old"></div>`);
    for (const f of ["video.mp4", "assets/clip.mp4", "assets/spare.mp4", "renders/out.mp4", "demo-backup/renders/out.mp4", "old/x.mp4"]) await writeFile(path.join(root, f), "x");
    const { entries, videos } = await scanProject(root);
    assert.deepEqual(entries, ["index.html"]);
    const kinds = Object.fromEntries(videos.map((v) => [v.path, v.kind]));
    assert.deepEqual(kinds, { "video.mp4": "source", "assets/clip.mp4": "source", "assets/spare.mp4": "other", "renders/out.mp4": "render" });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
