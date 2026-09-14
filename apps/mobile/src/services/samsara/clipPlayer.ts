/**
 * Pre-rendered clip playback engine.
 *
 * Extracted from breathingController so that EVERY scripted block in the
 * session can play pre-rendered audio, not just the breathing program. The
 * breathing cues were the first use; the body relaxation, the greeting, the
 * grounding questions and the reframe opener are all constant lines too, and
 * paying gpt-realtime's audio-output rate to generate a constant string every
 * session is pure waste.
 *
 * Clips are rendered once by scripts/render-breathing-audio.mjs (OpenAI
 * Realtime API, marin — the SAME engine and voice the live chat uses, which is
 * what makes a clip indistinguishable from live speech) and bundled as 24kHz
 * 16-bit mono WAV assets.
 *
 * PLAYBACK PATH — `ExpoPlayAudioStream`, the live AI's exact speaker-routed
 * AVAudioEngine, NOT expo-av. This is deliberate and load-bearing:
 * expo-av's `Audio.Sound.createAsync` DEADLOCKS when the live AI's
 * AVAudioEngine is actively streaming (it hangs → clips never load → no
 * voice). Loading the WAV bytes via `expo-file-system` instead touches no
 * audio session, so it cannot hang, and the clip's exact duration is parsed
 * from the WAV header (no `getStatusAsync` round-trip).
 *
 * ONE ENGINE, ONE OWNER. `stopSound()` and `setSoundConfig()` are GLOBAL native
 * calls — they are not scoped to a clip or a caller. So this module is a
 * singleton that owns them for every scripted block, and the engine config memo
 * (`applyEngineConfig`) is shared with the live playback path in
 * samsaraRealtimeService. Sharing that memo is what guarantees the live config
 * is genuinely re-applied when clips hand the speaker back, instead of being
 * assumed still-current.
 */
import { Platform } from "react-native";
import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system/legacy";
import { ExpoPlayAudioStream } from "@mykin-ai/expo-audio-stream";
import { createPcm16StreamState, upsample24kTo48k } from "./pcmAudio";

// Every bundled clip, in one place. `require` returns the Metro asset module
// id; it is resolved to a file uri at preload time via expo-asset.
//
// Names mirror the filenames in scripts/render-breathing-audio.mjs — that
// script is the source of the text, this map is the source of the bytes. Add to
// both or the clip silently never plays.
const CLIPS = {
  // ── Breathing cues (the original deterministic program) ──
  ready: require("../../../assets/audio/breathing-ready.wav"),
  inhale: require("../../../assets/audio/breathing-inhale.wav"),
  hold: require("../../../assets/audio/breathing-hold.wav"),
  exhale: require("../../../assets/audio/breathing-exhale.wav"),
  end: require("../../../assets/audio/breathing-end.wav"),
  affirm1: require("../../../assets/audio/breathing-affirm-1.wav"),
  affirm2: require("../../../assets/audio/breathing-affirm-2.wav"),
  affirm3: require("../../../assets/audio/breathing-affirm-3.wav"),
  affirm4: require("../../../assets/audio/breathing-affirm-4.wav"),
  affirm5: require("../../../assets/audio/breathing-affirm-5.wav"),
  affirm6: require("../../../assets/audio/breathing-affirm-6.wav"),

  // ── Phase 3, body relaxation (see promptTest.md "Phase 3 — BODY") ──
  relaxShoulders: require("../../../assets/audio/relax-shoulders.wav"),
  relaxEyebrows: require("../../../assets/audio/relax-eyebrows.wav"),
  relaxJaw: require("../../../assets/audio/relax-jaw.wav"),
  relaxFingers: require("../../../assets/audio/relax-fingers.wav"),
  relaxClose: require("../../../assets/audio/relax-close.wav"),

  // ── Phase 4, the verbatim reframe opener ──
  reframeOpener: require("../../../assets/audio/reframe-opener.wav"),

  // ── Phase 1, the greeting (split at the user's name) ──
  greetHey: require("../../../assets/audio/greet-hey.wav"),
  greetBody: require("../../../assets/audio/greet-body.wav"),
} as const;

export type ClipName = keyof typeof CLIPS;

