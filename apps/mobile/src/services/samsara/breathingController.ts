/**
 * Deterministic breathing controller.
 *
 * Once the user confirms "yes" to Samsara's "Are you ready?", the live
 * (generative) AI is muted and THIS controller becomes the single source of
 * truth for the breathing program: it runs a fixed client-side state machine
 * (ready → N × {inhale, hold, exhale} → end), drives the orb's phase + exact
 * tween duration, and plays pre-rendered scripted audio clips at the start of
 * each phase. No transcript parsing, no voice detection, no improvisation —
 * the timing is exact and identical every run.
 *
 * The audio clips are rendered once by scripts/render-breathing-audio.mjs
 * (OpenAI Realtime API, marin — the SAME engine the live chat uses) and bundled
 * as 24kHz 16-bit mono WAV assets.
 *
 * Playback path = `ExpoPlayAudioStream` (the live AI's exact speaker-routed
 * AVAudioEngine), NOT expo-av. This is deliberate: the clips must sound
 * identical to the live model ("like the model"), the live AI already proves
 * this engine routes to the loudspeaker via the `.videoChat` session, and
 * expo-av's `Audio.Sound.createAsync` DEADLOCKS when the live AI's AVAudioEngine
 * is actively streaming (it hangs → clips never load → no voice). Loading the
 * WAV bytes via `expo-file-system` instead touches no audio session, so it
 * can't hang, and the clip's exact duration is parsed from the WAV header
 * (no `getStatusAsync` round-trip).
 *
 * See samsaraRealtimeService.handleReadyConfirmation for the handoff from
 * conversation mode into this controller.
 */
import { Platform } from "react-native";
import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system/legacy";
import { ExpoPlayAudioStream } from "@mykin-ai/expo-audio-stream";
import type { BreathingPhase } from "./types";
import { createPcm16StreamState, upsample24kTo48k } from "./pcmAudio";

// Bundled, pre-rendered cue clips (24kHz 16-bit mono WAVs rendered by
// scripts/render-breathing-audio.mjs). `require` returns the Metro asset module
// id; we resolve it to a file uri at preload time via expo-asset.
const CLIPS = {
  ready: require("../../../assets/audio/breathing-ready.wav"),
  inhale: require("../../../assets/audio/breathing-inhale.wav"),
  hold: require("../../../assets/audio/breathing-hold.wav"),
  exhale: require("../../../assets/audio/breathing-exhale.wav"),
  end: require("../../../assets/audio/breathing-end.wav"),
  // Affirmations, one per cycle — see AFFIRMATION_CLIPS.
  affirm1: require("../../../assets/audio/breathing-affirm-1.wav"),
  affirm2: require("../../../assets/audio/breathing-affirm-2.wav"),
  affirm3: require("../../../assets/audio/breathing-affirm-3.wav"),
} as const;

type ClipName = keyof typeof CLIPS;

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
const BREATHING_TURN_PREFIX = "breathing-deterministic";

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

/**
 * Fixed 4-7-8 plan. Each phase clip carries the cue + all its counts, spoken
 * by marin at its natural cadence (no forced 2s — that steering sounded
 * robotic). At runtime `start()` MEASURES each rendered clip's actual duration
 * (parsed from the WAV header) and uses THAT as the step's phase duration, so
 * the orb expands/holds/contracts in lockstep with however marin paced the
 * counts. The ms values below are ONLY a fallback if a clip fails to load —
 * sized at 4/7/8 counts × ~2s as a rough placeholder. `cycles` (3) is the
 * only value that truly governs runtime behavior.
 */
export interface BreathingPlan {
  preRollMs: number;
  readyMs: number;
  cycles: number;
  inhaleMs: number;
  holdMs: number;
  exhaleMs: number;
  endMs: number;
}

export const DEFAULT_478_PLAN: BreathingPlan = {
  // A silent beat between the user tapping "Let's regulate together" and
  // Samsara's first word. The orb is already in its ready hold (emitted
  // synchronously on the tap), so the screen responds instantly — this pause is
  // for the USER: a moment to settle and put the phone down before anyone asks
  // them to breathe. Starting the instant they tap felt like being rushed.
  preRollMs: 2000,
  // The "Let's breathe together" ready clip is ~2.15s; size the ready step to
  // fit it so the last word isn't cut when the inhale clip fires.
  readyMs: 2500,
  cycles: 3,
  inhaleMs: 8000, // fallback only — measured at runtime
  holdMs: 14000, // fallback only — measured at runtime
  exhaleMs: 16000, // fallback only — measured at runtime
  endMs: 2500,
};

