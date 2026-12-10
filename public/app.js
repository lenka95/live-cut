// Live Cut: the window. Plain JavaScript, no build step.
import { summarize } from "/lib/transcript.mjs";

const $ = (id) => document.getElementById(id);
const TOKEN = document.querySelector('meta[name="lite-token"]').content;

// The tool makes a new key each time it starts, so a window left open from before a restart holds an old one and
// is refused. It reloads itself to get the new key (once: if that doesn't help, the error is shown instead), and
// keeps what was typed in the note box.
function reloadForNewKey() {
  const last = Number(sessionStorage.getItem("lc-reloaded")) || 0;
  if (Date.now() - last < 8000) return false;
  sessionStorage.setItem("lc-reloaded", String(Date.now()));
  const draft = document.getElementById("input")?.value;
  if (draft) sessionStorage.setItem("lc-draft", draft);
  location.reload();
  return true;
}
async function api(path, body) {
  const r = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: { "x-lite-token": TOKEN, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 403 && reloadForNewKey()) return new Promise(() => {}); // the page is reloading
  // The page is newer than the tool behind it: it was updated while this window stayed open.
  if (r.status === 404) {
    const j = await r.json().catch(() => ({}));
    return j.error && j.error !== "לא מוכר." ? j : { error: "החלון הזה רץ על גרסה ישנה של Live Cut. סגרו אותו ופתחו מחדש (כתבו ל-Claude ״פתח את Live Cut״)." };
  }
  return r.json().catch(() => ({ error: "אין תשובה מהכלי. הוא עדיין פועל?" }));
}

// ---- icons (simple line icons) ----
const svg = (d, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const ICON = {
  play: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>`,
  back: svg('<path d="M15 6l-6 6 6 6"/>'),
  fwd: svg('<path d="M9 6l6 6-6 6"/>'),
  zoom: svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M20 20l-4.6-4.6M10.5 8v5M8 10.5h5"/>'),
  full: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  unfull: svg('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'),
  reload: svg('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>'),
  sound: svg('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/>'),
  mute: svg('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>'),
  run: svg('<path d="M4 17l6-5-6-5"/><path d="M12 19h8"/>'),
  write: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
  read: svg('<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/><path d="M9 13h6M9 17h6"/>'),
  look: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>'),
  skill: svg('<path d="M12 3l2.6 5.6L20 9.3l-4 4.1.9 5.6L12 16.4 7.1 19l.9-5.6-4-4.1 5.4-.7z"/>'),
  helper: svg('<circle cx="9" cy="8" r="3.5"/><path d="M3 20c.8-3.5 3.2-5.5 6-5.5s5.2 2 6 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.7.8 2.8 2.6 3.2 5.2"/>'),
  plan: svg('<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>'),
  render: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  clip: svg('<path d="M20 11.5l-7.8 7.8a5 5 0 0 1-7.1-7.1l8.3-8.3a3.3 3.3 0 0 1 4.7 4.7l-8.3 8.3a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6"/>'),
  folder: svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  wait: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  undo: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
  compare: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 2.5v19"/><path d="M8.5 10.5L6.5 12l2 1.5M15.5 10.5l2 1.5-2 1.5"/>'),
  side: svg('<rect x="3" y="5" width="8" height="14" rx="1.5"/><rect x="13" y="5" width="8" height="14" rx="1.5"/>'),
  guides: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><rect x="6.5" y="8.2" width="11" height="7.6" rx="0.8" stroke-dasharray="2 2"/>'),
  bell: svg('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'),
  panel: svg('<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M9 4.5v15"/>'),
  bellOff: svg('<path d="M6 16V11a6 6 0 0 1 9.5-4.9M18 11v5l1.5 2H8"/><path d="M10 20.5a2 2 0 0 0 4 0"/><path d="M4 4l16 16"/>'),
  help: svg('<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.6 2.3c-.8.5-1.2 1-1.2 1.9"/><path d="M12 16.6v.1"/>'),
  prevFix: svg('<path d="M13 6l-6 6 6 6"/><path d="M18 6v12"/>'),
  nextFix: svg('<path d="M11 6l6 6-6 6"/><path d="M6 6v12"/>'),
  range: svg('<path d="M17 3l3 3-3 3"/><path d="M4 11V9a3 3 0 0 1 3-3h13"/><path d="M7 21l-3-3 3-3"/><path d="M20 13v2a3 3 0 0 1-3 3H4"/>'),
  trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
};

// ---- state ----
const S = {
  outside: { busy: false, files: [] },
  folder: "", entries: [], entryInfo: {}, videos: [], sessions: [],
  session: { id: null, title: "", events: [], lastTs: null, pinned: false },
  run: { active: null, last: null, claude: true },
  notes: [],
  source: null, // { type: "live", entry } or { type: "file", path }
  frame: null, video: null, ready: false,
  t: 0, dur: 0, fps: 30, w: 1920, h: 1080, playing: false, muted: false,
  scenes: [], clips: [],
  attach: true, waiting: false,
  expanded: new Set(),
  settings: { agent: "claude", model: null, models: [], agents: {} },
};

// ---- which AI ----
const AI_NAMES = { claude: "Claude", opencode: "OpenCode" };
const aiKey = () => S.session.agent ?? S.run.active?.agent ?? S.settings.agent ?? "claude";
const aiName = () => AI_NAMES[aiKey()] ?? "ה-AI";
const modelInfo = (id) => S.settings.models.find((m) => m.id === id);
function fmtTokens(n) {
  if (!n) return "0";
  if (n < 1000) return String(n);
  if (n < 1e6) return `${(n / 1000).toFixed(n < 10000 ? 1 : 0)}k`;
  return `${(n / 1e6).toFixed(2)}M`;
}
function fmtCost(c) {
  if (c == null) return "";
  if (c === 0) return "$0.00";
  if (c < 0.01) return "<$0.01";
  return `$${c.toFixed(2)}`;
}

// ---- helpers ----
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const isImage = (name) => /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(name);
const encPath = (p) => p.split("/").map(encodeURIComponent).join("/");
function fmt(t) {
  if (!Number.isFinite(t)) t = 0;
  const m = Math.floor(t / 60);
  return `${m}:${(t - m * 60).toFixed(1).padStart(4, "0")}`;
}
function since(ms) {
  if (ms == null || ms < 0) ms = 0;
  const s = Math.floor(ms / 1000);
  if (s < 60) return `0:${String(s).padStart(2, "0")}`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}:${String(s % 60).padStart(2, "0")}`;
  return `${Math.floor(m / 60)} שע׳ ${m % 60} דק׳`;
}
function ago(ms) {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return "עכשיו";
  if (s < 3600) return `לפני ${Math.floor(s / 60)} דק׳`;
  if (s < 86400) return `לפני ${Math.floor(s / 3600)} שע׳`;
  return new Date(ms).toLocaleDateString("he-IL");
}
const base = (p) => String(p).split("/").pop();
// Any text with Hebrew in it reads right to left, so its ? and ! land at the end of the sentence (on the left), even
// when it starts with an English word ("Claude, תגדיל את זה?"). Text with no Hebrew at all reads left to right.
const HEB = /[\u0590-\u05FF]/;
const dirOf = (t) => (HEB.test(String(t ?? "")) ? "rtl" : "ltr");
// `action` can also be a list of [label, onClick] pairs, for more than one button.
function toast(text, action, onAction, ms) {
  const el = $("toast");
  const acts = Array.isArray(action) ? action : action ? [[action, onAction]] : [];
  el.innerHTML = `<span>${esc(text)}</span>` + acts.map(([l]) => `<button class="btn sm">${esc(l)}</button>`).join("");
  el.classList.add("show");
  el.querySelectorAll("button").forEach((b, i) => (b.onclick = () => (acts[i][1](), el.classList.remove("show"))));
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), ms ?? (acts.length ? 9000 : 3500));
}
function flash(text) {
  const el = $("flash");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(flash.timer);
  flash.timer = setTimeout(() => el.classList.remove("show"), 2200);
}

// ======================================================================
// The player: a HyperFrames composition played live from its files, or a video file
// ======================================================================
function control(action, extra = {}) {
  S.frame?.contentWindow?.postMessage({ source: "hf-parent", type: "control", action, ...extra }, "*");
}

function mountSource({ keepTime = true } = {}) {
  const v = $("viewer");
  v.querySelectorAll("iframe, video").forEach((n) => n.remove());
  S.frame = S.video = null;
  S.ready = false;
  S.playing = false;
  if (!keepTime) S.t = 0;
  // Where to be once the new page is ready (it starts at 0 and says so before it can seek).
  S.restoreT = S.t;
  if (!S.source) {
    $("empty").innerHTML = `<div><b>אין עדיין מה להציג</b>כש-Claude יוצר סרטון HyperFrames או מרנדר סרטון בתיקייה הזאת, הוא יופיע כאן לבד.</div>`;
    S.dur = 0;
    renderSources();
    renderTimeline();
    renderTransport();
    renderComposer();
    return;
  }
  $("empty").innerHTML = "";
  if (S.source.type === "live") {
    const info = S.entryInfo[S.source.entry] ?? {};
    S.w = info.width ?? 1920;
    S.h = info.height ?? 1080;
    S.dur = info.duration ?? S.dur;
    if (info.fps) S.fps = info.fps;
    const f = document.createElement("iframe");
    f.allow = "autoplay; fullscreen";
    f.title = "תצוגה חיה";
    f.src = `/p/${encPath(S.source.entry)}?live=1&v=${Date.now()}`;
    v.appendChild(f);
    S.frame = f;
    fit();
  } else {
    S.scenes = [];
    S.clips = [];
    const el = document.createElement("video");
    el.src = `/p/${encPath(S.source.path)}`;
    el.preload = "auto";
    el.playsInline = true;
    el.muted = S.muted;
    el.addEventListener("loadedmetadata", () => {
      S.dur = el.duration;
      S.w = el.videoWidth;
      S.h = el.videoHeight;
      fit();
      if (S.t) el.currentTime = Math.min(S.t, el.duration - 0.01);
      renderTimeline();
      renderTime();
    });
    el.playbackRate = S.speed;
    el.addEventListener("timeupdate", () => checkRange(false));
    el.addEventListener("ended", () => checkRange(true));
    el.addEventListener("play", () => ((S.playing = true), renderTransport(), renderComposer(), loop()));
    el.addEventListener("pause", () => ((S.playing = false), renderTransport(), renderComposer()));
    el.addEventListener("seeked", () => ((S.t = el.currentTime), renderPlayhead(), renderTime(), renderComposer()));
    v.appendChild(el);
    S.video = el;
  }
  renderSources();
  renderTimeline();
  renderTransport();
  renderComposer();
}

function loop() {
  if (!S.video || !S.playing) return;
  S.t = S.video.currentTime;
  renderPlayhead();
  renderTime();
  renderAtTag();
  requestAnimationFrame(loop);
}

