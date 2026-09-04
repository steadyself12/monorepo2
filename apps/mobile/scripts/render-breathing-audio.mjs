#!/usr/bin/env node
/**
 * Render the DETERMINISTIC breathing audio clips for Samsara — via the REALTIME
 * API (gpt-realtime-2.1 + marin), the SAME engine the live chat uses, so the
 * clips sound 100% identical to the live AI lady.
 *
 * Why not gpt-4o-mini-tts? That's a separate text-to-speech HTTP endpoint with
 * its own "marin" voice — a different engine than the Realtime API, so clips
 * rendered there sound slightly robotic / not identical to the live chat. The
 * live chat voice comes from the Realtime API (`gpt-realtime-2.1` + marin — see
 * apps/cloud/supabase/functions/samsara-realtime-token/index.ts and
 * samsaraRealtimeService.ts). To match it EXACTLY, we render the clips through
 * that same Realtime engine.
 *
 * How it works: the script opens ONE Realtime WebSocket session, configures the
 * marin voice + a "repeat the user's text EXACTLY, no preamble" instruction,
 * then for each cue line sends the text as a conversation item and triggers a
 * response. It captures the audio marin speaks back (base64 PCM via
 * response.output_audio.delta) and writes it as a 24kHz 16-bit mono WAV. It also
 * captures the spoken transcript and warns if marin drifted from the cue text
 * (gpt-realtime is conversational, so it occasionally adds a word — for short
 * cue lines it's usually clean; re-run to fix any that warn).
 *
 * The mobile breathingController then plays these bundled clips on a measured
 * client-side clock (it reads each clip's real durationMillis so the orb stays
 * in lockstep with marin's pacing); the live AI is muted the whole time. See
 * samsaraRealtimeService.handleReadyConfirmation and breathingController.ts.
 *
 * Usage:
 *   OPENAI_API_KEY=sk-... node apps/mobile/scripts/render-breathing-audio.mjs
 *
 *   # Optional overrides:
 *   BREATHING_VOICE=marin                 # Realtime voice (default: marin — same as live chat)
 *   BREATHING_REALTIME_MODEL=gpt-realtime-2.1   # Realtime model (default: same as live chat)
 *   BREATHING_GAIN=1.0                    # Loudness (default 1.0 = raw model; >1 tanh-saturates)
 *
 * If OPENAI_API_KEY is unset, the script writes SILENT placeholder .wav files
 * instead, so the app still bundles and builds before the real audio is
 * rendered. Re-run with a key to replace them with the spoken clips.
 *
 * Outputs (overwrites) in apps/mobile/assets/audio/:
 *   breathing-ready.wav   "Let's breathe together."
 *   breathing-inhale.wav  "Breathe in."
 *   breathing-hold.wav    "Hold."
 *   breathing-exhale.wav  "Breathe out."
 *   breathing-end.wav     "Good. Let's ground you now."
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const OUT_DIR = join(__dirname, "..", "assets", "audio");

// Clip → exact spoken text. Each PHASE clip is JUST ITS CUE — no counting.
// Samsara says "Breathe in", the orb expands for the prescribed 4s, and the
// ambient bed carries the rest; the visual is the pacer, the voice only names
// the phase. Counting out loud was removed deliberately: it made every phase as
// long as marin's count (a "4-7-8" that really ran 6/10.5/12s) and left nothing
// for the orb to lead.
//
// So breathingController does NOT measure these clips — the breath lengths are
// prescribed in DEFAULT_BREATHING_PLAN (5000/5000/8000ms). Only the clips that
// are pure speech (ready, end, affirmations) are still sized from their audio.
const CLIPS = [
  { file: "breathing-ready.wav", text: "Let's breathe together." },
  { file: "breathing-inhale.wav", text: "Breathe in." },
  { file: "breathing-hold.wav", text: "Hold." },
  { file: "breathing-exhale.wav", text: "Breathe out." },
  { file: "breathing-end.wav", text: "Good. Let's ground you now." },
  // AFFIRMATIONS — a tiny line of encouragement spoken in the still gap after
  // each cycle's exhale (the orb pins small on `holdEmpty`; nothing is counted).
  // One is drawn at RANDOM per gap, so a session rarely sounds like the last.
  //
  // Wording is deliberately POSITION-INDEPENDENT: no "one more" or "let's do
  // another", because any line can land in any gap once they are shuffled.
  // Keep them SHORT (~1-2s) — a long line makes the gap drag between breaths.
  // And keep them STATEMENTS, not instructions ("stay with that", "feel the
  // calm") — the cue clips already tell the user what to do.
  //
  // NOT compliments on their performance. "You're doing fantastic / so well /
  // beautifully" was three near-identical pats on the head, and it landed blunt
  // and forgettable: it praised the user for breathing correctly instead of
  // telling them anything. Each line now NOTICES something that is actually
  // happening in their body or gives them permission to stop working — specific
  // enough to be worth hearing, and different enough from each other that four
  // in one session don't blur together.
  // Prose, not counts: these are NOT re-paced by repace-breathing-audio.mjs.
  { file: "breathing-affirm-1.wav", text: "There's a little more room in your chest already." },
  { file: "breathing-affirm-2.wav", text: "Your body is remembering how to rest." },
  { file: "breathing-affirm-3.wav", text: "Your shoulders are lower than they were." },
  { file: "breathing-affirm-4.wav", text: "The tightness is letting go on its own." },
  { file: "breathing-affirm-5.wav", text: "Nothing else needs you right now." },
  { file: "breathing-affirm-6.wav", text: "The calm is already arriving." },

  // ── PHASE 3 — BODY (letting the tension go) ────────────────────────────────
  // Phase 3 is the strongest case in the whole session for pre-rendering: it
  // has NO microphone, the four places are fixed and always in this order, the
  // user paces it with a "Done" button, and the closing line gathers a FIXED
  // list. Nothing in the phase depends on anything the user said, so the live
  // model was being paid gpt-realtime's audio-output rate (never cacheable) to
  // improvise a script it had no latitude in — ~76s of speech, 23% of
  // everything Samsara says in a session.
  //
  // Text follows promptTest.md's "Phase 3 — BODY" spec, which supplies the
  // shoulders, eyebrows and closing lines verbatim; jaw and fingers are written
  // to the same shape from the RELAXATION_POINTS briefs in
  // samsaraRealtimeService. Each is the spec's small fixed shape: name the
  // place, invite the softening, then ONE line about how the letting-go FEELS
  // there. Three sentences at the very most. Each "..." is a real ~1s beat.
  //
  // NO counting and NO tensing anywhere — this is noticing tension that is
  // already there, not tense-and-release. And they ask NOTHING: there is no
  // microphone in this phase, so a question would point at a control that isn't
  // on screen.
  {
    file: "relax-shoulders.wav",
    text: "Notice your shoulders... wherever they're sitting right now. Let them drop... and a little more. Feel how much they were carrying.",
  },
  {
    file: "relax-eyebrows.wav",
    text: "Now your eyebrows... so much gathers there without you ever noticing. Let them smooth out, and the space between them go soft.",
  },
  {
    file: "relax-jaw.wav",
    text: "And your jaw... let your teeth come apart. Let it hang loose, and heavy. It has been held tight all day.",
  },
  {
    file: "relax-fingers.wav",
    text: "Now your hands... let your fingers fall open. Soft, and still. There is nothing for them to hold onto now.",
  },
  // The closing turn: gather every place they have softened — naming each as it
  // is NOW — and widen it out to the whole body. The four places are always the
  // same four, in the same order, so this line is as fixed as the rest.
  {
    file: "relax-close.wav",
    text: "Feel all of it now — your open hands, your loose jaw, your smooth brow, your shoulders low and easy... and let that same softness spread through the rest of you. Everywhere you were holding, let it go.",
  },

  // ── PHASE 4 — REFRAME, the verbatim opener ─────────────────────────────────
  // promptTest.md marks this line VERBATIM and the app already instructed her
  // to "say very close to exactly this", so it was a constant being generated
  // fresh every session — ~23s of premium audio to read a fixed sentence.
  //
  // CANONICAL TEXT. The code and the prompt had drifted: promptTest.md carried
  // the closing "You've got about a minute, and it's yours." and
  // sendReframeOpener had dropped it. The fuller version wins because
  // startReframeCountdown puts a visible countdown on the microphone, and this
  // is the sentence that tells the user what that countdown is. Both sides now
  // point at this clip, so they cannot drift again.
  //
  // THE NUMBER HERE IS LOAD-BEARING: it must match REFRAME_BUDGET_MS in
  // samsaraRealtimeService.ts. Change one and you must re-render this clip.
  {
    file: "reframe-opener.wav",
    text: "Your body is so much calmer now. So tell me what's been on your mind — talking about it helps, and I might be able to offer you a different way of looking at it. You've got about a minute, and it's yours. Think about what you want to say, and think about how you're feeling right now... and fully open up to me. Take your time, and start when you're ready.",
  },

  // ── PHASE 1 — the opening greeting ─────────────────────────────────────────
  // The greeting is constant EXCEPT the user's first name, so it is split at the
  // name rather than pre-rendered whole:
  //
  //   "Hey... {name}..."   <- live, ~2s, the only part that varies
  //   greet-body.wav       <- pre-rendered, ~13s, identical every session
  //
  // Splitting here takes ~87% of the block with no per-user audio to render,
  // cache or invalidate. A three-way split with the name as its own clip would
  // need a server-side renderer and a per-user cache to buy the last ~2s, and a
  // one-word live turn costs a whole network round-trip anyway.
  //
  // When there is NO name, greet-hey.wav is played instead and the greeting is
  // fully pre-rendered — nothing is asked of the model at all.
  { file: "greet-hey.wav", text: "Hey..." },
  {
    file: "greet-body.wav",
    text: "I am here with you. We will start with a simple breathing practice, and then move on to some grounding and relaxation and reframing.",
  },
];

// `--only=inhale,hold` renders just the clips whose filename contains one of
// the given substrings. WITHOUT this, a re-run would overwrite every clip —
// including inhale/hold/exhale, whose exact pacing is applied afterwards by
// repace-breathing-audio.mjs and would be silently lost. Default: render all.
const ONLY = (process.argv.find((a) => a.startsWith("--only=")) || "")
  .replace("--only=", "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const SELECTED = ONLY.length
  ? CLIPS.filter((c) => ONLY.some((o) => c.file.includes(o)))
  : CLIPS;

// Frames marin as a text-to-speech repeater so it says the cue text EXACTLY,
// with no conversational preamble ("Okay, let's..."). gpt-realtime is
// conversational, so this instruction is what forces word-for-word output.
const REALTIME_INSTRUCTIONS =
  "You are a voice actor acting as a text-to-speech engine. Repeat EXACTLY the " +
  "text the user sends — word for word, treating each \"...\" as a gentle pause. " +
  "Do NOT add any preamble, acknowledgement, greeting, or extra words. Do NOT " +
  "comment on the text. Output ONLY the spoken text, as Samsara: a warm, gentle " +
  "woman speaking softly, slowly, calmly, and kindly. Keep an EVEN, STEADY " +
  "cadence and let each line settle — never clipped or hurried. End on a gentle, " +
  "settled note rather than a rising or instructional one.";

const VOICE = process.env.BREATHING_VOICE || "marin";
const REALTIME_MODEL = process.env.BREATHING_REALTIME_MODEL || "gpt-realtime-2.1";
const API_KEY = process.env.OPENAI_API_KEY;
// Realtime `pcm16` output is 24kHz 16-bit signed little-endian mono.
const SAMPLE_RATE = 24000;
// Loudness applied to the captured PCM before writing the WAV. DEFAULT 1.0 =
// untouched, which is deliberate: 1.0 is the live model's own voice, so the
// clips match the grounding/reframing the live AI speaks. This used to default
// to 1.5, which made the breathing phase both louder AND tanh-saturated
// (harder-edged) than the rest of the session — the clips jumped out.
//
// Loudness is now a separate, idempotent step: level-breathing-audio.mjs scales
// every clip to one target speech RMS. Prefer that over raising this; a gain
// here saturates, which cannot be undone later.
const GAIN = Number(process.env.BREATHING_GAIN || 1.0);

/** Apply gain + tanh soft saturation to int16 PCM (louder without hard clipping). */
function amplifyPcm(pcm) {
  if (GAIN <= 1) return pcm;
  const out = Buffer.allocUnsafe(pcm.length);
  for (let i = 0; i < pcm.length; i += 2) {
    const s = pcm.readInt16LE(i) / 32768; // to float [-1,1]
    const sat = Math.tanh(s * GAIN); // soft-clip → louder, no harsh clipping
    out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(sat * 32767))), i);
  }
  return out;
}

