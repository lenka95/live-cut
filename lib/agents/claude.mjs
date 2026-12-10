// Claude Code: the `claude` program you installed and signed in to yourself, run in your project folder on your own
// subscription. This file never reads or stores your login. It starts the program, gives it your message, reads what
// it prints, and reads the session logs Claude Code keeps in ~/.claude/projects to show its steps.
import { spawn, execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { open, readFile, readdir, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { parseLine, LITE_MARK, liteNoteText } from "../transcript.mjs";
import { pickBin, startArgs } from "../win.mjs";

const WIN = process.platform === "win32";
export const NAME = "Claude Code";

export const claudeHome = () => process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude");

/** Claude Code keeps a folder's sessions in ~/.claude/projects/<the path with every other character as "-">. */
export function encodeProjectDir(root) {
  return root.replace(/[^a-zA-Z0-9]/g, "-");
}
// Sessions found in a parent folder (see listSessions), by id -> their log file.
const foundIn = new Map();
const sessionFile = (root, id) => foundIn.get(id) ?? path.join(claudeHome(), "projects", encodeProjectDir(root), `${id}.jsonl`);

/** The folder itself, then up to 3 parent folders (not past the home folder or a disk's top folder). */
function folderAndParents(root) {
  const out = [root];
  let p = root;
  for (let i = 0; i < 3; i++) {
    const up = path.dirname(p);
    if (up === p || up === os.homedir() || up === "/" || path.dirname(up) === "/Volumes" || up === "/Volumes") break;
    out.push((p = up));
  }
  return out;
}

/** Where `claude` is: on the PATH, or in the places its installer puts it. */
export function findClaude() {
  if (process.env.LITE_CLAUDE_BIN) return process.env.LITE_CLAUDE_BIN;
  try {
    const out = execFileSync(WIN ? "where" : "which", ["claude"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    const first = pickBin(out);
    if (first) return first;
  } catch {}
  const home = os.homedir();
  const guesses = WIN
    ? [path.join(home, ".local", "bin", "claude.exe"), path.join(process.env.APPDATA ?? "", "npm", "claude.cmd")]
    : [path.join(home, ".local", "bin", "claude"), path.join(home, ".claude", "local", "claude"), "/opt/homebrew/bin/claude", "/usr/local/bin/claude"];
  return guesses.find((p) => existsSync(p)) ?? null;
}

// Nobody is there to answer a permission question while it works from the window, so these are allowed and anything
// else is refused (Claude says so in its reply). Your own allow and deny rules in settings still apply.
export const ALLOWED_TOOLS = ["Read", "Write", "Edit", "Glob", "Grep", "Bash", "Skill"];

/**
 * `fork`: continue a session you started in the terminal as a copy, with everything said so far, so the terminal's
 * own conversation is left as it was.
 */
/** The models you can pick in the window, by Claude Code's own short names (each means the latest of its kind). */
export const MODELS = ["opus", "sonnet", "haiku"];

export function claudeArgs(resumeId, fork = false, model = null) {
  const args = ["-p", "--output-format", "stream-json", "--verbose", "--permission-mode", "dontAsk", "--allowedTools", ...ALLOWED_TOOLS];
  if (MODELS.includes(model)) args.push("--model", model);
  if (resumeId) args.push("--resume", resumeId);
  if (resumeId && fork) args.push("--fork-session");
  return args;
}

/** How much of your plan's limit is used, from the line Claude Code prints about it (not documented, so optional). */
export function readLimit(e) {
  const r = e?.rate_limit_info;
  if (!r) return null;
  // Each limit (5-hour, weekly…) has its own share used; show the fullest one.
  let pick = null;
  for (const [name, w] of Object.entries(r.unifiedWindows ?? {})) {
    if (typeof w?.utilization === "number" && (!pick || w.utilization > pick.utilization)) pick = { name, ...w };
  }
  let used = typeof r.utilization === "number" ? r.utilization : pick?.utilization ?? null;
  if (used != null && used <= 1) used *= 100;
  const at = pick?.resetsAt ?? r.resetsAt;
  const resets = typeof at === "number" ? (at < 1e12 ? at * 1000 : at) : at ? Date.parse(at) : null;
  return { window: pick?.name ?? r.rateLimitType ?? null, used: used == null ? null : Math.round(used), resetsAt: resets || null, status: pick?.status ?? r.status ?? null };
}

/**
 * Runs one message. Calls `onSession(id)` as soon as Claude Code says which session it is and `onLimit(limit)` when
 * it reports your plan's limit. Resolves when it ends with { ok, sessionId, error, usage }.
 */
export function run({ bin, cwd, prompt, resumeId, fork = false, model = null, onSession, onLimit }) {
  const start = startArgs(bin, claudeArgs(resumeId, fork, model));
  const child = spawn(start.cmd, start.args, {
    cwd,
    stdio: ["pipe", "pipe", "pipe"],
    shell: start.shell,
    windowsHide: true,
    env: { ...process.env, FORCE_COLOR: "0" },
  });
  let sessionId = resumeId ?? null;
  let carry = "";
  let stderr = "";
  let result = null;
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    const parts = (carry + chunk).split("\n");
    carry = parts.pop() ?? "";
    for (const line of parts) {
      let e;
      try {
        e = JSON.parse(line);
      } catch {
        continue;
      }
      if (e.type === "system" && e.subtype === "init" && e.session_id) {
        sessionId = e.session_id;
        onSession?.(sessionId);
      }
      if (e.type === "rate_limit_event") {
        const l = readLimit(e);
        if (l) onLimit?.(l);
      }
      if (e.type === "result") {
        const u = e.usage ?? {};
        result = {
          ok: e.subtype === "success" && !e.is_error,
          text: e.result,
          sessionId: e.session_id ?? sessionId,
          usage: {
            tokens: (u.input_tokens ?? 0) + (u.output_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0),
            // What it would cost at API prices. On a Claude plan it's included in the subscription.
            cost: typeof e.total_cost_usd === "number" ? e.total_cost_usd : null,
            apiPrice: true,
          },
        };
      }
    }
  });
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (c) => (stderr = (stderr + c).slice(-4000)));
  child.stdin.on("error", () => {});
  child.stdin.end(prompt);

  let stopped = false;
  const done = new Promise((resolve) => {
    child.on("error", (err) => resolve({ ok: false, sessionId, error: `לא הצלחתי להפעיל את Claude Code: ${err.message}` }));
    child.on("close", (code) => {
      if (result) return resolve({ ok: result.ok, sessionId: result.sessionId, usage: result.usage, error: result.ok ? undefined : String(result.text ?? "Claude נעצר עם שגיאה.") });
      if (stopped) return resolve({ ok: false, sessionId, error: "נעצר." });
      const msg = stderr.trim().split("\n").slice(-3).join(" ").slice(0, 400);
      resolve({ ok: false, sessionId, error: msg || `Claude Code נסגר באופן לא צפוי (קוד ${code}).` });
    });
  });

  function stop() {
    if (child.exitCode !== null) return;
    stopped = true;
    if (WIN) {
      try {
        execFileSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      } catch {}
    } else child.kill("SIGINT");
    setTimeout(() => child.exitCode === null && child.kill("SIGKILL"), 4000).unref();
  }
  return { done, stop };
}

// ---- session logs ----

async function readSlice(file, start, length) {
  const fh = await open(file, "r");
  try {
    const buf = Buffer.alloc(length);
    const { bytesRead } = await fh.read(buf, 0, length, start);
    return buf.subarray(0, bytesRead).toString("utf8");
  } finally {
    await fh.close();
  }
}

/** A name for a session: Claude Code's own title for it, or the first thing you asked. */
async function sessionTitle(file, size) {
  try {
    const tail = await readSlice(file, Math.max(0, size - 400000), Math.min(size, 400000));
    const titles = [...tail.matchAll(/"type":"ai-title","aiTitle":"((?:[^"\\]|\\.)*)"/g)];
    if (titles.length) return JSON.parse(`"${titles[titles.length - 1][1]}"`);
    const head = await readSlice(file, 0, Math.min(size, 400000));
    for (const line of head.split("\n")) {
      if (!line.includes('"type":"user"')) continue;
      try {
        const e = JSON.parse(line);
        const c = e.message?.content;
        const t = typeof c === "string" ? c : Array.isArray(c) ? c.find((b) => b?.type === "text")?.text : "";
        if (t && t.startsWith(LITE_MARK)) return liteNoteText(t).slice(0, 70);
        if (t && !t.trim().startsWith("<") && !e.isMeta) return t.replace(/\s+/g, " ").trim().slice(0, 70);
      } catch {}
    }
  } catch {}
  return "A session";
}