function fit() {
  const r = pictureRect();
  if (S.frame) {
    S.frame.style.width = `${S.w}px`;
    S.frame.style.height = `${S.h}px`;
    S.frame.style.transform = `translate(${r.x}px, ${r.y}px) scale(${r.w / S.w})`;
  }
  // A video file fills the viewer by itself; zoomed in, it's placed like the picture.
  if (S.video) Object.assign(S.video.style, S.zoom.z > 1 ? { inset: "auto", left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` } : { inset: "", left: "", top: "", width: "", height: "" });
  layoutMarks();
}
new ResizeObserver(fit).observe($("viewer"));
// Which layer names fit depends on the timeline's width.
let tlWidth = 0;
new ResizeObserver(() => {
  const w = $("tlArea").clientWidth;
  if (Math.abs(w - tlWidth) > 20) (tlWidth = w), renderTimeline();
}).observe($("tlArea"));

window.addEventListener("message", (ev) => {
  if (!S.frame || ev.source !== S.frame.contentWindow) return;
  const d = ev.data;
  if (!d || d.source !== "hf-preview") return;
  if (d.type === "ready") {
    S.ready = true;
    const t = S.restoreT ?? S.t;
    control("set-muted", { muted: S.muted });
    control("set-playback-rate", { playbackRate: S.speed });
    control("seek", { timeSeconds: t });
    S.t = t;
    setTimeout(() => (S.restoreT = null), 400);
  } else if (d.type === "timeline") {
    if (d.durationSeconds > 0) S.dur = d.durationSeconds;
    if (d.fps > 0) S.fps = d.fps;
    S.scenes = Array.isArray(d.scenes) ? d.scenes : [];
    S.clips = Array.isArray(d.clips) ? d.clips : [];
    if (d.compositionWidth && d.compositionHeight && (d.compositionWidth !== S.w || d.compositionHeight !== S.h)) {
      S.w = d.compositionWidth;
      S.h = d.compositionHeight;
      fit();
    }
    renderTimeline();
    renderTime();
  } else if (d.type === "state") {
    if (typeof d.currentTime === "number" && !S.dragging && S.restoreT == null) S.t = d.currentTime;
    const was = S.playing;
    S.playing = !!d.isPlaying;
    checkRange(!!d.ended);
    renderPlayhead();
    renderTime();
    renderAtTag();
    if (was !== S.playing) {
      renderTransport();
      renderComposer();
    }
  } else if (d.type === "media-autoplay-blocked") {
    flash("לחצו שוב על נגן כדי לשמוע את הסאונד");
  }
});

function play() {
  closeCompare();
  clearMarks();
  // With a loop set, playing always happens inside it.
  const r = S.range?.b != null ? S.range : null;
  if (r && (S.t < r.a - 0.02 || S.t >= r.b - 0.05)) {
    S.t = r.a;
    if (S.video) S.video.currentTime = r.a;
    else control("seek", { timeSeconds: r.a });
  }
  if (S.video) {
    if (S.video.ended) S.video.currentTime = r ? r.a : 0;
    void S.video.play();
  } else if (S.frame && S.ready) {
    if (!r && S.dur && S.t >= S.dur - 0.05) control("seek", { timeSeconds: 0 });
    control("play");
  }
}
function pause() {
  if (S.video) S.video.pause();
  else if (S.frame) control("pause");
  S.playing = false;
  renderTransport();
  renderComposer();
}
function seek(t, mode = "commit") {
  t = Math.max(0, Math.min(S.dur || 0, t));
  // A circle belongs to the frame it was drawn on.
  if (S.marks.length && S.marksAt != null && Math.abs(t - S.marksAt) > 0.0005) clearMarks();
  S.t = t;
  if (S.video) S.video.currentTime = t;
  else if (S.frame) control("seek", { timeSeconds: t, seekMode: mode });
  renderPlayhead();
  renderTime();
  renderAtTag();
}
const step = (frames) => (pause(), seek(Math.round((S.t + frames / S.fps) * S.fps) / S.fps));

// Claude saved something: play the new version from the same moment.
let reloadTimer = null;
let lastReload = 0;
function onFilesChanged(files, restored = false) {
  S.filesVersion++;
  // The folder's own change notice for an undo arrives just after ours: it's still the undo.
  if (restored) S.restoredAt = Date.now();
  else restored = Date.now() - (S.restoredAt ?? 0) < 3000;
  if (!S.source || S.source.type !== "live") return;
  const dir = S.source.entry.includes("/") ? S.source.entry.slice(0, S.source.entry.lastIndexOf("/") + 1) : "";
  const mine = files.filter((f) => f.startsWith(dir) && !/\.(mp4|mov|webm|m4v)$/i.test(f));
  if (!mine.length) return;
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => {
    lastReload = Date.now();
    mountSource();
    flash(`${restored ? "חזר לגרסה הקודמת" : "עודכן"}: ${mine.slice(0, 2).map(base).join(", ")}${mine.length > 2 ? ` ועוד ${mine.length - 2}` : ""}`);
  }, Math.max(250, 1200 - (Date.now() - lastReload)));
}


// ======================================================================
// Circling: draw on the paused frame to show exactly what you mean
// ======================================================================
const marksCanvas = document.createElement("canvas");
marksCanvas.id = "marks";
$("viewer").appendChild(marksCanvas);
const markTools = document.createElement("div");
markTools.id = "markTools";
markTools.className = "mark-tools";
$("viewer").appendChild(markTools);
// A small remove button on each circle, so one can go without the others.
const markX = document.createElement("div");
markX.id = "markX";
markX.className = "mark-x";
$("viewer").appendChild(markX);
Object.assign(S, { marks: [], marksAt: null, marksSent: false, filesVersion: 0 });

// Safe-area guides over the picture: what Instagram covers on a vertical video, title / action safe on a wide one,
// and a rule-of-thirds grid. Only drawn in the window: never in the video, nor in the pictures the AI gets.
// 0 = off, 1 = safe areas, 2 = safe areas and thirds.
S.guides = Number(localStorage.getItem("lc-guides")) || 0;
const guidesEl = document.createElement("div");
guidesEl.id = "guides";
$("viewer").appendChild(guidesEl);
function renderGuides() {
  const g = S.guides;
  const btn = $("guidesBtn");
  btn.innerHTML = ICON.guides;
  btn.classList.toggle("on", g > 0);
  btn.title = g === 0 ? "קווי בטיחות (G)" : g === 1 ? "להוסיף רשת שלישים (G)" : "לכבות את קווי הבטיחות (G)";
  guidesEl.hidden = !g;
  if (!g) return void (guidesEl.innerHTML = "");
  const r = pictureRect();
  Object.assign(guidesEl.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
  const box = (cls, st, label = "") => `<i class="${cls}" style="${st}">${label ? `<b>${label}</b>` : ""}</i>`;
  let html = "";
  if (S.h > S.w) {
    // Vertical (Reels, Stories): the top 14%, the bottom 35% and 6% on each side get covered; the buttons run up the right.
    html +=
      box("gz", "top:0;left:0;right:0;height:14%", "מוסתר באינסטגרם") +
      box("gz", "bottom:0;left:0;right:0;height:35%", "כיתוב וכפתורים של אינסטגרם") +
      box("gz", "top:14%;bottom:35%;left:0;width:6%") +
      box("gz", "top:14%;bottom:58%;right:0;width:6%") +
      box("gz", "top:42%;bottom:35%;right:0;width:16%") +
      box("gsafe", "top:14%;bottom:35%;left:6%;right:6%");
  } else {
    html += box("gline", "inset:3.5%", "action safe 93%") + box("gline title", "inset:5%", "title safe 90%");
  }
  if (g === 2) html += box("gthird", "left:33.333%;top:0;bottom:0;width:0") + box("gthird", "left:66.666%;top:0;bottom:0;width:0") + box("gthird", "top:33.333%;left:0;right:0;height:0") + box("gthird", "top:66.666%;left:0;right:0;height:0");
  guidesEl.innerHTML = html;
}
function cycleGuides() {
  S.guides = (S.guides + 1) % 3;
  localStorage.setItem("lc-guides", String(S.guides));
  renderGuides();
  flash(S.guides === 0 ? "קווי הבטיחות כבויים" : S.guides === 1 ? (S.h > S.w ? "קווי בטיחות: מה שאינסטגרם מכסה" : "קווי בטיחות: title safe ו-action safe") : "קווי בטיחות ורשת שלישים");
}
$("guidesBtn").addEventListener("click", cycleGuides);
let stroke = null;

// Where the picture sits inside the viewer (it's letterboxed to keep its shape).
function pictureRect() {
  const box = $("viewer").getBoundingClientRect();
  const z = S.zoom.z;
  const s = (Math.min(box.width / S.w, box.height / S.h) || 1) * z;
  const w = S.w * s;
  const h = S.h * s;
  // Zoomed in, the point being looked at sits in the middle, and the picture never leaves an empty edge.
  const place = (size, room, c) => (size <= room ? (room - size) / 2 : Math.min(0, Math.max(room - size, room / 2 - c * size)));
  return { x: place(w, box.width, S.zoom.cx), y: place(h, box.height, S.zoom.cy), w, h };
}

// ---- zoom: a closer look at the frame. The button and Z step through the sizes; the mouse wheel or a pinch zooms
// toward the pointer, and two fingers on the trackpad (or Shift + wheel) move around. Circles are drawn on the zoomed picture as usual. ----
const ZOOMS = [1, 1.5, 2, 3];
S.zoom = { z: 1, cx: 0.5, cy: 0.5 };
function renderZoom() {
  const b = $("zoomBtn");
  const on = S.zoom.z > 1;
  b.classList.toggle("on", on);
  b.innerHTML = ICON.zoom + (on ? `<span class="zoom-x" dir="ltr">${Math.round(S.zoom.z * 100)}%</span>` : "");
  b.title = on ? "זום (Z). גלגלת העכבר מקרבת ומרחיקה" : "זום על התמונה (Z, או גלגלת העכבר)";
  $("viewer").classList.toggle("zoomed", on);
}
function setZoom(z, cx = S.zoom.cx, cy = S.zoom.cy) {
  const clamp = (v) => Math.min(1, Math.max(0, v));
  S.zoom = { z: Math.min(4, Math.max(1, z)), cx: clamp(cx), cy: clamp(cy) };
  if (S.zoom.z === 1) Object.assign(S.zoom, { cx: 0.5, cy: 0.5 });
  renderZoom();
  fit();
}
function cycleZoom() {
  const next = ZOOMS.find((z) => z > S.zoom.z + 0.01) ?? 1;
  setZoom(next);
  flash(next === 1 ? "זום כבוי" : `זום ${Math.round(next * 100)}%`);
}
$("zoomBtn").addEventListener("click", cycleZoom);
renderZoom();
$("viewer").addEventListener(
  "wheel",
  (e) => {
    if (!S.source) return;
    // A mouse wheel turns in whole notches and only up or down; a trackpad scrolls smoothly, in any direction.
    const mouse = e.deltaMode !== 0 || (e.deltaX === 0 && Math.abs(e.wheelDeltaY ?? 0) >= 120 && (e.wheelDeltaY ?? 0) % 120 === 0);
    const pinch = e.ctrlKey || e.metaKey || (mouse && !e.shiftKey);
    if (!pinch && S.zoom.z === 1) return;
    e.preventDefault();
    const r = pictureRect();
    if (pinch) {
      // Toward the pointer: the spot under it stays under it.
      const box = $("viewer").getBoundingClientRect();
      const px = (e.clientX - box.left - r.x) / r.w;
      const py = (e.clientY - box.top - r.y) / r.h;
      const z = Math.min(4, Math.max(1, S.zoom.z * (mouse && !e.ctrlKey ? (e.deltaY < 0 ? 1.15 : 1 / 1.15) : Math.exp(-e.deltaY * 0.01))));
      const k = S.zoom.z / z;
      setZoom(z, px + (S.zoom.cx - px) * k, py + (S.zoom.cy - py) * k);
    } else setZoom(S.zoom.z, S.zoom.cx + e.deltaX / r.w, S.zoom.cy + e.deltaY / r.h);
  },
  { passive: false },
);
function layoutMarks() {
  const r = pictureRect();
  const dpr = window.devicePixelRatio || 1;
  Object.assign(marksCanvas.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
  marksCanvas.width = Math.max(1, Math.round(r.w * dpr));
  marksCanvas.height = Math.max(1, Math.round(r.h * dpr));
  drawMarks();
  renderGuides();
}
/** Draws circles (lists of [x, y] from 0 to 1 across the picture) at any size: on screen, and on the picture sent. */
function paintStrokes(ctx, strokes, w, h, dim = false) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const lw = Math.max(3, w * 0.0045);
  for (const pts of strokes) {
    if (pts.length < 2) continue;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h)));
    ctx.setLineDash(dim ? [lw * 2.4, lw * 1.8] : []);
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    ctx.lineWidth = lw * 1.9;
    ctx.stroke();
    ctx.strokeStyle = dim ? "rgba(255,90,54,0.8)" : "#ff5a36";
    ctx.lineWidth = lw;
    ctx.stroke();
  }
  ctx.setLineDash([]);
}
function drawMarks() {
  const ctx = marksCanvas.getContext("2d");
  ctx.clearRect(0, 0, marksCanvas.width, marksCanvas.height);
  paintStrokes(ctx, stroke ? [...S.marks, stroke] : S.marks, marksCanvas.width, marksCanvas.height, S.marksSent);
  const v = $("viewer");
  v.classList.toggle("has-source", !!S.source && S.dur > 0);
  v.classList.toggle("can-draw", !!S.source && S.dur > 0 && !S.playing);
  renderMarkTools();
}
const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘Z" : "Ctrl+Z";
function renderMarkTools() {
  renderMarkX();
  if (!S.source || !S.dur || S.playing) return void (markTools.innerHTML = "");
  const n = S.marks.length;
  if (!n) return void (markTools.innerHTML = `<span>ציירו על התמונה כדי לסמן למה הכוונה</span>`);
  markTools.innerHTML = S.marksSent
    ? `<span class="dotm"></span><span>העיגול שנשלח עם ההערה</span><button type="button" class="btn sm" id="clearMarks">הסתר</button>`
    : `<span class="dotm"></span><span>${n === 1 ? "עיגול אחד" : `${n} עיגולים`}. עכשיו כתבו מה לשנות</span>` +
      `<button type="button" class="btn sm" id="undoMark" title="${MOD}">${ICON.undo.replace("<svg", '<svg width="14" height="14"')}בטל עיגול אחרון <kbd>${MOD}</kbd></button>` +
      (n > 1 ? `<button type="button" class="btn sm" id="clearMarks">${ICON.trash.replace("<svg", '<svg width="14" height="14"')}נקה הכל</button>` : "");
  $("clearMarks")?.addEventListener("click", clearMarks);
  $("undoMark")?.addEventListener("click", undoLastMark);
}
/** An ✕ at the top corner of each circle you drew (not on a circle shown from a sent note). */
function renderMarkX() {
  if (!S.source || !S.dur || S.playing || S.marksSent || !S.marks.length) return void (markX.innerHTML = "");
  const r = pictureRect();
  markX.innerHTML = S.marks
    .map((st, i) => {
      let x1 = 0, y0 = 1;
      for (const [x, y] of st) (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y));
      const left = Math.min(r.x + r.w - 14, r.x + x1 * r.w);
      const top = Math.max(r.y + 14, r.y + y0 * r.h);
      return `<button type="button" class="x" data-mark="${i}" style="left:${left}px;top:${top}px" title="הסר את העיגול הזה" aria-label="הסר את העיגול הזה">${ICON.x}</button>`;
    })
    .join("");
  markX.querySelectorAll("[data-mark]").forEach((b) => {
    b.addEventListener("pointerdown", (e) => e.stopPropagation());
    b.addEventListener("click", (e) => (e.stopPropagation(), removeMark(Number(b.dataset.mark))));
  });
}
function removeMark(i) {
  if (S.marksSent || i < 0 || i >= S.marks.length) return;
  S.marks.splice(i, 1);
  if (!S.marks.length) S.marksAt = null;
  drawMarks();
  renderComposer();
}
/** Cmd+Z / Ctrl+Z: the last circle goes, the others stay. */
function undoLastMark() {
  if (stroke || S.marksSent || !S.marks.length) return false;
  S.marks.pop();
  if (!S.marks.length) S.marksAt = null;
  drawMarks();
  renderComposer();
  flash(S.marks.length ? `העיגול האחרון בוטל (נשארו ${S.marks.length})` : "העיגול בוטל");
  return true;
}
function clearMarks() {
  if (!S.marks.length && !stroke) return;
  S.marks = [];
  S.marksAt = null;
  S.marksSent = false;
  stroke = null;
  drawMarks();
  renderComposer();
}
function showMarks(marks, t) {
  S.marks = marks;
  S.marksAt = t;
  S.marksSent = true;
  drawMarks();
}
const toPoint = (e) => {
  const r = marksCanvas.getBoundingClientRect();
  const c = (v) => Math.round(Math.min(1, Math.max(0, v)) * 10000) / 10000;
  return [c((e.clientX - r.left) / r.width), c((e.clientY - r.top) / r.height)];
};
marksCanvas.addEventListener("pointerdown", (e) => {
  if (!S.source || !S.dur) return;
  if (S.playing) return pause(); // a click on the playing video pauses it
  if (S.marksSent) S.marks = [];
  S.marksSent = false;
  S.marksAt = S.t;
  stroke = [toPoint(e)];
  marksCanvas.setPointerCapture(e.pointerId);
  drawMarks();
});
marksCanvas.addEventListener("pointermove", (e) => {
  if (!stroke) return;
  if (stroke.length < 600) stroke.push(toPoint(e));
  drawMarks();
});
function endStroke() {
  if (!stroke) return;
  let s = stroke;
  stroke = null;
  // A click instead of a drag: a small circle around that spot.
  const [x0, y0] = s[0];
  const moved = s.some(([x, y]) => Math.abs(x - x0) * S.w > 6 || Math.abs(y - y0) * S.h > 6);
  if (!moved) {
    const r = 0.05;
    s = Array.from({ length: 41 }, (_, i) => [x0 + (r * S.h / S.w) * Math.cos((i / 40) * 2 * Math.PI), y0 + r * Math.sin((i / 40) * 2 * Math.PI)]);
  }
  S.marks.push(s);
  drawMarks();
  renderComposer();
  prefetchFrame();
  $("input").focus({ preventScroll: true });
}
marksCanvas.addEventListener("pointerup", endStroke);
marksCanvas.addEventListener("pointercancel", endStroke);

// The exact frame, as HyperFrames renders it, asked for as soon as you circle (it takes a few seconds).
const frameCache = new Map();
function prefetchFrame() {
  if (S.source?.type !== "live" || !S.dur) return null;
  const time = Math.round(S.t * 1000) / 1000;
  const key = `${S.source.entry}|${time}|${S.filesVersion}`;
  if (!frameCache.has(key)) {
    const p = api("/api/frame", { entry: S.source.entry, time }).then((r) => r.picture ?? null).catch(() => null);
    frameCache.set(key, p);
    // One that didn't come out (a newer frame replaced it) is asked for again next time.
    void p.then((pic) => !pic && frameCache.get(key) === p && frameCache.delete(key));
  }
  return frameCache.get(key);
}
const loadImage = (src) =>
  new Promise((resolve) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => resolve(null);
    i.src = src;
  });
/** The frame you paused on with your circle drawn on it, as a JPEG data URL. */
async function composePicture({ strokes = true } = {}) {
  let img = null;
  let w = 0;
  let h = 0;
  if (S.source.type === "file") {
    if (!S.video?.videoWidth) return null;
    img = S.video;
    w = S.video.videoWidth;
    h = S.video.videoHeight;
  } else {
    const p = await prefetchFrame();
    img = p ? await loadImage(`/p/${encPath(p)}`) : null;
    if (!img) return null;
    w = img.naturalWidth;
    h = img.naturalHeight;
  }
  const scale = Math.min(1, 1600 / w);
  const c = document.createElement("canvas");
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0, c.width, c.height);
  if (strokes) paintStrokes(ctx, S.marks, c.width, c.height);
  try {
    return c.toDataURL("image/jpeg", 0.88);
  } catch {
    return null;
  }
}
/** The circle's box in the video's own pixels. */
function marksBox() {
  if (!S.marks.length) return null;
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
  for (const st of S.marks) for (const [x, y] of st) (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y));
  return { x: Math.round(x0 * S.w), y: Math.round(y0 * S.h), w: Math.round((x1 - x0) * S.w), h: Math.round((y1 - y0) * S.h), fw: S.w, fh: S.h };
}
/** What's inside the circle in a live preview: the composition's own elements, so the AI knows exactly which one. */
function insideCircle(box) {
  const doc = S.frame?.contentDocument;
  if (!doc || !box) return [];
  const hits = new Map();
  const area = (el) => {
    const r = el.getBoundingClientRect();
    return r.width * r.height;
  };
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++) {
      let els = [];
      try {
        els = doc.elementsFromPoint(box.x + (box.w * (i + 0.5)) / 5, box.y + (box.h * (j + 0.5)) / 5);
      } catch {}
      for (const el of els) {
        if (el === doc.documentElement || el === doc.body || area(el) > S.w * S.h * 0.85) continue;
        const cs = doc.defaultView.getComputedStyle(el);
        if (cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
        hits.set(el, (hits.get(el) ?? 0) + 1);
      }
    }
  const describe = (el) => {
    const id = el.id ? `#${el.id}` : "";
    const cls = typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
    const text = String(el.innerText ?? el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
    const src = el.getAttribute?.("src") ? ` src=${el.getAttribute("src").split("/").pop()}` : "";
    const comp = el.closest("[data-composition-id]")?.getAttribute("data-composition-id");
    return `<${el.tagName.toLowerCase()}${id}${cls}>${src}${text ? ` "${text}"` : ""}${comp && comp !== "main" ? ` (in ${comp})` : ""}`.slice(0, 160);
  };
  return [...new Set([...hits.entries()].sort((a, b) => b[1] - a[1] || area(a[0]) - area(b[0])).slice(0, 6).map(([el]) => describe(el)))];
}

const RENDERS_SHOWN = 5;
const MORE_RENDERS = ":more-renders";

// ======================================================================
// Rendering the screen
// ======================================================================
function renderSources() {
  const el = $("sources");
  const parts = [];
  if (S.entries.length) {
    const on = S.source?.type === "live";
    if (S.entries.length === 1) parts.push(`<button class="chip ${on ? "on" : ""}" data-live="${esc(S.entries[0])}">תצוגה חיה</button>`);
    else
      parts.push(
        `<label class="chip ${on ? "on" : ""}" title="הסרטון כמו שהוא עכשיו בקבצים, בלי רינדור">תצוגה חיה: <select id="entryPick">${S.entries
          .map((e) => `<option value="${esc(e)}" ${on && S.source.entry === e ? "selected" : ""}>${esc(e.replace(/\/?index\.html$/, "") || "הסרטון הראשי")}</option>`)
          .join("")}</select></label>`,
      );
  }
  const history = S.videos.filter((v) => v.kind === "render");
  // With a live video, files stay out of the way: finished renders sit behind "History", the rest isn't listed.
  if (S.entries.length) {
    if (history.length) parts.push(`<button type="button" class="chip ${S.source?.type === "file" ? "on" : ""}" id="histBtn" title="רינדורים שכבר נעשו, מהחדש לישן">${ICON.wait.replace("<svg", '<svg width="13" height="13"')}היסטוריה</button>`);
  } else if (S.videos.length) {
    const on = S.source?.type === "file";
    const of = (kind) => S.videos.filter((v) => (v.kind ?? "other") === kind);
    const renders = of("render");
    const names = S.videos.map((v) => v.path.split("/").pop());
    // Just the file's name, and its folder too only when two files share that name.
    const label = (v) => {
      const parts = v.path.split("/");
      const name = parts.pop();
      return names.filter((n) => n === name).length > 1 && parts.length ? `${parts.pop()}/${name}` : name;
    };
    const opt = (v, when) =>
      `<option value="${esc(v.path)}" title="${esc(v.path)}" ${on && S.source.path === v.path ? "selected" : ""}>${esc(label(v))}${when ? ` · ${ago(v.mtime)}` : ""}</option>`;
    const group = (title, list, when) => (list.length ? `<optgroup label="${title}">${list.map((v) => opt(v, when)).join("")}</optgroup>` : "");
    const picked = on ? renders.findIndex((v) => v.path === S.source.path) : -1;
    const shown = S.allRenders || renders.length <= RENDERS_SHOWN + 1 ? renders.length : Math.max(RENDERS_SHOWN, picked + 1);
    const older = renders.length - shown;
    const count = (n) => (n === 1 ? "קובץ אחד" : `${n} קבצים`);
    const head = on ? "" : `<option value="">${renders.length ? count(renders.length) : count(S.videos.length)}</option>`;
    parts.push(
      `<label class="chip ${on ? "on" : ""}" title="${on ? esc(S.source.path) : ""}">${on ? "" : renders.length ? "רינדורים: " : "חומרי גלם: "}<select id="videoPick">${head}` +
        (renders.length
          ? `<optgroup label="רינדורים">${renders.slice(0, shown).map((v) => opt(v, true)).join("")}${older > 0 ? `<option value="${MORE_RENDERS}">עוד ${older} רינדורים ישנים יותר…</option>` : ""}</optgroup>`
          : "") +
        group("חומרי גלם בסרטון", of("source")) +
        group("קבצים אחרים", of("other")) +
        `</select></label>`,
    );
  }
  el.innerHTML = parts.join("");
  renderStale();
  $("histBtn")?.addEventListener("click", (e) => (e.stopPropagation(), toggleHistory()));
  if (histEl && !histEl.hidden) (history.length && S.entries.length ? drawHistory() : closeHistory());
  el.querySelector("[data-live]")?.addEventListener("click", (e) => setSource({ type: "live", entry: e.currentTarget.dataset.live }));
  $("entryPick")?.addEventListener("change", (e) => setSource({ type: "live", entry: e.target.value }));
  $("videoPick")?.addEventListener("change", (e) => {
    if (e.target.value === MORE_RENDERS) {
      S.allRenders = true;
      renderSources();
      $("videoPick")?.focus();
    } else if (e.target.value) setSource({ type: "file", path: e.target.value });
  });
}

/** "היום 16:10", "אתמול 16:10", or the date. */
function when(ms) {
  const d = new Date(ms);
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((day(new Date()) - day(d)) / 86_400_000);
  const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return days === 0 ? `היום ${hm}` : days === 1 ? `אתמול ${hm}` : `${d.getDate()}.${d.getMonth() + 1} ${hm}`;
}

// History: the renders made so far, newest first. Picking one plays it; the line above the player leads back.
let histEl = null;
/** Shows a render in Finder / Explorer: the copy in the picked folder if there is one. */
async function revealFile(path) {
  const r = await api("/api/reveal", { path });
  if (r.error) toast(r.error);
}

function drawHistory() {
  const list = S.videos.filter((v) => v.kind === "render");
  const shown = S.allRenders ? list : list.slice(0, 8);
  histEl.innerHTML =
    `<div class="hist-title">היסטוריית רינדורים</div>` +
    shown
      .map((v) => `<button type="button" class="hist-row ${S.source?.type === "file" && S.source.path === v.path ? "on" : ""}" data-path="${esc(v.path)}" title="${esc(v.path)}"><span class="hist-when">${esc(when(v.mtime))}</span><span class="hist-name" dir="ltr">${esc(base(v.path))}</span><span class="hist-reveal" data-reveal-path="${esc(v.path)}" title="הצג בתיקייה" role="button">${ICON.folder}</span></button>`)
      .join("") +
    (list.length > shown.length ? `<button type="button" class="hist-row more" data-more="1">עוד ${list.length - shown.length} ישנים יותר…</button>` : "");
  const r = $("histBtn")?.getBoundingClientRect();
  if (r) Object.assign(histEl.style, { top: `${r.bottom + 6}px`, left: `${Math.max(8, Math.min(r.left, innerWidth - 300))}px` });
}
function toggleHistory() {
  if (histEl && !histEl.hidden) return closeHistory();
  if (!histEl) {
    histEl = document.createElement("div");
    histEl.className = "hist-menu";
    histEl.dir = "rtl";
    document.body.appendChild(histEl);
    histEl.addEventListener("click", (e) => {
      e.stopPropagation();
      const row = e.target.closest(".hist-row");
      if (!row) return;
      const rv = e.target.closest("[data-reveal-path]");
      if (rv) return revealFile(rv.dataset.revealPath);
      if (row.dataset.more) return (S.allRenders = true), drawHistory();
      closeHistory();
      setSource({ type: "file", path: row.dataset.path });
    });
    document.addEventListener("click", closeHistory);
    document.addEventListener("keydown", (e) => e.key === "Escape" && closeHistory());
    addEventListener("resize", closeHistory);
  }
  histEl.hidden = false;
  drawHistory();
}
function closeHistory() {
  if (histEl) histEl.hidden = true;
}

// Watching a video file while the folder has a live composition: say that it won't change, and offer the live view.
function renderStale() {
  const el = $("staleHint");
  const v = S.source?.type === "file" && S.entries.length ? S.videos.find((x) => x.path === S.source.path) : null;
  el.hidden = !v;
  if (!v) return;
  const render = v.kind === "render";
  el.innerHTML =
    `<span>${render ? `צופה ברינדור (${esc(when(v.mtime))}). הוא לא מתעדכן אחרי תיקון.` : "זה קובץ וידאו מהתיקייה, לא הסרטון שעורכים."}</span>` +
    (render ? `<button type="button" class="btn sm" id="revealNow">הצג בתיקייה</button>` : "") +
    `<button type="button" class="btn sm" id="goLive">חזרה לסרטון</button>`;
  $("revealNow")?.addEventListener("click", () => revealFile(S.source.path));
  $("goLive").addEventListener("click", () => {
    const own = S.source.path.replace(/(^|\/)renders\/[^/]+$/i, "$1index.html");
    const entry = render && S.entries.includes(own) ? own : S.entries[0];
    const t = render ? S.t : 0;
    setSource({ type: "live", entry });
    // The same second, when it's the same video.
    if (t > 0) (S.t = t), (S.restoreT = t);
  });
}

function setSource(src) {
  pause();
  closeCompare();
  if (S.zoom.z > 1) setZoom(1);
  S.range = null;
  S.source = src;
  S.t = 0;
  S.dur = 0;
  mountSource({ keepTime: false });
  renderChat();
}

function renderTransport() {
  drawMarks();
  $("playBtn").innerHTML = S.playing ? ICON.pause : ICON.play;
  $("muteBtn").innerHTML = S.muted ? ICON.mute : ICON.sound;
  renderTime();
}
function renderTime() {
  $("timeText").innerHTML = `${fmt(S.t)} <span>/ ${fmt(S.dur)}</span>`;
}
function pct(t) {
  return S.dur > 0 ? `${Math.max(0, Math.min(100, (t / S.dur) * 100))}%` : "0%";
}
function renderPlayhead() {
  $("playhead").style.left = pct(S.t);
  $("playhead").style.display = S.dur > 0 ? "block" : "none";
  document.querySelectorAll(".block[data-start]").forEach((b) => {
    const a = Number(b.dataset.start);
    b.classList.toggle("here", S.t >= a && S.t < a + Number(b.dataset.dur));
  });
}

// ---- layers ----
const MEDIA_KINDS = new Set(["video", "audio", "image"]);
/** A layer's name as people read it: "S Open" → "Open". */
// Video, sound and pictures go by their file's name (what you'd recognise); the rest by the composition's label.
function clipName(c) {
  if (c.timelineLabel) return String(c.timelineLabel);
  if (c.assetUrl && MEDIA_KINDS.has(c.kind)) {
    try {
      const f = decodeURIComponent(new URL(c.assetUrl, location.href).pathname.split("/").pop());
      if (f) return f.replace(/\.[a-z0-9]{2,4}$/i, "");
    } catch {}
  }
  return String(c.label || c.id || c.tagName || "");
}
/** Blocks that overlap go on a second row of the same kind (at most `max` rows; the rest share the last one). */
function stack(blocks, max = 2) {
  const rows = [];
  for (const b of [...blocks].sort((x, y) => x.start - y.start)) {
    let row = rows.find((r) => r.end <= b.start + 0.01);
    if (!row) row = rows.length < max ? (rows.push({ end: 0, blocks: [] }), rows[rows.length - 1]) : rows[rows.length - 1];
    row.blocks.push(b);
    row.end = Math.max(row.end, b.start + b.duration);
  }
  return rows.map((r) => r.blocks);
}
function laneRows(dur) {
  const rows = [];
  if (S.source?.type === "file") {
    if (dur > 0) rows.push({ kind: "video", name: "הקובץ", blocks: [{ start: 0, duration: dur, name: base(S.source.path) }] });
    return { rows };
  }
  const clips = S.clips.filter((c) => c.duration > 0).map((c) => ({ ...c, name: clipName(c) }));
  // A one-letter code in front of several names ("S Open", "S Cta") says nothing to a person: it goes.
  const lead = {};
  for (const c of clips) {
    const m = /^([A-Za-z])\s+\S/.exec(c.name);
    if (m) lead[m[1]] = (lead[m[1]] ?? 0) + 1;
  }
  for (const c of clips) {
    const m = /^([A-Za-z])\s+(\S.*)$/.exec(c.name);
    if (m && lead[m[1]] > 1) c.name = m[2];
  }
  if (S.allLayers) {
    // Everything, one row per track, as the composition has it.
    const byTrack = new Map();
    for (const c of clips) (byTrack.get(c.track ?? 0) ?? byTrack.set(c.track ?? 0, []).get(c.track ?? 0)).push(c);
    for (const k of [...byTrack.keys()].sort((a, b) => a - b)) {
      // Layers that overlap on one track each get a row, named after what's in it.
      for (const blocks of stack(byTrack.get(k), 6)) {
        const kind = blocks.every((c) => c.kind === "audio") ? "sound" : blocks.some((c) => c.kind === "video" || c.kind === "image") ? "video" : "scene";
        rows.push({ kind, name: blocks.length > 2 ? `${blocks[0].name} ועוד` : blocks.map((c) => c.name).join(", "), blocks });
      }
    }
    return { rows };
  }
  const full = (c) => c.start <= 0.05 && c.start + c.duration >= dur * 0.97;
  const scenes = S.scenes.length ? S.scenes.map((x) => ({ ...x, name: clipName(x), kind: "element", scene: true })) : clips.filter((c) => !full(c) && !MEDIA_KINDS.has(c.kind));
  const add = (kind, name, list, max = 2) => stack(list, max).forEach((blocks, i) => rows.push({ kind, name: i ? "" : name, blocks }));
  if (scenes.length) add("scene", S.scenes.length ? "סצנות" : "גרפיקה", scenes);
  add("video", "וידאו", clips.filter((c) => !full(c) && (c.kind === "video" || c.kind === "image")));
  add("sound", "סאונד", clips.filter((c) => !full(c) && c.kind === "audio"), 1);
  const bg = clips.filter(full);
  if (bg.length) {
    // The main footage first, then music, then the rest.
    const order = (c) => (c.kind === "video" ? 0 : c.kind === "audio" ? 1 : 2);
    const names = [...new Set(bg.sort((a, b) => order(a) - order(b) || a.track - b.track).map((c) => c.name))];
    const n = (k) => bg.filter(k).length;
    const vids = n((c) => c.kind === "video"), music = n((c) => c.kind === "audio"), rest = n((c) => c.kind !== "video" && c.kind !== "audio");
    const label = [vids && (vids === 1 ? "וידאו" : `${vids} וידאו`), music && (music === 1 ? "מוזיקה" : `${music} סאונד`), rest && `${rest} שכבות גרפיקה`].filter(Boolean).join(" · ");
    rows.push({ kind: "bg", name: "כל הסרטון", blocks: [{ start: 0, duration: dur, name: label, title: names.join(", ") }] });
  }
  return { rows };
}
function blockHtml(c) {
  // Only a name that fits; a block too narrow for one is a plain mark (its name shows on hover).
  const w = ((c.duration || 0) / (S.dur || 1)) * ($("tlArea")?.clientWidth || 600);
  const label = w >= 8 * Math.min(c.name.length, 6) + 14 ? esc(c.name) : "";
  return `<div class="block ${label ? "" : "mark"}" dir="${dirOf(c.name)}" data-start="${c.start}" data-dur="${c.duration}" style="left:${pct(c.start)};width:calc(${pct(c.duration)} - 2px)" title="${esc(c.title ?? c.name)} · ${fmt(c.start)}–${fmt(c.start + c.duration)}">${label}</div>`;
}

function renderTimeline() {
  renderEditBar();
  renderRange();
  const dur = S.dur || 0;
  // Ruler
  const stepOptions = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
  const tick = stepOptions.find((s) => dur / s <= 12) ?? 600;
  let ruler = "";
  if (dur > 0) for (let t = 0; t < dur; t += tick) ruler += `<span style="left:${pct(t)}">${fmt(t).replace(/\.0$/, "")}</span>`;
  $("ruler").innerHTML = ruler;

  // Lanes: one row per kind (scenes, video, sound), and the layers that run the whole video folded into one row.
  const { rows } = laneRows(dur);
  const lanes = rows.map((r) => `<div class="lane k-${r.kind}">${r.blocks.map(blockHtml).join("")}</div>`);
  $("laneNames").innerHTML = rows.map((r) => `<div title="${esc(r.name)}">${esc(r.name)}</div>`).join("");
  $("timeline").classList.toggle("all", !!S.allLayers);
  $("lanes").innerHTML = lanes.join("");
  renderPins();
  renderPlayhead();
}

function sourceKey() {
  return S.source ? (S.source.type === "live" ? "live" : S.source.path) : null;
}
function renderPins() {
  const key = sourceKey();
  const pins = S.notes.filter((n) => n.time != null && !n.cleared && n.source === key && (key !== "live" || n.entry === S.source.entry) && n.time <= (S.dur || 0) + 0.5);
  $("pins").innerHTML = pins
    .map((n) => `<div class="pin ${n.status === "done" ? "done" : n.status === "queued" || n.status === "preparing" ? "waiting" : ""}" data-note="${n.id}" style="left:${pct(n.time)}" title="${esc(fmt(n.time))}: ${esc(n.text)}"></div>`)
    .join("");
  // "Clear done fixes": how many finished notes are still on the timeline.
  const doneCount = S.notes.filter((n) => !n.cleared && n.time != null && (n.status === "done" || n.status === "unknown" || n.undone)).length;
  $("clearDoneBtn").hidden = !doneCount;
  $("clearDoneBtn").innerHTML = `${ICON.check.replace("<svg", '<svg width="14" height="14"')}נקה ${doneCount === 1 ? "תיקון שבוצע" : `${doneCount} תיקונים שבוצעו`}`;
  $("prevFixBtn").hidden = $("nextFixBtn").hidden = pins.length < 1;
  $("pins").querySelectorAll(".pin").forEach((p) =>
    p.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      const n = S.notes.find((x) => x.id === p.dataset.note);
      if (n) gotoFix(n);
    }),
  );
}
/** The fixes marked on this video's timeline, in order. */
function fixesHere() {
  const key = sourceKey();
  return S.notes
    .filter((n) => n.time != null && !n.cleared && n.source === key && (key !== "live" || n.entry === S.source.entry) && n.time <= (S.dur || 0) + 0.5)
    .sort((a, b) => a.time - b.time);
}
function gotoFix(n) {
  pause();
  seek(n.time);
  if (n.marks?.length) showMarks(n.marks, n.time);
  const msg = document.querySelector(`[data-msg="${n.id}"]`);
  msg?.scrollIntoView({ block: "center", behavior: "smooth" });
  if (msg) (msg.classList.add("here"), setTimeout(() => msg.classList.remove("here"), 1600));
}
/** [ and ]: the fix before or after where the playhead is. */
function jumpFix(dir) {
  const list = fixesHere();
  if (!list.length) return flash("אין תיקונים על הטיימליין");
  // Still standing on the fix we last jumped to (the preview lands on a whole frame, a hair before the note's own
  // moment, and two notes can share a moment): go on from it in the list. Otherwise, from where the playhead is.
  const at = list.findIndex((n) => n.id === S.fixAt);
  const onIt = at >= 0 && Math.abs(list[at].time - S.t) < 0.08;
  const i = onIt ? at + dir : dir > 0 ? list.findIndex((n) => n.time > S.t + 0.02) : list.findLastIndex((n) => n.time < S.t - 0.02);
  if (i < 0 || i >= list.length) return flash(dir > 0 ? "זה התיקון האחרון" : "זה התיקון הראשון");
  S.fixAt = list[i].id;
  gotoFix(list[i]);
  flash(`תיקון ${i + 1} מתוך ${list.length}`);
}

