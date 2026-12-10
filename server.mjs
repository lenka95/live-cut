#!/usr/bin/env node
// Live Cut: a small window for the videos Claude Code edits. See what Claude is doing, watch the video without
// rendering it, pause anywhere and tell Claude what to change there, and undo any change it made.
//
//   node server.mjs [project folder] [--port 4848] [--no-open]
//
// It only listens on this computer (127.0.0.1) and only serves files from the project folder.
import http from "node:http";
import { createReadStream, createWriteStream, readdirSync, realpathSync, statSync, watch } from "node:fs";
import { chmod, copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { execFile, spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { summarize } from "./lib/transcript.mjs";
import {
  scanProject, compositionInfo, pinnedHyperframes, safeJoin, HIDDEN_WORK, VIDEO_EXT,
} from "./lib/project.mjs";
import * as claude from "./lib/agents/claude.mjs";
import * as oc from "./lib/agents/opencode.mjs";
import * as ollama from "./lib/agents/ollama.mjs";
import { buildMessage, loadNotes, saveNotes, savePicture, snapshotFrame, canCompare, compareEntry, renderEntry, cleanFrame, isPicture, NOTES_DIR, MEMORY_FILE } from "./lib/notes.mjs";
import { locate } from "./lib/locate.mjs";
import { createFastShot } from "./lib/fastshot.mjs";
import { exportHtml } from "./lib/export.mjs";
import { renderChoice } from "./lib/render.mjs";
import { editChoice, voiceFilters } from "./lib/sound.mjs";
import { frameCommand } from "./lib/win.mjs";
import { pickFolder, reveal, outputExt } from "./lib/folders.mjs";
import { takeSnapshot, restoreSnapshot, diffSnapshot, pruneSnapshots, readManifest } from "./lib/snapshots.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NAME = "Live Cut";
const VERSION = "1.0.0";
// Which copy of the code this process runs: it changes whenever the tool's own files do, so a window left open across
// an update can be told apart from the code on disk.
const BUILD = (() => {
  let newest = 0;
  for (const dir of [HERE, path.join(HERE, "lib"), path.join(HERE, "lib", "agents")])
    try {
      for (const f of readdirSync(dir)) if (f.endsWith(".mjs")) newest = Math.max(newest, statSync(path.join(dir, f)).mtimeMs);
    } catch {}
  return `${VERSION}-${Math.round(newest)}`;
})();

// ---- arguments ----
const argv = process.argv.slice(2);
const optIndex = argv.indexOf("--port");
const positional = argv.filter((a, i) => !a.startsWith("--") && (optIndex < 0 || i !== optIndex + 1));
// The folder's real path (no symlinks), as Claude Code and OpenCode record it.
const ROOT = (() => {
  const p = path.resolve(positional[0] ?? process.cwd());
  try {
    return realpathSync(p);
  } catch {
    return p;
  }
})();
const START_PORT = Number(optIndex >= 0 ? argv[optIndex + 1] : process.env.LITE_PORT ?? 4848) || 4848;
const OPEN_BROWSER = !argv.includes("--no-open");
const TOKEN = randomBytes(18).toString("hex");
// A second key, only for /api/shot: the AI asks for a picture of a frame with it (frame.mjs reads it from a file only
// this user can read). It opens nothing else.
const SHOT_KEY = randomBytes(18).toString("hex");

try {
  if (!(await stat(ROOT)).isDirectory()) throw new Error();
} catch {
  console.error(`התיקייה לא קיימת: ${ROOT}`);
  process.exit(1);
}

// ---- live updates to the window (server-sent events) ----
const clients = new Set();
function broadcast(type, data) {
  const msg = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) res.write(msg);
}
setInterval(() => {
  for (const res of clients) res.write(": still here\n\n");
}, 20000).unref();

// ---- the project: compositions and videos ----
let project = { entries: [], entryInfo: {}, videos: [], hfVersion: null };
let scanTimer = null;
async function rescan() {
  const { entries, videos } = await scanProject(ROOT);
  const entryInfo = {};
  for (const e of entries) entryInfo[e] = await compositionInfo(path.join(ROOT, ...e.split("/")));
  // A video still being written (a render in progress) shows up once it has stopped growing.
  const now = Date.now();
  const settled = videos.filter((v) => now - v.mtime > 2500);
  if (settled.length < videos.length) {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(() => void rescan().then(() => broadcast("project", projectPayload())), 3000);
  }
  const hfVersion = entries[0] ? await pinnedHyperframes(path.join(ROOT, ...path.dirname(entries[0]).split("/").filter((s) => s !== "."))) : null;
  project = { entries, entryInfo, videos: settled, hfVersion };
  return project;
}
const projectPayload = () => ({ entries: project.entries, entryInfo: project.entryInfo, videos: project.videos });

// Whatever Claude saves shows up at once: the window reloads the live preview, and new renders appear.
let changed = new Set();
let changeTimer = null;
try {
  watch(ROOT, { recursive: true }, (_ev, file) => {
    if (!file) return;
    const rel = String(file).split(path.sep).join("/");
    if (HIDDEN_WORK.test(rel) || /(^|\/)renders?\/.*\.(png|jpe?g)$/i.test(rel)) return;
    changed.add(rel);
    noteOutside(rel);
    clearTimeout(changeTimer);
    changeTimer = setTimeout(flushChanges, 600);
  });
} catch (e) {
  console.warn(`Couldn't watch the folder for changes (${e.message}). Use the reload button in the window.`);
}
let filesEpoch = 0; // goes up whenever the project's files may have changed

// Someone else editing this folder: files that change while this window's AI isn't running and nothing was just
// undone here. (Another Claude conversation, another program, or the person themself.) Notes wait until it stops,
// since two editors at once overwrite each other.
const OUTSIDE_QUIET = 20_000;
const outside = { at: 0, files: [], timer: null, told: false };
let ownUntil = 0; // changes up to this moment are this window's own (the end of a run, an undo)
const ownChange = () => !!run.active || busyFiles || Date.now() < ownUntil;
const outsideBusy = () => Date.now() - outside.at < OUTSIDE_QUIET;
const outsidePayload = () => ({ busy: outsideBusy(), files: outside.files.slice(-4), at: outside.at });
function noteOutside(rel) {
  // A render landing (often one this window asked for, finishing in the background) edits nothing.
  if (ownChange() || VIDEO_EXT.test(rel) || /(^|\/)renders?\//i.test(rel)) return;
  outside.at = Date.now();
  if (!outside.files.includes(rel)) outside.files.push(rel);
  if (!outside.told) {
    outside.told = true;
    broadcast("outside", outsidePayload());
  }
  clearTimeout(outside.timer);
  outside.timer = setTimeout(() => {
    outside.told = false;
    outside.files = [];
    broadcast("outside", outsidePayload());
    void maybeSend();
  }, OUTSIDE_QUIET + 200);
  outside.timer.unref?.();
}
async function flushChanges() {
  const files = [...changed];
  changed = new Set();
  if (files.some((f) => VIDEO_EXT.test(f) || f.endsWith("index.html"))) {
    await rescan();
    broadcast("project", projectPayload());
  }
  void deliverRenders().catch(() => {});
  const code = files.filter((f) => !VIDEO_EXT.test(f));
  if (code.length) filesEpoch++;
  if (code.length) broadcast("files", { changed: code.slice(0, 40), at: Date.now() });
}

// What a render note made: the files that appeared in the project's renders folder since it was sent (`n.made`), and,
// when a folder was picked for them, the copies put there (`n.savedTo`). Looked at whenever files change, since a
// render often finishes after the AI's turn has ended.
let delivering = false;
async function deliverRenders() {
  if (delivering) return;
  delivering = true;
  try {
    const open = notes.filter((n) => n.render && n.sentAt && !n.undone && Date.now() - n.sentAt < 3 * 3600_000 && (n.status === "sent" || n.status === "done" || n.status === "unknown"));
    let any = false;
    for (const n of open) {
      const dirs = new Set(["renders"]);
      if (n.render.entry?.includes("/")) dirs.add(`${path.posix.dirname(n.render.entry)}/renders`);
      const ext = outputExt(n.render.format);
      for (const d of dirs) {
        for (const name of await readdir(path.join(ROOT, ...d.split("/"))).catch(() => [])) {
          const rel = `${d}/${name}`;
          if (!ext.test(name) || n.made?.includes(rel)) continue;
          const file = path.join(ROOT, ...rel.split("/"));
          const st = await stat(file).catch(() => null);
          // Its own, finished (not written to for a few seconds), and not an empty file.
          if (!st?.isFile() || !st.size || st.mtimeMs < n.sentAt - 1000 || Date.now() - st.mtimeMs < 2500) continue;
          (n.made ??= []).push(rel);
          any = true;
          if (n.render.out) {
            const dest = path.join(n.render.out, name);
            const ok = await copyFile(file, dest).then(() => true, () => false);
            if (ok) (n.savedTo ??= []).push(dest);
            else n.saveError = "לא הצלחתי להעתיק את הרינדור לתיקייה שבחרתם. הוא נמצא בתיקיית renders של הפרויקט.";
          }
        }
      }
    }
    if (any) notesChanged();
  } finally {
    delivering = false;
  }
}
setInterval(() => void deliverRenders().catch(() => {}), 4000).unref?.();

// ---- the AI session being watched: Claude Code or OpenCode ----
const AGENTS = { claude, opencode: oc };
const BIN = { claude: claude.findClaude(), opencode: oc.findOpenCode() };
const MAX_EVENTS = 1500;
const follow = { agent: null, id: null, follower: null, events: [], lastTs: null, title: "", model: null, pinned: false, context: null };

function takeEvents(evs) {
  const kept = [];
  for (const e of evs) {
    if (e.ts && (!follow.lastTs || e.ts > follow.lastTs)) follow.lastTs = e.ts;
    if (e.kind === "title") follow.title = e.text;
    if (e.kind !== "tick") kept.push(e);
  }
  if (kept.length) {
    follow.events.push(...kept);
    if (follow.events.length > MAX_EVENTS) follow.events.splice(0, follow.events.length - MAX_EVENTS);
  }
  return kept;
}

async function followSession(s, pinned = false) {
  Object.assign(follow, { appChat: null, agent: s?.agent ?? null, id: s?.id ?? null, follower: null, events: [], lastTs: null, title: s?.title ?? "", model: s?.model ?? null, pinned, context: null });
  if (s?.id) {
    const id = s.id;
    follow.follower = s.agent === "opencode" ? new oc.Follower(id) : new claude.Follower(ROOT, id);
    follow.appChat = s.agent === "claude" ? await claude.appChatFor(id).catch(() => null) : null;
    if (s.agent === "claude") follow.context = await claude.contextSize(ROOT, id).catch(() => null);
    if (s.agent === "opencode" && !follow.model) follow.model = oc.sessionModel(id);
    const evs = await follow.follower.poll();
    if (follow.id === id) takeEvents(evs);
  }
  broadcast("session", sessionPayload());
}
const sessionPayload = () => ({
  appChat: follow.appChat?.title ?? (follow.appChat ? "" : null),
  agent: follow.agent, id: follow.id, title: follow.title, model: follow.model, context: follow.context, pinned: follow.pinned, events: follow.events.slice(-600), lastTs: follow.lastTs,
});

async function tick() {
  if (!follow.follower) return;
  const id = follow.id;
  const before = follow.lastTs;
  const evs = await follow.follower.poll();
  if (id !== follow.id) return;
  const fresh = takeEvents(evs);
  if (fresh.length || follow.lastTs !== before) broadcast("events", { id, events: fresh, lastTs: follow.lastTs, title: follow.title });
  if (fresh.some((e) => e.kind === "turn-end")) void maybeSend();
}

/** Both AIs' sessions in this folder, newest first. */
// Not on the list: ones taken off it, and a conversation Live Cut has a copy of (the copy stands for it, under the
// same name).
async function listAllSessions(limit = 12) {
  const all = [...(await claude.listSessions(ROOT, limit + 12)), ...oc.listSessions(ROOT, limit + 12)];
  const ids = new Set(all.map((x) => x.id));
  const off = new Set(settings.hidden);
  for (const [orig, copy] of Object.entries(settings.copies)) if (ids.has(copy)) off.add(orig);
  return all.filter((x) => !off.has(x.id)).sort((a, b) => b.mtime - a.mtime).slice(0, limit);
}
const keyOf = (s) => (s ? `${s.agent}:${s.id}` : null);
let lastNewest = null;
async function watchSessions() {
  // A new session in this folder (you started one in the terminal): watch it, unless you picked one yourself.
  const [newest] = await listAllSessions(1);
  if (newest && keyOf(newest) !== lastNewest) {
    const first = lastNewest === null;
    lastNewest = keyOf(newest);
    if (!follow.pinned && newest.id !== follow.id && (first || !run.active)) await followSession(newest);
    broadcast("sessions", await listAllSessions());
  }
}

// ---- which AI and model new messages use ----
const SETTINGS_FILE = path.join(ROOT, NOTES_DIR, "settings.json");
// `copies`: for a conversation Live Cut continued as a copy, which copy (so it never makes a second one).
// `hidden`: conversations taken off this window's list (they stay in the app and on disk).
const settings = { agent: BIN.claude ? "claude" : BIN.opencode ? "opencode" : "claude", model: null, claudeModel: null, renderDir: null, copies: {}, hidden: [] };
try {
  const saved = JSON.parse(await readFile(SETTINGS_FILE, "utf8"));
  if (BIN[saved.agent]) settings.agent = saved.agent;
  if (typeof saved.model === "string") settings.model = saved.model;
  if (claude.MODELS.includes(saved.claudeModel)) settings.claudeModel = saved.claudeModel;
  // The folder renders are copied to, if it's still there.
  if (typeof saved.renderDir === "string" && path.isAbsolute(saved.renderDir) && (await stat(saved.renderDir).catch(() => null))?.isDirectory()) settings.renderDir = saved.renderDir;
  const okId = (x) => typeof x === "string" && /^[\w-]{4,80}$/.test(x);
  if (saved.copies && typeof saved.copies === "object") for (const [k, v] of Object.entries(saved.copies)) if (okId(k) && okId(v)) settings.copies[k] = v;
  if (Array.isArray(saved.hidden)) settings.hidden = saved.hidden.filter(okId).slice(-200);
} catch {}
let models = [];
// Ollama's models, handed to OpenCode for each run when OpenCode isn't set up for Ollama itself.
let ocEnv = {};
let localWarning = null;
if (BIN.opencode) {
  void (async () => {
    let list = await oc.listModels(BIN.opencode, ROOT);
    if (!list.some((m) => m.local)) {
      const pulled = await ollama.listModels();
      if (pulled?.length) {
        ocEnv = { OPENCODE_CONFIG_CONTENT: ollama.openCodeConfig(pulled) };
        list = await oc.listModels(BIN.opencode, ROOT, ocEnv);
      }
    }
    return list;
  })().then((list) => {
    models = list;
    if (!settings.model || !list.some((m) => m.id === settings.model)) {
      const last = oc.lastUsedModel();
      settings.model = (list.find((m) => m.id === last) ?? list.find((m) => m.free) ?? list[0])?.id ?? null;
    }
    broadcast("settings", settingsPayload());
  });
}
const settingsPayload = () => ({ ...settings, copies: undefined, hidden: undefined, hiddenCount: settings.hidden.length, models, localWarning, agents: { claude: !!BIN.claude, opencode: !!BIN.opencode } });

/** After a local model has run: is Ollama giving it enough memory for OpenCode's instructions? */
async function checkLocalContext(model) {
  if (!model?.startsWith("ollama/")) return;
  const ctx = await ollama.loadedContext(model);
  const next = ctx && ctx < ollama.MIN_CONTEXT ? { model, context: ctx } : null;
  if (JSON.stringify(next) !== JSON.stringify(localWarning)) {
    localWarning = next;
    broadcast("settings", settingsPayload());
  }
}
const saveSettings = () => mkdir(path.dirname(SETTINGS_FILE), { recursive: true }).then(() => writeFile(SETTINGS_FILE, JSON.stringify({ agent: settings.agent, model: settings.model, claudeModel: settings.claudeModel, renderDir: settings.renderDir, copies: settings.copies, hidden: settings.hidden }))).catch(() => {});

// ---- sending notes ----
let notes = await loadNotes(ROOT);
for (const n of notes) if (n.status === "preparing" || n.status === "queued" || n.status === "sent") n.status = n.status === "sent" ? "unknown" : "queued";
// Pictures that were never really saved (older versions kept a macOS helper file instead, on ExFAT drives) are let go.
for (const n of notes)
  for (const k of ["picture", "before", "after"]) {
    const f = n[k] && safeJoin(ROOT, n[k]);
    if (n[k] && !(f && (await isPicture(f)))) n[k] = undefined;
  }
const run = { active: null, last: null, limit: null };
const runPayload = () => ({
  active: run.active ? { agent: run.active.agent, sessionId: run.active.sessionId, startedAt: run.active.startedAt, noteIds: run.active.noteIds } : null,
  last: run.last,
  limit: run.limit,
  claude: !!BIN.claude || !!BIN.opencode,
});
const notesChanged = () => {
  void saveNotes(ROOT, notes).catch(() => {});
  broadcast("notes", notes);
};

function terminalBusy() {
  if (run.active || !follow.id) return false;
  const s = summarize(follow.events);
  // A session that went quiet for 15 minutes in the middle of a turn was most likely closed.
  return s.working && s.quietFor != null && s.quietFor < 15 * 60 * 1000;
}

let forceNext = false;
// Taking the snapshot before a run takes a moment; nothing else may start (or be undone) meanwhile.
let busyFiles = false;
// Set by an undo, told to the AI with the next note so it reads the files again.
let undoneNote = null;
// ---- frame pictures ----
// Taking a frame's picture takes a while on a big project (HyperFrames opens the whole composition), so they're taken
// one at a time, and the ones a note is waiting for go first. "After" pictures are extra: they wait until nothing
// else is going on, and are dropped the moment something is.
const shots = { running: null, queue: [] };
// A hidden browser that stays open on the live preview takes a frame in under a second. When it can't be sure of the
// picture (or there's no Chrome), HyperFrames takes it the slow way. Which way each picture was taken is remembered,
// so a note's "after" is taken the same way as its "before" and the two differ only by the change.
let fastShot = null;
const shotBy = new Map(); // picture path -> "fast" | "slow"
async function takeFrame(job) {
  const info = project.entryInfo[job.entry] ?? {};
  fastShot ??= createFastShot({ origin: `http://127.0.0.1:${PORT}` });
  // LIVE_CUT_SLOW_FRAMES=1 turns the fast way off (every frame is then taken by HyperFrames itself).
  if (job.how !== "slow" && !process.env.LIVE_CUT_SLOW_FRAMES && fastShot.usable() && info.width && info.height) {
    const rel = `${NOTES_DIR}/frames/${job.id}.png`;
    const ok = await fastShot.shot({ entry: job.entry, time: job.time, w: info.width, h: info.height, fps: info.fps, epoch: filesEpoch, dest: path.join(ROOT, NOTES_DIR, "frames", `${job.id}.png`) });
    if (ok) return shotBy.set(rel, "fast"), rel;
    if (job.ctrl.signal.aborted) return null;
  }
  const pic = await snapshotFrame(ROOT, job.entry, job.time, job.id, project.hfVersion, job.ctrl.signal);
  if (pic) shotBy.set(pic, "slow");
  return pic;
}
function shoot(entry, time, id, { low = false, owner = null, valid = null, how = null } = {}) {
  return new Promise((resolve) => {
    const job = { entry, time, id, low, owner, valid, how, resolve, ctrl: new AbortController() };
    // A newer frame asked for while pausing and typing replaces older ones no note is waiting for.
    if (owner) {
      const stale = (j) => j.owner && !j.owner.wanted;
      for (const j of shots.queue.filter(stale)) j.resolve(null);
      shots.queue = shots.queue.filter((j) => !stale(j));
      if (shots.running && stale(shots.running)) shots.running.ctrl.abort();
    }
    shots.queue.push(job);
    if (!low && shots.running?.low) shots.running.ctrl.abort();
    pumpShots();
  });
}
const quietForAfter = () => !run.active && !busyFiles && !notes.some((n) => n.status === "preparing" || n.status === "queued");
function pumpShots() {
  if (shots.running) return;
  let i = shots.queue.findIndex((j) => !j.low);
  if (i < 0 && quietForAfter()) i = shots.queue.findIndex((j) => j.low);
  if (i < 0) return;
  const [job] = shots.queue.splice(i, 1);
  if (job.valid && !job.valid()) {
    job.resolve(null);
    return pumpShots();
  }
  shots.running = job;
  takeFrame(job)
    .catch(() => null)
    .then((pic) => {
      shots.running = null;
      job.resolve(job.ctrl.signal.aborted ? null : pic);
      pumpShots();
    });
}
/** The files are about to change (a run starts, an undo): an "after" picture being taken now would show a mix. */
function filesWillChange() {
  filesEpoch++;
  if (shots.running?.low) shots.running.ctrl.abort();
}

/** A frame the AI asked for (frame.mjs), to look at what it just changed. Always taken fresh. */
async function shotForAi(body) {
  const time = Number(body.time);
  const entry = typeof body.entry === "string" ? body.entry : project.entries.includes("index.html") ? "index.html" : project.entries[0];
  if (!project.entries.includes(entry) || !Number.isFinite(time) || time < 0) return { error: "No such frame." };
  // It usually asks the moment after saving, before the file watcher has noticed.
  filesEpoch++;
  const picture = await shoot(entry, time, `a${Date.now().toString(36)}${randomBytes(2).toString("hex")}`);
  // Only the latest few are kept.
  const dir = path.join(ROOT, NOTES_DIR, "frames");
  const old = (await readdir(dir).catch(() => [])).filter((f) => /^a[a-z0-9]+\.png$/.test(f)).sort().slice(0, -12);
  for (const f of old) void rm(path.join(dir, f), { force: true });
  return picture ? { picture } : { error: "The picture didn't come out." };
}

// Frames asked for ahead of time (while you circle or type), kept so the note that follows doesn't take one again.
const ahead = new Map();
const aheadKey = (entry, time) => `${entry}|${time.toFixed(3)}`;
function frameAhead(entry, time) {
  const key = aheadKey(entry, time);
  const had = ahead.get(key);
  if (had && had.epoch === filesEpoch) return had;
  const id = `f${Date.now().toString(36)}${randomBytes(2).toString("hex")}`;
  const it = { epoch: filesEpoch, wanted: false };
  it.promise = shoot(entry, time, id, { owner: it });
  ahead.set(key, it);
  void it.promise.then((pic) => !pic && ahead.get(key) === it && ahead.delete(key));
  for (const k of [...ahead.keys()].slice(0, -20)) ahead.delete(k);
  return it;
}

// Before / after: once a note is done and nothing else is waiting, the same moment is photographed again. It never
// holds up the next note: if one comes in first, the picture is left for when "Before / after" is pressed.
const cleanAfter = new Map(); // note id -> filesEpoch when it finished
function shootAfter(list) {
  const epoch = filesEpoch;
  for (const n of list.filter((n) => canCompare(n) && project.entries.includes(compareEntry(n)))) {
    cleanAfter.set(n.id, epoch);
    const valid = () => epoch === filesEpoch && canCompare(n) && !n.after;
    void (async () => {
      // Pushed aside by a frame a note needed: tried again once things are quiet, while it would still be true.
      for (let tries = 0; tries < 3 && valid(); tries++) {
        const pic = await shoot(compareEntry(n), n.time, `${n.id}-after`, { low: true, valid, how: n.pictureBy === "fast" || n.cmpEntry ? null : "slow" });
        if (pic && epoch === filesEpoch) {
          Object.assign(n, { after: pic, afterAt: Date.now(), afterLate: undefined });
          return notesChanged();
        }
      }
    })();
  }
}
/** "Before / after" on a note that has no "after" picture yet: the moment as it looks now. */
async function afterNow(id) {
  const n = notes.find((x) => x.id === id);
  if (!canCompare(n) || !project.entries.includes(compareEntry(n))) return { error: "לתיקון הזה אין פריים להשוות." };
  const beforeFile = safeJoin(ROOT, n.before ?? n.picture);
  if (!beforeFile || !(await isPicture(beforeFile))) return { error: "לתיקון הזה לא נשמרה תמונת ״לפני״, אז אין מה להשוות." };
  if (n.after && (await isPicture(safeJoin(ROOT, n.after) ?? ""))) return { ok: true };
  if (run.active || busyFiles) return { error: "ה-AI עובד עכשיו. נסו שוב כשהוא מסיים." };
  const epoch = filesEpoch;
  const pic = await shoot(compareEntry(n), n.time, `${n.id}-after`, { how: n.pictureBy === "fast" || n.cmpEntry ? null : "slow" });
  if (!pic) return { error: "לא הצלחתי לצלם את הפריים. נסו שוב." };
  // Unless nothing has changed since this note finished, it may also show changes made after it.
  Object.assign(n, { after: pic, afterAt: Date.now(), afterLate: cleanAfter.get(n.id) === epoch && epoch === filesEpoch ? undefined : true });
  notesChanged();
  return { ok: true };
}

async function maybeSend() {
  if (run.active || busyFiles) return;
  // The handoff to a new conversation is written last, after the notes sent with it.
  const ready = notes.filter((n) => n.status === "queued").sort((a, b) => !!a.handoff - !!b.handoff);
  if (!ready.length) return;
  // A session goes on with the AI it started with; a new chat uses the one picked in the window.
  const agent = follow.id ? follow.agent : settings.agent;
  const bin = BIN[agent];
  if (!bin) {
    for (const n of ready) Object.assign(n, { status: "failed", error: `${AGENTS[agent]?.NAME ?? "ה-AI הזה"} לא מותקן במחשב הזה (או שהוא לא ב-PATH).` });
    return notesChanged();
  }
  if ((terminalBusy() || outsideBusy()) && !forceNext) {
    broadcast("waiting", { reason: terminalBusy() ? "terminal" : "outside" });
    return;
  }
  forceNext = false;
  filesWillChange();
  // A copy of the folder as it is now, so "Undo this change" can bring it back.
  busyFiles = true;
  let snap = null;
  try {
    snap = await takeSnapshot(ROOT, NOTES_DIR, { label: ready[0].text });
    void pruneSnapshots(ROOT, NOTES_DIR).then(forgetPruned).catch(() => {});
  } catch (e) {
    console.warn(`Couldn't save a snapshot before the note (${e.message}). It goes in without one.`);
  } finally {
    busyFiles = false;
    ownUntil = Date.now() + 3000;
  }
  if (run.active) return; // something else started meanwhile
  let resumeId = follow.id;
  // Sessions this window started are continued as they are; one from the terminal or the app is continued as a copy.
  const own = new Set([...notes.map((n) => n.sessionId).filter(Boolean), ...Object.values(settings.copies)]);
  // One copy per conversation: one Live Cut copied before goes on in that copy, unless it was used again since
  // (then the copy is behind it, and a fresh one is made).
  const copied = agent === "claude" && resumeId && !own.has(resumeId) ? settings.copies[resumeId] : null;
  if (copied) {
    const [a, b] = await Promise.all([claude.sessionTime(resumeId), claude.sessionTime(copied)]);
    if (b && (!a || a <= b + 2000)) resumeId = copied;
  }
  const forkedFrom = !!resumeId && !own.has(resumeId) ? resumeId : null;
  const fork = !!forkedFrom;
  const model = agent === "opencode" ? settings.model || follow.model : settings.claudeModel;
  // A new conversation reads the handoff the last long one left, if there is one.
  const mem = resumeId ? null : await stat(path.join(ROOT, MEMORY_FILE)).catch(() => null);
  const memory = mem ? new Date(mem.mtimeMs).toISOString().slice(0, 10) : null;
  const prompt = buildMessage(ready, { undone: undoneNote, memory, frameCmd: frameCommand(process.execPath, path.join(HERE, "frame.mjs")) });
  undoneNote = null;
  for (const n of ready) Object.assign(n, { status: "sent", sentAt: Date.now(), error: undefined, agent, model: model ?? undefined, snapshot: snap?.id, undone: undefined, redo: undefined });
  const opts = {
    bin,
    cwd: ROOT,
    prompt,
    resumeId,
    fork,
    onSession: (id) => {
      if (!run.active) return;
      if (forkedFrom && agent === "claude" && id && id !== forkedFrom && settings.copies[forkedFrom] !== id) {
        settings.copies[forkedFrom] = id;
        void saveSettings();
      }
      run.active.sessionId = id;
      for (const n of ready) n.sessionId = id;
      if (id !== follow.id) void followSession({ agent, id, model }, false);
      else broadcast("run", runPayload());
    },
    onLimit: (limit) => {
      run.limit = { ...limit, at: Date.now() };
      broadcast("run", runPayload());
    },
  };
  const lean = agent === "opencode" && !!models.find((m) => m.id === model)?.local;
  const r = agent === "opencode" ? oc.run({ ...opts, model, lean, extraEnv: ocEnv, title: ready[0].text.replace(/\s+/g, " ").slice(0, 60) }) : claude.run({ ...opts, model });
  run.active = { agent, stop: r.stop, sessionId: resumeId, startedAt: Date.now(), noteIds: ready.map((n) => n.id) };
  run.last = null;
  broadcast("run", runPayload());
  notesChanged();
  const res = await r.done;
  for (const n of ready) Object.assign(n, { status: res.ok ? "done" : "failed", error: res.ok ? undefined : res.error, sessionId: res.sessionId ?? n.sessionId });
  // What it cost, kept on the last note of the batch.
  if (res.usage) ready[ready.length - 1].usage = { ...res.usage, agent, model: model ?? undefined, notes: ready.length };
  // Which files that note changed (shown under it, and nothing to undo if none did).
  if (snap) {
    const d = await diffSnapshot(ROOT, NOTES_DIR, snap.id).catch(() => null);
    if (d) {
      const files = [...d.changed, ...d.added, ...d.removed];
      for (const n of ready) n.changed = { count: files.length, files: files.slice(0, 12) };
    }
  }
  run.last = { ok: res.ok, error: res.error, at: Date.now() };
  ownUntil = Date.now() + 4000; // its last saves may still be on their way through the folder watcher
  run.active = null;
  if (agent === "claude" && res.sessionId) follow.context = (await claude.contextSize(ROOT, res.sessionId).catch(() => null)) ?? follow.context;
  // The handoff is written: from here on it's a new conversation, which reads it first.
  const handoff = ready.find((n) => n.handoff);
  if (handoff && res.ok) {
    const m = await stat(path.join(ROOT, MEMORY_FILE)).catch(() => null);
    if (m && m.mtimeMs >= handoff.sentAt - 1000) await followSession(null, true);
    else Object.assign(handoff, { status: "failed", error: "הסיכום לא נכתב, אז השיחה נשארה כמו שהיא." });
  }
  else broadcast("session", sessionPayload());
  if (lean) void checkLocalContext(model);
  await tick();
  // The run is over, so the turn is too, even if the log didn't say so.
  if (follow.id && follow.id === res.sessionId && summarize(follow.events).working) {
    const end = takeEvents([{ kind: "turn-end", ts: Date.now(), ok: res.ok }]);
    broadcast("events", { id: follow.id, events: end, lastTs: follow.lastTs, title: follow.title });
  }
  broadcast("run", runPayload());
  notesChanged();
  // The edits have just landed; the folder's own change notice may still be on its way.
  filesEpoch++;
  if (res.ok) shootAfter(ready);
  void maybeSend();
  pumpShots();
}

/** Notes whose snapshot was cleaned up can't be undone any more. */
function forgetPruned(ids) {
  if (!ids?.length) return;
  const gone = new Set(ids);
  let any = false;
  for (const n of notes) {
    if (n.snapshot && gone.has(n.snapshot)) (n.snapshot = undefined), (any = true);
    if (n.redo && gone.has(n.redo)) (n.redo = undefined), (any = true);
  }
  if (any) notesChanged();
}

/** After the files were put back: the window reloads the preview, and new or removed renders show up. */
async function filesRestored(touched) {
  await rescan();
  broadcast("project", projectPayload());
  broadcast("files", { changed: touched.length ? touched.slice(0, 40) : [project.entries[0] ?? "index.html"], at: Date.now(), restored: true });
}

/**
 * "Undo this change": the folder goes back to how it was just before that note was sent. That also undoes every
 * note sent after it (they built on it). A snapshot of the folder as it is now is taken first, so "Redo" can bring
 * it all back.
 */
async function undoNote(id) {
  if (run.active || busyFiles) return { error: "ה-AI עובד עכשיו. אפשר לבטל שינוי כשהוא מסיים (או לעצור אותו)." };
  const target = notes.find((n) => n.id === id);
  if (!target?.snapshot || target.status !== "done" || target.undone) return { error: "לשינוי הזה אין גרסה שמורה לחזור אליה." };
  if (!(await readManifest(ROOT, NOTES_DIR, target.snapshot))) {
    target.snapshot = undefined;
    notesChanged();
    return { error: "הגרסה השמורה של השינוי הזה כבר נמחקה (שומרים רק את האחרונות)." };
  }
  filesWillChange();
  busyFiles = true;
  try {
    const redo = await takeSnapshot(ROOT, NOTES_DIR, { kind: "redo", label: target.text });
    const touched = await restoreSnapshot(ROOT, NOTES_DIR, target.snapshot);
    // This note and every later one that was sent: undone together.
    const from = target.sentAt ?? target.createdAt;
    const affected = notes.filter((n) => n.snapshot && n.status === "done" && !n.undone && (n.sentAt ?? n.createdAt) >= from);
    for (const n of affected) n.undone = Date.now();
    target.redo = redo.id;
    target.redoNotes = affected.map((n) => n.id);
    undoneNote =
      `Before this, the user pressed "Undo" in Live Cut: the project's files were put back exactly as they were before their note "${target.text.replace(/\s+/g, " ").slice(0, 120)}"` +
      (affected.length > 1 ? ` (that also undid the ${affected.length - 1} note(s) sent after it)` : "") +
      ". The edits you made for that are gone. Read the files again before changing anything.";
    notesChanged();
    await filesRestored(touched);
    void pruneSnapshots(ROOT, NOTES_DIR).then(forgetPruned).catch(() => {});
    return { ok: true, touched: touched.length, notes: affected.length };
  } catch (e) {
    return { error: `הביטול לא הצליח: ${e.message}` };
  } finally {
    busyFiles = false;
    ownUntil = Date.now() + 3000;
    void maybeSend();
  }
}

/** "Redo": brings back what an undo took away. */
async function redoNote(id) {
  if (run.active || busyFiles) return { error: "ה-AI עובד עכשיו. נסו שוב כשהוא מסיים." };
  const target = notes.find((n) => n.id === id);
  if (!target?.redo) return { error: "אין מה להחזיר." };
  if (!(await readManifest(ROOT, NOTES_DIR, target.redo))) {
    target.redo = undefined;
    notesChanged();
    return { error: "הגרסה הזאת כבר נמחקה." };
  }
  // A note sent after the undo built on the undone version; bringing the old one back would wipe it out.
  const later = notes.some((n) => n.status !== "preparing" && n.status !== "queued" && (n.sentAt ?? 0) > (target.undone ?? Infinity));
  if (later) return { error: "אחרי הביטול נשלחו הערות חדשות, אז אי אפשר להחזיר בלי למחוק אותן." };
  filesWillChange();
  busyFiles = true;
  try {
    const touched = await restoreSnapshot(ROOT, NOTES_DIR, target.redo);
    const ids = new Set(target.redoNotes ?? [target.id]);
    for (const n of notes) if (ids.has(n.id)) n.undone = undefined;
    target.redo = undefined;
    target.redoNotes = undefined;
    undoneNote = `Before this, the user pressed "Undo" in Live Cut and then "Redo": the project's files are back the way you left them. Read the files again before changing anything.`;
    notesChanged();
    await filesRestored(touched);
    return { ok: true, touched: touched.length };
  } catch (e) {
    return { error: `ההחזרה לא הצליחה: ${e.message}` };
  } finally {
    busyFiles = false;
    ownUntil = Date.now() + 3000;
    void maybeSend();
  }
}

// "Fix sound": a few seconds of the voice, as it is and with the chosen filters, to hear before sending.
async function soundPreview(body) {
  const src = typeof body.src === "string" ? safeJoin(ROOT, body.src.replace(/^\/+/, "")) : null;
  if (!src || !(await stat(src).catch(() => null))) return { error: "לא מצאתי את קובץ הקול." };
  const opts = Array.isArray(body.opts) ? body.opts : [];
  const filters = voiceFilters(opts);
  const at = Math.max(0, Number(body.at) || 0);
  const dir = path.join(ROOT, NOTES_DIR, "sound");
  await mkdir(dir, { recursive: true });
  const stamp = Date.now().toString(36);
  const out = (name, af) =>
    new Promise((resolve) => {
      const file = path.join(dir, `${name}-${stamp}.wav`);
      const args = ["-hide_banner", "-y", "-ss", String(at), "-t", "8", "-i", src, "-vn", ...(af ? ["-af", af] : []), "-ar", "48000", file];
      execFile("ffmpeg", args, { timeout: 60_000, windowsHide: true }, (err) => resolve(err ? null : `${NOTES_DIR}/sound/${path.basename(file)}`));
    });
  // Old previews go.
  for (const f of await readdir(dir).catch(() => [])) if (!f.includes(stamp)) void rm(path.join(dir, f), { force: true });
  const [before, after] = await Promise.all([out("before", ""), out("after", filters.replace(/loudnorm=[^,]*/, "loudnorm=I=-14:TP=-1.5:LRA=9"))]);
  if (!before || !after) return { error: "לא הצלחתי להכין דוגמה (צריך ffmpeg במחשב)." };
  return { ok: true, before, after };
}

// ---- files attached to a note ----
// Kept in .live-cut/refs, for the AI to look at, or to put in the video if the note says so. Never overwrites a
// file; the name gets "-2", "-3"...
const UPLOAD_MAX = 4 * 1024 ** 3;
async function receiveFile(req, url) {
  const raw = String(url.searchParams.get("name") ?? "file").normalize("NFC");
  const clean = path.basename(raw).replace(/[\u0000-\u001f<>:"/\\|?*]+/g, "-").replace(/^\.+/, "").slice(-120) || "file";
  const ext = path.extname(clean).toLowerCase();
  if (!/^\.(png|jpe?g|webp|gif|heic|avif|svg|mp4|mov|m4v|webm|mp3|wav|m4a|aac|ogg|flac|aiff?|pdf|txt|md)$/.test(ext)) {
    req.resume();
    return { error: `את סוג הקובץ הזה (${ext || "בלי סיומת"}) אי אפשר להוסיף.` };
  }
  const size = Number(req.headers["content-length"]);
  if (size > UPLOAD_MAX) return req.resume(), { error: "הקובץ גדול מדי." };
  const dirRel = `${NOTES_DIR}/refs`;
  const dir = path.join(ROOT, ...dirRel.split("/"));
  await mkdir(dir, { recursive: true });
  const stem = clean.slice(0, clean.length - ext.length);
  let name = clean;
  for (let i = 2; await stat(path.join(dir, name)).catch(() => null); i++) name = `${stem}-${i}${ext}`;
  const file = path.join(dir, name);
  const ok = await new Promise((resolve) => {
    const out = createWriteStream(file);
    let got = 0;
    req.on("data", (c) => {
      got += c.length;
      if (got > UPLOAD_MAX) req.destroy();
    });
    req.on("error", () => resolve(false));
    out.on("error", () => resolve(false));
    out.on("finish", () => resolve(got > 0));
    req.pipe(out);
  });
  if (!ok) {
    await rm(file, { force: true });
    return { error: "הקובץ לא הגיע בשלמותו. נסו שוב." };
  }
  return { ok: true, path: `${dirRel}/${name}`, name };
}
/** What was attached to a note, kept only if it's a file attached through the window. */
function attachList(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 12)
    .map((a) => ({ path: String(a?.path ?? "") }))
    .filter((a) => /^\.live-cut\/refs\/[^/]+$/.test(a.path) && !a.path.includes(".."));
}

async function addNote(body) {
  const text = (String(body.text ?? "").trim() || (Array.isArray(body.attach) && body.attach.length ? "(צירפתי קבצים)" : "")).slice(0, 4000);
  if (!text) return { error: "כתבו מה לשנות." };
  const time = Number.isFinite(body.time) ? Math.max(0, body.time) : null;
  const source = typeof body.source === "string" ? body.source.slice(0, 300) : null;
  const entry = typeof body.entry === "string" ? body.entry.slice(0, 300) : null;
  const id = `n${Date.now().toString(36)}${randomBytes(2).toString("hex")}`;
  const note = { id, text, time, source, entry, createdAt: Date.now(), status: "preparing" };
  // A render asked for from the "Render" panel carries the settings picked there.
  const render = renderChoice(body.render, { entries: project.entries, outDir: settings.renderDir });
  if (render) note.render = render;
  // "Fix sound": what to do to the voice and the music.
  const edit = editChoice(body.edit);
  if (edit) note.edit = edit;
  const attach = attachList(body.attach);
  if (attach.length) note.attach = attach;
  // What you circled: the box in the video's pixels, the strokes (to show them again), and on a live preview the
  // composition's elements inside it.
  const r = body.region;
  if (time != null && r && [r.x, r.y, r.w, r.h, r.fw, r.fh].every((v) => Number.isFinite(v))) {
    note.region = { x: r.x, y: r.y, w: r.w, h: r.h, fw: r.fw, fh: r.fh };
    if (Array.isArray(body.marks)) {
      note.marks = body.marks
        .slice(0, 12)
        .map((st) => (Array.isArray(st) ? st.slice(0, 600).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map(([x, y]) => [x, y]) : []))
        .filter((st) => st.length > 1);
    }
    if (Array.isArray(body.inside)) note.inside = body.inside.filter((x) => typeof x === "string").slice(0, 8).map((x) => x.slice(0, 160));
    // And the exact lines in the code for what's inside, read now, before anything changes.
    if (note.inside?.length && source === "live" && entry && project.entries.includes(entry)) note.code = await locate(ROOT, entry, note.inside).catch(() => []);
  }
  notes.push(note);
  notesChanged();
  // The picture is taken now, before the AI changes anything, so it's what you saw. The window sends it when there's
  // a circle drawn on it (or for a video file); otherwise HyperFrames takes it here.
  if (time != null && body.picture) note.picture = await savePicture(ROOT, id, body.picture);
  // A note written on a render: its "after" is the same second of the composition the render was made from.
  if (note.picture && source && source !== "live") {
    const from = renderEntry(source, project.entries);
    if (from) note.cmpEntry = from;
    // With a circle, the render's frame without it is kept too.
    if (from && body.cleanPicture) note.before = (await savePicture(ROOT, `${id}-before`, body.cleanPicture)) ?? undefined;
  }
  // With a circle, the same frame without the circle is kept too, for before / after.
  if (note.picture && source === "live" && cleanFrame(body.clean)) (note.before = body.clean), (note.pictureBy = shotBy.get(body.clean) ?? "slow");
  if (time != null && !note.picture && source === "live" && entry && project.entries.includes(entry)) {
    // Usually it was asked for already, when you started typing; otherwise it's taken now.
    const it = frameAhead(entry, time);
    it.wanted = true;
    note.picture = (await it.promise) ?? (await shoot(entry, time, id));
    if (note.picture) note.pictureBy = shotBy.get(note.picture) ?? "slow";
  }
  note.status = "queued";
  notesChanged();
  void maybeSend();
  return { note };
}

// ---- web server ----
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".mp4": "video/mp4", ".m4v": "video/mp4",
  ".mov": "video/quicktime", ".webm": "video/webm", ".wav": "audio/wav", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".aac": "audio/aac",
  ".ogg": "audio/ogg", ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf", ".txt": "text/plain; charset=utf-8",
  ".vtt": "text/vtt; charset=utf-8", ".glb": "model/gltf-binary", ".gltf": "model/gltf+json", ".wasm": "application/wasm",
};
const typeOf = (f) => TYPES[path.extname(f).toLowerCase()] ?? "application/octet-stream";

let PORT = START_PORT;
const ORIGINS = () => [`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`];

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readBody(req, limit = 12_000_000) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw new Error("too big");
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

async function serveFile(req, res, file, { live = false } = {}) {
  const s = await stat(file).catch(() => null);
  if (!s || !s.isFile()) return send(res, 404, "Not found", "text/plain");
  const type = typeOf(file);
  if (live && type.startsWith("text/html")) {
    // As HyperFrames does: its runtime first, before the composition's own scripts register their timelines.
    const html = await readFile(file, "utf8");
    const tag = `<script src="/_lite/runtime.js"></script>`;
    const body = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (h) => h + tag) : tag + html;
    return send(res, 200, body, type);
  }
  const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? "");
  const headers = { "content-type": type, "accept-ranges": "bytes", "cache-control": "no-cache", "x-content-type-options": "nosniff" };
  if (range && (range[1] || range[2])) {
    let start = range[1] ? Number(range[1]) : Math.max(0, s.size - Number(range[2]));
    let end = range[1] && range[2] ? Number(range[2]) : s.size - 1;
    end = Math.min(end, s.size - 1);
    if (start > end || start >= s.size) {
      res.writeHead(416, { "content-range": `bytes */${s.size}` });
      return res.end();
    }
    res.writeHead(206, { ...headers, "content-range": `bytes ${start}-${end}/${s.size}`, "content-length": end - start + 1 });
    if (req.method === "HEAD") return res.end();
    return createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { ...headers, "content-length": s.size });
  if (req.method === "HEAD") return res.end();
  createReadStream(file).pipe(res);
}