/** How a session's log may spell this folder: as it is, as JSON writes it, and from the home folder ("~/..."). */
export function folderSpellings(root, home = os.homedir()) {
  const out = new Set([root, JSON.stringify(root).slice(1, -1)]);
  if (root.startsWith(home + path.sep)) out.add("~/" + root.slice(home.length + 1).split(path.sep).join("/"));
  return [...out];
}

/**
 * Whether a session started somewhere else has been working in this folder, from the recent part of its log: it
 * wrote a file in here, or its own steps name the folder again and again. One look inside doesn't count.
 * Returns the time of its last step in here, or null.
 */
export function workedIn(tail, root, home = os.homedir()) {
  const names = folderSpellings(root, home);
  let steps = 0;
  let wrote = false;
  let last = null;
  for (const line of tail.split("\n")) {
    if (!line.includes('"assistant"') || !names.some((n) => line.includes(n))) continue;
    let d;
    try {
      d = JSON.parse(line);
    } catch {
      continue;
    }
    if (d.type !== "assistant") continue;
    steps++;
    const t = Date.parse(d.timestamp);
    if (t && (!last || t > last)) last = t;
    for (const c of Array.isArray(d.message?.content) ? d.message.content : [])
      if (c.type === "tool_use" && /^(Write|Edit|MultiEdit|NotebookEdit)$/.test(c.name) && names.some((n) => String(c.input?.file_path ?? "").startsWith(n))) wrote = true;
  }
  return wrote || steps >= 8 ? last : null;
}

