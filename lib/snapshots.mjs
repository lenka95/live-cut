// Snapshots of the video folder, so a change the AI made can be undone with one click.
//
// Before each note goes to the AI, the folder's files are copied into <project>/.live-cut/snapshots/<id>/. "Undo this
// change" puts the folder back the way that snapshot saw it. What's left out: dependencies, git, caches, our own
// folder, rendered videos and very large files (they're never touched by an edit, and copying them each time would be
// slow). Old snapshots are deleted so the folder doesn't grow forever.
//
// Copies go into one shared store (snapshots/store/), so a file that didn't change since the last snapshot is
// stored once and most snapshots cost almost nothing, on any disk. Stored copies are never written to; restoring
// always copies out of the store, so the AI writing a file can't change a snapshot.
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, readdir, rename, rm, stat, unlink, writeFile, constants } from "node:fs/promises";
import path from "node:path";
import { VIDEO_EXT } from "./project.mjs";

export const SNAP_DIR = "snapshots";
/** How many snapshots are kept (newest first). Older ones are deleted. */
export const KEEP = 30;
/** Files bigger than this aren't snapshotted (and so are left alone by an undo). */
export const MAX_FILE = 150 * 1024 * 1024;

const SKIP_DIRS = new Set([
  "node_modules", ".git", ".live-cut", ".final-phase-lite", ".hyperframes", ".thumbnails", ".transcode-cache",
  ".waveform-cache", "__pycache__", ".venv", "venv", ".next", ".cache",
]);
const SKIP_FILES = new Set([".DS_Store", "Thumbs.db"]);

/** Should this file be in a snapshot? (rel uses "/") */
export function tracked(rel, size) {
  const parts = rel.split("/");
  if (parts.slice(0, -1).some((p) => SKIP_DIRS.has(p))) return false;
  const name = parts[parts.length - 1];
  if (SKIP_FILES.has(name) || name.startsWith("._") || VIDEO_EXT.test(name)) return false; // ._x: macOS sidecar files on ExFAT/FAT disks
  return size == null || size <= MAX_FILE;
}

/** Every tracked file in the folder: Map(rel -> { size, mtime }). */
export async function listFiles(root) {
  const out = new Map();
  async function walk(dir, relDir) {
    let list;
    try {
      list = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of list) {
      const rel = relDir ? `${relDir}/${e.name}` : e.name;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) await walk(p, rel);
      } else if (e.isFile()) {
        const s = await stat(p).catch(() => null);
        if (s && tracked(rel, s.size)) out.set(rel, { size: s.size, mtime: Math.round(s.mtimeMs) });
      }
    }
  }
  await walk(root, "");
  return out;
}

const snapsRoot = (root, notesDir) => path.join(root, notesDir, SNAP_DIR);
const abs = (base, rel) => path.join(base, ...rel.split("/"));
// File copies live in one shared store, named by path + size + mtime, so a file that didn't change is stored once
// no matter how many snapshots include it. Works on every disk (no hard links needed, e.g. ExFAT).
const STORE = "store";
const storeDir = (root, notesDir) => path.join(snapsRoot(root, notesDir), STORE);
const keyOf = (rel, info) => createHash("sha1").update(`${rel}\0${info.size}\0${info.mtime}`).digest("hex");
/** Where a snapshot keeps its copy of `rel` (older snapshots kept their own files/ folder). */
function copyPath(root, notesDir, m, rel) {
  const f = m.files[rel];
  return f?.key ? path.join(storeDir(root, notesDir), f.key) : abs(path.join(snapsRoot(root, notesDir), m.id, "files"), rel);
}

export async function readManifest(root, notesDir, id) {
  if (!/^[a-z0-9-]+$/i.test(String(id))) return null;
  try {
    return JSON.parse(await readFile(path.join(snapsRoot(root, notesDir), id, "manifest.json"), "utf8"));
  } catch {
    return null;
  }
}