// ---- playback speed, and a loop over a stretch ----
S.speed = 1;
S.range = null; // { a } while only the start is set, { a, b } once it loops
const SPEEDS = [1, 0.5, 0.25, 2];
function setSpeed(v) {
  S.speed = v;
  if (S.video) S.video.playbackRate = v;
  control("set-playback-rate", { playbackRate: v });
  renderRange();
}
function renderRange() {
  const sp = $("speedBtn");
  sp.textContent = `${S.speed}x`;
  sp.classList.toggle("on", S.speed !== 1);
  const r = S.range;
  const btn = $("rangeBtn");
  const small = ICON.range.replace("<svg", '<svg width="14" height="14"');
  btn.classList.toggle("on", !!r);
  btn.innerHTML = !r ? `${small}לופ` : r.b == null ? `${small}סוף הלופ כאן` : `${small}בטל לופ`;
  $("inBtn").classList.toggle("on", !!r);
  $("outBtn").classList.toggle("on", r?.b != null);
  $("inBtn").title = r ? `תחילת הקטע: ${fmt(r.a)}. לחיצה קובעת אותה מחדש (I)` : "תחילת הקטע כאן (I)";
  $("outBtn").title = r?.b != null ? `סוף הקטע: ${fmt(r.b)}. לחיצה קובעת אותו מחדש (O)` : "סוף הקטע כאן (O)";
  const band = $("rangeBand");
  band.hidden = !r || !(S.dur > 0);
  if (!band.hidden) {
    band.classList.toggle("open", r.b == null);
    band.style.left = pct(r.a);
    band.style.width = r.b == null ? "0" : `${Math.max(0, ((r.b - r.a) / S.dur) * 100)}%`;
  }
}
function cycleRange() {
  if (!S.source || !(S.dur > 0)) return;
  const r = S.range;
  if (!r) {
    S.range = { a: S.t };
    flash(`תחילת הלופ: ${fmt(S.t)}. עברו לסוף הקטע ולחצו שוב`);
  } else if (r.b == null) {
    if (S.t < r.a + 0.1) return flash("סוף הלופ צריך להיות אחרי ההתחלה");
    r.b = S.t;
    flash(`לופ: ${fmt(r.a)} עד ${fmt(r.b)}`);
    renderRange();
    return play();
  } else {
    S.range = null;
    flash("הלופ בוטל");
  }
  renderRange();
}
// In and Out, as in an editor: each marks one end of the part at the paused moment. The part loops when played, and
// the render panel offers it. "Loop" (the third press) clears it.
function markIn() {
  if (!S.source || !(S.dur > 0)) return;
  const b = S.range?.b;
  S.range = b != null && b > S.t + 0.1 ? { a: S.t, b } : { a: S.t };
  flash(S.range.b != null ? `קטע: ${fmt(S.range.a)} עד ${fmt(S.range.b)}` : `תחילת הקטע: ${fmt(S.t)}. עכשיו סמנו Out בסוף`);
  renderRange();
}
function markOut() {
  if (!S.source || !(S.dur > 0)) return;
  const a = S.range && S.range.a < S.t - 0.1 ? S.range.a : 0;
  if (S.t < 0.1) return flash("סוף הקטע צריך להיות אחרי ההתחלה");
  S.range = { a, b: S.t };
  flash(`קטע: ${fmt(a)} עד ${fmt(S.t)}`);
  renderRange();
}
$("inBtn").addEventListener("click", markIn);
$("outBtn").addEventListener("click", markOut);
/** While playing inside a loop: back to its start when the end is reached. */
function checkRange(ended) {
  const r = S.range;
  if (!r || r.b == null) return;
  if (S.video) {
    if (ended || (!S.video.paused && S.video.currentTime >= r.b - 0.03)) {
      S.video.currentTime = r.a;
      if (ended) void S.video.play();
    }
  } else if ((S.playing && S.t >= r.b - 0.03) || (ended && r.b >= S.dur - 0.1)) {
    S.t = r.a;
    control("seek", { timeSeconds: r.a });
    control("play");
  }
}
$("speedBtn").addEventListener("click", () => setSpeed(SPEEDS[(SPEEDS.indexOf(S.speed) + 1) % SPEEDS.length]));
$("rangeBtn").addEventListener("click", cycleRange);
$("prevFixBtn").innerHTML = ICON.prevFix;
$("nextFixBtn").innerHTML = ICON.nextFix;
$("prevFixBtn").addEventListener("click", () => jumpFix(-1));
$("nextFixBtn").addEventListener("click", () => jumpFix(1));
renderRange();

