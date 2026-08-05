/**
 * Voice Mode status UI for SamsaraVoiceInput.
 *
 * Two pieces:
 *  - <MicrophoneButton>: the white hold-to-speak button. Idle/processing/
 *    speaking = solid white circle with a dark mic; holding = purple circle
 *    with a white mic (scaled up); speaking also pulses an accent ring; not
 *    yet connected = dimmed.
 *  - <VoiceStatusLine>: the line beneath the button. Before the user's first
 *    voice interaction it shows the instructional "conversation prompt" text;
 *    after that it disappears and is replaced by a state-driven animation:
 *      Waiting    → fuzzy/ambient "Listening…" text
 *      Processing → three pulsing dots
 *      Speaking   → equalizer waveform bars
 *
 * Animations are Reanimated shared values started on mount and cancelled on
 * unmount. Kept light (transforms + opacity only) so they stay cheap alongside
 * the Skia orb on the same screen.
 */
import React, { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  withDelay,
  Easing,
  cancelAnimation,
} from "react-native-reanimated";
import { colors, MicrophoneIconSolid } from "../../primitives";

// ============================================
// MICROPHONE BUTTON
// ============================================
export type VoiceButtonMode =
  | "idle"
  | "holding"
  | "speaking"
  | "processing"
  | "disabled";

export interface MicrophoneButtonProps {
  mode: VoiceButtonMode;
  disabled: boolean;
  onPressIn: () => void;
  onPressOut: () => void;
  accessibilityLabel: string;
  /** Scale the button grows to while held. Default 1.08 (Samsara). Use a
   *  larger value for a more pronounced expansion. */
  holdExpansion?: number;
  /** Show the expanding accent ring while held (the same ring Samsara shows
   *  while the AI speaks). Default false so Samsara is unchanged. */
  glowOnHold?: boolean;
}

const BUTTON_SIZE = 96;
const MIC_ICON_SIZE = 34;
const EASE = Easing.bezier(0.35, 0, 0.65, 1);

export const MicrophoneButton: React.FC<MicrophoneButtonProps> = ({
  mode,
  disabled,
  onPressIn,
  onPressOut,
  accessibilityLabel,
  holdExpansion = 1.08,
  glowOnHold = false,
}) => {
  const isHolding = mode === "holding";
  const isSpeaking = mode === "speaking";
  const isDisabled = mode === "disabled";
  // The expanding accent ring shows while Samsara speaks, or — when opted in
  // — while the user is holding (e.g. affirmations recording).
  const showRing = isSpeaking || (isHolding && glowOnHold);

  // Holding scale (smooth in/out).
  const holdScale = useSharedValue(1);
  useEffect(() => {
    holdScale.value = withTiming(isHolding ? holdExpansion : 1, {
      duration: 160,
      easing: EASE,
    });
  }, [isHolding, holdExpansion, holdScale]);

  // Speaking accent ring: a bordered circle that expands and fades, looping.
  const ringScale = useSharedValue(1);
  const ringOpacity = useSharedValue(0);
  useEffect(() => {
    if (!showRing) {
      cancelAnimation(ringScale);
      cancelAnimation(ringOpacity);
      ringOpacity.value = 0;
      return;
    }
    // One pulse = expand 1→1.45 while fading 0.55→0, ~1.8s, repeated.
    ringScale.value = withRepeat(
      withTiming(1.45, { duration: 1800, easing: EASE }),
      -1,
      false,
    );
    ringOpacity.value = withRepeat(
      withSequence(
        withTiming(0.55, { duration: 0 }),
        withTiming(0, { duration: 1800, easing: EASE }),
      ),
      -1,
      false,
    );
  }, [showRing, ringScale, ringOpacity]);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ringScale.value }],
    opacity: ringOpacity.value,
  }));
  const holdStyle = useAnimatedStyle(() => ({
    transform: [{ scale: holdScale.value }],
  }));

  // Filled background + icon color per mode.
  const filled = isHolding; // white button with dark mic otherwise; purple when holding
  const bgColor = isHolding ? colors.primary.purple : colors.product.white;
  const micColor = isHolding
    ? colors.product.white
    : colors.product.black;

  return (
    <View
      style={{
        width: BUTTON_SIZE,
        height: BUTTON_SIZE,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Accent ring (behind the button) — while Samsara speaks, or while the
          user holds when glowOnHold is set. */}
      {showRing && (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              alignItems: "center",
              justifyContent: "center",
            },
            ringStyle,
          ]}
        >
          <View
            style={{
              width: BUTTON_SIZE,
              height: BUTTON_SIZE,
              borderRadius: BUTTON_SIZE / 2,
              borderWidth: 2,
              borderColor: colors.accent.purple,
            }}
          />
        </Animated.View>
      )}

      <Animated.View style={holdStyle}>
        <Pressable
          disabled={disabled}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: bgColor },
            filled && styles.buttonFilled,
            isDisabled && styles.buttonDisabled,
            pressed && !isHolding && styles.buttonPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityState={{ disabled }}
        >
          <MicrophoneIconSolid size={MIC_ICON_SIZE} color={micColor} />
        </Pressable>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  button: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    // Subtle dark ring keeps the white button legible on the black bg.
    borderWidth: 1,
    borderColor: "rgba(16,16,16,0.08)",
  },
  buttonFilled: {
    // No extra fill; backgroundColor is set inline. Kept for clarity.
  },
  buttonPressed: {
    opacity: 0.9,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
});

// ============================================
// STATUS LINE (Waiting / Processing / Speaking)
// ============================================
export type StatusMode =
  | "prompt"
  | "listening"
  | "processing"
  | "speaking"
  | "breathing"
  // Nothing to say: renders the same fixed-height spacer as "breathing". Used
  // by the TEST intro, where the line is the ONLY status element on screen (no
  // mic beneath it) and so must show the speaking waveform or nothing at all —
  // never "Listening…", which would invite a reply the user can't give there.
  | "idle";