// The exhale phase is stretched BEYOND marin's spoken count so the orb contracts
// MUCH slower — it keeps shrinking gently after marin says "eight", with the
// exhale ambient bed (myson-dr-55.m4a) filling the tail. Applied to the measured
// clip duration AND the fallback, so the orb's exhale is always the slow phase.
// Dial up/down here to make the shrink slower/faster.
const EXHALE_STRETCH = 1.6;

// The clips are assembled on a strict PULSE: every spoken event — each phase's
// cue word and every count — lands on a multiple of this interval, and each clip
// ends exactly one pulse after its last count so the NEXT clip's cue lands on the
// beat too (see scripts/repace-breathing-audio.mjs). That is what makes
// inhale -> hold -> exhale read as one unbroken breath instead of three clips.
//
// EXHALE_STRETCH would break the pulse at the one remaining boundary
// (exhale -> next inhale), since 13.5s x 1.6 = 21.6s is not a whole number of
// pulses. So the stretched exhale is SNAPPED UP to the next whole pulse, keeping
// the entire cycle on one grid. Snapping up (never down) also guarantees the
// stretch is never shortened below its configured value.
const PULSE_MS = 1500;

// EXHALE_STRETCH leaves the orb contracting in SILENCE after marin's last count
// (~8s at the current pacing). Rather than leave the user breathing into dead
// air, an affirmation is spoken in that tail — one per cycle, in order. This is
// what the live AI used to say between cycles before it was muted for this flow
// (prompt.md's "Good. Feel your body softening. Let's do another." etc).
// Indexed by cycle, wrapping if the plan ever runs more cycles than there are
// clips.
const AFFIRMATION_CLIPS: ClipName[] = ["affirm1", "affirm2", "affirm3"];

// Quiet beat between marin's last exhale count and the affirmation, so it lands
// as a separate, gentle thought rather than running on from "...eight".
const AFFIRMATION_GAP_MS = 800;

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

interface Step {
  /** Phase emitted to the orb. null = deactivate (return to ambient). */
  phase: BreathingPhase | null;
  /** Clip played at the start of the step (null = silence). */
  clip: ClipName | null;
  ms: number;
  /**
   * Optional SECOND clip played partway through the step, at `tailAtMs`. Used to
   * speak an affirmation inside the exhale's stretched silent tail without
   * touching the orb: the phase and its duration are unchanged, so the orb keeps
   * contracting smoothly through it (emitting a second phase would restart the
   * tween and visibly jump).
   */
  tailClip?: ClipName | null;
  /** Offset into the step at which `tailClip` starts. Set at measure time. */
  tailAtMs?: number;
}

export interface BreathingControllerCallbacks {
  /** Emitted at the start of each phase, with that phase's exact duration. */
  onPhase: (phase: BreathingPhase | null, durationMs: number) => void;
  /** Emitted once the whole program (including the end clip) has finished. */
  onComplete: () => void;
}

class BreathingController {
  private clips: Partial<Record<ClipName, ClipData>> = {};
  private timer: ReturnType<typeof setTimeout> | null = null;
  // Separate timer for a step's mid-step affirmation clip (Step.tailClip).
  // Cancelled on every teardown path so a stopped program can't speak.
  private tailTimer: ReturnType<typeof setTimeout> | null = null;
  private steps: Step[] = [];
  private stepIndex = 0;
  private running = false;
  private callbacks: BreathingControllerCallbacks | null = null;
  // Bumped by hard stop / finish so an in-flight preloadClips() can detect its
  // clips became stale (a stop ran mid-load) and drop them instead of leaking.
  // NOT bumped by softStop (start path) — clips survive a restart.
  private generation = 0;
  // In-flight preload promise, used to dedupe concurrent preloadClips() calls
  // (the warm "Are you ready?" preload vs start()'s preload) so they don't
  // read/parse the same WAVs twice.
  private preloadPromise: Promise<void> | null = null;
  // Monotonic counter giving every clip play a fresh turnId, and the id of the
  // clip currently playing (so stop/finish can clear exactly that stream).
  private turnSeq = 0;
  private currentTurnId: string | null = null;

