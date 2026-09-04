/**
 * Managing Anxiety - Affirmations Practice Screen
 *
 * Steps the user through 5 "I am …" affirmations over a calm purple gradient
 * background. For each one:
 *   1. The affirmation is shown with the completing word in a fancy purple
 *      italic (the "I am" prefix stays in the regular serif).
 *   2. The user TAPS the mic to start recording and taps again to stop — a
 *      start/stop toggle, not hold-to-speak, so nobody has to keep a finger
 *      down while reading the words aloud. It's Samsara's MicrophoneButton
 *      driven in its tap-to-toggle mode: white when idle, purple and expanded
 *      with a pulsing ring for as long as it is recording.
 *   3. On the stop tap, the recording is played back to the user, then the
 *      words fade out → the next affirmation's words fade in. After the 5th,
 *      the view fades into the completion screen. No submit button and no
 *      progress tabs — the button state and the line beneath it are the only
 *      feedback. Tapping during playback barge-ins and re-records the current
 *      affirmation instead of advancing.
 *
 * Recording uses expo-av's Audio.Recording (local only — no AI, no upload);
 * the exercise is tracked by count. Mic permission is requested on mount so
 * the first tap starts instantly. An open-ended recording can't run forever:
 * MAX_RECORDING_MS auto-stops it exactly as a stop tap would, so a forgotten
 * session ends itself instead of recording until the screen is closed.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "react-native";
import { Audio, AVPlaybackStatus } from "expo-av";
import * as Haptics from "expo-haptics";
import { PurpleAuroraBackground } from "../../components/PurpleAuroraBackground";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  Typography,
  colors,
  XMarkIcon,
  HeartIcon,
} from "../../primitives";
import { Button } from "../../components/Button";
import { IconButton } from "../../components/IconButton";
import { MicrophoneButton, VoiceStatusLine } from "../samsara/VoiceStatus";
import type { StatusMode, VoiceButtonMode } from "../samsara/VoiceStatus";

// ============================================
// CONSTANTS
// ============================================
/** Each affirmation always begins with "I am"; the completing word is the
 *  part rendered in the fancy purple italic. */
const AFFIRMATION_PREFIX = "I am";
const AFFIRMATIONS: string[] = [
  "enough",
  "calm",
  "capable",
  "worthy",
  "safe",
];
const TOTAL_STEPS = AFFIRMATIONS.length; // 5 affirmations
// Slow, calm cross-fade between affirmations — the words drift out and the
// next ones drift in, unhurried.
const FADE_MS = 1400;
// Safety net for the start/stop toggle: with no finger held down, a user who
// walks away would otherwise record indefinitely. Two minutes is far longer
// than reading five words aloud, so this only ever catches the forgotten case.
const MAX_RECORDING_MS = 120_000;

// ============================================
// TYPES
// ============================================
export interface AffirmationsPracticeProps {
  /** Called when close (X) is pressed */
  onClose?: () => void;
  /** Called when "Go to next exercise" is pressed */
  onNextExercise?: (data: { affirmationCount: number }) => void;
  /** Called when "Back to today's plan" is pressed */
  onBackToPlan?: (data: { affirmationCount: number }) => void;
}

