// Asking the computer itself: its own "choose a folder" window, and showing a file in Finder / Explorer.
import { execFile } from "node:child_process";

/** The command that opens the system's folder chooser and prints the folder picked (nothing if cancelled). */
export function pickFolderCommand(platform = process.platform, prompt = "Where should Live Cut save renders?") {
  if (platform === "darwin") return ["osascript", ["-e", "activate", "-e", `POSIX path of (choose folder with prompt ${JSON.stringify(prompt)})`]];
  if (platform === "win32")
    return [
      "powershell",
      ["-NoProfile", "-STA", "-Command", "Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.FolderBrowserDialog; if ($d.ShowDialog() -eq 'OK') { [Console]::OutputEncoding = [Text.Encoding]::UTF8; $d.SelectedPath }"],
    ];
  return ["zenity", ["--file-selection", "--directory", `--title=${prompt}`]];
}

/** The command that shows a file in its folder. */
export function revealCommand(file, platform = process.platform) {
  if (platform === "darwin") return ["open", ["-R", file]];
  if (platform === "win32") return ["explorer", [`/select,${file}`]];
  return ["xdg-open", [file.replace(/[\\/][^\\/]*$/, "") || "/"]];
}

/** Opens the folder chooser. Resolves to the folder, or null when it was cancelled or isn't available. */
export function pickFolder(prompt) {
  const [cmd, args] = pickFolderCommand(process.platform, prompt);
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: 5 * 60_000, windowsHide: true }, (err, out) => {
      const dir = String(out ?? "").trim().replace(/(.)[\\/]+$/, "$1");
      resolve(!err && dir ? dir : null);
    });
  });
}

export function reveal(file) {
  const [cmd, args] = revealCommand(file);
  // Explorer exits with 1 even when it worked, so the result isn't looked at.
  execFile(cmd, args, { windowsHide: true }, () => {});
}

/** What a finished render of this kind is saved as. */
export const outputExt = (format) => (format === "mp3" || format === "wav" || format === "gif" ? new RegExp(`\\.${format}$`, "i") : /\.(mp4|mov|webm|m4v)$/i);