  /**
   * Build the flat step list for a plan:
   * pre-roll → ready → cycles × (inhale/hold/exhale) → end.
   */
  private buildSteps(plan: BreathingPlan): Step[] {
    const steps: Step[] = [];
    // Silent settling beat — same "ready" phase as the next step, so the orb
    // simply holds small and still; no clip, nothing said. See preRollMs.
    if (plan.preRollMs > 0) {
      steps.push({ phase: "ready", clip: null, ms: plan.preRollMs });
    }
    steps.push({ phase: "ready", clip: "ready", ms: plan.readyMs });
    for (let i = 0; i < plan.cycles; i++) {
      steps.push({ phase: "inhale", clip: "inhale", ms: plan.inhaleMs });
      steps.push({ phase: "hold", clip: "hold", ms: plan.holdMs });
      steps.push({
        phase: "exhale",
        clip: "exhale",
        ms: plan.exhaleMs,
        // Affirmation spoken in this exhale's silent tail (tailAtMs is filled in
        // by applyMeasuredDurations, which knows the real clip length).
        tailClip: AFFIRMATION_CLIPS[i % AFFIRMATION_CLIPS.length],
      });
    }
    // End: emit null (orb → ambient) while the "let's ground you now" clip
    // plays, then onComplete hands control back to the live AI.
    steps.push({ phase: null, clip: "end", ms: plan.endMs });
    return steps;
  }

  /** True once every cue clip is parsed and ready to play instantly. */
  private allClipsLoaded(): boolean {
    return (Object.keys(CLIPS) as ClipName[]).every((n) => this.clips[n]);
  }

  /**
   * Preload (or ensure loaded) all cue clips: resolve each bundled WAV asset to a
   * file uri, read it as base64, and parse the WAV header for the raw PCM +
   * exact duration. Idempotent — no-op if every clip is already loaded. PUBLIC
   * so the service can WARM the clips the moment Samsara asks "Are you ready?"
   * (well before the user says yes), so the deterministic flow begins with zero
   * load delay. Safe to call anytime; does not start playback or set `running`.
   * Uses expo-file-system (a file read), NOT expo-av — so unlike
   * `Audio.Sound.createAsync` it does NOT touch the audio session and cannot
   * deadlock against the live AI's active AVAudioEngine.
   */
  async preloadClips(): Promise<void> {
    if (this.allClipsLoaded()) return;
    // DEDUPE: if a load is already in flight (e.g. the warm preload kicked off
    // on "Are you ready?" is still mid-read when start() calls this), return the
    // SAME promise instead of spawning a second loop reading the same files.
    if (this.preloadPromise) return this.preloadPromise;
    this.preloadPromise = (async () => {
      const gen = this.generation;
      const entries = Object.entries(CLIPS) as [ClipName, number][];
      for (const [name, mod] of entries) {
        if (this.clips[name]) continue; // already loaded
        try {
          const asset = Asset.fromModule(mod);
          await asset.downloadAsync();
          const uri = asset.localUri ?? asset.uri;
          if (!uri) throw new Error("no localUri for breathing clip");
          const base64 = await FileSystem.readAsStringAsync(uri, {
            encoding: FileSystem.EncodingType.Base64,
          });
          if (gen !== this.generation) return; // a stop ran mid-load — abort
          const parsed = parseWavBase64(base64);
          if (parsed) {
            // Do the platform conversion HERE (once, off the clock) so playClip
            // is just a native call. See ClipData.payloadBase64.
            this.clips[name] = {
              payloadBase64:
                Platform.OS === "android"
                  ? parsed.pcmBase64
                  : // A whole clip is one stream, converted in one call, so the
                    // state is fresh and never carries between clips.
                    upsample24kTo48k(
                      parsed.pcmBase64,
                      createPcm16StreamState(),
                    ),
              durationMs: parsed.durationMs,
            };
          }
        } catch (e) {
          if (__DEV__)
            console.warn(`[Breathing] clip "${name}" failed to load`, e);
        }
      }
    })().finally(() => {
      this.preloadPromise = null;
    });
    return this.preloadPromise;
  }

