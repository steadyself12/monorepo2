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
  SESSION_PHASES_WITH_MIC,
  type BreathingPhase,
  type BreathingPattern,
  type SessionPhase,
} from "./types";
import {
  breathingController,
  DEFAULT_BREATHING_PLAN,
} from "./breathingController";
import clipPlayer, {
  applyEngineConfig,
  GREETING_CLIPS,
  REFRAME_CLIPS,
  RELAXATION_CLIPS,
  type ClipName,
} from "./clipPlayer";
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
// Which half of the session a socket is serving, and therefore which model it
// is on. See openRealtimeSocket / swapToReframeModel.
type SocketRole = "grounding" | "reframe";
// Phase 3's button label: the place she has just asked them to soften, phrased
// as the thing they have DONE ("Relaxed Shoulders"). null = no place is on the
// table, so there is nothing to confirm and no button. See RELAXATION_POINTS.
type RelaxationPointCallback = (label: string | null) => void;
// Phase 4's remaining seconds, counted down on the microphone so the user can
// pace their own minute. null = not in Phase 4, so there is nothing to show.
type ReframeRemainingCallback = (secondsLeft: number | null) => void;
// Whether the session can actually TAKE the user's first commitment. See the
// `isReady` getter: "connecting" is not the same thing as "ready", and the gap
// between them is a window in which a tap has nowhere to go.
type ReadyCallback = (ready: boolean) => void;
// Whether the user has committed to Phase 1 (tapped "Let's regulate together")
// AND the app accepted it. Owned here rather than in the screen so the button
// can never disappear on a tap that was silently dropped.
type BreathingCommittedCallback = (committed: boolean) => void;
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
// advanceRelaxation).
//
// PRE-RENDERED. `clip` is the line she actually speaks; the live model is not
// asked for this phase at all. Phase 3 depends on NOTHING the user said — no
// microphone, four fixed places in a fixed order, a fixed closing list — so
// generating it live meant paying gpt-realtime's audio-output rate (never
// cacheable, ~$64/1M) to improvise a script with no latitude in it, on every
// session. The text lives in scripts/render-breathing-audio.mjs.
//
// `brief` is kept as the authored intent behind each clip: it is what the old
// injection told her to cover, and it is the spec the clip text was written
// against. Read it as documentation for whoever re-renders the audio.
const RELAXATION_POINTS: readonly {
  key: string;
  brief: string;
  doneLabel: string;
  clip: ClipName;
}[] = [
  {
    key: "shoulders",
    doneLabel: "Relaxed Shoulders",
    clip: "relaxShoulders",
    brief:
      "their SHOULDERS — invite them to notice where their shoulders are sitting right now, and let them drop, and drop a little further",
  },
  {
    key: "eyebrows",
    doneLabel: "Relaxed Eyebrows",
    clip: "relaxEyebrows",
    brief:
      "their EYEBROWS — the brow and the space between the eyes, where tension gathers without them ever noticing; let it smooth out and go soft",
  },
  {
    key: "jaw",
    doneLabel: "Relaxed Jaw",
    clip: "relaxJaw",
    brief:
      "their JAW — let the teeth come apart and the jaw hang loose and heavy",
  },
  {
    key: "fingers",
    doneLabel: "Relaxed Fingers",
    clip: "relaxFingers",
    brief:
      "their FINGERS — let the hands untense and fall open, soft and still",
  },
];

/** The closing line of Phase 3 — gathers the four places above. */
const RELAXATION_CLOSE_CLIP: ClipName = "relaxClose";

// Phase 4's opening question, pre-rendered as `reframeOpener`. Kept here as TEXT
// as well because the model is told what the app just said in her voice (see
// sendReframeOpener) — it never speaks this line, but it has to know it was
// asked or the user's answer has nothing to be an answer to.
//
// MUST match the `reframe-opener.wav` text in scripts/render-breathing-audio.mjs
// verbatim. If you re-render the clip with different wording, change it here too.
// HOW EVERY SESSION ENDS. The last thing the user hears is a person-shaped
// hand-off: not advice, not a plan, not "I'm always here" — someone real.
//
// It is a CONSTANT because it must never be improvised. The model reaches it
// through sendClosingLine, which asks for it verbatim as the final sentences of
// the one closing turn the app drives, and the aftercare flow that follows
// (CareLink) is the same reach-out in a screen.
//
// To make it deterministic rather than merely instructed — the way the greeting
// and the reframe opener are — add this text to scripts/render-breathing-audio.mjs
// as `close-reach.wav`, register it in clipPlayer, and play it after her turn.
const CLOSING_REACH_TEXT =
  "Please reach out to someone. Talking to someone helps more than you would " +
  "think — and you do not deserve to hold this on your own.";