async function handle(req, res) {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  // Only this computer's own address: stops other web pages from reaching it through a look-alike domain.
  const host = String(req.headers.host ?? "");
  if (host !== `127.0.0.1:${PORT}` && host !== `localhost:${PORT}`) return send(res, 403, "Forbidden", "text/plain");
  const p = url.pathname;

  if (p === "/ping") return send(res, 200, { name: NAME, root: ROOT, build: BUILD });
  if (p === "/" || p === "/index.html") {
    const html = (await readFile(path.join(HERE, "public", "index.html"), "utf8")).replaceAll("%%TOKEN%%", TOKEN).replaceAll("%%NAME%%", NAME);
    return send(res, 200, html, "text/html; charset=utf-8");
  }
  if (["/app.js", "/style.css", "/logo.svg"].includes(p)) return serveFile(req, res, path.join(HERE, "public", p.slice(1)));
  // The window reads Claude's status with the same code the server uses.
  if (p === "/lib/transcript.mjs") return serveFile(req, res, path.join(HERE, "lib", "transcript.mjs"));
  if (p === "/_lite/shot.html") return serveFile(req, res, path.join(HERE, "public", "shot.html"));
  if (p === "/_lite/runtime.js") return serveFile(req, res, path.join(HERE, "vendor", "hyperframes", "hyperframe.runtime.iife.js"));
  if (p.startsWith("/p/")) {
    let rel;
    try {
      rel = decodeURIComponent(p.slice(3));
    } catch {
      return send(res, 400, "Bad path", "text/plain");
    }
    const file = safeJoin(ROOT, rel);
    if (!file) return send(res, 403, "Forbidden", "text/plain");
    return serveFile(req, res, file, { live: url.searchParams.get("live") === "1" });
  }

  // The list of fixes as a page to print. It shows the notes, so it needs the window's key like the rest.
  if (p === "/export") {
    if (url.searchParams.get("t") !== TOKEN) return send(res, 403, "פתחו את הייצוא מהכפתור בחלון של Live Cut.", "text/plain; charset=utf-8");
    return send(res, 200, exportHtml({ folder: path.basename(ROOT), notes }), "text/html; charset=utf-8");
  }
  if (!p.startsWith("/api/")) return send(res, 404, "Not found", "text/plain");
  // A newer copy of the tool was started for this folder: this one steps aside for it, unless the AI is mid-change.
  // Like /api/shot, only for a program on this computer that can read the key file, never for a web page.
  if (p === "/api/step-aside") {
    if (req.method !== "POST" || req.headers.origin || req.headers["x-lite-shot"] !== SHOT_KEY) return send(res, 403, { error: "No." });
    if (run.active || busyFiles) return send(res, 200, { ok: false, busy: true });
    send(res, 200, { ok: true });
    setTimeout(() => process.exit(0), 150);
    return;
  }
  if (p === "/api/shot") {
    // Never from a web page: a browser always says where a POST comes from.
    if (req.method !== "POST" || req.headers.origin || req.headers["x-lite-shot"] !== SHOT_KEY) return send(res, 403, { error: "No." });
    const body = (await readBody(req).catch(() => null)) ?? {};
    return send(res, 200, await shotForAi(body));
  }
  // Everything below needs the key this window was given, so no other web page can send Claude anything.
  if ((req.headers["x-lite-token"] ?? url.searchParams.get("t")) !== TOKEN) return send(res, 403, { error: "פתחו את החלון מהכתובת שהכלי הדפיס." });
  if (req.method === "POST" && req.headers.origin && !ORIGINS().includes(req.headers.origin)) return send(res, 403, { error: "מקור לא מוכר." });

  if (p === "/api/events") {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
    res.write("retry: 1500\n\n");
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }
  if (p === "/api/state") {
    return send(res, 200, {
      name: NAME, version: VERSION, root: ROOT, folder: path.basename(ROOT), ...projectPayload(), sessions: await listAllSessions(),
      session: sessionPayload(), run: runPayload(), outside: outsidePayload(), notes, settings: settingsPayload(),
    });
  }
  if (req.method !== "POST") return send(res, 405, { error: "השתמשו ב-POST." });
  // A file dragged into the window: the bytes themselves, not JSON.
  if (p === "/api/upload") return send(res, 200, await receiveFile(req, url));
  const body = await readBody(req).catch(() => null);
  if (!body) return send(res, 400, { error: "לא הצלחתי לקרוא את ההודעה." });

  if (p === "/api/note") return send(res, 200, await addNote(body));
  if (p === "/api/frame") {
    // The exact frame of a live preview, taken ahead of time while you circle and type.
    const time = Number(body.time);
    if (!project.entries.includes(body.entry) || !Number.isFinite(time)) return send(res, 400, { error: "אין פריים כזה." });
    return send(res, 200, { picture: await frameAhead(body.entry, Math.max(0, time)).promise });
  }
  if (p === "/api/after") return send(res, 200, await afterNow(String(body.id ?? "")));
  if (p === "/api/sound-preview") return send(res, 200, await soundPreview(body));
  if (p === "/api/undo") return send(res, 200, await undoNote(String(body.id ?? "")));
  if (p === "/api/redo") return send(res, 200, await redoNote(String(body.id ?? "")));
  if (p === "/api/stop") {
    run.active?.stop();
    return send(res, 200, { ok: true });
  }
  if (p === "/api/send-now") {
    forceNext = true;
    void maybeSend();
    return send(res, 200, { ok: true });
  }
  if (p === "/api/cancel") {
    const n = notes.find((x) => x.id === body.id && (x.status === "queued" || x.status === "failed"));
    if (n) {
      notes = notes.filter((x) => x !== n);
      notesChanged();
    }
    return send(res, 200, { ok: !!n });
  }
  // Takes finished notes off the timeline (they stay in the chat, with their undo). ids: some notes, or all: every finished one.
  if (p === "/api/clear") {
    const finished = (n) => n.status === "done" || n.status === "unknown" || n.undone;
    const ids = Array.isArray(body.ids) ? new Set(body.ids) : null;
    // restore: puts notes that were taken off back on the timeline.
    if (body.restore) {
      const back = notes.filter((n) => n.cleared && ids?.has(n.id));
      for (const n of back) n.cleared = undefined;
      if (back.length) notesChanged();
      return send(res, 200, { ok: true, count: back.length, ids: back.map((n) => n.id) });
    }
    const gone = notes.filter((n) => !n.cleared && finished(n) && (body.all || ids?.has(n.id)));
    for (const n of gone) n.cleared = Date.now();
    if (gone.length) notesChanged();
    return send(res, 200, { ok: true, count: gone.length, ids: gone.map((n) => n.id) });
  }
  // Opens the Claude desktop app on the chat this session belongs to.
  if (p === "/api/open-chat") {
    if (follow.agent !== "claude" || !follow.id) return send(res, 200, { ok: false });
    const chat = await claude.appChatFor(follow.id);
    let url;
    if (chat?.id && /^local_[A-Za-z0-9-]{1,64}$/.test(chat.id)) url = `claude://code/continue?session=${chat.id}`;
    // Not in the app yet: a conversation from the terminal, or the copy Live Cut continued so the app's chat and
    // Live Cut never write into the same one. The app brings it in, with everything Live Cut fixed in it.
    else if (/^[0-9a-f-]{36}$/i.test(follow.id)) url = `claude://resume?session=${follow.id}`;
    else return send(res, 200, { ok: false });
    const [cmd, args] = process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : ["xdg-open", [url]];
    execFile(cmd, args, () => {});
    return send(res, 200, { ok: true, imported: !chat });
  }
  // Takes a conversation off this window's list, or puts every hidden one back. Nothing is deleted.
  if (p === "/api/hide") {
    if (body.unhideAll) settings.hidden = [];
    else if (typeof body.id === "string" && /^[\w-]{4,80}$/.test(body.id) && !settings.hidden.includes(body.id)) {
      settings.hidden.push(body.id);
      // Its original goes with it.
      for (const [orig, copy] of Object.entries(settings.copies)) if (copy === body.id && !settings.hidden.includes(orig)) settings.hidden.push(orig);
      if (follow.id === body.id) {
        const [next] = await listAllSessions(1);
        await followSession(next ?? null, !!next);
      }
    }
    void saveSettings();
    broadcast("settings", settingsPayload());
    broadcast("sessions", await listAllSessions());
    return send(res, 200, { ok: true });
  }
  if (p === "/api/follow") {
    if (body.id === "auto") {
      const [newest] = await listAllSessions(1);
      await followSession(newest ?? null, false);
    } else if (body.id) {
      const s = (await listAllSessions(60)).find((x) => x.id === body.id && (!body.agent || x.agent === body.agent));
      if (!s) return send(res, 404, { error: "השיחה הזאת לא שייכת לתיקייה הזאת." });
      await followSession(s, true);
    } else await followSession(null, true); // a new chat: the next message starts a new session
    return send(res, 200, { ok: true });
  }
  if (p === "/api/fresh") {
    // A new conversation that knows the project: this one first writes down what it knows.
    if (!follow.id) return send(res, 200, { error: "אין שיחה להמשיך ממנה." });
    if (notes.some((n) => n.handoff && ["queued", "sent", "preparing"].includes(n.status))) return send(res, 200, { ok: true });
    notes.push({ id: `n${Date.now().toString(36)}${randomBytes(2).toString("hex")}`, text: "להעביר את מה שנלמד על הפרויקט לשיחה חדשה", time: null, source: null, entry: null, createdAt: Date.now(), status: "queued", handoff: true });
    notesChanged();
    void maybeSend();
    return send(res, 200, { ok: true });
  }
  // The system's own folder chooser: the only way the folder for renders is set (the window can't type a path in).
  if (p === "/api/render-folder") {
    if (body.clear) settings.renderDir = null;
    else {
      const dir = await pickFolder("לאן לשמור רינדורים?");
      if (!dir || !(await stat(dir).catch(() => null))?.isDirectory()) return send(res, 200, { ok: false, cancelled: true });
      settings.renderDir = dir;
    }
    void saveSettings();
    broadcast("settings", settingsPayload());
    return send(res, 200, { ok: true, dir: settings.renderDir });
  }
  // Shows what a render note made, in Finder or Explorer: the copy if there is one, else the file in the project.
  // Also takes a render's path in the project (from the "new render" message, History, or the bar over the player):
  // the copy in the picked folder when Live Cut made one, else the file itself.
  if (p === "/api/reveal") {
    let file = null;
    if (typeof body.path === "string" && /(^|\/)renders\/[^/]+$/i.test(body.path)) {
      const own = notes.find((x) => x.made?.includes(body.path));
      const copy = own?.savedTo?.find((d) => path.basename(d) === path.basename(body.path));
      file = (copy && (await stat(copy).catch(() => null)) && copy) || safeJoin(ROOT, body.path);
    } else {
      const n = notes.find((x) => x.id === body.id);
      const rel = n?.made?.[n.made.length - 1];
      file = n?.savedTo?.[n.savedTo.length - 1] ?? (rel && safeJoin(ROOT, rel));
    }
    if (!file || !(await stat(file).catch(() => null))) return send(res, 200, { ok: false, error: "הקובץ כבר לא שם." });
    reveal(file);
    return send(res, 200, { ok: true });
  }
  if (p === "/api/settings") {
    if (body.agent && BIN[body.agent]) settings.agent = body.agent;
    if (typeof body.model === "string" && models.some((m) => m.id === body.model)) settings.model = body.model;
    if ("claudeModel" in body) settings.claudeModel = claude.MODELS.includes(body.claudeModel) ? body.claudeModel : null;
    void saveSettings();
    broadcast("settings", settingsPayload());
    return send(res, 200, { ok: true });
  }
  return send(res, 404, { error: "לא מוכר." });
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((e) => {
    console.error(e);
    if (!res.headersSent) send(res, 500, { error: "משהו השתבש." });
    else res.end();
  });
});

