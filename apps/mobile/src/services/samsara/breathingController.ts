/**
 * Deterministic breathing controller.
 *
 * Once the user confirms "yes" to Samsara's "Are you ready?", the live
 * (generative) AI is muted and THIS controller becomes the single source of
 * truth for the breathing program: it runs a fixed client-side state machine
 * (ready → N × {inhale, hold, exhale, gap} → end), drives the orb's phase +
 * exact tween duration, and plays pre-rendered scripted audio clips at the
 * start of each phase. No transcript parsing, no voice detection, no
 * improvisation — the timing is exact and identical every run.
 *
 * This file owns the SCHEDULE only. Loading, platform conversion, playback,
 * turn-scoped cancellation and WAV duration measurement all live in
 * `clipPlayer`, which is shared with every other scripted block in the session
 * (the body relaxation, the greeting, the grounding questions, the reframe
 * opener). See clipPlayer.ts for why playback goes through
 * ExpoPlayAudioStream rather than expo-av — it is load-bearing, not a
 * preference.
 *
 * See samsaraRealtimeService.handleReadyConfirmation for the handoff from
 * conversation mode into this controller.
 */
import type { BreathingPhase } from "./types";
import clipPlayer, { BREATHING_CLIPS, type ClipName } from "./clipPlayer";

/**
 * Fixed breathing plan (5 in / 5 hold / 8 out, four times). Each phase clip
 * carries the cue spoken by marin at its natural cadence (no forced 2s — that
 * steering sounded robotic). At runtime `start()` MEASURES each rendered clip's
 * actual duration (parsed from the WAV header) and uses THAT as the step's
 * phase duration for the pure-speech steps, so they last exactly as long as the
 * line takes. `cycles` and the three breath lengths govern runtime behavior.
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

export const DEFAULT_BREATHING_PLAN: BreathingPlan = {
  // A silent beat between the user tapping "Let's regulate together" and
  // Samsara's first word. The orb is already in its ready hold (emitted
  // synchronously on the tap), so the screen responds instantly — this pause is
  // for the USER: a moment to settle and put the phone down before anyone asks
  // them to breathe. Starting the instant they tap felt like being rushed.
  preRollMs: 2000,
  // The "Let's breathe together" ready clip is ~2.15s; size the ready step to
  // fit it so the last word isn't cut when the inhale clip fires.
  readyMs: 2500,
  cycles: 4,
  // PRESCRIBED breath lengths — a true, real-time 5-5-8. These are the timing,
  // not a fallback: the cue clips ("Breathe in") are ~1s of speech and say
  // nothing about how long to breathe, so the orb and these constants are the
  // pacer. See BREATH_PHASES in applyMeasuredDurations.
  // 5s in, 5s held, 8s out. Not a textbook 4-7-8: a 4s inhale arrived before
  // the lungs were really full, and a 6-7s hold on top of it tipped from
  // settling into strain. The long exhale is the part that does the calming, so
  // it keeps the whole 8s.
  inhaleMs: 5000,
  holdMs: 5000,
  exhaleMs: 8000,
  endMs: 2500,
};

// The three phases whose length is PRESCRIBED by the plan rather than measured
// from audio. Their clips are only cues ("Breathe in") — roughly a second of
// speech against a 4-8s breath — so sizing a phase from its clip would collapse
// it. Every other clip (ready, end, affirmations) is pure speech and IS sized
// from its own audio.
const BREATH_PHASES: ReadonlySet<BreathingPhase> = new Set<BreathingPhase>([
  "inhale",
  "hold",
  "exhale",
]);

// A tiny line of encouragement in the still gap after each cycle's exhale. The
// gap is its OWN step on `holdEmpty` (orb pinned small, lungs empty) so nothing
// is counted while it speaks — the breath genuinely pauses rather than the
// affirmation talking over a phase.
//
// Drawn at RANDOM per gap, without repeating inside one session, so consecutive
// sessions rarely sound alike. Wording is position-independent (see
// scripts/render-breathing-audio.mjs), which is what makes shuffling safe.
const AFFIRMATION_POOL: ClipName[] = [
  "affirm1",
  "affirm2",
  "affirm3",
  "affirm4",
  "affirm5",
  "affirm6",
];

// Quiet beat after the affirmation before the next inhale's cue, so the line
// lands as its own thought instead of running straight into "Breathe in". The
// gap step is then snapped UP to a whole pulse, keeping every later cue on the
// same grid the clips were assembled on.
const AFFIRMATION_PAD_MS = 600;

/** Fisher-Yates copy — never mutates the caller's array (AFFIRMATION_POOL). */
function shuffle<T>(items: readonly T[]): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

