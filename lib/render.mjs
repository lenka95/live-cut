// The render settings picked in the window's "Render" panel: checked here, and turned into the exact
// `hyperframes render` flags the AI is asked to use.

const QUALITY = ["draft", "normal", "delivery"];
const FORMAT = ["mp4", "mov", "gif", "mp3", "wav"];
/** Sound only: the video is rendered just to take its sound out. */
// Into its own hidden file, so the only video the AI is told to delete afterwards is one nobody wanted. (Before,
// it deleted "the video you just rendered", and once that was a real render of the same name.)
export const SOUND_TMP = "renders/.live-cut-sound.mp4";
export const soundOnly = (r) => r?.format === "mp3" || r?.format === "wav";
const FPS = [24, 25, 30, 50, 60];

/** What the window sent, kept only if it makes sense. Returns null when nothing was picked. */
export function renderChoice(raw, { entries = [], outDir = null } = {}) {
  if (!raw || typeof raw !== "object") return null;
  const r = {
    quality: QUALITY.includes(raw.quality) ? raw.quality : "normal",
    size: raw.size === "4k" ? "4k" : "project",
    format: FORMAT.includes(raw.format) ? raw.format : "mp4",
    fps: FPS.includes(raw.fps) ? raw.fps : null,
  };
  if (Number.isFinite(raw.start) && Number.isFinite(raw.end) && raw.start >= 0 && raw.end > raw.start) {
    r.start = Math.round(raw.start * 100) / 100;
    r.end = Math.round(raw.end * 100) / 100;
  }
  if (typeof raw.entry === "string" && entries.includes(raw.entry) && raw.entry !== "index.html") r.entry = raw.entry;
  // The folder for a copy of the result is never taken from the window: only the one picked in the system's chooser.
  if (raw.out && outDir) r.out = outDir;
  return r;
}

/** The flags for `npx hyperframes render`, in a fixed order. */
export function renderFlags(r) {
  const f = [];
  if (r.entry) f.push("-c", JSON.stringify(r.entry));
  // For the sound alone the picture doesn't matter, so the fastest render will do.
  if (soundOnly(r)) {
    f.push("--quality", "draft");
    if (r.start != null) f.push("--start", String(r.start), "--end", String(r.end));
    f.push("-o", SOUND_TMP);
    return f.join(" ");
  }
  if (r.quality === "draft") f.push("--quality", "draft");
  if (r.quality === "delivery") f.push("--quality", "delivery");
  if (r.size === "4k") f.push("--resolution", "4k");
  if (r.start != null) f.push("--start", String(r.start), "--end", String(r.end));
  // ProRes HQ: what an editor wants. The default (4444) is several times bigger and only matters for transparency.
  if (r.format === "mov") f.push("--format", "mov", "--prores-profile", "hq");
  if (r.format === "gif") f.push("--format", "gif");
  if (r.fps) f.push("--fps", String(r.fps));
  return f.join(" ");
}

/** The line added to the AI's message for a render request. */
export function renderLine(r) {
  return renderAsk(r) + (r.out ? ` Leave the result in the project's renders folder as usual: Live Cut copies it to ${JSON.stringify(r.out)} by itself when it's done, and you can tell them it will be there too.` : "");
}
function renderAsk(r) {
  const flags = renderFlags(r);
  if (soundOnly(r)) {
    const codec = r.format === "wav" ? "-c:a pcm_s16le -ar 48000" : "-c:a libmp3lame -b:a 320k";
    return (
      `They asked in Live Cut for the sound only, as a ${r.format.toUpperCase()} file` +
      (r.start != null ? ` (just the part from ${r.start}s to ${r.end}s)` : "") +
      `. Render with: npx hyperframes render ${flags}. Then take the sound out of that video with ffmpeg ` +
      `(-vn ${codec}) into a new .${r.format} file in the renders folder, named the way HyperFrames names renders (<project>_<YYYY-MM-DD>_<HH-MM-SS>.${r.format}, the time now) so it never replaces another file. ` +
      `Then delete ${SOUND_TMP} and nothing else: leave every other video in renders alone. ` +
      "Tell them the file's path. If the video has no sound at all, say so instead of making an empty file. " +
      "If this project has its own build or render steps, keep them."
    );
  }
  return (
    `They picked these render settings in Live Cut: npx hyperframes render${flags ? " " + flags : ""}` +
    (flags ? "" : " (all defaults)") +
    ". Render now with exactly these settings. If this project has its own build or render steps, keep them and apply the same settings."
  );
}