function listen(port) {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      server.off("error", reject);
      resolve(port);
    });
  });
}

// Already open for this folder? Then just show that window.
async function existing() {
  try {
    const info = JSON.parse(await readFile(path.join(ROOT, NOTES_DIR, "server.json"), "utf8"));
    const r = await fetch(`http://127.0.0.1:${info.port}/ping`, { signal: AbortSignal.timeout(800) });
    const j = await r.json();
    return j.root === ROOT ? { port: info.port, build: j.build ?? null } : null;
  } catch {
    return null;
  }
}
/** Asks the window already open for this folder (running older code) to close, so this one can take its place. */
async function replaceOlder(port) {
  try {
    const key = (await readFile(path.join(ROOT, NOTES_DIR, "shot.key"), "utf8")).trim();
    const r = await fetch(`http://127.0.0.1:${port}/api/step-aside`, { method: "POST", headers: { "x-lite-shot": key }, signal: AbortSignal.timeout(1500) });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) return j.busy ? "busy" : "old";
    // Gone once it stops answering.
    for (let i = 0; i < 30; i++) {
      await new Promise((res) => setTimeout(res, 150));
      if (!(await fetch(`http://127.0.0.1:${port}/ping`, { signal: AbortSignal.timeout(400) }).then(() => true, () => false))) return "replaced";
    }
    return "old";
  } catch {
    return "old";
  }
}