const ELSEWHERE_DAYS = 2;
const workedCache = new Map(); // log file -> { size, at: last step in this folder or null }
async function workedInFile(file, size, root) {
  const key = `${root}\n${file}`;
  const had = workedCache.get(key);
  if (had && had.size === size) return had.at;
  const tail = await readSlice(file, Math.max(0, size - 2_000_000), Math.min(size, 2_000_000)).catch(() => "");
  const at = workedIn(tail, root);
  workedCache.set(key, { size, at });
  return at;
}

/**
 * The sessions working on this folder, newest first: the ones started in it, ones started in a parent folder
 * (e.g. Claude opened on the client folder, editing the video folder inside it) that touched this folder lately,
 * and ones started anywhere else that have been working in it in the last two days (marked `elsewhere`).
 */
export async function listSessions(root, limit = 12) {
  const files = [];
  const seen = new Set();
  for (const folder of folderAndParents(root)) {
    const parent = folder !== root;
    const dir = path.join(claudeHome(), "projects", encodeProjectDir(folder));
    seen.add(path.basename(dir));
    for (const name of await readdir(dir).catch(() => [])) {
      if (!name.endsWith(".jsonl")) continue;
      const file = path.join(dir, name);
      const s = await stat(file).catch(() => null);
      if (!s || s.size === 0) continue;
      if (parent) {
        // Only if its recent part mentions this folder (it read, wrote or ran something in here).
        const tail = await readSlice(file, Math.max(0, s.size - 2_000_000), Math.min(s.size, 2_000_000)).catch(() => "");
        if (!tail.includes(root)) continue;
      }
      files.push({ agent: "claude", id: name.slice(0, -6), file, mtime: s.mtimeMs, size: s.size });
    }
  }
  const since = Date.now() - ELSEWHERE_DAYS * 86_400_000;
  const projects = path.join(claudeHome(), "projects");
  for (const d of await readdir(projects, { withFileTypes: true }).catch(() => [])) {
    if (!d.isDirectory() || seen.has(d.name)) continue;
    const dir = path.join(projects, d.name);
    for (const name of await readdir(dir).catch(() => [])) {
      if (!name.endsWith(".jsonl")) continue;
      const file = path.join(dir, name);
      const s = await stat(file).catch(() => null);
      if (!s || s.size === 0 || s.mtimeMs < since) continue;
      const at = await workedInFile(file, s.size, root);
      // Its place in the list is when it last worked in here, not when it last did anything.
      if (at) files.push({ agent: "claude", id: name.slice(0, -6), file, mtime: at, size: s.size, elsewhere: true });
    }
  }
  files.sort((a, b) => b.mtime - a.mtime);
  const top = files.slice(0, limit);
  for (const f of top) {
    foundIn.set(f.id, f.file);
    f.title = await sessionTitle(f.file, f.size);
  }
  return top.map(({ agent, id, title, mtime, elsewhere }) => ({ agent, id, title, mtime, elsewhere }));
}

