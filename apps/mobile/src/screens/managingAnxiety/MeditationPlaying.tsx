/**
 * Managing Anxiety - Meditation Playing Screen
 *
 * Audio player screen for guided meditation
 * Supports streaming from URL (preferred) or TTS fallback
 */
import React, { useState, useEffect, useRef, useCallback } from "react";
import { View, TouchableOpacity, AppState, AppStateStatus } from "react-native";
import Slider from "@react-native-community/slider";
import {
  useAudioPlayer,
  useAudioPlayerStatus,
  setAudioModeAsync,
} from "expo-audio";
import * as Speech from "expo-speech";
import {
  speak,
  stop as stopTTS,
  VOICE_CONFIG,
  initializeVoice,
} from "../../services/tts";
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
import { MeditationBackground } from "../../components/MeditationBackground";

// ============================================
// FALLBACK TTS SCRIPTS (used when no audio URL)
// ============================================
const MEDITATION_SCRIPTS: Record<string, string[]> = {
  body_scan: [
    "Welcome to this body scan meditation. Find a comfortable position and allow your eyes to gently close.",
    "Take a deep breath in... and slowly release. Let your body begin to relax.",
    "Bring your attention to the top of your head. Notice any tension here and let it melt away.",
    "Move your awareness down to your forehead. Feel the space between your eyebrows soften.",
    "Allow your jaw to relax. Let your tongue rest gently in your mouth.",
    "Notice your neck and shoulders. With each breath, let them drop a little lower.",
    "Feel your arms growing heavy. Your hands are warm and relaxed.",
    "Bring attention to your chest. Feel the gentle rise and fall with each breath.",
    "Notice your stomach. Allow it to be soft and at ease.",
    "Feel your lower back releasing any held tension.",
    "Your hips are heavy and grounded.",
    "Scan down through your legs. Feel them becoming heavier with each breath.",
    "Notice your feet. Feel the connection to the ground beneath you.",
    "Now take a moment to sense your whole body. You are safe. You are present.",
    "When you're ready, begin to deepen your breath. Wiggle your fingers and toes.",
    "Gently open your eyes. Carry this sense of calm with you.",
  ],
  breath_focus: [
    "Welcome to this breath awareness meditation. Settle into a comfortable position.",
    "Close your eyes and begin to notice your natural breath.",
    "Don't try to change anything. Simply observe the breath as it is.",
    "Notice where you feel the breath most strongly. Perhaps at your nostrils, chest, or belly.",
    "With each inhale, feel your body gently expand.",
    "With each exhale, feel a sense of letting go.",
    "If your mind wanders, that's okay. Simply return your attention to the breath.",
    "Breathing in... I am here. Breathing out... I am present.",
    "Each breath is an anchor to this moment.",
    "There is nowhere else you need to be. Nothing else you need to do.",
    "Just breathe. Just be.",
    "Feel the rhythm of your breath. It has been with you since the beginning.",
    "Trust in this simple act of breathing.",
    "As we come to a close, take three deep breaths.",
    "Inhale fully... and release. Again, breathe in... and let go. One more time...",
    "Gently open your eyes. You are centered and calm.",
  ],
};

const DEFAULT_SCRIPT = MEDITATION_SCRIPTS.breath_focus;

// ============================================
// TYPES
// ============================================
export interface MeditationPlayingProps {
  /** Title of the meditation */
  title?: string;
  /** Subtitle/category */
  subtitle?: string;
  /** Total duration in seconds */
  totalDuration?: number;
  /** Meditation category (maps to TTS script if no URL) */
  category?: string;
  /** Audio file URL (preferred - streams from Supabase) */
  audioUrl?: string | null;
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when meditation completes */
  onComplete?: () => void;
}

// ============================================
// FORMAT TIME HELPER
// ============================================
const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
};