function openBrowser(url) {
  if (!OPEN_BROWSER) return;
  const [cmd, args] =
    process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : ["xdg-open", [url]];
  try {
    spawn(cmd, args, { stdio: "ignore", detached: true, windowsHide: true }).unref();
  } catch {}
}

const already = await existing();
let takeOver = null;
if (already) {
  const url = `http://127.0.0.1:${already.port}/`;
  // Same code: just show that window. Older code (the tool was updated since it was opened): take its place, on the
  // same address, so the tab that's open carries on with the new version.
  const how = already.build === BUILD ? "same" : await replaceOlder(already.port);
  if (how === "replaced") takeOver = already.port;
  else {
    console.log(
      how === "same"
        ? `${NAME} is already open for this folder: ${url}`
        : how === "busy"
          ? `${NAME} is open for this folder with an older version, and the AI is working in it right now: ${url}\nRun this again when it finishes to get the update.`
          : `${NAME} is open for this folder with an older version that can't be replaced automatically: ${url}\nTo get the update, stop that one first (the process listening on port ${already.port}) and run this again.`,
    );
    openBrowser(url);
    process.exit(0);
  }
}

await rescan();
// Notes written on a render before "before / after" covered them.
for (const n of notes) if (!n.cmpEntry && n.source && n.source !== "live" && n.picture && n.time != null) n.cmpEntry = renderEntry(n.source, project.entries) ?? undefined;
for (let i = 0; i < 20; i++) {
  try {
    PORT = await listen((takeOver ?? START_PORT) + i);
    break;
  } catch (e) {
    if (e.code !== "EADDRINUSE" || i === 19) {
      console.error(`Couldn't open a port: ${e.message}`);
      process.exit(1);
    }
  }
}
await mkdir(path.join(ROOT, NOTES_DIR), { recursive: true });
await writeFile(path.join(ROOT, NOTES_DIR, ".gitignore"), "*\n").catch(() => {});
await writeFile(path.join(ROOT, NOTES_DIR, "shot.key"), SHOT_KEY, { mode: 0o600 }).catch(() => {});
await chmod(path.join(ROOT, NOTES_DIR, "shot.key"), 0o600).catch(() => {});
await writeFile(path.join(ROOT, NOTES_DIR, "server.json"), JSON.stringify({ port: PORT, pid: process.pid })).catch(() => {});

await watchSessions();
setInterval(() => void tick().catch(() => {}), 700).unref?.();
setInterval(() => void watchSessions().catch(() => {}), 2500).unref?.();
// Keep the process alive while the server runs.
setInterval(() => {}, 1 << 30);

const url = `http://127.0.0.1:${PORT}/`;
console.log(takeOver ? `${NAME} was updated and reopened: ${url}` : `${NAME} is open: ${url}`);
console.log(`Project: ${ROOT}`);
console.log(`AI: ${[BIN.claude && "Claude Code", BIN.opencode && "OpenCode"].filter(Boolean).join(" and ") || "none found (the window plays videos, but notes can't be sent)"}`);
openBrowser(url);

const shutdown = () => {
  run.active?.stop();
  process.exit(0);
};
// The hidden browser never outlives the tool.
process.on("exit", () => fastShot?.close());
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
