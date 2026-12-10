import { test } from "node:test";
import assert from "node:assert/strict";
import { exportHtml, exportOrder, noteStatus } from "../lib/export.mjs";

const notes = [
  { id: "a", text: "הכותרת קטנה מדי", time: 42.5, status: "done", changed: { count: 1 }, picture: ".live-cut/frames/a.jpg", after: ".live-cut/frames/a-after.png", afterAt: 7 },
  { id: "b", text: "make <b>this</b> red", time: 3.7, status: "done", undone: 1, picture: ".live-cut/frames/b.png", after: ".live-cut/frames/b-after.png" },
  { id: "c", text: "מוזיקה שקטה יותר", time: null, status: "queued" },
  { id: "d", text: "still typing", time: 1, status: "preparing" },
  { id: "e", text: "לא הגיע", time: 10, status: "failed" },
];

test("the list goes by the order in the video, notes with no moment last, unfinished typing left out", () => {
  assert.deepEqual(exportOrder(notes).map((n) => n.id), ["b", "e", "a", "c"]);
});

test("each note's status in a word", () => {
  assert.equal(noteStatus(notes[0]).word, "בוצע");
  assert.equal(noteStatus(notes[1]).word, "בוטל");
  assert.equal(noteStatus(notes[2]).word, "ממתין");
  assert.equal(noteStatus(notes[4]).word, "לא נשלח");
  assert.equal(noteStatus({ status: "done", changed: { count: 0 } }).word, "לא נדרש שינוי");
});

test("the page: right to left, with the summary, pictures, and no way for a note's text to become HTML", () => {
  const html = exportHtml({ folder: "my-video", notes, now: new Date(2026, 11, 9) });
  assert.match(html, /<html lang="he" dir="rtl">/);
  assert.match(html, /4 תיקונים: אחד בוצע, אחד בתהליך, אחד בוטל, אחד לא נשלח/);
  assert.match(html, /my-video/);
  assert.match(html, /0:42\.5/);
  assert.ok(html.includes("make &lt;b&gt;this&lt;/b&gt; red") && !html.includes("<b>this</b>"));
  // Before and after for the change that stands; an undone change shows only what was pointed at.
  assert.ok(html.includes("/p/.live-cut/frames/a.jpg") && html.includes("/p/.live-cut/frames/a-after.png?v=7"));
  assert.ok(html.includes("/p/.live-cut/frames/b.png") && !html.includes("b-after.png"));
  assert.ok(!html.includes("still typing"));
  assert.ok(!html.includes("$"));
});

test("an empty list still makes a page", () => {
  assert.match(exportHtml({ folder: "x", notes: [] }), /אין עדיין תיקונים/);
});
