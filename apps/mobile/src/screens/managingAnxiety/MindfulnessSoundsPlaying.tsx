/**
 * Managing Anxiety - Mindfulness Sounds Player
 *
 * Streams the day's mindfulness sound from Supabase Storage with expo-audio.
 *
 * Unlike the guided-meditation player this replaces, there is no text-to-speech
 * fallback: these are ambient sounds, not narrated scripts, so there is nothing
 * meaningful to synthesise. If the day has no audio the screen says so and
 * offers the way back — the Start screen already gates on this, so it is only
 * reached if audio disappears mid-session.
 *
 * Playback continues in the background (headphones in, screen off, eyes shut)
 * and drives the lock-screen controls.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { TouchableOpacity } from "react-native";
import Slider from "@react-native-community/slider";
import {
  useAudioPlayer,
  useAudioPlayerStatus,
  setAudioModeAsync,
} from "expo-audio";
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  Typography,
  colors,
  radius,
  ArrowLeftIcon,
  PlayIcon,
  PauseIcon,
  BackwardIcon,
  ForwardIcon,
  BlurredLogo,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Button } from "../../components/Button";

// How far the skip controls jump, in seconds.
const SKIP_SECONDS = 10;

// ============================================
// TYPES
// ============================================
export interface MindfulnessSoundsPlayingProps {
  /** Title of the sound, shown in the header and on the lock screen. */
  title?: string;
  /** Fully-qualified audio URL. Null renders the empty state. */
  audioUrl?: string | null;
  /** Fallback length in seconds, used until the file reports its own. */
  totalDuration?: number;
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when the sound plays through to the end */
  onComplete?: () => void;
}

// ============================================
// HELPERS
// ============================================
/** Format a number of seconds as "m:ss". */
const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
};

// ============================================
// MINDFULNESS SOUNDS PLAYER
// ============================================
export const MindfulnessSoundsPlaying: React.FC<
  MindfulnessSoundsPlayingProps