  /**
   * Configure ExpoPlayAudioStream for the breathing clips. Mirrors the live AI's
   * streaming config exactly (iOS 48kHz + JS upsample, Android 24kHz native) so
   * the clips play through the SAME engine at the SAME sample rate the live
   * model uses — i.e. they sound "like the model". Best-effort; never throws.
   */
  private async ensureSoundConfig(): Promise<void> {
    try {
      await ExpoPlayAudioStream.setSoundConfig({
        sampleRate: (Platform.OS === "android" ? 24000 : 48000) as unknown as 48000,
        playbackMode: Platform.OS === "android" ? "voiceProcessing" : "regular",
      });
    } catch {
      // Ignore - will use whatever config is already set (the live AI's).
    }
  }

  /** Play a clip from its start. Best-effort; never throws. Routes to the
   *  loudspeaker via the live AI's AVAudioEngine (`.videoChat` session). */
  private async playClip(name: ClipName): Promise<void> {
    const clip = this.clips[name];
    if (!clip) return;
    // One turnId per clip — each cue is its own utterance, and the chunks below
    // queue under it in order (see BREATHING_TURN_PREFIX).
    const turnId = `${BREATHING_TURN_PREFIX}-${name}-${++this.turnSeq}`;
    const previousTurnId = this.currentTurnId;
    this.currentTurnId = turnId;
    const gen = this.generation;
    try {
      // Retire the previous phase's stream. Clips are scheduled never to
      // overlap, so this is just belt-and-braces against a long clip running
      // past its measured duration.
      if (previousTurnId) {
        await ExpoPlayAudioStream.clearSoundQueueByTurnId(previousTurnId).catch(
          () => {},
        );
      }
      // Already platform-converted at preload (see ClipData.payloadBase64), so
      // there is no CPU work on the clock here — just the native calls.
      // Enqueue in stream-sized chunks (see PCM_CHUNK_BYTES).
      const payload = clip.payloadBase64;
      for (let i = 0; i < payload.length; i += BASE64_CHUNK_CHARS) {
        // Bail if a stop ran, or the next phase already started its own clip,
        // while we were mid-enqueue — otherwise we'd keep feeding a dead turn.
        if (gen !== this.generation || this.currentTurnId !== turnId) return;
        await ExpoPlayAudioStream.playSound(
          payload.slice(i, i + BASE64_CHUNK_CHARS),
          turnId,
          "pcm_s16le", // 16-bit signed little-endian PCM
        );
      }
    } catch (e) {
      if (__DEV__) console.warn(`[Breathing] clip "${name}" failed to play`, e);
    }
  }

  /** Advance to the next step: emit phase, play clip, schedule the following step. */
  private tick = () => {
    if (!this.running) return;
    if (this.stepIndex >= this.steps.length) {
      this.finish();
      return;
    }
    const step = this.steps[this.stepIndex];
    this.stepIndex++;
    if (__DEV__)
      console.log(
        `[Breathing] tick phase=${step.phase ?? "ambient"} ms=${step.ms} clip=${step.clip ?? "—"}`,
      );
    this.callbacks?.onPhase(step.phase, step.ms);
    // Arm the next step's timer BEFORE kicking off playback, so nothing done on
    // the way to the speaker can push the clock late.
    this.timer = setTimeout(this.tick, step.ms);
    if (step.clip) this.playClip(step.clip);
    // Affirmation partway through the step (the exhale's silent tail).
    if (step.tailClip && step.tailAtMs != null) {
      const tailClip = step.tailClip;
      this.tailTimer = setTimeout(() => {
        this.tailTimer = null;
        if (!this.running) return;
        if (__DEV__) console.log(`[Breathing] affirmation ${tailClip}`);
        this.playClip(tailClip);
      }, step.tailAtMs);
    }
  };

  private finish() {
    this.running = false;
    this.timer = null;
    if (this.tailTimer) {
      clearTimeout(this.tailTimer);
      this.tailTimer = null;
    }
    this.steps = [];
    this.stepIndex = 0;
    const cb = this.callbacks;
    this.callbacks = null;
    // Stop any in-flight clip (the "end" cue may still be playing) and drop the
    // clips so the next start re-reads fresh. Clips are just base64 strings —
    // no native resources to unload, but stop the engine's playback.
    this.generation++;
    if (this.currentTurnId) {
      ExpoPlayAudioStream.clearSoundQueueByTurnId(this.currentTurnId).catch(
        () => {},
      );
      this.currentTurnId = null;
    }
    ExpoPlayAudioStream.stopSound().catch(() => {});
    this.clips = {};
    cb?.onComplete();
  }

