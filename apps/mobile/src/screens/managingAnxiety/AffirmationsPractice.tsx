/**
 * Managing Anxiety - Affirmations Practice Screen
 *
 * Steps the user through 5 "I am …" affirmations over a calm purple gradient
 * background. For each one:
 *   1. The affirmation is shown with the completing word in a fancy amber
 *      italic (the "I am" prefix stays in the regular serif).
 *   2. The user holds the mic — the exact same hold-to-speak button Samsara
 *      uses (white → purple while held) — to record themselves reading it.
 *   3. On release, the recording stops and is played back to the user, then
 *      the words fade out → the next affirmation's words fade in. After the
 *      5th, the view fades into the completion screen. No submit button, no
 *      progress tabs, no recording indicator — the button turning purple is
 *      the only feedback. Pressing the mic during playback barge-ins and
 *      re-records the current affirmation instead of advancing.
 *
 * Recording uses expo-av's Audio.Recording (local only — no AI, no upload);
 * the exercise is tracked by count. Mic permission is requested on mount so
 * the first hold starts instantly.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "react-native";
import { Audio, AVPlaybackStatus } from "expo-av";
import * as Haptics from "expo-haptics";
import { PurpleGradientBackground } from "../../components/PurpleGradientBackground";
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
 *  part rendered in the fancy amber italic. */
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
  // "idle" = not recording, "recording" = mic capture in progress (button held),
  // "playing" = playing the user's recording back to them.
  const [recordState, setRecordState] = useState<
    "idle" | "recording" | "playing"
  >("idle");
  const [isComplete, setIsComplete] = useState(false);
  // First voice interaction: until the user holds the mic once, the status line
  // shows the instructional prompt; after that it shows the state animation
  // (mirrors Samsara's VoiceStatusLine behavior).
  const [hasInteracted, setHasInteracted] = useState(false);

  const recordingRef = useRef<Audio.Recording | null>(null);
  const playbackRef = useRef<Audio.Sound | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const permissionRef = useRef<boolean | null>(null);
  // If the user releases before startAsync resolves, stop as soon as it starts.
  const releasedRef = useRef(false);
  // Barge-in flag: set when the user re-records during playback, so the
  // playback's completion callback does NOT advance.
  const interruptedRef = useRef(false);

  const isLast = index === TOTAL_STEPS - 1;

  // Clean up any active recording + playback on unmount.
  useEffect(() => {
    return () => {
      if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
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

  // Request mic permission on mount so the first hold-to-record press starts
  // instantly (the OS only prompts the first time; later calls are no-ops).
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
    let uri: string | null = null;
    try {
      const rec = recordingRef.current;
      if (rec) {
        await rec.stopAndUnloadAsync();
        uri = rec.getURI();
        recordingRef.current = null;
      }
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

  // Hold-to-record: press starts capture, release stops + plays back.
  const handlePressIn = useCallback(async () => {
    releasedRef.current = false;
    setHasInteracted(true);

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
      setRecordState("recording");
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      // If the user already released before startAsync resolved, finish now.
      if (releasedRef.current) {
        await stopAndPlayback();
      }
    } catch (e) {
      if (__DEV__) console.warn("[Affirmations] start failed:", e);
      Alert.alert("Recording failed", "Could not start recording. Try again.");
    }
  }, [stopAndPlayback]);

  const handlePressOut = useCallback(async () => {
    releasedRef.current = true;
    if (recordingRef.current) {
      await stopAndPlayback();
    }
    // Else: press released before the recording fully started. handlePressIn
    // will see releasedRef and stop+playback once startAsync resolves.
  }, [stopAndPlayback]);

  // Mic button mode + status line — mirror Samsara. While holding it's the
  // purple "holding" button; while playing back it reads as "speaking" (white
  // button + accent ring + waveform), which fits audio playing.
  const buttonMode: VoiceButtonMode =
    recordState === "recording"
      ? "holding"
      : recordState === "playing"
        ? "speaking"
        : "idle";
  const statusMode: StatusMode =
    recordState === "recording"
      ? "listening"
      : recordState === "playing"
        ? "speaking"
        : hasInteracted
          ? "listening"
          : "prompt";

  // ============================================
  // COMPLETION VIEW
  // ============================================
  if (isComplete) {
    return (
      <Screen bgColor="black">
        <PurpleGradientBackground />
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
              <HeartIcon size={64} color={colors.secondary.amber} />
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
      <PurpleGradientBackground />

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

          {/* "I am" + completing word in fancy amber italic. Keyed by index so
              each release cross-fades the words. */}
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
                style={{ color: colors.secondary.amber }}
              >
                {AFFIRMATIONS[index]}
              </Typography>
            </Typography>
          </Animated.View>
        </Animated.View>
      </Flex>

      {/* Hold-to-record mic area — identical to Samsara's: the same
          MicrophoneButton with the VoiceStatusLine beneath it. White →
          purple while held; release stops the recording and fades onward. */}
      <Flex align="center" px="default" pt="default" pb="sm" gap="md">
        <MicrophoneButton
          mode={buttonMode}
          disabled={false}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          accessibilityLabel="Hold to record, release to send"
          // Really expand while held, and show Samsara's expanding accent
          // ring glowing outward while the user speaks.
          holdExpansion={1.28}
          glowOnHold
        />

        <VoiceStatusLine
          mode={statusMode}
          promptText="Hold to record, release to send"
        />
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default AffirmationsPractice;