function log(msg) {
  process.stdout.write(msg + "\n");
}

/** Normalize text for transcript-vs-target comparison (case/punct/space-insensitive). */
function normalizeText(s) {
  return (s || "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Write a 24kHz 16-bit mono WAV from raw PCM bytes. */
function writePcmWav(path, pcm) {
  const dataLength = pcm.length;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataLength, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // fmt chunk size
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28); // byte rate (16-bit mono)
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits per sample
  header.write("data", 36);
  header.writeUInt32LE(dataLength, 40);
  writeFileSync(path, Buffer.concat([header, pcm]));
}

/** Write a silent 24kHz 16-bit mono WAV of `durationSec` (placeholder path). */
function writeSilentWav(path, durationSec) {
  const numSamples = Math.round(SAMPLE_RATE * durationSec);
  const dataLength = numSamples * 2;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataLength, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(dataLength, 40);
  writeFileSync(path, Buffer.concat([header, Buffer.alloc(dataLength, 0)]));
}

/**
 * Open a Realtime WebSocket session configured with marin + the repeat-exactly
 * instruction, and wait for `session.updated` before resolving. Server-side,
 * the raw API key is sent in the Authorization header.
 */
function connectRealtime() {
  return new Promise((resolve, reject) => {
    const url = `wss://api.openai.com/v1/realtime?model=${encodeURIComponent(REALTIME_MODEL)}`;
    let ws;
    try {
      ws = new WebSocket(url, {
        headers: {
          Authorization: `Bearer ${API_KEY}`,
        },
      });
    } catch (e) {
      return reject(new Error(`Failed to open Realtime WebSocket: ${e.message || e}`));
    }
    let settled = false;
    const fail = (err) => {
      if (settled) return;
      settled = true;
      try { ws.close(); } catch {}
      reject(err);
    };
    ws.addEventListener("open", () => {
      ws.send(
        JSON.stringify({
          type: "session.update",
          session: {
            // GA Realtime API (gpt-realtime-2.1) shape — must match the live
            // chat (samsaraRealtimeService.configureSession). The old Beta
            // shape used `modalities`, top-level `turn_detection`, and
            // "pcm16"; GA rejects all of those. GA requires `type: "realtime"`,
            // renames `modalities` -> `output_modalities` (audio-only here),
            // and nests voice/format/turn_detection under a nested `audio`
            // object with format values "audio/pcm" (was "pcm16").
            type: "realtime",
            output_modalities: ["audio"],
            instructions: REALTIME_INSTRUCTIONS,
            audio: {
              input: {
                format: { type: "audio/pcm", rate: SAMPLE_RATE },
                // PUSH-TO-TALK: disable server VAD so the server doesn't
                // auto-commit/auto-respond; the client drives the conversation
                // (we send text items + response.create per clip).
                turn_detection: null,
              },
              output: {
                format: { type: "audio/pcm", rate: SAMPLE_RATE },
                voice: VOICE,
              },
            },
          },
        }),
      );
    });
    ws.addEventListener("message", (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg.type === "session.updated") {
        if (settled) return;
        settled = true;
        resolve(ws);
      } else if (msg.type === "error") {
        fail(new Error(msg.error?.message || "Realtime session config error"));
      }
    });
    ws.addEventListener("error", (e) => fail(new Error(e.message || "WebSocket error")));
    setTimeout(() => fail(new Error("Timed out waiting for session.updated")), 30000);
  });
}

