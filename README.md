# Live Cut

A free window for the videos you make with Claude Code or OpenCode: watch what Claude is doing, see the video without
rendering, circle what to change, and **undo any change with one click**.

The window is in Hebrew, right to left. (חלון בעברית, מימין לשמאל.)

## What it does

1. **See what Claude is doing.** Every step as it happens, with a clock, Claude's own plan as a checklist, and a warning
   when nothing has happened for a few minutes, so you know when it's stuck.
2. **See the video without rendering.** It plays your HyperFrames video straight from its files. Scrub, step frame by
   frame, see each scene on the timeline. When Claude saves a change, the preview reloads by itself on the same moment.
3. **Circle it and say what to change.** Pause anywhere, draw a circle around the thing on the frame (or just click
   it), and type "make this bigger". Claude gets the exact second, a picture of that frame with your circle on it, and
   which element is inside the circle, so it fixes the right thing.
4. **Undo it.** Every note in the chat gets an "Undo this change" button that puts the video folder back exactly the
   way it was before that note. The preview reloads to the old version. Changed your mind? "Redo the change".
5. **Before / after.** Every finished change gets a "Before / after" button: the same frame before the change and
   after it, over the preview, with a bar you drag between them or the two side by side. The "after" picture is taken
   by itself when Claude finishes. Good for showing a client what was fixed.
6. **Export the list of fixes.** "Export fixes" at the top of the chat opens every note on one page, in the order they
   come in the video: the moment, what was asked, how it ended, and the frame before and after. Print it or save it as
   a PDF to send a client what was fixed in this round.
7. **Know when it's done.** The bell in the top bar plays a short sound when a fix is finished, and shows a desktop
   notification when the window isn't in front of you.
8. **Move around fast.** `[` and `]` jump to the fix before or after; the speed button plays at 0.5x, 0.25x or 2x; "Loop"
   plays one stretch over and over. A fix taken off the timeline can be put back.
