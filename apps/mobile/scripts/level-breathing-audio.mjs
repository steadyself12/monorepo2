#!/usr/bin/env node
/**
 * Level every DETERMINISTIC breathing clip to ONE consistent, gentle loudness.
 *
 * Why this exists: render-breathing-audio.mjs used to apply a blunt
 * BREATHING_GAIN=1.5 with tanh saturation, which made the clips both LOUDER and
 * harder-edged than the live model's own voice — so the breathing phase jumped
 * out against the grounding/reframing that the live AI speaks. Rendering at
 * gain 1.0 fixes the character, but not the consistency: each clip is a separate
 * marin take, and their natural loudness varied over a ~6 dB spread
 * (measured: end +3.3 dB vs hold -2.8 dB). Uneven cue levels read as disjointed
 * even when the timing is perfect.
 *
 * So loudness becomes an explicit step: measure each clip's SPEECH RMS (silence
 * excluded — otherwise a clip with long pauses measures quiet and gets wrongly
 * boosted) and scale the whole clip to TARGET_RMS.
 *
 * Scaling the whole clip by ONE scalar preserves every internal ratio, so this
 * is orthogonal to repace-breathing-audio.mjs's count ducking (which is relative
 * to each clip's own cue word) — the two can run in either order and neither
 * undoes the other.
 *
 * IDEMPOTENT: TARGET_RMS is an absolute target, not a multiplier, so re-running
 * measures the already-levelled clip, computes a scale of ~1.0, and changes
 * nothing. (A multiplier would compound on every run.)
 *
 * Pipeline order:
 *   1. render-breathing-audio.mjs   — get the takes (use BREATHING_GAIN=1.0)
 *   2. repace-breathing-audio.mjs   — put counts on the 1.5s grid + duck them
 *   3. level-breathing-audio.mjs    — this: one consistent, soft loudness
 *
 * Usage:
 *   node apps/mobile/scripts/level-breathing-audio.mjs --dry   # report only
 *   node apps/mobile/scripts/level-breathing-audio.mjs         # rewrite WAVs
 *
 *   TARGET_RMS=2000   # speech RMS every clip is scaled to (16-bit, 32767 = FS)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const AUDIO_DIR = join(__dirname, "..", "assets", "audio");
const DRY = process.argv.includes("--dry");

// Target speech RMS. Chosen at the softer end of marin's natural (gain 1.0)
// range so the breathing phase sits calmly under the live voice rather than
// competing with it — the old clips measured ~2270 on the cues, and the
// since-removed affirmations ~3800-4200, which is what made them feel loud.
const TARGET_RMS = Number(process.env.TARGET_RMS || 2000);

// Never let a scale-up push peaks into clipping; back off and report instead.
const PEAK_CEILING = 0.95 * 32767;

const WIN_S = 0.02;
const SILENCE_RATIO = 0.06; // speech = RMS > 6% of the clip's peak window

const CLIPS = [
  "breathing-ready.wav",
  "breathing-inhale.wav",
  "breathing-hold.wav",
  "breathing-exhale.wav",
  "breathing-end.wav",
  "breathing-affirm-1.wav",
  "breathing-affirm-2.wav",
  "breathing-affirm-3.wav",
  "breathing-affirm-4.wav",
  "breathing-affirm-5.wav",
  "breathing-affirm-6.wav",
  // Phase 3 body-relaxation lines. Levelled with everything else and to the
  // SAME target: these play between the breathing clips and the live AI's own
  // grounding and reframe speech, so any loudness offset would be heard twice
  // per session as the phase hands over.
  "relax-shoulders.wav",
  "relax-eyebrows.wav",
  "relax-jaw.wav",
  "relax-fingers.wav",
  "relax-close.wav",
  // Phase 4's verbatim opener. Levelled for the same reason: the live AI speaks
  // the whole reframe conversation immediately after it.
  "reframe-opener.wav",
  // Phase 1's greeting body. Levelled against the rest because the live model
  // speaks the "Hey... {name}..." immediately before it.
  "greet-hey.wav",
  "greet-body.wav",
];

function readWav(path) {
  const buf = readFileSync(path);
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error(`${path}: not a RIFF/WAVE file`);
  }
  let sampleRate = 0, channels = 1, bits = 16, dataStart = -1, dataSize = 0, off = 12;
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

function writeWav(path, sampleRate, samples) {
  const dataLength = samples.length * 2;
  const out = Buffer.alloc(44 + dataLength);
  out.write("RIFF", 0);
  out.writeUInt32LE(36 + dataLength, 4);
  out.write("WAVE", 8);
  out.write("fmt ", 12);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(sampleRate, 24);
  out.writeUInt32LE(sampleRate * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write("data", 36);
  out.writeUInt32LE(dataLength, 40);
  for (let i = 0; i < samples.length; i++) out.writeInt16LE(samples[i], 44 + i * 2);
  writeFileSync(path, out);
}

/** RMS over SPEECH windows only, plus the clip's peak sample. */
function measure(samples, sampleRate) {
  const win = Math.max(1, Math.round(sampleRate * WIN_S));
  const rmsPerWin = [];
  for (let i = 0; i + win <= samples.length; i += win) {
    let acc = 0;
    for (let j = i; j < i + win; j++) acc += samples[j] * samples[j];
    rmsPerWin.push(Math.sqrt(acc / win));
  }
  const winPeak = Math.max(...rmsPerWin, 1);
  const speech = rmsPerWin.filter((r) => r > winPeak * SILENCE_RATIO);
  const rms = speech.length
    ? Math.sqrt(speech.reduce((a, r) => a + r * r, 0) / speech.length)
    : 0;
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > peak) peak = a;
  }
  return { rms, peak };
}

const db = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);

console.log(`Levelling to speech RMS ${TARGET_RMS}${DRY ? " (dry run)" : ""}\n`);
for (const file of CLIPS) {
  const path = join(AUDIO_DIR, file);
  const { sampleRate, samples } = readWav(path);
  const { rms, peak } = measure(samples, sampleRate);
  if (!rms) {
    console.log(`  ${file.padEnd(26)} SKIP (silent)`);
    continue;
  }

  let scale = TARGET_RMS / rms;
  let note = "";
  if (peak * scale > PEAK_CEILING) {
    scale = PEAK_CEILING / peak;
    note = " (capped to avoid clipping)";
  }

  const out = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    out[i] = Math.max(-32768, Math.min(32767, Math.round(samples[i] * scale)));
  }

  console.log(
    `  ${file.padEnd(26)} rms ${rms.toFixed(0).padStart(5)} -> ` +
      `${(rms * scale).toFixed(0).padStart(5)}  (${db(scale) >= 0 ? "+" : ""}${db(scale).toFixed(1)} dB)${note}`,
  );
  if (!DRY) writeWav(path, sampleRate, out);
}
console.log(`\nDone.${DRY ? " (dry run — nothing written)" : ""}`);
