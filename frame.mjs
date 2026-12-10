#!/usr/bin/env node
// A picture of one moment of the video, taken by the Live Cut window that's open on this folder. It takes about a
// second, because the window keeps a hidden browser open on the live preview.
//   node frame.mjs --at 12.5 [--entry compositions/intro.html]      (run it in the video's folder)
// Prints the picture's path. Exits 1 when no window is open here, or the picture didn't come out.
import { readFile } from "node:fs/promises";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const at = Number(opt("--at"));
const root = path.resolve(opt("--dir") ?? ".");
const fail = (why) => (console.error(`${why} Use \`npx hyperframes snapshot --at <seconds>\` instead.`), process.exit(1));
if (!Number.isFinite(at) || at < 0) fail("Give the moment in seconds: --at 12.5.");

let info, key;
try {
  info = JSON.parse(await readFile(path.join(root, ".live-cut", "server.json"), "utf8"));
  key = (await readFile(path.join(root, ".live-cut", "shot.key"), "utf8")).trim();
} catch {
  fail("Live Cut isn't open on this folder.");
}
try {
  const res = await fetch(`http://127.0.0.1:${info.port}/api/shot`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-lite-shot": key },
    body: JSON.stringify({ time: at, entry: opt("--entry") }),
    signal: AbortSignal.timeout(120000),
  });
  const out = await res.json();
  if (!out.picture) fail(out.error ?? "The picture didn't come out.");
  console.log(path.join(root, out.picture));
} catch {
  fail("Live Cut didn't answer.");
}
