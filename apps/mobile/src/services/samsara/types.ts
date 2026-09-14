/**
 * Samsara AI Types
 *
 * Types for the Samsara voice and text AI system
 */

export enum SessionStatus {
  IDLE = 'IDLE',
  CONNECTING = 'CONNECTING',
  ACTIVE = 'ACTIVE',
  DISCONNECTED = 'DISCONNECTED',
  ERROR = 'ERROR',
}

export interface TranscriptionEntry {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

export interface LiveUpdate {
  userText: string;
  modelText: string;
  volume: number;
}

export interface AudioConfig {
  inputSampleRate: number;
  outputSampleRate: number;
  channels: number;
}

/**
 * Breathing visual phases. Driven by a clock in samsaraRealtimeService
 * (startBreathingSequence) whose structure comes from prompt.md; the orb
 * expands on inhale, freezes large on hold, contracts on exhale, and freezes
 * small on holdEmpty (box breathing's 2nd hold — lungs empty). 'ready' is the
 * pre-breath hold: after the user confirms "yes" to "Are you ready?", the orb
 * contracts small to signal breathing is about to begin, then expands on the
 * first inhale.
 */
export type BreathingPhase = 'inhale' | 'hold' | 'exhale' | 'holdEmpty' | 'ready';

/**
 * Breathing pattern Samsara is guiding. '4-7-8' = inhale 4 / hold 7 / exhale 8;
 * 'box' = 4 counts each side (in / hold-full / out / hold-empty). Determines
 * per-phase count totals.
 */
export type BreathingPattern = '4-7-8' | 'box';

/** Per-pattern count totals for each phase (number of spoken counts). 'ready'
 * has no counts — it's a holding state, not a clock-driven phase. */
export const BREATHING_PHASE_TOTALS: Record<
  BreathingPattern,
  Record<BreathingPhase, number>
> = {
  '4-7-8': { inhale: 4, hold: 7, exhale: 8, holdEmpty: 0, ready: 0 },
  box: { inhale: 4, hold: 4, exhale: 4, holdEmpty: 4, ready: 0 },
};

export interface SamsaraMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: number;
}

/**
 * Coarse session phase, surfaced ONLY by the TEST Samsara variant. It drives
 * the "Phase 1 · Breathe" label AND whether the microphone is offered, so the
 * distinctions here are the ones the UI actually acts on. Advanced at
 * transitions the app can observe:
 *   breathe   -> grounding   the deterministic breathing program completes
 *   grounding -> body        Samsara says the PMR hand-off cue
 *   body      -> reframe     the cognitive-restructuring opener is detected
 *
 * "breathe" spans BOTH the intro screen (Samsara is silent until the user taps
 * Begin, then says one greeting line) AND the deterministic 4-7-8 program that
 * follows it. No mic in either: there is nothing to answer.
 *
 * "grounding" is 5-4-3-2 and "body" is PMR; both run one step per turn, each
 * step ending on a question, so the mic is offered in both.
 */
export type SessionPhase = "breathe" | "grounding" | "body" | "reframe";

/**
 * Display metadata for the TEST variant's phase indicator. Body is its own
 * numbered phase (it used to share Grounding's "2"), so the session reads as
 * four steps: Breathe → Grounding → Body → Reframe. These numbers are what the
 * user SEES, so promptTest.md's headings use the same ones.
 */
export const SESSION_PHASE_LABELS: Record<
  SessionPhase,
  { index: number; label: string }
> = {
  breathe: { index: 1, label: "Breathe" },
  grounding: { index: 2, label: "Grounding" },
  body: { index: 3, label: "Body" },
  reframe: { index: 4, label: "Reframe" },
};

/**
 * Phases in which the TEST variant offers the microphone.
 *
 * Only "breathe" is excluded: its intro asks nothing at all and is answered by
 * TAPPING "Let's regulate together", and during the deterministic 4-7-8 program
 * the live AI is muted and a held mic would stream over the cue clips.
 *
 * "body" is excluded too, for the opposite reason to what you might expect: the
 * relaxation asks nothing at all — Samsara names one place to soften per turn —
 * so a mic there would offer a control with nothing to answer. The user paces
 * it with a "Done" button instead (see advanceRelaxation), and since no spoken
 * reply ever arrives, the app drives Phase 4 itself once the closing line is
 * done (see startReframePhase in samsaraRealtimeService).
 */
export const SESSION_PHASES_WITH_MIC: readonly SessionPhase[] = [
  "grounding",
  "reframe",
];

export interface SamsaraVoiceState {
  status: SessionStatus;
  isListening: boolean;
  isSpeaking: boolean;
  volume: number;
  transcriptions: TranscriptionEntry[];
  liveUpdate: LiveUpdate;
  error: string | null;
  // Guided-breathing visual state. When breathingActive is true, the voice
  // screen slowly crossfades the idle Samsara orb into guided-breathing mode:
  // the same ActiveSamsaraOrb expands on inhale, holds, and contracts on
  // exhale, driven by breathingPhase + breathingTotal (no count numbers
  // shown). breathingActive flips on when Samsara says "Let's breathe
  // together. Nice and slow."
  breathingActive: boolean;
  breathingPhase: BreathingPhase | null;
  breathingPattern: BreathingPattern | null;
  breathingCount: number;
  breathingTotal: number;
  /**
   * Exact duration (ms) of the current breathing phase, used by the orb to
   * tween over a FIXED clock. Set by the deterministic breathingController
   * (see samsaraRealtimeService) so the orb's within-phase animation matches
   * the scripted audio exactly — independent of the old count × 2.5s math.
   * 0 = unset (orb falls back to count-derived duration).
   */
  breathingPhaseDurationMs: number;
  /**
   * Current coarse session phase. Only meaningful in the TEST variant (the
   * live session leaves it at "breathe" and never displays it).
   */
  sessionPhase: SessionPhase;
  /**
   * Phase 3's confirm button label: the place Samsara has just asked them to
   * soften, phrased as what they have DONE — "Relaxed Shoulders". The user taps
   * the act itself rather than a generic "Done", so the tap reads as noticing
   * the release rather than dismissing a step.
   *
   * null whenever there is nothing to confirm: outside Phase 3, and during her
   * closing summary (which the app paces itself). The button follows this
   * directly, so null is also what hides it.
   */
  relaxationPoint: string | null;
  /**
   * Phase 4's remaining seconds, counted down on the microphone. Phase 4 is a
   * bounded minute to say what is wrong, not an open conversation, so the
   * boundary is shown rather than sprung on them.
   *
   * null = not in Phase 4 (nothing to show). 0 = the minute is spent, which is
   * also when the mic stops being offered.
   */
  reframeSecondsLeft: number | null;
  /**
   * Whether the session can take the user's first commitment: the socket is
   * open AND the model has been configured. NOT the same as `status ===
   * ACTIVE`, which flips at socket open — a tap in the gap between the two had
   * nowhere to go. Phase 1's "Let's regulate together" button is gated on this.
   */
  isReady: boolean;
  /**
   * Whether the user has committed to Phase 1 by tapping into breathing, and
   * the service accepted it. The screen shows/hides the intro button on this
   * rather than on a local flag, so the button cannot vanish on a tap that did
   * nothing — and it comes back by itself if the session is torn down.
   */
  breathingCommitted: boolean;
}

export interface SamsaraTextState {
  status: SessionStatus;
  messages: SamsaraMessage[];
  isTyping: boolean;
  error: string | null;
}