/** Reads one session's log as it grows. The first read starts a few MB from the end on very long sessions. */
/** What `usage` on one of Claude's replies adds up to: everything it read to write that reply. */
export const usageContext = (u) => (u ? (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) : 0);

/**
 * How much the conversation holds by now, in tokens: what Claude read for its latest reply. Every step reads all of
 * it again, so a long conversation is a slow one. null when it can't be told.
 */
export async function contextSize(root, id) {
  const file = sessionFile(root, id);
  const s = await stat(file).catch(() => null);
  if (!s) return null;
  const len = Math.min(s.size, 600_000);
  const fh = await open(file, "r");
  try {
    const buf = Buffer.alloc(len);
    await fh.read(buf, 0, len, s.size - len);
    return lastContext(buf.toString("utf8"));
  } finally {
    await fh.close();
  }
}
export function lastContext(text) {
  const lines = text.split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].includes('"usage"')) continue;
    try {
      const row = JSON.parse(lines[i]);
      if (row.type === "assistant" && !row.isSidechain && row.message?.usage) return usageContext(row.message.usage) || null;
    } catch {}
  }
  return null;
}

export class Follower {
  constructor(root, id) {
    this.file = sessionFile(root, id);
    this.offset = -1;
    this.carry = Buffer.alloc(0);
  }
  async poll() {
    const s = await stat(this.file).catch(() => null);
    if (!s) return [];
    let dropFirst = false;
    if (this.offset < 0) {
      this.offset = Math.max(0, s.size - 4_000_000);
      dropFirst = this.offset > 0;
    }
    if (s.size < this.offset) this.offset = 0;
    if (s.size === this.offset) return [];
    const fh = await open(this.file, "r");
    const len = s.size - this.offset;
    const buf = Buffer.alloc(len);
    try {
      await fh.read(buf, 0, len, this.offset);
    } finally {
      await fh.close();
    }
    this.offset = s.size;
    let all = Buffer.concat([this.carry, buf]);
    if (dropFirst) all = all.subarray(all.indexOf(10) + 1);
    const cut = all.lastIndexOf(10);
    if (cut < 0) {
      this.carry = all;
      return [];
    }
    this.carry = all.subarray(cut + 1);
    const evs = [];
    for (const line of all.subarray(0, cut).toString("utf8").split("\n")) if (line.trim()) evs.push(...parseLine(line));
    return evs;
  }
}

