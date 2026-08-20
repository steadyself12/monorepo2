/**
 * Samsara Voice Input Screen
 *
 * Live voice AI interaction with Samsara using OpenAI's Realtime API.
 * Provides sub-second latency voice conversations via WebRTC.
 *
 * Features:
 * - Direct WebRTC connection to OpenAI
 * - Real-time speech-to-speech interaction
 * - Sub-second response latency
 * - Automatic voice activity detection
 */
import React, { useEffect, useCallback, useState, useRef } from "react";
import { StyleSheet, Alert, Modal, View, Text } from "react-native";
import { StatusBar } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Audio } from "expo-av";
import {
  Flex,
  Row,
  HomeIndicator,
  ActiveSamsaraOrb,
  colors,
  XMarkIcon,
  PhoneIcon,
  getResponsiveOrbSize,
  scaleVertical,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Button } from "../../components/Button";
import { AuroraWaveBackground } from "../../components/AuroraWaveBackground";
import { MentalHealthHotlines } from "../settings/MentalHealthHotlines";
import { useSamsaraRealtime } from "../../services/samsara/useSamsaraRealtime";
import {
  SessionStatus,
  SESSION_PHASE_LABELS,
  SESSION_PHASES_WITH_MIC,
} from "../../services/samsara/types";
import { useUser } from "../../services/hooks/useUser";
import { MicrophoneButton, VoiceStatusLine } from "./VoiceStatus";
import type { VoiceButtonMode, StatusMode } from "./VoiceStatus";

// Maximum time user can spend on helpline screen before session ends (10 seconds)
const HELPLINE_TIMEOUT_MS = 10000;

// Inhale ambient bed: a very-low-volume looping background sound played ONLY
// while the orb is expanding (breathingPhase === "inhale"). It is cut the
// instant the hold begins: the hold carries its spoken "Hold" cue and nothing
// else — no bed under it, and the controller force-stops its own stream first
// (see breathingController's hold step) — so after that one word the hold is
// quiet, held by the orb frozen at full size. A Metro asset (assets/audio/).
const INHALE_AMBIENT_SOUND = require("../../../assets/audio/myson-dr-52.m4a");
const INHALE_AMBIENT_VOLUME = 0.18;
// Exhale ambient bed: the SAME treatment on the contraction — a very-low-volume
// looping background sound played only while the orb is shrinking
// (breathingPhase === "exhale"). Pauses the instant exhale ends. It carries the
// whole 8s exhale, since the "Breathe out" cue is ~1.5s of it.
const EXHALE_AMBIENT_SOUND = require("../../../assets/audio/myson-dr-55.m4a");
const EXHALE_AMBIENT_VOLUME = 0.35;

// ============================================
// TYPES
// ============================================
export interface SamsaraVoiceInputProps {
  onClose?: () => void;
  onHelp?: () => void;
  onCantSpeak?: () => void;
  onComplete?: () => void;
  /**
   * "test" runs the breathing-first TEST session (promptTest.md): Phase 1 greets,
   * names the plan (breathing -> grounding -> reframing), asks NOTHING, and waits
   * on a screen with NO microphone until the user taps into breathing. Omit for
   * the live session.
   */
  variant?: "default" | "test";
}

