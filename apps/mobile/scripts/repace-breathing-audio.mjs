#!/usr/bin/env node
/**
 * Re-pace the DETERMINISTIC breathing cue clips to an EXACT, uniform rhythm.
 *
 * Why this exists: render-breathing-audio.mjs asks marin (via the Realtime API)
 * to "space every number the same distance apart" and to "NOT rush the hold" —
 * and marin does not comply. Measured on the rendered clips, the per-count
 * interval came out:
 *
 *     inhale  1.46s   (drifting 1.90 -> 1.24 within the phase)
 *     hold    0.98s   <- 33% faster than the inhale; audibly rushed
 *     exhale  1.16s
 *
 * Self-paced TTS can't give the even rhythm this flow needs, so pacing becomes
 * an assembly step instead of a prompt: this script SLICES each spoken token
 * (the cue, then each count) out of the already-rendered clip and re-assembles
 * it with mathematically exact gaps. marin's voice/timbre is untouched — only
 * the silence between tokens changes.
 *
 * Tokens are found by a 20ms RMS envelope: anything above SILENCE_RATIO of the
 * clip's peak is speech, and runs of speech separated by >= MIN_SILENCE_S of
 * quiet are separate tokens. Each clip's token count is VALIDATED against the
 * expected cue + N counts and the script aborts on a mismatch rather than
 * writing a mangled clip.
 *
 * Only silence is ever added or trimmed — a token's own audio is copied whole
 * (through its decay), so words are never clipped.
 *
 * breathingController measures each clip's real duration at load time, so the
 * orb follows the new pacing automatically with no code change.
 *
 * Usage:
 *   node apps/mobile/scripts/repace-breathing-audio.mjs --dry     # report only
 *   node apps/mobile/scripts/repace-breathing-audio.mjs           # rewrite WAVs
 *
 *   COUNT_INTERVAL_S=1.5   # seconds between consecutive count onsets
 *   CUE_PAUSE_S=1.0        # pause between the cue phrase and the first count
 *
 * The originals are committed to git, so `git checkout -- apps/mobile/assets/audio`
 * restores them.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const AUDIO_DIR = join(__dirname, "..", "assets", "audio");

const DRY = process.argv.includes("--dry");

// Seconds between consecutive count onsets — the SAME value for every phase, so
// the hold has exactly the inhale's and exhale's rhythm.
const COUNT_INTERVAL_S = Number(process.env.COUNT_INTERVAL_S || 1.5);
// Gap between the end of the cue phrase ("Breathe in...") and the first count.
// prompt.md: "PAUSE gently for about 1 second before you begin the count".
const CUE_PAUSE_S = Number(process.env.CUE_PAUSE_S || 1.0);
// Silence appended after the final count so the last word's decay isn't cut off
// the instant the phase's clock advances.
const END_TAIL_S = 0.35;
// Audio kept after a token's detected end, so its natural decay survives.
const TOKEN_TAIL_S = 0.12;

// Envelope analysis knobs.
const WIN_S = 0.02; // 20ms RMS window
const SILENCE_RATIO = 0.06; // speech = RMS > 6% of clip peak
const MIN_SILENCE_S = 0.16; // quiet gap that separates two tokens

// Clip -> how many counts follow the cue phrase. ready/end are single phrases
// with no counts, so they are left exactly as rendered.
const CLIPS = [
  { file: "breathing-inhale.wav", counts: 4 },
  { file: "breathing-hold.wav", counts: 7 },
  { file: "breathing-exhale.wav", counts: 8 },
];

/** Parse a 16-bit mono PCM WAV into { sampleRate, samples: Int16Array }. */
function readWav(path) {
  const buf = readFileSync(path);
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error(`${path}: not a RIFF/WAVE file`);
  }
  let sampleRate = 0;
  let channels = 1;
  let bits = 16;
  let dataStart = -1;
  let dataSize = 0;
  let off = 12;
  while (off + 8 <= buf.length) {
    const id = buf.toString("ascii", off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    const payload = off + 8;
    if (id === "fmt ") {
      channels = buf.readUInt16LE(payload + 2);
      sampleRate = buf.readUInt32LE(payload + 4);
      bits = buf.readUInt16LE(payload + 14);
    } else if (id === "data") {
      dataStart = payload;
      dataSize = size;
      break;
    }
    off = payload + size + (size % 2);
  }
  if (dataStart < 0 || !sampleRate) throw new Error(`${path}: no fmt/data chunk`);
  if (channels !== 1 || bits !== 16) {
    throw new Error(`${path}: expected 16-bit mono, got ${bits}-bit ${channels}ch`);
  }
  const n = Math.floor(dataSize / 2);
  const samples = new Int16Array(n);
  for (let i = 0; i < n; i++) samples[i] = buf.readInt16LE(dataStart + i * 2);
  return { sampleRate, samples };
}

/** Write a 16-bit mono PCM WAV. */
function writeWav(path, sampleRate, samples) {
  const dataLength = samples.length * 2;
  const out = Buffer.alloc(44 + dataLength);
  out.write("RIFF", 0);
  out.writeUInt32LE(36 + dataLength, 4);
  out.write("WAVE", 8);
  out.write("fmt ", 12);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20); // PCM
  out.writeUInt16LE(1, 22); // mono
  out.writeUInt32LE(sampleRate, 24);
  out.writeUInt32LE(sampleRate * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write("data", 36);
  out.writeUInt32LE(dataLength, 40);
  for (let i = 0; i < samples.length; i++) out.writeInt16LE(samples[i], 44 + i * 2);
  writeFileSync(path, out);
}

