// The render settings picked in the window's "Render" panel: checked here, and turned into the exact
// `hyperframes render` flags the AI is asked to use.

const QUALITY = ["draft", "normal", "delivery"];
const FORMAT = ["mp4", "mov", "gif"];
const FPS = [24, 25, 30, 50, 60];

/** What the window sent, kept only if it makes sense. Returns null when nothing was picked. */
export function renderChoice(raw, { entries = [] } = {}) {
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
  return r;
}

/** The flags for `npx hyperframes render`, in a fixed order. */
export function renderFlags(r) {
  const f = [];
  if (r.entry) f.push("-c", JSON.stringify(r.entry));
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
  const flags = renderFlags(r);
  return (
    `They picked these render settings in Live Cut: npx hyperframes render${flags ? " " + flags : ""}` +
    (flags ? "" : " (all defaults)") +
    ". Render now with exactly these settings. If this project has its own build or render steps, keep them and apply the same settings."
  );
}
