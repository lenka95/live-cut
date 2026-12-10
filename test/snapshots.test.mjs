import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, rm, readdir, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { takeSnapshot, restoreSnapshot, diffSnapshot, pruneSnapshots, tracked } from "../lib/snapshots.mjs";

const NOTES = ".live-cut";

async function project() {
  const root = await mkdtemp(path.join(tmpdir(), "live-cut-"));
  await writeFile(path.join(root, "index.html"), '<div data-composition-id="main"><h1 id="t">Hello</h1></div>');
  await mkdir(path.join(root, "assets"));
  await writeFile(path.join(root, "assets", "style.css"), "h1 { color: white; }");
  await mkdir(path.join(root, "renders"));
  await writeFile(path.join(root, "renders", "out.mp4"), "video");
  await mkdir(path.join(root, "node_modules", "x"), { recursive: true });
  await writeFile(path.join(root, "node_modules", "x", "i.js"), "1");
  return root;
}

test("what goes in a snapshot", () => {
  assert.equal(tracked("index.html", 10), true);
  assert.equal(tracked("renders/out.mp4", 10), false);
  assert.equal(tracked("node_modules/x/i.js", 10), false);
  assert.equal(tracked(".live-cut/notes.json", 10), false);
  assert.equal(tracked("assets/huge.wav", 400 * 1024 * 1024), false);
});

test("undo puts changed, added and deleted files back, and leaves renders alone", async () => {
  const root = await project();
  try {
    const snap = await takeSnapshot(root, NOTES, { label: "make it red" });
    assert.ok(snap.files["index.html"] && snap.files["assets/style.css"]);
    assert.equal(snap.files["renders/out.mp4"], undefined);

    // What the AI does: change a file, add one, delete one, render.
    await writeFile(path.join(root, "index.html"), '<div data-composition-id="main"><h1 id="t" style="color:red">Hello</h1></div>');
    await writeFile(path.join(root, "assets", "new.css"), "p {}");
    await rm(path.join(root, "assets", "style.css"));
    await writeFile(path.join(root, "renders", "out.mp4"), "new video");

    const d = await diffSnapshot(root, NOTES, snap.id);
    assert.deepEqual(d, { added: ["assets/new.css"], changed: ["index.html"], removed: ["assets/style.css"] });

    const touched = await restoreSnapshot(root, NOTES, snap.id);
    assert.equal(touched.length, 3);
    assert.match(await readFile(path.join(root, "index.html"), "utf8"), /<h1 id="t">Hello/);
    assert.equal(await readFile(path.join(root, "assets", "style.css"), "utf8"), "h1 { color: white; }");
    await assert.rejects(stat(path.join(root, "assets", "new.css")));
    assert.equal(await readFile(path.join(root, "renders", "out.mp4"), "utf8"), "new video"); // untouched
    assert.deepEqual(await diffSnapshot(root, NOTES, snap.id), { added: [], changed: [], removed: [] });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("a later snapshot shares unchanged files, and restoring never changes a snapshot", async () => {
  const root = await project();
  try {
    const a = await takeSnapshot(root, NOTES);
    await writeFile(path.join(root, "index.html"), "v2");
    const b = await takeSnapshot(root, NOTES);
    assert.equal(b.copied, 2); // only index.html (2 bytes) was copied; style.css was shared with snapshot a
    await restoreSnapshot(root, NOTES, a.id);
    await writeFile(path.join(root, "assets", "style.css"), "edited after restore");
    const copyInA = await readFile(path.join(root, NOTES, "snapshots", "store", a.files["assets/style.css"].key), "utf8");
    assert.equal(copyInA, "h1 { color: white; }");
    await restoreSnapshot(root, NOTES, b.id);
    assert.equal(await readFile(path.join(root, "index.html"), "utf8"), "v2");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("old snapshots are cleaned up", async () => {
  const root = await project();
  try {
    for (let i = 0; i < 5; i++) {
      await writeFile(path.join(root, "index.html"), `v${i}`);
      await takeSnapshot(root, NOTES);
      await new Promise((r) => setTimeout(r, 3));
    }
    const gone = await pruneSnapshots(root, NOTES, 2);
    assert.equal(gone.length, 3);
    const left = (await readdir(path.join(root, NOTES, "snapshots"))).filter((n) => n !== "store");
    assert.equal(left.length, 2);
    // Stored copies only the 2 kept snapshots use: style.css once, plus index.html v3 and v4.
    assert.equal((await readdir(path.join(root, NOTES, "snapshots", "store"))).length, 3);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("macOS ._ sidecar files are left out", async () => {
  const root = await project();
  try {
    await writeFile(path.join(root, "._index.html"), "junk");
    const m = await takeSnapshot(root, NOTES);
    assert.ok(!("._index.html" in m.files));
    assert.ok("index.html" in m.files);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