export interface VoiceStatusLineProps {
  mode: StatusMode;
  /** Instructional "conversation prompt" shown until the first voice interaction. */
  promptText: string;
  /**
   * Size multiplier for the speaking waveform (and the reserved spacer height,
   * so the layout doesn't jump between speaking and silent). Default 1 — the
   * live session's size, tuned to sit under the mic button. The TEST intro
   * passes a larger value because there the waveform stands alone with no mic
   * above it and has to carry the whole "she's talking" signal.
   */
  scale?: number;
}

export const VoiceStatusLine: React.FC<VoiceStatusLineProps> = ({
  mode,
  promptText,
  scale = 1,
}) => {
  switch (mode) {
    case "prompt":
      return (
        <Text style={statusStyles.prompt} numberOfLines={1}>
          {promptText}
        </Text>
      );
    case "listening":
      return <FuzzyListeningText />;
    case "processing":
      return <ProcessingDots />;
    case "speaking":
      return <SpeakingWaveform scale={scale} />;
    case "breathing":
    case "idle":
      // During the deterministic breathing program the orb + scripted audio are
      // the focus; the status line is intentionally empty (a fixed-height
      // spacer so the layout doesn't jump) — no "Listening…", no "Processing",
      // nothing that implies the live AI is active. The mic button stays
      // enabled so the user can hold-to-speak to interrupt. Scaled with the
      // waveform so the line reserves the same height in both states.
      return <View style={{ height: ROW_HEIGHT * scale }} />;
    default:
      return null;
  }
};

// --- Waiting: fuzzy/ambient "Listening…" text -------------------------------
const FuzzyListeningText: React.FC = () => {
  // The trailing ellipsis softly breathes (opacity 0.25↔1) so the line reads
  // as ambient/alive rather than a static label.
  const dotOpacity = useSharedValue(0.25);
  useEffect(() => {
    dotOpacity.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1100, easing: EASE }),
        withTiming(0.25, { duration: 1100, easing: EASE }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(dotOpacity);
  }, [dotOpacity]);
  const dotStyle = useAnimatedStyle(() => ({ opacity: dotOpacity.value }));
  return (
    <View style={statusStyles.row}>
      <Text style={statusStyles.label}>Listening</Text>
      <Animated.Text style={[statusStyles.label, dotStyle]}>…</Animated.Text>
    </View>
  );
};

// --- Processing: three pulsing dots -----------------------------------------
const ProcessingDots: React.FC = () => {
  return (
    <View style={statusStyles.row}>
      {[0, 1, 2].map((i) => (
        <PulseDot key={i} delay={i * 220} />
      ))}
    </View>
  );
};

const PulseDot: React.FC<{ delay: number }> = ({ delay }) => {
  const opacity = useSharedValue(0.25);
  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withDelay(delay, withTiming(1, { duration: 360, easing: EASE })),
        withTiming(0.25, { duration: 360, easing: EASE }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(opacity);
  }, [delay, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[statusStyles.dot, style]} />;
};

// --- Speaking: equalizer waveform bars --------------------------------------
const BAR_COUNT = 5;
// Base geometry at scale 1 (the live session's size). Everything below is
// multiplied by `scale`, so one number resizes the whole waveform coherently
// rather than the bars growing out of their row or their gaps.
const BAR_MIN_HEIGHT = 8;
const BAR_MAX_HEIGHT = 22;
const BAR_WIDTH = 3;
const BAR_GAP = 4;

const SpeakingWaveform: React.FC<{ scale?: number }> = ({ scale = 1 }) => {
  return (
    <View
      style={[statusStyles.row, { gap: BAR_GAP * scale, height: ROW_HEIGHT * scale }]}
    >
      {Array.from({ length: BAR_COUNT }).map((_, i) => (
        <WaveBar key={i} delay={i * 140} scale={scale} />
      ))}
    </View>
  );
};

const WaveBar: React.FC<{ delay: number; scale: number }> = ({
  delay,
  scale,
}) => {
  // Each bar independently grows and shrinks; staggered delays give the
  // equalizer read. Heights kept small so the line stays compact.
  const height = useSharedValue(BAR_MIN_HEIGHT * scale);
  useEffect(() => {
    height.value = withRepeat(
      withSequence(
        withDelay(
          delay,
          withTiming(BAR_MAX_HEIGHT * scale, { duration: 420, easing: EASE }),
        ),
        withTiming(BAR_MIN_HEIGHT * scale, { duration: 420, easing: EASE }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(height);
  }, [delay, scale, height]);
  const style = useAnimatedStyle(() => ({
    height: height.value,
  }));
  return (
    <Animated.View
      style={[
        statusStyles.bar,
        { width: BAR_WIDTH * scale, borderRadius: (BAR_WIDTH * scale) / 2 },
        style,
      ]}
    />
  );
};

// Reserved height for every status-line state, so the layout never jumps as the
// line switches between them. Scaled along with the waveform.
const ROW_HEIGHT = 24;

const statusStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: ROW_HEIGHT,
  },
  prompt: {
    color: colors.text.tertiary,
    fontSize: 15,
    fontWeight: "500",
    letterSpacing: 0.3,
    textAlign: "center",
    height: 24,
  },
  label: {
    color: colors.text.tertiary,
    fontSize: 15,
    fontWeight: "500",
    letterSpacing: 0.3,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginHorizontal: 3,
    backgroundColor: colors.text.tertiary,
  },
  bar: {
    // width + borderRadius are set inline from BAR_WIDTH * scale.
    backgroundColor: colors.accent.purple,
  },
});