// ---- the AI's steps on the left can be put away, for more room for the video ----
S.side = localStorage.getItem("lc-side") !== "0";
function renderSide() {
  document.querySelector("main.grid").classList.toggle("no-activity", !S.side);
  $("sideBtn").classList.toggle("on", S.side);
  $("sideBtn").setAttribute("aria-pressed", String(S.side));
  // The video's box changed size.
  requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
}
$("sideBtn").innerHTML = ICON.panel;
$("sideBtn").addEventListener("click", () => {
  S.side = !S.side;
  localStorage.setItem("lc-side", S.side ? "1" : "0");
  renderSide();
  renderNow();
});
renderSide();

// ---- "how to start": shown once, and again from the ? button ----
function openHelp() {
  const key = (k) => `<kbd>${k}</kbd>`;
  const step = (n, title, text) => `<li><span class="n">${n}</span><div><b>${title}</b><p>${text}</p></div></li>`;
  $("help").innerHTML =
    `<div class="help-card" role="dialog" aria-label="איך מתחילים">` +
    `<h2>איך מתחילים</h2>` +
    `<ol>` +
    step(1, "עוצרים על הרגע", "מנגנים את הסרטון ועוצרים בדיוק איפה שרוצים לשנות משהו. החצים זזים פריים אחד.") +
    step(2, "מסמנים בעיגול", "גוררים עיגול על התמונה סביב מה שמתכוונים אליו, או פשוט לוחצים עליו.") +
    step(3, "כותבים מה לשנות", "למשל ״תגדיל את הכותרת״, ושולחים. ה-AI מקבל את הרגע, את התמונה ואת מה שבתוך העיגול.") +
    step(4, "רואים את התיקון", "התצוגה מתעדכנת לבד, בלי רינדור. על כל תיקון יש ״לפני / אחרי״ ו״בטל את השינוי הזה״.") +
    `</ol>` +
    `<div class="keys">` +
    `<span>${key("רווח")} נגן / עצור</span><span>${key("←")} ${key("→")} פריים</span><span>${key("[")} ${key("]")} בין תיקונים</span>` +
    `<span>${key("I")} ${key("O")} תחילת וסוף קטע</span><span>${key("L")} לופ על קטע</span><span>${key("Z")} זום</span><span>${key("G")} קווי בטיחות</span><span>${key("F")} מסך מלא</span><span>${key(MOD)} מבטל עיגול</span>` +
    `</div>` +
    `<p class="more">למעלה: הפעמון משמיע צליל כשתיקון מסתיים, ״ייצוא תיקונים״ בצ׳אט מכין דף ללקוח, ו״רינדור״ פותח את הגדרות הרינדור של הסרטון הסופי.</p>` +
    `<div class="row"><button class="btn primary" id="helpOk">הבנתי, מתחילים</button></div>` +
    `</div>`;
  $("help").hidden = false;
  $("helpOk").addEventListener("click", closeHelp);
  $("helpOk").focus();
}
function closeHelp() {
  $("help").hidden = true;
  $("help").innerHTML = "";
  localStorage.setItem("lc-help-seen", "1");
}
$("helpBtn").innerHTML = ICON.help;
$("helpBtn").addEventListener("click", openHelp);
$("help").addEventListener("pointerdown", (e) => e.target === $("help") && closeHelp());
if (!localStorage.getItem("lc-help-seen")) openHelp();

// ---- a sound and a notification when a fix is done ----
S.notify = localStorage.getItem("lc-notify") === "on";
let audioCtx = null;
function ding(ok = true) {
  try {
    audioCtx ??= new (window.AudioContext || window.webkitAudioContext)();
    void audioCtx.resume();
    const t0 = audioCtx.currentTime;
    (ok ? [880, 1318.5] : [440, 330]).forEach((hz, i) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = "sine";
      o.frequency.value = hz;
      g.gain.setValueAtTime(0, t0 + i * 0.13);
      g.gain.linearRampToValueAtTime(0.12, t0 + i * 0.13 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.13 + 0.32);
      o.connect(g).connect(audioCtx.destination);
      o.start(t0 + i * 0.13);
      o.stop(t0 + i * 0.13 + 0.35);
    });
  } catch {}
}
function renderNotify() {
  $("notifyBtn").innerHTML = S.notify ? ICON.bell : ICON.bellOff;
  $("notifyBtn").classList.toggle("on", S.notify);
  $("notifyBtn").title = S.notify ? "צליל והתראה כשתיקון מסתיים: פועל" : "צליל והתראה כשתיקון מסתיים: כבוי";
}
$("notifyBtn").addEventListener("click", async () => {
  S.notify = !S.notify;
  localStorage.setItem("lc-notify", S.notify ? "on" : "off");
  renderNotify();
  if (!S.notify) return toast("בלי צליל ובלי התראה כשתיקון מסתיים.");
  ding();
  let perm = "Notification" in window ? Notification.permission : "denied";
  if (perm === "default") perm = await Notification.requestPermission().catch(() => "denied");
  toast(perm === "granted" ? "כשתיקון מסתיים תשמעו צליל, ואם החלון לא מולכם תקבלו גם התראה." : "כשתיקון מסתיים תשמעו צליל. התראות חסומות בדפדפן הזה.");
});
renderNotify();
// Which notes were at the AI last time, to tell when one comes back.
let atAi = null;
function notesArrived() {
  const now = new Set(S.notes.filter((n) => n.status === "sent").map((n) => n.id));
  const back = atAi ? S.notes.filter((n) => atAi.has(n.id) && (n.status === "done" || n.status === "failed")) : [];
  atAi = now;
  // Told once, when the whole batch is back (not for each note of it).
  if (!back.length || now.size || !S.notify) return;
  const ok = back.every((n) => n.status === "done");
  ding(ok);
  if (!("Notification" in window) || Notification.permission !== "granted" || (!document.hidden && document.hasFocus())) return;
  try {
    const title = !ok ? "Live Cut: תיקון לא הצליח" : back.length === 1 ? "Live Cut: התיקון הסתיים" : `Live Cut: ${back.length} תיקונים הסתיימו`;
    const note = new Notification(title, { body: back.map((n) => n.text.replace(/\s+/g, " ").slice(0, 90)).join("\n"), tag: "live-cut-done", icon: "/logo.svg", dir: "rtl", lang: "he" });
    note.onclick = () => (window.focus(), note.close());
  } catch {}
}

// Click or drag on the timeline to move through the video.
(() => {
  const tl = $("timeline");
  const at = (e) => {
    const r = $("tlArea").getBoundingClientRect();
    return ((e.clientX - r.left) / r.width) * (S.dur || 0);
  };
  tl.addEventListener("pointerdown", (e) => {
    if (!S.dur || e.target.closest(".lane-names")) return;
    pause();
    S.dragging = true;
    tl.setPointerCapture(e.pointerId);
    seek(at(e), "drag");
  });
  tl.addEventListener("pointermove", (e) => {
    if (!S.dragging) return;
    seek(at(e), "drag");
  });
  const end = (e) => {
    if (!S.dragging) return;
    S.dragging = false;
    seek(at(e));
  };
  tl.addEventListener("pointerup", end);
  tl.addEventListener("pointercancel", end);
})();

// Over the timeline: "Fix sound" and the switch between the tidy layers and all of them.
function renderEditBar() {
  const bar = $("editBar");
  const live = S.source?.type === "live" && S.dur > 0;
  bar.hidden = !live;
  if (!live) return;
  bar.innerHTML =
    `<span class="spacer"></span>` +
    `<button type="button" class="btn sm" id="soundBtn">${ICON.sound.replace("<svg", '<svg width="14" height="14"')}תקן סאונד</button>` +
    `<button type="button" class="btn sm ${S.allLayers ? "on" : ""}" id="allBtn" title="${S.allLayers ? "חזרה לתצוגה המסודרת" : "כל שכבה בשורה משלה, כמו בקוד"}">${S.allLayers ? "שכבות מסודרות" : "כל השכבות"}</button>`;
  $("soundBtn").onclick = openSound;
  $("allBtn").onclick = () => ((S.allLayers = !S.allLayers), renderTimeline(), renderEditBar());
}

// ---- fix sound ----
/** The voice: the longest video (or sound) in the composition that isn't music, as a path in the project. */
function voiceClip() {
  const list = S.clips.filter((c) => (c.kind === "video" || c.kind === "audio") && c.timelineRole !== "music" && !/music|sfx|fx\d/i.test(`${c.id} ${c.assetUrl}`) && c.assetUrl);
  list.sort((a, b) => b.duration - a.duration || (a.track ?? 0) - (b.track ?? 0));
  const c = list[0];
  if (!c) return null;
  try {
    const p = decodeURIComponent(new URL(c.assetUrl, location.href).pathname);
    return p.startsWith("/p/") ? { id: c.id, name: clipName(c), src: p.slice(3) } : null;
  } catch {
    return null;
  }
}
const SOUND = [
  ["clean", "ניקוי הקול", "רעש רקע, רחש, זמזום"],
  ["level", "השוואת עוצמה", "קול אחיד, ברמה של אינסטגרם"],
  ["duck", "מוזיקה נמוכה מתחת לדיבור", "המוזיקה יורדת כשמדברים ועולה בהפסקות"],
  ["deess", "ריכוך של ס' ושׁ' חדות", ""],
];
function openSound() {
  pause();
  const v = voiceClip();
  let opts;
  try {
    opts = JSON.parse(localStorage.getItem("lc-sound") || "null");
  } catch {}
  if (!Array.isArray(opts)) opts = ["clean", "level", "duck"];
  let dlg = $("soundDlg");
  if (!dlg) {
    dlg = document.createElement("div");
    dlg.id = "soundDlg";
    dlg.className = "help";
    document.body.appendChild(dlg);
    dlg.addEventListener("click", (e) => e.target === dlg && closeSound());
    document.addEventListener("keydown", (e) => e.key === "Escape" && !dlg.hidden && closeSound());
  }
  const player = new Audio();
  const closeSound = () => (player.pause(), (dlg.hidden = true));
  dlg.innerHTML =
    `<div class="help-card render-card sound-card" role="dialog" aria-label="תקן סאונד">` +
    `<h2>תקן סאונד</h2>` +
    (v ? `<p class="rg-hint">הקול מגיע מ-<bdi dir="ltr">${esc(v.src)}</bdi>. הקובץ המקורי לא משתנה.</p>` : `<p class="rg-hint">לא מצאתי וידאו או קול בסרטון הזה.</p>`) +
    SOUND.map(([id, name, hint]) => `<label class="chk"><input type="checkbox" data-opt="${id}" ${opts.includes(id) ? "checked" : ""}><span>${name}${hint ? `<small>${hint}</small>` : ""}</span></label>`).join("") +
    `<div class="listen"><button type="button" class="btn sm" id="sndTry">האזנה ל-8 שניות מ-${fmt(S.t)}</button><span id="sndAB" hidden><button type="button" class="btn sm" data-ab="before">לפני</button><button type="button" class="btn sm" data-ab="after">אחרי</button></span><span class="rg-hint" id="sndMsg"></span></div>` +
    `<p class="rg-hint">"מוזיקה נמוכה מתחת לדיבור" לא נשמעת בהאזנה, רק בסרטון עצמו.</p>` +
    `<div class="row"><button type="button" class="btn primary" id="sndGo" ${v ? "" : "disabled"}>תקן</button><button type="button" class="btn ghost" id="sndCancel">ביטול</button></div>` +
    `</div>`;
  dlg.hidden = false;
  const picked = () => [...dlg.querySelectorAll("[data-opt]")].filter((x) => x.checked).map((x) => x.dataset.opt);
  let clips = null;
  dlg.querySelectorAll("[data-opt]").forEach((x) => x.addEventListener("change", () => ((clips = null), ($("sndAB").hidden = true))));
  const play = (which) => {
    dlg.querySelectorAll("[data-ab]").forEach((b) => b.classList.toggle("on", b.dataset.ab === which));
    const t = player.currentTime;
    player.src = `/p/${encPath(clips[which])}`;
    player.addEventListener("loadedmetadata", () => ((player.currentTime = t || 0), player.play()), { once: true });
  };
  $("sndTry").onclick = async () => {
    if (!v) return;
    $("sndMsg").textContent = "מכין דוגמה…";
    const r = await api("/api/sound-preview", { src: v.src, opts: picked(), at: Math.max(0, S.t - (v.start ?? 0)) });
    $("sndMsg").textContent = r.error ?? "";
    if (r.error) return;
    clips = r;
    $("sndAB").hidden = false;
    player.currentTime = 0;
    play("after");
  };
  dlg.querySelectorAll("[data-ab]").forEach((b) => (b.onclick = () => clips && play(b.dataset.ab)));
  $("sndCancel").onclick = closeSound;
  $("sndGo").onclick = () => {
    const o = picked();
    if (!o.length) return ($("sndMsg").textContent = "בחרו לפחות דבר אחד");
    try {
      localStorage.setItem("lc-sound", JSON.stringify(o));
    } catch {}
    closeSound();
    const names = SOUND.filter(([id]) => o.includes(id)).map(([, n]) => n);
    void sendNote(`תקן סאונד: ${names.join(", ")}`, { anyMoment: true, edit: { kind: "sound", opts: o, src: v.src, id: v.id } });
  };
}