> = ({
  title = "Today's sound",
  audioUrl = null,
  totalDuration = 0,
  onBack,
  onComplete,
}) => {
  const hasAudio = Boolean(audioUrl);

  // expo-audio needs the session configured before the first play(), so gate
  // auto-start on this rather than firing into an unconfigured session.
  const [audioModeReady, setAudioModeReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const setupAudio = async () => {
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: true,
          interruptionMode: "duckOthers",
        });
      } catch (error) {
        if (__DEV__) {
          console.warn("[MindfulnessSounds] audio mode failed:", error);
        }
      } finally {
        // Ready either way — a failed audio mode still plays, just without
        // background/silent-switch behaviour.
        if (!cancelled) setAudioModeReady(true);
      }
    };
    setupAudio();
    return () => {
      cancelled = true;
    };
  }, []);

  const player = useAudioPlayer(audioUrl || undefined, {
    keepAudioSessionActive: true,
  });
  const status = useAudioPlayerStatus(player);

  // ============================================
  // DERIVED STATE
  // ============================================
  const isPlaying = Boolean(status.playing);
  const currentPosition = Math.floor(status.currentTime || 0);
  const duration = Math.floor(status.duration || totalDuration);
  const sliderValue = duration > 0 ? currentPosition / duration : 0;
  const remainingTime = Math.max(0, duration - currentPosition);

  // ============================================
  // CONTROLS
  // ============================================
  /** Attach the lock-screen/now-playing controls to this player. */
  const claimLockScreen = useCallback(() => {
    try {
      player.setActiveForLockScreen(
        true,
        { title, artist: "steadyself", albumTitle: "Mindfulness sounds" },
        { showSeekForward: true, showSeekBackward: true },
      );
    } catch {
      // Lock-screen controls are a nicety; never let them break playback.
    }
  }, [player, title]);

  const handlePlayPause = useCallback(() => {
    if (!hasAudio) return;
    if (status.playing) {
      player.pause();
    } else {
      claimLockScreen();
      player.play();
    }
  }, [hasAudio, status.playing, player, claimLockScreen]);

  const handleSeek = useCallback(
    (value: number) => {
      if (!hasAudio || duration <= 0) return;
      player.seekTo(value * duration);
    },
    [hasAudio, duration, player],
  );

  const handleSkipBackward = useCallback(() => {
    if (!hasAudio) return;
    player.seekTo(Math.max(0, (status.currentTime || 0) - SKIP_SECONDS));
  }, [hasAudio, status.currentTime, player]);

  const handleSkipForward = useCallback(() => {
    if (!hasAudio || duration <= 0) return;
    player.seekTo(
      Math.min(duration, (status.currentTime || 0) + SKIP_SECONDS),
    );
  }, [hasAudio, duration, status.currentTime, player]);

  const handleBack = useCallback(() => {
    if (hasAudio) {
      try {
        player.setActiveForLockScreen(false);
      } catch {
        // Already torn down.
      }
      player.pause();
    }
    onBack?.();
  }, [hasAudio, player, onBack]);

  // ============================================
  // LIFECYCLE
  // ============================================
  // Auto-complete when the sound plays through.
  useEffect(() => {
    if (hasAudio && status.didJustFinish) {
      onComplete?.();
    }
  }, [hasAudio, status.didJustFinish, onComplete]);

  // Auto-start once the file is loaded and the audio session is configured.
  const playbackStartedRef = useRef(false);
  useEffect(() => {
    if (!hasAudio || !audioModeReady || playbackStartedRef.current) return;
    if (!status.isLoaded) return;

    playbackStartedRef.current = true;
    player.volume = 1.0;
    player.muted = false;
    claimLockScreen();
    player.play();
    // `player` and `claimLockScreen` are stable for the life of this screen;
    // re-running on their identity would restart playback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasAudio, audioModeReady, status.isLoaded]);

  // Release the lock-screen controls when the screen goes away.
  useEffect(() => {
    return () => {
      if (!hasAudio) return;
      try {
        player.setActiveForLockScreen(false);
      } catch {
        // Already torn down.
      }
    };
  }, [hasAudio, player]);

  // ============================================
  // RENDER
  // ============================================
  if (!hasAudio) {
    return (
      <Screen bgColor="black">
        <Row align="center" px="default" py="xxs">
          <IconButton
            icon={<ArrowLeftIcon />}
            variant="ghost"
            size="medium"
            onPress={onBack}
            accessibilityLabel="Go back"
          />
        </Row>

        <Flex flex={1} px="default" justify="center" align="center" gap="lg">
          <Typography variant="h3" align="center">
            No sound for today yet
          </Typography>
          <Typography variant="body-default" align="center" color="secondary">
            This day's audio hasn't been added. Everything else in today's plan
            is still here.
          </Typography>
          <Button
            label="Back to today's plan"
            variant="outlined"
            onPress={onBack}
          />
        </Flex>

        <HomeIndicator />
      </Screen>
    );
  }

  return (
    <Screen bgColor="black">
      {/* Header */}
      <Row align="flex-start" px="default" py="xxs" style={{ zIndex: 1 }}>
        <IconButton
          icon={<ArrowLeftIcon />}
          variant="ghost"
          size="medium"
          onPress={handleBack}
          accessibilityLabel="Go back"
        />
        <Flex flex={1} ml="xs">
          <Typography variant="body-sm" color="secondary">
            Mindfulness sounds
          </Typography>
          <Typography variant="body-semibold">{title}</Typography>
        </Flex>
      </Row>

      {/* Visualization */}
      <Flex flex={1} justify="center" align="center" style={{ zIndex: 1 }}>
        <BlurredLogo width={400} height={400} />
      </Flex>

      {/* Player Controls */}
      <Box
        bg={colors.product.darkSurface}
        borderRadius={radius.card}
        mx="default"
        mb="default"
        px="default"
        py="sm"
        style={{ zIndex: 1 }}
      >
        {/* Scrub bar */}
        <Slider
          style={{ width: "100%", height: 30 }}
          minimumValue={0}
          maximumValue={1}
          value={sliderValue}
          onSlidingComplete={handleSeek}
          minimumTrackTintColor={colors.product.white}
          maximumTrackTintColor={colors.neutralDark[300]}
          thumbTintColor={colors.product.white}
        />

        {/* Time Labels */}
        <Row justify="space-between" px="xs" mb="sm">
          <Typography variant="body-sm" color="secondary">
            {formatTime(currentPosition)}
          </Typography>
          <Typography variant="body-sm" color="secondary">
            -{formatTime(remainingTime)}
          </Typography>
        </Row>

        {/* Playback Controls */}
        <Row justify="center" align="center" gap={24}>
          <TouchableOpacity
            onPress={handleSkipBackward}
            accessibilityLabel={`Skip back ${SKIP_SECONDS} seconds`}
          >
            <Row align="center" gap={4}>
              <Typography variant="body-sm" color="secondary">
                {SKIP_SECONDS}
              </Typography>
              <BackwardIcon size={24} color={colors.text.secondary} />
            </Row>
          </TouchableOpacity>

          <IconButton
            icon={isPlaying ? <PauseIcon /> : <PlayIcon />}
            variant="filled"
            size="large"
            onPress={handlePlayPause}
            accessibilityLabel={isPlaying ? "Pause" : "Play"}
          />

          <TouchableOpacity
            onPress={handleSkipForward}
            accessibilityLabel={`Skip forward ${SKIP_SECONDS} seconds`}
          >
            <Row align="center" gap={4}>
              <ForwardIcon size={24} color={colors.text.secondary} />
              <Typography variant="body-sm" color="secondary">
                {SKIP_SECONDS}
              </Typography>
            </Row>
          </TouchableOpacity>
        </Row>
      </Box>

      <HomeIndicator />
    </Screen>
  );
};

export default MindfulnessSoundsPlaying;