// ============================================
// MEDITATION PLAYING SCREEN
// ============================================
export const MeditationPlaying: React.FC<MeditationPlayingProps> = ({
  title = "Intro to Stillness",
  subtitle = "Guided Meditation",
  totalDuration = 180,
  category = "breath_focus",
  audioUrl = null,
  onBack,
  onComplete,
}) => {
  // Use audio URL if provided, otherwise fall back to TTS
  const hasAudioFile = Boolean(audioUrl);

  // Track if audio mode has been configured for background playback
  const [audioModeReady, setAudioModeReady] = useState(false);

  // Set up audio mode for background playback on mount
  useEffect(() => {
    const setupAudio = async () => {
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: true,
          interruptionMode: "duckOthers",
        });
        if (__DEV__)
          console.log("Audio mode configured for background playback");
        setAudioModeReady(true);
      } catch (error) {
        if (__DEV__) console.error("Failed to set audio mode:", error);
        setAudioModeReady(true);
      }
    };
    setupAudio();
  }, []);

  // ============================================
  // AUDIO PLAYER (for streaming from URL)
  // ============================================
  const player = useAudioPlayer(audioUrl || undefined, {
    keepAudioSessionActive: true,
  });
  const status = useAudioPlayerStatus(player);

  // ============================================
  // TTS STATE (fallback when no audio URL)
  // ============================================
  const [ttsPlaying, setTtsPlaying] = useState(false);
  const [ttsPosition, setTtsPosition] = useState(0);
  const [currentSegmentIndex, setCurrentSegmentIndex] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const ttsTimerRef = useRef<NodeJS.Timeout | null>(null);
  const ttsCompletedRef = useRef(false);
  const hasStartedRef = useRef(false);

  // Get TTS script
  const script = MEDITATION_SCRIPTS[category] || DEFAULT_SCRIPT;
  const segmentDuration = totalDuration / script.length;

  // ============================================
  // DERIVED STATE
  // ============================================
  const isPlaying = hasAudioFile ? status.playing : ttsPlaying;
  const currentPosition = hasAudioFile
    ? Math.floor(status.currentTime || 0)
    : ttsPosition;
  const duration = hasAudioFile
    ? Math.floor(status.duration || totalDuration)
    : totalDuration;
  const sliderValue = duration > 0 ? currentPosition / duration : 0;
  const remainingTime = Math.max(0, duration - currentPosition);

  // ============================================
  // AUDIO PLAYER HANDLERS
  // ============================================
  const handlePlayPauseAudio = useCallback(() => {
    if (!hasAudioFile) return;

    if (status.playing) {
      player.pause();
    } else {
      // Re-enable lock screen controls when resuming playback
      // This ensures background playback continues after manual pause/play
      player.setActiveForLockScreen(
        true,
        {
          title: title,
          artist: "SteadySelf",
          albumTitle: "Guided Meditation",
        },
        {
          showSeekForward: true,
          showSeekBackward: true,
        },
      );
      player.play();
    }
  }, [hasAudioFile, status.playing, player, title]);

  const handleSeekAudio = useCallback(
    (value: number) => {
      if (!hasAudioFile) return;
      const newPosition = value * duration;
      player.seekTo(newPosition);
    },
    [hasAudioFile, duration, player],
  );

  const handleSkipBackwardAudio = useCallback(() => {
    if (!hasAudioFile) return;
    const newPosition = Math.max(0, (status.currentTime || 0) - 10);
    player.seekTo(newPosition);
  }, [hasAudioFile, status.currentTime, player]);

  const handleSkipForwardAudio = useCallback(() => {
    if (!hasAudioFile) return;
    const newPosition = Math.min(duration, (status.currentTime || 0) + 10);
    player.seekTo(newPosition);
  }, [hasAudioFile, duration, status.currentTime, player]);

  // Auto-complete when audio finishes
  useEffect(() => {
    if (hasAudioFile && status.didJustFinish) {
      onComplete?.();
    }
  }, [hasAudioFile, status.didJustFinish, onComplete]);

  // Initialize TTS voice on mount
  useEffect(() => {
    if (!hasAudioFile) {
      initializeVoice();
    }
  }, [hasAudioFile]);

  // ============================================
  // TTS HANDLERS (fallback) - Uses calming male voice
  // ============================================
  const speakSegment = useCallback(
    async (index: number) => {
      if (index >= script.length || ttsCompletedRef.current) return;

      setIsSpeaking(true);
      try {
        // Use shared voice helper for consistent male voice
        speak(script[index], {
          onDone: () => {
            setIsSpeaking(false);
            if (ttsPlaying && index < script.length - 1) {
              setTimeout(() => {
                if (ttsPlaying && !ttsCompletedRef.current) {
                  setCurrentSegmentIndex(index + 1);
                }
              }, 2000);
            }
          },
          onStopped: () => setIsSpeaking(false),
          onError: () => setIsSpeaking(false),
        });
      } catch {
        setIsSpeaking(false);
      }
    },
    [script, ttsPlaying],
  );

  const handlePlayPauseTTS = useCallback(() => {
    if (hasAudioFile) return;

    if (ttsPlaying) {
      setTtsPlaying(false);
      stopTTS();
      if (ttsTimerRef.current) {
        clearInterval(ttsTimerRef.current);
        ttsTimerRef.current = null;
      }
    } else {
      setTtsPlaying(true);
      hasStartedRef.current = true;
      ttsTimerRef.current = setInterval(() => {
        setTtsPosition((prev) => {
          const next = prev + 1;
          if (next >= totalDuration) {
            clearInterval(ttsTimerRef.current!);
            ttsCompletedRef.current = true;
            stopTTS();
            setTtsPlaying(false);
            onComplete?.();
            return totalDuration;
          }
          return next;
        });
      }, 1000);
      speakSegment(currentSegmentIndex);
    }
  }, [
    hasAudioFile,
    ttsPlaying,
    currentSegmentIndex,
    speakSegment,
    totalDuration,
    onComplete,
  ]);

  // Speak segments when TTS is playing
  useEffect(() => {
    if (!hasAudioFile && ttsPlaying && !isSpeaking && hasStartedRef.current) {
      speakSegment(currentSegmentIndex);
    }
  }, [hasAudioFile, currentSegmentIndex, ttsPlaying, isSpeaking, speakSegment]);

  // Update segment index based on position (TTS only)
  useEffect(() => {
    if (hasAudioFile) return;
    const expectedSegment = Math.min(
      Math.floor(ttsPosition / segmentDuration),
      script.length - 1,
    );
    if (expectedSegment > currentSegmentIndex && ttsPlaying) {
      setCurrentSegmentIndex(expectedSegment);
    }
  }, [
    hasAudioFile,
    ttsPosition,
    segmentDuration,
    currentSegmentIndex,
    script.length,
    ttsPlaying,
  ]);

  // ============================================
  // UNIFIED HANDLERS
  // ============================================
  const handlePlayPause = hasAudioFile
    ? handlePlayPauseAudio
    : handlePlayPauseTTS;

  const handleSkipBackward = useCallback(() => {
    if (hasAudioFile) {
      handleSkipBackwardAudio();
    } else {
      const newPosition = Math.max(0, ttsPosition - 10);
      setTtsPosition(newPosition);
      const newSegment = Math.floor(newPosition / segmentDuration);
      if (newSegment !== currentSegmentIndex) {
        stopTTS();
        setCurrentSegmentIndex(newSegment);
      }
    }
  }, [
    hasAudioFile,
    handleSkipBackwardAudio,
    ttsPosition,
    segmentDuration,
    currentSegmentIndex,
  ]);

  const handleSkipForward = useCallback(() => {
    if (hasAudioFile) {
      handleSkipForwardAudio();
    } else {
      const newPosition = Math.min(totalDuration, ttsPosition + 10);
      setTtsPosition(newPosition);
      const newSegment = Math.min(
        Math.floor(newPosition / segmentDuration),
        script.length - 1,
      );
      if (newSegment !== currentSegmentIndex) {
        stopTTS();
        setCurrentSegmentIndex(newSegment);
      }
    }
  }, [
    hasAudioFile,
    handleSkipForwardAudio,
    totalDuration,
    ttsPosition,
    segmentDuration,
    script.length,
    currentSegmentIndex,
  ]);

  const handleSeek = useCallback(
    (value: number) => {
      if (hasAudioFile) {
        handleSeekAudio(value);
      } else {
        const newPosition = Math.floor(value * totalDuration);
        setTtsPosition(newPosition);
        const newSegment = Math.min(
          Math.floor(newPosition / segmentDuration),
          script.length - 1,
        );
        if (newSegment !== currentSegmentIndex) {
          stopTTS();
          setCurrentSegmentIndex(newSegment);
        }
      }
    },
    [
      hasAudioFile,
      handleSeekAudio,
      totalDuration,
      segmentDuration,
      script.length,
      currentSegmentIndex,
    ],
  );

  // ============================================
  // BACK HANDLER
  // ============================================
  const handleBack = useCallback(() => {
    if (hasAudioFile) {
      // Disable lock screen controls when leaving
      try {
        player.setActiveForLockScreen(false);
      } catch {}
      player.pause();
    } else {
      stopTTS();
      if (ttsTimerRef.current) {
        clearInterval(ttsTimerRef.current);
      }
    }
    onBack?.();
  }, [hasAudioFile, player, onBack]);

  // ============================================
  // APP STATE HANDLING
  // ============================================
  // Note: Audio files continue playing in background (for meditation with eyes closed)
  // TTS must be paused since it doesn't work in background
  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      (nextAppState: AppStateStatus) => {
        if (nextAppState !== "active") {
          // Only pause TTS - audio file playback continues in background
          if (!hasAudioFile && ttsPlaying) {
            setTtsPlaying(false);
            stopTTS();
            if (ttsTimerRef.current) {
              clearInterval(ttsTimerRef.current);
              ttsTimerRef.current = null;
            }
          }
        }
      },
    );
    return () => subscription.remove();
  }, [hasAudioFile, ttsPlaying]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (hasAudioFile) {
        // Disable lock screen controls on unmount
        try {
          player.setActiveForLockScreen(false);
        } catch {}
      } else {
        stopTTS();
        if (ttsTimerRef.current) {
          clearInterval(ttsTimerRef.current);
        }
      }
    };
  }, [hasAudioFile, player]);

  // Track if we've already started playback to prevent double-starts
  const playbackStartedRef = useRef(false);

  // Auto-start playback when audio is loaded AND audio mode is ready
  useEffect(() => {
    if (!audioModeReady || playbackStartedRef.current) return;

    if (hasAudioFile) {
      if (!status.isLoaded) {
        if (__DEV__) console.log("Waiting for audio to load...");
        return;
      }

      playbackStartedRef.current = true;

      // Ensure volume is at max
      player.volume = 1.0;
      player.muted = false;

      // Enable lock screen controls
      player.setActiveForLockScreen(
        true,
        {
          title: title,
          artist: "SteadySelf",
          albumTitle: "Guided Meditation",
        },
        {
          showSeekForward: true,
          showSeekBackward: true,
        },
      );

      player.play();
      if (__DEV__) {
        console.log("Started audio playback");
      }
    } else if (!hasStartedRef.current) {
      handlePlayPauseTTS();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasAudioFile, audioModeReady, status.isLoaded]);

  // ============================================
  // RENDER
  // ============================================
  return (
    <Screen bgColor="black">
      {/* Animated Meditation Background */}
      <MeditationBackground />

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
          <Typography variant="body-small" color="secondary">
            {subtitle}
          </Typography>
          <Typography variant="body-default" style={{ fontWeight: "700" }}>
            {title}
          </Typography>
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
        {/* Progress Slider */}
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
          <Typography variant="body-small" color="secondary">
            {formatTime(currentPosition)}
          </Typography>
          <Typography variant="body-small" color="secondary">
            -{formatTime(remainingTime)}
          </Typography>
        </Row>

        {/* Playback Controls */}
        <Row justify="center" align="center" gap={24}>
          {/* Skip Backward */}
          <TouchableOpacity onPress={handleSkipBackward}>
            <Row align="center" gap={4}>
              <Typography variant="body-small" color="secondary">
                10
              </Typography>
              <BackwardIcon size={24} color={colors.text.secondary} />
            </Row>
          </TouchableOpacity>

          {/* Play/Pause */}
          <IconButton
            icon={isPlaying ? <PauseIcon /> : <PlayIcon />}
            variant="filled"
            size="large"
            onPress={handlePlayPause}
            accessibilityLabel={isPlaying ? "Pause" : "Play"}
          />

          {/* Skip Forward */}
          <TouchableOpacity onPress={handleSkipForward}>
            <Row align="center" gap={4}>
              <ForwardIcon size={24} color={colors.text.secondary} />
              <Typography variant="body-small" color="secondary">
                10
              </Typography>
            </Row>
          </TouchableOpacity>
        </Row>
      </Box>

      <HomeIndicator />
    </Screen>
  );
};

export default MeditationPlaying;
