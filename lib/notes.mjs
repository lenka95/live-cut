// Your notes: what you typed, the moment you paused on, and a picture of that exact frame. They're kept in
// <project>/.live-cut/ so they survive closing the window.
import { spawn } from "node:child_process";
import { mkdir, open, readFile, rename, writeFile, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { LITE_MARK } from "./transcript.mjs";
import { renderLine } from "./render.mjs";
import { editLine } from "./sound.mjs";
import { WIN, startArgs, killTree } from "./win.mjs";

export const NOTES_DIR = ".live-cut";

export function clock(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return "";
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

/** The message Claude gets for one or more notes. */
export const MEMORY_FILE = `${NOTES_DIR}/memory.md`;
const HANDOFF =
  `This conversation has grown long, which makes every step slow, so the user is moving to a new one. Write a handoff to ${MEMORY_FILE} so the new conversation can carry on without this one. Put in it, concretely: what the video is and who it's for; how the project is laid out and which files matter; the exact commands to build and check it, and anything that must run before the preview updates; the conventions and decisions made with the user (what they like, what they turned down); what was done lately; and what is still open. Keep it under 150 lines. Change nothing else in the project.`;

export function buildMessage(notes, { viewing, undone, frameCmd, memory } = {}) {
  const lines = [LITE_MARK];
  // A new conversation after a long one: the old one left a handoff.
  if (memory) lines.push(`This is a new conversation that carries on earlier work on this project. Before anything else, read ${MEMORY_FILE}: it's the handoff the previous conversation wrote${typeof memory === "string" ? ` on ${memory}` : ""}.`, "");
  // The user pressed "Undo this change" since the AI last heard from the window: its earlier edits are gone.
  if (undone) lines.push(undone, "");
  const one = notes.length === 1;
  notes.forEach((n, i) => {
    const head = one ? "" : `${i + 1}. `;
    if (n.handoff) {
      lines.push(head + HANDOFF);
      if (!one) lines.push("");
      return;
    }
    if (n.time != null) {
      const where = n.source === "live" ? `the live preview of ${n.entry}` : n.source;
      lines.push(`${head}At ${clock(n.time)} (${n.time.toFixed(2)} s) in ${where}, the user paused and wrote:`);
    } else lines.push(`${head}The user wrote:`);
    lines.push(n.text.trim());
    if (n.render) lines.push(renderLine(n.render));
    if (n.edit) lines.push(editLine(n.edit));
    for (const a of n.attach ?? []) {
      if (a.kind === "asset")
        lines.push(`They dragged the file ${a.path} into the video${a.at != null ? ` at ${a.at}s on the timeline` : ""}: it's already copied into the project there. Add it to the composition${a.at != null ? ` starting at ${a.at}s` : ""} the way their note says (as a clip with the right data-start, data-duration and track; sound as an <audio> clip). If the note doesn't say how, use the obvious way for that kind of file and say in one line what you did.`);
      else lines.push(`They attached ${a.path} as a reference: open it and look at it before changing anything.`);
    }
    if (n.region) {
      const { x, y, w, h, fw, fh } = n.region;
      const cx = (x + w / 2) / fw;
      const cy = (y + h / 2) / fh;
      const where = `${cy < 0.33 ? "top" : cy > 0.66 ? "bottom" : "middle"} ${cx < 0.33 ? "left" : cx > 0.66 ? "right" : "centre"}`.replace("middle centre", "centre");
      lines.push(`They circled what they mean: x ${x} to ${x + w}, y ${y} to ${y + h} of the ${fw}x${fh} frame (${where}). "This" or "here" means what's in that circle.`);
      if (n.inside?.length) lines.push(`Inside the circle, in the composition: ${n.inside.join("; ")}.`);
      if (n.code?.length) lines.push("Where that is in the code (start there):", ...n.code.map((c) => `- ${c.file}:${c.line}  ${c.text}`));
    }
    if (n.picture) lines.push(`A picture of that exact frame${n.region ? ", with their circle drawn on it in orange," : ""}: ${n.picture} (look at it before changing anything).`);
    else if (n.time != null && n.source === "live") lines.push(`(No picture came out. To see that moment, run: npx hyperframes snapshot --at ${n.time.toFixed(2)})`);
    if (!one) lines.push("");
  });
  lines.push(
    "",
    "The user is watching in Live Cut. It plays the HyperFrames composition straight from its files and reloads by itself whenever you save, so don't render the video to check a change. Render only when the user asks for it." +
      (viewing ? ` (They're looking at: ${viewing}.)` : ""),
  );
  // Every fix is a quick one: the user sees the result themselves. It checks its own work only with a reason, and says it.
  if (notes.some((n) => !n.render && !n.handoff))
    lines.push(
      "Answer in the language the user wrote their note in. " +
        "Make the change and stop. Don't take pictures or run checks to verify it: they see the result live and will say if it's off. Still run a build step if the preview needs one to update. " +
        "Check your own work only when there's a real reason (the change touches several scenes or files, a build step failed, or they asked you to check), and then say in one short line, in their language, that you checked and why.",
    );
  // The window's own hidden browser takes a frame in about a second; HyperFrames' snapshot takes many times longer.
  if (frameCmd) lines.push(`When you do need to look at a frame, run ${frameCmd} --at <seconds> (add --entry <file> for a composition other than index.html). It prints the picture's path in about a second. Use it instead of \`hyperframes snapshot\`, which is far slower here; fall back to snapshot only if it fails.`);
  return lines.join("\n").replace(/\n{3,}/g, "\n\n");
}

/**
 * Before / after: a finished change to a live preview that still stands, at a moment in the video, with a picture of
 * that moment from before the change.
 */
export function canCompare(n) {
  return !!n && (n.status === "done" || n.status === "unknown") && !n.undone && n.time != null && !!compareEntry(n) && !!(n.before || n.picture) && n.changed?.count !== 0;
}

/**
 * The composition whose frame is the "after" of a note: the one it was written on, or, for a note written on a
 * render, the composition that render was made from (`cmpEntry`).
 */
export const compareEntry = (n) => (n?.source === "live" ? n.entry : n?.cmpEntry) || null;

/** The composition a rendered video was made from: the one in the folder its `renders` folder is in. */
export function renderEntry(videoPath, entries) {
  const m = /^(.*?)(?:^|\/)renders\/[^/]+$/i.exec(String(videoPath ?? ""));
  if (!m || !entries?.length) return null;
  const own = `${m[1] ? m[1] + "/" : ""}index.html`;
  return entries.includes(own) ? own : m[1] ? null : entries[0];
}

/** The clean frame the window asked for while you circled (from /api/frame): only such a path is kept as "before". */
export const cleanFrame = (p) => (typeof p === "string" && /^\.live-cut\/frames\/f[a-z0-9]{1,24}\.png$/.test(p) ? p : null);

/** Is this file really a PNG or JPEG? (Older versions saved a macOS helper file instead of the frame on some drives.) */
export async function isPicture(file) {
  let fh;
  try {
    fh = await open(file, "r");
    const { buffer, bytesRead } = await fh.read(Buffer.alloc(4), 0, 4, 0);
    if (bytesRead < 4) return false;
    return buffer.readUInt32BE(0) === 0x89504e47 || (buffer[0] === 0xff && buffer[1] === 0xd8);
  } catch {
    return false;
  } finally {
    await fh?.close().catch(() => {});
  }
}

export async function loadNotes(root) {
  try {
    return JSON.parse(await readFile(path.join(root, NOTES_DIR, "notes.json"), "utf8"));
  } catch {
    return [];
  }
}

export async function saveNotes(root, notes) {
  const dir = path.join(root, NOTES_DIR);
  await mkdir(dir, { recursive: true });
  // Keep the folder out of git without touching the project's own .gitignore.
  await writeFile(path.join(dir, ".gitignore"), "*\n").catch(() => {});
  await writeFile(path.join(dir, "notes.json"), JSON.stringify(notes.slice(-300), null, 1));
}

/** A picture the window took of a video file's frame (a data: URL), saved as a PNG. */
export async function savePicture(root, id, dataUrl) {
  const m = /^data:image\/(png|jpeg);base64,(.+)$/.exec(String(dataUrl ?? ""));
  if (!m) return null;
  const dir = path.join(root, NOTES_DIR, "frames");
  await mkdir(dir, { recursive: true });
  const name = `${id}.${m[1] === "jpeg" ? "jpg" : "png"}`;
  await writeFile(path.join(dir, name), Buffer.from(m[2], "base64"));
  return `${NOTES_DIR}/frames/${name}`;
}

/**
 * The exact frame of a HyperFrames composition, taken the way HyperFrames itself does (`hyperframes snapshot`), so
 * it's what the render will show. Takes a few seconds. Resolves to the picture's path in the project, or null.
 */
export async function snapshotFrame(root, entryRel, time, id, version, signal) {
  if (signal?.aborted) return null;
  const entryDir = path.join(root, ...path.dirname(entryRel).split("/").filter((s) => s !== "."));
  const tmp = path.join(root, NOTES_DIR, "frames", `tmp-${id}`);
  await mkdir(tmp, { recursive: true });
  const pkg = version ? `hyperframes@${version}` : "hyperframes";
  const args = ["--yes", pkg, "snapshot", entryDir, "--at", time.toFixed(3), "--no-end", "--keep", "-o", tmp];
  const ok = await new Promise((resolve) => {
    // On Windows npx is a .cmd, read by cmd.exe: the folders are quoted, or one with a space in its name breaks it.
    const start = startArgs(WIN ? "npx.cmd" : "npx", args);
    const child = spawn(start.cmd, start.args, { cwd: entryDir, stdio: "ignore", shell: start.shell, windowsHide: true });
    const timer = setTimeout(() => {
      killTree(child);
      resolve(false);
    }, 120000);
    // Given up on (a newer frame is wanted, or the files are about to change): stop working on it.
    signal?.addEventListener("abort", () => (killTree(child), resolve(false)), { once: true });
    child.on("error", () => (clearTimeout(timer), resolve(false)));
    child.on("close", (code) => (clearTimeout(timer), resolve(code === 0)));
  });
  try {
    // On ExFAT and network drives macOS adds a "._name.png" helper file next to each picture: not the picture.
    const png = (await readdir(tmp)).find((f) => f.endsWith(".png") && !f.startsWith("._"));
    if (!ok || !png) return null;
    const dest = path.join(root, NOTES_DIR, "frames", `${id}.png`);
    await rename(path.join(tmp, png), dest);
    return `${NOTES_DIR}/frames/${id}.png`;
  } catch {
    return null;
  } finally {
    await rm(tmp, { recursive: true, force: true }).catch(() => {});
  }
}