/** All breathing-program clips — the set breathingController preloads. */
export const BREATHING_CLIPS: readonly ClipName[] = [
  "ready",
  "inhale",
  "hold",
  "exhale",
  "end",
  "affirm1",
  "affirm2",
  "affirm3",
  "affirm4",
  "affirm5",
  "affirm6",
];

/**
 * Every clip Phase 3 speaks, in the order the phase speaks them: the four
 * places, then the closing line that gathers them. The service preloads this
 * set during the breathing program, so by the time Phase 3 starts they are
 * parsed and the first place plays with no load delay.
 */
export const RELAXATION_CLIPS: readonly ClipName[] = [
  "relaxShoulders",
  "relaxEyebrows",
  "relaxJaw",
  "relaxFingers",
  "relaxClose",
];

/**
 * Phase 4's verbatim opener. Warmed alongside the relaxation clips — it plays
 * seconds after the relaxation's closing line, so there is no quiet window of
 * its own in which to load it.
 */
export const REFRAME_CLIPS: readonly ClipName[] = ["reframeOpener"];

/**
 * Phase 1's greeting clips. The greeting is constant apart from the user's first
 * name, so it is split at the name:
 *
 *   named:   live "Hey... {name}..."  +  greetBody
 *   unnamed: greetHey                 +  greetBody   (nothing asked of the model)
 *
 * Preloaded at connect, since the greeting is the first thing that happens.
 */
export const GREETING_CLIPS: readonly ClipName[] = ["greetHey", "greetBody"];

// Each clip plays under its OWN ExpoPlayAudioStream turnId, derived from this
// prefix plus a monotonic counter.
//
// A turnId is a ONE-SHOT stream: once its audio has played (and especially once
// it has been cleared), re-enqueueing to that SAME id fails with
// "Failed to enqueue audio chunk ... SoundPlayerError error 1". Sharing one
// fixed id across all phases therefore played the "ready" cue and then silently
// muted every cue after it — the orb kept perfect time to no voice at all.
// The live AI hits the same constraint and handles it the same way: a fresh
// turnId per response (see samsaraRealtimeService's currentResponseId).
const CLIP_TURN_PREFIX = "samsara-clip";

// A single playSound enqueue has a payload ceiling. The ~0.28 MB "ready" clip
// went through, while the ~1 MB cue clips (inhale/hold/exhale) were rejected
// outright with "Failed to enqueue audio chunk ... SoundPlayerError error 1" —
// so the orb kept perfect time to total silence. ExpoPlayAudioStream is a
// STREAMING player: the live AI feeds it dozens of small deltas per response
// under one turnId and it queues them seamlessly. So feed the pre-rendered
// clips the same way rather than as one big blob.
//
// 48000 PCM bytes = 0.5s at 48kHz mono 16-bit. It is divisible by 6, which makes
// the matching base64 slice length (64000 chars) a multiple of 8 — so every
// slice is BOTH sample-aligned and independently valid base64, and can be sliced
// straight out of the stored string with no re-encoding.
const PCM_CHUNK_BYTES = 48000;
const BASE64_CHUNK_CHARS = (PCM_CHUNK_BYTES / 3) * 4;

interface ClipData {
  /**
   * PLAYBACK-READY base64 PCM16 for this platform: the raw 24kHz PCM on Android
   * (AudioTrack takes 24kHz natively), upsampled to 48kHz on iOS (the library
   * doesn't support 24kHz there). Computed ONCE at preload — never inside a
   * phase tick, because upsampling a ~10s clip means ~1M string concatenations
   * and would block the JS thread mid-phase, lagging the cue audio behind the
   * orb and pushing the next step's timer late.
   */
  payloadBase64: string;
  /** Measured clip duration in ms, parsed from the WAV header. */
  durationMs: number;
}

// ── Shared engine config memo ────────────────────────────────────────────────
// `setSoundConfig` is global, so the clip config and the live-AI config fight
// over one engine. Memoising both against the SAME key here means a switch
// between them always re-applies, and a re-apply of the same config is still a
// no-op. Previously each side memoised separately and the breathing hand-off
// had to manually forget the live key (see samsaraRealtimeService) to avoid the
// live config being assumed current when breathing had replaced it.
let appliedConfigKey: string | null = null;

