#!/usr/bin/env node
/**
 * UNUSED as of the switch to cue-only clips. Samsara no longer counts out loud:
 * each phase clip is just "Breathe in" / "Hold" / "Breathe out", and the breath
 * lengths are prescribed in breathingController's DEFAULT_478_PLAN (4/7/8s)
 * rather than measured from audio. With no counts to place on a grid there is
 * nothing here to do, and running this will ABORT on the token-count check
 * (it expects a cue + N counts and will find only the cue).
 *
 * Kept for reference in case spoken counting ever comes back.
 *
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
 * A token's own audio is copied whole (through its decay), so words are never
 * clipped — the only edits are the silence between tokens and each count's
 * LEVEL (see FIRST_COUNT_LEVEL / COUNT_LEVEL): marin lands "one" as loud as the
 * cue word, which reads as a jolt right after "Hold...", so the counts are
 * ducked under the cue with the first one softest.
 *
 * breathingController measures each clip's real duration at load time, so the
 * orb follows the new pacing automatically with no code change.
 *
 * Usage:
 *   node apps/mobile/scripts/repace-breathing-audio.mjs --dry     # report only
 *   node apps/mobile/scripts/repace-breathing-audio.mjs           # rewrite WAVs
 *
 *   COUNT_INTERVAL_S=1.5    # seconds between consecutive count onsets
 *   FIRST_COUNT_LEVEL=0.55  # loudness of "one" relative to the cue word
 *   COUNT_LEVEL=0.75        # loudness of the remaining counts (1.0 = untouched)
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
// Audio kept after a token's detected end, so its natural decay survives.
const TOKEN_TAIL_S = 0.12;

// Count LOUDNESS, as a fraction of the cue word's RMS ("Hold", "Breathe in").
// marin speaks every count at full cue volume, so "Hold... ONE" lands as a jolt
// instead of a gentle marker — the first count is the worst because it arrives
// after a full second of quiet. So the counts are ducked under the cue, "one"
// the softest, easing back up to COUNT_LEVEL from "two" onwards.
//
// These are RELATIVE TARGETS, not multipliers, and gain is clamped to <= 1
// (soften only, never boost). That makes the script idempotent: a second run
// measures the already-ducked count, computes a gain of 1, and changes nothing.
// A plain multiplier would compound and fade the counts away on every re-run.
const FIRST_COUNT_LEVEL = Number(process.env.FIRST_COUNT_LEVEL || 0.55);
const COUNT_LEVEL = Number(process.env.COUNT_LEVEL || 0.75);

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

/** RMS of a sample slice (0 if empty). */
function rms(slice) {
  if (!slice.length) return 0;
  let acc = 0;
  for (let i = 0; i < slice.length; i++) acc += slice[i] * slice[i];
  return Math.sqrt(acc / slice.length);
}

/**
 * Scale a token to `gain`, returning a new Int16Array. Uniform scaling of the
 * whole token (its near-silent edges included) so there is no click at the
 * seams, and each token is surrounded by ~1s of silence anyway.
 */
function scaled(slice, gain) {
  const out = new Int16Array(slice.length);
  for (let i = 0; i < slice.length; i++) {
    out[i] = Math.max(-32768, Math.min(32767, Math.round(slice[i] * gain)));
  }
  return out;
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

  // Duck each count under the cue word (see FIRST_COUNT_LEVEL / COUNT_LEVEL).
  const cueRms = rms(slices[0]);
  const levels = [];
  for (let j = 1; j < slices.length; j++) {
    const target = cueRms * (j === 1 ? FIRST_COUNT_LEVEL : COUNT_LEVEL);
    const own = rms(slices[j]);
    // Soften only: a count already quieter than its target is left alone, which
    // is what makes a re-run a no-op.
    const gain = own > 0 ? Math.min(1, target / own) : 1;
    levels.push(own > 0 ? (own * gain) / (cueRms || 1) : 0);
    if (gain < 1) slices[j] = scaled(slices[j], gain);
  }
  console.log(
    `  levels: cue 1.00, counts [${levels.map((v) => fmt(v)).join(", ")}] ` +
      `(target ${fmt(FIRST_COUNT_LEVEL)} then ${fmt(COUNT_LEVEL)}, relative to the cue)`,
  );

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

  // ONE CONTINUOUS GRID.
  //
  // Every spoken event — the cue AND every count — lands on a multiple of
  // COUNT_INTERVAL, and the clip is exactly long enough that the NEXT clip's cue
  // lands on the next beat too. That last part is the point: previously each clip
  // kept a perfect 1.5s pulse internally but ended a fixed 0.35s after its last
  // count, so the following cue arrived EARLY — "Hold..." crashed in 1.09s after
  // "four", and "Breathe out..." 0.91s after "seven", against a 1.5s pulse. The
  // hold therefore felt like a separate thing interrupting the inhale rather than
  // the same breath continuing. Ending each clip on the beat makes
  // inhale -> hold -> exhale read as one unbroken flow.
  //
  // The cue gets as many whole beats as it needs (one, for every current cue), so
  // the first count is on the grid regardless of how long the cue word is. This
  // also fixes a second inconsistency: "Hold..." is much shorter than
  // "Breathe in...", so a fixed post-cue pause put hold's counts 0.86s earlier in
  // its clip than the inhale's.
  const cueLen = slices[0].length;
  const cueBeats = Math.max(1, Math.ceil(cueLen / intervalN));
  const onsetOf = (j) => (cueBeats + j - 1) * intervalN;
  const lastIdx = slices.length - 1;
  // One further beat after the final count, which is where the next clip starts.
  const total = onsetOf(lastIdx) + intervalN;

  // The final count (plus its decay) has to fit inside that closing beat.
  if (slices[lastIdx].length > intervalN) {
    console.log(
      `  ABORT: the final count is ${fmt(slices[lastIdx].length / sampleRate)}s, ` +
        `longer than the ${fmt(COUNT_INTERVAL_S)}s beat — raise COUNT_INTERVAL_S.`,
    );
    failed = true;
    continue;
  }

  const out = new Int16Array(total); // zero-filled = silence
  out.set(slices[0], 0);
  for (let j = 1; j < slices.length; j++) out.set(slices[j], onsetOf(j));

  console.log(
    `  after:  ${fmt(total / sampleRate)}s = ${counts + cueBeats + 1} beats of ` +
      `${fmt(COUNT_INTERVAL_S)}s  [cue on beat 0 (${fmt(cueLen / sampleRate)}s long), ` +
      `counts on beats ${cueBeats}..${cueBeats + counts - 1}, next clip's cue on beat ` +
      `${cueBeats + counts}]`,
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
