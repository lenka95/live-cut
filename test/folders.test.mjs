import test from "node:test";
import assert from "node:assert/strict";
import { pickFolderCommand, revealCommand, outputExt } from "../lib/folders.mjs";
import { renderChoice, renderLine } from "../lib/render.mjs";

test("the folder chooser and reveal commands per system", () => {
  assert.equal(pickFolderCommand("darwin")[0], "osascript");
  assert.equal(pickFolderCommand("win32")[0], "powershell");
  assert.equal(pickFolderCommand("linux")[0], "zenity");
  assert.deepEqual(revealCommand("/a/b c.mp4", "darwin"), ["open", ["-R", "/a/b c.mp4"]]);
  assert.deepEqual(revealCommand("C:\\a\\b c.mp4", "win32"), ["explorer", ["/select,C:\\a\\b c.mp4"]]);
  assert.deepEqual(revealCommand("/a/b.mp4", "linux"), ["xdg-open", ["/a"]]);
});

test("what counts as a finished render of each kind", () => {
  assert.ok(outputExt("mp4").test("x.mp4") && outputExt("mov").test("x.MOV") && !outputExt("mp4").test("x.mp3"));
  assert.ok(outputExt("mp3").test("x.mp3") && !outputExt("mp3").test("x.mp4"));
  assert.ok(outputExt("gif").test("x.gif"));
});

test("the folder for the copy comes from the server, never from the window", () => {
  assert.equal(renderChoice({ out: "/etc" }).out, undefined);
  assert.equal(renderChoice({ out: "/etc" }, { outDir: "/Users/me/Exports" }).out, "/Users/me/Exports");
  assert.equal(renderChoice({}, { outDir: "/Users/me/Exports" }).out, undefined);
  assert.match(renderLine(renderChoice({ out: true }, { outDir: "/Users/me/Exports" })), /copies it to "\/Users\/me\/Exports" by itself/);
});