/**
 * Apply a global ExpoPlayAudioStream sound config, memoised on `key`. Returns
 * without touching the engine if that exact key is already applied.
 * Best-effort: on failure the key is forgotten so the next call retries rather
 * than trusting a config that never landed.
 */
export async function applyEngineConfig(
  key: string,
  config: { sampleRate: number; playbackMode: "regular" | "voiceProcessing" },
): Promise<void> {
  if (appliedConfigKey === key) return;
  // Optimistic, so a concurrent caller doesn't reconfigure in parallel.
  appliedConfigKey = key;
  try {
    await ExpoPlayAudioStream.setSoundConfig({
      sampleRate: config.sampleRate as unknown as 48000,
      playbackMode: config.playbackMode,
    });
  } catch {
    appliedConfigKey = null;
  }
}

/** Forget the memo so the next applyEngineConfig genuinely re-applies. */
export function invalidateEngineConfig(): void {
  appliedConfigKey = null;
}

class ClipPlayer {
  private clips: Partial<Record<ClipName, ClipData>> = {};
  // Bumped by invalidate() so an in-flight preload can detect its clips became
  // stale (a stop ran mid-load) and drop them instead of leaking, and so a
  // play that is mid-enqueue stops feeding a dead turn.
  private generation = 0;
  // In-flight preload promise PER CLIP, so concurrent preload() calls for
  // overlapping sets (the warm preload on "Are you ready?" vs start()'s
  // preload) never read or parse the same WAV twice.
  private inFlight = new Map<ClipName, Promise<void>>();
  // Monotonic counter giving every clip play a fresh turnId, and the id of the
  // clip currently playing (so stop/finish can clear exactly that stream).
  private turnSeq = 0;
  private currentTurnId: string | null = null;

  /** True once every named clip is parsed and ready to play instantly. */
  areLoaded(names: readonly ClipName[]): boolean {
    return names.every((n) => this.clips[n]);
  }

  /** Measured duration of a loaded clip, or undefined if it never loaded. */
  durationMs(name: ClipName): number | undefined {
    return this.clips[name]?.durationMs;
  }

  /**
   * Preload (or ensure loaded) the named clips: resolve each bundled WAV asset
   * to a file uri, read it as base64, and parse the WAV header for the raw PCM +
   * exact duration. Idempotent — already-loaded clips are skipped, and a clip
   * already being read is awaited rather than read again.
   *
   * Callers WARM their clips ahead of time (breathing does it the moment
   * Samsara asks "Are you ready?", well before the user says yes) so the
   * scripted block begins with zero load delay. Safe to call anytime; does not
   * start playback.
   *
   * Uses expo-file-system (a plain file read), NOT expo-av — so unlike
   * `Audio.Sound.createAsync` it does NOT touch the audio session and cannot
   * deadlock against the live AI's active AVAudioEngine.
   *
   * SEQUENTIAL, deliberately. The iOS upsample is ~1M synchronous string
   * concatenations per clip; issuing every read at once would land the whole
   * burst of that CPU work on the JS thread back-to-back with nothing yielding
   * between clips. One at a time keeps each conversion an isolated blip.
   */
  async preload(names: readonly ClipName[]): Promise<void> {
    for (const name of names) await this.preloadOne(name);
  }