// ---- the Claude desktop app's own chat for a session ----
// The app keeps one small record per chat (local_<id>.json) that names the Claude Code session it runs. Found, the
// window can offer "back to the chat": claude://code/continue?session=local_<id> opens that chat in the app.
/** Where the app may keep those records. On Windows it depends on how the app was installed, so each place is tried. */
export function appSessionsDirs(platform = process.platform, env = process.env, home = os.homedir()) {
  const P = platform === "win32" ? path.win32 : path.posix;
  if (platform === "darwin") return [P.join(home, "Library", "Application Support", "Claude", "claude-code-sessions")];
  if (platform !== "win32") return [P.join(env.XDG_CONFIG_HOME || P.join(home, ".config"), "Claude", "claude-code-sessions")];
  const roaming = env.APPDATA || P.join(home, "AppData", "Roaming");
  const local = env.LOCALAPPDATA || P.join(home, "AppData", "Local");
  return [
    P.join(roaming, "Claude", "claude-code-sessions"),
    P.join(local, "Claude", "claude-code-sessions"),
    // The Microsoft Store build keeps its "Roaming" folder inside its own package folder (found by name, see below).
    P.join(local, "Packages"),
  ];
}
const appChatCache = new Map(); // cliId -> { id: local id, title } (only hits are kept)
/**
 * The conversation this one was copied from, as Claude Code writes it at the top of the copy ("derived-from"):
 * the session it was forked or compacted from. Null when it wasn't copied from anything.
 */
export async function parentOf(cliId, home = claudeHome()) {
  if (!/^[A-Za-z0-9-]{8,64}$/.test(cliId ?? "")) return null;
  const root = path.join(home, "projects");
  for (const d of await readdir(root).catch(() => [])) {
    const file = path.join(root, d, `${cliId}.jsonl`);
    const head = await readSlice(file, 0, 64 * 1024).catch(() => null);
    if (head == null) continue;
    for (const line of head.split("\n").slice(0, 40)) {
      if (!line.includes('"derived-from"')) continue;
      try {
        const j = JSON.parse(line);
        const from = (j.sessions ?? []).filter((x) => x?.type === "claude_code_session" && x.id && x.id !== cliId && x.via !== "subprocess");
        const pick = from.find((x) => x.via === "fork") ?? from[0];
        if (pick) return pick.id;
      } catch {}
    }
    return null;
  }
  return null;
}

/**
 * The chat in the Claude app for a conversation. A conversation Live Cut continued as a copy isn't in the app, so
 * this goes back through what it was copied from to the chat it started as. `copy` says that happened.
 */
export async function appChatOrOrigin(cliId) {
  let id = cliId;
  for (let i = 0; i < 6 && id; i++) {
    const hit = await appChatFor(id);
    if (hit) return { ...hit, copy: i > 0 };
    id = await parentOf(id);
  }
  return null;
}

export async function appChatFor(cliId) {
  if (!cliId) return null;
  if (appChatCache.has(cliId)) return appChatCache.get(cliId);
  const files = [];
  async function walk(dir, depth) {
    for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
      const p = path.join(dir, e.name);
      if (e.isDirectory() && depth < 3) await walk(p, depth + 1);
      else if (e.isFile() && /^local_[A-Za-z0-9-]+\.json$/.test(e.name)) files.push(p);
    }
  }
  for (const dir of appSessionsDirs()) {
    if (path.basename(dir) !== "Packages") {
      await walk(dir, 0);
      continue;
    }
    for (const e of await readdir(dir, { withFileTypes: true }).catch(() => []))
      if (e.isDirectory() && /claude/i.test(e.name)) await walk(path.join(dir, e.name, "LocalCache", "Roaming", "Claude", "claude-code-sessions"), 0);
  }
  // Newest first: the chat you're in now was touched most recently.
  const withTime = await Promise.all(files.map(async (f) => ({ f, t: (await stat(f).catch(() => null))?.mtimeMs ?? 0 })));
  withTime.sort((a, b) => b.t - a.t);
  for (const { f } of withTime) {
    const text = await readFile(f, "utf8").catch(() => "");
    if (!text.includes(cliId)) continue;
    try {
      const j = JSON.parse(text);
      if (j.isArchived) continue;
      if (j.cliSessionId === cliId || j.lastAssistantCliSessionId === cliId) {
        const hit = { id: j.sessionId, title: typeof j.title === "string" ? j.title : "" };
        appChatCache.set(cliId, hit);
        return hit;
      }
    } catch {}
  }
  return null;
}