/**
 * Split a clip into spoken tokens via a 20ms RMS envelope. Returns
 * [{ start, end }] in SAMPLES, where `end` is the last speech window.
 */
function findTokens(samples, sampleRate) {
  const win = Math.max(1, Math.round(sampleRate * WIN_S));
  const env = [];
  for (let i = 0; i + win <= samples.length; i += win) {
    let acc = 0;
    for (let j = i; j < i + win; j++) acc += samples[j] * samples[j];
    env.push(Math.sqrt(acc / win));
  }
  const peak = Math.max(...env, 1);
  const thresh = peak * SILENCE_RATIO;
  const loud = env.map((e) => e > thresh);
  const minSilWin = Math.max(1, Math.round(MIN_SILENCE_S / WIN_S));

  const tokens = [];
  let i = 0;
  while (i < loud.length) {
    if (!loud[i]) {
      i++;
      continue;
    }
    let j = i;
    while (j < loud.length) {
      if (loud[j]) {
        j++;
        continue;
      }
      // Quiet run — does it end the token, or is it just a short dip?
      let k = j;
      while (k < loud.length && !loud[k]) k++;
      if (k - j >= minSilWin || k >= loud.length) break;
      j = k;
    }
    tokens.push({ start: i * win, end: Math.min(j * win, samples.length) });
    i = j;
  }
  return tokens;
}

function fmt(n, d = 2) {
  return n.toFixed(d);
}

let failed = false;

for (const { file, counts } of CLIPS) {
  const path = join(AUDIO_DIR, file);
  const { sampleRate, samples } = readWav(path);
  const tokens = findTokens(samples, sampleRate);
  const expected = counts + 1; // cue + each count

  const onsets = tokens.map((t) => t.start / sampleRate);
  const intervals = onsets.slice(1).map((o, i) => o - onsets[i]);
  const countIntervals = intervals.slice(1); // skip cue -> first count
  const avgBefore = countIntervals.length
    ? countIntervals.reduce((a, b) => a + b, 0) / countIntervals.length
    : 0;

  console.log(`\n${file}`);
  console.log(
    `  before: ${fmt(samples.length / sampleRate)}s, ${tokens.length} tokens, ` +
      `per-count avg ${fmt(avgBefore)}s [${countIntervals.map((v) => fmt(v)).join(", ")}]`,
  );

  if (tokens.length !== expected) {
    console.log(
      `  ABORT: found ${tokens.length} tokens, expected ${expected} (cue + ${counts} counts). ` +
        `Tune SILENCE_RATIO / MIN_SILENCE_S — refusing to write a mangled clip.`,
    );
    failed = true;
    continue;
  }

  const tailN = Math.round(TOKEN_TAIL_S * sampleRate);
  // Copy each token whole, through its decay, without ever reaching into the
  // next token's onset.
  const slices = tokens.map((t, idx) => {
    const limit = idx + 1 < tokens.length ? tokens[idx + 1].start : samples.length;
    const end = Math.min(t.end + tailN, limit);
    return samples.subarray(t.start, end);
  });

  const intervalN = Math.round(COUNT_INTERVAL_S * sampleRate);
  const longest = Math.max(...slices.slice(1, -1).map((s) => s.length), 0);
  if (longest > intervalN) {
    console.log(
      `  ABORT: a count's audio is ${fmt(longest / sampleRate)}s, longer than the ` +
        `${fmt(COUNT_INTERVAL_S)}s interval — raise COUNT_INTERVAL_S.`,
    );
    failed = true;
    continue;
  }

  // Onset of token j (j>=1) = cue length + CUE_PAUSE + (j-1) * interval.
  const cueLen = slices[0].length;
  const pauseN = Math.round(CUE_PAUSE_S * sampleRate);
  const onsetOf = (j) => cueLen + pauseN + (j - 1) * intervalN;
  const total =
    onsetOf(slices.length - 1) +
    slices[slices.length - 1].length +
    Math.round(END_TAIL_S * sampleRate);

  const out = new Int16Array(total); // zero-filled = silence
  out.set(slices[0], 0);
  for (let j = 1; j < slices.length; j++) out.set(slices[j], onsetOf(j));

  console.log(
    `  after:  ${fmt(total / sampleRate)}s, per-count exactly ${fmt(COUNT_INTERVAL_S)}s ` +
      `[cue ${fmt(cueLen / sampleRate)}s + ${fmt(CUE_PAUSE_S)}s pause, ` +
      `then ${counts} counts, +${fmt(END_TAIL_S)}s tail]`,
  );

  if (DRY) {
    console.log("  (dry run — not written)");
  } else {
    writeWav(path, sampleRate, out);
    console.log("  written");
  }
}

if (failed) {
  console.error("\nOne or more clips could not be re-paced — nothing partial was left behind.");
  process.exit(1);
}
console.log(
  `\nDone.${DRY ? " (dry run)" : ""} breathingController measures each clip at load, ` +
    `so the orb follows automatically.`,
);