// ---- files dragged in ----
// On the timeline or the player: the file goes into the project's assets, at that second. On the note box (or
// pasted, or from the paperclip): it's a reference for the AI. Either way it's sent with the next note.
S.files = [];
async function upload(file, kind, at = null) {
  const item = { name: file.name || "image.png", kind, at, up: true, local: isImage(file.name || ".png") ? URL.createObjectURL(file) : null };
  S.files.push(item);
  renderAttach();
  try {
    const r = await fetch(`/api/upload?kind=${kind}&name=${encodeURIComponent(item.name)}`, { method: "POST", headers: { "x-lite-token": TOKEN }, body: file }).then((x) => x.json());
    if (r.error) throw new Error(r.error);
    Object.assign(item, { path: r.path, name: r.name, up: false });
  } catch (e) {
    S.files = S.files.filter((f) => f !== item);
    toast(e.message && !/fetch/i.test(e.message) ? e.message : `${item.name} לא עלה. נסו שוב.`);
  }
  renderAttach();
  return item;
}
function renderAttach() {
  const row = $("attachRow");
  row.hidden = !S.files.length;
  row.innerHTML = S.files
    .map(
      (f, i) =>
        `<span class="att ${f.up ? "up" : ""}" title="${esc(f.kind === "asset" ? `ייכנס לסרטון${f.at != null ? ` ב-${fmt(f.at)}` : ""}` : "רפרנס ל-AI")}">` +
        (f.local || (f.path && isImage(f.path)) ? `<img src="${f.local ?? `/p/${encPath(f.path)}`}" alt="">` : `<span>${ICON.clip.replace("<svg", '<svg width="16" height="16"')}</span>`) +
        `<span class="nm">${esc(f.name)}</span>${f.kind === "asset" ? `<span class="at">${f.at != null ? fmt(f.at) : "לסרטון"}</span>` : ""}` +
        `<button type="button" data-rm="${i}" aria-label="הסר">×</button></span>`,
    )
    .join("");
  row.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => (S.files.splice(Number(b.dataset.rm), 1), renderAttach())));
}
const dragFiles = (e) => [...(e.dataTransfer?.types ?? [])].includes("Files");
// A file dropped anywhere else must not open in the tab and close Live Cut.
addEventListener("dragover", (e) => dragFiles(e) && e.preventDefault());
addEventListener("drop", (e) => dragFiles(e) && e.preventDefault());
(() => {
  const tl = $("timeline");
  const line = $("dropLine");
  const atX = (e) => {
    const r = $("tlArea").getBoundingClientRect();
    return Math.max(0, Math.min(S.dur, ((e.clientX - r.left) / r.width) * S.dur));
  };
  const snapT = (t) => (Math.abs(t - S.t) < S.dur * 0.012 ? S.t : Math.round(t * 10) / 10);
  const over = (zone, getT) => (e) => {
    if (!dragFiles(e) || S.source?.type !== "live") return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    zone.classList.add("dropping");
    const t = getT(e);
    line.hidden = false;
    line.style.left = pct(t);
    line.firstChild.textContent = `ייכנס ב-${fmt(t)}`;
  };
  const leave = (zone) => () => (zone.classList.remove("dropping"), (line.hidden = true));
  const drop = (zone, getT) => (e) => {
    if (!dragFiles(e) || S.source?.type !== "live") return;
    e.preventDefault();
    e.stopPropagation();
    leave(zone)();
    const t = getT(e);
    const files = [...e.dataTransfer.files];
    pause();
    seek(t);
    for (const f of files) void upload(f, "asset", t);
    // A start for the note, saying what and where; the rest is theirs to write.
    const inp = $("input");
    if (!inp.value.trim()) inp.value = `הוספתי את ${files.map((f) => f.name).join(", ")} ב-${fmt(t)}: `;
    inp.focus();
    inp.setSelectionRange(inp.value.length, inp.value.length);
    inputDir();
  };
  const tT = (e) => snapT(atX(e));
  tl.addEventListener("dragover", over(tl, tT));
  tl.addEventListener("dragleave", leave(tl));
  tl.addEventListener("drop", drop(tl, tT));
  // On the player: at the second it's on.
  const v = $("viewer");
  v.addEventListener("dragover", over(v, () => S.t));
  v.addEventListener("dragleave", leave(v));
  v.addEventListener("drop", drop(v, () => S.t));
  // The note box: references.
  const box = $("composer");
  box.addEventListener("dragover", (e) => dragFiles(e) && (e.preventDefault(), box.classList.add("dropping")));
  box.addEventListener("dragleave", () => box.classList.remove("dropping"));
  box.addEventListener("drop", (e) => {
    if (!dragFiles(e)) return;
    e.preventDefault();
    box.classList.remove("dropping");
    for (const f of e.dataTransfer.files) void upload(f, "ref");
  });
  $("input").addEventListener("paste", (e) => {
    const files = [...(e.clipboardData?.files ?? [])];
    if (!files.length) return;
    e.preventDefault();
    for (const f of files) void upload(f, "ref");
  });
  $("clipBtn").innerHTML = ICON.clip;
  $("clipBtn").onclick = () => $("fileIn").click();
  $("fileIn").onchange = () => {
    for (const f of $("fileIn").files) void upload(f, "ref");
    $("fileIn").value = "";
  };
})();

// ---- what Claude is doing ----
const STUCK_MS = 3 * 60 * 1000;
const LONG_CHAT = 150_000; // tokens the AI reads again on every step
// Once a fix has been going for over a minute: what's taking the time, from what can be seen.
function whySlow(sum) {
  if (!sum?.working || !sum.turnStart || Date.now() - sum.turnStart < 60 * 1000) return "";
  const ev = S.session.events ?? [];
  const why = [];
  const t = sum.running;
  if (t && ["run", "render"].includes(t.type) && Date.now() - (t.ts ?? Date.now()) > 20 * 1000) why.push(t.type === "render" ? "הרינדור עצמו לוקח זמן" : `הפקודה הזאת רצה כבר ${since(Date.now() - t.ts)}`);
  let steps = 0;
  for (let i = ev.length - 1; i >= 0 && ev[i].kind !== "prompt"; i--) if (ev[i].kind === "tool" && ev[i].name !== "TodoWrite") steps++;
  if (steps >= 20) why.push(`כבר ${steps} צעדים בהערה הזאת`);
  if ((S.session.context ?? 0) > LONG_CHAT) why.push(`השיחה ארוכה (כ-${Math.round(S.session.context / 1000)} אלף טוקנים), אז כל צעד איטי יותר`);
  const waiting = S.notes.filter((n) => n.status === "queued" || n.status === "preparing").length;
  if (waiting) why.push(waiting === 1 ? "הערה אחת מחכה שהוא יסיים" : `${waiting} הערות מחכות שהוא יסיים`);
  return why.join(" · ");
}
function status() {
  const ev = S.session.events ?? [];
  const sum = summarize(ev, Date.now());
  const lastSign = Math.max(sum.last ?? 0, S.session.lastTs ?? 0) || null;
  const quiet = lastSign ? Date.now() - lastSign : null;
  const ours = !!S.run.active;
  if (!S.run.claude && !S.session.id) return { tone: "bad", what: "לא נמצא AI", sub: "התקינו Claude Code או OpenCode ופתחו את החלון מחדש." };
  if (ours && !sum.working) {
    // Nothing from it yet: it's starting. Something already, and quiet now: it's waiting, usually for a command it left running.
    const began = (sum.last ?? 0) > S.run.active.startedAt;
    return { tone: "work", what: began ? `${aiName()} ממתין לפקודה שרצה ברקע…` : `מפעיל את ${aiName()}…`, clock: since(Date.now() - S.run.active.startedAt), sum };
  }
  if (sum.working) {
    const turnClock = sum.turnStart ? since(Date.now() - sum.turnStart) : null;
    if (sum.running) {
      const t = sum.running;
      const runFor = Date.now() - (t.ts ?? Date.now());
      const out = { tone: "work", icon: t.type, what: t.type === "render" ? `מרנדר: ${t.label}` : t.label, clock: since(runFor), sub: turnClock ? `עובד כבר ${turnClock}` : "", sum };
      if (t.type !== "render" && quiet > 5 * 60 * 1000) Object.assign(out, { tone: "warn", sub: `אין חדש בצעד הזה כבר ${since(quiet)}. ייתכן שהוא תקוע.`, stuck: true });
      else if (!ours && quiet > 45 * 1000 && ["write", "run", "render"].includes(t.type))
        out.sub = `${out.sub ? out.sub + ". " : ""}לוקח זמן? בדקו את הטרמינל: אולי ${aiName()} שואל אתכם משהו.`;
      return out;
    }
    const thinking = ev.length && ev[ev.length - 1].kind === "thinking";
    const out = { tone: "work", what: thinking ? "חושב…" : "עובד…", clock: turnClock, sub: "", sum };
    if (quiet > STUCK_MS) Object.assign(out, { tone: "warn", what: `אין חדש מ-${aiName()}`, sub: `שום דבר חדש כבר ${since(quiet)}. ייתכן שהוא תקוע.`, stuck: true });
    return out;
  }
  if (S.run.last && !S.run.last.ok && Date.now() - S.run.last.at < 30 * 60 * 1000)
    return { tone: "bad", what: `${aiName()} נעצר`, sub: S.run.last.error || "הוא הסתיים עם שגיאה.", sum };
  if (S.session.id) return { tone: "ok", what: "מחכה לכם", sub: "עצרו את הסרטון איפה שמשהו לא בסדר וכתבו מה לשנות.", sum };
  return { tone: "idle", what: "שום דבר לא רץ", sub: "שלחו הודעה כאן, או הפעילו Claude Code או OpenCode בתיקייה הזאת בטרמינל. החלון יעקוב אחריו לבד.", sum };
}

function renderNow() {
  const s = status();
  if (s.tone === "work") s.why = whySlow(s.sum);
  // With the steps put away, the reason shows above the note box instead.
  const slow = $("slowHint");
  slow.hidden = !(s.why && !S.side);
  slow.innerHTML = slow.hidden ? "" : `<span><b>למה זה לוקח זמן:</b> ${esc(s.why)}</span>`;
  const card = $("nowCard");
  card.className = `now ${s.tone === "warn" ? "warn" : s.tone === "bad" ? "bad" : ""}`;
  const dot = s.tone === "work" ? (s.icon ? `<span class="spin"></span>` : `<span class="dot work"></span>`) : `<span class="dot ${s.tone}"></span>`;
  card.innerHTML = `<div class="row">${dot}<div class="what">${esc(s.what)}</div>${s.clock ? `<span class="clock">${esc(s.clock)}</span>` : ""}</div>${s.sub ? `<div class="sub">${esc(s.sub)}</div>` : ""}${s.why ? `<div class="sub why"><b>למה זה לוקח זמן:</b> ${esc(s.why)}</div>` : ""}${
    s.stuck && S.run.active ? `<div class="actions"><button class="btn" id="stuckStop">עצור אותו</button></div>` : ""
  }`;
  $("stuckStop")?.addEventListener("click", stopRun);
  const pill = $("statusPill");
  pill.innerHTML = `<span class="dot ${s.tone === "work" ? "work" : s.tone}"></span><b>${esc(s.tone === "work" ? `${aiName()} עובד` : s.what)}</b>${s.clock && s.tone === "work" ? `<span>${esc(s.clock)}</span>` : ""}`;
  return s;
}

function renderTodos(sum) {
  const todos = sum?.todos;
  if (!todos?.length) return ($("todos").innerHTML = "");
  const done = todos.filter((t) => t.status === "completed").length;
  $("todos").innerHTML = `<div class="head"><span>התוכנית של ${esc(aiName())}</span><span>${done} מתוך ${todos.length} בוצעו</span></div><div class="bar"><i style="width:${(done / todos.length) * 100}%"></i></div><ul>${todos
    .map((t) => `<li class="${esc(t.status)}"><span class="box">${t.status === "completed" ? "✓" : t.status === "in_progress" ? "›" : "·"}</span><span>${esc(t.text)}</span></li>`)
    .join("")}</ul>`;
}

function renderSteps(sum) {
  const ev = S.session.events ?? [];
  const results = new Map();
  for (const e of ev) if (e.kind === "result") results.set(e.id, e);
  const items = [];
  for (const e of ev) {
    if (e.kind === "prompt") items.push({ turn: true, text: e.text, ts: e.ts });
    else if (e.kind === "tool" && e.name !== "TodoWrite") items.push(e);
  }
  const shown = items.slice(-140);
  const list = $("steps");
  const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
  if (!shown.length) {
    list.innerHTML = `<li class="turn">עדיין אין צעדים</li>`;
    return;
  }
  const openId = sum?.running?.id;
  list.innerHTML = shown
    .map((e) => {
      if (e.turn) return `<li class="turn" title="${esc(e.text)}">${esc(e.text.length > 60 ? e.text.slice(0, 59) + "…" : e.text)}</li>`;
      const r = results.get(e.id);
      const open = !r && e.id === openId;
      const fail = r && !r.ok;
      const ic = open ? `<span class="spin"></span>` : fail ? ICON.x : r ? ICON[e.type] ?? ICON.run : ICON.wait;
      const dur = r && e.ts && r.ts ? (r.ts - e.ts >= 1000 ? since(r.ts - e.ts) : "") : open ? since(Date.now() - (e.ts ?? Date.now())) : "";
      return `<li class="${open ? "open" : ""} ${fail ? "fail" : ""} ${S.expanded.has(e.id) ? "expanded" : ""}" data-id="${esc(e.id)}" data-ts="${e.ts ?? ""}"><span class="ic">${ic}</span><span class="lbl" dir="${dirOf(e.label)}">${esc(e.label)}</span><span class="dur">${esc(dur)}</span>${
        e.detail ? `<span class="detail">${esc(e.detail)}${fail && r.preview ? `\n\n${esc(r.preview)}` : ""}</span>` : ""
      }</li>`;
    })
    .join("");
  list.querySelectorAll("li[data-id]").forEach((li) =>
    li.addEventListener("click", () => {
      const id = li.dataset.id;
      S.expanded.has(id) ? S.expanded.delete(id) : S.expanded.add(id);
      li.classList.toggle("expanded");
    }),
  );
  if (nearBottom) list.scrollTop = list.scrollHeight;
}

function renderActivity() {
  $("activityTitle").textContent = `מה ${aiName()} עושה`;
  const s = renderNow();
  renderTodos(s.sum);
  renderSteps(s.sum);
  renderUsage();
  renderComposer();
}

// ---- what it costs ----
function renderUsage() {
  const ev = S.session.events ?? [];
  let lastPrompt = -1;
  const latest = new Map();
  ev.forEach((e, i) => {
    if (e.kind === "prompt") lastPrompt = i;
    if (e.kind === "usage") latest.set(e.id, { e, i });
  });
  const total = { tokens: 0, cost: 0, known: false };
  const turn = { tokens: 0, cost: 0, known: false };
  for (const { e, i } of latest.values()) {
    for (const t of i > lastPrompt ? [total, turn] : [total]) {
      t.tokens += e.tokens ?? 0;
      if (typeof e.cost === "number") (t.cost += e.cost), (t.known = true);
    }
  }
  const el = $("usage");
  const agent = aiKey();
  const lim = S.run.limit;
  if (!total.tokens && !(agent === "claude" && lim)) return (el.innerHTML = "");
  // Closed by default: on a Claude plan nothing extra is charged, and dollar figures only confuse people.
  let open = false;
  try {
    open = localStorage.getItem("liveCutCosts") === "1";
  } catch {}
  const toggle = `<button type="button" class="btn sm costs-toggle" id="costsToggle" aria-expanded="${open}">כמה זה עולה? <span class="chev">${open ? "▴" : "▾"}</span></button>`;
  const bind = () =>
    $("costsToggle")?.addEventListener("click", () => {
      try {
        localStorage.setItem("liveCutCosts", open ? "0" : "1");
      } catch {}
      renderUsage();
    });
  if (!open) {
    el.innerHTML = toggle;
    return bind();
  }
  const model = agent === "opencode" ? modelInfo(S.session.model ?? S.settings.model) : null;
  const money = (t) => (t.known && agent !== "claude" ? ` · <span>${fmtCost(t.cost)}</span>` : "");
  const zero = (t) => (t.known && t.cost === 0 ? "zero" : "");
  let html = toggle;
  if (total.tokens) {
    html += `<div class="row"><span>השיחה הזאת</span><b class="${zero(total)}">${fmtTokens(total.tokens)} טוקנים${money(total)}</b></div>`;
    if (turn.tokens && turn.tokens !== total.tokens) html += `<div class="row"><span>הבקשה האחרונה</span><b class="${zero(turn)}">${fmtTokens(turn.tokens)} טוקנים${money(turn)}</b></div>`;
  }
  if (agent === "opencode") {
    const name = model?.name ?? S.session.model ?? S.settings.model ?? "";
    html += `<div class="note">${esc(name)}${model?.local ? ": רץ על המחשב שלכם, אז זה לא עולה כלום." : model?.free ? ": מודל חינמי, אז זה לא עולה כלום." : model ? `: $${model.input} קלט / $${model.output} פלט למיליון טוקנים.` : ""}</div>`;
  } else {
    if (lim?.used != null) {
      const label = { five_hour: "מגבלת 5 שעות", seven_day: "מגבלה שבועית", seven_day_opus: "מגבלה שבועית" }[lim.window] ?? "מגבלת המנוי";
      html += `<div class="row"><span>Claude · ${esc(label)}</span><b>${lim.used}% נוצלו</b></div><div class="meter"><i class="${lim.used >= 80 ? "high" : ""}" style="width:${Math.min(100, lim.used)}%"></i></div>`;
      if (lim.resetsAt) html += `<div class="note">מתאפס ${new Date(lim.resetsAt).toLocaleString("he-IL", { weekday: "short", hour: "numeric", minute: "2-digit" })}.</div>`;
    }
    html += `<div class="note">כלול במנוי Claude שלכם, לא יורד כסף נוסף. כשמגיעים ל-100% מחכים עד שהמגבלה מתאפסת.</div>`;
  }
  el.innerHTML = html;
  bind();
}

