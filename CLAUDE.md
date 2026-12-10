# Live Cut: notes for Claude Code

This folder is Live Cut, a free window for videos made with Claude Code or OpenCode. Someone downloaded it and opened it here, most likely to install it.

## When the user asks to install it ("install this for me", "set this up", "תתקין לי")

1. Run `node install.mjs` in this folder. It checks the computer (Node 20+, Claude Code or OpenCode, FFmpeg, npx) and adds the
   `live-cut` skill to Claude Code. It changes nothing else: no settings, no other files.
2. Tell the user what it found, in plain words. If something is missing, give the exact fix it printed. FFmpeg is only
   needed to render; watching and sending notes work without it.
3. Then tell them how to use it: open Claude Code in any folder where they make a video and say "open Live Cut". It
   opens in the browser.

There is nothing to `npm install`: it has no dependencies.

## To remove it

`node install.mjs --remove` takes the skill out of Claude Code. Then the folder can be deleted.

## If they want to try it right away

Start it on a video folder in the background: `node server.mjs "<that folder>"`. If they don't have a video yet, offer
to make a short HyperFrames one with them first (`npx hyperframes init`), then open it.

## If something doesn't work on their computer (most likely on Windows)

It was built and tried on a Mac. On Windows it's written to work but hasn't been run, so when the user says something
is broken, find the cause on their machine and fix it in this folder. Where to look:

- **Notes aren't sent, or "no AI found":** how `claude` is found and started is in `lib/agents/claude.mjs`
  (`findClaude`, `run`) and `lib/win.mjs`. Run `where claude` and compare. `LITE_CLAUDE_BIN=<full path>` names it
  outright.
- **Frame pictures are slow or missing:** the fast way needs Chrome (`lib/fastshot.mjs`, `findBrowser`).
  `LIVE_CUT_CHROME=<full path to chrome.exe>` names one. `LIVE_CUT_SLOW_FRAMES=1` turns the fast way off, and every
  frame is then taken by `npx hyperframes snapshot`.
- **No "back to chat" button:** the Claude app's sessions folder is a guess on Windows (`appSessionsDirs` in
  `lib/agents/claude.mjs`). Find where the app keeps `claude-code-sessions` on this computer and add that place.
- **A folder name with spaces or Hebrew in it:** quoting for cmd.exe is in `lib/win.mjs`.

After a fix, run `npm test`, restart the window, and tell the user in plain words what was wrong. If the fix would help
other people on Windows, say so, so they can report it.

## Changing the tool itself

- `server.mjs`: the local server (127.0.0.1 only). It serves the window and the project's files, follows the AI's
  session to show progress and cost, sends notes from the window, and undoes changes.
- `lib/snapshots.mjs`: the copy of the folder taken before each note, and putting it back (undo / redo).
- `lib/agents/claude.mjs`: Claude Code (`claude -p`, its session logs in ~/.claude/projects, plan limits).
- `lib/agents/opencode.mjs`: OpenCode (`opencode run`, its sessions in ~/.local/share/opencode/opencode.db read with
  node:sqlite, its models and prices from `opencode models --verbose`).
- `lib/transcript.mjs`: turns those logs into steps. Both formats are the tools' own and may change; anything unknown
  is skipped.
- `public/`: the window (plain HTML, CSS and JavaScript, no build step). The window's words are in Hebrew, right to left.
- `npm test` runs the checks.
