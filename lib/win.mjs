// The places where Windows needs something different when starting another program. Nothing here touches Windows
// itself, so it's all checked by the tests on any computer.
import { execFileSync } from "node:child_process";

export const WIN = process.platform === "win32";

/**
 * `where claude` on Windows lists every file by that name, and an npm install puts a script with no ending first
 * (for Git Bash), which Windows can't start. The .exe wins, then the .cmd.
 */
export function pickBin(listing, win = WIN) {
  const lines = String(listing ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!win) return lines[0] ?? null;
  return lines.find((l) => /\.exe$/i.test(l)) ?? lines.find((l) => /\.(cmd|bat)$/i.test(l)) ?? null;
}

/**
 * One word of a command line that cmd.exe will read. Anything but plain characters goes in quotes, so a folder name
 * with a space stays one word and nothing typed in a note can run as a command. cmd can't carry a line break.
 */
export function cmdArg(a) {
  a = String(a).replace(/\r?\n/g, " ");
  return /^[A-Za-z0-9_\-.:\\/=@,+]+$/.test(a) ? a : `"${a.replace(/"/g, '""')}"`;
}

/** How to start `bin`: a .cmd or .bat on Windows has to go through cmd.exe, with every word quoted for it. */
export function startArgs(bin, args, win = WIN) {
  if (win && /\.(cmd|bat)$/i.test(bin)) return { cmd: cmdArg(bin), args: args.map(cmdArg), shell: true };
  return { cmd: bin, args, shell: false };
}

/** Stops a program and, on Windows, whatever it started (ending cmd.exe alone leaves the real work running). */
export function killTree(child, win = WIN) {
  if (!child || child.exitCode !== null) return;
  if (win && child.pid) {
    try {
      return void execFileSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    } catch {}
  }
  child.kill();
}

/** The command the AI runs to get a frame from the window, written so bash, cmd and PowerShell all take it. */
export function frameCommand(nodePath, scriptPath, win = WIN) {
  if (!win) return `"${nodePath}" "${scriptPath}"`;
  return `node "${scriptPath.replace(/\\/g, "/")}"`;
}
