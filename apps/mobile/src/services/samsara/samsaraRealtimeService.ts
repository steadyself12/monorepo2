/**
 * Samsara Realtime Voice Service
 *
 * Uses OpenAI's Realtime API via WebSocket for low-latency voice interactions.
 * Implements a 300-second therapeutic session with AI companion.
 */
import { Platform } from "react-native";
import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system/legacy";
import { supabase } from "../../../lib/supabase";
import {
  SessionStatus,
  TranscriptionEntry,
  type BreathingPhase,
  type BreathingPattern,
  type SessionPhase,
} from "./types";
import {
  breathingController,
  DEFAULT_BREATHING_PLAN,
} from "./breathingController";
import {
  fillSamsaraPrompt,
  loadSamsaraPrompt,
  type SamsaraPromptVariant,
} from "./promptLoader";
import {
  createPcm16StreamState,
  upsample24kTo48k,
  type Pcm16StreamState,
} from "./pcmAudio";
// Android: Use expo-audio-stream for proper PCM recording
import { ExpoPlayAudioStream } from "@mykin-ai/expo-audio-stream";
import type { AudioDataEvent } from "@mykin-ai/expo-audio-stream";

type StatusCallback = (status: SessionStatus) => void;
type TranscriptionCallback = (entries: TranscriptionEntry[]) => void;
type SpeakingCallback = (isSpeaking: boolean) => void;
// Breathing visual bridges the deterministic breathingController's onPhase /
// onComplete back to the hook's SamsaraVoiceState so the orb animates.
type BreathingActiveCallback = (active: boolean) => void;
// Coarse session phase, consumed only by the TEST variant's phase indicator.
type SessionPhaseCallback = (phase: SessionPhase) => void;
type BreathingPhaseCallback = (
  phase: BreathingPhase | null,
  pattern: BreathingPattern | null,
  durationMs?: number,
) => void;

interface TokenResponse {
  token: string;
  expires_at: number;
  session_id: string;
  model: string;
  voice: string;
  error?: string;
}

interface RealtimeEvent {
  type: string;
  transcript?: string;
  error?: { message: string; code?: string };
  delta?: string;
  audio?: string;
  response_id?: string;
  item_id?: string;
  session?: {
    id: string;
    model: string;
    voice: string;
  };
}

// Session duration in milliseconds (300 seconds = 5 minutes)
const SESSION_DURATION_MS = 300 * 1000;

// ── VOICE SPEED (Realtime `audio.output.speed`) ─────────────────────────────
// A post-processing multiplier on the generated audio: 1.0 = as generated, and
// the API accepts 0.25–1.5, changeable only BETWEEN model turns. Because it is
// applied after generation it is the only RELIABLE speed lever — the prompt's
// "speak slowly" wording steers marin's delivery but drifts back toward a
// conversational pace as the session goes on.
//
// CURRENTLY OFF (both 1.0), on purpose. Slowing grounding to 0.85 made the
// voice audibly glitchy: `speed` is a time-stretch applied AFTER generation, and
// its artifacts landed on top of the client-side 24k→48k upsample, which at the
// time restarted its interpolation from silence at every chunk boundary. That
// upsample bug is fixed (see pcmAudio.ts), so a milder stretch is worth
// re-trying — set GROUNDING_VOICE_SPEED to 0.9 and listen. Below ~0.85 the
// stretch itself is audible regardless.
//
// With both at 1.0 no mid-session audio reconfigure is sent at all (see
// slowVoiceForGrounding), so the pacing comes purely from the prompt — which is
// where "softer and slower from Phase 2 onwards" is also stated.
const OPENING_VOICE_SPEED = 1.0;
const GROUNDING_VOICE_SPEED = 1.0;

// ── GUIDED BREATHING (deterministic 4-7-8) ──────────────────────────────────
// The live (generative) AI is muted once the user confirms "yes" to Samsara's
// "Are you ready?", and the deterministic breathingController (pre-rendered
// scripted clips + a fixed client clock) becomes the single source of truth.
// These regexes only detect the SETUP line and the "Are you ready?" gate from
// Samsara's streamed transcript so we can WARM the clips and know when the user
// confirms — they do NOT drive the orb (the controller does). See prompt.md.

// The descriptive setup line Samsara says right before the 4-7-8 counting (e.g.
// "...breathe in for 4, hold for 7, out for 8." / "we'll do 4-7-8"). Detected
// loosely; ARMS the pattern as 4-7-8 so the ready gate knows which plan to run.
const BREATHING_SETUP_LINE_RE =
  /\b(?:for\s*(?:4|four)\b[\s\S]{0,40}?\bfor\s*(?:7|seven)\b[\s\S]{0,40}?\bfor\s*(?:8|eight)\b|4[\s-]+7[\s-]+8)\b/i;

// "Are you ready?" — the VERBATIM gate Samsara says after naming the 4-7-8
// pattern, before counting. Sets awaitingReadyConfirmation so the user's next
// yes-like reply starts the deterministic program.
const BREATHING_READY_PROMPT_RE = /\bare you ready\b/i;

