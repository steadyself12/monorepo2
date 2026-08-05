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
 * Coarse session phase, surfaced ONLY by the TEST Samsara variant so the screen
 * can show a subtle "Phase 1 · Breathe" label. Advanced at transitions the app
 * can actually observe:
 *   breathe   -> grounding   the deterministic breathing program completes
 *   grounding -> reframe     the cognitive-restructuring opener is detected
 *
 * "breathe" spans BOTH the intro screen (Samsara greets, explains why breathing
 * helps, asks "Are you ready?" while the user sees a Begin button and no mic)
 * AND the deterministic 4-7-8 program that Begin kicks off.
 *
 * PMR/box breathing are not separately labelled — they fall under "grounding".
 */
export type SessionPhase = "breathe" | "grounding" | "reframe";

/** Display metadata for the TEST variant's phase indicator. */
export const SESSION_PHASE_LABELS: Record<
  SessionPhase,
  { index: number; label: string }
> = {
  breathe: { index: 1, label: "Breathe" },
  grounding: { index: 2, label: "Grounding" },
  reframe: { index: 3, label: "Reframe" },
};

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
}

export interface SamsaraTextState {
  status: SessionStatus;
  messages: SamsaraMessage[];
  isTyping: boolean;
  error: string | null;
}
