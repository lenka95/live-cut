// "Fix sound" in Live Cut: the choices are checked here and turned into an exact instruction for the AI, and the
// ffmpeg filters are the same ones the window's before / after preview uses.

/** What the window sent for "Fix sound", kept only if it makes sense. */
export function editChoice(raw) {
  return raw && typeof raw === "object" && raw.kind === "sound" ? soundChoice(raw) : null;
}

/** The line added to the AI's message. */
export function editLine(e) {
  return e?.kind === "sound" ? soundLine(e) : "";
}

const SOUND_OPTS = ["clean", "level", "duck", "deess"];
function soundChoice(raw) {
  const opts = Array.isArray(raw.opts) ? SOUND_OPTS.filter((o) => raw.opts.includes(o)) : [];
  if (!opts.length) return null;
  const src = typeof raw.src === "string" && raw.src.length < 300 && !raw.src.includes("..") ? raw.src : null;
  const id = typeof raw.id === "string" && /^[\w.:-]{1,80}$/.test(raw.id) ? raw.id : null;
  return { kind: "sound", opts, src, id };
}

/** The ffmpeg filters for the voice, in the order they work best: clean, soften S sounds, then even out the level. */
export function voiceFilters(opts) {
  const f = [];
  if (opts.includes("clean")) f.push("highpass=f=80", "afftdn=nr=12:nf=-40:tn=1", "lowpass=f=15000");
  if (opts.includes("deess")) f.push("deesser=i=0.5:m=0.5:f=0.5");
  if (opts.includes("level")) f.push("acompressor=threshold=-20dB:ratio=3:attack=5:release=120:makeup=2", "loudnorm=I=-14:TP=-1.5:LRA=9");
  return f.join(",");
}

function soundLine(e) {
  const filters = voiceFilters(e.opts);
  const what = e.src ? `the voice (it comes from ${e.src}${e.id ? `, the layer #${e.id}` : ""})` : "the voice (the footage of the person talking)";
  const parts = [`They pressed "Fix sound" in Live Cut. Work on ${what}.`];
  if (filters)
    parts.push(
      `Take its sound out with ffmpeg and process it with exactly: -af "${filters}" -ar 48000 into a new file next to it, named like the source with "-fixed" and .wav (never overwrite the original). ` +
        `Then make the composition play that file for the voice: mute the footage's own sound (data-has-audio="false" or the muted attribute) and add an <audio> clip with the same data-start, data-duration, data-media-start and data-playback-rate as the footage, on its own track. If a "-fixed" file and audio clip already exist from an earlier fix, replace them instead of adding another.`,
    );
  if (e.opts.includes("duck"))
    parts.push(
      "Lower the music under speech: wherever the voice is talking, the music sits about 10 dB lower (around 30% of its volume), and it comes back up in the gaps longer than a second, with short fades (0.3s), not jumps. Do it in the composition (the music's volume over time), not by changing the music file.",
    );
  parts.push("Don't change anything else. When you're done, say in one short line, in Hebrew, what you did to the sound.");
  return parts.join(" ");
}