// The hand-off from grounding into the physical relaxation. promptTest.md ends
// the grounding block with the verbatim line "We'll now move to some physical
// relaxation." — the primary match. "release some tension" is kept because the
// LIVE script (prompt.md) still uses that wording, and "you're grounded" (the
// line just before, part of the same closing turn) is a second chance if she
// rewords the transition entirely.
//
// Widen this whenever the closing line changes: if nothing here matches, Phase 3
// is never armed and the relaxation simply does not happen.
//
// Matching only ARMS the hand-off; the session phase (and the screen) moves once
// the turn has finished playing. See scanForSessionPhaseCues.
//
// This does two things: it moves the session phase to "body" for the on-screen
// indicator, and it ARMS the Phase 3 kick-off injection (see startBodyPhase) —
// without which PMR simply never happens. See SessionPhase.
const PMR_HANDOFF_RE =
  /\b(?:physical\s+relaxation|release\s+(?:some\s+)?tension|you(?:'|’)?re\s+grounded)\b/i;

// The user's confirmation to "Are you ready?" — a yes-like reply, matched
// against the USER transcript only while awaitingReadyConfirmation.
const USER_READY_CONFIRMATION_RE =
  /\b(yes|yeah|yep|sure|okay|ok|ready|please|mh+|mm-hm|uh-huh)\b/i;

// Phase 3's relaxation points, in order. Each is ONE spoken turn, and the user
// taps "Done" to move to the next — so the pace is theirs, not a timer's (see
// advanceRelaxation). `brief` is what the injection tells her to cover; the
// wording is hers.
const RELAXATION_POINTS: readonly { key: string; brief: string }[] = [
  {
    key: "shoulders",
    brief:
      "their SHOULDERS — invite them to notice where their shoulders are sitting right now, and let them drop, and drop a little further",
  },
  {
    key: "eyebrows",
    brief:
      "their EYEBROWS — the brow and the space between the eyes, where tension gathers without them ever noticing; let it smooth out and go soft",
  },
  {
    key: "jaw",
    brief:
      "their JAW — let the teeth come apart and the jaw hang loose and heavy",
  },
  {
    key: "fingers",
    brief:
      "their FINGERS — let the hands untense and fall open, soft and still",
  },
];

class SamsaraRealtimeService {
  private ws: WebSocket | null = null;
  private isConnected = false;
  private transcriptions: TranscriptionEntry[] = [];
  private currentAssistantText = "";
  private audioChunks: string[] = [];
  private isPlayingAudio = false;
  private currentSound: Audio.Sound | null = null;
  private currentTempFile: string | null = null;
  private sessionReady = false;
  // Which session script to run: "test" = promptTest.md (breathing-first) — the
  // real session, hence the default; "default" = prompt.md, the older
  // conversation-first script kept for comparison.
  // Set via setVariant() BEFORE connect().
  private variant: SamsaraPromptVariant = "test";
  // Coarse session phase for the TEST variant's on-screen indicator.
  private sessionPhase: SessionPhase = "breathe";
  private onSessionPhaseChange: SessionPhaseCallback | null = null;
  // Armed when the grounding->PMR hand-off line is heard mid-stream; consumed on
  // the next response.done to kick Phase 3 off. See startBodyPhase.
  private pendingBodyHandoff = false;
  // Set while Samsara is speaking the Phase 3 relaxation. That phase is a
  // monologue with no mic, so the user cannot end it — the app drives Phase 4
  // on the next response.done. See startReframePhase.
  private pendingReframeHandoff = false;
  // Index of the NEXT relaxation point to speak in Phase 3 (see
  // RELAXATION_POINTS). Advanced by the user's "Done" taps.
  private relaxationStep = 0;
  // prompt.md's raw template text, loaded once in connect() BEFORE the socket
  // opens so configureSession() (which runs synchronously inside the
  // "session.created" handler) can use it without awaiting. null = the read
  // failed and we fall back to FALLBACK_INSTRUCTIONS.
  private promptTemplate: string | null = null;

  // STREAMING PLAYBACK: Play audio chunks as they arrive for faster response
  // DISABLED on Android: Resampling (24kHz → 48kHz) causes memory pressure crashes
  // on low-RAM devices. The Uint8Array allocation per chunk is too heavy.
  // TODO: Implement chunked resampling or use native resampling
  private isStreamingPlayback = false;
  private currentResponseId: string | null = null;
  // True while the server considers a response in-flight (between
  // response.created and response.done). Used to gate response.cancel on
  // push-to-talk barge-in so we never cancel when no response is active
  // (which the server rejects with "Cancellation failed: no active response
  // found"). Note: isPlayingAudio can lag this because local playback of
  // buffered audio continues after the server response is already done.
  private hasActiveResponse = false;
  private streamingChunkCount = 0;
  private useStreamingPlayback = Platform.OS === "ios"; // Only iOS - Android uses buffered
  // Interpolation + byte-alignment state carried across ONE response's audio
  // deltas (see pcmAudio.ts). Reset per response, never across — two responses
  // are two separate streams.
  private upsampleState: Pcm16StreamState = createPcm16StreamState();
  // Dead-air guard: see scheduleSilenceNudge.
  private silenceNudgeTimer: ReturnType<typeof setTimeout> | null = null;
  private consecutiveSilenceNudges = 0;
  // The playback config currently applied to ExpoPlayAudioStream, so the engine
  // is not reconfigured before every single response. Reconfiguring is not free:
  // it re-plumbs the AVAudioEngine, and doing it immediately before feeding the
  // first chunk of a response is heard as a glitch on that chunk. Cleared when
  // the breathing controller takes the engine over with its OWN config, so the
  // live config is genuinely re-applied afterwards rather than assumed.
  private appliedSoundConfig: string | null = null;

  // Session timing
  private sessionStartTime: number = 0;
  private sessionTimer: ReturnType<typeof setTimeout> | null = null;
  private wrapUpTimer: ReturnType<typeof setTimeout> | null = null;
  private isSessionEnding = false;
  private isEmergencyEnding = false; // Guard: emergency disconnect already scheduled
  private isSessionCompleting = false;
  private hasReachedCognitivePhase = false;
  private cognitivePhaseStartTime: number = 0;
  private hasExtendedSession = false;

  // Minimum time for cognitive phase (60 seconds)
  private static readonly MIN_COGNITIVE_PHASE_MS = 60000;

  // Phrases that indicate we've reached cognitive restructuring phase
  private static readonly COGNITIVE_PHASE_INDICATORS = [
    "what's been on your mind",
    "what has been on your mind",
    "body is calmer",
    "body is so much calmer",
    "cognitive",
    "what's weighing on you",
    "what is weighing on you",
    "tell me what's happening",
  ];

  // There used to be a CLOSING_INDICATORS list here: if Samsara said anything
  // goodbye-shaped ("take care", "thank you for sharing", ...) the session was
  // completed 8 seconds later, so the app would not talk over her farewell.
  // Now there IS no farewell — she is told never to sign off (see
  // endSessionSilently) — and matching those phrases became actively harmful,
  // because "take care" and "thank you for sharing" are ordinary warm lines in
  // the reframe phase and would have ended the session early. The session now
  // ends on the clock, on the user leaving, or on crisis detection. Nothing else.

  // Audio recording (iOS - expo-av)
  private recording: Audio.Recording | null = null;
  private isRecording = false;
  // PUSH-TO-TALK: only true while the user is holding the speak button.
  // Audio is only appended to the input buffer while this is true, so idle
  // ambient audio is never sent. See beginUserTurn/commitUserTurn/cancelUserTurn.
  private isUserSpeaking = false;
  private userTurnStartMs = 0;
  private static readonly MIN_USER_TURN_MS = 250; // Ignore taps shorter than this
  // Dead-air guard (see scheduleSilenceNudge). Measured from the END OF THE
  // RESPONSE EVENT, not the end of her speech, which is still playing out
  // locally for a few seconds after — so the real quiet before a nudge is
  // shorter than this. Long enough that thinking about "5 things you can see"
  // is never interrupted.
  private static readonly SILENCE_NUDGE_MS = 22000;
  private static readonly MAX_CONSECUTIVE_SILENCE_NUDGES = 2;
  // TEST variant's post-tap greeting (see speakGreetingThenBreathe). How long
  // to wait for the model to START speaking the line before giving up and
  // beginning the breathing anyway — a tap must never end in a dead screen.
  private static readonly GREETING_START_TIMEOUT_MS = 5000;
  // Ceiling on the greeting's playback. The line is two sentences said slowly
  // with ~1s pauses (~10s), so this leaves generous headroom; it is only a
  // backstop against a stuck `isPlayingAudio` flag.
  private static readonly GREETING_MAX_SPEECH_MS = 25000;
  // Ceiling on waiting for her audio to drain before a driven hand-off (see
  // settleBeforeNextTurn). Only a backstop against a stuck isPlayingAudio.
  private static readonly PLAYBACK_DRAIN_MAX_MS = 20000;
  // The silence between the grounding hand-off line and the first relaxation
  // instruction. Long enough to read as "we have arrived somewhere new" rather
  // than one continuous sentence.
  private static readonly PHASE_SEAM_GAP_MS = 2000;
  // The seam out of the relaxation and into the reframe question. A touch
  // longer: they have just been told to let everything go, and asking what is
  // on their mind immediately undoes it.
  private static readonly REFRAME_SEAM_GAP_MS = 2200;
  private audioStreamInterval: ReturnType<typeof setInterval> | null = null;
  private lastFileSize = 0;
  private actualSampleRate = 24000; // Will be read from WAV header
  private wavDataStart = 44; // Will be detected from WAV

  // Audio recording (Android - expo-audio-stream for proper PCM)
  private androidRecordingSubscription: { remove: () => void } | null = null;

  // ANDROID MEMORY FIX: WebSocket keepalive to prevent timeout disconnections
  private keepaliveInterval: ReturnType<typeof setInterval> | null = null;

  // ANDROID MEMORY FIX: Memory pressure monitoring
  private memoryCheckInterval: ReturnType<typeof setInterval> | null = null;
  private static readonly MEMORY_CHECK_INTERVAL_MS = 15000; // Check every 15 seconds
  private static readonly ANDROID_MEMORY_FLUSH_THRESHOLD_MS = 2 * 60 * 1000; // 2 minutes (earlier flush)

  // Callbacks
  private onStatusChange: StatusCallback | null = null;
  private onTranscriptionUpdate: TranscriptionCallback | null = null;
  private onSpeakingChange: SpeakingCallback | null = null;
  private onSessionComplete: (() => void) | null = null;
  private onEmergencyDetected: (() => void) | null = null;
  private onBreathingActiveChange: BreathingActiveCallback | null = null;
  private onBreathingPhaseChange: BreathingPhaseCallback | null = null;

  // ── Guided breathing state ──
  // breathingActive: the orb is in guided-breathing mode (UI crossfades the
  //   idle orb into the breathing orb and drives it from breathingPhase).
  // deterministicBreathing: the live AI is MUTED and the deterministic
  //   breathingController owns the program + audio. Gates audio delta handling
  //   and push-to-talk so Samsara's cancelled counting response and stray mic
  //   audio never overlap the scripted clips.
  // breathingPattern: which plan is running (only 4-7-8 is deterministic).
  // breathingArmedPattern: the pattern the setup line armed, used by the ready
  //   gate to pick the plan when the user confirms "yes".
  // awaitingReadyConfirmation: Samsara just asked "Are you ready?" — the next
  //   yes-like USER reply starts the deterministic program. ONE-SHOT: a non-yes
  //   reply drops the gate.
  private breathingActive = false;
  private deterministicBreathing = false;
  private breathingPattern: BreathingPattern = "4-7-8";
  private breathingArmedPattern: BreathingPattern | null = null;
  private awaitingReadyConfirmation = false;
  // TEST variant: the user tapped "Let's regulate together" and Samsara is
  // speaking the one-line greeting that precedes the breathing. The
  // deterministic program starts the moment that line has finished PLAYING —
  // see startBreathingNow / startBreathingAfterGreeting.
  private pendingBreathingGreeting = false;

  // The signed-in user's display name, used to personalize the greeting.
  // Set via setUserName() before connect() so the opening greeting can use it.
  private userName: string | null = null;

  // High-threshold emergency phrases that indicate AI is recommending crisis services
  // Must match the exact safety response phrase to avoid false positives
  private static readonly EMERGENCY_PHRASES = [
    "contact emergency services",
    "please contact emergency services",
  ];

  /**
   * Initialize audio settings for both playback and recording
   */
  private async initializeAudio() {
    try {
      const { granted } = await Audio.requestPermissionsAsync();
      if (!granted) {
        throw new Error("Microphone permission denied");
      }

      // Platform-specific audio configuration
      const audioConfig: Parameters<typeof Audio.setAudioModeAsync>[0] = {
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
      };

      // Add Android-specific settings only on Android
      if (Platform.OS === "android") {
        audioConfig.shouldDuckAndroid = true;
        audioConfig.playThroughEarpieceAndroid = true; // Use earpiece (reduces echo, allows normal interrupt detection)
      }

      await Audio.setAudioModeAsync(audioConfig);

      if (__DEV__) console.log("[RealtimeVoice] Audio initialized");
    } catch (error) {
      if (__DEV__) console.error("[RealtimeVoice] Audio init error:", error);
      throw error;
    }
  }

  /**
   * Set callbacks for state updates
   */
  setCallbacks(callbacks: {
    onStatusChange?: StatusCallback;
    onTranscriptionUpdate?: TranscriptionCallback;
    onSpeakingChange?: SpeakingCallback;
    onSessionComplete?: () => void;
    onBreathingActiveChange?: BreathingActiveCallback;
    onBreathingPhaseChange?: BreathingPhaseCallback;
    onSessionPhaseChange?: SessionPhaseCallback;
  }) {
    this.onStatusChange = callbacks.onStatusChange || null;
    this.onTranscriptionUpdate = callbacks.onTranscriptionUpdate || null;
    this.onSpeakingChange = callbacks.onSpeakingChange || null;
    this.onSessionComplete = callbacks.onSessionComplete || null;
    this.onBreathingActiveChange = callbacks.onBreathingActiveChange || null;
    this.onBreathingPhaseChange = callbacks.onBreathingPhaseChange || null;
    this.onSessionPhaseChange = callbacks.onSessionPhaseChange || null;
  }

  /**
   * Clear all callbacks
   */
  clearCallbacks() {
    this.onStatusChange = null;
    this.onTranscriptionUpdate = null;
    this.onSpeakingChange = null;
    this.onSessionComplete = null;
    this.onEmergencyDetected = null;
    this.onBreathingActiveChange = null;
    this.onBreathingPhaseChange = null;
    this.onSessionPhaseChange = null;
  }

  /**
   * Set session completion callback
   */
  setOnSessionComplete(callback: () => void) {
    this.onSessionComplete = callback;
  }

  /**
   * Set emergency detection callback (called when AI recommends crisis services)
   */
  setOnEmergencyDetected(callback: () => void) {
    this.onEmergencyDetected = callback;
  }

  /**
   * Set the signed-in user's display name so the greeting can be personalized
   * ("Hey, [first name], I am here with you. Would you like to talk or
   * breathe with me today?"). Call before connect(). Pass null/empty to use a
   * generic greeting. Only the FIRST name is stored/used (first whitespace-
   * separated token), per product decision.
   */
  setUserName(name: string | null) {
    const trimmed = name && name.trim();
    if (!trimmed) {
      this.userName = null;
      return;
    }
    this.userName = trimmed.split(/\s+/)[0];
  }

  /**
   * Choose which session script to run. "test" loads promptTest.md — the
   * breathing-first variant whose Phase 1 greets, explains why breathing helps
   * on a mic-less screen and asks nothing, then waits for the USER to
   * tap into breathing. Call before connect().
   */
  setVariant(variant: SamsaraPromptVariant) {
    this.variant = variant;
  }

  /** True for the breathing-first TEST session. */
  isTestVariant(): boolean {
    return this.variant === "test";
  }

  getSessionPhase(): SessionPhase {
    return this.sessionPhase;
  }

  /** Advance/emit the coarse session phase (idempotent). */
  private setSessionPhase(phase: SessionPhase) {
    if (this.sessionPhase === phase) return;
    this.sessionPhase = phase;
    if (__DEV__) console.log(`[RealtimeVoice] Session phase -> ${phase}`);
    this.onSessionPhaseChange?.(phase);
  }

  /**
   * Start the deterministic 4-7-8 program because the USER asked for it (the
   * TEST variant's "Let's regulate together" control), rather than via the
   * live session's "Are you ready?" -> "yes" gate.
   *
   * Opens the same gate handleReadyConfirmation expects and reuses it verbatim,
   * so muting the AI, the clip playback and the orb handoff all behave exactly
   * as they do in the live session.
   */
  startBreathingNow() {
    if (!this.isConnected) return;
    if (this.breathingActive) return;
    // Already greeting from an earlier tap — don't stack a second line.
    if (this.pendingBreathingGreeting) return;
    this.breathingArmedPattern = this.breathingArmedPattern ?? "4-7-8";
    this.awaitingReadyConfirmation = true;
    if (__DEV__)
      console.log("[RealtimeVoice] User tapped to begin breathing");
    // TEST variant: Samsara says the opening line first ("Hey... {name}... I am
    // here with you. We will start with a simple breathing practice...") and the
    // breathing follows the instant it is done. The tap is what triggers it —
    // nothing is spoken before the user commits.
    if (this.variant === "test") {
      this.speakGreetingThenBreathe();
      return;
    }
    this.handleReadyConfirmation();
  }

  /**
   * TEST variant only: ask the live model for the greeting line, then hand off
   * to the deterministic breathing program once it has finished playing. The
   * line is spoken by the LIVE model (not a pre-rendered clip) because it says
   * the user's name, which cannot be baked into a bundled WAV.
   */
  private speakGreetingThenBreathe() {
    const name = this.userName; // first name only (see setUserName)
    const namePart = name ? `${name}... ` : "";
    const line = `Hey... ${namePart}I am here with you. We will start with a simple breathing practice, and then move on to some grounding and relaxation and reframing.`;
    this.pendingBreathingGreeting = true;
    this.sendEvent({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "system",
        content: [
          {
            type: "input_text",
            text:
              `The user just tapped the button to begin. Say ONLY this line, softly, very close to exactly as written, and then STOP:\n\n"${line}"\n\n` +
              'PACING: a soft, gentle "Hey", then a ~1 second pause, then their name, then continue gently through the rest. Each "..." marks a ~1 second pause. ' +
              "Say NOTHING else: do not add anything after it, do not ask a question of any kind, and do not count or begin the breathing yourself. " +
              "The app starts the breathing the moment you finish this line, using its own recorded voice, and you are muted for all of it.",
          },
        ],
      },
    });
    this.sendEvent({ type: "response.create" });
    void this.startBreathingAfterGreeting();
  }

  /**
   * Wait for the greeting line to finish PLAYING, then start the deterministic
   * program. Playback, not generation, is what we wait on: handleReadyConfirmation
   * opens with a global `stopSound()`, so starting at "response.done" would cut
   * the line off mid-word while its audio was still draining.
   *
   * Both waits are bounded, and the breathing starts either way — a slow or
   * dropped response delays the program, it never strands the user on a dead
   * screen after they have already tapped.
   */
  private async startBreathingAfterGreeting(): Promise<void> {
    const startedSpeaking = await this.waitFor(
      () => this.isPlayingAudio,
      SamsaraRealtimeService.GREETING_START_TIMEOUT_MS,
    );
    if (startedSpeaking) {
      await this.waitFor(
        () => !this.isPlayingAudio,
        SamsaraRealtimeService.GREETING_MAX_SPEECH_MS,
      );
      // Small buffer so the last syllable is fully out of the speaker before
      // the hand-off's stopSound() lands on it.
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    // A disconnect, session end or hard cutoff landed while we waited.
    if (!this.pendingBreathingGreeting || !this.isConnected) return;
    this.pendingBreathingGreeting = false;
    if (__DEV__)
      console.log("[RealtimeVoice] Greeting done - starting breathing");
    this.handleReadyConfirmation();
  }

  /**
   * Poll `predicate` every 100ms until it is true, giving up after `timeoutMs`.
   * Returns whether it became true. Bails early if the session goes away.
   */
  private async waitFor(
    predicate: () => boolean,
    timeoutMs: number,
  ): Promise<boolean> {
    let waited = 0;
    while (waited < timeoutMs) {
      if (predicate()) return true;
      if (!this.isConnected) return false;
      await new Promise((resolve) => setTimeout(resolve, 100));
      waited += 100;
    }
    return predicate();
  }

  /**
   * Let the line she is currently speaking finish, then leave a deliberate beat
   * of silence before the next turn is requested.
   *
   * `response.done` fires when GENERATION finishes, but her audio is still
   * draining out of the speaker for seconds afterwards — so a hand-off that
   * requests the next response there lands the new line on top of the tail of
   * the old one. That is what made the grounding -> body seam feel rushed: two
   * turns with no breath between them. Waiting on playback and then pausing
   * turns a hard cut into a transition.
   */
  private async settleBeforeNextTurn(gapMs: number): Promise<void> {
    await this.waitFor(
      () => !this.isPlayingAudio,
      SamsaraRealtimeService.PLAYBACK_DRAIN_MAX_MS,
    );
    await new Promise((resolve) => setTimeout(resolve, gapMs));
  }

  /**
   * Connect and start realtime voice session
   */
  async connect(): Promise<void> {
    if (this.isConnected) return;

    this.onStatusChange?.(SessionStatus.CONNECTING);
    this.transcriptions = [];
    this.currentAssistantText = "";
    this.audioChunks = [];
    this.sessionReady = false;
    this.isSessionEnding = false;
    // Reset any leftover breathing state from a previous session (no emit — a
    // fresh connect has no listener expecting the old orb state).
    breathingController.stop();
    this.breathingActive = false;
    this.deterministicBreathing = false;
    this.breathingArmedPattern = null;
    this.awaitingReadyConfirmation = false;
    this.pendingBreathingGreeting = false;
    // Every session starts in Phase 1. Emitted (not just assigned) so a
    // re-connect resets the indicator.
    this.sessionPhase = "breathe";
    this.pendingBodyHandoff = false;
    this.pendingReframeHandoff = false;
    this.relaxationStep = 0;
    this.onSessionPhaseChange?.("breathe");

    try {
      await this.initializeAudio();

      // Load the session script BEFORE opening the socket, so it's in memory by
      // the time "session.created" fires and configureSession() can stay
      // synchronous. Cached per variant after the first read.
      this.promptTemplate = await loadSamsaraPrompt(this.variant);

      // TEST variant: breathing starts the instant the user taps, with no
      // "Are you ready?" beforehand to warm the clips — so warm them now.
      if (this.variant === "test") {
        breathingController.preloadClips().catch(() => {});
      }

      // Get ephemeral token from Supabase
      if (__DEV__) console.log("[RealtimeVoice] Requesting ephemeral token...");
      const { data: tokenData, error: tokenError } =
        await supabase.functions.invoke("samsara-realtime-token", { body: {} });

      if (tokenError || tokenData?.error) {
        throw new Error(
          tokenData?.error || tokenError?.message || "Failed to get token",
        );
      }

      const { token, model } = tokenData as TokenResponse;
      if (__DEV__) console.log("[RealtimeVoice] Got token for model:", model);

      // Connect to OpenAI Realtime API
      const wsUrl = `wss://api.openai.com/v1/realtime?model=${model}`;

      this.ws = new WebSocket(wsUrl, [
        "realtime",
        `openai-insecure-api-key.${token}`,
      ]);

      this.ws.onopen = () => {
        if (__DEV__) console.log("[RealtimeVoice] WebSocket connected");
        this.isConnected = true;
        this.onStatusChange?.(SessionStatus.ACTIVE);
      };

      this.ws.onmessage = (event) => {
        this.handleMessage(event.data);
      };

      this.ws.onerror = (error) => {
        if (__DEV__) console.error("[RealtimeVoice] WebSocket error:", error);
        this.onStatusChange?.(SessionStatus.ERROR);
      };

      this.ws.onclose = (event) => {
        if (__DEV__)
          console.log("[RealtimeVoice] WebSocket closed:", event.code);
        this.cleanup();
      };
    } catch (error) {
      if (__DEV__) console.error("[RealtimeVoice] Connection error:", error);
      this.onStatusChange?.(SessionStatus.ERROR);
      await this.disconnect();
      throw error;
    }
  }

  /**
   * Handle incoming WebSocket messages
   */
  private handleMessage(data: string) {
    try {
      const msg: RealtimeEvent = JSON.parse(data);

      switch (msg.type) {
        case "session.created":
          if (__DEV__)
            console.log("[RealtimeVoice] Session created:", msg.session?.id);
          this.sessionReady = true;
          this.sessionStartTime = Date.now();
          // Configure the session
          this.configureSession();
          // Start the 300-second timer
          this.startSessionTimer();
          // Start listening for user input
          this.startAudioRecording();
          // Prompt AI to greet user
          this.promptAIGreeting();
          break;

        case "session.updated":
          if (__DEV__) console.log("[RealtimeVoice] Session configured");
          break;

        // GA renamed these events: response.audio_transcript.* -> response.output_audio_transcript.*
        case "response.audio_transcript.delta":
        case "response.output_audio_transcript.delta":
          this.currentAssistantText += msg.delta || "";
          // Drive the breathing handoff from Samsara's streamed words: arm the
          // pattern on the 4-7-8 setup line, and open the "Are you ready?" gate
          // (which also warms the scripted clips). The orb itself is driven by
          // the deterministic breathingController, not these cues.
          this.scanForBreathingCues();
          // TEST variant: watch the same streaming text for the PMR hand-off,
          // so the mic disappears as she says the line rather than after the
          // whole response has finished.
          this.scanForSessionPhaseCues();
          break;

        case "response.audio_transcript.done":
        case "response.output_audio_transcript.done":
          if (msg.transcript) {
            if (__DEV__)
              console.log(
                "[RealtimeVoice] AI:",
                msg.transcript.substring(0, 50) + "...",
              );
            this.addTranscription("model", msg.transcript);

            // Check for emergency phrases (high threshold - AI recommending crisis services)
            this.checkForEmergencyContent(msg.transcript);

            // Check if we've reached cognitive restructuring phase
            this.checkForCognitivePhase(msg.transcript);
          }
          this.currentAssistantText = "";
          break;

        // GA renamed these events: response.audio.* -> response.output_audio.*
        case "response.audio.delta":
        case "response.output_audio.delta":
          if (msg.delta) {
            // While the deterministic breathing program runs, the live AI is
            // muted — drop any leftover audio from the cancelled "yes"
            // response so it never overlaps the scripted breathing clips.
            if (this.deterministicBreathing) {
              msg.delta = undefined as unknown as string;
              break;
            }
            if (this.useStreamingPlayback) {
              // STREAMING MODE: Play chunks immediately as they arrive
              this.streamAudioChunk(msg.delta, false);
            } else {
              // BUFFERED MODE: Accumulate chunks, play when done
              const maxChunks = Platform.OS === "android" ? 600 : 800;
              if (this.audioChunks.length < maxChunks) {
                this.audioChunks.push(msg.delta);
              }
            }
            // Release reference immediately
            msg.delta = undefined as unknown as string;
          }
          break;

        case "response.audio.done":
        case "response.output_audio.done":
          if (this.useStreamingPlayback) {
            // STREAMING MODE: Just mark as done, audio already playing
            if (__DEV__) console.log("[RealtimeVoice] AI response streaming complete");
            this.finalizeStreamingPlayback();
          } else {
            // BUFFERED MODE: Play accumulated audio
            if (__DEV__) console.log("[RealtimeVoice] Playing AI response...");
            this.playAudioResponse();
          }
          break;

        case "response.done":
          this.hasActiveResponse = false;
          if (this.pendingBodyHandoff && !this.isSessionEnding) {
            // She just finished the grounding->body hand-off line. Phase 3 is
            // driven, not waited for: kick it off instead of arming the dead-air
            // guard (there is nothing for the user to answer yet).
            this.startBodyPhase();
          } else if (this.pendingReframeHandoff && !this.isSessionEnding) {
            // She just finished the Phase 3 relaxation, which asked nothing and
            // offered no mic. Drive Phase 4 rather than waiting on a user who
            // has no way to reply.
            this.startReframePhase();
          } else {
            // Samsara just finished a turn, so from here we are WAITING on the
            // user. Arm the dead-air guard (see scheduleSilenceNudge).
            this.scheduleSilenceNudge();
          }
          // Check if session should end
          if (this.isSessionEnding) {
            this.completeSession();
          }
          break;

        case "response.created":
          this.clearSilenceNudge();
          this.hasActiveResponse = true;
          this.onSpeakingChange?.(true);
          // STREAMING MODE: Initialize for new response
          if (this.useStreamingPlayback) {
            this.startStreamingPlayback(msg.response_id || `resp_${Date.now()}`);
          }
          break;

        case "conversation.item.input_audio_transcription.completed":
          if (msg.transcript) {
            if (__DEV__)
              console.log(
                "[RealtimeVoice] User:",
                msg.transcript.substring(0, 50) + "...",
              );
            this.addTranscription("user", msg.transcript);
            // "Are you ready?" -> user's yes-like reply starts the deterministic
            // breathing program (mutes the live AI, plays scripted clips, drives
            // the orb on a fixed clock). Checked here (user transcript), not in
            // scanForBreathingCues (which scans the model transcript). ONE-SHOT:
            // if the reply isn't a yes, drop the gate so a later yes-like word in
            // a different context can't spuriously start breathing.
            if (this.awaitingReadyConfirmation) {
              if (USER_READY_CONFIRMATION_RE.test(msg.transcript)) {
                this.handleReadyConfirmation();
              } else {
                this.awaitingReadyConfirmation = false;
              }
            }
          }
          break;

        case "input_audio_buffer.speech_started":
          if (__DEV__)
            console.log("[RealtimeVoice] User speaking - interrupting AI");
          this.interruptAI();
          break;

        case "input_audio_buffer.speech_stopped":
          if (__DEV__) console.log("[RealtimeVoice] User finished speaking");
          break;

        case "error": {
          const errMsg = msg.error?.message || "";
          const errCode = msg.error?.code || "";
          // Non-fatal: cancelling with no active response, or committing an
          // empty/whitespace input buffer. These don't break the session, so
          // don't flip the whole thing to ERROR — just log and carry on.
          const nonFatal =
            /cancellation failed|no active response|input audio buffer/i.test(
              errMsg,
            ) ||
            errCode === "cancel_failed" ||
            errCode === "invalid_request_error";
          if (__DEV__) {
            console.error(
              `[RealtimeVoice] API Error${nonFatal ? " (non-fatal)" : ""}:`,
              errMsg,
            );
          }
          if (!nonFatal) {
            this.onStatusChange?.(SessionStatus.ERROR);
          }
          break;
        }

        default:
          if (__DEV__)
            console.warn("[RealtimeVoice] Unhandled event type:", msg.type);
          break;
      }
    } catch (error) {
      if (__DEV__) console.error("[RealtimeVoice] Parse error:", error);
    }
  }

  /**
   * Samsara's session instructions: prompt.md (the authored single source of
   * truth, loaded in connect()) with its placeholders filled in.
   *
   * CRITICAL: prompt.md carries the VERBATIM "Are you ready?" cue line that
   * `BREATHING_READY_PROMPT_RE` listens for. That gate is what arms — and the
   * user's following "yes" is what starts — the deterministic breathing
   * program. If the model is ever sent instructions WITHOUT that line, the gate
   * never opens and the deterministic flow silently never runs (the model just
   * counts aloud itself). So the fallback below keeps the gate too.
   */
  private buildInstructions(): string {
    if (this.promptTemplate) {
      return fillSamsaraPrompt(this.promptTemplate, this.userName);
    }
    // Variant-aware fallback: the live fallback offers a talk-or-breathe choice,
    // which would silently turn a failed TEST load back into a live-style
    // session. Keep the two apart.
    return this.variant === "test"
      ? this.fallbackTestInstructions()
      : this.fallbackInstructions();
  }

  /**
   * Compact safety net for the TEST session if promptTest.md can't be read.
   * Mirrors Phase 1's shape: greet, name the plan, then wait in silence.
   */
  private fallbackTestInstructions(): string {
    const name = this.userName;
    const namePart = name ? `${name}... ` : "";
    return `You are Samsara, a woman and a live voice companion guiding a short anxiety protocol.

VOICE: A warm, gentle woman. Speak VERY softly, slowly and kindly — a caring, tender presence beside the user. Never flat, clipped or robotic. Never repeat a phrase you have already used this session.

PHASE 1 — BREATHE: Say NOTHING until the app asks you to speak — the user taps a button first (they have no microphone here). When asked, your ENTIRE turn is this one line: "Hey... ${namePart}I am here with you. We will start with a simple breathing practice, and then move on to some grounding and relaxation and reframing." — a soft "Hey", a ~1 second pause, then the name, then continue gently through the rest. Then STOP: nothing after it, and no question of any kind (no "Are you ready?", no talk-or-breathe choice, nothing about how they feel). Do NOT count or begin the breathing yourself — the app runs the whole program with its own recorded voice the moment you finish that line, and you stay MUTED for all of it. You will be told when it has finished.

FROM PHASE 2 ONWARDS: speak even more softly and slowly than in Phase 1, and ask ONE question per turn — ask it, then STOP and end your turn and wait in silence for their reply. You cannot pause mid-sentence to listen, so ending the turn IS how you listen. Never run several steps together and never answer your own question.

PHASE 2 — GROUNDING: Then guide grounding, ONE question per turn: "Look around. Tell me 5 things you can see." → "And what are the two things closest to you right now — the nearest things within reach of your hands?" → TEXTURE (what those TWO things feel like, one per turn) → 2 you can hear → 2 you can smell, ending there — there is NO taste step, never ask what they can taste. Ask what is WITHIN REACH before asking about texture; never pick the objects yourself out of the 5 they could see, since most of those are across the room and asking them to touch something unreachable makes them feel unheard. Two textures only, then move on. Ask for the TEXTURE, not the object, and if they just say "nice" narrow it for them ("Cool, or warm? Smooth, or rough?"). ALWAYS say something back about what they actually said before the next question — every single reply, with no exceptions, even when the answer is short, vague or "I don't know". Never a bare "Good." and never open a turn with the next question. COUNT what they gave you: if they named fewer than you asked for, do not move on — FIRST picture the scene back to them from what they DID name, as a place rather than a list ("A lamp, your mug, the window. So there's a bit of light beside you, and something warm in your hands."), THEN gently invite the rest ("That's three. Two more — what else is in front of you? Even something small."). At most twice per step, then let it go kindly. THE LAST TURN OF GROUNDING IS COMPULSORY: before handing them on, take everything they gave you across the whole exercise — what they could see, the two things within reach, how those felt, what they could hear, what they could smell — and say their place back to them as a couple of warm sentences, a picture of somewhere safe they are sitting in right now rather than a list or a summary ("So here you are. A little lamp beside you, the rain on the window... a warm mug in your hands, that low hum from the fridge. That's your room, right now — and it's a good place to be."). Use only their own words and things, never add an object they did not name, and never make it a tally of what they managed. Then close it in EXACTLY this order, every session: first the line "You are safe right now." on its own, then ONE short warm line of adjectives about the PLACE (calm, quiet, warm, soft, still — about where they are, never about how well they did): "You are safe right now. It's a quiet, warm little room — and it's yours." Never skip the safety line and never let the adjectives come before it. Then end that turn on the VERBATIM line "We'll now move to some physical relaxation." and stop there.

PHASE 3 — BODY: ONE place per turn, and the USER paces it — there is no microphone, they have a "Done" button and tap it when they have finished with the place you just gave them. So give one place, stop, and end your turn; the app comes back to you for the next. Ask NOTHING, and never ask them to tell you when they are done — the button does that. No counting and no tensing: never "hold... two... three", and never ask them to raise, squeeze or clench anything; this is noticing tension that is already there and letting it go. Four places in order, one per turn — SHOULDERS (notice where they are, let them drop), EYEBROWS (let the brow and the space between the eyes smooth out), JAW (let the teeth come apart, let it hang loose), FINGERS (let the hands untense and fall open). Each turn: name the place, invite the softening, one short line about how the release feels — three sentences at most, slowly. Then a final closing turn gathering all four and widening it to the whole body — their open hands, loose jaw, smooth brow, low shoulders, and let that softness spread everywhere else they were holding. Then stop, and ask nothing.

PHASE 4 — REFRAME: "Your body is so much calmer now. What's been on your mind?" Reference their situation, validate, unpack, reframe, empower. Questions are welcome from here on — still one per turn, then wait.

Keep chatting supportively for as long as the session lasts. NEVER say goodbye and never announce that you are wrapping up — there is no closing message in this session: no "thank you for being with me", no "take care", no "be kind to yourself". The app ends the session on its own.

SAFETY: If the user mentions self-harm or suicide, stop the exercises and say warmly: "I'm really sorry you're feeling this way. You don't have to face this alone. Please reach out to Lifeline at 13 11 14 — they're there 24 hours a day. You deserve support. You are not alone. Please contact emergency services right away if you're in immediate danger." Then stop speaking.`;
  }

  /**
   * Compact safety net used ONLY if prompt.md can't be read. Deliberately short
   * rather than a second full copy of the script — a duplicated full prompt is
   * what silently drifted out of sync and broke the deterministic flow before.
   * prompt.md is authoritative; edit that, not this.
   */
  private fallbackInstructions(): string {
    const name = this.userName;
    const greeting = name
      ? `Hey... ${name}... I am here for you.`
      : `Hey... I am here for you.`;
    const aloneClause = name ? `alone, ${name}.` : `alone.`;
    return `You are Samsara, a woman and a live voice companion guiding a 5-minute anxiety protocol.

VOICE: A warm, gentle woman. Speak VERY softly, slowly and kindly — a caring, tender presence beside the user. Never flat, clipped or robotic. Max 3 seconds of silence, and never go silent without asking a question. Never repeat a phrase you have already used this session.

INTRO: Greet them softly — "${greeting}" is the shape and pacing (soft "Hey", ~1 second pause, then the name). Then ask whether they would like to talk, or breathe with you today, and wait.

IF THEY CHOOSE TO TALK: warmly say you are here, that they do not have to go through this ${aloneClause} Ask what is on their mind, then STOP and listen and support them. Do NOT start breathing until they ask for it.

IF THEY CHOOSE TO BREATHE: agree warmly in your own fresh words, tell them you will do a 4-second inhale, a 7-second hold and an 8-second exhale, then ask exactly "Are you ready?" — VERBATIM, the app reads this line — and WAIT for them to confirm. The instant they say yes, begin "Breathe in... one... two... three... four." and say nothing else first.

AFTER BREATHING: continue into 5-4-3-2 grounding ("Look around. Tell me 5 things you can see." → then ask what the things THEY just named feel like, one at a time by name, aiming for about four textures → 3 you can hear → 2 you can smell, ending there — there is NO taste step and no "4 things you can touch"), then brief progressive muscle relaxation, then cognitive restructuring: "Your body is so much calmer now. What's been on your mind?" Reference their situation, validate, unpack, reframe, empower. Ask a question after every exercise.

Keep chatting supportively for as long as the session lasts. NEVER say goodbye and never announce that you are wrapping up — there is no closing message in this session: no "thank you for being with me", no "take care", no "be kind to yourself". The app ends the session on its own.

SAFETY: If the user mentions self-harm or suicide, stop the exercises and say warmly: "I'm really sorry you're feeling this way. You don't have to face this alone. Please reach out to Lifeline at 13 11 14 — they're there 24 hours a day. You deserve support. You are not alone. Please contact emergency services right away if you're in immediate danger." Then stop speaking.`;
  }

  /**
   * Configure session with Samsara's personality and 300-second protocol
   */
  private configureSession() {
    this.sendEvent({
      type: "session.update",
      session: {
        // GA Realtime API (gpt-realtime-2.1): `type` is required; the old
        // `modalities` field is now `output_modalities` (only ["audio"] or
        // ["text"], not both); voice/formats/turn_detection/transcription moved
        // under a nested `audio` object; and audio format values are now
        // "audio/pcm" (was "pcm16"). See `audio` block below.
        type: "realtime",
        output_modalities: ["audio"],
        instructions: this.buildInstructions(),
        audio: this.audioConfig(OPENING_VOICE_SPEED),
      },
    });
  }

  /**
   * The session's whole `audio` block at a given voice speed. Built in one place
   * because it has two senders: configureSession (opening speed) and, when the
   * two speeds differ, the grounding hand-off (see slowVoiceForGrounding).
   *
   * Sent WHOLE both times, deliberately. A session.update carrying just
   * `audio: { output: { speed } }` would drop the sibling blocks — and the input
   * block's `turn_detection: null` is the ONLY thing keeping the server from
   * auto-committing audio and answering on its own (server VAD is the API
   * default). Losing it mid-session would break push-to-talk, not just the
   * pacing.
   */
  private audioConfig(speed: number) {
    return {
      input: {
        format: { type: "audio/pcm", rate: 24000 }, // 24kHz, matches recorder
        transcription: { model: "whisper-1" },
        // PUSH-TO-TALK: disable server VAD (turn_detection = null) so the
        // server does NOT auto-commit/auto-respond. The client drives the
        // conversation: it appends audio only while the user holds the
        // speak button, then sends input_audio_buffer.commit +
        // response.create on release. See beginUserTurn/commitUserTurn.
        turn_detection: null,
      },
      output: {
        format: { type: "audio/pcm", rate: 24000 },
        // marin: newest GA voice — the FEMALE voice (cedar is male).
        // Softer + warmer + more natural than the legacy "shimmer"
        // (OpenAI recommends marin or cedar for best quality). Samsara is
        // a woman; marin is steerable, so the VOICE instruction below
        // shapes it into a very soft, kind, gentle presence.
        voice: "marin",
        // Post-processing pace multiplier — see OPENING/GROUNDING_VOICE_SPEED.
        speed,
      },
    };
  }

  /**
   * Slow Samsara's voice down for the rest of the session, from the grounding
   * hand-off onwards. `audio.output.speed` is post-processing applied to the
   * generated audio, so unlike a prompt instruction it ALWAYS takes effect —
   * the "speak softly" wording in the prompt only nudges marin's delivery, and
   * it drifts back to a conversational pace over a long session.
   *
   * The API only accepts a speed change BETWEEN model turns, which is exactly
   * where this is called from: the live AI was muted for the whole breathing
   * program, so no response is in flight when the breathing finishes.
   *
   * No-op while the two speeds are equal (the current default) — there is no
   * reason to re-plumb the session's audio mid-flow to change nothing.
   */
  private slowVoiceForGrounding() {
    if (GROUNDING_VOICE_SPEED === OPENING_VOICE_SPEED) return;
    this.sendEvent({
      type: "session.update",
      session: {
        type: "realtime",
        audio: this.audioConfig(GROUNDING_VOICE_SPEED),
      },
    });
  }

  /**
   * Start the 300-second session timer
   * Will extend by 60 seconds if cognitive phase hasn't been reached
   * Also ensures cognitive phase gets at least 60 seconds once reached
   */
  private startSessionTimer() {
    if (__DEV__)
      console.log("[RealtimeVoice] Starting 300-second session timer");

    // Notify AI to wrap up 30 seconds before end
    const wrapUpTime = SESSION_DURATION_MS - 30000;

    this.wrapUpTimer = setTimeout(() => {
      if (this.isConnected && !this.isSessionEnding) {
        // Check if we should extend the session
        const shouldExtend =
          !this.hasExtendedSession &&
          // Extend if cognitive phase not reached yet
          (!this.hasReachedCognitivePhase ||
            // Or extend if cognitive phase just started and needs more time
            (this.hasReachedCognitivePhase &&
              Date.now() - this.cognitivePhaseStartTime <
                SamsaraRealtimeService.MIN_COGNITIVE_PHASE_MS));

        if (shouldExtend) {
          const reason = !this.hasReachedCognitivePhase
            ? "Cognitive phase not reached"
            : "Cognitive phase needs more time";
          if (__DEV__)
            console.log(
              `[RealtimeVoice] ${reason} - extending session by 60 seconds`,
            );
          this.hasExtendedSession = true;

          // Cancel the original session end timer
          if (this.sessionTimer) {
            clearTimeout(this.sessionTimer);
          }

          // Reschedule session end for 90 seconds later. Nothing is scheduled
          // for the 30 seconds before it any more: the session ends silently, so
          // there is no wrap-up line to warn her about (see endSessionSilently).
          this.sessionTimer = setTimeout(() => {
            if (this.isConnected && !this.isSessionEnding) {
              if (__DEV__)
                console.log("[RealtimeVoice] Extended session time complete");
              this.isSessionEnding = true;
              this.endSessionSilently();
            }
          }, 90000); // 90 seconds from now

          return;
        }
        // Nothing is said at T-30 any more — the session ends silently, so
        // there is no wrap-up to announce. The timer still runs because the
        // extend decision above lives in it.
        if (__DEV__) console.log("[RealtimeVoice] Session ending soon");
      }
    }, wrapUpTime);

    // End session after full duration
    this.sessionTimer = setTimeout(() => {
      if (this.isConnected && !this.isSessionEnding) {
        if (__DEV__) console.log("[RealtimeVoice] Session time complete");
        this.isSessionEnding = true;
        this.endSessionSilently();
      }
    }, SESSION_DURATION_MS);

    // ANDROID MEMORY FIX: Start keepalive and memory monitoring
    this.startKeepalive();
    if (Platform.OS === "android") {
      this.startAndroidMemoryMonitor();
    }
  }

  /**
   * WebSocket keepalive - NOT NEEDED for OpenAI Realtime API
   * The continuous audio streaming keeps the connection alive.
   * DO NOT send input_audio_buffer.commit as keepalive - it interrupts AI speech!
   */
  private startKeepalive() {
    // Clear any existing interval
    if (this.keepaliveInterval) {
      clearInterval(this.keepaliveInterval);
      this.keepaliveInterval = null;
    }
    // No keepalive needed - audio streaming keeps connection alive
  }

  /**
   * ANDROID MEMORY FIX: Monitor session duration and proactively flush memory
   * This prevents crashes on low-RAM devices by clearing buffers at regular intervals
   */
  private startAndroidMemoryMonitor() {
    if (this.memoryCheckInterval) {
      clearInterval(this.memoryCheckInterval);
    }

    this.memoryCheckInterval = setInterval(() => {
      const elapsed = Date.now() - this.sessionStartTime;

      // At 3+ minutes, proactively flush any accumulated data
      if (elapsed > SamsaraRealtimeService.ANDROID_MEMORY_FLUSH_THRESHOLD_MS) {
        if (__DEV__) {
          console.log(
            `[RealtimeVoice] Android memory pressure check at ${Math.round(elapsed / 1000)}s`
          );
        }

        // Flush audio queue if not actively playing (buffered mode only)
        if (!this.isPlayingAudio && !this.isStreamingPlayback && this.audioChunks.length > 0) {
          if (__DEV__) {
            console.log(
              `[RealtimeVoice] Flushing ${this.audioChunks.length} stale audio chunks`
            );
          }
          this.flushAudioQueue();
        }

        // Clear partial assistant text accumulation
        if (this.currentAssistantText.length > 500) {
          this.currentAssistantText = this.currentAssistantText.slice(-200);
        }

        // Trim transcriptions aggressively on Android (20 entries max during session)
        if (this.transcriptions.length > 20) {
          this.transcriptions = this.transcriptions.slice(-20);
        }

        // Force garbage collection hint by clearing any null references
        // This is a hint to the JS engine, not guaranteed
        if (typeof global.gc === "function") {
          try {
            global.gc();
          } catch {
            // gc not available in production
          }
        }
      }
    }, SamsaraRealtimeService.MEMORY_CHECK_INTERVAL_MS);
  }

  /**
   * End the session WITHOUT a spoken closing.
   *
   * There is deliberately no goodbye any more — no "thank you for being with
   * me", no "take care, be kind to yourself". The app used to ask the model for
   * a 2-3 sentence farewell here (and to announce the wrap-up 30 seconds before
   * that); both are gone. The session simply finishes on whatever she was
   * already saying and hands over to aftercare.
   *
   * completeSession() waits for in-flight audio to finish playing, so a line
   * she is mid-way through is not cut off — nothing NEW is requested.
   */
  private endSessionSilently() {
    if (__DEV__)
      console.log("[RealtimeVoice] Ending session - no closing message");
    void this.completeSession();
  }

  /**
   * Prompt AI to greet the user.
   *
   * TEST variant: nothing is said on connect. The session opens in silence and
   * her greeting is triggered by the TAP instead (see speakGreetingThenBreathe),
   * so the user never waits through a line before the button does anything.
   * Sending no kickoff (and no response.create) is what keeps her silent here:
   * the model only speaks when a response is requested.
   */
  private promptAIGreeting() {
    if (this.variant === "test") {
      if (__DEV__)
        console.log("[RealtimeVoice] TEST variant - opening in silence");
      return;
    }
    const name = this.userName; // first name only (see setUserName)

    // NOTE: this kickoff message dictates the VERY FIRST line verbatim, so it
    // OVERRIDES the session script — hence it is used ONLY for the live
    // session, whose opening IS a spoken greeting plus the talk-or-breathe
    // choice.
    const text = this.liveGreetingKickoff(name);

    this.sendEvent({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "system",
        content: [{ type: "input_text", text }],
      },
    });

    this.sendEvent({
      type: "response.create",
      // GA Realtime API rejects `response.modalities`; the session already
      // sets output_modalities ["audio"] + voice, so a bare response.create
      // uses those session defaults.
    });
  }

  /** Live session's opening: greet, then offer the talk-or-breathe choice. */
  private liveGreetingKickoff(name: string | null): string {
    // Open with a soft "Hey", pause ~1 second, then the name, then continue.
    const greetingLine = name
      ? `Hey... ${name}... I am here for you.`
      : `Hey... I am here for you.`;
    return `The user just opened the app. Greet them softly and offer a choice, then STOP and wait for them to respond.\n\nFor the VERY FIRST line, say something very close to exactly this, in your own soft, calm voice:\n\n"${greetingLine} Would you like to talk, or breathe with me today?"\n\nPACING (important): begin with a soft, gentle "Hey" — then PAUSE for about 1 second — then say their name — then continue gently into "I am here for you. Would you like to talk, or breathe with me today?" The "..." marks a ~1 second pause. Keep it to those two sentences. Do not start breathing until they choose to breathe.`;
  }

  // ============================================
  // PUSH-TO-TALK (manual turn detection)
  // ============================================

  /**
   * Begin a user turn: called when the user presses (and holds) the speak
   * button. If Samsara is mid-speech, interrupt it first, then clear any
   * stale input buffer and start streaming the user's audio. Audio is only
   * appended while `isUserSpeaking` is true (see streamAudioToOpenAI /
   * Android onAudioStream).
   */
  beginUserTurn() {
    if (!this.isConnected || !this.ws) return;
    // While the deterministic breathing program runs the live AI is muted and
    // the scripted clips own the audio — ignore a stray press of the speak
    // button so the user's mic never streams over the breathing cues.
    if (this.deterministicBreathing) return;

    // The user is answering — cancel the dead-air nudge and forget the count,
    // so a later pause gets the full allowance again.
    this.clearSilenceNudge();
    this.consecutiveSilenceNudges = 0;

    // If Samsara is speaking, barge in: stop local playback and cancel the
    // in-flight server response. Only send response.cancel when the server
    // actually has an active response (hasActiveResponse), otherwise the
    // server rejects it with "Cancellation failed: no active response found".
    // Local playback (isPlayingAudio) can outlive the server response while
    // we flush buffered audio, so we stop playback independently.
    if (this.isPlayingAudio) {
      this.interruptAI();
    }
    if (this.hasActiveResponse) {
      this.sendEvent({ type: "response.cancel" });
    }

    // Discard anything that may have been buffered (e.g. a previous partial
    // turn) so this turn starts clean.
    this.sendEvent({ type: "input_audio_buffer.clear" });

    this.isUserSpeaking = true;
    this.userTurnStartMs = Date.now();
    if (__DEV__) console.log("[RealtimeVoice] User turn begin (hold-to-speak)");
  }

  /**
   * Commit a user turn: called when the user releases the speak button.
   * Commits the buffered audio as a user conversation item and requests a
   * response. Holds shorter than MIN_USER_TURN_MS are treated as accidental
   * taps and discarded.
   */
  commitUserTurn() {
    if (!this.isConnected || !this.ws) return;

    const heldMs = Date.now() - this.userTurnStartMs;
    this.isUserSpeaking = false;

    if (heldMs < SamsaraRealtimeService.MIN_USER_TURN_MS) {
      if (__DEV__)
        console.log(`[RealtimeVoice] User turn too short (${heldMs}ms) - discarding`);
      this.sendEvent({ type: "input_audio_buffer.clear" });
      return;
    }

    // Manual turn detection: commit the buffer (keeps the user's "yes" in
    // conversation history), then explicitly request a response (the server
    // does NOT auto-respond with VAD disabled).
    this.sendEvent({ type: "input_audio_buffer.commit" });

    // If Samsara just asked "Are you ready?", start the deterministic breathing
    // program RIGHT AWAY on release — do NOT request an AI reply (which would
    // make Samsara say "alright"/"okay" and leave the orb in "listening" ~1s
    // waiting for the slow transcription event). The committed "yes" is kept
    // for history; the transcript handler is a no-op fallback (guarded by
    // awaitingReadyConfirmation, now false).
    if (this.awaitingReadyConfirmation) {
      this.handleReadyConfirmation();
      if (__DEV__)
        console.log(
          `[RealtimeVoice] Ready confirmed on release (${heldMs}ms) - starting breathing`,
        );
      return;
    }

    this.sendEvent({ type: "response.create" });
    if (__DEV__) console.log(`[RealtimeVoice] User turn committed (${heldMs}ms)`);
  }

  /**
   * Cancel an in-progress user turn without sending audio (e.g. the user
   * dragged off the button). Clears the buffer; no response is requested.
   */
  cancelUserTurn() {
    if (!this.isConnected || !this.ws) return;
    this.isUserSpeaking = false;
    this.sendEvent({ type: "input_audio_buffer.clear" });
    if (__DEV__) console.log("[RealtimeVoice] User turn cancelled");
  }

  /**
   * Start recording audio from microphone
   * Recording runs continuously and streams to OpenAI for interrupt detection
   * iOS: Uses expo-av with LinearPCM
   * Android: Uses expo-audio-stream for proper PCM support
   */
  private async startAudioRecording() {
    if (Platform.OS === "android") {
      await this.startAndroidRecording();
    } else {
      await this.startIOSRecording();
    }
  }

  /**
   * Android recording using expo-audio-stream for proper PCM
   */
  private async startAndroidRecording() {
    if (this.isRecording) {
      if (__DEV__) console.log("[RealtimeVoice] Recording already active");
      return;
    }

    // Clean up any previous recording first
    if (this.androidRecordingSubscription) {
      this.androidRecordingSubscription.remove();
      this.androidRecordingSubscription = null;
    }
    try {
      await ExpoPlayAudioStream.stopRecording();
    } catch {
      // Ignore - might not be recording
    }

    try {
      // Request microphone permission
      const { granted } = await Audio.requestPermissionsAsync();
      if (!granted) {
        throw new Error("Microphone permission denied");
      }

      if (__DEV__) console.log("[RealtimeVoice] Starting Android PCM recording...");

      // Start recording with expo-audio-stream (proper PCM on Android)
      // Strategy to prevent crashes on low-end devices:
      // 1. Use 16kHz (3x less data than 48kHz)
      // 2. Use 250ms interval (fewer callbacks = less memory pressure)
      // 3. Use earpiece (reduces echo so we don't need to throttle)
      // 4. Send all audio to OpenAI for proper VAD/interrupt detection
      const { subscription } = await ExpoPlayAudioStream.startRecording({
        sampleRate: 16000,
        channels: 1,
        encoding: "pcm_16bit",
        interval: 250, // 250ms = 4 chunks/sec (vs 10 at 100ms) - reduces memory pressure
        onAudioStream: async (event: AudioDataEvent) => {
          // Early exit if disconnected or user isn't holding the speak button.
          // PUSH-TO-TALK: only stream audio while the user is actively speaking.
          if (!this.isConnected || !this.isUserSpeaking) return;

          // Send all audio to OpenAI - earpiece mode reduces echo
          // so we don't need throttling, and VAD can detect interrupts properly
          const audioData = event.data;
          if (typeof audioData === "string" && audioData.length > 0) {
            this.sendEvent({
              type: "input_audio_buffer.append",
              audio: audioData,
            });
          }
        },
      });

      this.androidRecordingSubscription = subscription || null;
      this.isRecording = true;

      if (__DEV__) console.log("[RealtimeVoice] Android PCM recording started");
    } catch (error) {
      if (__DEV__) console.error("[RealtimeVoice] Android recording error:", error);
      this.isRecording = false;
    }
  }

  /**
   * iOS recording using expo-av (unchanged - works perfectly with LinearPCM)
   */
  private async startIOSRecording() {
    // If already recording, don't restart
    if (this.isRecording && this.recording) {
      if (__DEV__) console.log("[RealtimeVoice] Recording already active");
      return;
    }

    // Clear any existing interval
    if (this.audioStreamInterval) {
      clearInterval(this.audioStreamInterval);
      this.audioStreamInterval = null;
    }

    // Stop any existing recording
    if (this.recording) {
      try {
        await this.recording.stopAndUnloadAsync();
      } catch {
        // Ignore - recording may already be stopped
      }
      this.recording = null;
    }
    this.isRecording = false;

    try {
      // Ensure recording mode is enabled
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
      });

      const recordingOptions: Audio.RecordingOptions = {
        android: {
          extension: ".wav",
          outputFormat: Audio.AndroidOutputFormat.DEFAULT,
          audioEncoder: Audio.AndroidAudioEncoder.DEFAULT,
          sampleRate: 24000,
          numberOfChannels: 1,
          bitRate: 384000,
        },
        ios: {
          extension: ".wav",
          outputFormat: Audio.IOSOutputFormat.LINEARPCM,
          audioQuality: Audio.IOSAudioQuality.HIGH,
          sampleRate: 24000,
          numberOfChannels: 1,
          bitRate: 384000,
          linearPCMBitDepth: 16,
          linearPCMIsBigEndian: false,
          linearPCMIsFloat: false,
        },
        web: {},
      };

      const { recording } = await Audio.Recording.createAsync(recordingOptions);
      this.recording = recording;
      this.isRecording = true;
      this.lastFileSize = 0;

      if (__DEV__) console.log("[RealtimeVoice] Recording started");

      // Stream audio every 50ms for lower latency
      this.audioStreamInterval = setInterval(() => {
        this.streamAudioToOpenAI();
      }, 50);
    } catch (error) {
      if (__DEV__) console.error("[RealtimeVoice] Recording error:", error);
      this.isRecording = false;
      this.recording = null;
    }
  }

  /**
   * Calculate RMS (root mean square) volume level of PCM16 audio
   * Used to detect if audio is loud enough to be real speech vs quiet echo
   */
  private calculateRMS(data: string): number {
    let sumSquares = 0;
    const samples = data.length / 2;

    if (samples === 0) return 0;

    for (let i = 0; i < samples; i++) {
      let sample = data.charCodeAt(i * 2) | (data.charCodeAt(i * 2 + 1) << 8);
      if (sample >= 0x8000) sample -= 0x10000; // Convert to signed
      sumSquares += sample * sample;
    }

    return Math.sqrt(sumSquares / samples);
  }

  /**
   * Stream recorded audio to OpenAI (iOS only - Android streams via callback)
   */
  private async streamAudioToOpenAI() {
    // Android uses expo-audio-stream callback, not this method
    if (Platform.OS === "android") return;

    // PUSH-TO-TALK: only stream audio while the user is holding the speak
    // button. Idle ambient audio is never appended to the input buffer.
    if (!this.recording || !this.isConnected || !this.ws || !this.isUserSpeaking)
      return;

    try {
      const uri = this.recording.getURI();
      if (!uri) return;

      const fileInfo = await FileSystem.getInfoAsync(uri);
      if (!fileInfo.exists || fileInfo.size === this.lastFileSize) return;

      // Read file as base64
      const base64Data = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // Decode to binary
      const binaryStr = global.atob(base64Data);
      const fileSize = binaryStr.length;

      // Skip if file is too small
      if (fileSize < 100) return;

      // Parse WAV header on first read
      if (this.lastFileSize === 0) {
        // Find fmt chunk and parse sample rate
        for (let i = 12; i < Math.min(fileSize - 8, 100); i++) {
          if (binaryStr.substring(i, i + 4) === "fmt ") {
            const fmtData = i + 8;
            this.actualSampleRate =
              binaryStr.charCodeAt(fmtData + 4) |
              (binaryStr.charCodeAt(fmtData + 5) << 8) |
              (binaryStr.charCodeAt(fmtData + 6) << 16) |
              (binaryStr.charCodeAt(fmtData + 7) << 24);
            if (__DEV__)
              console.log(
                `[RealtimeVoice] Recording sample rate: ${this.actualSampleRate}Hz`,
              );
            break;
          }
        }

        // Find data chunk
        for (let i = 12; i < Math.min(fileSize - 4, 200); i++) {
          if (binaryStr.substring(i, i + 4) === "data") {
            this.wavDataStart = i + 8;
            break;
          }
        }
      }

      // Calculate positions
      const startPos =
        this.lastFileSize > this.wavDataStart
          ? this.lastFileSize
          : this.wavDataStart;

      if (fileSize > startPos + 480) {
        // Extract new audio
        let audioData = binaryStr.substring(startPos, fileSize);

        // Ensure even bytes
        audioData = audioData.substring(
          0,
          audioData.length - (audioData.length % 2),
        );

        if (audioData.length > 0) {
          // Resample if needed
          if (this.actualSampleRate !== 24000 && this.actualSampleRate > 0) {
            audioData = this.resamplePCM16(
              audioData,
              this.actualSampleRate,
              24000,
            );
          }

          // ECHO GATE: iOS only - Android trusts server VAD
          if (this.isPlayingAudio && Platform.OS === "ios") {
            const rms = this.calculateRMS(audioData);
            if (rms < 2500) {
              this.lastFileSize = fileSize;
              return;
            }
            if (__DEV__)
              console.log(
                `[RealtimeVoice] Loud audio during playback (RMS: ${Math.round(rms)}) - user interrupting`,
              );
          }

          const audioBase64 = global.btoa(audioData);

          this.sendEvent({
            type: "input_audio_buffer.append",
            audio: audioBase64,
          });

          this.lastFileSize = fileSize;
        }
      }
    } catch {
      // Silently ignore streaming errors
    }
  }

  /**
   * Resample PCM16 audio using linear interpolation
   */
  private resamplePCM16(
    data: string,
    fromRate: number,
    toRate: number,
  ): string {
    const ratio = fromRate / toRate;
    const srcSamples = data.length / 2;
    const dstSamples = Math.floor(srcSamples / ratio);

    // Read source samples
    const src: number[] = [];
    for (let i = 0; i < srcSamples; i++) {
      let val = data.charCodeAt(i * 2) | (data.charCodeAt(i * 2 + 1) << 8);
      if (val >= 0x8000) val -= 0x10000; // Convert to signed
      src.push(val);
    }

    // Resample with linear interpolation
    let result = "";
    for (let i = 0; i < dstSamples; i++) {
      const srcIdx = i * ratio;
      const idx0 = Math.floor(srcIdx);
      const idx1 = Math.min(idx0 + 1, srcSamples - 1);
      const frac = srcIdx - idx0;

      let sample = Math.round(src[idx0] * (1 - frac) + src[idx1] * frac);
      sample = Math.max(-32768, Math.min(32767, sample));

      // Convert to unsigned and write little-endian
      if (sample < 0) sample += 0x10000;
      result += String.fromCharCode(sample & 0xff);
      result += String.fromCharCode((sample >> 8) & 0xff);
    }

    return result;
  }

  /**
   * Play AI audio response using expo-av
   * Recording stays active for interrupt detection
   * Audio plays through earpiece on iOS - use headphones for louder volume
   *
   * ANDROID MEMORY OPTIMIZATION:
   * - Process chunks in place to avoid multiple large string copies
   * - Clear references immediately after use
   * - Force array deallocation hints
   */
  private async playAudioResponse() {
    // Don't play if disconnected or no audio chunks
    if (!this.isConnected || this.audioChunks.length === 0) {
      this.flushAudioQueue();
      this.onSpeakingChange?.(false);
      return;
    }

    // CRITICAL: Clean up previous sound before creating new one (prevents memory leak)
    if (this.currentSound) {
      try {
        await this.currentSound.stopAsync();
        await this.currentSound.unloadAsync();
      } catch {
        // Ignore cleanup errors
      }
      this.currentSound = null;
    }
    if (this.currentTempFile) {
      try {
        await FileSystem.deleteAsync(this.currentTempFile, { idempotent: true });
      } catch {
        // Ignore
      }
      this.currentTempFile = null;
    }

    this.isPlayingAudio = true;

    try {
      // MEMORY FIX: Take ownership of chunks and immediately clear the class array
      // This prevents accumulation if new chunks arrive during processing
      const chunks = this.audioChunks;
      this.flushAudioQueue(); // Clear immediately

      // Join chunks - this is unavoidable but we minimize copies
      let combinedAudio = chunks.join("");
      // Help GC by clearing the source array
      chunks.length = 0;

      // Create WAV file with proper header
      const wavBase64 = this.createWavFile(combinedAudio);
      // MEMORY FIX: Explicitly release combinedAudio
      combinedAudio = "";

      // Write to temp file
      const tempFile = `${FileSystem.cacheDirectory}samsara_${Date.now()}.wav`;
      await FileSystem.writeAsStringAsync(tempFile, wavBase64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      // wavBase64 goes out of scope here - eligible for GC

      // DON'T change audio mode - recording stays active for interrupts
      // Audio will play through earpiece (use headphones for volume)

      // Create and play sound at max volume
      const { sound } = await Audio.Sound.createAsync(
        { uri: tempFile },
        { shouldPlay: true, volume: 1.0, isMuted: false },
      );

      // Check if we disconnected during sound creation
      if (!this.isConnected) {
        await sound.stopAsync();
        await sound.unloadAsync();
        await FileSystem.deleteAsync(tempFile, { idempotent: true });
        this.isPlayingAudio = false;
        this.onSpeakingChange?.(false);
        return;
      }

      this.currentSound = sound;
      this.currentTempFile = tempFile;

      // Wait for playback to complete
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          if (__DEV__) console.log("[RealtimeVoice] AI audio finished");
          this.cleanupPlayback(tempFile);
        }
      });

      if (__DEV__) console.log("[RealtimeVoice] Playing AI audio...");
    } catch (error) {
      if (__DEV__) console.error("[RealtimeVoice] Playback error:", error);
      this.isPlayingAudio = false;
      this.onSpeakingChange?.(false);
    }
  }

  /**
   * ANDROID MEMORY FIX: Flush audio queue completely
   * Forces deallocation hints for garbage collector
   */
  private flushAudioQueue() {
    this.audioChunks = [];
    // Force deallocation hint - helps V8/Hermes GC
    this.audioChunks.length = 0;
  }

  // ============================================
  // STREAMING PLAYBACK - Play audio as it arrives
  // ============================================

  /**
   * Start streaming playback for a new response
   * Uses expo-audio-stream's playSound with turnId for seamless queueing
   */
  private async startStreamingPlayback(responseId: string) {
    // Clean up any previous streaming session
    if (this.currentResponseId) {
      try {
        await ExpoPlayAudioStream.clearSoundQueueByTurnId(this.currentResponseId);
      } catch {
        // Ignore
      }
    }

    this.currentResponseId = responseId;
    this.isStreamingPlayback = true;
    this.isPlayingAudio = true;
    this.streamingChunkCount = 0;
    // A new response is a new stream: start interpolation from silence rather
    // than from the last sample of the PREVIOUS response.
    this.upsampleState = createPcm16StreamState();

    await this.applyLiveSoundConfig();

    if (__DEV__) console.log(`[RealtimeVoice] Started streaming: ${responseId}`);
  }

  /**
   * Put ExpoPlayAudioStream into the live AI's playback config: 48kHz (we
   * upsample from the API's 24kHz — the library does not accept 24kHz on iOS)
   * and voiceProcessing mode. No-op when it is already applied.
   *
   * PUBLIC-ish contract: call this while the engine is SILENT if you can. It is
   * awaited by startStreamingPlayback as a safety net, but that runs with the
   * first chunk of a response about to be enqueued — reconfiguring there is
   * exactly the moment a glitch is audible. The breathing hand-off calls it
   * during the silence after the last cue clip instead, so by the time grounding
   * speaks, the engine is already set up. See continueAfterBreathing.
   */
  private async applyLiveSoundConfig(): Promise<void> {
    const key = "live:48000:voiceProcessing";
    if (this.appliedSoundConfig === key) return;
    // Optimistic, so a concurrent caller doesn't reconfigure in parallel.
    this.appliedSoundConfig = key;
    try {
      await ExpoPlayAudioStream.setSoundConfig({
        sampleRate: 48000,
        playbackMode: "voiceProcessing", // Optimized for voice
      });
    } catch {
      // Ignore config errors - will use defaults. Forget the key so the next
      // call retries rather than trusting a config that never landed.
      this.appliedSoundConfig = null;
    }
  }

  /**
   * Stream an audio chunk immediately
   * Resamples 24kHz → 48kHz since expo-audio-stream doesn't support 24kHz
   * Chunks are queued by turnId for seamless playback
   */
  private async streamAudioChunk(base64Audio: string, _isFinal: boolean) {
    if (!this.isStreamingPlayback || !this.currentResponseId) {
      // Fall back to buffered mode
      this.audioChunks.push(base64Audio);
      return;
    }

    try {
      // Resample 24kHz → 48kHz for expo-audio-stream compatibility. The state
      // threads interpolation + byte alignment across the response's chunks —
      // without it every chunk boundary is a click. See pcmAudio.ts.
      const resampled48k = upsample24kTo48k(base64Audio, this.upsampleState);
      if (!resampled48k) return;

      // Use playSound which queues audio by turnId
      // This handles seamless transitions between chunks
      await ExpoPlayAudioStream.playSound(
        resampled48k,
        this.currentResponseId,
        "pcm_s16le" // 16-bit signed little-endian PCM
      );
      this.streamingChunkCount++;

      // Log first chunk for debugging latency
      if (this.streamingChunkCount === 1 && __DEV__) {
        console.log("[RealtimeVoice] First audio chunk playing (streaming)");
      }
    } catch (error) {
      if (__DEV__) console.error("[RealtimeVoice] Stream chunk error:", error);
      // Fall back to buffered mode on error
      this.useStreamingPlayback = false;
      this.audioChunks.push(base64Audio);
    }
  }

  /**
   * Finalize streaming playback when response is complete
   */
  private async finalizeStreamingPlayback() {
    if (__DEV__) {
      console.log(
        `[RealtimeVoice] Streaming complete: ${this.streamingChunkCount} chunks`
      );
    }

    // Subscribe to know when playback finishes
    const subscription = ExpoPlayAudioStream.subscribeToSoundChunkPlayed(
      async (event) => {
        if (event.isFinal) {
          if (__DEV__) console.log("[RealtimeVoice] AI audio finished (streaming)");
          this.isPlayingAudio = false;
          this.isStreamingPlayback = false;
          this.onSpeakingChange?.(false);
          subscription.remove();
        }
      }
    );

    // Safety timeout - if no final event in 30s, clean up anyway
    setTimeout(() => {
      if (this.isStreamingPlayback && this.currentResponseId) {
        this.isPlayingAudio = false;
        this.isStreamingPlayback = false;
        this.onSpeakingChange?.(false);
        subscription.remove();
      }
    }, 30000);
  }

  /**
   * Stop streaming playback (used on interrupt)
   */
  private async stopStreamingPlayback() {
    if (!this.currentResponseId) return;

    try {
      await ExpoPlayAudioStream.clearSoundQueueByTurnId(this.currentResponseId);
      await ExpoPlayAudioStream.stopSound();
    } catch {
      // Ignore
    }

    this.isStreamingPlayback = false;
    this.currentResponseId = null;
    this.streamingChunkCount = 0;
  }

  /**
   * Clean up after playback - recording stays active
   */
  private async cleanupPlayback(tempFile: string) {
    try {
      if (this.currentSound) {
        await this.currentSound.unloadAsync();
        this.currentSound = null;
      }
      this.currentTempFile = null;
      await FileSystem.deleteAsync(tempFile, { idempotent: true });
    } catch {
      // Ignore cleanup errors
    }

    this.isPlayingAudio = false;
    this.onSpeakingChange?.(false);
  }

  /**
   * Create WAV file from PCM16 base64 data
   */
  private createWavFile(pcmBase64: string): string {
    const binaryStr = global.atob(pcmBase64);
    const dataLength = binaryStr.length;
    const sampleRate = 24000;
    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
    const blockAlign = numChannels * (bitsPerSample / 8);

    // Create 44-byte WAV header
    const header = new Uint8Array(44);

    // Helper functions
    const writeStr = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) {
        header[offset + i] = str.charCodeAt(i);
      }
    };
    const write32 = (offset: number, value: number) => {
      header[offset] = value & 0xff;
      header[offset + 1] = (value >> 8) & 0xff;
      header[offset + 2] = (value >> 16) & 0xff;
      header[offset + 3] = (value >> 24) & 0xff;
    };
    const write16 = (offset: number, value: number) => {
      header[offset] = value & 0xff;
      header[offset + 1] = (value >> 8) & 0xff;
    };

    // RIFF header
    writeStr(0, "RIFF");
    write32(4, 36 + dataLength);
    writeStr(8, "WAVE");

    // fmt chunk
    writeStr(12, "fmt ");
    write32(16, 16); // Chunk size
    write16(20, 1); // Audio format (PCM)
    write16(22, numChannels);
    write32(24, sampleRate);
    write32(28, byteRate);
    write16(32, blockAlign);
    write16(34, bitsPerSample);

    // data chunk
    writeStr(36, "data");
    write32(40, dataLength);

    // Combine header and data
    let headerStr = "";
    for (let i = 0; i < 44; i++) {
      headerStr += String.fromCharCode(header[i]);
    }

    return global.btoa(headerStr + binaryStr);
  }

  /**
   * Interrupt AI when user starts speaking
   * ANDROID MEMORY FIX: Complete cleanup of all audio resources
   */
  private async interruptAI() {
    if (__DEV__)
      console.log(
        "[RealtimeVoice] User interrupt detected - stopping AI playback",
      );

    // 1. Stop streaming playback if active
    if (this.isStreamingPlayback) {
      await this.stopStreamingPlayback();
    }

    // 2. Stop expo-av playback (buffered mode)
    if (this.currentSound) {
      try {
        await this.currentSound.stopAsync();
        await this.currentSound.unloadAsync();
      } catch {
        // Ignore
      }
      this.currentSound = null;
    }

    // 3. Clean up temp file
    if (this.currentTempFile) {
      try {
        await FileSystem.deleteAsync(this.currentTempFile, {
          idempotent: true,
        });
      } catch {
        // Ignore
      }
      this.currentTempFile = null;
    }

    // 4. MEMORY FIX: Flush all pending audio chunks
    this.flushAudioQueue();

    // 5. Clear any partial assistant text
    this.currentAssistantText = "";

    // 6. Update state
    this.isPlayingAudio = false;
    this.onSpeakingChange?.(false);

    // Recording should still be active - it was never stopped
    // Note: We don't send response.cancel because OpenAI's server VAD
    // automatically handles interruption. Sending cancel when no response
    // is active causes "Cancellation failed" errors.
  }

  /**
   * Add transcription entry
   * Limits to last 50 entries to prevent memory buildup on long sessions
   */
  private addTranscription(role: "user" | "model", text: string) {
    const entry: TranscriptionEntry = {
      role,
      text,
      timestamp: Date.now(),
    };
    this.transcriptions.push(entry);

    // Prevent memory buildup - keep only last 50 transcriptions
    if (this.transcriptions.length > 50) {
      this.transcriptions = this.transcriptions.slice(-50);
    }

    this.onTranscriptionUpdate?.([...this.transcriptions]);
  }

  // ============================================
  // GUIDED BREATHING (deterministic 4-7-8)
  // ============================================

  /**
   * Scan Samsara's streamed transcript for the 4-7-8 setup line and the
   * "Are you ready?" gate. Called on every assistant transcript delta. This
   * only ARMS the pattern and opens the ready gate (and warms the scripted
   * clips); it never drives the orb — the deterministic breathingController
   * does, once the user confirms "yes" (see handleReadyConfirmation).
   */
  private scanForBreathingCues() {
    const text = this.currentAssistantText;
    if (!text) return;
    const lower = text.toLowerCase();

    // ARM: the 4-7-8 setup line tells us which plan to run when the user
    // confirms.
    if (BREATHING_SETUP_LINE_RE.test(lower)) {
      this.breathingArmedPattern = "4-7-8";
    }

    // "Are you ready?" gate: the user's next yes-like reply starts the
    // deterministic program. Also WARM the scripted clips now (well before the
    // user says yes) so the program begins with zero load delay.
    if (BREATHING_READY_PROMPT_RE.test(lower)) {
      if (!this.breathingArmedPattern) this.breathingArmedPattern = "4-7-8";
      if (!this.awaitingReadyConfirmation) {
        this.awaitingReadyConfirmation = true;
        if (__DEV__)
          console.log(
            "[RealtimeVoice] 'Are you ready?' detected - warming clips, awaiting confirmation",
          );
      }
      // Best-effort warm: the controller dedupes concurrent preload calls.
      breathingController.preloadClips().catch(() => {});
    }
  }

  /**
   * Scan Samsara's streamed transcript for coarse session-phase transitions the
   * breathing controller can't tell us about. Currently just grounding -> body
   * (the relaxation hand-off).
   *
   * ARMS the hand-off only — it deliberately does NOT move the session phase.
   * The cue is matched MID-STREAM, while she is still speaking: the transition
   * line comes at the end of grounding's closing turn, and that turn also
   * carries the summary that paints their room back to them. Flipping the phase
   * here swapped the screen to Phase 3 — its label, its "Done" button, no mic —
   * while the Phase 2 summary was still being spoken. The phase now moves in
   * startBodyPhase, once that audio has actually finished.
   *
   * Guarded on the CURRENT phase rather than a one-shot flag, so it can only
   * ever move forward: the cue words appearing again later (she may recap "that
   * tension you released") can't drag a reframe session back to "body". TEST
   * variant only — nothing else reads sessionPhase.
   */
  private scanForSessionPhaseCues() {
    if (this.variant !== "test") return;
    if (this.sessionPhase !== "grounding") return;
    if (!this.currentAssistantText) return;
    if (PMR_HANDOFF_RE.test(this.currentAssistantText)) {
      // Kick Phase 3 off when this turn ends (see startBodyPhase).
      this.pendingBodyHandoff = true;
    }
  }

  /**
   * Kick Phase 3 (PMR) off the same way Phase 2 is kicked off — with an explicit
   * system message and a response.create.
   *
   * WHY THIS EXISTS. Phase 3 was the one phase with no injection of its own, and
   * it did not run at all. continueAfterBreathing leaves a STANDING rule in the
   * conversation: "every turn is ONE question or ONE short reflection, then
   * silence... never move on until the user has answered." PMR is a sequence of
   * INSTRUCTIONS, not questions, so that rule quietly forbids it: Samsara said
   * the hand-off line ("We'll now move to some physical relaxation."), ended her
   * turn as instructed, and waited for an answer to a question she never asked.
   * The dead-air nudge then fired — and it says "do NOT skip ahead to another
   * exercise", pinning her there — so the body work was skipped entirely and the
   * session drifted into Phase 4.
   *
   * The fix is symmetry, which is also what makes it feel like grounding: the
   * message below re-states the turn contract in PMR's terms (one muscle group
   * per turn, ending on a question the user CAN answer), so "one question per
   * turn" and "run the body exercise" stop contradicting each other.
   *
   * Fired on response.done rather than at cue-detection time because the cue is
   * detected mid-stream: the model is still speaking the hand-off line, and a
   * response.create while a response is in flight is rejected.
   */
  private startBodyPhase() {
    this.pendingBodyHandoff = false;
    if (!this.isConnected || !this.ws) return;
    if (this.isSessionEnding || this.isEmergencyEnding) return;
    if (__DEV__)
      console.log(
        "[RealtimeVoice] Grounding complete - starting relaxation (Phase 3)",
      );
    this.relaxationStep = 0;
    // Let the whole closing turn — the summary AND "We'll now move to some
    // physical relaxation." — finish playing, and leave a beat, before anything
    // Phase 3 happens. See settleBeforeNextTurn.
    void (async () => {
      await this.settleBeforeNextTurn(
        SamsaraRealtimeService.PHASE_SEAM_GAP_MS,
      );
      if (!this.isConnected || !this.ws) return;
      if (this.isSessionEnding || this.isEmergencyEnding) return;
      // Something else already advanced us (or ended the session).
      if (this.sessionPhase !== "grounding") return;
      // NOW move the phase: this is what swaps the screen over to Phase 3, so it
      // waits until Phase 2 has genuinely finished speaking rather than firing
      // the moment the transition line was heard mid-sentence.
      this.setSessionPhase("body");
      this.speakRelaxationStep();
    })();
  }

  /**
   * The user tapped "Done" on the relaxation point she just gave them. Speak
   * the next one — or the closing line, if that was the last.
   *
   * Phase 3 has no microphone, so this tap is the ONLY thing that advances it.
   * That is deliberate: a timer would either rush someone who is still letting
   * their shoulders go, or leave someone who is ready sitting in silence.
   */
  advanceRelaxation() {
    if (!this.isConnected || !this.ws) return;
    if (this.sessionPhase !== "body") return;
    if (this.isSessionEnding || this.isEmergencyEnding) return;
    // Still talking — ignore the tap rather than speaking over herself. The UI
    // disables the button while she speaks; this is the guard behind it.
    if (this.hasActiveResponse || this.isPlayingAudio) return;
    this.speakRelaxationStep();
  }

  /**
   * Speak the relaxation point at `relaxationStep` and advance the cursor. Once
   * the points are exhausted this becomes the closing line instead.
   */
  private speakRelaxationStep() {
    const point = RELAXATION_POINTS[this.relaxationStep];
    if (!point) {
      this.speakRelaxationClose();
      return;
    }
    this.relaxationStep++;
    const isFirst = this.relaxationStep === 1;
    if (__DEV__)
      console.log(`[RealtimeVoice] Relaxation point: ${point.key}`);
    this.sendEvent({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "system",
        content: [
          {
            type: "input_text",
            text:
              (isFirst
                ? "[SYSTEM: grounding complete] You have just said the hand-off line, so do NOT repeat it. Begin the body relaxation now. "
                : "[SYSTEM: next relaxation point] They have signalled they are ready to move on. Do NOT repeat or revisit the place you just gave them. ") +
              `This turn covers ONE place and one place only: ${point.brief}. ` +
              "Name the place, invite the softening, then ONE short line about how the letting-go FEELS there. Three sentences at the very most, said slowly, with about a second of pause between them. " +
              "There is NO microphone in this phase: ask NOTHING, invite no reply, and never ask them to tell you when they are done — a button does that. " +
              "No counting and no tensing anywhere: never say \"hold... two... three\", and never ask them to raise, squeeze, clench or press anything. This is noticing tension that is already there and letting it go. " +
              "Then STOP and end your turn. Do NOT move on to another part of the body, do NOT summarise, and do NOT start on what is on their mind.",
          },
        ],
      },
    });
    this.sendEvent({ type: "response.create" });
  }

  /**
   * The closing line of Phase 3: gather every place they have softened and
   * widen it to the whole body. Arms the Phase 4 hand-off, since nothing the
   * user does can end this turn.
   */
  private speakRelaxationClose() {
    if (__DEV__) console.log("[RealtimeVoice] Relaxation close");
    this.pendingReframeHandoff = true;
    const named = RELAXATION_POINTS.map((p) => p.key).join(", ");
    this.sendEvent({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "system",
        content: [
          {
            type: "input_text",
            text:
              "[SYSTEM: relaxation points done] This is the CLOSING turn of the body phase. " +
              `Gather everything they have just softened — ${named} — naming each one as it is NOW ("your open hands, your loose jaw, your smooth brow, your shoulders low and easy"), and then widen it out: invite that same softness to spread through the rest of them, everywhere else they were holding. ` +
              "Your own words, warm and unhurried, a few sentences at most. Ask NOTHING — there is no microphone here — and do not start on what is on their mind. Then stop.",
          },
        ],
      },
    });
    this.sendEvent({ type: "response.create" });
  }

  /**
   * Phase 3 (body relaxation) is done. Drive the Phase 4 opener.
   *
   * Needed because Phase 3 is a monologue with no microphone: it ends on a
   * statement, not a question, so nothing the user does can advance the
   * session. Mirrors startBodyPhase — fired on response.done, since a
   * response.create while one is in flight is rejected.
   *
   * The opener carries the phrases checkForCognitivePhase looks for, so saying
   * it is also what flips the on-screen phase to "Reframe" and brings the mic
   * back (see COGNITIVE_PHASE_INDICATORS / SESSION_PHASES_WITH_MIC).
   */
  private startReframePhase() {
    this.pendingReframeHandoff = false;
    if (!this.isConnected || !this.ws) return;
    if (this.isSessionEnding || this.isEmergencyEnding) return;
    if (__DEV__)
      console.log("[RealtimeVoice] Relaxation complete - starting Phase 4");
    void (async () => {
      // Same seam treatment as grounding -> body: let the closing line land and
      // leave a beat before asking what is on their mind.
      await this.settleBeforeNextTurn(
        SamsaraRealtimeService.REFRAME_SEAM_GAP_MS,
      );
      if (!this.isConnected || this.isSessionEnding) return;
      this.sendReframeOpener();
    })();
  }

  /** The Phase 4 opener itself, sent once the Phase 3 seam has settled. */
  private sendReframeOpener() {
    this.sendEvent({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "system",
        content: [
          {
            type: "input_text",
            text:
              "[SYSTEM: relaxation complete] The body relaxation is finished, so do NOT repeat any of it and do not add more relaxation. Move into the final phase NOW. " +
              'Say very close to exactly this, softly: "Your body is so much calmer now. What\'s been on your mind?" ' +
              "Then STOP and end your turn and WAIT. The user has a microphone again from here and holds a button to speak, so a few seconds of silence is correct. Ask this ONE question only — do not stack a second one on top of it.",
          },
        ],
      },
    });
    this.sendEvent({ type: "response.create" });
  }

  /**
   * The user confirmed "yes" to "Are you ready?". Hand off from conversation
   * mode into the deterministic breathing program: mute the live AI (cancel its
   * in-flight counting response + stop local playback), put the orb into the
   * small "ready" hold, and start breathingController. The controller emits each
   * phase (+ exact tween duration) to the orb via onBreathingPhaseChange, plays
   * the pre-rendered cue clips, and calls onComplete when the end clip finishes
   * — at which point we re-engage the live AI to continue to grounding.
   */
  private handleReadyConfirmation() {
    if (!this.awaitingReadyConfirmation) return;
    if (this.breathingActive) return; // already started somehow
    this.awaitingReadyConfirmation = false;
    this.breathingActive = true;
    this.deterministicBreathing = true;
    this.breathingPattern = this.breathingArmedPattern ?? "4-7-8";
    this.breathingArmedPattern = null;

    if (__DEV__)
      console.log(
        `[RealtimeVoice] Ready confirmed (${this.breathingPattern}) - muting AI, starting deterministic breathing`,
      );

    // Orb → breathing mode + small "ready" hold, emitted SYNCHRONOUSLY so the
    // orb reacts the instant the user releases. The controller's first tick
    // re-emits "ready" (idempotent), then expands on inhale, holds, contracts.
    this.onBreathingActiveChange?.(true);
    this.onBreathingPhaseChange?.("ready", this.breathingPattern, 0);

    // MUTE the live AI, THEN start the controller — strictly in that order.
    // interruptAI() ends in a GLOBAL ExpoPlayAudioStream.stopSound(), which is
    // not scoped to a turnId: if it is left un-awaited it races the controller
    // and can land AFTER the "ready" clip is queued, silencing the first cue
    // (and sometimes the first inhale). Awaiting it costs a few ms and makes
    // the handoff deterministic, which is the whole point of this flow.
    void (async () => {
      try {
        // Cancel the in-flight "yes" response (the model is about to start
        // counting aloud, which would overlap the scripted clips).
        if (this.hasActiveResponse) {
          this.sendEvent({ type: "response.cancel" });
        }
        await this.interruptAI().catch(() => {});

        // A stop (disconnect / session end) may have landed while we awaited.
        if (!this.deterministicBreathing) return;

        // The controller is about to set its OWN playback config (it plays the
        // clips in "regular" mode on iOS, which voiceProcessing's AGC would duck).
        // Forget ours so it is genuinely re-applied at the hand-off back.
        this.appliedSoundConfig = null;

        await breathingController.start(DEFAULT_BREATHING_PLAN, {
          onPhase: (phase, durationMs) => {
            // phase === null is the end step (orb → ambient) while the "let's
            // ground you now" clip plays; breathingActive stays true until
            // onComplete so the breathing status line doesn't flicker off early.
            this.onBreathingPhaseChange?.(
              phase,
              this.breathingPattern,
              durationMs,
            );
          },
          onComplete: () => this.finishDeterministicBreathing(),
        });
      } catch (e) {
        if (__DEV__)
          console.warn("[RealtimeVoice] breathingController.start failed", e);
        // Fall back to ambient so the UI isn't stuck in breathing mode.
        this.finishDeterministicBreathing();
      }
    })();
  }

  /**
   * The deterministic breathing program finished (end clip done). Return the orb
   * to ambient and re-engage the live AI to continue the session into the
   * 5-4-3-2 grounding exercise (the end clip already delivered the transition
   * line, so we tell the model not to repeat it).
   */
  private finishDeterministicBreathing() {
    const wasActive = this.breathingActive;
    this.breathingActive = false;
    this.deterministicBreathing = false;
    this.breathingArmedPattern = null;
    if (wasActive) this.onBreathingActiveChange?.(false);
    this.setSessionPhase("grounding");
    if (__DEV__)
      console.log("[RealtimeVoice] Deterministic breathing complete - resuming AI");

    this.continueAfterBreathing();
  }

  /**
   * DEAD-AIR GUARD. Samsara now ends her turn after every question and waits —
   * and with server VAD disabled (push-to-talk), "waiting" is unbounded: if the
   * user never holds the button, nothing at all happens. That is how Phase 3
   * (Body) used to strand the session: PMR ends on "How does your body feel
   * now?" and simply stopped forever.
   *
   * So after each of her turns, if the user hasn't started speaking within
   * SILENCE_NUDGE_MS, ask her for ONE gentle check-in line. Bounded by
   * MAX_CONSECUTIVE_SILENCE_NUDGES so a user who has genuinely put the phone
   * down isn't nagged in a loop; the count resets the moment they speak.
   *
   * Not armed during "breathe" or "body": Phase 1 is silent by design — the TEST session
   * says nothing there and the user answers by TAPPING, not by voice — so there
   * is no dead air to rescue.
   */
  private scheduleSilenceNudge() {
    this.clearSilenceNudge();
    if (!this.isConnected || this.isSessionEnding) return;
    if (this.deterministicBreathing) return;
    if (this.sessionPhase === "breathe") return;
    // Phase 3 has no mic and is advanced by a "Done" button, so silence there
    // is the user taking their time, not dead air — and a nudge that asks them
    // to reply would point at a control that isn't on screen.
    if (this.sessionPhase === "body") return;
    if (
      this.consecutiveSilenceNudges >=
      SamsaraRealtimeService.MAX_CONSECUTIVE_SILENCE_NUDGES
    ) {
      return;
    }
    this.silenceNudgeTimer = setTimeout(() => {
      this.silenceNudgeTimer = null;
      if (!this.isConnected || this.isSessionEnding) return;
      if (this.deterministicBreathing || this.isUserSpeaking) return;
      if (this.hasActiveResponse) return;
      this.consecutiveSilenceNudges++;
      if (__DEV__)
        console.log(
          `[RealtimeVoice] Dead air - nudging (${this.consecutiveSilenceNudges})`,
        );
      this.sendEvent({
        type: "conversation.item.create",
        item: {
          type: "message",
          role: "system",
          content: [
            {
              type: "input_text",
              text: "[SYSTEM: no reply yet] The user has not answered for a while. They may be stuck, unsure what you meant, or simply finding it hard. In ONE short, warm line: check they are still with you, or make the question easier by offering an example of the kind of answer you mean. Do NOT repeat your question word for word, do NOT stack a second question on top, and do NOT skip ahead to another exercise. Then stop and wait again.",
            },
          ],
        },
      });
      this.sendEvent({ type: "response.create" });
    }, SamsaraRealtimeService.SILENCE_NUDGE_MS);
  }

  /** Cancel a pending dead-air nudge (the user spoke, or we are speaking). */
  private clearSilenceNudge() {
    if (this.silenceNudgeTimer) {
      clearTimeout(this.silenceNudgeTimer);
      this.silenceNudgeTimer = null;
    }
  }

  /**
   * Re-engage the live AI after deterministic breathing. The model retains the
   * conversation context (greeting → breathe choice → "Are you ready?" → "yes");
   * we slow its voice down, inject a system nudge so it continues into grounding
   * without re-greeting or repeating the transition line, then request a
   * response.
   *
   * The nudge asks for ONE question and then silence. It used to say "continue
   * into grounding... then move into cognitive restructuring", and the model did
   * exactly that — it ran all five grounding steps AND its own "Good." / "Nice."
   * answers in a single unbroken turn, so the user was never actually asked
   * anything. A model turn cannot pause mid-response to listen (there is no
   * server VAD here — the user holds a button to reply), so "wait for an answer"
   * can only mean "end the turn". One question per turn is that rule.
   */
  private continueAfterBreathing() {
    if (!this.isConnected || !this.ws) return;
    // Hand the audio engine back to the live AI's config NOW, in the silence
    // after the last cue clip — not when grounding's first chunk arrives.
    void this.applyLiveSoundConfig();
    this.slowVoiceForGrounding();
    this.sendEvent({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "system",
        content: [
          {
            type: "input_text",
            text:
              "[SYSTEM: breathing complete] The guided 4-7-8 breathing just finished and you already delivered the transition line. " +
              "Speak even more softly and slowly than before — the user is deeply calm now, so match that. " +
              "Ask ONLY the first grounding question: \"Look around. Tell me 5 things you can see.\" " +
              "Then STOP and end your turn — say nothing else, and do NOT answer it yourself. WAIT for the user to reply; they hold a button to speak, so it may take a few seconds and silence here is correct. " +
              "From now on, every turn is ONE question or ONE short reflection, then silence. Never run several grounding steps together, and never move on until the user has answered. " +
              "Do NOT repeat the transition line, re-greet, or re-introduce breathing.",
          },
        ],
      },
    });
    this.sendEvent({ type: "response.create" });
  }

  /**
   * Tear down the breathing visual + deterministic program: stop the controller
   * (cancels its clock + any in-flight clip), clear breathing state, and tell
   * the hook to return the orb to ambient. Safe to call anytime. Used on
   * disconnect, hard cutoff, session complete, and connect reset.
   */
  private stopBreathingVisual() {
    breathingController.stop();
    const wasActive = this.breathingActive;
    this.breathingActive = false;
    this.deterministicBreathing = false;
    this.breathingArmedPattern = null;
    this.awaitingReadyConfirmation = false;
    this.pendingBreathingGreeting = false;
    if (wasActive) this.onBreathingActiveChange?.(false);
  }

  /**
   * Check if AI response contains emergency service recommendations
   * Uses high threshold - must match specific crisis referral phrases
   */
  private checkForEmergencyContent(transcript: string) {
    const lowerTranscript = transcript.toLowerCase();

    // Check for any emergency phrases
    const hasEmergencyPhrase = SamsaraRealtimeService.EMERGENCY_PHRASES.some(
      (phrase) => lowerTranscript.includes(phrase),
    );

    // Ignore if no emergency phrase, or if a disconnect is already scheduled
    // (the AI may emit the crisis line across multiple response events).
    if (!hasEmergencyPhrase || this.isEmergencyEnding) return;

    this.isEmergencyEnding = true;
    if (__DEV__)
      console.log(
        "[RealtimeVoice] Emergency content detected - letting AI finish crisis message, then ending session",
      );

    // Let the AI FINISH speaking the crisis resources before disconnecting,
    // so the user hears the full message (e.g. "Please contact emergency
    // services right away. You don't have to face this alone..."). A fixed
    // 3s timeout was cutting it mid-sentence. Poll playback state instead,
    // then a small buffer, then disconnect + fire the emergency callback.
    setTimeout(async () => {
      let waitTime = 0;
      const maxWait = 12000;
      while (this.isPlayingAudio && this.isConnected && waitTime < maxWait) {
        await new Promise((resolve) => setTimeout(resolve, 200));
        waitTime += 200;
      }
      // Small buffer so the final syllable fully plays.
      await new Promise((resolve) => setTimeout(resolve, 500));

      const callback = this.onEmergencyDetected;
      await this.disconnect();
      callback?.();
    }, 300);
  }

  /**
   * Check if AI has reached the cognitive restructuring phase
   */
  private checkForCognitivePhase(transcript: string) {
    if (this.hasReachedCognitivePhase) return;

    const lowerTranscript = transcript.toLowerCase();

    const hasCognitiveIndicator =
      SamsaraRealtimeService.COGNITIVE_PHASE_INDICATORS.some((phrase) =>
        lowerTranscript.includes(phrase),
      );

    if (hasCognitiveIndicator) {
      if (__DEV__)
        console.log("[RealtimeVoice] Reached cognitive restructuring phase");
      this.hasReachedCognitivePhase = true;
      this.cognitivePhaseStartTime = Date.now();
      this.setSessionPhase("reframe");
    }
  }

  /**
   * Send event to OpenAI
   */
  sendEvent(event: object) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(event));
    }
  }

  /**
   * Complete the session and trigger aftercare
   * Ensures all audio has finished playing before transitioning
   */
  private async completeSession() {
    // Prevent duplicate calls
    if (this.isSessionCompleting) {
      if (__DEV__)
        console.log("[RealtimeVoice] Session already completing - skipping");
      return;
    }
    this.isSessionCompleting = true;

    if (__DEV__)
      console.log(
        "[RealtimeVoice] Session complete - transitioning to aftercare",
      );

    // Wait for any playing audio to finish (check every 200ms, max 10 seconds)
    let waitTime = 0;
    const maxWait = 10000;
    while (this.isPlayingAudio && waitTime < maxWait) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      waitTime += 200;
    }

    // Extra buffer to ensure audio has fully finished
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Stop any remaining audio playback
    if (this.currentSound) {
      try {
        await this.currentSound.stopAsync();
        await this.currentSound.unloadAsync();
      } catch {
        // Ignore cleanup errors
      }
      this.currentSound = null;
    }

    // Clean up temp file
    if (this.currentTempFile) {
      try {
        const FileSystem = await import("expo-file-system/legacy");
        await FileSystem.deleteAsync(this.currentTempFile, {
          idempotent: true,
        });
      } catch {
        // Ignore cleanup errors
      }
      this.currentTempFile = null;
    }

    this.isPlayingAudio = false;
    this.onSpeakingChange?.(false);

    if (__DEV__) console.log("[RealtimeVoice] Audio stopped - disconnecting");

    const callback = this.onSessionComplete;
    await this.disconnect();

    // Trigger aftercare flow
    callback?.();
  }

  /**
   * Clean up all resources
   */
  private async cleanup() {
    // Clear timers
    this.clearSilenceNudge();
    if (this.sessionTimer) {
      clearTimeout(this.sessionTimer);
      this.sessionTimer = null;
    }

    if (this.wrapUpTimer) {
      clearTimeout(this.wrapUpTimer);
      this.wrapUpTimer = null;
    }

    if (this.audioStreamInterval) {
      clearInterval(this.audioStreamInterval);
      this.audioStreamInterval = null;
    }

    // ANDROID MEMORY FIX: Clear keepalive and memory monitor
    if (this.keepaliveInterval) {
      clearInterval(this.keepaliveInterval);
      this.keepaliveInterval = null;
    }

    if (this.memoryCheckInterval) {
      clearInterval(this.memoryCheckInterval);
      this.memoryCheckInterval = null;
    }

    // Stop streaming playback if active
    if (this.isStreamingPlayback) {
      await this.stopStreamingPlayback();
    }

    // Stop recording (platform-specific)
    if (Platform.OS === "android") {
      // Stop Android recording (expo-audio-stream)
      if (this.androidRecordingSubscription) {
        this.androidRecordingSubscription.remove();
        this.androidRecordingSubscription = null;
      }
      try {
        await ExpoPlayAudioStream.stopRecording();
      } catch {
        // Ignore
      }
      // Fully destroy to release native resources
      try {
        ExpoPlayAudioStream.destroy();
      } catch {
        // Ignore
      }
    } else {
      // Stop iOS recording (expo-av)
      if (this.recording) {
        try {
          await this.recording.stopAndUnloadAsync();
        } catch {
          // Ignore
        }
        this.recording = null;
      }
    }

    // MEMORY FIX: Clear pending audio chunks with deallocation hint
    this.flushAudioQueue();

    // Stop playback
    if (this.currentSound) {
      try {
        await this.currentSound.stopAsync();
        await this.currentSound.unloadAsync();
      } catch {
        // Ignore
      }
      this.currentSound = null;
    }

    // Clean up temp file
    if (this.currentTempFile) {
      try {
        await FileSystem.deleteAsync(this.currentTempFile, {
          idempotent: true,
        });
      } catch {
        // Ignore
      }
      this.currentTempFile = null;
    }

    this.isRecording = false;
    this.isPlayingAudio = false;
    this.isConnected = false;
    this.sessionReady = false;
    // Tear down the deterministic breathing program + return the orb to ambient.
    this.stopBreathingVisual();
    this.lastFileSize = 0;
    this.isUserSpeaking = false;
    this.hasActiveResponse = false;
    this.isEmergencyEnding = false;
    this.hasReachedCognitivePhase = false;
    this.cognitivePhaseStartTime = 0;
    this.hasExtendedSession = false;
    this.isSessionCompleting = false;

    this.onStatusChange?.(SessionStatus.IDLE);
    this.onSpeakingChange?.(false);
  }

  /**
   * Hard, immediate cutoff — silence AI audio, stop the mic, and tear down
   * the socket RIGHT NOW, before the slower async cleanup() runs. Used on
   * close so the user never hears Samsara continue after pressing X.
   *
   * This runs synchronously (only fire-and-forget stops, which initiate the
   * native halt instantly). The full async teardown (unload, file delete,
   * timer clears) is finished by cleanup() afterward. Safe to call before
   * cleanup(); cleanup()'s guards make the remaining steps idempotent.
   */
  private immediateCutoff() {
    if (__DEV__) console.log("[RealtimeVoice] Hard cutoff - silencing now");

    // 1. Gate all further activity immediately so in-flight stream callbacks
    //    and event handlers no-op.
    this.isConnected = false;
    this.isUserSpeaking = false;
    this.hasActiveResponse = false;
    this.isSessionEnding = false;
    // Stop the deterministic breathing program + its in-flight clip instantly so
    // the user never hears breathing cues after pressing X.
    this.stopBreathingVisual();

    // 2. Halt streaming audio playback instantly (clears the native queue +
    //    stops the sound). Don't call stopStreamingPlayback() to avoid an
    //    async race with cleanup(); set the flags ourselves.
    try {
      if (this.currentResponseId) {
        ExpoPlayAudioStream.clearSoundQueueByTurnId(
          this.currentResponseId,
        ).catch(() => {});
      }
      ExpoPlayAudioStream.stopSound().catch(() => {});
    } catch {
      // Ignore
    }
    this.isStreamingPlayback = false;
    this.currentResponseId = null;
    this.streamingChunkCount = 0;

    // 3. Halt buffered (expo-av) playback instantly. Keep the currentSound
    //    reference so cleanup() can still unload it; stopAsync initiates the
    //    native stop immediately.
    if (this.currentSound) {
      try {
        this.currentSound.stopAsync().catch(() => {});
      } catch {
        // Ignore
      }
    }
    this.isPlayingAudio = false;
    this.onSpeakingChange?.(false);

    // 4. Stop the mic capture now so we stop sending audio.
    try {
      if (Platform.OS === "android") {
        if (this.androidRecordingSubscription) {
          this.androidRecordingSubscription.remove();
          this.androidRecordingSubscription = null;
        }
        ExpoPlayAudioStream.stopRecording().catch(() => {});
      } else if (this.recording) {
        this.recording.stopAndUnloadAsync().catch(() => {});
        this.recording = null;
      }
    } catch {
      // Ignore
    }
    this.isRecording = false;

    // 5. Stop the iOS streamer interval and clear queued PCM chunks.
    if (this.audioStreamInterval) {
      clearInterval(this.audioStreamInterval);
      this.audioStreamInterval = null;
    }
    this.flushAudioQueue();
    this.currentAssistantText = "";

    // 6. Close the socket so the server stops streaming more audio. We do NOT
    //    send response.cancel here: closing the WebSocket terminates the
    //    realtime session server-side, and sending cancel when no response is
    //    active (common — the server finishes a response before local playback
    //    of the tail ends) is rejected with "Cancellation failed: no active
    //    response found". sendEvent no-ops once ws is null.
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
  }

  /**
   * Disconnect and end session
   */
  async disconnect(): Promise<void> {
    if (__DEV__) console.log("[RealtimeVoice] Disconnecting...");

    // HARD CUTOFF first: silence + socket down synchronously, before the
    // slower await cleanup() below.
    this.immediateCutoff();

    await this.cleanup();

    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
  }

  /**
   * End session early (user-initiated). No goodbye is requested — see
   * endSessionSilently.
   */
  async endSession() {
    this.isSessionEnding = true;
    this.endSessionSilently();
  }

  /**
   * Get session transcriptions
   */
  getTranscriptions(): TranscriptionEntry[] {
    return [...this.transcriptions];
  }

  /**
   * Get remaining session time in seconds
   */
  getRemainingTime(): number {
    if (!this.sessionStartTime) return SESSION_DURATION_MS / 1000;
    const elapsed = Date.now() - this.sessionStartTime;
    return Math.max(0, Math.ceil((SESSION_DURATION_MS - elapsed) / 1000));
  }

  /**
   * Check if connected
   */
  isSessionConnected(): boolean {
    return this.isConnected;
  }

  /**
   * Voice is always available
   */
  isVoiceAvailable(): boolean {
    return true;
  }
}

export const samsaraRealtimeService = new SamsaraRealtimeService();
export default samsaraRealtimeService;