// ============================================
// SAMSARA VOICE INPUT SCREEN
// ============================================
export const SamsaraVoiceInput: React.FC<SamsaraVoiceInputProps> = ({
  onClose,
  onHelp,
  onCantSpeak,
  onComplete,
  variant = "default",
}) => {
  const {
    state,
    connect,
    disconnect,
    isAvailable,
    setOnComplete,
    setOnEmergencyDetected,
    setUserName,
    setVariant,
    startBreathing,
    advanceRelaxation,
    beginUserTurn,
    commitUserTurn,
    cancelUserTurn,
  } = useSamsaraRealtime(false);

  // Signed-in user's name — used to personalize Samsara's greeting
  // ("Hey, I am here with [name]. Would you like to talk or breathe with me
  // today?"). useUser caches the profile in memory, so this is usually
  // available synchronously on first render.
  const { profile } = useUser();

  // TEST variant: set once the user taps into breathing, which reveals the mic.
  const [hasBegunBreathing, setHasBegunBreathing] = useState(false);

  // Helpline modal state
  const [showHelpline, setShowHelpline] = useState(false);
  const helplineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Push-to-talk state
  const [isHolding, setIsHolding] = useState(false);
  const pressStartRef = useRef<number>(0);
  const HOLD_MIN_MS = 250; // Ignore accidental taps

  // First voice interaction: once the user has held the speak button once, the
  // instructional "Hold to speak, release to send" prompt disappears and the
  // Waiting/Processing/Speaking state animations take over the status line.
  const [hasInteracted, setHasInteracted] = useState(false);
  // True between committing a user turn and Samsara starting to speak — the
  // "Processing" (thinking) state. Cleared the moment audio playback begins,
  // or on barge-in (a new hold) / disconnect.
  const [isProcessing, setIsProcessing] = useState(false);

  // Inhale ambient sound (loaded once on mount so the first inhale has no
  // load delay; played/paused from the breathing-phase effect below).
  const ambientSoundRef = useRef<Audio.Sound | null>(null);
  // Exhale ambient sound — same idea, played only while the orb is shrinking.
  const exhaleAmbientSoundRef = useRef<Audio.Sound | null>(null);

  // Guided-breathing orb: the service activates the orb on Samsara's breathing
  // setup line (4-7-8) or box-breathing intro, then runs a CLOCK-driven
  // expand -> freeze -> contract sequence whose durations come from prompt.md
  // (4-7-8 = 4/7/8 counts, box = 4/4/4/4, 2s per count). We feed breathingPhase
  // + breathingTotal into ActiveSamsaraOrb so it smoothly expands on inhale,
  // freezes large on hold, contracts on exhale (and freezes small on box's
  // holdEmpty). No count number is rendered; only the expansion/contraction.

  // Whether the speak button is interactive (only once the session is live)
  const canSpeak = state.status === SessionStatus.ACTIVE;

  // Hold-to-speak handlers
  const handlePressIn = useCallback(() => {
    if (!canSpeak) return;
    pressStartRef.current = Date.now();
    setIsHolding(true);
    setHasInteracted(true);
    // Barge-in: a new hold cancels any pending "thinking" state.
    setIsProcessing(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    beginUserTurn();
  }, [canSpeak, beginUserTurn]);

  const handlePressOut = useCallback(() => {
    if (!canSpeak) return;
    setIsHolding(false);
    const heldMs = Date.now() - pressStartRef.current;
    if (heldMs >= HOLD_MIN_MS) {
      commitUserTurn();
      // The user's audio is committed; show "Processing" until Samsara speaks.
      setIsProcessing(true);
    } else {
      cancelUserTurn();
    }
  }, [canSpeak, commitUserTurn, cancelUserTurn]);

  // Samsara started speaking → we're no longer in the "thinking" gap.
  useEffect(() => {
    if (state.isSpeaking) setIsProcessing(false);
  }, [state.isSpeaking]);

  // Reset processing if the session drops out of ACTIVE (disconnect / error).
  useEffect(() => {
    if (state.status !== SessionStatus.ACTIVE) setIsProcessing(false);
  }, [state.status]);

  // The deterministic breathing program starts the instant the user confirms
  // "yes" (commitUserTurn → handleReadyConfirmation). Clear the post-commit
  // "processing" state the moment breathing activates so no processing dots /
  // ring flash before the "breathing" status line takes over.
  useEffect(() => {
    if (state.breathingActive) setIsProcessing(false);
  }, [state.breathingActive]);

  // Set up completion callback
  useEffect(() => {
    if (onComplete) {
      setOnComplete(onComplete);
    }
  }, [onComplete, setOnComplete]);

  // Set up emergency detection callback - exits to home when AI recommends crisis services
  useEffect(() => {
    if (onClose) {
      setOnEmergencyDetected(onClose);
    }
  }, [onClose, setOnEmergencyDetected]);

  // Handle helpline timeout - if user spends > 10 seconds, end session
  useEffect(() => {
    if (showHelpline) {
      helplineTimerRef.current = setTimeout(() => {
        if (__DEV__)
          console.log("[SamsaraVoice] Helpline timeout - ending session");
        setShowHelpline(false);
        disconnect();
        onClose?.();
      }, HELPLINE_TIMEOUT_MS);
    } else {
      // Clear timer when modal is closed
      if (helplineTimerRef.current) {
        clearTimeout(helplineTimerRef.current);
        helplineTimerRef.current = null;
      }
    }

    return () => {
      if (helplineTimerRef.current) {
        clearTimeout(helplineTimerRef.current);
      }
    };
  }, [showHelpline, disconnect, onClose]);

  // Determine orb state based on session status
  const isListening =
    state.status === SessionStatus.ACTIVE && !state.isSpeaking;
  const isConnecting = state.status === SessionStatus.CONNECTING;
  const isActive = isListening || isConnecting || state.isSpeaking;

  // TEST variant extras: the phase indicator + the tap-to-breathe control.
  const isTest = variant === "test";
  // The TEST variant's FIRST screen: Samsara is silent and simply waits. The
  // user cannot reply by voice — they tap "Let's regulate together", which is
  // what makes her greet them, and the breathing follows straight after.
  const isTestIntro =
    isTest && !hasBegunBreathing && state.sessionPhase === "breathe";
  // Whether the microphone is offered at all. The TEST session hides it through
  // "breathe" (the intro is answered by tapping, and the AI is muted for the
  // deterministic program) and through "body" (the relaxation is a monologue
  // that asks nothing). Grounding and reframe both ask the user questions, so
  // they offer it. The live session always shows it. See
  // SESSION_PHASES_WITH_MIC.
  const showMic = !isTest || SESSION_PHASES_WITH_MIC.includes(state.sessionPhase);
  // The phase label appears the moment the user commits to the session — i.e.
  // when they tap "Let's regulate together" — and then tracks the phase through
  // grounding and reframe. Deliberately NOT shown on the intro: there is nothing
  // to track yet there, and a "Phase 1 of 3" label next to the greeting turns a
  // gentle invitation into a progress bar. The sessionPhase check is a safety
  // net for the case where breathing bails out and the session advances anyway.
  const showPhaseLabel =
    isTest && (hasBegunBreathing || state.sessionPhase !== "breathe");
  // TEST variant, Phase 3: the relaxation is paced by the USER, one place at a
  // time. There is no mic, so this button is the only way forward — shown for
  // the whole phase, and disabled while Samsara is still speaking so a tap
  // can't cut her off mid-instruction.
  const isRelaxation = isTest && state.sessionPhase === "body";
  const phaseLabel = SESSION_PHASE_LABELS[state.sessionPhase];

  // Resolve the mic button's visual mode. Disabled until the session is live;
  // purple while holding; pulsing accent ring while Samsara speaks; otherwise
  // the idle white button (covers the post-commit "thinking" gap too). During
  // the deterministic breathing program the live AI is muted — force idle so
  // no "processing" ring shows.
  const buttonMode: VoiceButtonMode = !canSpeak
    ? "disabled"
    : state.breathingActive
      ? "idle"
      : isHolding
        ? "holding"
        : state.isSpeaking
          ? "speaking"
          : isProcessing
            ? "processing"
            : "idle";

  // Resolve the status line beneath the button. Before the user's first voice
  // interaction it shows the instructional prompt; after that it shows the
  // state animation: Waiting → fuzzy "Listening…", Processing → dots,
  // Speaking → waveform. Holding (user speaking) reads as "Listening…".
  // During deterministic breathing the line is intentionally empty (the orb +
  // scripted audio are the focus) — NOT "Listening…", which is what it would
  // otherwise default to after the user's first interaction.
  let statusMode: StatusMode;
  if (state.breathingActive) {
    statusMode = "breathing";
  } else if (isConnecting) {
    statusMode = "processing";
  } else if (state.isSpeaking) {
    statusMode = "speaking";
  } else if (isHolding) {
    statusMode = "listening";
  } else if (isProcessing) {
    statusMode = "processing";
  } else {
    statusMode = hasInteracted ? "listening" : "prompt";
  }

  // Push the user's display name to the service so the opening greeting is
  // personalized. Declared BEFORE the auto-connect effect so it runs first on
  // mount and the name is set before Samsara greets. Also re-applies on
  // profile changes (e.g. once a fresh fetch resolves) so reconnects use it.
  useEffect(() => {
    setUserName(profile?.display_name ?? null);
  }, [profile, setUserName]);

  // Choose the session script. MUST run before the auto-connect effect below
  // (connect() reads the variant to pick which prompt to load), which it does:
  // effects fire in declaration order.
  useEffect(() => {
    setVariant(variant);
  }, [variant, setVariant]);

  // Auto-connect when screen mounts
  useEffect(() => {
    if (isAvailable) {
      connect().catch((error) => {
        if (__DEV__) console.error("Voice connection failed:", error);
        Alert.alert(
          "Voice Unavailable",
          "Could not start voice session. Would you like to use text chat instead?",
          [
            { text: "Use Text Chat", onPress: onCantSpeak },
            { text: "Try Again", onPress: () => connect() },
          ],
        );
      });
    } else {
      // Voice not available - offer text chat
      Alert.alert(
        "Voice Unavailable",
        "Voice features are not available on this device. Use text chat instead.",
        [{ text: "Use Text Chat", onPress: onCantSpeak }],
      );
    }

    // Cleanup on unmount
    return () => {
      disconnect();
    };
  }, [isAvailable]);

  // Handle close (X button) - end session immediately and go to post-session feedback
  const handleClose = useCallback(() => {
    disconnect();
    onComplete?.();
  }, [disconnect, onComplete]);

  // Handle help - show helpline modal (session continues in background)
  const handleHelp = useCallback(() => {
    setShowHelpline(true);
  }, []);

  // Handle closing helpline modal - return to session
  const handleCloseHelpline = useCallback(() => {
    setShowHelpline(false);
  }, []);

  // Handle "I can't speak now"
  // TEST variant: the user tapped through the intro screen into breathing.
  // Hands straight to the deterministic controller (same path the live "yes"
  // takes), so the AI is muted and the scripted clips drive the orb.
  const handleRegulate = useCallback(() => {
    setHasBegunBreathing(true);
    startBreathing();
  }, [startBreathing]);

  // TEST variant, Phase 3: the user finished the relaxation point they were
  // given. There is no mic here — this tap is what asks for the next one.
  const handleRelaxationDone = useCallback(() => {
    advanceRelaxation();
  }, [advanceRelaxation]);

  const handleCantSpeak = useCallback(() => {
    disconnect();
    onCantSpeak?.();
  }, [disconnect, onCantSpeak]);

  // Load the inhale + exhale ambient beds once on mount (looping, silent
  // until played). Both are very-low-volume background sounds gated by the
  // breathing phase (see the play/pause effect below).
  useEffect(() => {
    let cancelled = false;
    const loadBed = async (
      src: number,
      label: string,
    ): Promise<Audio.Sound | null> => {
      try {
        const { sound } = await Audio.Sound.createAsync(src, {
          isLooping: true,
          volume: 0,
          shouldPlay: false,
        });
        if (cancelled) {
          await sound.unloadAsync();
          return null;
        }
        return sound;
      } catch (e) {
        if (__DEV__) console.warn(`[SamsaraVoice] ${label} ambient load failed:`, e);
        return null;
      }
    };
    (async () => {
      ambientSoundRef.current = await loadBed(INHALE_AMBIENT_SOUND, "Inhale");
      exhaleAmbientSoundRef.current = await loadBed(EXHALE_AMBIENT_SOUND, "Exhale");
    })();
    return () => {
      cancelled = true;
      const a = ambientSoundRef.current;
      const e = exhaleAmbientSoundRef.current;
      if (a) a.unloadAsync().catch(() => {});
      if (e) e.unloadAsync().catch(() => {});
      ambientSoundRef.current = null;
      exhaleAmbientSoundRef.current = null;
    };
  }, []);

  // Drive the ambient beds from the breathing phase. Inhale bed plays ONLY
  // while expanding (inhale); exhale bed plays ONLY while shrinking (exhale).
  // Each pauses + mutes the instant its phase ends — so the hold, which owns no
  // bed, carries only its spoken cue. Very low volume so they read as
  // background, not foreground.
  useEffect(() => {
    const setBed = (
      sound: Audio.Sound | null,
      shouldPlay: boolean,
      volume: number,
    ) => {
      if (!sound) return;
      if (shouldPlay) {
        sound.setIsLoopingAsync(true).catch(() => {});
        sound.setVolumeAsync(volume).catch(() => {});
        sound.playAsync().catch(() => {});
      } else {
        sound.setVolumeAsync(0).catch(() => {});
        sound.pauseAsync().catch(() => {});
      }
    };
    const active = state.breathingActive;
    setBed(
      ambientSoundRef.current,
      active && state.breathingPhase === "inhale",
      INHALE_AMBIENT_VOLUME,
    );
    setBed(
      exhaleAmbientSoundRef.current,
      active && state.breathingPhase === "exhale",
      EXHALE_AMBIENT_VOLUME,
    );
  }, [state.breathingActive, state.breathingPhase]);

  return (
    <Flex flex={1} bgColor="black">
      <StatusBar
        barStyle="light-content"
        backgroundColor={colors.product.black}
      />

      {/* TEST variant only: the living aurora behind the whole screen. Same
          intensity in every phase — the session should feel like one continuous
          place, not a lit first screen followed by a dark one. */}
      {isTest && <AuroraWaveBackground />}

      {/* Header — close (X) on the right, help on the left */}
      <SafeAreaView style={styles.header}>
        <Row
          justify="space-between"
          align="center"
          px="default"
          pt="default"
          mb="xl"
        >
          <IconButton
            icon={<PhoneIcon color={colors.text.tertiary} />}
            variant="ghost"
            size="medium"
            onPress={handleHelp}
            accessibilityLabel="Help"
          />

          {/* TEST variant: where the user is in the session. Sits between the
              two header icons (both 48pt, so it lands centred) rather than near
              the orb, which keeps it clearly chrome and not something Samsara
              is saying. */}
          {showPhaseLabel && (
            <Text style={styles.phaseLabel} numberOfLines={1}>
              {`Phase ${phaseLabel.index} · ${phaseLabel.label}`}
            </Text>
          )}

          <IconButton
            icon={<XMarkIcon />}
            variant="ghost"
            size="medium"
            onPress={handleClose}
            accessibilityLabel="Close"
          />
        </Row>
      </SafeAreaView>

      {/* Main Content - the Samsara orb. Idles normally until the service
          reports a guided-breathing phase, then expands on inhale, holds
          expanded, and contracts on exhale (no count number overlay). */}
      <View
        style={[
          styles.orbStage,
          { paddingTop: scaleVertical(80, 0.5, 1.3) },
        ]}
      >
        <ActiveSamsaraOrb
          // During the deterministic breathing program the live AI is muted and
          // the breathingController drives the orb's scale on a fixed clock.
          // Turn the "listening" wisp swirl OFF for the whole program so the
          // orb reads as calm + clock-driven (contracted on "ready", expanding
          // on inhale, holding, contracting on exhale) instead of still
          // swirling as if it were listening to the live AI. The session stays
          // ACTIVE while breathing, so without this gate isActive would keep
          // the wisps swirling through the breath.
          isListening={!state.breathingActive && (isActive || isHolding)}
          size={getResponsiveOrbSize()}
          breathingPhase={state.breathingActive ? state.breathingPhase : null}
          breathingCount={state.breathingActive ? state.breathingCount : 0}
          breathingTotal={state.breathingTotal || 4}
          breathingPhaseDurationMs={state.breathingPhaseDurationMs || 0}
        />
      </View>

      {/* CTAs - hold-to-speak microphone button + state status line */}
      <Flex align="center" px="default" pt="default" pb="sm" gap="md">
        {showMic ? (
          <>
            <MicrophoneButton
              mode={buttonMode}
              disabled={!canSpeak}
              onPressIn={handlePressIn}
              onPressOut={handlePressOut}
              accessibilityLabel={
                state.isSpeaking
                  ? "Hold to interrupt Samsara and speak"
                  : "Hold to speak to Samsara, release to send"
              }
            />

            {/* The status line is part of the mic affordance ("Hold to
                speak..."), so it goes with it — otherwise a mic-less phase
                would tell the user to hold a button that isn't there. */}
            <VoiceStatusLine
              mode={statusMode}
              promptText="Hold to speak, release to send"
            />
          </>
        ) : (
          /* Mic-less phases: the status line stands alone and shows the SAME
             little waveform the live session shows under the mic while Samsara
             speaks — that's its whole job here, signalling she's talking
             without offering a control the user isn't meant to use yet. Empty
             the rest of the time, including through the breathing program,
             where the orb and the scripted audio are the focus. */
          <VoiceStatusLine
            mode={state.isSpeaking ? "speaking" : "idle"}
            promptText=""
            // Larger than the live session's: there it sits under the mic
            // button, here it stands alone and carries the signal by itself.
            scale={1.6}
          />
        )}

        {/* TEST variant, Phase 3: "Done" paces the relaxation — one tap per
            place, and the last one moves the session into Phase 4. */}
        {isRelaxation && (
          <Button
            label="Done"
            variant="filled"
            onPress={handleRelaxationDone}
            disabled={state.isSpeaking}
            fullWidth
          />
        )}

        {/* TEST variant: the ONLY way into breathing. Samsara is silent until
            this tap — she never starts breathing herself, and there is no mic
            here anyway. The tap makes her say one greeting line, then the
            program runs. Disappears once breathing has begun. */}
        {isTestIntro && (
          <Button
            label="Let's regulate together"
            variant="filled"
            onPress={handleRegulate}
            disabled={!isActive}
            fullWidth
          />
        )}

        <Button
          label="I can't speak now"
          variant="ghost"
          onPress={handleCantSpeak}
          fullWidth
        />
      </Flex>

      <HomeIndicator />

      {/* Helpline Modal - session continues in background */}
      <Modal
        visible={showHelpline}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={handleCloseHelpline}
      >
        <MentalHealthHotlines onBack={handleCloseHelpline} />
      </Modal>
    </Flex>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  orbStage: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  // Quiet, small-caps chrome — legible over the aurora without competing with
  // the orb for attention.
  phaseLabel: {
    color: colors.text.tertiary,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
});

export default SamsaraVoiceInput;