async function allManifests(root, notesDir) {
  const dir = snapsRoot(root, notesDir);
  const ids = await readdir(dir).catch(() => []);
  const list = [];
  for (const id of ids) {
    if (id === STORE) continue;
    const m = await readManifest(root, notesDir, id);
    if (m) list.push(m);
    else await rm(path.join(dir, id), { recursive: true, force: true }).catch(() => {}); // half-written: drop it
  }
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Copies the folder into a new snapshot. Returns its manifest: { id, createdAt, kind, files: { rel: { size, mtime } } }.
 * kind is "note" (before a note) or "redo" (taken just before an undo, so the undo itself can be undone).
 */
export async function takeSnapshot(root, notesDir, { kind = "note", label = "" } = {}) {
  const id = `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const dir = path.join(snapsRoot(root, notesDir), id);
  const store = storeDir(root, notesDir);
  await mkdir(dir, { recursive: true });
  await mkdir(store, { recursive: true });
  const files = await listFiles(root);
  const out = {};
  let copied = 0;
  for (const [rel, info] of files) {
    const key = keyOf(rel, info);
    const dest = path.join(store, key);
    const have = await stat(dest).then((s) => s.size === info.size, () => false);
    if (!have) {
      // COPYFILE_FICLONE: a free copy-on-write clone where the disk supports it (APFS), a plain copy otherwise.
      const tmp = `${dest}.tmp`;
      const ok = await copyFile(abs(root, rel), tmp, constants.COPYFILE_FICLONE).then(() => rename(tmp, dest)).then(() => true, () => false);
      if (!ok) {
        await unlink(tmp).catch(() => {});
        continue; // it went away while we were copying
      }
      copied += info.size;
    }
    out[rel] = { ...info, key };
  }
  const manifest = { id, kind, label: String(label).slice(0, 120), createdAt: Date.now(), copied, files: out };
  // The manifest is written last: a snapshot without one is unfinished and gets cleaned up.
  await writeFile(path.join(dir, "manifest.json"), JSON.stringify(manifest));
  return manifest;
}

async function sameContent(a, b, size) {
  if (size > 32 * 1024 * 1024) return false; // too big to compare cheaply: treat as changed
  const [x, y] = await Promise.all([readFile(a).catch(() => null), readFile(b).catch(() => null)]);
  return !!x && !!y && x.equals(y);
}

/**
 * What differs between a snapshot and the folder now: { added, changed, removed } (lists of paths).
 * "added" are files that weren't there when the snapshot was taken.
 */
export async function diffSnapshot(root, notesDir, id) {
  const m = await readManifest(root, notesDir, id);
  if (!m) return null;
  const now = await listFiles(root);
  const added = [];
  const changed = [];
  const removed = [];
  for (const [rel, info] of now) {
    const old = m.files[rel];
    if (!old) added.push(rel);
    else if (old.size !== info.size) changed.push(rel);
    else if (old.mtime !== info.mtime && !(await sameContent(abs(root, rel), copyPath(root, notesDir, m, rel), info.size))) changed.push(rel);
  }
  for (const rel of Object.keys(m.files)) if (!now.has(rel)) removed.push(rel);
  return { added, changed, removed };
}

/**
 * Puts the folder back the way the snapshot saw it: changed files get their old content, files made since are
 * deleted, deleted files come back. Rendered videos, big files and ignored folders are left alone.
 * Returns the paths it touched.
 */
export async function restoreSnapshot(root, notesDir, id) {
  const d = await diffSnapshot(root, notesDir, id);
  if (!d) throw new Error("That snapshot is gone (old ones are cleaned up).");
  const m = await readManifest(root, notesDir, id);
  for (const rel of d.added) await unlink(abs(root, rel)).catch(() => {});
  for (const rel of [...d.changed, ...d.removed]) {
    const dest = abs(root, rel);
    await mkdir(path.dirname(dest), { recursive: true });
    // Never link a project file to a snapshot copy: unlink first, then copy, so the snapshot stays as it was.
    await unlink(dest).catch(() => {});
    await copyFile(copyPath(root, notesDir, m, rel), dest);
  }
  return [...d.changed, ...d.removed, ...d.added];
}

/** Deletes all but the newest `keep` snapshots. Returns the ids it deleted. */
export async function pruneSnapshots(root, notesDir, keep = KEEP) {
  const list = await allManifests(root, notesDir);
  const gone = [];
  for (const m of list.slice(keep)) {
    await rm(path.join(snapsRoot(root, notesDir), m.id), { recursive: true, force: true }).catch(() => {});
    gone.push(m.id);
  }
  // Drop stored copies no kept snapshot uses any more.
  const used = new Set();
  for (const m of list.slice(0, keep)) for (const f of Object.values(m.files)) if (f.key) used.add(f.key);
  for (const name of await readdir(storeDir(root, notesDir)).catch(() => [])) {
    if (!used.has(name.replace(/\.tmp$/, "")) || name.endsWith(".tmp")) await unlink(path.join(storeDir(root, notesDir), name)).catch(() => {});
  }
  return gone;
}