interface Step {
  /** Phase emitted to the orb. null = deactivate (return to ambient). */
  phase: BreathingPhase | null;
  /** Clip played at the start of the step (null = silence). */
  clip: ClipName | null;
  /**
   * Cut the previous phase's audio BEFORE this step's `clip` is played, and
   * WAIT for the cut to land, so the cue starts in real silence. Used by the
   * hold, which must be quiet apart from its own one-word cue. Every other
   * step retires the previous stream without waiting (see clipPlayer.play) —
   * the wait is a native round-trip, and on the critical path it delays the cue.
   */
  cutPreviousAudio?: boolean;
  ms: number;
}

export interface BreathingControllerCallbacks {
  /** Emitted at the start of each phase, with that phase's exact duration. */
  onPhase: (phase: BreathingPhase | null, durationMs: number) => void;
  /** Emitted once the whole program (including the end clip) has finished. */
  onComplete: () => void;
}

class BreathingController {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private steps: Step[] = [];
  private stepIndex = 0;
  private running = false;
  private callbacks: BreathingControllerCallbacks | null = null;

  /**
   * Build the flat step list for a plan:
   * pre-roll → ready → cycles × (inhale/hold/exhale/gap) → end.
   */
  private buildSteps(plan: BreathingPlan): Step[] {
    const steps: Step[] = [];
    // One shuffle per program, so a session never repeats an affirmation until
    // the pool is exhausted (it wraps only if cycles > pool size).
    const shuffled = shuffle(AFFIRMATION_POOL);
    // Silent settling beat — same "ready" phase as the next step, so the orb
    // simply holds small and still; no clip, nothing said. See preRollMs.
    if (plan.preRollMs > 0) {
      steps.push({ phase: "ready", clip: null, ms: plan.preRollMs });
    }
    steps.push({ phase: "ready", clip: "ready", ms: plan.readyMs });
    for (let cycle = 0; cycle < plan.cycles; cycle++) {
      steps.push({
        phase: "inhale",
        clip: "inhale",
        ms: plan.inhaleMs,
      });
      // The hold speaks its cue ("Hold") and NOTHING else. Everything the
      // inhale was playing is force-stopped first, so the word lands in
      // silence rather than over a tail, and the remaining ~5.5s of the hold
      // stays quiet. (The inhale's ambient bed is stopped in parallel by
      // SamsaraVoiceInput, which drives the beds off breathingPhase.)
      steps.push({
        phase: "hold",
        clip: "hold",
        cutPreviousAudio: true,
        ms: plan.holdMs,
      });
      steps.push({
        phase: "exhale",
        clip: "exhale",
        ms: plan.exhaleMs,
      });
      // Still gap: orb pinned small (lungs empty) while a random affirmation
      // speaks. `ms` is a placeholder — applyMeasuredDurations sizes it to the
      // chosen clip once its real length is known.
      steps.push({
        phase: "holdEmpty",
        clip: shuffled[cycle % shuffled.length],
        ms: AFFIRMATION_PAD_MS,
      });
    }
    // End: emit null (orb → ambient) while the "let's ground you now" clip
    // plays, then onComplete hands control back to the live AI.
    steps.push({ phase: null, clip: "end", ms: plan.endMs });
    return steps;
  }

