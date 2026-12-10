import test from "node:test";
import assert from "node:assert/strict";
import { folderSpellings, workedIn } from "../lib/agents/claude.mjs";

const HOME = "/Users/dana";
const ROOT = "/Users/dana/reels/my reel";
const step = (ts, content) => JSON.stringify({ type: "assistant", timestamp: ts, message: { content } });
const bash = (cmd) => [{ type: "tool_use", name: "Bash", input: { command: cmd } }];

test("folderSpellings: the path as it is and from the home folder", () => {
  assert.deepEqual(folderSpellings(ROOT, HOME), [ROOT, "~/reels/my reel"]);
  assert.deepEqual(folderSpellings("/Volumes/Disk/x", HOME), ["/Volumes/Disk/x"]);
});

test("workedIn: one look inside a folder is not working in it", () => {
  const tail = [step("2026-12-10T10:00:00Z", bash(`ls "${ROOT}"`)), JSON.stringify({ type: "user", message: { content: `${ROOT}/index.html` } })].join("\n");
  assert.equal(workedIn(tail, ROOT, HOME), null);
});

test("workedIn: writing a file in the folder counts, and gives the time of the last step there", () => {
  const tail = [
    step("2026-12-10T10:00:00Z", [{ type: "tool_use", name: "Write", input: { file_path: `${ROOT}/index.html` } }]),
    step("2026-12-10T10:05:00Z", bash("cd ~/reels/my\\ reel; ls ~/reels/my reel")),
    step("2026-12-10T11:00:00Z", bash("ls /somewhere/else")),
  ].join("\n");
  assert.equal(workedIn(tail, ROOT, HOME), Date.parse("2026-12-10T10:05:00Z"));
});

test("workedIn: many steps that name the folder count even without a Write", () => {
  const tail = Array.from({ length: 8 }, (_, i) => step(`2026-12-10T10:0${i}:00Z`, bash(`cd ~/reels/my reel && python3 build.py`))).join("\n");
  assert.equal(workedIn(tail, ROOT, HOME), Date.parse("2026-12-10T10:07:00Z"));
});
