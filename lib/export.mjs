// The list of fixes as one page to print or save as a PDF: every note with its moment in the video, what was asked,
// how it ended, and the frame before and after. Hebrew, right to left, on white.
import { clock } from "./notes.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const dirOf = (t) => (/[֐-׿]/.test(String(t ?? "")) ? "rtl" : "ltr");
const encPath = (p) => p.split("/").map(encodeURIComponent).join("/");

/** How a note ended, in a word, and the colour it gets. */
export function noteStatus(n) {
  if (n.undone) return { word: "בוטל", kind: "off" };
  if (n.status === "done") return n.changed?.count === 0 ? { word: "לא נדרש שינוי", kind: "wait" } : { word: "בוצע", kind: "ok" };
  if (n.status === "failed") return { word: "לא נשלח", kind: "bad" };
  if (n.status === "sent") return { word: "בעבודה", kind: "wait" };
  if (n.status === "unknown") return { word: "נשלח", kind: "wait" };
  return { word: "ממתין", kind: "wait" };
}

/** The notes that go in the list, in the order they come in the video (ones with no moment go last, as sent). */
export function exportOrder(notes) {
  return notes
    // A render request isn't a fix.
    .filter((n) => n.status !== "preparing" && !n.render && !n.handoff && String(n.text ?? "").trim())
    .map((n, i) => ({ n, i }))
    .sort((a, b) => (a.n.time == null) - (b.n.time == null) || (a.n.time ?? 0) - (b.n.time ?? 0) || a.i - b.i)
    .map((x) => x.n);
}

