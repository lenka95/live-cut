import test from "node:test";
import assert from "node:assert/strict";
import { pickBin, cmdArg, startArgs, frameCommand } from "../lib/win.mjs";

test("on Windows the program that can actually start is picked", () => {
  const where = "C:\\Users\\Dana Levi\\AppData\\Roaming\\npm\\claude\r\nC:\\Users\\Dana Levi\\AppData\\Roaming\\npm\\claude.cmd\r\n";
  assert.equal(pickBin(where, true), "C:\\Users\\Dana Levi\\AppData\\Roaming\\npm\\claude.cmd");
  assert.equal(pickBin(where + "C:\\Users\\Dana Levi\\.local\\bin\\claude.exe\r\n", true), "C:\\Users\\Dana Levi\\.local\\bin\\claude.exe");
  assert.equal(pickBin("C:\\x\\claude\r\n", true), null);
  assert.equal(pickBin("/usr/local/bin/claude\n", false), "/usr/local/bin/claude");
  assert.equal(pickBin("", false), null);
});

test("a .cmd goes through cmd.exe with every word quoted", () => {
  const s = startArgs("C:\\Users\\Dana Levi\\AppData\\Roaming\\npm\\claude.cmd", ["-p", "--model", "sonnet"], true);
  assert.deepEqual(s, { cmd: '"C:\\Users\\Dana Levi\\AppData\\Roaming\\npm\\claude.cmd"', args: ["-p", "--model", "sonnet"], shell: true });
  const npx = startArgs("npx.cmd", ["snapshot", "C:\\Users\\Dana Levi\\סרטון חדש", "--at", "1.500"], true);
  assert.deepEqual(npx.args, ["snapshot", '"C:\\Users\\Dana Levi\\סרטון חדש"', "--at", "1.500"]);
  // An .exe, or anything on a Mac, starts directly: nothing reads the words but the program itself.
  assert.deepEqual(startArgs("C:\\x y\\claude.exe", ["a b"], true), { cmd: "C:\\x y\\claude.exe", args: ["a b"], shell: false });
  assert.deepEqual(startArgs("/usr/bin/npx", ["a b"], false), { cmd: "/usr/bin/npx", args: ["a b"], shell: false });
});

test("nothing typed in a note can run as a command", () => {
  assert.equal(cmdArg('make it red & del /q *'), '"make it red & del /q *"');
  assert.equal(cmdArg('say "hi" | more'), '"say ""hi"" | more"');
  assert.equal(cmdArg("line one\nline two"), '"line one line two"');
  assert.equal(cmdArg("plain-word_1.5"), "plain-word_1.5");
});

test("the frame command reads the same in bash, cmd and PowerShell", () => {
  assert.equal(frameCommand("C:\\Program Files\\nodejs\\node.exe", "C:\\Users\\Dana Levi\\live-cut\\frame.mjs", true), 'node "C:/Users/Dana Levi/live-cut/frame.mjs"');
  assert.equal(frameCommand("/usr/bin/node", "/x/frame.mjs", false), '"/usr/bin/node" "/x/frame.mjs"');
});