  /**
   * Preload the breathing cue clips. PUBLIC so the service can WARM them the
   * moment Samsara asks "Are you ready?" (well before the user says yes), so
   * the deterministic flow begins with zero load delay. Safe to call anytime;
   * does not start playback or set `running`. See clipPlayer.preload.
   */
  async preloadClips(): Promise<void> {
    await clipPlayer.preload(BREATHING_CLIPS);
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
    // Arm the next step's timer BEFORE kicking off playback, so nothing done on
    // the way to the speaker can push the clock late.
    this.timer = setTimeout(this.tick, step.ms);
    if (step.clip) void clipPlayer.play(step.clip, step.cutPreviousAudio === true);
    else if (step.cutPreviousAudio) void clipPlayer.stopCurrent();
    // The cue is spoken AS the breath begins — "Breathe in" and the orb's
    // expansion start together, so the phase length IS the breath length.
    this.callbacks?.onPhase(step.phase, step.ms);
  };

  private finish() {
    this.running = false;
    this.timer = null;
    this.steps = [];
    this.stepIndex = 0;
    const cb = this.callbacks;
    this.callbacks = null;
    // Stop any in-flight clip (the "end" cue may still be playing) and drop the
    // breathing clips so the next start re-reads fresh. Release is scoped to
    // BREATHING_CLIPS because the player is shared — evicting everything here
    // would drop the relaxation clips that play later in the same session.
    clipPlayer.invalidate();
    void clipPlayer.stopCurrent();
    clipPlayer.release(BREATHING_CLIPS);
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
      await clipPlayer.ensureSoundConfig();
    } catch {
      // best-effort — tick on fallback timing; play is a silent no-op.
    }
    this.tick();
  }

  /**
   * Write each loaded clip's measured duration onto the matching step's `ms`,
   * so the orb expands/holds/contracts in lockstep with marin's actual pacing.
   * Best-effort: clips that failed to load keep their plan-derived fallback `ms`,
   * which is set to the real clip length so a load failure degrades to the same
   * pacing rather than the old, slower one.
   */
  private applyMeasuredDurations(): void {
    for (const step of this.steps) {
      if (!step.clip) continue;
      // A breath phase's length is prescribed by the plan; its clip is only a
      // cue and must not shrink the breath to ~1s.
      if (step.phase && BREATH_PHASES.has(step.phase)) {
        // The cue must comfortably fit inside the breath, or it will still be
        // speaking when the next phase's cue fires and clears its stream.
        const cueMs = clipPlayer.durationMs(step.clip);
        if (__DEV__ && cueMs !== undefined && cueMs > step.ms) {
          console.warn(
            `[Breathing] cue "${step.clip}" (${Math.round(cueMs)}ms) is ` +
              `longer than its ${step.ms}ms ${step.phase} phase — shorten the ` +
              `line in scripts/render-breathing-audio.mjs or lengthen the phase.`,
          );
        }
        continue;
      }
      const durationMs = clipPlayer.durationMs(step.clip);
      if (durationMs !== undefined && Number.isFinite(durationMs) && durationMs > 0) {
        // Pure speech: the step lasts exactly as long as the line takes, plus a
        // quiet beat after an affirmation so it lands as its own thought.
        step.ms =
          Math.round(durationMs) +
          (step.phase === "holdEmpty" ? AFFIRMATION_PAD_MS : 0);
      }
    }
  }

  /** Hard stop: cancel the clock, stop any clip, drop clips. Safe anytime. */
  stop() {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.steps = [];
    this.stepIndex = 0;
    this.callbacks = null;
    clipPlayer.invalidate();
    void clipPlayer.stopCurrent();
    clipPlayer.release(BREATHING_CLIPS);
  }

  isRunning(): boolean {
    return this.running;
  }
}

export const breathingController = new BreathingController();
export default breathingController;