// ---- chat ----
function richText(t) {
  return esc(t)
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\n/g, "<br>")}</p>`)
    .join("");
}
const NOTE_STATE = {
  preparing: "מצלם את הפריים…",
  queued: "ממתין: נשלח ברגע שה-AI מתפנה",
  sent: "אצל Claude",
  done: "בוצע",
  failed: "לא נשלח",
  unknown: "נשלח",
};
const filesWord = (n) => (n === 1 ? "קובץ אחד" : `${n} קבצים`);
function renderChat() {
  const box = $("messages");
  $("exportBtn").hidden = !S.notes.some((n) => n.status !== "preparing");
  const nearBottom = S.chatToBottom || box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  S.chatToBottom = false;
  const sid = S.session.id;
  const items = [];
  for (const n of S.notes) {
    const mine = sid ? n.sessionId === sid || !n.sessionId : !n.sessionId;
    if (mine || n.status === "queued" || n.status === "preparing") items.push({ ts: n.createdAt, note: n });
  }
  for (const e of S.session.events ?? []) {
    if (e.kind === "text") items.push({ ts: e.ts ?? 0, text: e.text });
    else if (e.kind === "prompt" && !e.fromLite) items.push({ ts: e.ts ?? 0, terminal: e.text });
  }
  items.sort((a, b) => a.ts - b.ts);
  if (!items.length) {
    box.innerHTML = `<div class="chat-empty">עצרו את הסרטון ברגע שרוצים לשנות, סמנו בעיגול וכתבו כאן, למשל<br><b>"תגדיל את הכותרת"</b> או <b>"תוסיף כאן סאונד של וווש"</b>.</div>`;
    return;
  }
  box.innerHTML = items
    .slice(-160)
    .map((it) => {
      if (it.text != null) return `<div class="msg claude" dir="${dirOf(it.text)}"><div class="who">${esc(aiName())}</div>${richText(it.text.length > 3000 ? it.text.slice(0, 3000) + "…" : it.text)}</div>`;
      if (it.terminal != null) return `<div class="msg terminal"><div class="who">אתם, בטרמינל</div><div dir="${dirOf(it.terminal)}">${esc(it.terminal.length > 600 ? it.terminal.slice(0, 600) + "…" : it.terminal)}</div></div>`;
      const n = it.note;
      const where = n.time != null ? `<span class="at" data-note="${n.id}" data-seek="${n.time}" data-src="${esc(n.source ?? "")}" data-entry="${esc(n.entry ?? "")}">${ICON.wait.replace("<svg", '<svg width="11" height="11"')} ${fmt(n.time)}${n.source && n.source !== "live" ? ` · ${esc(base(n.source))}` : ""}</span>` : "";
      const pic = n.picture ? `<img src="/p/${encPath(n.picture)}" alt="הפריים שעצרתם עליו" data-note="${n.id}" data-seek="${n.time}" data-src="${esc(n.source ?? "")}" data-entry="${esc(n.entry ?? "")}">` : "";
      const state = n.undone
        ? "השינוי בוטל"
        : n.status === "failed"
          ? `לא נשלח: ${esc(n.error ?? "")}`
          : n.status === "sent"
            ? `אצל ${esc(AI_NAMES[n.agent] ?? aiName())}`
            : esc(NOTE_STATE[n.status] ?? "") + (n.status === "done" && n.changed ? (n.changed.count ? ` · שינה ${filesWord(n.changed.count)}` : " · לא שינה קבצים") : "");
      const u = null; // costs live in the closed "how much does it cost" box, not under each note
      const cost = u
        ? `<span class="cost">· ${fmtTokens(u.tokens)} טוקנים${u.cost != null ? ` · ${fmtCost(u.cost)}${u.apiPrice ? " במחירי API" : ""}` : ""}${u.notes > 1 ? ` ל-${u.notes} הערות` : ""}</span>`
        : "";
      const icon = n.undone ? ICON.undo : n.status === "done" ? ICON.check : n.status === "failed" ? ICON.x : n.status === "sent" ? `<span class="spin"></span>` : ICON.wait;
      const small = (i) => i.replace("<svg", '<svg width="14" height="14"');
      const acts = [];
      if (n.status === "queued" || n.status === "failed") acts.push(`<button class="btn sm" data-cancel="${n.id}">${small(ICON.trash)}הסר</button>`);
      if (n.status === "queued" && S.waiting && !S.run.active) acts.push(`<button class="btn sm" data-sendnow="1">שלח עכשיו</button>`);
      // Undo: puts the folder back as it was before this note. Only when something changed and the copy is still kept.
      if (n.status === "done" && n.snapshot && !n.undone && n.changed?.count !== 0)
        acts.push(`<button class="btn sm undo" data-undo="${n.id}" ${S.run.active ? 'disabled title="אפשר לבטל כשה-AI מסיים"' : 'title="מחזיר את התיקייה בדיוק למצב שלפני ההערה הזאת"'}>${small(ICON.undo)}בטל את השינוי הזה</button>`);
      if (n.render && n.made?.length)
        acts.push(`<button class="btn sm" data-reveal="${n.id}" title="${esc(n.savedTo?.[n.savedTo.length - 1] ?? n.made[n.made.length - 1])}">הצג בתיקייה</button>`);
      if (canCompare(n))
        acts.push(
          S.shooting.has(n.id)
            ? `<button class="btn sm cmp" disabled><span class="spin"></span>מצלם את האחרי…</button>`
            : S.cmp?.id === n.id
              ? `<button class="btn sm cmp on" data-compare="${n.id}" title="סוגר את ההשוואה וחוזר לסרטון">${small(ICON.x)}סגור לפני / אחרי</button>`
              : `<button class="btn sm cmp" data-compare="${n.id}" title="אותו פריים לפני השינוי ואחריו">${small(ICON.compare)}לפני / אחרי</button>`,
        );
      if ((n.status === "done" || n.undone) && n.time != null && !n.cleared)
        acts.push(`<button class="btn sm" data-clear="${n.id}" title="מוריד את הסימון מהטיימליין. ההערה נשארת כאן.">${small(ICON.x)}נקה מהטיימליין</button>`);
      if ((n.status === "done" || n.status === "unknown" || n.undone) && n.time != null && n.cleared)
        acts.push(`<button class="btn sm" data-unclear="${n.id}" title="מחזיר את הסימון של התיקון הזה לטיימליין">${small(ICON.undo)}החזר לטיימליין</button>`);
      if (n.undone && n.redo) acts.push(`<button class="btn sm" data-redo="${n.id}" ${S.run.active ? "disabled" : ""}>${small(ICON.redo)}החזר את השינוי</button>`);
      const actions = acts.length ? `<div class="note-actions">${acts.join("")}</div>` : "";
      const atts = n.attach?.length
        ? `<div class="atts">${n.attach.map((a) => (isImage(a.path) ? `<img src="/p/${encPath(a.path)}" alt="" title="${esc(a.path)}">` : `<span title="${esc(a.path)}">${esc(base(a.path))}</span>`)).join("")}</div>`
        : "";
      return `<div class="msg me ${n.status === "failed" ? "failed" : ""} ${n.undone ? "undone" : ""}" data-msg="${n.id}">${where}${pic}<div class="text" dir="${dirOf(n.text)}">${esc(n.text)}</div>${atts}<div class="state"><span class="ic" style="width:13px;height:13px;display:inline-grid">${icon.replace("<svg", '<svg width="13" height="13"')}</span>${state}${n.undone ? "" : cost}</div>${actions}</div>`;
    })
    .join("");
  box.querySelectorAll("[data-seek]").forEach((el) =>
    el.addEventListener("click", () => {
      const src = el.dataset.src;
      const want = src === "live" ? { type: "live", entry: el.dataset.entry } : src ? { type: "file", path: src } : null;
      const t = Number(el.dataset.seek);
      const marks = S.notes.find((x) => x.id === el.dataset.note)?.marks;
      const circle = () => marks?.length && showMarks(marks, t);
      if (want && (want.type !== S.source?.type || (want.type === "live" ? want.entry !== S.source.entry : want.path !== S.source.path))) {
        if (want.type === "live" && !S.entries.includes(want.entry)) return;
        if (want.type === "file" && !S.videos.some((v) => v.path === want.path)) return;
        setSource(want);
        setTimeout(() => (seek(t), circle()), 600);
      } else {
        pause();
        seek(t);
        circle();
      }
    }),
  );
  // A picture that was never saved properly (older versions, on some drives): no broken-image box.
  box.querySelectorAll("img").forEach((img) => img.addEventListener("error", () => img.remove(), { once: true }));
  box.querySelectorAll("[data-cancel]").forEach((b) => b.addEventListener("click", () => api("/api/cancel", { id: b.dataset.cancel })));
  box.querySelectorAll("[data-clear]").forEach((b) => b.addEventListener("click", () => clearFixes({ ids: [b.dataset.clear] })));
  box.querySelectorAll("[data-unclear]").forEach((b) => b.addEventListener("click", () => api("/api/clear", { restore: true, ids: [b.dataset.unclear] })));
  box.querySelectorAll("[data-sendnow]").forEach((b) => b.addEventListener("click", () => api("/api/send-now", {})));
  box.querySelectorAll("[data-reveal]").forEach((b) => b.addEventListener("click", async () => {
    const r = await api("/api/reveal", { id: b.dataset.reveal });
    if (r.error) toast(r.error);
  }));
  box.querySelectorAll("[data-compare]").forEach((b) => b.addEventListener("click", () => (S.cmp?.id === b.dataset.compare ? closeCompare() : openCompare(b.dataset.compare))));
  box.querySelectorAll("[data-undo]").forEach((b) => b.addEventListener("click", () => undoChange(b.dataset.undo, b)));
  box.querySelectorAll("[data-redo]").forEach((b) => b.addEventListener("click", () => redoChange(b.dataset.redo, b)));
  if (nearBottom) {
    box.scrollTop = box.scrollHeight;
    // Pictures load after this; keep the newest message in view once they do.
    box.querySelectorAll("img").forEach((img) => img.complete || img.addEventListener("load", () => (box.scrollTop = box.scrollHeight), { once: true }));
  }
}

// ---- undoing a change the AI made ----
async function undoChange(id, btn) {
  const n = S.notes.find((x) => x.id === id);
  if (!n) return;
  // Notes sent after this one built on it, so they're undone with it.
  const from = n.sentAt ?? n.createdAt;
  const later = S.notes.filter((x) => x !== n && x.snapshot && x.status === "done" && !x.undone && (x.sentAt ?? x.createdAt) >= from).length;
  if (later && !confirm(later === 1 ? "זה יבטל גם את ההערה ששלחתם אחריה. להמשיך?" : `זה יבטל גם את ${later} ההערות ששלחתם אחריה. להמשיך?`)) return;
  if (btn) (btn.disabled = true), (btn.textContent = "מבטל…");
  const r = await api("/api/undo", { id });
  if (r.error) {
    toast(r.error);
    renderChat();
    return;
  }
  toast(r.touched ? "השינוי בוטל. התצוגה חזרה לגרסה שלפני ההערה." : "השינוי בוטל.", "החזר", () => redoChange(id), 12000);
}
async function redoChange(id, btn) {
  if (btn) (btn.disabled = true), (btn.textContent = "מחזיר…");
  const r = await api("/api/redo", { id });
  if (r.error) {
    toast(r.error);
    renderChat();
    return;
  }
  toast("השינוי חזר.");
}

// ======================================================================
// Before / after: the same frame before a change and after it, over the preview
// ======================================================================
// A finished change to a live preview that still stands, with a picture from before it (same rule as the server's).
const compareEntry = (n) => (n?.source === "live" ? n.entry : n?.cmpEntry) || null;
const canCompare = (n) =>
  !!n && (n.status === "done" || n.status === "unknown") && !n.undone && n.time != null && !!compareEntry(n) && !!(n.before || n.picture) && n.changed?.count !== 0;
Object.assign(S, { shooting: new Set(), cmp: null });
const cmpEl = document.createElement("div");
cmpEl.id = "compare";
cmpEl.className = "compare";
cmpEl.hidden = true;
$("viewer").appendChild(cmpEl);

async function openCompare(id) {
  let n = S.notes.find((x) => x.id === id);
  if (!canCompare(n) || S.shooting.has(id)) return;
  if (S.playing) pause();
  // The "after" picture is taken when the AI finishes. A note from before this existed gets one now.
  S.shooting.add(id);
  renderChat();
  const r = await api("/api/after", { id });
  S.shooting.delete(id);
  if (r.error) {
    renderChat();
    return toast(r.error);
  }
  // The note with its new picture arrives on the events line; it's usually here already.
  for (let i = 0; i < 40 && !S.notes.find((x) => x.id === id)?.after; i++) await new Promise((res) => setTimeout(res, 50));
  renderChat();
  n = S.notes.find((x) => x.id === id);
  if (!canCompare(n) || !n.after) return;
  S.cmp = { id, mode: S.cmp?.mode ?? localStorage.getItem("lc-cmp-mode") ?? "slide", pos: 0.5, circle: true, w: S.w || 16, h: S.h || 9 };
  renderCompare();
  renderChat();
}
function closeCompare() {
  if (!S.cmp) return;
  S.cmp = null;
  cmpEl.hidden = true;
  cmpEl.innerHTML = "";
  renderChat();
}
function renderCompare() {
  const c = S.cmp;
  const n = c && S.notes.find((x) => x.id === c.id);
  if (!c || !canCompare(n) || !n.after) return closeCompare();
  const clean = !!n.before;
  const hasCircle = clean && n.marks?.length > 0;
  const before = `/p/${encPath(n.before ?? n.picture)}`;
  const after = `/p/${encPath(n.after)}?v=${n.afterAt ?? 0}`;
  const afterWord = n.afterLate ? "המצב עכשיו" : "אחרי";
  const beforeWord = n.cmpEntry ? "לפני (מהרינדור)" : "לפני";
  const small = (i) => i.replace("<svg", '<svg width="14" height="14"');
  cmpEl.hidden = false;
  cmpEl.className = `compare ${c.mode}`;
  // "Before" sits on the right and "after" on the left: that's the way Hebrew reads.
  cmpEl.innerHTML =
    `<div class="cmp-area">` +
    (c.mode === "side"
      ? `<div class="cmp-frame"><img class="cmp-a" src="${after}" alt="${afterWord}"><span class="cmp-tag after">${afterWord}</span></div>` +
        `<div class="cmp-frame"><img class="cmp-b" src="${before}" alt="לפני"><canvas class="cmp-circle"></canvas><span class="cmp-tag before">${beforeWord}</span></div>`
      : `<div class="cmp-frame slide"><img class="cmp-a" src="${after}" alt="${afterWord}">` +
        `<div class="cmp-top"><img class="cmp-b" src="${before}" alt="לפני"><canvas class="cmp-circle"></canvas></div>` +
        `<div class="cmp-bar"><i>${ICON.compare}</i></div><span class="cmp-tag after">${afterWord}</span><span class="cmp-tag before">${beforeWord}</span></div>`) +
    `</div>` +
    `<button type="button" class="cmp-x" data-cmp="close" title="חזרה לסרטון (Esc)">${small(ICON.x)}חזרה לסרטון</button>` +
    `<div class="cmp-tools">` +
    `<button type="button" class="btn sm" data-cmp="mode">${small(c.mode === "side" ? ICON.compare : ICON.side)}${c.mode === "side" ? "פס גרירה" : "זה לצד זה"}</button>` +
    (hasCircle ? `<button type="button" class="btn sm ${c.circle ? "on" : ""}" data-cmp="circle"><span class="dotm"></span>${c.circle ? "הסתר עיגול" : "הצג עיגול"}</button>` : "") +
    `<span class="cmp-at">${fmt(n.time)}</span>` +
    (n.afterLate ? `<span class="cmp-note">ה"אחרי" צולם עכשיו, אז הוא כולל גם תיקונים מאוחרים יותר.</span>` : "") +
    `<span class="spacer"></span>` +
    `<button type="button" class="btn sm" data-cmp="close">${small(ICON.x)}סגור <kbd>Esc</kbd></button>` +
    `</div>`;
  const a = cmpEl.querySelector(".cmp-a");
  const b = cmpEl.querySelector(".cmp-b");
  // The picture's own shape decides the frame's.
  const sized = () => {
    if (!S.cmp || !a.naturalWidth) return;
    S.cmp.w = a.naturalWidth;
    S.cmp.h = a.naturalHeight;
    layoutCompare();
  };
  a.complete ? sized() : a.addEventListener("load", sized, { once: true });
  // An old clean frame that's gone: the picture with the circle on it is still there.
  if (clean && n.picture) b.addEventListener("error", () => ((b.src = `/p/${encPath(n.picture)}`), cmpEl.querySelectorAll(".cmp-circle, [data-cmp=circle]").forEach((el) => el.remove())), { once: true });
  cmpEl.querySelectorAll("[data-cmp=close]").forEach((b) => b.addEventListener("click", closeCompare));
  cmpEl.querySelector("[data-cmp=mode]").addEventListener("click", () => {
    c.mode = c.mode === "side" ? "slide" : "side";
    localStorage.setItem("lc-cmp-mode", c.mode);
    renderCompare();
  });
  cmpEl.querySelector("[data-cmp=circle]")?.addEventListener("click", () => ((c.circle = !c.circle), renderCompare()));
  const frame = cmpEl.querySelector(".cmp-frame.slide");
  if (frame) {
    const move = (e) => {
      const r = frame.getBoundingClientRect();
      c.pos = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      placeBar();
    };
    frame.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      frame.setPointerCapture(e.pointerId);
      frame.classList.add("dragging");
      move(e);
    });
    frame.addEventListener("pointermove", (e) => frame.hasPointerCapture(e.pointerId) && move(e));
    const end = () => frame.classList.remove("dragging");
    frame.addEventListener("pointerup", end);
    frame.addEventListener("pointercancel", end);
  }
  layoutCompare();
}
function placeBar() {
  const c = S.cmp;
  const top = cmpEl.querySelector(".cmp-top");
  if (!c || !top) return;
  // "Before" shows to the right of the bar.
  top.style.clipPath = `inset(0 0 0 ${(c.pos * 100).toFixed(2)}%)`;
  cmpEl.querySelector(".cmp-bar").style.left = `${(c.pos * 100).toFixed(2)}%`;
}
function layoutCompare() {
  const c = S.cmp;
  const area = cmpEl.querySelector(".cmp-area");
  if (!c || !area) return;
  const box = area.getBoundingClientRect();
  const frames = [...cmpEl.querySelectorAll(".cmp-frame")];
  const gap = 10;
  const availW = (box.width - gap * (frames.length - 1)) / frames.length;
  const s = Math.min(availW / c.w, box.height / c.h) || 0;
  for (const f of frames) Object.assign(f.style, { width: `${Math.floor(c.w * s)}px`, height: `${Math.floor(c.h * s)}px` });
  const n = S.notes.find((x) => x.id === c.id);
  const cv = cmpEl.querySelector(".cmp-circle");
  if (cv) {
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.max(1, Math.round(c.w * s * dpr));
    cv.height = Math.max(1, Math.round(c.h * s * dpr));
    if (c.circle && n?.before && n.marks?.length) paintStrokes(cv.getContext("2d"), n.marks, cv.width, cv.height);
  }
  placeBar();
}
new ResizeObserver(layoutCompare).observe($("viewer"));

function renderAtTag() {
  const tag = document.querySelector("#atChip .tag.live-t");
  if (tag) tag.textContent = fmt(S.t);
}
function renderComposer() {
  const chip = $("atChip");
  if (S.source && S.dur > 0) {
    const where = S.source.type === "live" ? "התצוגה החיה" : base(S.source.path);
    const n = S.marks.length && !S.marksSent ? S.marks.length : 0;
    chip.innerHTML = S.attach
      ? `<span class="tag live-t">${fmt(S.t)}</span><span class="where">${S.playing ? "נעצר כשמקלידים" : n ? (n === 1 ? "עם העיגול שלכם" : `עם ${n} העיגולים שלכם`) : `על ${esc(where)}`}</span><span class="spacer"></span><button type="button" class="btn sm" id="detach" title="ההערה לא תהיה קשורה לרגע מסוים">לא משנה הרגע</button>`
      : `<span class="tag off">לכל הסרטון</span><span class="spacer"></span><button type="button" class="btn sm" id="attach">קשר לרגע ${fmt(S.t)}</button>`;
    $("detach")?.addEventListener("click", () => ((S.attach = false), renderComposer()));
    $("attach")?.addEventListener("click", () => ((S.attach = true), renderComposer()));
  } else chip.innerHTML = "";
  const busy = !!S.run.active;
  $("stopBtn").classList.toggle("show", busy);
  $("sendBtn").textContent = busy || S.waiting ? "הוסף הערה" : "שלח";
  let hint = "";
  if (!S.run.claude) hint = "לא נמצא AI במחשב הזה (Claude Code או OpenCode).";
  else if (busy) hint = `${aiName()} עובד. הערות חדשות נשלחות ברגע שהוא מסיים.`;
  else if (S.waiting === "outside" && S.outside.busy) hint = "ההערות נשלחות כשהעריכה מבחוץ נגמרת.";
  else if (S.waiting) hint = `${aiName()} עסוק בטרמינל. ההערות נשלחות כשהוא מסיים.`;
  else if (!S.session.id) hint = `זה יפתח שיחה חדשה עם ${aiName()} בתיקייה הזאת.`;
  $("composerHint").textContent = hint;
}

// Someone else is editing this folder right now (another Claude conversation, most likely): say so, and hold notes.
function renderOutside() {
  const el = $("outsideHint");
  const on = !!S.outside?.busy && !S.run.active;
  el.hidden = !on;
  if (!on) return;
  const held = S.notes.filter((n) => n.status === "queued").length;
  const files = (S.outside.files ?? []).map((f) => f.split("/").pop()).slice(-2);
  el.innerHTML =
    `<span><b>משהו אחר עורך את התיקייה הזאת עכשיו</b>, כנראה שיחה אחרת של Claude${files.length ? ` (<span dir="ltr">${files.map(esc).join(", ")}</span>)` : ""}. ` +
    `${held ? (held === 1 ? "ההערה שלך תישלח" : "ההערות שלך יישלחו") : "הערה שתכתבו תישלח"} כשהעריכה נגמרת, כדי ששני עורכים לא ידרסו זה את זה.</span>` +
    (held ? `<span class="acts"><button type="button" class="btn sm ghost" id="outsideGo">שלח בכל זאת</button></span>` : "");
  $("outsideGo")?.addEventListener("click", () => api("/api/send-now", {}));
}

function renderSessionPick() {
  const sel = $("sessionPick");
  const opts = S.sessions.map(
    (s) => `<option value="${esc(s.agent)}:${esc(s.id)}" ${s.id === S.session.id ? "selected" : ""}>${s.agent === "opencode" ? "OpenCode · " : ""}${esc(s.title.length > 46 ? s.title.slice(0, 45) + "…" : s.title)} · ${ago(s.mtime)}${s.elsewhere ? " · נפתחה בתיקייה אחרת" : ""}</option>`,
  );
  if (S.session.id && !S.sessions.some((s) => s.id === S.session.id)) opts.unshift(`<option value="${esc(S.session.agent)}:${esc(S.session.id)}" selected>${esc(S.session.title || "השיחה הזאת")}</option>`);
  if (!S.session.id) opts.unshift(`<option value="" selected>שיחה חדשה</option>`);
  opts.push(`<option value="__new">+ שיחה חדשה</option>`);
  sel.innerHTML = opts.join("");
  $("openChatBtn").hidden = S.session.appChat == null;
  $("openChatBtn").title = S.session.appChat ? `פותח באפליקציה של Claude את הצ׳אט "${S.session.appChat}"` : "פותח את השיחה הזאת באפליקציה של Claude";
}
$("sessionPick").addEventListener("change", (e) => {
  const v = e.target.value;
  if (v === "__new" || !v) return void api("/api/follow", { id: null });
  const i = v.indexOf(":");
  void api("/api/follow", { agent: v.slice(0, i), id: v.slice(i + 1) });
});
$("openChatBtn").addEventListener("click", async () => {
  const r = await api("/api/open-chat", {});
  if (!r?.ok) toast("לא מצאתי את השיחה הזאת באפליקציה של Claude");
  // The notes went to a copy of that chat (so the two never write over each other): it doesn't show what they did.
  else if (r.copy) toast("פתחתי את השיחה המקורית באפליקציה. התיקונים מ-Live Cut נעשו בעותק שלה, אז הם לא מופיעים שם.", null, null, 9000);
});
$("newChatBtn").addEventListener("click", () => api("/api/follow", { id: null }));
// The list of fixes as a page to print or save as a PDF, in a new tab.
$("exportBtn").addEventListener("click", () => window.open(`/export?t=${encodeURIComponent(TOKEN)}`, "_blank", "noopener"));

// ---- the AI and model picker ----
function renderAi() {
  const row = $("aiRow");
  const st = S.settings;
  const installed = Object.entries(st.agents ?? {}).filter(([, on]) => on).map(([k]) => k);
  if (!installed.length) return (row.innerHTML = `<label>לא נמצא AI: התקינו Claude Code או OpenCode.</label>`);
  const locked = !!S.session.id; // a session goes on with the AI it started with
  const agent = locked ? S.session.agent : st.agent;
  const agentSel = `<select id="agentPick" ${locked || installed.length < 2 ? "disabled" : ""} title="${locked ? "השיחה ממשיכה עם ה-AI שהתחילה איתו. פתחו שיחה חדשה כדי להחליף." : "איזה AI מקבל את ההערות"}">${["claude", "opencode"]
    .filter((k) => installed.includes(k) || k === agent)
    .map((k) => `<option value="${k}" ${k === agent ? "selected" : ""}>${k === "claude" ? "Claude Code" : "OpenCode"}</option>`)
    .join("")}</select>`;
  let modelSel = "";
  let why = "";
  if (agent === "opencode") {
    const current = st.model ?? S.session.model;
    const list = st.models.length ? st.models : current ? [{ id: current, name: current }] : [];
    modelSel = `<select id="modelPick" title="המודל ש-OpenCode ישתמש בו להערה הבאה">${list
      .map((m) => `<option value="${esc(m.id)}" ${m.id === current ? "selected" : ""}>${esc(m.name)}${m.local ? " · במחשב הזה" : m.free ? " · חינם" : m.input != null ? ` · $${m.input}/$${m.output}` : ""}${m.image ? " · רואה תמונות" : ""}</option>`)
      .join("")}</select>`;
    const m = modelInfo(current);
    if (m?.free) modelSel += `<span class="free">${m.local ? "מקומי · חינם" : "חינם"}</span>`;
    const w = st.localWarning;
    if (m?.local && w?.model === m.id)
      why = `Ollama נותן למודל הזה רק ${w.context.toLocaleString()} טוקנים של זיכרון, מעט מדי להוראות שלו. פתחו את Ollama, Settings, וקבעו Context length ל-32k או יותר, ואז שלחו שוב.`;
    else if (m?.local) why = "רץ על המחשב שלכם: חינם ופרטי, אבל איטי יותר. סמנו בעיגול למה הכוונה: זה אומר למודל בדיוק איזו שורה לשנות.";
    else if (m && !m.image) why = "המודל הזה לא רואה תמונות: הוא מקבל את השנייה המדויקת, לא את הפריים.";
  }
  if (agent === "claude") {
    const cur = st.claudeModel ?? "";
    modelSel = `<select id="claudeModelPick" title="המודל ש-Claude ישתמש בו להערה הבאה. מודל קל עונה מהר יותר; לתיקונים מסובכים עדיף החזק.">${[["", "המודל הרגיל שלכם"], ["sonnet", "Sonnet · מומלץ לעריכה"], ["haiku", "Haiku · לתיקונים קטנים"], ["opus", "Opus · לשינויים גדולים"]]
      .map(([id, name]) => `<option value="${id}" ${id === cur ? "selected" : ""}>${name}</option>`)
      .join("")}</select>`;
    // One line on what the picked model is good for, so the choice isn't a guess.
    why ||= {
      "": "מה שמוגדר אצלכם ב-Claude Code. לרוב זה המודל הכבד, אז לעריכה מהירה עדיף לבחור Sonnet.",
      sonnet: "מהיר ומבין גם הערות שדורשות מחשבה: תזמון, אנימציה, כמה אלמנטים ביחד.",
      haiku: "הכי מהיר. טוב לתיקון קטן וברור (צבע, טקסט, גודל, מיקום); בהערה מורכבת הוא עלול לפספס.",
      opus: "הכי חזק והכי איטי. לסצנה חדשה, למבנה מחדש, או כשהאחרים לא הצליחו.",
    }[cur];
  }
  row.innerHTML = `<label>AI</label>${agentSel}${modelSel}${why ? `<span class="why">${esc(why)}</span>` : ""}`;
  $("agentPick")?.addEventListener("change", (e) => api("/api/settings", { agent: e.target.value }));
  $("modelPick")?.addEventListener("change", (e) => api("/api/settings", { model: e.target.value }));
  $("claudeModelPick")?.addEventListener("change", (e) => api("/api/settings", { claudeModel: e.target.value || null }));
}

// ---- a long conversation is a slow one: offer a new one that starts from what this one knows ----
function renderLong() {
  const el = $("longHint");
  const ctx = S.session.context ?? 0;
  const moving = S.notes.some((n) => n.handoff && ["queued", "sent", "preparing"].includes(n.status));
  const show = !!S.session.id && (moving || (ctx > LONG_CHAT && !S.run.active && sessionStorage.getItem("lc-long-no") !== S.session.id));
  el.hidden = !show;
  if (!show) return void (el.innerHTML = "");
  el.innerHTML = moving
    ? `<span>${esc(aiName())} כותב סיכום של הפרויקט. כשיסיים, ההערה הבאה תפתח שיחה חדשה שמתחילה ממנו.</span>`
    : `<span>השיחה הזאת ארוכה (כ-${Math.round(ctx / 1000)} אלף טוקנים), ו-${esc(aiName())} קורא את כולה מחדש בכל צעד. שיחה חדשה תהיה מהירה יותר.</span>` +
      `<span class="acts"><button type="button" class="btn sm" id="longGo" title="${esc(aiName())} כותב קודם סיכום של מה שהוא יודע על הפרויקט, והשיחה החדשה קוראת אותו">שיחה חדשה עם הזיכרון</button><button type="button" class="btn sm ghost" id="longNo">לא עכשיו</button></span>`;
  $("longGo")?.addEventListener("click", async () => {
    const r = await api("/api/fresh", {});
    if (r.error) toast(r.error);
  });
  $("longNo")?.addEventListener("click", () => (sessionStorage.setItem("lc-long-no", S.session.id), renderLong()));
}

S.handoffSeen = new Set();
S.handoffReady = false; // the first list of notes is history, not news
// ---- sending ----
async function sendNote(text, { anyMoment = false, render = null, edit = null } = {}) {
  text = text.trim();
  if (!text && !(S.files.some((f) => f.path) && !edit && !render)) return;
  if (S.files.some((f) => f.up)) return toast("רגע, הקבצים עוד עולים.");
  if (S.playing) pause();
  const body = { text };
  if (render) body.render = render;
  if (edit) body.edit = edit;
  const files = S.files.filter((f) => f.path);
  if (files.length) body.attach = files.map(({ path, at, kind }) => ({ path, at, kind }));
  const circled = !anyMoment && S.attach && S.marks.length > 0;
  if (!anyMoment && S.attach && S.source && S.dur > 0) {
    body.time = Math.round(S.t * 1000) / 1000;
    if (S.source.type === "live") Object.assign(body, { source: "live", entry: S.source.entry });
    else body.source = S.source.path;
    if (circled) {
      body.region = marksBox();
      body.marks = S.marks;
      if (S.source.type === "live") body.inside = insideCircle(body.region);
    }
    // With a circle, or from a video file, the picture is made here; a plain live frame is taken by the tool.
    if (circled || S.source.type === "file") {
      $("composerHint").textContent = "מצלם את הפריים…";
      body.picture = await composePicture();
      if (circled && S.source.type === "file") body.cleanPicture = (await composePicture({ strokes: false })) ?? undefined;
      // The same frame without the circle, for before / after.
      if (circled && S.source.type === "live") body.clean = (await prefetchFrame()) ?? undefined;
    }
  }
  S.chatToBottom = true;
  const r = await api("/api/note", body);
  if (!r.error && files.length) (S.files = S.files.filter((f) => !files.includes(f))), renderAttach();
  if (r.error) toast(r.error);
  // The circle stays on the frame while the AI works, so you see the change land in it.
  else if (circled) showMarks(S.marks, S.marksAt);
  renderComposer();
}
$("composer").addEventListener("submit", (e) => {
  e.preventDefault();
  const v = $("input").value;
  $("input").value = "";
  inputDir();
  void sendNote(v);
});
// The frame's picture takes a while on a big project, so it's asked for as soon as you start typing about a paused
// moment: by the time the note is sent it's usually ready.
$("input").addEventListener("input", () => {
  if ($("input").value.trim() && S.attach && !S.playing && S.source?.type === "live") void prefetchFrame();
});
$("input").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    $("composer").requestSubmit();
  }
});
$("input").addEventListener("focus", () => S.playing && pause());
// The note box is right to left (the placeholder's ? included) until you type something with no Hebrew in it.
const inputDir = () => ($("input").dir = $("input").value.trim() ? dirOf($("input").value) : "rtl");
$("input").addEventListener("input", inputDir);
$("input").addEventListener("input", () => S.marks.length && !S.marksSent && prefetchFrame());
// ---- render: pick the settings, then the AI is asked to render with exactly those ----
const RENDER = {
  quality: [["draft", "טיוטה מהירה"], ["normal", "רגילה"], ["delivery", "מסירה ללקוח"]],
  format: [["mp4", "MP4"], ["mov", "MOV ProRes"], ["gif", "GIF"], ["mp3", "סאונד בלבד · MP3"], ["wav", "סאונד בלבד · WAV"]],
  fps: [[0, "כמו הפרויקט"], [25, "25"], [30, "30"], [60, "60"]],
};
function renderSaved() {
  let v = {};
  try {
    v = JSON.parse(localStorage.getItem("lc-render") || "{}") || {};
  } catch {}
  const pick = (k, d) => (RENDER[k].some(([id]) => id === v[k]) ? v[k] : d);
  return { quality: pick("quality", "normal"), format: pick("format", "mp4"), fps: pick("fps", 0), size: v.size === "4k" ? "4k" : "project", what: "all" };
}
/** "1:07.5", "67.5" or "67" as seconds; null if it isn't a time. */
function parseTime(text) {
  const m = /^\s*(?:(\d+):)?(\d+(?:\.\d+)?)\s*$/.exec(String(text));
  return m ? Number(m[1] ?? 0) * 60 + Number(m[2]) : null;
}
function openRender() {
  const c = renderSaved();
  const r = S.range?.b != null ? S.range : null;
  const dur = S.dur || 0;
  // The part to render: the loop if one is marked, otherwise from where the video is paused to its end.
  const part = r ? { a: r.a, b: r.b } : { a: S.t > 0.05 && S.t < dur - 0.2 ? S.t : 0, b: dur };
  if (r) c.what = "range";
  const audio = () => c.format === "mp3" || c.format === "wav";
  const big = Math.max(S.w || 0, S.h || 0) >= 3840;
  if (big) c.size = "project";
  const group = (key, label, opts, hint = "") =>
    `<div class="rg-label">${label}</div><div class="rg" data-key="${key}">${opts
      .map(([id, name, off]) => `<button type="button" class="chipbtn ${c[key] === id ? "on" : ""}" data-val="${id}" ${off ? "disabled" : ""}>${name}</button>`)
      .join("")}</div>${hint ? `<p class="rg-hint">${hint}</p>` : ""}`;
  const ltr = (t) => `<bdi dir="ltr">${t}</bdi>`;
  $("renderDlg").innerHTML =
    `<div class="help-card render-card" role="dialog" aria-label="רינדור">` +
    `<h2>רינדור</h2>` +
    group("quality", "איכות", RENDER.quality) +
    group("size", "גודל", [["project", `כמו הפרויקט ${S.w && S.h ? ltr(`(${S.w}×${S.h})`) : ""}`], ...(big ? [] : [["4k", "4K"]])]) +
    group("what", "מה לרנדר", [["all", "כל הסרטון"], ["range", "רק קטע"]]) +
    `<div class="rg-part" id="rgPart" ${c.what === "range" ? "" : "hidden"}>` +
    `<label>מ-<input id="rgFrom" dir="ltr" inputmode="decimal" value="${fmt(part.a)}"></label><button type="button" class="link" data-now="rgFrom">הרגע הנוכחי</button>` +
    `<label>עד<input id="rgTo" dir="ltr" inputmode="decimal" value="${fmt(part.b)}"></label><button type="button" class="link" data-now="rgTo">הרגע הנוכחי</button>` +
    `<p class="rg-hint">${r ? "זה הקטע שסימנתם. אפשר לשנות את הזמנים." : `כתבו זמנים (למשל ${ltr("0:07.5")}), או עצרו את הסרטון ברגע הרצוי ולחצו ״הרגע הנוכחי״.`}</p>` +
    `</div>` +
    group("format", "סוג קובץ", RENDER.format) +
    group("fps", "קצב פריימים", RENDER.fps) +
    `<div class="rg-label">לאן לשמור</div><div class="rg" id="rgOut"></div><p class="rg-hint" id="rgOutHint"></p>` +
    `<p class="rg-hint" id="rgAudio" hidden>בסאונד בלבד יוצא קובץ שמע, בלי תמונה. האיכות, הגודל וקצב הפריימים לא משפיעים עליו.</p>` +
    `<div class="row"><button class="btn primary" id="renderGo">רנדר</button><button class="btn ghost" id="renderNo">ביטול</button></div>` +
    `</div>`;
  $("renderDlg").hidden = false;
  // Where the result goes: always the project's renders folder (so it shows in History), and a copy in a folder of
  // your own if you picked one. The folder is picked in the computer's own chooser and remembered.
  const drawOut = () => {
    const dir = S.settings?.renderDir || null;
    if (!dir) c.out = false;
    else if (c.out == null) c.out = true;
    const short = dir ? dir.split(/[\\/]/).filter(Boolean).slice(-2).join("/") : "";
    $("rgOut").innerHTML =
      `<button type="button" class="chipbtn ${c.out ? "" : "on"}" data-out="project">תיקיית renders של הפרויקט</button>` +
      (dir ? `<button type="button" class="chipbtn ${c.out ? "on" : ""}" data-out="mine" title="${esc(dir)}"><bdi dir="ltr">${esc(short)}</bdi></button>` : "") +
      `<button type="button" class="chipbtn" data-out="pick">${dir ? "תיקייה אחרת…" : "תיקייה אחרת…"}</button>`;
    $("rgOutHint").textContent = c.out ? "הרינדור נשמר בפרויקט (כדי שיופיע בהיסטוריה), ועותק שלו נשמר בתיקייה שבחרתם." : "";
  };
  drawOut();
  $("rgOut").addEventListener("click", async (e) => {
    const b = e.target.closest("button[data-out]");
    if (!b) return;
    if (b.dataset.out === "pick") {
      b.textContent = "בחרו תיקייה בחלון שנפתח…";
      const r = await api("/api/render-folder", {});
      if (r.dir) (S.settings = { ...S.settings, renderDir: r.dir }), (c.out = true);
      else if (r.error) toast(r.error, null, null, 9000);
    } else c.out = b.dataset.out === "mine";
    if (!$("renderDlg").hidden) drawOut();
  });
  const sync = () => {
    $("rgPart").hidden = c.what !== "range";
    $("rgAudio").hidden = !audio();
    for (const k of ["quality", "size", "fps"]) $("renderDlg").querySelector(`.rg[data-key="${k}"]`).classList.toggle("na", audio());
    $("renderGo").textContent = audio() ? "ייצא סאונד" : "רנדר";
  };
  $("renderDlg").querySelectorAll("[data-now]").forEach((b) => b.addEventListener("click", () => ($(b.dataset.now).value = fmt(S.t))));
  $("renderDlg").querySelectorAll(".rg").forEach((g) =>
    g.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-val]");
      if (!b || b.disabled) return;
      const key = g.dataset.key;
      c[key] = key === "fps" ? Number(b.dataset.val) : b.dataset.val;
      g.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      sync();
    }),
  );
  sync();
  $("renderNo").addEventListener("click", closeRender);
  $("renderGo").addEventListener("click", () => {
    let cut = null;
    if (c.what === "range") {
      const a = parseTime($("rgFrom").value);
      const b = parseTime($("rgTo").value);
      if (a == null || b == null) return toast("לא הבנתי את הזמנים. כתבו למשל 0:07.5");
      if (b <= a) return toast("סוף הקטע צריך להיות אחרי ההתחלה.");
      if (dur && a >= dur) return toast(`הסרטון נגמר ב-${fmt(dur)}.`);
      cut = { a, b: dur ? Math.min(b, dur) : b };
    }
    // A sound export is a one-off: it doesn't become the file type picked next time.
    localStorage.setItem("lc-render", JSON.stringify({ quality: c.quality, format: audio() ? renderSaved().format : c.format, fps: c.fps, size: c.size }));
    const name = (k) => RENDER[k].find(([id]) => id === c[k])[1];
    const where = cut ? `רק הקטע מ-${fmt(cut.a)} עד ${fmt(cut.b)}` : "כל הסרטון";
    const parts = audio() ? [name("format"), where] : [`איכות ${name("quality")}`, c.size === "4k" ? "4K" : null, where, name("format"), c.fps ? `${c.fps} פריימים בשנייה` : null].filter(Boolean);
    const render = { quality: c.quality, size: c.size, format: c.format, fps: c.fps || null };
    if (cut) Object.assign(render, { start: cut.a, end: cut.b });
    if (c.out) render.out = true;
    if (S.source?.type === "live") render.entry = S.source.entry;
    closeRender();
    void sendNote(audio() ? `תייצא רק את הסאונד של הסרטון: ${parts.join(", ")}.` : `תרנדר את הסרטון עכשיו: ${parts.join(", ")}.`, { anyMoment: true, render });
  });
  $("renderGo").focus();
}
function closeRender() {
  $("renderDlg").hidden = true;
  $("renderDlg").innerHTML = "";
}
$("renderBtn").addEventListener("click", openRender);
$("renderDlg").addEventListener("pointerdown", (e) => e.target === $("renderDlg") && closeRender());
function stopRun() {
  void api("/api/stop", {});
}
$("stopBtn").addEventListener("click", stopRun);

// ---- transport buttons and keys ----
$("playBtn").addEventListener("click", () => (S.playing ? pause() : play()));
$("backBtn").innerHTML = ICON.back;
$("fwdBtn").innerHTML = ICON.fwd;
$("reloadBtn").innerHTML = ICON.reload;
$("backBtn").addEventListener("click", () => step(-1));
// Taking fixes off the timeline can always be taken back: right away from the message, or later from the note itself.
async function clearFixes(body) {
  const r = await api("/api/clear", body);
  if (!r.count) return;
  toast(r.count === 1 ? "התיקון ירד מהטיימליין. ההערה נשארה בצ׳אט." : `${r.count} תיקונים ירדו מהטיימליין. ההערות נשארו בצ׳אט.`, "החזר", () => api("/api/clear", { restore: true, ids: r.ids }), 10000);
}
$("clearDoneBtn").addEventListener("click", () => clearFixes({ all: true }));
$("fwdBtn").addEventListener("click", () => step(1));
$("reloadBtn").addEventListener("click", () => mountSource());
$("muteBtn").addEventListener("click", () => {
  S.muted = !S.muted;
  if (S.video) S.video.muted = S.muted;
  control("set-muted", { muted: S.muted });
  renderTransport();
});
// Cmd+Z / Ctrl+Z takes back the last circle. In the note box it only does that when the box is empty, so undoing
// your typing still works there.
document.addEventListener("keydown", (e) => {
  if (e.key.toLowerCase() !== "z" || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
  const field = e.target.closest?.("textarea, input, select");
  if (field && field.value) return;
  if (!S.marks.length || S.marksSent) return;
  e.preventDefault();
  undoLastMark();
});
// Full screen: the preview with play and time only, for showing a client. F or the button; Esc leaves.
const stageEl = document.querySelector(".stage");
// Real full screen where the browser allows it; where it doesn't (some embedded browsers), the preview fills the window.
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
const fsOn = () => !!fsEl() || stageEl.classList.contains("fs-fake");
function toggleFullscreen() {
  if (fsEl()) return void (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  if (stageEl.classList.contains("fs-fake")) return void (stageEl.classList.remove("fs-fake"), renderFs());
  const req = stageEl.requestFullscreen || stageEl.webkitRequestFullscreen;
  const fallback = () => {
    if (fsEl()) return;
    stageEl.classList.add("fs-fake");
    renderFs();
  };
  try {
    Promise.resolve(req?.call(stageEl)).catch(fallback);
  } catch {
    fallback();
  }
  setTimeout(fallback, 500); // some browsers neither enter full screen nor say no
  if (!req) fallback();
}
let fsIdle = null;
function fsWake() {
  stageEl.classList.remove("fs-idle");
  clearTimeout(fsIdle);
  if (fsOn()) fsIdle = setTimeout(() => stageEl.classList.add("fs-idle"), 2500);
}
function renderFs() {
  if (fsEl()) stageEl.classList.remove("fs-fake");
  const on = fsOn();
  stageEl.classList.toggle("fs", on);
  $("fsBtn").innerHTML = on ? ICON.unfull : ICON.full;
  $("fsBtn").title = on ? "יציאה ממסך מלא (Esc)" : "מסך מלא (F)";
  fsWake();
}
$("fsBtn").addEventListener("click", toggleFullscreen);
document.addEventListener("fullscreenchange", renderFs);
document.addEventListener("webkitfullscreenchange", renderFs);
stageEl.addEventListener("mousemove", fsWake);
renderFs();
// Which physical key: by its place on the keyboard, so it works with the keyboard set to Hebrew too (where the
// letters and the brackets type something else). Where the browser doesn't say, by what it types.
const keyIs = (e, code, typed) => (e.code ? e.code === code : e.key.toLowerCase() === typed);
document.addEventListener("keydown", (e) => {
  if (e.target.closest?.("textarea, input, select")) return;
  if (e.key === "Escape" && S.cmp) {
    e.preventDefault();
    closeCompare();
  } else if (e.key === "Escape" && stageEl.classList.contains("fs-fake")) {
    toggleFullscreen();
  } else if (e.key === "Escape" && !$("renderDlg").hidden) {
    closeRender();
  } else if (e.key === "Escape" && !$("help").hidden) {
    closeHelp();
  } else if ((keyIs(e, "BracketLeft", "[") || keyIs(e, "BracketRight", "]")) && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    jumpFix(keyIs(e, "BracketRight", "]") ? 1 : -1);
  } else if ((keyIs(e, "KeyI", "i") || keyIs(e, "KeyO", "o")) && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    keyIs(e, "KeyI", "i") ? markIn() : markOut();
  } else if (keyIs(e, "KeyL", "l") && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    cycleRange();
  } else if (keyIs(e, "KeyZ", "z") && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    cycleZoom();
  } else if (keyIs(e, "KeyG", "g") && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    cycleGuides();
  } else if (e.key.toLowerCase() === "f" && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    toggleFullscreen();
  } else if (e.key === " ") {
    e.preventDefault();
    S.playing ? pause() : play();
  } else if (e.key === "ArrowLeft") {
    e.preventDefault();
    e.shiftKey ? (pause(), seek(S.t - 1)) : step(-1);
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    e.shiftKey ? (pause(), seek(S.t + 1)) : step(1);
  }
});

// ======================================================================
// Start, and stay up to date
// ======================================================================
function applyProject(p) {
  const before = new Map(S.videos.map((v) => [v.path, v.mtime]));
  S.entries = p.entries ?? [];
  S.entryInfo = p.entryInfo ?? {};
  S.videos = p.videos ?? [];
  const fresh = S.videos.filter((v) => !before.has(v.path) || before.get(v.path) < v.mtime);
  // A render is the news; footage that landed at the same moment isn't.
  return fresh.find((v) => v.kind === "render") ?? fresh[0];
}

async function load() {
  const st = await api("/api/state");
  if (st.error) {
    $("empty").innerHTML = `<div><b>אין חיבור לכלי</b>${esc(st.error)}</div>`;
    return;
  }
  S.folder = st.folder;
  $("folder").textContent = st.folder;
  $("folder").title = st.root;
  document.title = `${st.folder} · Live Cut`;
  applyProject(st);
  S.sessions = st.sessions;
  S.session = st.session;
  S.run = st.run;
  S.outside = st.outside ?? { busy: false, files: [] };
  S.notes = st.notes;
  for (const n of S.notes) if (n.handoff && n.status === "done") S.handoffSeen.add(n.id);
  S.handoffReady = true;
  renderLong();
  renderOutside();
  atAi = new Set(S.notes.filter((n) => n.status === "sent").map((n) => n.id));
  S.settings = st.settings ?? S.settings;
  S.chatToBottom = true;
  if (!S.source || (S.source.type === "live" && !S.entries.includes(S.source.entry)) || (S.source.type === "file" && !S.videos.some((v) => v.path === S.source.path))) {
    S.source = S.entries.length ? { type: "live", entry: S.entries[0] } : S.videos.length ? { type: "file", path: (S.videos.find((v) => v.kind === "render") ?? S.videos[0]).path } : null;
    mountSource({ keepTime: false });
  } else renderSources();
  renderSessionPick();
  renderAi();
  renderActivity();
  renderChat();
}

function connect() {
  const es = new EventSource(`/api/events?t=${TOKEN}`);
  let dropped = false;
  es.onerror = () => {
    dropped = true;
    // Refused outright (not just a dropped line): the tool was restarted and this window's key is old.
    if (es.readyState === EventSource.CLOSED) void fetch("/api/state", { headers: { "x-lite-token": TOKEN } }).then((r) => r.status === 403 && reloadForNewKey()).catch(() => {});
  };
  es.onopen = () => dropped && ((dropped = false), void load());
  es.addEventListener("session", (m) => {
    S.session = JSON.parse(m.data);
    S.waiting = false;
    renderSessionPick();
    renderLong();
    renderAi();
    renderActivity();
    renderChat();
  });
  es.addEventListener("events", (m) => {
    const d = JSON.parse(m.data);
    if (d.id !== S.session.id) return;
    S.session.events.push(...d.events);
    if (S.session.events.length > 1500) S.session.events.splice(0, S.session.events.length - 1500);
    S.session.lastTs = d.lastTs;
    if (d.title) S.session.title = d.title;
    if (d.events.some((e) => e.kind === "turn-end")) S.waiting = false;
    renderActivity();
    if (d.events.some((e) => e.kind === "text" || e.kind === "prompt")) renderChat();
  });
  es.addEventListener("sessions", (m) => {
    S.sessions = JSON.parse(m.data);
    renderSessionPick();
  });
  es.addEventListener("run", (m) => {
    S.run = JSON.parse(m.data);
    if (S.run.active) S.waiting = false;
    renderOutside();
    renderActivity();
    renderLong();
  });
  es.addEventListener("notes", (m) => {
    S.notes = JSON.parse(m.data);
    renderOutside();
    // A change that was undone while its before / after is open: nothing left to compare.
    if (S.cmp && !canCompare(S.notes.find((x) => x.id === S.cmp.id))) closeCompare();
    const moved = S.notes.find((n) => n.handoff && n.status === "done" && !S.handoffSeen.has(n.id) && Date.now() - (n.sentAt ?? 0) < 20 * 60 * 1000);
    for (const n of S.notes) if (n.handoff && n.status === "done") S.handoffSeen.add(n.id);
    if (moved) toast("הזיכרון עבר. ההערה הבאה תפתח שיחה חדשה שכבר מכירה את הפרויקט.", null, null, 12000);
    renderLong();
    notesArrived();
    renderChat();
    renderPins();
    renderUsage();
  });
  es.addEventListener("settings", (m) => {
    S.settings = JSON.parse(m.data);
    renderAi();
    renderActivity();
  });
  es.addEventListener("outside", (m) => {
    S.outside = JSON.parse(m.data);
    if (!S.outside.busy && S.waiting === "outside") S.waiting = false;
    renderOutside();
    renderComposer();
    renderChat();
  });
  es.addEventListener("waiting", (m) => {
    S.waiting = JSON.parse(m.data || "{}").reason || true;
    renderOutside();
    renderComposer();
    renderChat();
  });
  es.addEventListener("project", (m) => {
    const fresh = applyProject(JSON.parse(m.data));
    renderSources();
    if (!S.source && (S.entries.length || S.videos.length)) {
      S.source = S.entries.length ? { type: "live", entry: S.entries[0] } : { type: "file", path: (S.videos.find((v) => v.kind === "render") ?? S.videos[0]).path };
      mountSource({ keepTime: false });
    } else if (fresh && (fresh.kind === "render" || !S.entries.length) && !(S.source?.type === "file" && S.source.path === fresh.path)) {
      toast(`רינדור חדש: ${base(fresh.path)}`, [["צפו בו", () => setSource({ type: "file", path: fresh.path })], ["הצג בתיקייה", () => revealFile(fresh.path)]], null, 30000);
    } else if (fresh && S.source?.type === "file" && S.source.path === fresh.path) {
      mountSource();
      flash("הרינדור עודכן");
    }
  });
  es.addEventListener("files", (m) => {
    const d = JSON.parse(m.data);
    onFilesChanged(d.changed, !!d.restored);
  });
}

renderTransport();
await load();
connect();
// What was in the note box when the window reloaded itself for a new key.
const draft = sessionStorage.getItem("lc-draft");
if (draft) {
  sessionStorage.removeItem("lc-draft");
  $("input").value = draft;
  inputDir();
  renderComposer();
}
setInterval(() => {
  renderNow();
  document.querySelectorAll(".steps li.open").forEach((li) => {
    const d = li.querySelector(".dur");
    if (d && li.dataset.ts) d.textContent = since(Date.now() - Number(li.dataset.ts));
  });
}, 1000);
