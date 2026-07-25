/**
 * Samsara Realtime Voice Service
 *
 * Uses OpenAI's Realtime API via WebSocket for low-latency voice interactions.
 * Implements a 300-second therapeutic session with AI companion.
 */
import { Platform } from "react-native";
import { Audio } from "expo-av";
import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system/legacy";
import { supabase } from "../../../lib/supabase";
import { SessionStatus, TranscriptionEntry } from "./types";
import {
  BreathingPhase,
  BreathingPattern,
  BREATHING_PHASE_TOTALS,
} from "./types";
// Android: Use expo-audio-stream for proper PCM recording
import { ExpoPlayAudioStream } from "@mykin-ai/expo-audio-stream";
import type { AudioDataEvent } from "@mykin-ai/expo-audio-stream";

type StatusCallback = (status: SessionStatus) => void;
type TranscriptionCallback = (entries: TranscriptionEntry[]) => void;
type SpeakingCallback = (isSpeaking: boolean) => void;
type BreathingActiveCallback = (active: boolean) => void;
type BreathingPhaseCallback = (
  phase: BreathingPhase | null,
  pattern: BreathingPattern,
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

// WebSocket keepalive interval. Under push-to-talk the client sends the server
// NOTHING while idle (no user turn, no AI response) — the old "continuous audio
// streaming keeps the connection alive" assumption no longer holds, so idle
// sockets get dropped by carrier NAT / proxies. We re-send session.update
// (idempotent: same config, no conversation effect, applies to the next
// response so it never interrupts the current one) as a liveness ping, but
// ONLY when truly idle — during AI speech the server streams audio (traffic
// already flows) and during a user turn the client streams audio. 20s is well
// under any sane idle timeout.
const KEEPALIVE_INTERVAL_MS = 20000;

// One-shot reconnect after an UNEXPECTED WebSocket close (not a user-initiated
// disconnect / session complete / emergency teardown, all of which set
// intentionalClose). Realtime sessions are ephemeral so reconnect re-greets
// from the INTRO — acceptable for a greeting-time drop, and strictly better
// than a dead speak button. Reset to 0 on a successful `onopen` so each
// connection gets one reconnect chance, but never more than one per connection
// (a failed reconnect won't retry, bounding loops).
const MAX_RECONNECT_ATTEMPTS = 1;
const RECONNECT_DELAY_MS = 1000;

// Per-count interval for the clock-driven breathing orb. prompt.md rule #4:
// "COUNT VERY SLOWLY — 2 seconds per number." Each breathing phase lasts
// BREATHING_PHASE_TOTALS[pattern][phase] * this many ms.
const COUNT_INTERVAL_MS = 2000;

// After the first counted inhale ("Breathe in... one") is detected, wait this
// long before starting the first inhale phase so the orb begins expanding as
// the user hears "one" (the transcript delta lags speech slightly). Small lead
// — tune by ear if needed.
const BREATHING_START_DELAY_MS = 300;

// Ambient pause between breathing cycles while Samsara says the calming phrase
// ("Good. Feel your body softening. Let's do another."). Starting estimate.
const BREATHING_INTER_CYCLE_MS = 4500;

// Number of breathing cycles Samsara guides per prompt.md (3 for 4-7-8, 4 for
// box). After the last cycle the orb returns to ambient until the END cue.
const BREATHING_CYCLES: Record<BreathingPattern, number> = {
  "4-7-8": 3,
  box: 4,
};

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
  // Streaming playback on BOTH platforms. Android now streams raw 24kHz PCM
  // (see streamAudioChunk) — the prior 24k→48k JS upsample allocated a per-chunk
  // Uint8Array that crashed low-RAM Android devices, which is why Android was
  // forced onto the buffered (end-of-response) path. 24kHz is supported
  // natively by AudioTrack/AVAudioFormat; only the library's TS SampleRate
  // union omits it. The error-fallback below still flips this to false.
  private useStreamingPlayback = true;
  // Per-response finalize handle for streaming playback. The native
  // "sound chunk played" subscription + 30s safety timeout must be scoped to
  // the response they belong to and cleared when no longer needed — otherwise a
  // stale timer/subscription from a PRIOR response fires during a later one and
  // flips isSpeaking/isStreamingPlayback off mid-sentence, silencing Samsara
  // (subsequent chunks fall back to a buffer that never plays). See
  // finalizeStreamingPlayback / clearStreamingFinalize.
  private streamingPlaybackSubscription: { remove: () => void } | null = null;
  private streamingFinalizeTimer: ReturnType<typeof setTimeout> | null = null;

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
  private aiIsAlreadyClosing = false;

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

  // Phrases that indicate AI is already saying goodbye (don't double-close)
  private static readonly CLOSING_INDICATORS = [
    "take care",
    "glad we could talk",
    "glad we could spend",
    "thank you for being here",
    "thank you for sharing",
    "i'm always here",
    "always here when you need",
    "return anytime",
    "come back anytime",
    "until next time",
    "goodbye",
    "bye for now",
  ];

  // Audio recording (iOS - expo-av)
  private recording: Audio.Recording | null = null;
  private isRecording = false;
  // PUSH-TO-TALK: only true while the user is holding the speak button.
  // Audio is only appended to the input buffer while this is true, so idle
  // ambient audio is never sent. See beginUserTurn/commitUserTurn/cancelUserTurn.
  private isUserSpeaking = false;
  private userTurnStartMs = 0;
  private static readonly MIN_USER_TURN_MS = 250; // Ignore taps shorter than this
  private audioStreamInterval: ReturnType<typeof setInterval> | null = null;
  private lastFileSize = 0;
  private actualSampleRate = 24000; // Will be read from WAV header
  private wavDataStart = 44; // Will be detected from WAV

  // Audio recording (Android - expo-audio-stream for proper PCM)
  private androidRecordingSubscription: { remove: () => void } | null = null;

  // WebSocket keepalive — see KEEPALIVE_INTERVAL_MS. Re-sends session.update
  // while idle so push-to-talk gaps don't drop the socket.
  private keepaliveInterval: ReturnType<typeof setInterval> | null = null;

  // Reconnect-on-unexpected-close support. `intentionalClose` is set by every
  // user/server-initiated teardown path (disconnect, completeSession, emergency)
  // so the onclose handler knows NOT to reconnect. `reconnectAttempts` bounds
  // retries to MAX_RECONNECT_ATTEMPTS per connection (reset on successful open).
  private intentionalClose = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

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

  // Guided-breathing state. The orb visual is CLOCK-DRIVEN from prompt.md's
  // structure (see scanForBreathingCues + startBreathingSequence): one spoken
  // cue (the 4-7-8 setup line or the box keyword) ACTIVATES the orb, then a
  // timer runs expand -> freeze -> contract for the pattern's phases/counts
  // (BREATHING_PHASE_TOTALS × COUNT_INTERVAL_MS) for BREATHING_CYCLES cycles,
  // with an ambient pause between cycles. A spoken transition line
  // (BREATHING_END_CUES) deactivates it. No per-number voice parsing.
  private breathingActive = false;
  // Guided-breathing orb visual disabled for now (see scanForBreathingCues).
  // Flip to true to re-enable activation + the clock-driven phase sequence.
  private breathingVisualEnabled = true;
  private breathingPattern: BreathingPattern = "4-7-8";
  // ARMED but not yet active. The setup line / box intro ARMS the orb (sets the
  // pattern); the first counted "Breathe in... one" ACTIVATES the clock. This
  // bridges the "Are you ready?" confirmation gap, which can split the setup
  // line and the counting across two separate responses (currentAssistantText
  // resets per response). Persists across responses; cleared on activate,
  // deactivate, connect, and teardown.
  private breathingArmedPattern: BreathingPattern | null = null;
  // "Are you ready?" gate (4-7-8 path). Set when Samsara asks "Are you ready?"
  // after naming the pattern; cleared when the user confirms, when the clock
  // starts (she counts without waiting), on deactivate, connect, and teardown.
  // Persists across responses like breathingArmedPattern.
  private awaitingReadyConfirmation = false;
  // True while the orb is held in the small "ready" state after the user
  // confirms "yes" but before the first counted inhale starts the clock. The
  // active-branch of scanForBreathingCues watches for "Breathe in... one" while
  // this is set to begin the inhale sequence.
  private breathingReadyActive = false;
  // The clock-driven phase sequence. breathingCycleTimer is a self-rescheduling
  // setTimeout chain; breathingCycleStep is the index into the flat phase list
  // (see breathingPhaseSequence). Stopped on deactivate, interrupt, and
  // teardown. See startBreathingSequence / advanceBreathingPhase.
  private breathingCycleTimer: ReturnType<typeof setTimeout> | null = null;
  private breathingCycleStep = 0;

  // The signed-in user's display name, used to personalize the greeting.
  // Set via setUserName() before connect() so the opening greeting can use it.
  private userName: string | null = null;

  // The session instructions loaded from prompt.md (the single source of
  // truth for Samsara's rules). Cached after the first load so reconnects
  // don't re-read the asset. See loadPrompt() / buildInstructions().
  private promptText: string | null = null;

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
  }) {
    this.onStatusChange = callbacks.onStatusChange || null;
    this.onTranscriptionUpdate = callbacks.onTranscriptionUpdate || null;
    this.onSpeakingChange = callbacks.onSpeakingChange || null;
    this.onSessionComplete = callbacks.onSessionComplete || null;
    this.onBreathingActiveChange =
      callbacks.onBreathingActiveChange || null;
    this.onBreathingPhaseChange =
      callbacks.onBreathingPhaseChange || null;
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
   * (the {{greeting_line}} / {{alone_clause}} tokens in prompt.md are filled
   * from this — e.g. "Hey... [first name]... I am here for you." and
   * "...go through it alone, [first name]."). Call before connect(). Pass
   * null/empty to use a generic greeting. Only the FIRST name is stored/used
   * (first whitespace-separated token), per product decision.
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
   * Connect and start realtime voice session
   */
  async connect(): Promise<void> {
    if (this.isConnected) return;

    // A fresh connection is not intentional-close. (Set here so a reconnect
    // after an unexpected close clears the flag the teardown path may have set.)
    this.intentionalClose = false;
    this.onStatusChange?.(SessionStatus.CONNECTING);
    this.transcriptions = [];
    this.currentAssistantText = "";
    this.audioChunks = [];
    this.sessionReady = false;
    this.isSessionEnding = false;
    // Reset guided-breathing visual state for the new session.
    this.stopBreathingSequence();
    this.breathingActive = false;
    this.breathingArmedPattern = null;
    this.awaitingReadyConfirmation = false;
    this.breathingReadyActive = false;
    this.breathingPattern = "4-7-8";

    try {
      await this.initializeAudio();

      // Load the session instructions from prompt.md (single source of truth)
      // before the WebSocket opens, so configureSession() has them ready when
      // `session.created` fires.
      await this.loadPrompt();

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
        // A successful open resets the reconnect budget so this connection gets
        // its own MAX_RECONNECT_ATTEMPTS chances (see connect()/onclose).
        this.reconnectAttempts = 0;
        this.onStatusChange?.(SessionStatus.ACTIVE);
      };

      this.ws.onmessage = (event) => {
        this.handleMessage(event.data);
      };

      this.ws.onerror = (error) => {
        if (__DEV__) console.error("[RealtimeVoice] WebSocket error:", error);
        // Don't flip to ERROR here — an error is often followed by onclose,
        // which handles reconnect/teardown. Marking ERROR pre-empts the
        // reconnect path and kills a recoverable session prematurely.
      };

      this.ws.onclose = (event) => {
        if (__DEV__)
          console.log("[RealtimeVoice] WebSocket closed:", event.code);
        // Stop the keepalive immediately; connect() restarts it on reconnect.
        this.stopKeepalive();
        this.isConnected = false;

        // Reconnect once on an UNEXPECTED close (network drop / idle timeout),
        // not on a user/server-initiated teardown. Realtime sessions are
        // ephemeral so this re-greets from the INTRO — better than a dead
        // speak button. Gated by intentionalClose + a per-connection attempt
        // counter so we never loop on a flaky connection.
        if (
          !this.intentionalClose &&
          this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS
        ) {
          this.reconnectAttempts++;
          if (__DEV__)
            console.log(
              "[RealtimeVoice] Unexpected close - scheduling reconnect",
            );
          this.onStatusChange?.(SessionStatus.CONNECTING);
          this.reconnectTimer = setTimeout(() => {
            this.attemptReconnect();
          }, RECONNECT_DELAY_MS);
        } else {
          this.cleanup();
        }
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
          // Drive the breathing visual from Samsara's spoken words as they
          // stream in (a breathing cycle is one long response, so .done only
          // fires at the end — deltas are the real-time signal).
          this.scanForBreathingCues();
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

            // Check if AI is already saying goodbye (to avoid double closing)
            this.checkForClosingPhrase(msg.transcript);
          }
          this.currentAssistantText = "";
          // A new response starts fresh; the next response's transcript is
          // scanned from the beginning (scanForBreathingCues reads the full
          // accumulated text each delta).
          break;

        // GA renamed these events: response.audio.* -> response.output_audio.*
        case "response.audio.delta":
        case "response.output_audio.delta":
          if (msg.delta) {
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
          // Check if session should end
          if (this.isSessionEnding) {
            this.completeSession();
          }
          break;

        case "response.created":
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
            // "Are you ready?" -> user's yes-like reply contracts the orb to
            // the small "ready" state. Checked here (user transcript), not in
            // scanForBreathingCues (which scans model transcript). The gate is
            // ONE-SHOT: if the user's reply isn't a yes, drop it so a later
            // yes-like word in a different context can't spuriously trigger the
            // ready visual.
            if (this.awaitingReadyConfirmation) {
              if (
                SamsaraRealtimeService.USER_READY_CONFIRMATION_RE.test(
                  msg.transcript,
                )
              ) {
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
   * Load the session instructions from prompt.md (the single source of truth
   * for Samsara's rules). Bundled as a Metro asset (see metro.config.js
   * assetExts) and read via expo-asset + expo-file-system. Cached after the
   * first load. Throws if the asset can't be read — without the prompt the
   * session has no rules, so failing fast is correct.
   */
  private async loadPrompt(): Promise<string> {
    if (this.promptText) return this.promptText;
    const asset = Asset.fromModule(require("./prompt.md"));
    await asset.downloadAsync();
    if (!asset.localUri) {
      throw new Error("Failed to load Samsara prompt.md (no localUri)");
    }
    this.promptText = await FileSystem.readAsStringAsync(asset.localUri);
    if (__DEV__)
      console.log(
        `[RealtimeVoice] Loaded prompt.md (${this.promptText.length} chars)`,
      );
    return this.promptText;
  }

  /**
   * Build the session instructions string from prompt.md with the signed-in
   * user's name injected into the {{greeting_line}} and {{alone_clause}}
   * tokens. Falls back to an empty string if the prompt hasn't loaded (the
   * session.created handler runs after loadPrompt() in connect()).
   */
  private buildInstructions(): string {
    const name = this.userName; // first name only (see setUserName)
    // "...go through it alone, Prachi." vs "...go through it alone."
    const aloneClause = name ? `alone, ${name}.` : `alone.`;
    // "Hey... Prachi... I am here for you." vs "Hey... I am here for you."
    const greetingLine = name
      ? `Hey... ${name}... I am here for you.`
      : `Hey... I am here for you.`;

    const raw = this.promptText ?? "";
    return raw
      .split("{{greeting_line}}")
      .join(greetingLine)
      .split("{{alone_clause}}")
      .join(aloneClause);
  }

  /**
   * Configure session with Samsara's personality and 300-second protocol.
   * The instructions are pulled from prompt.md (single source of truth).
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
        audio: {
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
          },
        },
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

          // Reschedule wrap-up for 60 seconds later
          this.wrapUpTimer = setTimeout(() => {
            if (this.isConnected && !this.isSessionEnding) {
              if (__DEV__)
                console.log(
                  "[RealtimeVoice] Extended session ending soon - notifying AI",
                );
              this.promptSessionWrapUp();
            }
          }, 60000); // 60 seconds from now

          // Reschedule session end for 90 seconds later (60 + 30 for wrap-up)
          this.sessionTimer = setTimeout(() => {
            if (this.isConnected && !this.isSessionEnding) {
              if (__DEV__)
                console.log("[RealtimeVoice] Extended session time complete");
              this.isSessionEnding = true;
              this.promptSessionEnd();
            }
          }, 90000); // 90 seconds from now

          return;
        }
        if (__DEV__)
          console.log("[RealtimeVoice] Session ending soon - notifying AI");
        this.promptSessionWrapUp();
      }
    }, wrapUpTime);

    // End session after full duration
    this.sessionTimer = setTimeout(() => {
      if (this.isConnected && !this.isSessionEnding) {
        if (__DEV__) console.log("[RealtimeVoice] Session time complete");
        this.isSessionEnding = true;
        this.promptSessionEnd();
      }
    }, SESSION_DURATION_MS);

    // ANDROID MEMORY FIX: Start keepalive and memory monitoring
    this.startKeepalive();
    if (Platform.OS === "android") {
      this.startAndroidMemoryMonitor();
    }
  }

  /**
   * WebSocket keepalive. Under push-to-talk the client sends the server nothing
   * while idle, so idle sockets get dropped. We re-send session.update as a
   * liveness ping — but ONLY when truly idle (no active response, no user turn,
   * no playback): during AI speech the server streams audio and during a user
   * turn the client streams audio, so traffic already flows and a ping would be
   * noise. session.update is idempotent (same config, no conversation effect)
   * and applies to the next response, so it never interrupts the current one.
   * DO NOT use input_audio_buffer.commit — that interrupts AI speech.
   */
  private startKeepalive() {
    this.stopKeepalive();
    this.keepaliveInterval = setInterval(() => {
      if (!this.isConnected || this.intentionalClose) return;
      if (
        this.hasActiveResponse ||
        this.isUserSpeaking ||
        this.isPlayingAudio
      ) {
        return;
      }
      if (__DEV__) console.log("[RealtimeVoice] Keepalive - re-sending session.update");
      this.configureSession();
    }, KEEPALIVE_INTERVAL_MS);
  }

  /**
   * Stop the keepalive interval. Idempotent.
   */
  private stopKeepalive() {
    if (this.keepaliveInterval) {
      clearInterval(this.keepaliveInterval);
      this.keepaliveInterval = null;
    }
  }

  /**
   * Reconnect after an unexpected WebSocket close. Tears down the dead
   * session's resources first (so we don't double-record / double-timer), then
   * opens a fresh connection. No-ops if the user backed out (intentionalClose)
   * during the reconnect delay. On failure, surfaces ERROR — no further retry
   * (reconnectAttempts was already incremented in onclose).
   */
  private async attemptReconnect() {
    if (this.intentionalClose) return;
    if (__DEV__) console.log("[RealtimeVoice] Reconnecting after unexpected close");
    this.onStatusChange?.(SessionStatus.CONNECTING);
    await this.cleanup();
    if (this.intentionalClose) return;
    try {
      await this.connect();
    } catch (error) {
      if (__DEV__) console.error("[RealtimeVoice] Reconnect failed:", error);
      this.onStatusChange?.(SessionStatus.ERROR);
    }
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
          // Re-scanning the kept tail is safe: scanForBreathingCues only emits
          // on a phase/count CHANGE, so re-seeing the last keyword/count is a
          // no-op.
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
   * Prompt AI to start wrapping up the session. Sends a bare signal tag; the
   * behavior for it is defined in prompt.md (System Signals).
   */
  private promptSessionWrapUp() {
    this.sendEvent({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "system",
        content: [
          {
            type: "input_text",
            text: "[SYSTEM: wrapping up]",
          },
        ],
      },
    });
  }

  /**
   * Prompt AI to end the session with a closing message
   * Skips prompt if AI is already saying goodbye
   */
  private promptSessionEnd() {
    // If AI is already closing, just wait for it to finish and complete
    if (this.aiIsAlreadyClosing) {
      if (__DEV__)
        console.log(
          "[RealtimeVoice] AI already closing - skipping extra prompt, completing after current audio",
        );
      // Wait for current audio to finish then complete
      setTimeout(() => {
        if (this.isConnected) {
          this.completeSession();
        }
      }, 3000);
      return;
    }

    if (__DEV__)
      console.log("[RealtimeVoice] Prompting AI for closing message");

    this.sendEvent({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "system",
        content: [
          {
            type: "input_text",
            text: "[SYSTEM: wrap up]",
          },
        ],
      },
    });

    this.sendEvent({
      type: "response.create",
      // GA Realtime API rejects `response.modalities`; the session already
      // sets output_modalities ["audio"] + voice, so a bare response.create
      // uses those session defaults.
    });

    // Fallback: if AI doesn't respond within 15 seconds, force complete
    setTimeout(() => {
      if (this.isConnected && this.isSessionEnding) {
        if (__DEV__)
          console.log(
            "[RealtimeVoice] Fallback timeout - forcing session complete",
          );
        this.completeSession();
      }
    }, 15000);
  }

  /**
   * Prompt AI to greet the user. The greeting wording + INTRO rules live in
   * the session instructions (loaded from prompt.md, with the user's name
   * injected), so this just triggers the model to begin the INTRO and wait.
   */
  private promptAIGreeting() {
    this.sendEvent({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "system",
        content: [
          {
            type: "input_text",
            text: `The user just opened the app. Begin the INTRO now.`,
          },
        ],
      },
    });

    this.sendEvent({
      type: "response.create",
      // GA Realtime API rejects `response.modalities`; the session already
      // sets output_modalities ["audio"] + voice, so a bare response.create
      // uses those session defaults.
    });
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

    // Manual turn detection: commit the buffer, then explicitly request a
    // response (the server does NOT auto-respond with VAD disabled).
    this.sendEvent({ type: "input_audio_buffer.commit" });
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
    // Drop any finalize timer/subscription left over from a prior response so
    // it can't fire during THIS response and silence it mid-sentence.
    this.clearStreamingFinalize();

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

    // Configure sound player for streaming.
    //   Android: 24kHz native — feed raw PCM chunks straight to AudioTrack (no
    //     JS upsample → no per-chunk Uint8Array allocation that crashed low-RAM
    //     devices). 24000 is accepted natively; the cast bypasses the library's
    //     TS SampleRate union (16000|44100|48000) which omits it.
    //   iOS: 48kHz + JS upsample (existing working path, unchanged).
    try {
      await ExpoPlayAudioStream.setSoundConfig({
        sampleRate: (Platform.OS === "android" ? 24000 : 48000) as unknown as 48000,
        playbackMode: "voiceProcessing", // Optimized for voice
      });
    } catch {
      // Ignore config errors - will use defaults
    }

    if (__DEV__) console.log(`[RealtimeVoice] Started streaming: ${responseId}`);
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
      // Android: pass the raw 24kHz PCM16 chunk directly — AudioTrack accepts
      // 24kHz natively, which avoids the upsample allocation that crashed
      // low-RAM devices. iOS: upsample to 48kHz (existing path; the iOS sound
      // config is set to 48kHz in startStreamingPlayback).
      const payload =
        Platform.OS === "android"
          ? base64Audio
          : this.upsample24kTo48k(base64Audio);

      // Use playSound which queues audio by turnId
      // This handles seamless transitions between chunks
      await ExpoPlayAudioStream.playSound(
        payload,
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
   * Upsample 24kHz PCM16 to 48kHz using linear interpolation
   * This is fast and produces smooth audio without artifacts
   */
  private upsample24kTo48k(base64Audio: string): string {
    // Decode base64 to binary string
    const binaryStr = global.atob(base64Audio);
    const srcSamples = binaryStr.length / 2;

    // Output will be exactly 2x the samples (24k → 48k)
    const dstSamples = srcSamples * 2;
    const output = new Uint8Array(dstSamples * 2);

    let prevSample = 0;

    for (let i = 0; i < srcSamples; i++) {
      // Read source sample (little-endian 16-bit signed)
      let sample = binaryStr.charCodeAt(i * 2) | (binaryStr.charCodeAt(i * 2 + 1) << 8);
      if (sample >= 0x8000) sample -= 0x10000; // Convert to signed

      // Linear interpolation: insert interpolated sample between prev and current
      const interpSample = Math.round((prevSample + sample) / 2);

      // Write interpolated sample (at position i*2)
      const interpUnsigned = interpSample < 0 ? interpSample + 0x10000 : interpSample;
      output[i * 4] = interpUnsigned & 0xff;
      output[i * 4 + 1] = (interpUnsigned >> 8) & 0xff;

      // Write original sample (at position i*2 + 1)
      const sampleUnsigned = sample < 0 ? sample + 0x10000 : sample;
      output[i * 4 + 2] = sampleUnsigned & 0xff;
      output[i * 4 + 3] = (sampleUnsigned >> 8) & 0xff;

      prevSample = sample;
    }

    // Convert back to base64
    let outputStr = "";
    for (let i = 0; i < output.length; i++) {
      outputStr += String.fromCharCode(output[i]);
    }

    return global.btoa(outputStr);
  }

  /**
   * Clear any streaming-playback finalize handle (the native
   * "sound chunk played" subscription + 30s safety timeout). Idempotent.
   * Call on new response start, on stop, and on teardown so a stale handle
   * from a prior response can't fire during a later one and silence it
   * mid-sentence.
   */
  private clearStreamingFinalize() {
    if (this.streamingFinalizeTimer) {
      clearTimeout(this.streamingFinalizeTimer);
      this.streamingFinalizeTimer = null;
    }
    if (this.streamingPlaybackSubscription) {
      try {
        this.streamingPlaybackSubscription.remove();
      } catch {
        // Ignore
      }
      this.streamingPlaybackSubscription = null;
    }
  }

  /**
   * Finalize streaming playback when response is complete
   *
   * Both the native "chunk played" subscription and the 30s safety timeout are
   * scoped to THIS response (myResponseId) and stored on the instance so they
   * can be cleared. Without the per-response guard, a stale timeout/subscription
   * from an earlier response would fire during a later long response and flip
   * isSpeaking/isStreamingPlayback off mid-sentence, silencing Samsara (the
   * remaining chunks then fall back to a buffer that never plays).
   */
  private async finalizeStreamingPlayback() {
    if (__DEV__) {
      console.log(
        `[RealtimeVoice] Streaming complete: ${this.streamingChunkCount} chunks`
      );
    }

    // Drop any prior finalize handle before wiring a new one.
    this.clearStreamingFinalize();

    // Capture this response's id; both callbacks no-op if a different response
    // is current by the time they fire.
    const myResponseId = this.currentResponseId;
    if (!myResponseId) return;

    // Subscribe to know when playback finishes
    const subscription = ExpoPlayAudioStream.subscribeToSoundChunkPlayed(
      async (event) => {
        if (
          event.isFinal &&
          this.currentResponseId === myResponseId &&
          this.isStreamingPlayback
        ) {
          if (__DEV__)
            console.log("[RealtimeVoice] AI audio finished (streaming)");
          this.isPlayingAudio = false;
          this.isStreamingPlayback = false;
          this.onSpeakingChange?.(false);
          this.clearStreamingFinalize();
        }
      },
    );
    this.streamingPlaybackSubscription = subscription;

    // Safety timeout - if no final event in 30s, clean up anyway. Guarded to
    // this response so it can never finalize a different, later response.
    this.streamingFinalizeTimer = setTimeout(() => {
      if (
        this.currentResponseId === myResponseId &&
        this.isStreamingPlayback
      ) {
        if (__DEV__)
          console.log(
            "[RealtimeVoice] Streaming safety timeout - finalizing playback",
          );
        this.isPlayingAudio = false;
        this.isStreamingPlayback = false;
        this.onSpeakingChange?.(false);
        this.clearStreamingFinalize();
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
    this.clearStreamingFinalize();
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

    // 5. Clear any partial assistant text + stop the breathing clock
    this.currentAssistantText = "";
    this.stopBreathingSequence();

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
    }
  }

  /**
   * Check if AI is already saying a closing/goodbye message
   * If detected, mark session as ending and complete after audio finishes
   */
  private checkForClosingPhrase(transcript: string) {
    const lowerTranscript = transcript.toLowerCase();

    const hasClosingPhrase = SamsaraRealtimeService.CLOSING_INDICATORS.some(
      (phrase) => lowerTranscript.includes(phrase),
    );

    if (hasClosingPhrase && !this.aiIsAlreadyClosing) {
      if (__DEV__)
        console.log(
          "[RealtimeVoice] AI is already closing - will complete session after audio",
        );
      this.aiIsAlreadyClosing = true;
      this.isSessionEnding = true;

      // Cancel any pending timers - AI is already saying goodbye
      if (this.sessionTimer) {
        clearTimeout(this.sessionTimer);
        this.sessionTimer = null;
      }
      if (this.wrapUpTimer) {
        clearTimeout(this.wrapUpTimer);
        this.wrapUpTimer = null;
      }

      // Complete session after current audio finishes (give it 8 seconds max)
      setTimeout(() => {
        if (this.isConnected && !this.isSessionCompleting) {
          if (__DEV__)
            console.log("[RealtimeVoice] Completing session after AI closing message");
          this.completeSession();
        }
      }, 8000);
    }
  }

  // ============================================
  // GUIDED-BREATHING CUE DETECTION (clock-driven)
  // ============================================
  // The breathing orb visual is CLOCK-DRIVEN from prompt.md's structure. We do
  // NOT parse each spoken number. One reliable spoken cue ACTIVATES the orb,
  // then startBreathingSequence runs expand -> freeze -> contract on a timer
  // whose phase durations/order come from prompt.md (BREATHING_PHASE_TOTALS ×
  // COUNT_INTERVAL_MS) for BREATHING_CYCLES cycles, with an ambient pause
  // between cycles. A spoken transition line (BREATHING_END_CUES) deactivates
  // it. prompt.md is the single source of truth for the orb behavior (see the
  // "Visual Orb Cues" section there); the `(ORB ...)` notes are NOT parsed and
  // NOT spoken — they only document the mapping.

  // Cues that ARM the orb as "box" breathing (checked first so a box session
  // isn't misread as 4-7-8). Grounded in prompt.md's box intro line. Arming,
  // not activation, because the box intro may precede the counting by a beat.
  private static readonly BREATHING_BOX_CUES =
    /\b(box breathing|breathe in a square|in a square)\b/i;

  // The descriptive setup line Samsara says right BEFORE the 4-7-8 counting
  // (e.g. "...breathe in for 4, hold for 7, out for 8." / "we'll do 4-7-8").
  // Detected loosely (no forced wording) — this ARMS the orb as "4-7-8". It is
  // NOT the activation: it usually comes before an "Are you ready?" gate, so
  // the counting (and the clock) starts only on the first counted inhale.
  private static readonly BREATHING_SETUP_LINE_RE =
    /\b(?:for\s*(?:4|four)\b[\s\S]{0,40}?\bfor\s*(?:7|seven)\b[\s\S]{0,40}?\bfor\s*(?:8|eight)\b|4[\s-]+7[\s-]+8)\b/i;

  // The first COUNTED inhale — "Breathe in... one" — is the ACTIVATION cue that
  // starts the clock. Requires "breathe in" followed by "one" (a count word)
  // with only separators in between, so the setup line's "breathe in for 4"
  // (no "one") never matches. This lands in the counting response, so it
  // correctly bridges the "Are you ready?" confirmation gap.
  private static readonly BREATHING_FIRST_INHALE_RE =
    /\bbreathe in\b[\s.…,]{1,20}\bone\b/i;

  // "Are you ready?" — the VERBATIM gate Samsara says after naming the 4-7-8
  // pattern, before counting. Sets awaitingReadyConfirmation so the user's next
  // yes-like reply contracts the orb to the "ready" (small) state.
  private static readonly BREATHING_READY_PROMPT_RE = /\bare you ready\b/i;

  // The user's confirmation to "Are you ready?" — a yes-like reply. Matched
  // against the USER transcript (conversation.item.input_audio_transcription.
  // completed), only while awaitingReadyConfirmation is true.
  private static readonly USER_READY_CONFIRMATION_RE =
    /\b(yes|yeah|yep|sure|okay|ok|ready|please|mh+|mm-hm|uh-huh)\b/i;

  // Cues that END the breathing visual — Samsara moving on to grounding/PMR,
  // or into cognitive restructuring after box breathing. All grounded in
  // prompt.md's transition lines.
  private static readonly BREATHING_END_CUES =
    /\b(ground you now|things you can see|things you can touch|things you can hear|release some tension|raise your shoulders|make gentle fists|press your legs|body is so much calmer|what's been on your mind|what has been on your mind)\b/i;

  /**
   * Scan the accumulated model transcript (streamed via deltas) for breathing
   * cues. Called on every transcript delta. Stages:
   *
   *  1. ARM: the 4-7-8 setup line or the box intro sets breathingArmedPattern
   *     (the pattern to use). Arming is not activation — the setup line usually
   *     precedes an "Are you ready?" gate that splits it from the counting.
   *  2. READY GATE (4-7-8): "Are you ready?" sets awaitingReadyConfirmation.
   *     The user's yes-like reply (handled in the user-transcript handler) puts
   *     the orb into the small "ready" holding state (handleReadyConfirmation).
   *  3. ACTIVATE: the first counted "Breathe in... one" starts the clock-driven
   *     phase sequence (see startBreathingSequence). From the ready state it
   *     expands straight out of small; otherwise from ambient. Pattern = armed
   *     pattern, or 4-7-8 if she skipped the setup line.
   *
   * While active, watch for the END cue to return the orb to ambient, and (while
   * ready-holding) for the first inhale to start the clock. The
   * expand/freeze/contract progression itself is clock-driven — no per-number
   * parsing here.
   */
  private scanForBreathingCues() {
    // Guided-breathing orb visual disabled for now — do not arm/activate the
    // clock or emit any phase/active state. The orb stays idle for the whole
    // session (see SamsaraVoiceInput). Flip this to true to re-enable.
    if (!this.breathingVisualEnabled) return;
    const text = this.currentAssistantText;
    if (!text) return;
    const lower = text.toLowerCase();

    // While active, watch for the END cue so the orb returns to ambient when
    // Samsara transitions to grounding/PMR/cognitive.
    if (this.breathingActive) {
      if (SamsaraRealtimeService.BREATHING_END_CUES.test(lower)) {
        this.deactivateBreathing();
        return;
      }
      // Ready-holding: the user confirmed "yes" and the orb is small. When
      // Samsara starts the first counted inhale, begin the clock (expand).
      if (
        this.breathingReadyActive &&
        SamsaraRealtimeService.BREATHING_FIRST_INHALE_RE.test(lower)
      ) {
        if (__DEV__)
          console.log(
            "[RealtimeVoice] Ready confirmed - starting inhale clock from ready",
          );
        this.breathingReadyActive = false;
        this.awaitingReadyConfirmation = false;
        this.startBreathingSequence(true);
      }
      return;
    }

    // ARM: refresh the pattern from whichever intro cue appears. Box first so a
    // box session arms as "box".
    if (SamsaraRealtimeService.BREATHING_BOX_CUES.test(lower)) {
      this.breathingArmedPattern = "box";
    } else if (SamsaraRealtimeService.BREATHING_SETUP_LINE_RE.test(lower)) {
      this.breathingArmedPattern = "4-7-8";
    }

    // "Are you ready?" gate (4-7-8). Arm the pattern if she skipped the setup
    // line, then mark us as awaiting the user's confirmation.
    if (SamsaraRealtimeService.BREATHING_READY_PROMPT_RE.test(lower)) {
      if (!this.breathingArmedPattern) this.breathingArmedPattern = "4-7-8";
      this.awaitingReadyConfirmation = true;
      if (__DEV__)
        console.log("[RealtimeVoice] 'Are you ready?' detected - awaiting confirmation");
    }

    // ACTIVATE on the first counted inhale if Samsara counts WITHOUT waiting
    // for a ready confirmation (e.g. box breathing, or she skips the gate).
    // Pattern = armed pattern, defaulting to 4-7-8 if she skipped the setup
    // line. When she DID wait and the user confirmed, the ready→inhale
    // transition is handled in the active branch above instead.
    if (SamsaraRealtimeService.BREATHING_FIRST_INHALE_RE.test(lower)) {
      this.activateBreathing(this.breathingArmedPattern ?? "4-7-8");
    }
  }

  private activateBreathing(pattern: BreathingPattern) {
    if (this.breathingActive) return;
    this.breathingActive = true;
    this.breathingPattern = pattern;
    this.breathingArmedPattern = null;
    this.awaitingReadyConfirmation = false;
    this.breathingReadyActive = false;
    if (__DEV__)
      console.log(
        `[RealtimeVoice] Breathing visual active (${pattern}) - clock-driven orb`,
      );
    this.onBreathingActiveChange?.(true);
    // Start the clock-driven phase sequence. The first inhale is delayed by
    // BREATHING_START_DELAY_MS so the orb begins expanding as the user hears
    // "one" (we just detected "Breathe in... one").
    this.startBreathingSequence();
  }

  /**
   * The user confirmed "yes" to "Are you ready?". Put the orb into the small
   * "ready" holding state (breathingActive + ready phase) and wait for the
   * first counted inhale to start the clock. No-op if we're not awaiting.
   */
  private handleReadyConfirmation() {
    if (!this.awaitingReadyConfirmation) return;
    if (this.breathingActive) return; // already started somehow
    this.awaitingReadyConfirmation = false;
    this.breathingReadyActive = true;
    this.breathingActive = true;
    this.breathingPattern = this.breathingArmedPattern ?? "4-7-8";
    this.breathingArmedPattern = null;
    if (__DEV__)
      console.log(
        `[RealtimeVoice] Ready confirmed (${this.breathingPattern}) - orb contracting to ready`,
      );
    this.onBreathingActiveChange?.(true);
    this.onBreathingPhaseChange?.("ready", this.breathingPattern);
  }

  private deactivateBreathing() {
    if (!this.breathingActive) return;
    this.breathingActive = false;
    this.breathingArmedPattern = null;
    this.awaitingReadyConfirmation = false;
    this.breathingReadyActive = false;
    this.stopBreathingSequence();
    if (__DEV__)
      console.log("[RealtimeVoice] Breathing visual inactive - returning to idle orb");
    this.onBreathingActiveChange?.(false);
  }

  /**
   * Build the flat, ordered list of breathing phases the clock should walk for
   * the current pattern, across all cycles, with a null (ambient) entry between
   * cycles for the calming phrase. 4-7-8 cycles: inhale, hold, exhale. Box
   * cycles: inhale, hold (full), exhale, holdEmpty (empty). After the last
   * cycle there is no trailing null — advanceBreathingPhase emits null and
   * stops, so the orb idles ambient until the END cue deactivates it.
   */
  private breathingPhaseSequence(): (BreathingPhase | null)[] {
    const pattern = this.breathingPattern;
    const cycles = BREATHING_CYCLES[pattern];
    const perCycle: BreathingPhase[] =
      pattern === "box"
        ? ["inhale", "hold", "exhale", "holdEmpty"]
        : ["inhale", "hold", "exhale"];
    const seq: (BreathingPhase | null)[] = [];
    for (let i = 0; i < cycles; i++) {
      seq.push(...perCycle);
      if (i < cycles - 1) seq.push(null); // inter-cycle ambient pause
    }
    return seq;
  }

  /**
   * Start the clock-driven breathing phase sequence. Emits an initial null
   * phase (orb stays ambient during the start delay), then after
   * BREATHING_START_DELAY_MS begins walking breathingPhaseSequence(), emitting
   * each phase to the orb for its full duration
   * (BREATHING_PHASE_TOTALS[pattern][phase] × COUNT_INTERVAL_MS). Self-
   * rescheduling setTimeout chain stored on breathingCycleTimer; stopped on
   * deactivate, interrupt, and teardown (see stopBreathingSequence).
   *
   * `fromReady`: when true, the orb is currently in the small "ready" state
   * (user just confirmed "yes"). Skip the initial null emission so the orb
   * STAYS small during the start delay and begins expanding right as Samsara
   * says "Breathe in... one" — instead of flashing back to ambient first.
   */
  private startBreathingSequence(fromReady = false) {
    this.stopBreathingSequence();
    this.breathingCycleStep = 0;
    if (!fromReady) {
      // Hold the orb ambient during the start delay so it begins expanding
      // right as Samsara says "Breathe in... one".
      this.onBreathingPhaseChange?.(null, this.breathingPattern);
    }
    // fromReady: leave the orb in its current "ready" (small) phase; the first
    // advanceBreathingPhase() after the delay emits "inhale" and expands it.
    this.breathingCycleTimer = setTimeout(
      () => this.advanceBreathingPhase(),
      BREATHING_START_DELAY_MS,
    );
  }

  /**
   * Advance to the next phase in breathingPhaseSequence(). Emits the phase (or
   * null for the inter-cycle pause) and schedules the next advance after the
   * phase duration (or BREATHING_INTER_CYCLE_MS for a pause). After the last
   * phase, emits null and stops — the orb idles ambient until the END cue.
   */
  private advanceBreathingPhase() {
    if (!this.breathingActive) return;
    const seq = this.breathingPhaseSequence();
    if (this.breathingCycleStep >= seq.length) {
      // Sequence complete: ambient until the END cue deactivates us.
      this.onBreathingPhaseChange?.(null, this.breathingPattern);
      this.breathingCycleTimer = null;
      return;
    }
    const phase = seq[this.breathingCycleStep];
    this.breathingCycleStep += 1;
    if (phase === null) {
      // Inter-cycle ambient pause (calming phrase).
      this.onBreathingPhaseChange?.(null, this.breathingPattern);
      this.breathingCycleTimer = setTimeout(
        () => this.advanceBreathingPhase(),
        BREATHING_INTER_CYCLE_MS,
      );
    } else {
      this.onBreathingPhaseChange?.(phase, this.breathingPattern);
      const total = BREATHING_PHASE_TOTALS[this.breathingPattern][phase];
      const duration = Math.max(total, 1) * COUNT_INTERVAL_MS;
      this.breathingCycleTimer = setTimeout(
        () => this.advanceBreathingPhase(),
        duration,
      );
    }
  }

  /**
   * Stop the clock-driven breathing phase sequence. Call on deactivate,
   * interrupt, and teardown so no stale phase can fire after breathing ends or
   * the session tears down.
   */
  private stopBreathingSequence() {
    if (this.breathingCycleTimer) {
      clearTimeout(this.breathingCycleTimer);
      this.breathingCycleTimer = null;
    }
    this.breathingCycleStep = 0;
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

    // Cancel any pending reconnect so it can't fire after teardown.
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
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
    this.lastFileSize = 0;
    this.isUserSpeaking = false;
    this.hasActiveResponse = false;
    this.isEmergencyEnding = false;
    this.hasReachedCognitivePhase = false;
    this.cognitivePhaseStartTime = 0;
    this.hasExtendedSession = false;
    this.isSessionCompleting = false;
    this.aiIsAlreadyClosing = false;

    // Drop any streaming-playback finalize handle so a stale 30s safety timer
    // can't fire after teardown.
    this.clearStreamingFinalize();

    // Reset guided-breathing visual state and hide the orb (if it was on).
    this.stopBreathingSequence();
    if (this.breathingActive) {
      this.breathingActive = false;
      this.onBreathingActiveChange?.(false);
    }
    this.breathingArmedPattern = null;
    this.awaitingReadyConfirmation = false;
    this.breathingReadyActive = false;
    this.breathingPattern = "4-7-8";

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
    this.clearStreamingFinalize();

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
    this.stopBreathingSequence();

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

    // Mark this as user/server-initiated so the onclose handler (fired by
    // immediateCutoff's ws.close() below) does NOT schedule a reconnect.
    this.intentionalClose = true;
    // Cancel any pending reconnect from a prior unexpected close.
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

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
   * End session early (user-initiated)
   */
  async endSession() {
    this.isSessionEnding = true;
    this.promptSessionEnd();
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