// ============================================
// AFFIRMATIONS PRACTICE SCREEN
// ============================================
export const AffirmationsPractice: React.FC<AffirmationsPracticeProps> = ({
  onClose,
  onNextExercise,
  onBackToPlan,
}) => {
  const [index, setIndex] = useState(0);
  // "idle" = not recording, "recording" = mic capture in progress (started by a
  // tap, ended by the next tap), "playing" = playing the recording back.
  const [recordState, setRecordState] = useState<
    "idle" | "recording" | "playing"
  >("idle");
  const [isComplete, setIsComplete] = useState(false);

  const recordingRef = useRef<Audio.Recording | null>(null);
  const playbackRef = useRef<Audio.Sound | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const permissionRef = useRef<boolean | null>(null);
  // Auto-stop timer for MAX_RECORDING_MS.
  const maxDurationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // True while startRecording is between prepare and start — a stop tap can
  // land in that window, so it's remembered rather than dropped.
  const startingRef = useRef(false);
  const pendingStopRef = useRef(false);
  // Barge-in flag: set when the user re-records during playback, so the
  // playback's completion callback does NOT advance.
  const interruptedRef = useRef(false);

  const isLast = index === TOTAL_STEPS - 1;

  // Clean up any active recording + playback on unmount.
  useEffect(() => {
    return () => {
      if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
      if (maxDurationTimerRef.current)
        clearTimeout(maxDurationTimerRef.current);
      const rec = recordingRef.current;
      if (rec) {
        rec.stopAndUnloadAsync().catch(() => {});
      }
      const sound = playbackRef.current;
      if (sound) {
        sound.stopAsync().catch(() => {});
        sound.unloadAsync().catch(() => {});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Request mic permission on mount so the first record tap starts instantly
  // (the OS only prompts the first time; later calls are no-ops).
  useEffect(() => {
    (async () => {
      try {
        const { status } = await Audio.requestPermissionsAsync();
        permissionRef.current = status === "granted";
        if (permissionRef.current) {
          await Audio.setAudioModeAsync({
            allowsRecordingIOS: true,
            playsInSilentModeIOS: true,
          });
        }
      } catch (e) {
        if (__DEV__) console.warn("[Affirmations] permission failed:", e);
      }
    })();
  }, []);

  // Advance to the next affirmation (or finish). Called after the recording
  // stops; the keyed words Animated.View cross-fades to the next one.
  const advance = useCallback(() => {
    setRecordState("idle");
    if (isLast) {
      setIsComplete(true);
    } else {
      setIndex((i) => i + 1);
    }
  }, [isLast]);

  // Stop the current recording, play it back to the user, then advance to
  // the next affirmation once playback finishes (the keyed words
  // Animated.View cross-fades slowly to the next one).
  const stopAndPlayback = useCallback(async () => {
    // Claim the recording up front: a second stop tap (or the auto-stop timer
    // firing as the user taps) then finds nothing and returns, instead of
    // stopping twice and advancing twice.
    const rec = recordingRef.current;
    recordingRef.current = null;
    if (!rec) return;

    if (maxDurationTimerRef.current) {
      clearTimeout(maxDurationTimerRef.current);
      maxDurationTimerRef.current = null;
    }

    let uri: string | null = null;
    try {
      await rec.stopAndUnloadAsync();
      uri = rec.getURI();
    } catch (e) {
      if (__DEV__) console.warn("[Affirmations] stop failed:", e);
    } finally {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
    }

    // Nothing to play back — just advance.
    if (!uri) {
      advance();
      return;
    }

    interruptedRef.current = false;
    setRecordState("playing");
    try {
      // Route audio to the speaker for audible playback.
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
      });
      const { sound } = await Audio.Sound.createAsync({ uri });
      if (interruptedRef.current) {
        // User barge-in happened while the sound was loading.
        sound.unloadAsync().catch(() => {});
        return;
      }
      playbackRef.current = sound;
      let finished = false;
      const finish = () => {
        if (finished || interruptedRef.current) return;
        finished = true;
        if (safetyTimerRef.current) {
          clearTimeout(safetyTimerRef.current);
          safetyTimerRef.current = null;
        }
        sound.unloadAsync().catch(() => {});
        playbackRef.current = null;
        advance();
      };
      sound.setOnPlaybackStatusUpdate((status: AVPlaybackStatus) => {
        if (!status.isLoaded) {
          finish();
          return;
        }
        if (status.didJustFinish) finish();
      });
      await sound.playAsync();
      // Safety: if the completion callback never fires, advance after 20s.
      safetyTimerRef.current = setTimeout(finish, 20000);
    } catch (e) {
      if (__DEV__) console.warn("[Affirmations] playback failed:", e);
      playbackRef.current = null;
      advance();
    }
  }, [advance]);

  // Start capture. Called by the first tap, and by a tap during playback
  // (barge-in) to re-record the current affirmation.
  const startRecording = useCallback(async () => {
    pendingStopRef.current = false;
    startingRef.current = true;

    // Barge-in: if a playback is in progress, stop it and prevent its
    // completion from advancing so the user can re-record this affirmation.
    if (playbackRef.current) {
      interruptedRef.current = true;
      if (safetyTimerRef.current) {
        clearTimeout(safetyTimerRef.current);
        safetyTimerRef.current = null;
      }
      playbackRef.current.stopAsync().catch(() => {});
      playbackRef.current.unloadAsync().catch(() => {});
      playbackRef.current = null;
    }

    if (!permissionRef.current) {
      // Re-check in case the user enabled it after the mount prompt.
      try {
        const { status } = await Audio.requestPermissionsAsync();
        permissionRef.current = status === "granted";
      } catch (e) {
        if (__DEV__) console.warn("[Affirmations] permission failed:", e);
      }
    }
    if (!permissionRef.current) {
      startingRef.current = false;
      Alert.alert(
        "Microphone needed",
        "Please allow microphone access so you can record your affirmation.",
        [{ text: "OK" }],
      );
      return;
    }

    try {
      // Reconfigure the audio session for recording each time (playback may
      // have switched it to the speaker route).
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const rec = new Audio.Recording();
      await rec.prepareToRecordAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
      );
      await rec.startAsync();
      recordingRef.current = rec;
      startingRef.current = false;
      setRecordState("recording");
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      // Nothing is being held down, so cap the take (see MAX_RECORDING_MS).
      maxDurationTimerRef.current = setTimeout(() => {
        maxDurationTimerRef.current = null;
        void stopAndPlayback();
      }, MAX_RECORDING_MS);
      // A stop tap that landed while this was starting up: honour it now.
      if (pendingStopRef.current) {
        pendingStopRef.current = false;
        await stopAndPlayback();
      }
    } catch (e) {
      startingRef.current = false;
      if (__DEV__) console.warn("[Affirmations] start failed:", e);
      Alert.alert("Recording failed", "Could not start recording. Try again.");
    }
  }, [stopAndPlayback]);

  // The one mic handler: tap to start, tap again to stop. Tapping during
  // playback starts a fresh recording of the same affirmation (barge-in).
  const handleMicPress = useCallback(() => {
    if (recordingRef.current) {
      void stopAndPlayback();
      return;
    }
    if (startingRef.current) {
      // Tapped twice faster than the recorder could spin up — remember the
      // stop so startRecording can apply it the moment it's live.
      pendingStopRef.current = true;
      return;
    }
    void startRecording();
  }, [startRecording, stopAndPlayback]);

  // Mic button mode + status line. While recording it's the purple, expanded
  // "holding" button (the capture look — here it's toggled, not held); while
  // playing back it reads as "speaking" (white button + accent ring +
  // waveform), which fits audio playing.
  const isRecording = recordState === "recording";
  const buttonMode: VoiceButtonMode =
    recordState === "recording"
      ? "holding"
      : recordState === "playing"
        ? "speaking"
        : "idle";
  // Idle always shows the instructional prompt, not the listening animation:
  // with a start/stop toggle, "Listening…" while nothing is recording would be
  // a lie, and the prompt is what tells the user to tap.
  const statusMode: StatusMode =
    recordState === "recording"
      ? "listening"
      : recordState === "playing"
        ? "speaking"
        : "prompt";

  // ============================================
  // COMPLETION VIEW
  // ============================================
  if (isComplete) {
    return (
      <Screen bgColor="black">
        <PurpleAuroraBackground />
        <Row align="center" justify="flex-end" px="default" py="xxs">
          <IconButton
            icon={<XMarkIcon />}
            variant="ghost"
            size="medium"
            onPress={onClose}
            accessibilityLabel="Close"
          />
        </Row>
        <Flex flex={1} px="default" py="lg">
          <Animated.View
            entering={FadeIn.duration(FADE_MS)}
            style={{
              flex: 1,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Box mb="lg">
              <HeartIcon size={64} color={colors.accent.purple} />
            </Box>
            <Typography variant="h2" align="center">
              Session complete
            </Typography>
            <Box mt="sm">
              <Typography
                variant="body-default"
                color="secondary"
                align="center"
              >
                You spoke all {TOTAL_STEPS} affirmations.
              </Typography>
            </Box>
          </Animated.View>
        </Flex>
        <Flex px="default" py="default" gap="sm">
          <Button
            label="Go to next exercise"
            variant="filled"
            onPress={() => onNextExercise?.({ affirmationCount: TOTAL_STEPS })}
            fullWidth
          />
          <Button
            label="Back to today's plan"
            variant="outlined"
            onPress={() => onBackToPlan?.({ affirmationCount: TOTAL_STEPS })}
            fullWidth
          />
        </Flex>
        <HomeIndicator />
      </Screen>
    );
  }

  // ============================================
  // AFFIRMATION VIEW
  // ============================================
  return (
    <Screen bgColor="black">
      <PurpleAuroraBackground />

      {/* Header: close (right) only — no nav tabs, no progress bar */}
      <Row align="center" justify="flex-end" px="default" py="xxs">
        <IconButton
          icon={<XMarkIcon />}
          variant="ghost"
          size="medium"
          onPress={onClose}
          accessibilityLabel="Close"
        />
      </Row>

      {/* Affirmation words float directly on the purple-black gradient — no
          card. The outer Animated.View fades out when switching to completion;
          the inner keyed Animated.View cross-fades the words between
          affirmations. */}
      <Flex flex={1} px="default" py="lg">
        <Animated.View
          exiting={FadeOut.duration(FADE_MS)}
          style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
        >
          <Typography
            variant="body-default"
            color="secondary"
            align="center"
            style={{ marginBottom: 24 }}
          >
            Read this aloud
          </Typography>

          {/* "I am" + completing word in fancy purple italic. Keyed by index
              so each finished take cross-fades the words. */}
          <Animated.View
            key={index}
            entering={FadeIn.duration(FADE_MS)}
            exiting={FadeOut.duration(FADE_MS)}
            style={{ alignItems: "center" }}
          >
            <Typography variant="h1" align="center">
              {AFFIRMATION_PREFIX}{" "}
              <Typography
                variant="h1-italic"
                style={{ color: colors.accent.purple }}
              >
                {AFFIRMATIONS[index]}
              </Typography>
            </Typography>
          </Animated.View>
        </Animated.View>
      </Flex>

      {/* Start/stop mic area — Samsara's MicrophoneButton in tap-to-toggle
          mode, with the VoiceStatusLine beneath it. Tap once and it turns
          purple and stays that way, recording, until the next tap stops it and
          plays the take back. */}
      <Flex align="center" px="default" pt="default" pb="sm" gap="md">
        <MicrophoneButton
          mode={buttonMode}
          disabled={false}
          onPress={handleMicPress}
          accessibilityLabel={
            isRecording ? "Stop recording" : "Start recording"
          }
          // Really expand while recording, and show Samsara's expanding accent
          // ring glowing outward the whole time it's capturing.
          holdExpansion={1.28}
          glowOnHold
        />

        <VoiceStatusLine mode={statusMode} promptText="Tap to record" />

        {/* The toggle's one weak spot: once recording starts there's nothing
            on screen that says how to end it, since the status line is showing
            the listening animation. Fixed height so the layout doesn't shift
            when it appears. */}
        <Box height={20} style={{ justifyContent: "center" }}>
          {isRecording && (
            <Typography variant="body-small" color="tertiary" align="center">
              Tap again to stop
            </Typography>
          )}
        </Box>
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default AffirmationsPractice;