/**
 * Send one cue line, capture marin's spoken audio + transcript, resolve on
 * response.done. Returns { pcm, transcript }. Throws on error or 30s timeout.
 */
function renderClipRealtime(ws, text) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let transcript = "";
    const onMessage = (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (
        msg.type === "response.output_audio.delta" ||
        msg.type === "response.audio.delta"
      ) {
        if (msg.delta) chunks.push(Buffer.from(msg.delta, "base64"));
      } else if (
        msg.type === "response.output_audio_transcript.delta" ||
        msg.type === "response.audio_transcript.delta"
      ) {
        if (msg.delta) transcript += msg.delta;
      } else if (
        msg.type === "response.output_audio_transcript.done" ||
        msg.type === "response.audio_transcript.done"
      ) {
        if (msg.transcript) transcript = msg.transcript;
      } else if (msg.type === "response.done") {
        clearTimeout(timer);
        ws.removeEventListener("message", onMessage);
        resolve({ pcm: Buffer.concat(chunks), transcript });
      } else if (msg.type === "error") {
        clearTimeout(timer);
        ws.removeEventListener("message", onMessage);
        reject(new Error(msg.error?.message || "Realtime response error"));
      }
    };
    const timer = setTimeout(() => {
      ws.removeEventListener("message", onMessage);
      reject(new Error(`Timed out waiting for response to "${text}"`));
    }, 30000);
    ws.addEventListener("message", onMessage);
    ws.send(
      JSON.stringify({
        type: "conversation.item.create",
        item: {
          type: "message",
          role: "user",
          content: [{ type: "input_text", text }],
        },
      }),
    );
    ws.send(JSON.stringify({ type: "response.create" }));
  });
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  if (!API_KEY) {
    log("OPENAI_API_KEY not set — writing silent placeholder clips so the app builds.");
    for (const clip of SELECTED) writeSilentWav(join(OUT_DIR, clip.file), 1.2);
    log("Done.");
    return;
  }
  log(
    `Rendering breathing audio via Realtime API (model=${REALTIME_MODEL}, voice=${VOICE})...`,
  );
  const ws = await connectRealtime();
  log("  session configured");
  for (const clip of SELECTED) {
    let result;
    try {
      result = await renderClipRealtime(ws, clip.text);
    } catch (e) {
      log(`  ERROR rendering ${clip.file}: ${e.message}`);
      // Fall back to a silent placeholder so the app still bundles.
      writeSilentWav(join(OUT_DIR, clip.file), 1.2);
      continue;
    }
    const outPath = join(OUT_DIR, clip.file);
    if (result.pcm.length === 0) {
      log(`  WARNING: no audio captured for ${clip.file} — writing silent placeholder`);
      writeSilentWav(outPath, 1.2);
      continue;
    }
    writePcmWav(outPath, amplifyPcm(result.pcm));
    const dur = (result.pcm.length / (SAMPLE_RATE * 2)).toFixed(2);
    const match = normalizeText(result.transcript) === normalizeText(clip.text);
    log(
      `  rendered ${clip.file} (${dur}s, ${result.pcm.length} bytes)` +
        (match ? "" : `  ⚠ TRANSCRIPT MISMATCH`),
    );
    if (!match) {
      log(`     target: "${clip.text}"`);
      log(`     got:    "${result.transcript}"`);
    }
  }
  try {
    ws.close();
  } catch {}
  log("Done. Files written to apps/mobile/assets/audio/");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});