9. **Render with the settings you pick.** "Render" opens a small panel: quality (quick draft, normal, delivery), size (as the project or 4K), the whole video or only the stretch you marked with "Loop", file type (MP4, MOV ProRes, GIF) and frame rate. Your choice is remembered, and the AI is asked to render with exactly those settings.
10. **Keep the chat fast.** Every fix is a quick one: the AI makes the change and stops, since you see the result yourself. It checks its own work only when there's a reason (or you ask), and says why. When a fix runs past a minute, the window says what is taking the time. When the AI does check, it gets a frame from the window in about a second instead of running a slow snapshot. You can pick Claude's model per note (Opus, Sonnet, Haiku). And when a conversation gets long, the window offers a new one that starts from a summary the old one writes (`.live-cut/memory.md`).
11. **More room for the video.** The panel button in the top bar puts the AI's steps away and brings them back.
12. **What it costs, only if you ask:** a closed "how much does it cost?" box shows how much of your Claude plan's limit you've used. On a Claude plan nothing extra is charged.
13. **One video in front of you.** The window always opens on the live video. Renders you already made sit behind a "History" button, newest first with their time; footage and other files aren't listed at all, and folders named like a backup are left out. When a new render finishes, a small notice offers to watch it. (A folder with only video files and no HyperFrames video still lists its files.)
14. **One editor at a time.** If something else is changing the folder while you write (another Claude conversation, usually), the window says so and holds your note until it stops, so two editors don't overwrite each other; "Send anyway" skips the wait. And a Claude conversation that was opened in another folder but has been working in this one shows up in the conversation list, so your notes can continue it with everything it knows.
15. **Before / after on a render too.** A note written while watching a rendered file gets the same "Before / after": the frame from the render next to the same second of the live video. And while you watch a file, a line says it won't change after a fix and takes you to the live view at the same second.
16. **Zoom in on the frame.** The zoom button (or `Z`) steps through 150%, 200% and 300%; the mouse wheel or a pinch zooms toward the pointer, and two fingers on the trackpad (or Shift + wheel) move around. You can circle things while zoomed in.
17. **Which Claude model to pick.** The model list says what each one is for (Sonnet for everyday editing, Haiku for small fixes, Opus for big changes), with a line about the one you picked.
18. **In and Out.** `In` and `Out` on the transport (keys `I` and `O`) mark the two ends of a part at the paused moment. The part loops when played, and the Render panel offers it: "just a part", with the two times filled in and editable (or typed by hand, or set to the current moment).
19. **Sound only.** In the Render panel, "sound only" gives an MP3 or a WAV of the whole video or of the marked part, with no picture.
20. **Where renders are saved.** A render always lands in the project's `renders` folder. In the Render panel you can also pick a folder of your own (in the computer's own folder chooser; it's remembered), and a copy of every finished render is put there. Every render can be shown in its folder: from the "new render" message, from History (the folder icon), from the bar over the player while you watch it, and from its note in the chat. A sound-only export renders into its own temporary file, so it never deletes a real render.
21. **Before / after is easy to leave.** A "Back to the video" button on the comparison, the same button in the chat closes it, and so does pressing play.
22. **Updates reach an open window.** If you update Live Cut while a window is open, opening Live Cut again in that folder replaces the old one on the same address (it waits if the AI is mid-change), and a window that is newer than the tool behind it says so instead of having buttons that do nothing.
23. **Layers you can read.** The timeline under the player shows one row per kind: graphics (or scenes), video, sound, and one thin row for everything that runs the whole video. Video and sound go by their file names. "All layers" shows every track as the composition has it.
24. **Fix sound.** Clean the voice (noise and hiss), even out its volume to Instagram level, lower the music under speech, and soften harsh S sounds. Listen to 8 seconds before and after from where you are, then "Fix": the original file is kept, and the AI makes a fixed copy and plays it in the video.
25. **Attach files to a note.** Drop pictures, screenshots, audio or video on the note box, paste them, or use the paperclip. They go with the note: a reference for the AI to look at, or a file to put in the video if the note says where.
26. **Back to the chat, with what was fixed.** "Back to chat" opens the conversation in the Claude app. When the notes went to a conversation the app doesn't have yet (one from the terminal, or the copy Live Cut continues so it never writes into the same chat as the app), the app brings it in, so the chat there has everything fixed through Live Cut.
27. **A short list of conversations.** The conversation picker shows the three latest (and the one you're on); "more older conversations…" shows the rest. A conversation Live Cut continues as a copy gets one copy only: the next notes go on in it, unless the original was used again since. The eye button takes a conversation off the list (nothing is deleted; it stays in the Claude app), and "restore hidden conversations" brings them back. Conversations show the name they were given.

It runs on your own computer, with your own Claude Code subscription, or with OpenCode and its free models.

## How undo works

- Just before a note goes to Claude, Live Cut copies the video folder into `.live-cut/snapshots/` inside that folder.
  Files that didn't change since the last snapshot are stored only once, on any disk (APFS, ExFAT, USB drives), so most snapshots take almost no space.
- **Undo this change** puts every file back as it was before that note: changed files get their old content, files
  Claude created are removed, files it deleted come back. Notes sent after that one are undone with it (they built on
  it), and the window asks first.
- Before undoing, Live Cut takes one more snapshot, so **Redo** can bring everything back.
- The next note tells Claude the files were undone, so it reads them again instead of trusting its memory.
- Left out of snapshots (and never touched by undo): `node_modules`, `.git`, caches, rendered videos (`.mp4`, `.mov`,
  `.webm`, `.m4v`) and files over 150 MB.
- Only the newest 30 snapshots are kept; older ones are deleted by themselves. The `.live-cut/` folder keeps itself out
  of git.

## Install

1. Download it: **Code → Download ZIP** on this page, then unzip it. Or clone it with git.
2. Open the folder in Claude Code.
3. Say: **install this for me**

Claude checks your computer (Node 20+, Claude Code or OpenCode, FFmpeg) and adds the `live-cut` skill. You never type a
command. To take it out again: "remove Live Cut" (it runs `node install.mjs --remove`).

## Use it

Open Claude Code in the folder where you make a video and say **open Live Cut**. It opens in your browser.

- Start an edit in the terminal like you always do: the window follows that session by itself.
- Or type straight into the window's chat: it starts a session in that folder.
- While Claude works, you can keep adding notes: they go in as soon as it's done.
- **Render** asks Claude to render the final video. New renders appear in the window by themselves.

Keys: Space plays or pauses, **F shows the video full screen** (Esc leaves; good for showing a client), Esc also closes a before / after, **[ and ] jump between fixes**, **L sets a loop** (press once for its start, again for its end, a third time to clear it), **G shows safe-area guides** (on a vertical video: what Instagram covers, roughly the top 14%, bottom 35% and 6% each side; on a wide one: title safe 90% and action safe 93%; press again for a rule-of-thirds grid; they're only in the window, never in the video), ← and → step one frame, Shift + ← / → jumps a second, **Cmd+Z / Ctrl+Z removes the last
circle** (in the note box only while it's empty, so undoing your typing still works). Click the video to pause it; once
paused, drag on it to circle something.

Without the skill: `node server.mjs "<your video folder>"` (add `--port 5000` to change the port, `--no-open` to not
open the browser).

## Good to know

- **Frame pictures are fast.** The picture of the frame you paused on (and the "after" one) is taken by a hidden Chrome
  that stays open on the same live preview you see, so it takes under a second even on a long video. It uses the Chrome
  installed on your computer (with a throwaway profile, never your own), or the one HyperFrames downloaded. When it
  can't be sure of a picture, HyperFrames takes it the slow way (`hyperframes snapshot`). `LIVE_CUT_SLOW_FRAMES=1`
  turns the fast way off. The picture shows what the preview shows, so a font the preview can't find looks the same
  in both.

- **What plays live:** HyperFrames videos (an `index.html` with `data-composition-id`). Anything else shows its latest
  render instead.
- **Your notes and snapshots** are kept in `.live-cut/` inside your video folder.
- **Permissions:** notes from the window run `claude -p` (or `opencode run`) in your video folder. Claude may read,
  write and edit files and run commands there; anything else is refused. Your own rules still apply.
- **Privacy:** it only listens on your own computer (127.0.0.1), only serves files from your video folder, and never
  touches your logins. It reads Claude Code's session logs in `~/.claude/projects` and OpenCode's sessions (read-only)
  to show the steps.
- **No dependencies:** nothing to `npm install`. `npm test` runs the checks.
- Tested on a Mac with Claude Code and Node 24. Written to work on Windows and Linux too, not tried there yet.

## On Windows, or if something doesn't work

It was built on a Mac. If something doesn't work on your computer, you don't have to wait for a fix: open this folder
in Claude Code and say what happened, for example **"Live Cut doesn't send my notes, fix it"**. The folder has notes
for Claude on where each thing lives, so it can find the cause on your machine and fix it there.

## Edit for free with OpenCode or Ollama

[OpenCode](https://opencode.ai) is an open-source coding agent with free models that need no account. In the window's
chat, pick **AI: OpenCode** and a model marked free: every note then costs $0. To run a model on your own computer,
install [Ollama](https://ollama.com), pull a model that can use tools (`ollama pull qwen3.5:9b`), set Ollama's
Context length to 32k or more, and pick it in the window (marked local and free).

## Made by

Lenka, [@lenka_the_photographer](https://www.instagram.com/lenka_the_photographer/) on Instagram.

## License

MIT, see [LICENSE](LICENSE). Free to use, change and share.

- The live preview uses the HyperFrames runtime (Apache-2.0, HeyGen and the HyperFrames contributors), see
  `vendor/hyperframes/NOTICE.md` and its license in `vendor/hyperframes/LICENSE`.