export function exportHtml({ folder, notes, now = new Date() }) {
  const list = exportOrder(notes);
  const count = (kind) => list.filter((n) => noteStatus(n).kind === kind).length;
  const date = now.toLocaleDateString("he-IL", { day: "numeric", month: "numeric", year: "numeric" });
  const parts = [[count("ok"), "בוצעו", "בוצע"], [count("wait"), "בתהליך", "בתהליך"], [count("off"), "בוטלו", "בוטל"], [count("bad"), "לא נשלחו", "לא נשלח"]]
    .filter(([c]) => c > 0)
    .map(([c, many, one]) => (c === 1 ? `אחד ${one}` : `${c} ${many}`));
  const summary = list.length ? `${list.length === 1 ? "תיקון אחד" : `${list.length} תיקונים`}${parts.length ? ": " + parts.join(", ") : ""}` : "אין עדיין תיקונים";
  const items = list
    .map((n, i) => {
      const st = noteStatus(n);
      // "Before" is the picture with the circle on it (what was pointed at); "after" only if the change still stands.
      const before = n.picture ?? n.before;
      const after = !n.undone && n.after ? n.after : null;
      const pic = (src, label, v) => `<figure><img src="/p/${encPath(src)}${v ? `?v=${v}` : ""}" alt="${label}"><figcaption>${label}</figcaption></figure>`;
      const pics = before || after ? `<div class="pics${before && after ? " two" : ""}">${before ? pic(before, "לפני") : ""}${after ? pic(after, n.afterLate ? "המצב עכשיו" : "אחרי", n.afterAt) : ""}</div>` : "";
      const where = n.time != null ? `<span class="at" dir="ltr">${clock(n.time)}</span>` : `<span class="at none">כללי</span>`;
      return `<article class="fix" data-kind="${st.kind}" data-at="${Number(n.createdAt) || 0}"><header><span class="num">${i + 1}</span>${where}<span class="st ${st.kind}">${st.word}</span></header><p class="text" dir="${dirOf(n.text)}">${esc(n.text).replace(/\n/g, "<br>")}</p>${pics}</article>`;
    })
    .join("\n");
  return `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>רשימת תיקונים · ${esc(folder)} · ${date}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Heebo:wght@400;500;700&display=swap" rel="stylesheet">
<style>
  * { box-sizing: border-box; }
  body { margin: 0; background: #f2f2f0; color: #161616; font: 15px/1.55 "Heebo", system-ui, -apple-system, "Segoe UI", Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .page { max-width: 860px; margin: 0 auto; padding: 28px 28px 60px; }
  .bar { display: flex; gap: 10px; align-items: center; margin-bottom: 22px; }
  .bar button { font: inherit; font-weight: 500; padding: 9px 16px; border-radius: 10px; border: 1px solid #161616; background: #161616; color: #fff; cursor: pointer; }
  .bar { flex-wrap: wrap; }
  .bar span { color: #6b6b6b; font-size: 13px; }
  .bar label { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; }
  .bar select { font: inherit; padding: 6px 8px; border-radius: 8px; border: 1px solid #cfcfcf; background: #fff; }
  .fix[hidden] { display: none; }
  h1 { font-size: 26px; font-weight: 700; margin: 0 0 4px; }
  .meta { color: #555; margin: 0 0 4px; }
  .meta b { color: #161616; font-weight: 500; unicode-bidi: isolate; }
  .summary { margin: 0 0 24px; font-weight: 500; }
  .fix { background: #fff; border: 1px solid #dedede; border-radius: 14px; padding: 16px 18px; margin: 0 0 14px; break-inside: avoid; page-break-inside: avoid; }
  .fix header { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
  .num { width: 26px; height: 26px; border-radius: 50%; background: #161616; color: #fff; display: grid; place-items: center; font-size: 13px; font-weight: 700; flex: none; }
  .at { font: 500 13px/1 ui-monospace, Menlo, Consolas, monospace; background: #efefed; border-radius: 6px; padding: 5px 8px; }
  .at.none { font-family: inherit; color: #6b6b6b; }
  .st { margin-inline-start: auto; font-size: 12px; font-weight: 500; padding: 4px 10px; border-radius: 999px; }
  .st.ok { background: #dff5e6; color: #0d5a2a; }
  .st.wait { background: #fdf0cf; color: #6b4a00; }
  .st.off { background: #ececec; color: #555; }
  .st.bad { background: #fde1e1; color: #8a1f1f; }
  .text { margin: 0; font-size: 16px; white-space: normal; overflow-wrap: anywhere; }
  .pics { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; margin-top: 12px; }
  .pics.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  figure { margin: 0; }
  figure img { display: block; width: 100%; max-height: 320px; object-fit: contain; background: #f4f4f2; border-radius: 8px; }
  .pics:not(.two) figure img { max-height: 300px; }
  figcaption { font-size: 12px; color: #555; margin-top: 4px; }
  footer { margin-top: 26px; color: #8a8a8a; font-size: 12px; text-align: center; }
  @page { size: A4; margin: 14mm; }
  @media print {
    body { background: #fff; }
    .page { max-width: none; padding: 0; }
    .bar { display: none; }
    .fix { border-color: #cfcfcf; }
  }
</style>
</head>
<body>
<div class="page">
  <div class="bar">
    <button type="button" onclick="window.print()">הדפסה / שמירה כ-PDF</button>
    <label>מה להציג <select id="when"><option value="all">כל התיקונים</option><option value="today">מהיום</option><option value="week">מ-7 הימים האחרונים</option></select></label>
    <label><input type="checkbox" id="onlyDone"> רק מה שבוצע</label>
    <span>בחלון ההדפסה בוחרים ״שמירה כ-PDF״.</span>
  </div>
  <h1>רשימת תיקונים</h1>
  <p class="meta">פרויקט: <b dir="auto">${esc(folder)}</b> · ${date}</p>
  <p class="summary" id="summary">${summary}</p>
  ${items || `<p class="meta">כשתשלחו הערות בחלון, הן יופיעו כאן.</p>`}
  <footer>הופק ב-Live Cut</footer>
</div>
<script>
  // Which fixes go in this round's list: by when they were written, and whether they're done. The numbers and the
  // summary line follow what's shown.
  (function () {
    var when = document.getElementById("when");
    var onlyDone = document.getElementById("onlyDone");
    var fixes = [].slice.call(document.querySelectorAll(".fix"));
    function part(c, many, one) { return c === 0 ? "" : c === 1 ? "אחד " + one : c + " " + many; }
    function apply() {
      var midnight = new Date(); midnight.setHours(0, 0, 0, 0);
      var from = when.value === "today" ? midnight.getTime() : when.value === "week" ? Date.now() - 7 * 864e5 : 0;
      var n = 0, k = { ok: 0, wait: 0, off: 0, bad: 0 };
      fixes.forEach(function (f) {
        var show = Number(f.dataset.at) >= from && (!onlyDone.checked || f.dataset.kind === "ok");
        f.hidden = !show;
        if (!show) return;
        n++; k[f.dataset.kind]++;
        f.querySelector(".num").textContent = n;
      });
      var parts = [part(k.ok, "בוצעו", "בוצע"), part(k.wait, "בתהליך", "בתהליך"), part(k.off, "בוטלו", "בוטל"), part(k.bad, "לא נשלחו", "לא נשלח")].filter(Boolean);
      document.getElementById("summary").textContent = n === 0 ? "אין תיקונים שמתאימים לבחירה" : (n === 1 ? "תיקון אחד" : n + " תיקונים") + (parts.length ? ": " + parts.join(", ") : "");
    }
    when.addEventListener("change", apply);
    onlyDone.addEventListener("change", apply);
  })();
  // Full-size frames would make a PDF of tens of megabytes: each picture is swapped for a lighter copy of itself.
  for (const img of document.images) {
    const lighten = () => {
      if (img.dataset.light || !img.naturalWidth) return;
      img.dataset.light = "1";
      const k = Math.min(1, 1400 / img.naturalWidth);
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      try {
        img.src = c.toDataURL("image/jpeg", 0.86);
      } catch {}
    };
    img.complete ? lighten() : img.addEventListener("load", lighten, { once: true });
  }
</script>
</body>
</html>
`;
}