  private preloadOne(name: ClipName): Promise<void> {
    if (this.clips[name]) return Promise.resolve();
    const existing = this.inFlight.get(name);
    if (existing) return existing;
    const gen = this.generation;
    const load = (async () => {
      try {
        const asset = Asset.fromModule(CLIPS[name]);
        await asset.downloadAsync();
        const uri = asset.localUri ?? asset.uri;
        if (!uri) throw new Error(`no localUri for clip "${name}"`);
        const base64 = await FileSystem.readAsStringAsync(uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        if (gen !== this.generation) return; // a stop ran mid-load — abort
        const parsed = parseWavBase64(base64);
        if (!parsed) return;
        // Do the platform conversion HERE (once, off the clock) so play() is
        // just a native call. See ClipData.payloadBase64.
        this.clips[name] = {
          payloadBase64:
            Platform.OS === "android"
              ? parsed.pcmBase64
              : // A whole clip is one stream, converted in one call, so the
                // state is fresh and never carries between clips.
                upsample24kTo48k(parsed.pcmBase64, createPcm16StreamState()),
          durationMs: parsed.durationMs,
        };
      } catch (e) {
        if (__DEV__) console.warn(`[ClipPlayer] clip "${name}" failed to load`, e);
      }
    })().finally(() => {
      this.inFlight.delete(name);
    });
    this.inFlight.set(name, load);
    return load;
  }

  /**
   * Configure ExpoPlayAudioStream for clip playback. Mirrors the live AI's
   * streaming config (iOS 48kHz + JS upsample, Android 24kHz native) so clips
   * play through the SAME engine at the SAME sample rate the live model uses —
   * i.e. they sound "like the model". iOS uses "regular" rather than
   * voiceProcessing because voiceProcessing's AGC ducks pre-rendered clips.
   * Best-effort; never throws.
   */
  async ensureSoundConfig(): Promise<void> {
    const sampleRate = Platform.OS === "android" ? 24000 : 48000;
    const playbackMode = Platform.OS === "android" ? "voiceProcessing" : "regular";
    await applyEngineConfig(`clips:${sampleRate}:${playbackMode}`, {
      sampleRate,
      playbackMode,
    });
  }

  /**
   * Play a clip from its start. Best-effort; never throws. Routes to the
   * loudspeaker via the live AI's AVAudioEngine (`.videoChat` session).
   *
   * Resolves once every chunk is ENQUEUED, which is not when the audio has
   * finished playing — use `durationMs(name)` to schedule what follows. The
   * breathing program does exactly this (it arms the next step's timer before
   * kicking off playback), and phase hand-offs must too.
   *
   * `cutPrevious` waits for the previous stream's teardown to land before
   * starting, so the clip begins in real silence. Every other call retires the
   * previous stream WITHOUT waiting: the clear is turn-scoped so it cannot
   * touch the clip about to be queued, and awaiting it is a native round-trip
   * on the critical path that made every cue start measurably after its phase.
   */
  async play(name: ClipName, cutPrevious = false): Promise<void> {
    const clip = this.clips[name];
    const gen = this.generation;
    // Retire the previous stream BEFORE claiming a new turnId, so the teardown
    // can never null out the stream we are about to start.
    const previousTurnId = this.currentTurnId;
    this.currentTurnId = null;
    if (previousTurnId) {
      const cleared = ExpoPlayAudioStream.clearSoundQueueByTurnId(
        previousTurnId,
      ).catch(() => {});
      if (cutPrevious) await cleared;
    }
    if (!clip) return;
    // A stop ran (or the program moved on) while the teardown was in flight.
    if (gen !== this.generation) return;
    // One turnId per clip — each line is its own utterance, and the chunks
    // below queue under it in order (see CLIP_TURN_PREFIX).
    const turnId = `${CLIP_TURN_PREFIX}-${name}-${++this.turnSeq}`;
    this.currentTurnId = turnId;
    try {
      // Already platform-converted at preload (see ClipData.payloadBase64), so
      // there is no CPU work on the clock here — just the native calls.
      const payload = clip.payloadBase64;
      for (let i = 0; i < payload.length; i += BASE64_CHUNK_CHARS) {
        // Bail if a stop ran, or something else already started its own clip,
        // while we were mid-enqueue — otherwise we'd keep feeding a dead turn.
        if (gen !== this.generation || this.currentTurnId !== turnId) return;
        await ExpoPlayAudioStream.playSound(
          payload.slice(i, i + BASE64_CHUNK_CHARS),
          turnId,
          "pcm_s16le", // 16-bit signed little-endian PCM
        );
      }
    } catch (e) {
      if (__DEV__) console.warn(`[ClipPlayer] clip "${name}" failed to play`, e);
    }
  }

  /**
   * TEARDOWN only: retire the in-flight clip's stream and stop the engine.
   * Best-effort — never throws.
   *
   * Deliberately NOT used between clips in a sequence. `stopSound()` is global
   * and tears the engine down, so the next `playSound` has to bring it back up
   * — a cost paid in exactly the place it hurts most, the start of the next
   * line. Mid-sequence, the turn-scoped clear inside play() does everything we
   * need; the global stop belongs only where nothing is meant to play again.
   */
  async stopCurrent(): Promise<void> {
    if (this.currentTurnId) {
      await ExpoPlayAudioStream.clearSoundQueueByTurnId(
        this.currentTurnId,
      ).catch(() => {});
      this.currentTurnId = null;
    }
    await ExpoPlayAudioStream.stopSound().catch(() => {});
  }

  /**
   * Mark every in-flight preload and play as stale, so they abort instead of
   * writing into a torn-down program. Call before/with a teardown.
   */
  invalidate(): void {
    this.generation++;
  }

  /**
   * Drop the parsed payloads for the named clips so they are re-read fresh next
   * time. Clips are just base64 strings — no native resources to unload — so
   * this is purely about not holding several MB of PCM for a block that has
   * finished.
   *
   * Scoped to NAMES rather than clearing everything, because the player is
   * shared: the breathing program finishing must not evict the relaxation clips
   * that are about to play.
   */
  release(names: readonly ClipName[]): void {
    for (const n of names) delete this.clips[n];
  }
}

/**
 * Parse a 24kHz 16-bit mono WAV (base64) into its raw PCM (base64) + duration in
 * ms. Scans the RIFF chunks for the `fmt ` (sample rate) and `data` (PCM)
 * subchunks rather than assuming a fixed 44-byte header, so it tolerates any
 * metadata chunks the renderer might prepend. Returns null if the WAV is
 * malformed.
 */
function parseWavBase64(
  base64: string,
): { pcmBase64: string; durationMs: number } | null {
  let binary: string;
  try {
    binary = global.atob(base64);
  } catch {
    return null;
  }
  if (binary.length < 44) return null;
  if (binary.substr(0, 4) !== "RIFF" || binary.substr(8, 4) !== "WAVE") {
    return null;
  }

  // Walk the subchunks: 4-byte id + 4-byte little-endian size + payload.
  let sampleRate = 0;
  let numChannels = 1;
  let bitsPerSample = 16;
  let dataStart = -1;
  let dataSize = 0;
  let offset = 12; // past "RIFF<size>WAVE"
  while (offset + 8 <= binary.length) {
    const id = binary.substr(offset, 4);
    const size =
      binary.charCodeAt(offset + 4) |
      (binary.charCodeAt(offset + 5) << 8) |
      (binary.charCodeAt(offset + 6) << 16) |
      (binary.charCodeAt(offset + 7) << 24);
    const payloadStart = offset + 8;
    if (id === "fmt ") {
      // PCM fmt chunk: audioFormat(2), channels(2), sampleRate(4), byteRate(4),
      // blockAlign(2), bitsPerSample(2).
      numChannels =
        binary.charCodeAt(payloadStart + 2) |
        (binary.charCodeAt(payloadStart + 3) << 8);
      sampleRate =
        binary.charCodeAt(payloadStart + 4) |
        (binary.charCodeAt(payloadStart + 5) << 8) |
        (binary.charCodeAt(payloadStart + 6) << 16) |
        (binary.charCodeAt(payloadStart + 7) << 24);
      bitsPerSample =
        binary.charCodeAt(payloadStart + 14) |
        (binary.charCodeAt(payloadStart + 15) << 8);
    } else if (id === "data") {
      dataStart = payloadStart;
      dataSize = size;
      break;
    }
    // Chunks are word-aligned (padded to an even size).
    offset = payloadStart + size + (size % 2);
  }

  if (sampleRate <= 0 || dataStart < 0 || dataSize <= 0) return null;
  const bytesPerSample = (bitsPerSample / 8) | 0;
  if (bytesPerSample <= 0 || numChannels <= 0) return null;

  const totalSamples = dataSize / (bytesPerSample * numChannels);
  const durationMs = (totalSamples / sampleRate) * 1000;

  const pcmBinary = binary.substr(dataStart, dataSize);
  let pcmBase64: string;
  try {
    pcmBase64 = global.btoa(pcmBinary);
  } catch {
    return null;
  }
  return { pcmBase64, durationMs };
}

export const clipPlayer = new ClipPlayer();
export default clipPlayer;