  /**
   * Cancel the clock + step state WITHOUT dropping clips. Used by start() so
   * a restart reuses already-warmed clips (preloaded when "Are you ready?" was
   * asked) instead of re-reading. For a real teardown (session end) use stop().
   */
  private softStop() {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.tailTimer) {
      clearTimeout(this.tailTimer);
      this.tailTimer = null;
    }
    this.steps = [];
    this.stepIndex = 0;
  }

  /**
   * Start the deterministic program. Reuses already-loaded clips if they were
   * preloaded (warm path: the service calls preloadClips() on "Are you ready?",
   * so by the time the user says yes the clips are parsed and the first cue
   * plays with zero load delay), otherwise loads them now. `onPhase` fires at
   * the start of each phase; `onComplete` fires once the end clip has finished.
   * Idempotent: calling start while running first soft-stops the previous
   * program (clips survive).
   *
   * `start()` awaits preload + measurement BEFORE the first tick. This is safe
   * (and gives every step — including "ready" — its measured duration) because
   * preload is a plain file read that cannot hang against the audio session;
   * the warm preload usually already completed, so the await is near-instant.
   */
  async start(
    plan: BreathingPlan,
    callbacks: BreathingControllerCallbacks,
  ): Promise<void> {
    this.softStop();
    this.callbacks = callbacks;
    this.running = true;
    this.steps = this.buildSteps(plan);
    this.stepIndex = 0;
    try {
      await this.preloadClips();
      this.applyMeasuredDurations();
      await this.ensureSoundConfig();
    } catch {
      // best-effort — tick on fallback timing; playClip is a silent no-op.
    }
    this.tick();
  }

  /**
   * Write each loaded clip's parsed `durationMs` onto the matching step's `ms`,
   * so the orb expands/holds/contracts in lockstep with marin's actual pacing.
   * Best-effort: clips that failed to load keep their plan-derived fallback `ms`.
   * Then stretch the exhale phase so the orb contracts much slower (keeps
   * shrinking past marin's last count; the exhale ambient bed fills the tail).
   */
  private applyMeasuredDurations(): void {
    for (const step of this.steps) {
      if (!step.clip) continue;
      const clip = this.clips[step.clip];
      if (clip && Number.isFinite(clip.durationMs) && clip.durationMs > 0) {
        step.ms = Math.round(clip.durationMs);
      }
    }
    for (const step of this.steps) {
      if (step.phase !== "exhale") continue;
      // step.ms is still the MEASURED voice length here — that's the offset the
      // affirmation needs, so capture it before stretching.
      const voiceMs = step.ms;
      const stretched = voiceMs * EXHALE_STRETCH;
      // Snap up to a whole pulse so the next inhale's cue lands on the beat.
      step.ms = Math.ceil(stretched / PULSE_MS) * PULSE_MS;
      if (!step.tailClip) continue;
      step.tailAtMs = voiceMs + AFFIRMATION_GAP_MS;
      // The next phase's clip clears this one's stream, so an affirmation that
      // overran the step would be cut off mid-word. Warn loudly rather than
      // silently truncate — the fix is a shorter clip or a larger stretch.
      const affirm = this.clips[step.tailClip];
      if (__DEV__ && affirm && step.tailAtMs + affirm.durationMs > step.ms) {
        console.warn(
          `[Breathing] affirmation "${step.tailClip}" (${Math.round(
            affirm.durationMs,
          )}ms at +${step.tailAtMs}ms) overruns the ${step.ms}ms exhale step - it will be cut off`,
        );
      }
    }
  }

  /** Hard stop: cancel the clock, stop any clip, drop clips. Safe anytime. */
  stop() {
    this.running = false;
    this.generation++;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.tailTimer) {
      clearTimeout(this.tailTimer);
      this.tailTimer = null;
    }
    this.steps = [];
    this.stepIndex = 0;
    this.callbacks = null;
    if (this.currentTurnId) {
      ExpoPlayAudioStream.clearSoundQueueByTurnId(this.currentTurnId).catch(
        () => {},
      );
      this.currentTurnId = null;
    }
    ExpoPlayAudioStream.stopSound().catch(() => {});
    this.clips = {};
  }

  isRunning(): boolean {
    return this.running;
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

export const breathingController = new BreathingController();
export default breathingController;