const REFRAME_OPENER_TEXT =
  "Your body is so much calmer now. So tell me what's been on your mind — " +
  "talking about it helps, and I might be able to offer you a different way of " +
  "looking at it. You've got about a minute, and it's yours. Think about what " +
  "you want to say, and think about how you're feeling right now... and fully " +
  "open up to me. Take your time, and start when you're ready.";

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
  // Last value handed to onReadyChange, so readiness is emitted only on change.
  private lastEmittedReady = false;
  private onReadyChange: ReadyCallback | null = null;
  // A Phase 1 tap that arrived before the session could take it. Replayed from
  // "session.created" rather than dropped — see startBreathingNow / emitReady.
  private pendingStartRequest = false;
  // Whether the Phase 1 commitment has been accepted (drives the intro button).
  private breathingCommitted = false;
  private onBreathingCommittedChange: BreathingCommittedCallback | null = null;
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
  // Index of the NEXT relaxation point to speak in Phase 3 (see
  // RELAXATION_POINTS). Advanced by the user's "Done" taps.
  private relaxationStep = 0;
  // Set while a PRE-RENDERED clip owns the speaker outside the breathing
  // program (Phase 3's relaxation lines). Gates live audio deltas exactly the
  // way deterministicBreathing does, so a stray live response can never overlap
  // a scripted line.
  // ── Split-model session ──────────────────────────────────────────────────
  // Phases 1-2 run on MINI and Phase 4 runs on the full model, because the two
  // halves ask completely different things of it.
  //
  // Phase 2 is mechanical: the questions are fixed, and what varies is a short
  // warm line about what the user just named. Phase 4 is the hard part — it
  // holds "NEVER suggest an action" across an open-ended conversation, offers a
  // perspective as an invitation rather than a conclusion, and is where a weaker
  // model's failure would be felt rather than merely heard.
  //
  // Audio output is ~$64/1M on the full model against ~$20/1M on mini, and it is
  // never cacheable — so putting the mechanical half on mini is where the money
  // is, and keeping the reframe on the full model is where the quality is.
  // Ceiling on waiting for a realtime socket to finish opening. Generous: a
  // slow network should delay the swap, never fail it outright.
  private static readonly SOCKET_OPEN_TIMEOUT_MS = 10000;
  // Ceiling on waiting for the swapped socket's `session.created`.
  private static readonly SOCKET_READY_TIMEOUT_MS = 5000;
  private static readonly GROUNDING_MODEL = "gpt-realtime-2.1-mini";
  private static readonly REFRAME_MODEL = "gpt-realtime-2.1";
  // Which half the CURRENT socket is serving, and the model it actually got.
  private socketRole: SocketRole = "grounding";
  private activeModel: string | null = null;
  // The in-flight reconnect, so Phase 4 can wait for it rather than racing it
  // (its context note would otherwise land on the socket being retired).
  private modelSwapPromise: Promise<void> | null = null;
  private scriptedAudioActive = false;
  // Wall-clock ms at which the currently-playing clip's audio finishes.
  //
  // Needed because clipPlayer.play() resolves when the audio has been handed to
  // the native engine, NOT when it has finished sounding — and unlike a live
  // response there is no response.done to wait on. The clip's duration is
  // measured from its WAV header at preload, so start + duration is an exact
  // finish time rather than a guess. See speakClip / isClipSpeaking.
  private clipPlaybackUntilMs = 0;
  // Set once the CLOSING summary of Phase 3 has been requested. Phase 3 stays on
  // screen for the whole summary (the phase only moves when her audio has
  // drained — see sendReframeOpener), which means the "Done" button is still
  // rendered while she delivers it. Without this flag, a tap in the quiet beat
  // after the summary finishes would run advanceRelaxation off the end of
  // RELAXATION_POINTS and ask her to summarise all over again.
  private relaxationClosing = false;
  // The place Phase 3 is currently on, as its button label. Drives the label the
  // user taps to confirm ("Relaxed Shoulders"), so it must track what she just
  // ASKED for, not what comes next. null while there is nothing to confirm.
  private relaxationPoint: string | null = null;
  // True from the moment a Phase 3 turn is REQUESTED until the server says it is
  // done. hasActiveResponse only goes true when response.created comes back, so
  // there is a window of a few hundred ms after the request in which the confirm
  // button is on screen and enabled — a tap there used to skip a place entirely.
  private relaxationTurnActive = false;
  private onRelaxationPointChange: RelaxationPointCallback | null = null;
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
  // The CURRENT response's "playback finished" watch — a native chunk-played
  // listener plus a safety timer. At most one of each exists at a time, and both
  // are keyed to one response. See finalizeStreamingPlayback / clearPlaybackWatch.
  private playbackDoneSubscription: { remove: () => void } | null = null;
  private playbackDoneTimeout: ReturnType<typeof setTimeout> | null = null;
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
  // The playback config applied to ExpoPlayAudioStream is memoised in
  // clipPlayer (applyEngineConfig), NOT here, so the engine is not reconfigured
  // before every single response. Reconfiguring is not free: it re-plumbs the
  // AVAudioEngine, and doing it immediately before feeding the first chunk of a
  // response is heard as a glitch on that chunk.
  //
  // The memo lives THERE because `setSoundConfig` is a global native call and
  // the scripted clips set their own config (see clipPlayer.ensureSoundConfig).
  // One shared memo means a switch between the two always re-applies, so the
  // live config can never be assumed current when clips have replaced it.

  // Session timing
  private sessionStartTime: number = 0;
  private sessionTimer: ReturnType<typeof setTimeout> | null = null;
  private isSessionEnding = false;
  private isEmergencyEnding = false; // Guard: emergency disconnect already scheduled
  private isSessionCompleting = false;
  private hasReachedCognitivePhase = false;
  private cognitivePhaseStartTime: number = 0;

  // HOW LONG PHASE 4 LASTS. This used to be a MINIMUM — the floor the clock had
  // to respect before it was allowed to end the session. It is now the reframe's
  // actual budget: the user gets this long to say what is wrong, it is counted
  // down on the microphone (see reframeTicker), and when it runs out the app
  // drives one closing turn and ends.
  //
  // A MINUTE, and it starts when they take the microphone (see
  // reframeBudgetStartMs) rather than when the phase opens.
  private static readonly REFRAME_BUDGET_MS = 60000;
  /**
   * The FLOOR under the rant: the first 30 seconds cannot be sent. The send is
   * locked, the recording keeps running, and only after this can they stop.
   *
   * WHY A MINIMUM AT ALL. The instinct under pressure is to say the tidy
   * version in eight seconds and hand the microphone back — which is the
   * version they have already told themselves, and the one there is nothing to
   * reframe. Holding the mic open past that point is what gets to the sentence
   * underneath it. The ceiling stops a rant running away; the floor stops it
   * never starting.
   *
   * Measured on the PHASE budget, not per turn: the countdown and the floor run
   * off the same clock (reframeBudgetStartMs), so "you may send once 30s of
   * your minute is gone". A later turn in the same phase is already past it —
   * which is right, because by then they have said their 30 seconds.
   */
  private static readonly REFRAME_MIN_MS = 30000;
  // Ticks once a second through Phase 4 so the mic can show the time left.
  private reframeTicker: ReturnType<typeof setInterval> | null = null;
  private reframeSecondsLeft: number | null = null;
  /**
   * When the user's BUDGET started — the moment they first opened the mic in
   * Phase 4, not the moment Phase 4 opened.
   *
   * These are deliberately two different clocks. cognitivePhaseStartTime marks
   * when the phase began and is what the session timer reasons about;
   * this one is the user's speaking budget, and starting it any earlier spends
   * their minute on Samsara's own opener and on the pause while they gather a
   * thought. null = Phase 4 is open but they have not begun.
   */
  private reframeBudgetStartMs: number | null = null;
  private onReframeRemainingChange: ReframeRemainingCallback | null = null;
  // Set once the app has asked for the single closing turn, so the end-of-session
  // poll can't pull the session out from under it. See sendClosingLine.
  private pendingSessionClose = false;
  private closingLineRequested = false;
  // How often to re-ask "may the session end yet?" once the nominal duration is
  // up. See considerEndingSession.
  private static readonly SESSION_END_POLL_MS = 15000;
  // The tighter poll used once Phase 4's minute is spent — see nextEndPollDelay.
  private static readonly CLOSING_POLL_MS = 1500;
  // Absolute ceiling, measured from session start. Overrides every other reason
  // to keep going, so a session nobody is participating in — the phone put down
  // mid-grounding — cannot hold a realtime socket open indefinitely. Generous,
  // because a user working slowly through the exercise is the normal case and
  // must never hit it.
  private static readonly SESSION_HARD_MAX_MS = 15 * 60 * 1000;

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
  // Backstop on ONE response's playback watch: if the native "queue drained"
  // event never arrives, stop believing she is still speaking. Comfortably
  // longer than any single turn (Phase 3's closing summary is the longest) so it
  // never pre-empts a real one — it is a safety net, not a schedule. See
  // finalizeStreamingPlayback.
  private static readonly PLAYBACK_WATCH_MAX_MS = 60000;
  // The silence between the grounding hand-off line and the first relaxation
  // instruction. Long enough to read as "we have arrived somewhere new" rather
  // than one continuous sentence.
  private static readonly PHASE_SEAM_GAP_MS = 2000;
  // The seam out of the relaxation and into the reframe question. A touch
  // longer: they have just been told to let everything go, and asking what is
  // on their mind immediately undoes it.
  private static readonly REFRAME_SEAM_GAP_MS = 2200;
  // The beat after her closing line, before the screen changes. Long enough that
  // "tell someone you trust" is allowed to land rather than being chased off by
  // the next screen.
  private static readonly CLOSING_SEAM_GAP_MS = 2500;
  private audioStreamInterval: ReturnType<typeof setInterval> | null = null;
  // Byte offset in THIS TURN's recording that has already been sent. The
  // recorder is turn-scoped (see startTurnRecording), so this is reset to 0
  // every time the user presses the button and the file it indexes into never
  // outlives the turn.
  private lastFileSize = 0;
  private actualSampleRate = 24000; // Will be read from WAV header
  private wavDataStart = 44; // Will be detected from WAV
  // Is a microphone actually OPEN right now? True only between
  // startTurnRecording and stopTurnRecording — i.e. only while the user holds
  // the speak button. This, not isUserSpeaking, is what the capture callbacks
  // gate on: it stays true a moment longer than the button does, which is what
  // lets the tail of the hold be flushed instead of dropped on release.
  private micCaptureOpen = false;
  // Monotonic id for the current mic turn, bumped on every begin/commit/cancel.
  // startTurnRecording awaits native calls, so a start can land AFTER its turn
  // was already abandoned (a fast tap, or a phase change); comparing the id it
  // captured against this tells it to tear the recorder straight back down
  // instead of leaving a live mic behind.
  private micTurnSeq = 0;
  // Serialises the iOS capture ticks. streamAudioToOpenAI is async and the
  // interval does not await it, so two ticks could otherwise overlap, read the
  // SAME window of the file and send the user's audio twice. Chaining them also
  // gives the release flush something to wait on: it joins the end of the chain,
  // so it cannot read a window a still-running tick is about to claim.
  private micTickChain: Promise<void> = Promise.resolve();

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
    onRelaxationPointChange?: RelaxationPointCallback;
    onReframeRemainingChange?: ReframeRemainingCallback;
    onReadyChange?: ReadyCallback;
    onBreathingCommittedChange?: BreathingCommittedCallback;
  }) {
    this.onStatusChange = callbacks.onStatusChange || null;
    this.onTranscriptionUpdate = callbacks.onTranscriptionUpdate || null;
    this.onSpeakingChange = callbacks.onSpeakingChange || null;
    this.onSessionComplete = callbacks.onSessionComplete || null;
    this.onBreathingActiveChange = callbacks.onBreathingActiveChange || null;
    this.onBreathingPhaseChange = callbacks.onBreathingPhaseChange || null;
    this.onSessionPhaseChange = callbacks.onSessionPhaseChange || null;
    this.onRelaxationPointChange = callbacks.onRelaxationPointChange || null;
    this.onReframeRemainingChange = callbacks.onReframeRemainingChange || null;
    this.onReadyChange = callbacks.onReadyChange || null;
    this.onBreathingCommittedChange =
      callbacks.onBreathingCommittedChange || null;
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
    this.onRelaxationPointChange = null;
    this.onReframeRemainingChange = null;
    this.onReadyChange = null;
    this.onBreathingCommittedChange = null;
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
    // Entering a phase with no microphone must leave no microphone running.
    // The screen already hides the button (SESSION_PHASES_WITH_MIC), but the
    // button is not what owns the recorder — this is. Without it, releasing
    // the button on the last grounding answer and then crossing into "body"
    // could leave a recorder alive through a phase that captures nothing.
    if (!this.phaseAllowsMic(phase)) void this.stopTurnRecording();
    // Phase 3's confirm button belongs to Phase 3 only.
    if (phase !== "body") this.setRelaxationPoint(null);
    // ...and Phase 4's countdown belongs to Phase 4 only.
    if (phase !== "reframe") this.stopReframeCountdown();
    this.onSessionPhaseChange?.(phase);
  }

  /**
   * Set (and emit) Phase 3's current place. null means there is nothing for the
   * user to confirm, which is what hides the button — during her closing summary
   * and anywhere outside Phase 3.
   */
  private setRelaxationPoint(label: string | null) {
    if (this.relaxationPoint === label) return;
    this.relaxationPoint = label;
    this.onRelaxationPointChange?.(label);
  }

  /**
   * Show the minute as UNSPENT, without starting it. Phase 4 opens with a full
   * arc around the microphone: the boundary is visible from the first moment,
   * but the clock does not move until the user opens the mic.
   */
  private publishFullReframeBudget() {
    const seconds = Math.ceil(SamsaraRealtimeService.REFRAME_BUDGET_MS / 1000);
    if (seconds === this.reframeSecondsLeft) return;
    this.reframeSecondsLeft = seconds;
    this.onReframeRemainingChange?.(seconds);
  }

  /**
   * Start Phase 4's countdown. The budget is REFRAME_BUDGET_MS from
   * reframeBudgetStartMs — i.e. from the user's first tap on the microphone —
   * and this just publishes what is left of it once a second so the microphone
   * can show it.
   *
   * The ticker is display only — it never ends anything. Expiry is acted on by
   * considerEndingSession (which also checks nobody is mid-sentence), so a
   * dropped tick can't strand or truncate the session.
   */
  private startReframeCountdown() {
    this.stopReframeCountdown();
    const tick = () => {
      const left = Math.max(
        0,
        SamsaraRealtimeService.REFRAME_BUDGET_MS -
          (Date.now() - (this.reframeBudgetStartMs ?? Date.now())),
      );
      const seconds = Math.ceil(left / 1000);
      if (seconds !== this.reframeSecondsLeft) {
        this.reframeSecondsLeft = seconds;
        this.onReframeRemainingChange?.(seconds);
      }
      if (seconds <= 0) {
        this.stopReframeCountdown(/* keepValue */ true);
        // The minute is up. Don't wait for the session poll to notice — it may be
        // up to SESSION_END_POLL_MS away, or (if Phase 4 started early) not have
        // begun at all, and the user would be left with no microphone and nothing
        // happening. considerEndingSession still refuses to close over anyone
        // mid-sentence, so a rant that ran over is answered first.
        this.considerEndingSession();
      }
    };
    tick();
    this.reframeTicker = setInterval(tick, 1000);
  }

  /**
   * Stop the countdown. `keepValue` holds the published number at 0 (the budget
   * genuinely ran out, and the mic must stay closed); otherwise it clears to
   * null, which is "not in Phase 4" and hides the timer entirely.
   */
  private stopReframeCountdown(keepValue = false) {
    if (this.reframeTicker) {
      clearInterval(this.reframeTicker);
      this.reframeTicker = null;
    }
    if (!keepValue && this.reframeSecondsLeft !== null) {
      this.reframeSecondsLeft = null;
      this.onReframeRemainingChange?.(null);
    }
  }

  /**
   * Has Phase 4's minute run out? False outside Phase 4, and false while the
   * user has not started it — an unstarted budget cannot be spent, and treating
   * it as spent would take the microphone away before they had said a word.
   */
  private isReframeBudgetSpent(): boolean {
    if (!this.hasReachedCognitivePhase) return false;
    if (this.reframeBudgetStartMs === null) return false;
    return (
      Date.now() - this.reframeBudgetStartMs >=
      SamsaraRealtimeService.REFRAME_BUDGET_MS
    );
  }

  /**
   * May the microphone be open in this phase at all?
   *
   * The TEST variant is scripted phase by phase, and two of its phases have no
   * spoken reply to capture: Phase 1 (Breathe) is answered by TAPPING "Let's
   * regulate together" and then runs the deterministic 4-7-8 program, and
   * Phase 3 (Body) is paced by a "Done" button. Recording either one would
   * capture Samsara's own voice and nothing else. See SESSION_PHASES_WITH_MIC.
   *
   * The LIVE variant is one continuous conversation with no phase indicator, so
   * every turn is answerable by voice.
   */
  private phaseAllowsMic(phase: SessionPhase = this.sessionPhase): boolean {
    if (this.variant !== "test") return true;
    if (!SESSION_PHASES_WITH_MIC.includes(phase)) return false;
    // Phase 4 is a MINUTE, not an open conversation. Once the budget is spent no
    // NEW turn is offered — but note this closes the mic for the next press, it
    // does not cut off a press already in progress: the recorder is only torn
    // down by the release paths (or a phase change), so a rant that ran over the
    // line is still delivered and still answered. See considerEndingSession.
    if (phase === "reframe" && this.isReframeBudgetSpent()) return false;
    return true;
  }

  /**
   * READY = the session can genuinely take the user's first commitment: the
   * socket is OPEN and "session.created" has landed (so configureSession has
   * sent the script). Merely CONNECTED is not the same thing — between
   * ws.onopen and session.created a response.create races the configuration —
   * and merely CONNECTING is worse: the socket cannot carry anything at all.
   *
   * The Phase 1 button is gated on this rather than on the connection status,
   * because that gap is exactly where a tap used to vanish.
   */
  private get isReady(): boolean {
    return this.isConnected && this.sessionReady;
  }

  /**
   * Publish readiness (on change only), and replay a tap that arrived before
   * it. The replay is what makes the commitment safe to LATCH rather than drop.
   */
  private emitReady() {
    const ready = this.isReady;
    if (ready === this.lastEmittedReady) return;
    this.lastEmittedReady = ready;
    this.onReadyChange?.(ready);
    if (ready && this.pendingStartRequest) {
      if (__DEV__)
        console.log("[RealtimeVoice] Replaying the latched breathing tap");
      this.beginBreathingCommitment();
    }
  }

  /** Publish the Phase 1 commitment (on change only). */
  private setBreathingCommitted(committed: boolean) {
    if (this.breathingCommitted === committed) return;
    this.breathingCommitted = committed;
    this.onBreathingCommittedChange?.(committed);
  }

  /**
   * Start the deterministic 4-7-8 program because the USER asked for it (the
   * TEST variant's "Let's regulate together" control), rather than via the
   * live session's "Are you ready?" -> "yes" gate.
   *
   * Opens the same gate handleReadyConfirmation expects and reuses it verbatim,
   * so muting the AI, the clip playback and the orb handoff all behave exactly
   * as they do in the live session.
   *
   * Returns whether the tap was ACCEPTED — started now, or latched to start the
   * moment the session is ready. False means it was redundant (breathing, or a
   * greeting, is already under way), never that it was lost.
   */
  startBreathingNow(): boolean {
    if (this.breathingActive) return false;
    // Already greeting from an earlier tap — don't stack a second line.
    if (this.pendingBreathingGreeting) return false;
    // LATCH, DON'T DROP. This tap is the user's commitment to the whole
    // session, and Phase 1 has nothing else to offer once it is answered: no
    // button (it is gone) and no microphone (SESSION_PHASES_WITH_MIC excludes
    // "breathe"). Returning silently on a session that is not ready yet is
    // therefore a dead end, not a no-op — so hold the tap and replay it from
    // session.created. The button is gated on `isReady`, so this is only the
    // narrow race where readiness lapsed between render and press.
    if (!this.isReady) {
      this.pendingStartRequest = true;
      this.setBreathingCommitted(true);
      if (__DEV__)
        console.log("[RealtimeVoice] Tap latched - session not ready yet");
      return true;
    }
    this.beginBreathingCommitment();
    return true;
  }

  /**
   * DEV ONLY. Jump the session straight to Phase 4 (Reframe), skipping the
   * greeting, the breathing, the grounding and the body relaxation.
   *
   * Phase 4 is the phase that is hardest to reach — it sits behind ~4 minutes of
   * scripted audio — and therefore the one most in need of a way in while it is
   * being built. This is a shortcut for the developer, NOT a product path:
   * __DEV__ compiles it out of a release build, and the button that calls it is
   * gated the same way.
   *
   * It reuses startReframePhase rather than reimplementing the seam, so what it
   * lands you in is genuinely the same Phase 4 the session reaches on its own —
   * a shortcut that took its own route would only prove the shortcut works.
   * The one thing it has to do itself is kick the model swap: Phase 4 runs on
   * the full model, and the swap is normally started a phase or two earlier.
   */
  skipToReframe() {
    if (!__DEV__) return;
    if (!this.isConnected || !this.ws) return;
    if (this.isSessionEnding || this.isEmergencyEnding) return;
    if (this.sessionPhase === "reframe") return;
    if (__DEV__) console.log("[RealtimeVoice] DEV skip -> Phase 4");

    // Silence whatever is running: the breathing program (clock + clips + orb),
    // any pre-rendered line, and any live turn in flight.
    this.pendingStartRequest = false;
    this.setBreathingCommitted(true);
    this.stopBreathingVisual();
    this.scriptedAudioActive = false;
    this.clipPlaybackUntilMs = 0;
    void clipPlayer.stopCurrent();
    if (this.hasActiveResponse) this.sendEvent({ type: "response.cancel" });
    void this.interruptAI().catch(() => {});

    // Phase 3 state, dropped rather than carried into a phase that has no use
    // for it (a stale relaxationPoint would render a confirm button in Phase 4).
    this.pendingBodyHandoff = false;
    this.relaxationStep = 0;
    this.relaxationClosing = false;
    this.relaxationTurnActive = false;
    this.setRelaxationPoint(null);

    // The reframe half runs on the full model. Nothing has started the swap
    // this early in the session, so start it here and let startReframePhase
    // await it exactly as it would on the normal route.
    if (!this.modelSwapPromise && this.socketRole !== "reframe") {
      this.modelSwapPromise = this.swapToReframeModel();
    }

    // Phase 4's opener is a CLIP, normally warmed during the breathing program
    // — which this jump skips. Unwarmed, speakClip is a silent no-op and the
    // shortcut would land on a Phase 4 that never asks its question. Loading it
    // first costs a moment and makes the jump land where it claims to.
    void (async () => {
      await clipPlayer.preload(REFRAME_CLIPS).catch(() => {});
      if (!this.isConnected || this.isSessionEnding) return;
      this.startReframePhase();
    })();
  }

  /**
   * Accept the Phase 1 commitment. Reached either straight from the tap or,
   * for a latched one, from session.created — the two paths are identical from
   * here on.
   */
  private beginBreathingCommitment() {
    this.pendingStartRequest = false;
    this.setBreathingCommitted(true);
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
   * TEST variant only: speak the greeting, then hand off to the deterministic
   * breathing program once it has finished playing.
   *
   * SPLIT AT THE NAME. The greeting is constant except the user's first name, so
   * only the opening "Hey... {name}..." is asked of the live model; the ~13s
   * body that follows is a pre-rendered clip (see GREETING_CLIPS). That takes
   * almost the whole line off the bill without needing per-user audio rendered,
   * cached and invalidated somewhere.
   *
   * With NO name there is nothing variable left, so both halves are clips and
   * the model is not asked for anything at all.
   */
  private speakGreetingThenBreathe() {
    const name = this.userName; // first name only (see setUserName)
    this.pendingBreathingGreeting = true;
    if (!name) {
      void this.speakFullGreetingClips();
      return;
    }
    this.sendEvent({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "system",
        content: [
          {
            type: "input_text",
            text:
              "The user just tapped the button to begin. Your ENTIRE turn is these three words, softly, and then you STOP:\n\n" +
              `"Hey... ${name}..."\n\n` +
              'PACING: a soft, gentle "Hey", a ~1 second pause, then their name, warmly. Each "..." marks a ~1 second pause.\n\n' +
              "Say NOTHING else — not one word after their name. Do NOT introduce yourself, do NOT say what you are going to do, do NOT ask a question of any kind, and do NOT begin the breathing. " +
              "The app speaks the rest of the greeting itself, in your voice, the moment you stop — so anything you add here will talk over it.",
          },
        ],
      },
    });
    this.sendEvent({ type: "response.create" });
    void this.startBreathingAfterGreeting();
  }

  /**
   * The whole greeting as clips, for a user whose name we do not have. No live
   * turn at all, so there is nothing to wait on before the body plays.
   */
  private async speakFullGreetingClips(): Promise<void> {
    await clipPlayer.preload(GREETING_CLIPS).catch(() => {});
    if (!this.pendingBreathingGreeting || !this.isConnected) return;
    await this.speakClip("greetHey");
    if (!this.pendingBreathingGreeting || !this.isConnected) return;
    await this.finishGreetingAndBreathe();
  }

  /**
   * Play the pre-rendered greeting body, then start the breathing program.
   * Shared by both paths — the only difference is what came before it.
   */
  private async finishGreetingAndBreathe(): Promise<void> {
    await this.speakClip("greetBody");
    // The breathing program owns the speaker from here (its own gate,
    // deterministicBreathing, takes over), so release ours.
    this.scriptedAudioActive = false;
    if (!this.pendingBreathingGreeting || !this.isConnected) return;
    this.pendingBreathingGreeting = false;
    if (__DEV__)
      console.log("[RealtimeVoice] Greeting done - starting breathing");
    this.handleReadyConfirmation();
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
    // The live half said only "Hey... {name}..."; the pre-rendered body carries
    // the rest of the greeting and then starts the breathing.
    await this.finishGreetingAndBreathe();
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
    // A fresh session is uncommitted and un-latched: the intro button comes
    // back, and a tap held over from the previous one is not replayed into it.
    this.pendingStartRequest = false;
    this.setBreathingCommitted(false);
    this.lastEmittedReady = false;
    this.onReadyChange?.(false);
    // Every session starts in Phase 1. Emitted (not just assigned) so a
    // re-connect resets the indicator.
    this.sessionPhase = "breathe";
    this.pendingBodyHandoff = false;
    this.relaxationStep = 0;
    this.relaxationClosing = false;
    this.relaxationTurnActive = false;
    this.relaxationPoint = null;
    this.onRelaxationPointChange?.(null);
    // Leftover clip state from a previous run would otherwise mute the live AI
    // for the whole new session (scriptedAudioActive gates its audio deltas).
    this.scriptedAudioActive = false;
    this.clipPlaybackUntilMs = 0;
    // A reconnect starts the split over from the grounding half.
    this.socketRole = "grounding";
    this.activeModel = null;
    this.modelSwapPromise = null;
    this.pendingSessionClose = false;
    this.closingLineRequested = false;
    this.reframeSecondsLeft = null;
    this.reframeBudgetStartMs = null;
    this.onReframeRemainingChange?.(null);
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
        // The greeting is the very first thing spoken, so it cannot be warmed
        // any later than this.
        clipPlayer.preload(GREETING_CLIPS).catch(() => {});
      }

      // The session opens on the GROUNDING model; it is swapped for the
      // reframe model during Phase 3. See openRealtimeSocket.
      await this.openRealtimeSocket("grounding");
    } catch (error) {
      if (__DEV__) console.error("[RealtimeVoice] Connection error:", error);
      this.onStatusChange?.(SessionStatus.ERROR);
      await this.disconnect();
      throw error;
    }
  }

  /**
   * Mint an ephemeral token for this role's model and open the WebSocket.
   *
   * TWO MODELS, ONE AT A TIME. A Realtime session's model is fixed at the
   * connection — `session.update` can change voice, speed, instructions and
   * turn detection, but NOT the model, because it is part of the connection
   * itself. So running the grounding half on mini and the reframe half on the
   * full model means genuinely reconnecting, which is what swapToReframeModel
   * does.
   *
   * Every handler is bound to `ws` and checks `ws !== this.ws` before acting.
   * During a swap both sockets are briefly open (an idle Realtime session is
   * billed per token, so it costs nothing), and that identity check is what
   * stops the outgoing socket's messages — or its close event — being taken for
   * the live one's.
   */
  private async openRealtimeSocket(role: SocketRole): Promise<void> {
    const wanted =
      role === "reframe"
        ? SamsaraRealtimeService.REFRAME_MODEL
        : SamsaraRealtimeService.GROUNDING_MODEL;

    if (__DEV__)
      console.log(`[RealtimeVoice] Requesting token for ${role}: ${wanted}`);
    const { data: tokenData, error: tokenError } =
      await supabase.functions.invoke("samsara-realtime-token", {
        body: { model: wanted },
      });

    if (tokenError || tokenData?.error) {
      throw new Error(
        tokenData?.error || tokenError?.message || "Failed to get token",
      );
    }

    const { token, model } = tokenData as TokenResponse;
    if (__DEV__) console.log("[RealtimeVoice] Got token for model:", model);
    if (model !== wanted) {
      // The endpoint allowlists models and falls back to the default, so this
      // means the name is wrong or was rejected. Not fatal — the session still
      // works, just not on the model we costed for.
      console.warn(
        `[RealtimeVoice] Wanted ${wanted} but got ${model} for the ${role} half`,
      );
    }

    const ws = new WebSocket(`wss://api.openai.com/v1/realtime?model=${model}`, [
      "realtime",
      `openai-insecure-api-key.${token}`,
    ]);
    this.ws = ws;
    this.socketRole = role;
    this.activeModel = model;
    // The new socket has not had its `session.created` yet, so nothing may
    // assume it is configured. Callers wait on this (see startReframePhase).
    this.sessionReady = false;
    this.emitReady();

    // RESOLVE ON OPEN, not on construction. sendEvent silently drops anything
    // written to a socket that is still CONNECTING, so a caller that awaited
    // mere construction would post its context into a void and never know.
    // Nulled on first call, and every call site uses `settle?.()` — so the
    // first outcome to arrive wins and later ones are no-ops.
    let settle: ((err?: Error) => void) | null = null;
    const opened = new Promise<void>((resolve, reject) => {
      settle = (err?: Error) => {
        settle = null;
        if (err) reject(err);
        else resolve();
      };
      setTimeout(
        () => settle?.(new Error(`realtime socket open timed out (${role})`)),
        SamsaraRealtimeService.SOCKET_OPEN_TIMEOUT_MS,
      );
    });

    ws.onopen = () => {
      if (ws !== this.ws) return;
      if (__DEV__)
        console.log(`[RealtimeVoice] WebSocket connected (${role}, ${model})`);
      this.isConnected = true;
      this.onStatusChange?.(SessionStatus.ACTIVE);
      settle?.();
    };

    ws.onmessage = (event) => {
      // A superseded socket can still deliver buffered frames after the swap.
      if (ws !== this.ws) return;
      this.handleMessage(event.data);
    };

    ws.onerror = (error) => {
      // Settle even for a superseded socket: whoever is awaiting THIS open must
      // not be left hanging by it being replaced.
      settle?.(new Error("realtime socket error"));
      if (ws !== this.ws) return;
      if (__DEV__) console.error("[RealtimeVoice] WebSocket error:", error);
      this.onStatusChange?.(SessionStatus.ERROR);
    };

    ws.onclose = (event) => {
      // A close before open is a failed connection, not a hang.
      settle?.(new Error(`realtime socket closed before open (${event.code})`));
      // The socket we deliberately retired during a swap. Tearing the session
      // down here would end the user's session in the middle of Phase 3.
      if (ws !== this.ws) {
        if (__DEV__)
          console.log("[RealtimeVoice] Retired socket closed:", event.code);
        return;
      }
      if (__DEV__)
        console.log("[RealtimeVoice] WebSocket closed:", event.code);
      this.cleanup();
    };

    await opened;
  }

  /**
   * Move the session from the grounding model onto the reframe model.
   *
   * WHY IT IS SAFE HERE. Called as Phase 3 begins, which is the one stretch of
   * the session where no model speaks at all: the body relaxation is entirely
   * pre-rendered clips, and there is no microphone. That gives roughly a minute
   * of covered airtime to reconnect, and the user hears nothing of it.
   *
   * WHY PHASE 4 DOESN'T NEED THE OLD CONTEXT. The reframe opens a NEW subject —
   * "what's been on your mind" — rather than continuing the grounding. It never
   * refers back to the objects the user named, so the new session needs a short
   * orientation note (see seedReframeSession), not a replay of the transcript.
   * That is what makes a plain reconnect enough instead of two live sessions
   * kept in sync.
   *
   * Best-effort: if the token or socket fails, the grounding socket is KEPT and
   * the reframe simply runs on the cheaper model. A worse-sounding Phase 4 beats
   * a dead one.
   */
  private async swapToReframeModel(): Promise<void> {
    if (this.socketRole === "reframe") return;
    if (!this.isConnected || this.isSessionEnding || this.isEmergencyEnding) {
      return;
    }
    const retiring = this.ws;
    try {
      await this.openRealtimeSocket("reframe");
    } catch (e) {
      if (__DEV__)
        console.warn(
          "[RealtimeVoice] Reframe model swap failed - staying on grounding model",
          e,
        );
      return;
    }
    // Retire the old socket only once the new one has replaced it, so its
    // onclose sees `ws !== this.ws` and leaves the session alone.
    try {
      retiring?.close();
    } catch {
      // Already closing — nothing to do.
    }
  }

  /**
   * Orient a freshly-opened reframe session. It has heard nothing of the
   * session so far, so without this it would greet the user again or restart an
   * exercise. Deliberately compact: Phase 4 needs to know WHERE it is, not what
   * every earlier phase said.
   *
   * The user's own words from earlier are passed along because they are cheap
   * (text input, and cached after the first turn) and because a person who said
   * something heavy during grounding should not meet a companion who has
   * forgotten it.
   */
  private seedReframeSession() {
    const saidEarlier = this.transcriptions
      .filter((t) => t.role === "user")
      .map((t) => t.text.trim())
      .filter(Boolean)
      .join(" | ");
    const nameNote = this.userName
      ? `The user's first name is ${this.userName}. `
      : "";
    this.sendEvent({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "system",
        content: [
          {
            type: "input_text",
            text:
              "[SYSTEM: session already in progress] You are joining a session that is ALREADY WELL UNDERWAY — do not greet the user, do not introduce yourself, and do not start any exercise. " +
              nameNote +
              "Everything before this point is DONE and must not be repeated: they have already been greeted, already done a guided breathing program, already completed the 5-4-3-2 grounding exercise, and already finished the body relaxation. " +
              "The app is about to speak Phase 4's opening question aloud in your voice, and your ONLY job from here is the reframe conversation that follows their answer. " +
              (saidEarlier
                ? `For continuity, this is what the user said earlier in the session: "${saidEarlier}". Do not recap it back to them — it is context, not material.`
                : "The user has said little so far."),
          },
        ],
      },
    });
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
          // Both halves need the full instructions (the safety rules included —
          // a crisis can surface in either).
          this.configureSession();
          if (this.socketRole === "reframe") {
            // A MID-SESSION reconnect, not a new session. Deliberately does not
            // touch sessionStartTime or the session timer: restarting either
            // would hand the user a fresh clock most of the way through, and
            // there is no greeting to give because they were greeted minutes
            // ago. The mic is already primed and Phase 3 has none anyway.
            this.seedReframeSession();
            this.emitReady();
            break;
          }
          this.sessionStartTime = Date.now();
          // Start the 300-second timer
          this.startSessionTimer();
          // Ask for the mic PERMISSION now (so the first press isn't delayed by
          // a system dialog) but do NOT open the mic. The recorder is opened by
          // beginUserTurn and closed on release — nothing listens in between.
          void this.primeMicPermission();
          // Prompt AI to greet user
          this.promptAIGreeting();
          // Last thing in the handler: a tap latched during the connect is
          // replayed from here, and it must find a fully configured session.
          this.emitReady();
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
            // While a scripted block owns the speaker the live AI is muted —
            // drop any leftover audio (e.g. from the cancelled "yes" response)
            // so it never overlaps a pre-rendered clip.
            //
            // deterministicBreathing covers the breathing program;
            // scriptedAudioActive covers every other clip block (Phase 3's
            // relaxation). Both mean the same thing here: clips own the room.
            if (this.deterministicBreathing || this.scriptedAudioActive) {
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
          // Phase 3's turn (if this was one) is over, so the confirm button may
          // be tapped again for the next place.
          this.relaxationTurnActive = false;
          if (this.pendingSessionClose) {
            // That was the closing turn. Nothing follows it but the ending.
            this.finishAfterClosingLine();
          } else if (this.pendingBodyHandoff && !this.isSessionEnding) {
            // She just finished the grounding->body hand-off line. Phase 3 is
            // driven, not waited for: kick it off instead of arming the dead-air
            // guard (there is nothing for the user to answer yet).
            this.startBodyPhase();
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

PHASE 1 — BREATHE: Say NOTHING until the app asks you to speak — the user taps a button first (they have no microphone here). When asked, your ENTIRE turn is three words: "Hey... ${namePart}" — a soft "Hey", a ~1 second pause, then their name, warmly. Nothing else: the app then speaks the rest of the greeting itself, in your voice, from pre-recorded audio ("I am here with you. We will start with a simple breathing practice, and then move on to some grounding and relaxation and reframing."), so anything you add after their name talks over it. No question of any kind (no "Are you ready?", no talk-or-breathe choice, nothing about how they feel). Do NOT count or begin the breathing yourself — the app runs the whole program with its own recorded voice, and you stay MUTED for all of it. You will be told when it has finished.

FROM PHASE 2 ONWARDS: speak even more softly and slowly than in Phase 1, and ask ONE question per turn — ask it, then STOP and end your turn and wait in silence for their reply. You cannot pause mid-sentence to listen, so ending the turn IS how you listen. Never run several steps together and never answer your own question.

PHASE 2 — GROUNDING: Then guide grounding, ONE question per turn: "Look around. Tell me 5 things you can see." → "And what are the two things closest to you right now — the nearest things within reach of your hands?" → TEXTURE (what those TWO things feel like, one per turn) → 2 you can hear → 2 you can smell, ending there — there is NO taste step, never ask what they can taste. Ask what is WITHIN REACH before asking about texture; never pick the objects yourself out of the 5 they could see, since most of those are across the room and asking them to touch something unreachable makes them feel unheard. Two textures only, then move on. Ask for the TEXTURE, not the object, and if they just say "nice" narrow it for them ("Cool, or warm? Smooth, or rough?"). ALWAYS say something back about what they actually said before the next question — every single reply, with no exceptions, even when the answer is short, vague or "I don't know". Never a bare "Good." and never open a turn with the next question. COUNT what they gave you: if they named fewer than you asked for, do not move on — FIRST picture the scene back to them from what they DID name, as a place rather than a list ("A lamp, your mug, the window. So there's a bit of light beside you, and something warm in your hands."), THEN gently invite the rest ("That's three. Two more — what else is in front of you? Even something small."). At most twice per step, then let it go kindly. THE LAST TURN OF GROUNDING IS COMPULSORY: before handing them on, take everything they gave you across the whole exercise — what they could see, the two things within reach, how those felt, what they could hear, what they could smell — and say their place back to them as a couple of warm sentences, a picture of somewhere safe they are sitting in right now rather than a list or a summary ("So here you are. A little lamp beside you, the rain on the window... a warm mug in your hands, that low hum from the fridge. That's your room, right now — and it's a good place to be."). Use only their own words and things, never add an object they did not name, and never make it a tally of what they managed. Then close it in EXACTLY this order, every session: first the line "You are safe right now." on its own, then ONE short warm line of adjectives about the PLACE (calm, quiet, warm, soft, still — about where they are, never about how well they did): "You are safe right now. It's a quiet, warm little room — and it's yours." Never skip the safety line and never let the adjectives come before it. Then end that turn on the VERBATIM line "We'll now move to some physical relaxation." and stop there.

PHASE 3 — BODY: You say NOTHING in this phase. The app plays it from pre-recorded audio in your voice — four places (shoulders, eyebrows, jaw, fingers) paced by a "Done" button, then a closing line gathering all four — and you stay MUTED throughout, exactly as you do for the breathing. Do not speak, do not offer a place, do not summarise, and ask nothing. You will be told when it has finished.

PHASE 4 — REFRAME: The opening question is also pre-recorded and the app speaks it, in your voice: "Your body is so much calmer now. So tell me what's been on your mind — talking about it helps, and I might be able to offer you a different way of looking at it. You've got about a minute, and it's yours." Treat it as something YOU said: do not repeat it and do not greet — just WAIT for their answer. Everything after that answer is yours, live: reference their situation, validate, unpack, reframe, empower. Questions are welcome from here on — still one per turn, then wait.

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
   * Start the session clock.
   *
   * THE CLOCK DOES NOT OWN THE SCRIPT. Phases 1-3 are a guided exercise with a
   * natural end (breathe -> ground -> relax); only Phase 4 is an open-ended
   * conversation that genuinely needs a time limit. So the clock's job is to end
   * the REFRAME, not to end the session wherever it happens to be.
   *
   * It used to be the other way round: a hard 300s stop, with ONE 60s extension
   * if the reframe hadn't been reached. That put an absolute ceiling of 6 minutes
   * on a script that regularly needs longer — the breathing program alone is ~2
   * minutes and grounding is seven or eight turns paced by the user — so the
   * session would guillotine itself part-way through Phase 3, typically around
   * the eyebrows. The user lost the relaxation AND the reframe, which is most of
   * what they came for.
   *
   * Now SESSION_DURATION_MS is when we start LOOKING for an acceptable place to
   * end, and considerEndingSession decides whether this is one.
   */
  private startSessionTimer() {
    if (__DEV__)
      console.log(
        `[RealtimeVoice] Session clock started (looking to end from ${SESSION_DURATION_MS / 1000}s)`,
      );

    // SESSION_DURATION_MS is when we START LOOKING for a good place to end, not
    // when we end. From there considerEndingSession re-asks every
    // SESSION_END_POLL_MS until the answer is yes.
    this.sessionTimer = setTimeout(
      () => this.considerEndingSession(),
      SESSION_DURATION_MS,
    );

    // ANDROID MEMORY FIX: Start keepalive and memory monitoring
    this.startKeepalive();
    if (Platform.OS === "android") {
      this.startAndroidMemoryMonitor();
    }
  }

  /**
   * "May the session end now?" Asked once the nominal duration is up, then again
   * every SESSION_END_POLL_MS until the answer is yes. See startSessionTimer.
   */
  private considerEndingSession() {
    // Callable from anywhere (the poll, or the moment Phase 4's minute runs out),
    // so retire any pending poll rather than ending up with two chains.
    if (this.sessionTimer) {
      clearTimeout(this.sessionTimer);
      this.sessionTimer = null;
    }
    if (!this.isConnected || this.isSessionEnding) return;

    const blocked = this.sessionEndBlockedReason();
    if (blocked) {
      if (__DEV__)
        console.log(`[RealtimeVoice] Not ending yet - ${blocked}`);
      this.sessionTimer = setTimeout(
        () => this.considerEndingSession(),
        this.nextEndPollDelay(),
      );
      return;
    }

    // The session does not just stop any more: she gets ONE closing turn first,
    // and the session ends when THAT has finished playing (see sendClosingLine).
    // Crisis is the exception — checkForEmergencyContent owns the ending there,
    // and a "talk to someone you trust" line after a crisis referral would be
    // grotesque.
    if (
      this.variant === "test" &&
      !this.isEmergencyEnding &&
      !this.closingLineRequested
    ) {
      this.sendClosingLine();
      this.sessionTimer = setTimeout(
        () => this.considerEndingSession(),
        this.nextEndPollDelay(),
      );
      return;
    }

    if (__DEV__) console.log("[RealtimeVoice] Session complete - ending");
    this.isSessionEnding = true;
    this.endSessionSilently();
  }

  /**
   * How long to wait before re-asking. Coarse while we are merely watching for
   * the session to reach a natural end, tight once Phase 4's minute is spent and
   * the only thing left is to catch the gap after her last answer — 15 seconds of
   * silence there would read as the app having hung.
   */
  private nextEndPollDelay(): number {
    return this.isReframeBudgetSpent()
      ? SamsaraRealtimeService.CLOSING_POLL_MS
      : SamsaraRealtimeService.SESSION_END_POLL_MS;
  }

  /**
   * Why the session may not end right now — or null if it may.
   *
   * Ordered most-important first:
   *  - the hard ceiling beats everything, so a session nobody is participating
   *    in can't hold a realtime socket open forever;
   *  - the guided exercise (phases 1-3) is never cut off part-way. It is short,
   *    it is scripted, and it ends on its own;
   *  - the reframe gets its full REFRAME_BUDGET_MS of speaking time;
   *  - the closing turn, once asked for, is always delivered in full;
   *  - and we never end in the middle of anyone's sentence.
   */
  private sessionEndBlockedReason(): string | null {
    const elapsed = Date.now() - this.sessionStartTime;
    if (elapsed >= SamsaraRealtimeService.SESSION_HARD_MAX_MS) return null;

    // The closing turn has been asked for but hasn't landed yet. This outranks
    // the checks below: once she has been told to say goodbye, the session must
    // not end until she has.
    if (this.pendingSessionClose) return "closing line not delivered";

    // The scripted exercise is still running. "reframe" is the only phase the
    // clock is allowed to end, and it is reached deterministically (see
    // sendReframeOpener), so this cannot strand the session.
    if (this.variant === "test" && this.sessionPhase !== "reframe") {
      return `still in phase "${this.sessionPhase}"`;
    }

    if (!this.hasReachedCognitivePhase) return "reframe not started";
    // The budget is measured from the user's first tap, so a long silence
    // before they begin cannot eat it. If they never begin, the hard ceiling
    // checked at the top of this method is what ends the session.
    if (this.reframeBudgetStartMs === null) return "reframe budget not begun";
    const inReframe = Date.now() - this.reframeBudgetStartMs;
    if (inReframe < SamsaraRealtimeService.REFRAME_BUDGET_MS) {
      return `reframe has had ${Math.round(inReframe / 1000)}s`;
    }

    // Don't cut her off mid-sentence; the next poll will catch the gap. This is
    // also what lets a rant that ran past the minute still get its answer: the
    // turn is in flight, so the close waits for it.
    if (this.isPlayingAudio || this.hasActiveResponse) return "still speaking";
    // Nor mid-answer.
    if (this.micCaptureOpen || this.isUserSpeaking) return "user is speaking";

    return null;
  }

  /**
   * Ask for the ONE closing turn, then end once it has been spoken.
   *
   * WHY THIS EXISTS. The session used to just stop — the clock ran out and the
   * socket closed mid-conversation, deliberately, because letting the model
   * decide when to wrap up made it sign off early and repeatedly. That rule
   * (never say goodbye) solved the wrong half of the problem: the model still
   * should not CHOOSE to end, but the session does need an ending.
   *
   * So the app chooses, and she speaks it. Same driven-turn shape as
   * startBodyPhase / sendReframeOpener: request the turn, wait for the audio to
   * genuinely drain, then move on — here, into the aftercare flow, whose next
   * screen (CareLink) is exactly the reach-out this line asks for.
   */
  private sendClosingLine() {
    if (!this.isConnected || !this.ws) return;
    this.closingLineRequested = true;
    this.pendingSessionClose = true;
    // No new user turns from here — the conversation is over, she is closing it.
    this.stopReframeCountdown(true);
    if (__DEV__) console.log("[RealtimeVoice] Reframe complete - closing turn");
    this.sendEvent({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "system",
        content: [
          {
            type: "input_text",
            text:
              "[SYSTEM: closing] This is the LAST thing you will say. Do not ask anything, and do not start a new thread of conversation. " +
              "In a few unhurried sentences: land the perspective you offered them once more, in their own situation and their own words, then send them to a person. " +
              "Do NOT suggest any other action, do NOT list steps, and do NOT say you will be here or that you are always available.\n\n" +
              "END WITH THESE WORDS, as your final sentences, essentially verbatim — a word may bend to fit what came before, but the meaning and the warmth must not:\n\n" +
              `"${CLOSING_REACH_TEXT}"\n\n` +
              "Then stop.",
          },
        ],
      },
    });
    this.sendEvent({ type: "response.create" });
  }

  /**
   * The closing turn has finished GENERATING. Let it finish playing, then end.
   * Fired from response.done, like the other driven seams.
   */
  private finishAfterClosingLine() {
    if (!this.isConnected || this.isEmergencyEnding) return;
    void (async () => {
      // pendingSessionClose deliberately stays TRUE across this await. It is what
      // sessionEndBlockedReason uses to refuse to end, and the end poll is still
      // ticking every CLOSING_POLL_MS — clearing it before the settle would let
      // that poll end the session in the middle of the very line we are waiting
      // for. It is cleared below, together with the flag that stops the poll.
      await this.settleBeforeNextTurn(SamsaraRealtimeService.CLOSING_SEAM_GAP_MS);
      if (!this.isConnected || this.isSessionEnding) return;
      if (__DEV__)
        console.log("[RealtimeVoice] Closing line delivered - ending session");
      this.pendingSessionClose = false;
      this.isSessionEnding = true;
      this.endSessionSilently();
    })();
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
   * button. If Samsara is mid-speech, interrupt it first, then clear any stale
   * input buffer and OPEN THE MICROPHONE for this turn.
   *
   * The mic's whole life is this press and the matching release — there is no
   * always-on recorder to gate any more (see startTurnRecording).
   */
  beginUserTurn() {
    if (!this.isConnected || !this.ws) return;
    // While the deterministic breathing program runs the live AI is muted and
    // the scripted clips own the audio — ignore a stray press of the speak
    // button so the user's mic never streams over the breathing cues.
    if (this.deterministicBreathing) return;
    // Belt-and-braces on the phase gate: the screen does not render a speak
    // button in Phase 1 or Phase 3, so a press here means something is out of
    // sync. Refuse rather than open a mic the phase has no use for.
    if (!this.phaseAllowsMic()) {
      if (__DEV__)
        console.log(
          `[RealtimeVoice] Speak button ignored - no mic in phase "${this.sessionPhase}"`,
        );
      return;
    }

    // The user is answering — cancel the dead-air nudge and forget the count,
    // so a later pause gets the full allowance again.
    this.clearSilenceNudge();
    this.consecutiveSilenceNudges = 0;

    // Barge in over a PRE-RENDERED line the same way the block below barges in
    // over a live one. The only clip that plays while a mic exists is Phase 4's
    // opener (Phases 1 and 3 have no speak button, and phaseAllowsMic already
    // refused above), and an eager user talking over it must not end up
    // recording against her voice. A clip carries no server response to cancel,
    // so silencing the stream is the whole of it.
    if (this.isClipSpeaking()) {
      this.clipPlaybackUntilMs = 0;
      this.scriptedAudioActive = false;
      void clipPlayer.stopCurrent();
      void this.applyLiveSoundConfig();
    }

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

    // PHASE 4'S MINUTE STARTS HERE, on the first tap only. The budget is time
    // to SAY what is wrong, so it is counted from the moment they take the mic;
    // every later turn in the phase runs against the same clock.
    if (this.sessionPhase === "reframe" && this.reframeBudgetStartMs === null) {
      this.reframeBudgetStartMs = Date.now();
      if (__DEV__)
        console.log("[RealtimeVoice] Reframe minute started (first mic open)");
      this.startReframeCountdown();
    }

    this.isUserSpeaking = true;
    this.userTurnStartMs = Date.now();
    // OPEN THE MIC. This is the only place a recorder is created: the mic
    // exists for the duration of one held button and nothing longer.
    void this.startTurnRecording(++this.micTurnSeq);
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
    // Claim the turn id NOW, so a startTurnRecording still coming up from the
    // press finds its turn already gone and closes itself instead of leaving a
    // mic open after release.
    this.micTurnSeq++;

    if (heldMs < SamsaraRealtimeService.MIN_USER_TURN_MS) {
      if (__DEV__)
        console.log(`[RealtimeVoice] User turn too short (${heldMs}ms) - discarding`);
      this.sendEvent({ type: "input_audio_buffer.clear" });
      void this.stopTurnRecording({ flush: false });
      return;
    }

    // Everything from here has to wait for the mic to close, so it is ordered
    // behind that in finishUserTurn.
    void this.finishUserTurn(heldMs);
  }

  /**
   * Release path for a turn long enough to be real: close the mic (which
   * flushes the tail of the hold), then commit the audio and ask for a reply.
   *
   * Async ONLY because closing the mic is. The commit has to come after it: the
   * final fraction of a second of speech is still in the recorder when the
   * finger lifts, and committing first would cut the last syllable off every
   * single answer.
   */
  private async finishUserTurn(heldMs: number) {
    await this.stopTurnRecording({ flush: true });

    // The session may have ended while the mic was closing.
    if (!this.isConnected || !this.ws) return;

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
    this.micTurnSeq++;
    this.sendEvent({ type: "input_audio_buffer.clear" });
    void this.stopTurnRecording({ flush: false });
    if (__DEV__) console.log("[RealtimeVoice] User turn cancelled");
  }

  // ============================================
  // MICROPHONE LIFECYCLE (turn-scoped)
  // ============================================

  /**
   * Ask for microphone permission WITHOUT opening the microphone.
   *
   * Called once when the session starts, purely so the first press of the speak
   * button isn't swallowed by a system permission dialog. Getting permission is
   * not the same as recording — nothing is captured until beginUserTurn.
   */
  private async primeMicPermission() {
    try {
      await Audio.requestPermissionsAsync();
    } catch {
      // Ignore — the real request happens again when the mic actually opens,
      // and a denial surfaces there.
    }
  }

  /**
   * OPEN the microphone for exactly one user turn.
   *
   * WHY TURN-SCOPED. This used to run once at session.created and stay open for
   * the whole session, with only the *sending* gated on isUserSpeaking. That
   * meant the mic captured every phase — Phase 1's breathing cues, Phase 3's
   * relaxation, every one of Samsara's own answers — into a single ever-growing
   * file, and each user turn shipped the whole backlog since the last release.
   * By Phase 2 that was minutes of audio (mostly Samsara's own voice) per turn,
   * re-read and re-decoded off disk 20x a second, which starved the JS thread
   * that also pumps the WebSocket — so her replies arrived too late to play and
   * cut out mid-sentence. See streamAudioToOpenAI.
   *
   * Now: open on press, close on release, delete the file. The mic captures the
   * user answering a question and nothing else, and no audio outlives the turn
   * it belongs to.
   *
   * `turn` is the id claimed by the press. Native start-up is not instant, so by
   * the time it finishes the turn may already be over (a fast tap) or the phase
   * may have moved on — in which case we close what we just opened.
   */
  private async startTurnRecording(turn: number) {
    this.micCaptureOpen = true;
    try {
      if (Platform.OS === "android") {
        await this.startAndroidRecording();
      } else {
        await this.startIOSRecording();
      }
    } catch (error) {
      if (__DEV__) console.error("[RealtimeVoice] Mic open failed:", error);
      this.micCaptureOpen = false;
      return;
    }

    if (turn !== this.micTurnSeq) {
      if (__DEV__)
        console.log("[RealtimeVoice] Mic opened for a turn already over - closing");
      await this.stopTurnRecording({ flush: false });
    }
  }

  /**
   * CLOSE the microphone and destroy this turn's recording.
   *
   * `flush` drains whatever the poller hasn't sent yet and appends it, so the
   * end of the hold isn't lost. It is false on the paths that are throwing the
   * audio away anyway (an accidental tap, a drag-off, a phase change).
   *
   * Idempotent — safe to call when no mic is open, which is most of the session.
   */
  private async stopTurnRecording({ flush }: { flush: boolean } = { flush: false }) {
    if (this.audioStreamInterval) {
      clearInterval(this.audioStreamInterval);
      this.audioStreamInterval = null;
    }

    if (Platform.OS === "android") {
      if (this.androidRecordingSubscription) {
        this.androidRecordingSubscription.remove();
        this.androidRecordingSubscription = null;
      }
      try {
        await ExpoPlayAudioStream.stopRecording();
      } catch {
        // Ignore - may not be recording
      }
      this.micCaptureOpen = false;
      this.isRecording = false;
      return;
    }

    // iOS: stop first so the WAV is finalised on disk, THEN read the tail (a
    // finalised file is the only way to be sure we have every byte), then bin
    // the file. Nothing of this turn survives the turn.
    const recording = this.recording;
    this.recording = null;
    let uri: string | null = null;
    if (recording) {
      uri = recording.getURI() ?? null;
      try {
        await recording.stopAndUnloadAsync();
      } catch {
        // Ignore - may already be stopped
      }
    }

    if (flush && uri) {
      // Joins the end of the tick chain, so any tick still in flight finishes
      // (and advances the cursor) before we read what is left.
      await this.queueMicTick(uri);
    }

    this.micCaptureOpen = false;
    this.isRecording = false;
    // Reset the cursor: the next turn is a brand new file starting at zero.
    this.lastFileSize = 0;
    this.wavDataStart = 44;

    // Fire-and-forget: nothing waits on the delete, and the release path is
    // already holding up the commit (and so the reply) until the mic is closed.
    if (uri) {
      FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {
        // Ignore - the OS clears the cache directory anyway
      });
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
          // The recorder only exists for the duration of one held button (see
          // startTurnRecording), so every callback here belongs to a real user
          // turn. micCaptureOpen (not isUserSpeaking) is the gate so the last
          // chunk, which lands just after the finger lifts, still gets sent.
          if (!this.isConnected || !this.micCaptureOpen) return;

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
   * iOS recording using expo-av (LinearPCM). ONE recorder per user turn — see
   * startTurnRecording for why this is no longer session-scoped.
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
    // A fresh file for a fresh turn: the cursor and the header offset both
    // belong to the recording we are about to make, not the last one.
    this.lastFileSize = 0;
    this.wavDataStart = 44;

    try {
      // NOTE: deliberately NOT calling setAudioModeAsync here. The session-wide
      // audio mode (set once in initAudio) already has allowsRecordingIOS, and
      // re-applying it on every press re-routes the audio session mid-session,
      // which is audible in the live AI's playback.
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

      // Stream audio every 100ms. Each tick now reads only the bytes recorded
      // since the last one (see streamAudioToOpenAI), so this is a few KB of
      // work per tick regardless of how long the session has been running.
      this.audioStreamInterval = setInterval(() => {
        void this.queueMicTick();
      }, 100);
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
   * Queue one capture tick behind the previous one. See micTickChain — this is
   * the ONLY way streamAudioToOpenAI should be called.
   */
  private queueMicTick(finalUri?: string): Promise<void> {
    this.micTickChain = this.micTickChain
      .then(() => this.streamAudioToOpenAI(finalUri))
      .catch(() => {
        // A failed tick must not break the chain for every tick after it.
      });
    return this.micTickChain;
  }

  /**
   * Stream this turn's newly-recorded audio to OpenAI (iOS only — Android
   * streams via the onAudioStream callback).
   *
   * INCREMENTAL BY CONTRACT. It reads ONLY the bytes written since the previous
   * tick, using readAsStringAsync's position/length. It used to read and decode
   * the ENTIRE recording every tick and then throw away all but the tail; since
   * the recording was also session-long, by Phase 2 that was ~9MB read and
   * base64-decoded twenty times a second. That saturated the JS thread the
   * WebSocket runs on, so Samsara's audio arrived too late to play and her
   * sentences cut out. Two things fix it: the recorder is now turn-scoped (see
   * startTurnRecording), and this reads a window instead of a file.
   *
   * `finalUri` is passed by stopTurnRecording to flush the tail of the hold
   * after the recorder has been unloaded — at that point `this.recording` is
   * already gone, but the finalised file is still on disk.
   */
  private async streamAudioToOpenAI(finalUri?: string) {
    // Android uses expo-audio-stream callback, not this method
    if (Platform.OS === "android") return;

    const uri = finalUri ?? this.recording?.getURI();
    if (!uri || !this.isConnected || !this.ws) return;
    // Mid-turn ticks require an open mic. The release flush is exempt: it runs
    // deliberately, once, after the mic has been closed.
    if (!finalUri && !this.micCaptureOpen) return;

    try {
      const fileInfo = await FileSystem.getInfoAsync(uri);
      if (!fileInfo.exists) return;
      const fileSize = fileInfo.size ?? 0;

      // FIRST TICK of this turn: learn the real sample rate and where the PCM
      // starts. Only the first 200 bytes are needed for that.
      if (this.lastFileSize === 0) {
        if (fileSize < 200) return; // header not fully on disk yet
        const header = global.atob(
          await FileSystem.readAsStringAsync(uri, {
            encoding: FileSystem.EncodingType.Base64,
            position: 0,
            length: 200,
          }),
        );

        // Find fmt chunk and parse sample rate
        for (let i = 12; i < 100; i++) {
          if (header.substring(i, i + 4) === "fmt ") {
            const fmtData = i + 8;
            this.actualSampleRate =
              header.charCodeAt(fmtData + 4) |
              (header.charCodeAt(fmtData + 5) << 8) |
              (header.charCodeAt(fmtData + 6) << 16) |
              (header.charCodeAt(fmtData + 7) << 24);
            if (__DEV__)
              console.log(
                `[RealtimeVoice] Recording sample rate: ${this.actualSampleRate}Hz`,
              );
            break;
          }
        }

        // Find data chunk
        for (let i = 12; i < 196; i++) {
          if (header.substring(i, i + 4) === "data") {
            this.wavDataStart = i + 8;
            break;
          }
        }

        // Start the cursor at the PCM, so the header is never sent as audio.
        this.lastFileSize = this.wavDataStart;
      }

      const startPos = Math.max(this.lastFileSize, this.wavDataStart);
      // Whole PCM16 samples only — a half sample would desync every byte after
      // it. The remainder is picked up by the next tick.
      let length = fileSize - startPos;
      length -= length % 2;
      // 480 bytes = 10ms at 24kHz mono. Below that it isn't worth a read; the
      // release flush takes whatever is left.
      if (length < 480 && !finalUri) return;
      if (length <= 0) return;

      let audioData = global.atob(
        await FileSystem.readAsStringAsync(uri, {
          encoding: FileSystem.EncodingType.Base64,
          position: startPos,
          length,
        }),
      );
      // How much of the FILE this tick consumed. Captured before resampling,
      // which changes the byte count but not the file position.
      const consumed = startPos + length;

      // Resample if the recorder didn't give us the rate we told the API to
      // expect (see audioConfig's input.format.rate).
      if (this.actualSampleRate !== 24000 && this.actualSampleRate > 0) {
        audioData = this.resamplePCM16(audioData, this.actualSampleRate, 24000);
      }

      // ECHO GATE: the mic is only open while the user holds the button, so the
      // one way playback and capture overlap is a deliberate barge-in. Quiet
      // audio there is Samsara leaking out of the speaker, not the user.
      if (this.isPlayingAudio) {
        const rms = this.calculateRMS(audioData);
        if (rms < 2500) {
          this.lastFileSize = consumed;
          return;
        }
        if (__DEV__)
          console.log(
            `[RealtimeVoice] Loud audio during playback (RMS: ${Math.round(rms)}) - user interrupting`,
          );
      }

      this.sendEvent({
        type: "input_audio_buffer.append",
        audio: global.btoa(audioData),
      });
      this.lastFileSize = consumed;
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
    // Memoised on this key in clipPlayer, alongside the clip config's own key.
    // Errors are swallowed there and the key forgotten, so the next call
    // retries rather than trusting a config that never landed.
    await applyEngineConfig("live:48000:voiceProcessing", {
      sampleRate: 48000,
      playbackMode: "voiceProcessing", // Optimized for voice
    });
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
   * Finalize streaming playback when response is complete: watch for the native
   * queue to drain, and mark her as no longer speaking when it does.
   *
   * `isPlayingAudio` going false here is the ONE signal that a turn has actually
   * finished coming out of the speaker, and the driven phase hand-offs wait on
   * it (settleBeforeNextTurn) to decide when a phase is over. So this watch has
   * to belong to exactly one response and die with it.
   *
   * IT USED TO LEAK. Every response added a chunk-played listener and armed a
   * 30-second timer, and neither was ever cancelled — the timer's handle wasn't
   * even kept. A Phase 2/3 exchange takes roughly 30 seconds, so an old timer
   * routinely fired in the MIDDLE of a later response and declared it finished:
   * her audio cut out, the UI dropped back to "listening", and any phase seam
   * waiting on isPlayingAudio moved early. Now there is at most one watch, it is
   * keyed to its own response, and it is always retired.
   */
  private async finalizeStreamingPlayback() {
    if (__DEV__) {
      console.log(
        `[RealtimeVoice] Streaming complete: ${this.streamingChunkCount} chunks`
      );
    }

    // Retire the previous response's watch before arming this one.
    this.clearPlaybackWatch();

    const responseId = this.currentResponseId;
    const settle = (why: string) => {
      // Guard: only ever act on the response this watch was armed for. If a new
      // response has started (or playback was torn down), this watch is stale
      // and must keep its hands off.
      if (this.currentResponseId !== responseId) return;
      if (__DEV__) console.log(`[RealtimeVoice] AI audio finished (${why})`);
      this.clearPlaybackWatch();
      this.isPlayingAudio = false;
      this.isStreamingPlayback = false;
      this.onSpeakingChange?.(false);
    };

    this.playbackDoneSubscription = ExpoPlayAudioStream.subscribeToSoundChunkPlayed(
      async (event) => {
        if (event.isFinal) settle("streaming");
      }
    );

    // Safety net only - if the native "queue drained" event never arrives, don't
    // leave her marked as speaking forever.
    this.playbackDoneTimeout = setTimeout(
      () => settle("timeout"),
      SamsaraRealtimeService.PLAYBACK_WATCH_MAX_MS,
    );
  }

  /**
   * Retire the current playback watch (listener + safety timer). Idempotent, and
   * the only place either is torn down — see finalizeStreamingPlayback for why
   * leaving one behind is actively harmful.
   */
  private clearPlaybackWatch() {
    if (this.playbackDoneSubscription) {
      try {
        this.playbackDoneSubscription.remove();
      } catch {
        // Ignore
      }
      this.playbackDoneSubscription = null;
    }
    if (this.playbackDoneTimeout) {
      clearTimeout(this.playbackDoneTimeout);
      this.playbackDoneTimeout = null;
    }
  }

  /**
   * Stop streaming playback (used on interrupt)
   */
  private async stopStreamingPlayback() {
    if (!this.currentResponseId) return;

    // This turn is over by force, so its "playback finished" watch is moot —
    // and a watch left armed here is exactly the one that used to fire during a
    // LATER response and cut it off (see finalizeStreamingPlayback).
    this.clearPlaybackWatch();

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
    this.relaxationClosing = false;
    this.relaxationTurnActive = false;
    this.setRelaxationPoint(null);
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
      // Backstop: normally a no-op because continueAfterBreathing warmed these
      // minutes ago, and preload dedupes per clip. Only does real work if that
      // warm failed — better a brief pause here than a silent Phase 3.
      await clipPlayer
        .preload([...RELAXATION_CLIPS, ...REFRAME_CLIPS])
        .catch(() => {});
      // NOW move the phase: this is what swaps the screen over to Phase 3, so it
      // waits until Phase 2 has genuinely finished speaking rather than firing
      // the moment the transition line was heard mid-sentence.
      this.setSessionPhase("body");
      // Phase 3 speaks entirely from clips and has no microphone, so this is the
      // one window in the session where swapping the model is inaudible. Fired
      // and not awaited: the relaxation must start now, and the reconnect has
      // the whole phase to land.
      this.modelSwapPromise = this.swapToReframeModel();
      this.speakRelaxationStep();
    })();
  }

  /** True while a pre-rendered clip's audio is still sounding. */
  private isClipSpeaking(): boolean {
    return Date.now() < this.clipPlaybackUntilMs;
  }

  /**
   * Speak ONE pre-rendered line, resolving when its audio has actually finished
   * — not when it was handed to the engine.
   *
   * Two things make this different from asking the live model to speak:
   *
   * 1. There is no response.done. Every phase hand-off in this file is driven
   *    off that event (or off settleBeforeNextTurn watching isPlayingAudio,
   *    which only tracks the LIVE playback path). A clip sets neither, so the
   *    measured WAV duration is the completion signal, and callers await this.
   * 2. The clips need their own engine config (see clipPlayer.ensureSoundConfig
   *    — iOS plays them in "regular" mode because voiceProcessing's AGC ducks
   *    pre-rendered audio). That config is memoised against the live one, so
   *    the first clip pays for it and the rest are free.
   */
  private async speakClip(name: ClipName): Promise<void> {
    this.scriptedAudioActive = true;
    await clipPlayer.ensureSoundConfig();
    const durationMs = clipPlayer.durationMs(name) ?? 0;
    this.clipPlaybackUntilMs = Date.now() + durationMs;
    await clipPlayer.play(name);
    // play() returns at ENQUEUE. Wait out the remainder of the measured
    // duration so the caller resolves when the room is actually quiet again.
    const remainingMs = this.clipPlaybackUntilMs - Date.now();
    if (remainingMs > 0) {
      await new Promise<void>((resolve) => setTimeout(resolve, remainingMs));
    }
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
    // The closing summary is the last thing Phase 3 says and the app drives what
    // follows it. There is nothing left for this button to advance.
    if (this.relaxationClosing) return;
    // One tap per place — see relaxationTurnActive.
    if (this.relaxationTurnActive) return;
    // Still talking — ignore the tap rather than speaking over herself. The UI
    // disables the button while she speaks; this is the guard behind it.
    //
    // isClipSpeaking is the clip-path arm of this guard: Phase 3's lines are
    // pre-rendered, so they set neither hasActiveResponse nor isPlayingAudio
    // (both belong to the live response path). Without it every tap would be
    // accepted and the user could run straight through the whole phase.
    if (this.hasActiveResponse || this.isPlayingAudio) return;
    if (this.isClipSpeaking()) return;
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
    // The button now confirms this exact place ("Relaxed Shoulders"), so it is
    // set as she is asked to speak it, not when she finishes.
    this.setRelaxationPoint(point.doneLabel);
    this.relaxationTurnActive = true;
    if (__DEV__)
      console.log(`[RealtimeVoice] Relaxation point: ${point.key} (clip)`);
    void (async () => {
      await this.speakClip(point.clip);
      // A clip produces no response.done, so release the confirm button here —
      // that is what response.done does for every live turn.
      this.relaxationTurnActive = false;
    })();
  }

  /**
   * The closing line of Phase 3: gather every place they have softened and
   * widen it to the whole body. Arms the Phase 4 hand-off, since nothing the
   * user does can end this turn.
   */
  private speakRelaxationClose() {
    if (__DEV__) console.log("[RealtimeVoice] Relaxation close (clip)");
    this.relaxationClosing = true;
    this.relaxationTurnActive = true;
    // Nothing left to confirm — the summary gathers the four places and the app
    // drives what follows, so the button goes away rather than sitting there inert.
    this.setRelaxationPoint(null);
    void (async () => {
      await this.speakClip(RELAXATION_CLOSE_CLIP);
      this.relaxationTurnActive = false;
      // Phase 3's closing line is the last thing it says, and it asked nothing
      // and offered no mic — so nothing the user does can end the phase. Drive
      // Phase 4 from here.
      //
      // This used to be armed with pendingReframeHandoff and fired from the
      // response.done handler. A clip has no response.done, so the completion
      // of its audio IS the trigger now.
      if (!this.isConnected || this.isSessionEnding || this.isEmergencyEnding) {
        return;
      }
      this.startReframePhase();
    })();
  }

  /**
   * Phase 3 (body relaxation) is done. Drive the Phase 4 opener.
   *
   * Needed because Phase 3 is a monologue with no microphone: it ends on a
   * statement, not a question, so nothing the user does can advance the
   * session. Mirrors startBodyPhase — fired on response.done, since a
   * response.create while one is in flight is rejected.
   *
   * PHASE 3 OWNS THE SCREEN UNTIL ITS SUMMARY IS FINISHED. The closing summary
   * is the last thing Phase 3 says, so the phase must not move while it is still
   * being spoken. settleBeforeNextTurn below waits for her audio to actually
   * drain (not merely for the server to stop generating), and only then does
   * sendReframeOpener move the phase and bring the mic back. Same shape as the
   * grounding -> body seam in startBodyPhase.
   */
  private startReframePhase() {
    if (!this.isConnected || !this.ws) return;
    if (this.isSessionEnding || this.isEmergencyEnding) return;
    if (__DEV__)
      console.log("[RealtimeVoice] Relaxation complete - starting Phase 4");
    // Phase 3's clips are done, so the live AI owns the speaker again. Clearing
    // this BEFORE the seam gap means the engine is re-plumbed during the silence
    // after the closing line rather than under Phase 4's first chunk — the same
    // reason continueAfterBreathing does it there. See applyLiveSoundConfig.
    this.scriptedAudioActive = false;
    void this.applyLiveSoundConfig();
    void (async () => {
      // Same seam treatment as grounding -> body: let the closing line land and
      // leave a beat before asking what is on their mind.
      await this.settleBeforeNextTurn(
        SamsaraRealtimeService.REFRAME_SEAM_GAP_MS,
      );
      // Normally already finished — the swap started a whole relaxation phase
      // ago. Awaiting it matters only if the reconnect was slow: the opener's
      // context note has to reach the socket that will actually answer, not the
      // one about to be retired.
      if (this.modelSwapPromise) {
        await this.modelSwapPromise.catch(() => {});
        this.modelSwapPromise = null;
        // Open is not the same as configured: the opener's context note has to
        // land on a socket that has had its session.created (and therefore its
        // instructions), or it arrives before the model knows who it is.
        await this.waitFor(
          () => this.sessionReady,
          SamsaraRealtimeService.SOCKET_READY_TIMEOUT_MS,
        );
      }
      if (!this.isConnected || this.isSessionEnding) return;
      this.sendReframeOpener();
    })();
  }

  /** The Phase 4 opener itself, sent once the Phase 3 seam has settled. */
  private sendReframeOpener() {
    // Move the phase HERE, where the app knows for a fact that Phase 4 is
    // starting because it is the thing starting it. checkForCognitivePhase
    // also gets there by matching phrases in her transcript, but that is a
    // guess: reword the opener and the match fails, and since "body" is a
    // phase with no microphone (SESSION_PHASES_WITH_MIC) the user would be
    // left in a phase that asks them a question and gives them no way to
    // answer it. The phrase match stays as the LIVE variant's fallback, where
    // nothing drives the phases.
    this.setSessionPhase("reframe");
    // Start the reframe's clock here too, and UNCONDITIONALLY: this call IS the
    // start of Phase 4, so it is the only honest moment to start timing the
    // minute the user gets. Deferring to whatever checkForCognitivePhase may
    // already have set would hand them a short minute — Phase 3's closing summary
    // says "your body is so much calmer", which is one of the phrases it matches,
    // so the clock would have started back during the relaxation and a good part
    // of the minute would be gone before they were ever asked a question.
    this.hasReachedCognitivePhase = true;
    this.cognitivePhaseStartTime = Date.now();
    // The minute is SHOWN now (a full arc) but does not START now: it starts
    // when the user first opens the mic — see beginUserTurn. Phase 4 opens with
    // ~15s of pre-rendered question, and the pause after it belongs to the user
    // thinking, not to their answer.
    this.reframeBudgetStartMs = null;
    this.publishFullReframeBudget();
    // The opener is PRE-RENDERED (see REFRAME_OPENER_TEXT), so nothing is asked
    // of the model here — but it still has to KNOW the question was asked, or
    // the user's answer arrives with nothing in the transcript for it to be an
    // answer to, and the model re-asks or re-greets. Phase 3's clips needed no
    // such note because nothing downstream refers back to them; this one is the
    // question the whole reframe hangs off.
    this.sendEvent({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "system",
        content: [
          {
            type: "input_text",
            text:
              "[SYSTEM: relaxation complete] The body relaxation is finished, so do NOT repeat any of it and do not add more relaxation. " +
              "The app has JUST spoken Phase 4's opening question aloud, in your voice: " +
              `"${REFRAME_OPENER_TEXT}" ` +
              "Treat it as something YOU just said. Do NOT say it again, do NOT greet, and do NOT ask anything else yet — simply WAIT. " +
              "The user has a microphone again from here — they tap to start recording and tap again to send, and the app keeps it open for at least thirty seconds so they cannot cut themselves short — so a good stretch of silence is correct and expected. When they answer, respond to what they actually said.",
          },
        ],
      },
    });
    // No response.create: the clip IS the turn. Asking for a response here
    // would have her speak over her own recording.
    void (async () => {
      await this.speakClip("reframeOpener");
      // Hand the speaker back to the live AI. This is not optional: the whole
      // reframe conversation is live from here, and scriptedAudioActive gates
      // audio deltas — leaving it set would silently drop every word of every
      // reply she makes for the rest of the session.
      this.scriptedAudioActive = false;
      void this.applyLiveSoundConfig();
    })();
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
        // clips in "regular" mode on iOS, which voiceProcessing's AGC would
        // duck). Nothing to forget here any more: clip and live configs share
        // one memo keyed by config (see applyEngineConfig), so the live config
        // is genuinely re-applied at the hand-off back rather than assumed.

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
    // The live AI owns the speaker again from here. Defensive: the greeting body
    // clip clears this itself, but this is the one place the whole session
    // funnels through on the way back to live speech, and a stuck flag here
    // would silently drop every word of grounding.
    this.scriptedAudioActive = false;
    // Warm Phase 3's clips HERE. Grounding is minutes of back-and-forth in
    // which the JS thread is idle while the user answers, so the iOS upsample
    // (~1M string concatenations per clip) lands in dead time. Doing it any
    // later — in startBodyPhase, say — would put that burst immediately before
    // the first relaxation line, which is exactly where a hitch is audible.
    clipPlayer
      .preload([...RELAXATION_CLIPS, ...REFRAME_CLIPS])
      .catch(() => {});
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
   * Check if AI has reached the cognitive restructuring phase.
   *
   * Its real job is the SESSION TIMER: hasReachedCognitivePhase /
   * cognitivePhaseStartTime are what stop the clock cutting the session off
   * before the reframe has had its minute (see startSessionTimer).
   *
   * It must NOT move the on-screen phase in the TEST variant. Two reasons, and
   * they compound:
   *
   *   1. It runs on `response.audio_transcript.done`, which fires when the
   *      server finishes GENERATING her words — seconds before she finishes
   *      SPEAKING them. Anything it moves, it moves early.
   *   2. Its phrases ("body is calmer", "body is so much calmer") are things
   *      she genuinely says in PHASE 3's closing summary, where she gathers the
   *      four places and widens the softness out. So the summary that ends
   *      Phase 3 was itself flipping the screen to Phase 4 — mid-sentence.
   *
   * So it is now LIVE-VARIANT ONLY. In the test variant every transition is
   * DRIVEN by the app, which knows exactly when each phase starts
   * (finishDeterministicBreathing, startBodyPhase, sendReframeOpener) and waits
   * for her audio to drain first; sendReframeOpener sets the reframe clock there
   * too. A phrase guess has nothing to add and can only ever be early. The live
   * variant has no driven phases, so the guess stays as its only signal.
   */
  private checkForCognitivePhase(transcript: string) {
    // The test variant drives Phase 4 itself and sets both the phase and the
    // clock in sendReframeOpener, so there is nothing here for it to contribute —
    // only harm it can do by firing on a phrase from an earlier phase.
    if (this.variant === "test") return;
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
      // Live variant only — the test variant returned at the top.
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
    this.clearPlaybackWatch();
    if (this.isStreamingPlayback) {
      await this.stopStreamingPlayback();
    }

    // Close the mic and delete this turn's recording. Usually a no-op — the mic
    // is only open while the speak button is held — but a session can end
    // mid-hold (timer, crisis, the user leaving), and that recording must not
    // outlive it.
    this.micTurnSeq++;
    await this.stopTurnRecording({ flush: false });

    if (Platform.OS === "android") {
      // Fully destroy to release native resources
      try {
        ExpoPlayAudioStream.destroy();
      } catch {
        // Ignore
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
    // Drop the latch BEFORE emitting, so a stale tap cannot be replayed into
    // the next session, and the screen sees the session go un-ready.
    this.pendingStartRequest = false;
    this.sessionReady = false;
    this.emitReady();
    this.setBreathingCommitted(false);
    // Tear down the deterministic breathing program + return the orb to ambient.
    this.stopBreathingVisual();
    // Silence any scripted clip still sounding and drop Phase 3's payloads.
    // stopBreathingVisual reaches breathingController, which only releases the
    // BREATHING clips (the player is shared, so it must not evict anyone
    // else's) — the relaxation set is this file's to clean up.
    clipPlayer.invalidate();
    void clipPlayer.stopCurrent();
    clipPlayer.release([
      ...GREETING_CLIPS,
      ...RELAXATION_CLIPS,
      ...REFRAME_CLIPS,
    ]);
    this.scriptedAudioActive = false;
    this.clipPlaybackUntilMs = 0;
    this.lastFileSize = 0;
    this.micCaptureOpen = false;
    this.isUserSpeaking = false;
    this.hasActiveResponse = false;
    this.isEmergencyEnding = false;
    this.hasReachedCognitivePhase = false;
    this.cognitivePhaseStartTime = 0;
    this.reframeBudgetStartMs = null;
    this.relaxationClosing = false;
    this.relaxationTurnActive = false;
    this.pendingSessionClose = false;
    this.closingLineRequested = false;
    // Emit, so a screen still mounted after the session ends isn't left showing
    // a confirm button for a place nobody is working on any more.
    this.setRelaxationPoint(null);
    this.stopReframeCountdown();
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
    this.clearPlaybackWatch();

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
        const recording = this.recording;
        this.recording = null;
        const uri = recording.getURI();
        recording
          .stopAndUnloadAsync()
          .catch(() => {})
          // Bin the turn's audio with it — a hard cutoff is the one path that
          // could otherwise leave a recording on disk after the session is gone.
          .then(() =>
            uri
              ? FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {})
              : undefined,
          );
      }
    } catch {
      // Ignore
    }
    this.isRecording = false;
    this.micCaptureOpen = false;
    // Invalidate any mic open still coming up, so it closes itself on arrival
    // instead of opening a recorder into a dead session.
    this.micTurnSeq++;
    this.stopReframeCountdown();
    this.pendingSessionClose = false;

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
