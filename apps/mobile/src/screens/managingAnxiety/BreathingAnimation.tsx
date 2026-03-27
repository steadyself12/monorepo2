/**
 * Managing Anxiety - Breathing Animation Screen
 *
 * Box breathing animation with 4 phases: inhale, hold, exhale, hold
 * Smooth continuous animation with calming transitions
 *
 * Motion design features:
 * - Calm fade transitions between phase text changes
 * - Haptic feedback at corner centers (mid-corner, not edges)
 * - Growing blue stroke (starts small, expands to fill track)
 * - Thick grey track stroke for visibility
 */
import React, { useEffect, useRef } from "react";
import { Animated, Easing, View, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Rect } from "react-native-svg";
import * as Haptics from "expo-haptics";
import {
  Screen,
  Flex,
  Center,
  Row,
  Typography,
  colors,
  HomeIndicator,
  Logo,
  XMarkIcon,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";

// ============================================
// TYPES
// ============================================
export interface PhaseDurations {
  inhale: number;
  hold1: number;
  exhale: number;
  hold2: number;
}

export interface BreathingAnimationProps {
  cycles?: number;
  phaseDurations?: PhaseDurations;
  hapticsEnabled?: boolean;
  onComplete?: () => void;
  onClose?: () => void;
}

type BreathingPhase = "settled" | "inhale" | "hold1" | "exhale" | "hold2";

const DEFAULT_PHASE_DURATION = 4000;
const SETTLED_DURATION = 2500;
const DEFAULT_DURATIONS: PhaseDurations = {
  inhale: DEFAULT_PHASE_DURATION,
  hold1: DEFAULT_PHASE_DURATION,
  exhale: DEFAULT_PHASE_DURATION,
  hold2: DEFAULT_PHASE_DURATION,
};

// Logo sizes
const LOGO_MIN_SIZE = 140;
const LOGO_MAX_SIZE = 220;

// Box dimensions
const BOX_SIZE = 320;
const TRACK_STROKE_WIDTH = 20; // Thick grey track
const STROKE_MIN_WIDTH = 8; // Blue stroke starts small
const STROKE_MAX_WIDTH = 20; // Blue stroke grows to fill track
const BORDER_RADIUS = 40;

// Calculate when haptics should fire (at corner center)
// Each phase = straight side + corner arc
// We want haptics at the CENTER of the corner arc
const SIDE_LENGTH = BOX_SIZE - BORDER_RADIUS * 2; // 240
const CORNER_ARC = (Math.PI * BORDER_RADIUS) / 2; // ~62.8
const PHASE_LENGTH = SIDE_LENGTH + CORNER_ARC; // ~302.8
const HAPTIC_DELAY_FRACTION = (SIDE_LENGTH + CORNER_ARC / 2) / PHASE_LENGTH; // ~0.897

const AnimatedRect = Animated.createAnimatedComponent(Rect);

// ============================================
// BREATHING ANIMATION SCREEN
// ============================================
export const BreathingAnimation: React.FC<BreathingAnimationProps> = ({
  cycles = 3,
  phaseDurations = DEFAULT_DURATIONS,
  hapticsEnabled = true,
  onComplete,
  onClose,
}) => {
  const insets = useSafeAreaInsets();

  // Animation values
  const settledOpacity = useRef(new Animated.Value(0)).current;
  const boxOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0)).current; // 0 = min, 1 = max
  const textOpacity = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current; // 0 to 4 (one full cycle)
  const strokeWidthAnim = useRef(new Animated.Value(0)).current; // 0 = min, 1 = max

  // State refs for phase tracking
  const currentPhaseRef = useRef<BreathingPhase>("settled");
  const currentCycleRef = useRef(1);

  // Animated state for UI
  const phaseText = useRef(new Animated.Value(0)).current; // Used for text changes

  // Calculate perimeter for stroke dash
  const perimeter =
    (BOX_SIZE - BORDER_RADIUS * 2) * 4 + 2 * Math.PI * BORDER_RADIUS;

  // Interpolate progress to stroke dash offset
  const strokeDashoffset = progressAnim.interpolate({
    inputRange: [0, 1, 2, 3, 4],
    outputRange: [
      perimeter,
      perimeter * 0.75,
      perimeter * 0.5,
      perimeter * 0.25,
      0,
    ],
  });

  // Interpolate stroke width (starts small, grows to full)
  const strokeWidth = strokeWidthAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [STROKE_MIN_WIDTH, STROKE_MAX_WIDTH],
  });

  // Interpolate logo size
  const logoSize = logoScale.interpolate({
    inputRange: [0, 1],
    outputRange: [LOGO_MIN_SIZE, LOGO_MAX_SIZE],
  });

  // Interpolate logo icon scale (grows/shrinks with circle)
  const logoIconScale = logoScale.interpolate({
    inputRange: [0, 1],
    outputRange: [1.8, 2.5],
  });

  // Run the complete breathing sequence
  useEffect(() => {
    let isMounted = true;
    const hapticTimeouts: NodeJS.Timeout[] = [];

    const triggerHaptic = (phase: BreathingPhase) => {
      if (!hapticsEnabled) return;
      try {
        switch (phase) {
          case "inhale":
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            break;
          case "hold1":
          case "hold2":
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            break;
          case "exhale":
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
            break;
        }
      } catch {}
    };

    // Schedule haptic at corner center (delayed into the phase)
    const scheduleHapticAtCorner = (
      phase: BreathingPhase,
      phaseDuration: number,
    ) => {
      const delay = phaseDuration * HAPTIC_DELAY_FRACTION;
      const timeout = setTimeout(() => {
        if (isMounted) triggerHaptic(phase);
      }, delay);
      hapticTimeouts.push(timeout);
    };

    const runAnimation = async () => {
      // Phase 1: Get Settled - fade in logo and text
      currentPhaseRef.current = "settled";

      Animated.parallel([
        Animated.timing(settledOpacity, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }),
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        // Start logo at small size
        Animated.timing(logoScale, {
          toValue: 0,
          duration: 100,
          useNativeDriver: false,
        }),
      ]).start();

      // Wait for settled duration
      await new Promise((resolve) => setTimeout(resolve, SETTLED_DURATION));

      if (!isMounted) return;

      // Transition: Fade out settled, fade in box
      Animated.parallel([
        Animated.timing(settledOpacity, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.timing(boxOpacity, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ]).start();

      await new Promise((resolve) => setTimeout(resolve, 400));

      // Run breathing cycles
      for (let cycle = 1; cycle <= cycles; cycle++) {
        if (!isMounted) return;
        currentCycleRef.current = cycle;

        // INHALE - progress 0 to 1, logo grows, stroke widens
        currentPhaseRef.current = "inhale";
        scheduleHapticAtCorner("inhale", phaseDurations.inhale);

        Animated.parallel([
          Animated.timing(progressAnim, {
            toValue: (cycle - 1) * 4 + 1,
            duration: phaseDurations.inhale,
            useNativeDriver: false,
            easing: Easing.linear,
          }),
          Animated.timing(logoScale, {
            toValue: 1,
            duration: phaseDurations.inhale,
            useNativeDriver: false,
            easing: Easing.inOut(Easing.ease),
          }),
          // Stroke grows during inhale
          Animated.timing(strokeWidthAnim, {
            toValue: 1,
            duration: phaseDurations.inhale,
            useNativeDriver: false,
            easing: Easing.out(Easing.ease),
          }),
        ]).start();

        await new Promise((resolve) =>
          setTimeout(resolve, phaseDurations.inhale),
        );
        if (!isMounted) return;

        // HOLD 1 - progress 1 to 2, logo stays big, stroke stays full
        currentPhaseRef.current = "hold1";
        scheduleHapticAtCorner("hold1", phaseDurations.hold1);

        Animated.timing(progressAnim, {
          toValue: (cycle - 1) * 4 + 2,
          duration: phaseDurations.hold1,
          useNativeDriver: false,
          easing: Easing.linear,
        }).start();

        await new Promise((resolve) =>
          setTimeout(resolve, phaseDurations.hold1),
        );
        if (!isMounted) return;

        // EXHALE - progress 2 to 3, logo shrinks, stroke narrows
        currentPhaseRef.current = "exhale";
        scheduleHapticAtCorner("exhale", phaseDurations.exhale);

        Animated.parallel([
          Animated.timing(progressAnim, {
            toValue: (cycle - 1) * 4 + 3,
            duration: phaseDurations.exhale,
            useNativeDriver: false,
            easing: Easing.linear,
          }),
          Animated.timing(logoScale, {
            toValue: 0,
            duration: phaseDurations.exhale,
            useNativeDriver: false,
            easing: Easing.inOut(Easing.ease),
          }),
          // Stroke shrinks during exhale
          Animated.timing(strokeWidthAnim, {
            toValue: 0,
            duration: phaseDurations.exhale,
            useNativeDriver: false,
            easing: Easing.in(Easing.ease),
          }),
        ]).start();

        await new Promise((resolve) =>
          setTimeout(resolve, phaseDurations.exhale),
        );
        if (!isMounted) return;

        // HOLD 2 - progress 3 to 4, logo stays small, stroke stays narrow
        currentPhaseRef.current = "hold2";
        scheduleHapticAtCorner("hold2", phaseDurations.hold2);

        Animated.timing(progressAnim, {
          toValue: (cycle - 1) * 4 + 4,
          duration: phaseDurations.hold2,
          useNativeDriver: false,
          easing: Easing.linear,
        }).start();

        await new Promise((resolve) =>
          setTimeout(resolve, phaseDurations.hold2),
        );
        if (!isMounted) return;
      }

      // Complete
      if (hapticsEnabled) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      onComplete?.();
    };

    runAnimation();

    return () => {
      isMounted = false;
      hapticTimeouts.forEach(clearTimeout);
    };
  }, [cycles, phaseDurations, hapticsEnabled, onComplete]);

  return (
    <Screen bgColor="black">
      {/* Header with Close Button */}
      <Row
        align="center"
        justify="flex-end"
        px="default"
        py="xxs"
        style={{
          position: "absolute",
          top: insets.top,
          left: 0,
          right: 0,
          zIndex: 10,
        }}
      >
        <IconButton
          icon={<XMarkIcon />}
          variant="ghost"
          size="medium"
          onPress={onClose}
          accessibilityLabel="Close breathing exercise"
        />
      </Row>

      <Flex flex={1} justify="center" align="center">
        {/* Settled State - Just logo fading in */}
        <Animated.View
          style={[
            styles.centeredContainer,
            { opacity: settledOpacity, position: "absolute" },
          ]}
          pointerEvents="none"
        >
          <View style={styles.settledLogoContainer}>
            <Logo size="md" />
          </View>
          <Typography
            variant="h2-italic"
            align="center"
            style={styles.settledText}
          >
            Get settled
          </Typography>
        </Animated.View>

        {/* Box Animation State */}
        <Animated.View
          style={[styles.centeredContainer, { opacity: boxOpacity }]}
        >
          {/* Box with progress indicator */}
          <View style={styles.boxContainer}>
            <Svg
              width={BOX_SIZE + TRACK_STROKE_WIDTH * 2}
              height={BOX_SIZE + TRACK_STROKE_WIDTH * 2}
            >
              {/* Background track - thick grey */}
              <Rect
                x={TRACK_STROKE_WIDTH}
                y={TRACK_STROKE_WIDTH}
                width={BOX_SIZE}
                height={BOX_SIZE}
                rx={BORDER_RADIUS}
                ry={BORDER_RADIUS}
                fill="none"
                stroke={colors.neutralDark[300]}
                strokeWidth={TRACK_STROKE_WIDTH}
              />
              {/* Animated progress - starts small, grows to fill track */}
              <AnimatedRect
                x={TRACK_STROKE_WIDTH}
                y={TRACK_STROKE_WIDTH}
                width={BOX_SIZE}
                height={BOX_SIZE}
                rx={BORDER_RADIUS}
                ry={BORDER_RADIUS}
                fill="none"
                stroke={colors.primary.blue}
                strokeWidth={strokeWidth}
                strokeDasharray={perimeter}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
              />
            </Svg>

            {/* Logo in center */}
            <Animated.View
              style={[
                styles.logoCircle,
                {
                  width: logoSize,
                  height: logoSize,
                  borderRadius: Animated.divide(logoSize, 2),
                },
              ]}
            >
              <Animated.View style={{ transform: [{ scale: logoIconScale }] }}>
                <Logo size="md" />
              </Animated.View>
            </Animated.View>
          </View>

          {/* Phase Text with calming fade transitions */}
          <PhaseText
            progressAnim={progressAnim}
            cycles={cycles}
            phaseDurations={phaseDurations}
          />
        </Animated.View>
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

// ============================================
// PHASE TEXT COMPONENT
// Calming fade transitions matching "get settled"
// ============================================
interface PhaseTextProps {
  progressAnim: Animated.Value;
  cycles: number;
  phaseDurations: PhaseDurations;
}

const PhaseText: React.FC<PhaseTextProps> = ({
  progressAnim,
  cycles,
  phaseDurations,
}) => {
  const [phase, setPhase] = React.useState<BreathingPhase>("inhale");
  const [cycle, setCycle] = React.useState(1);
  const [countdown, setCountdown] = React.useState(
    Math.round(phaseDurations.inhale / 1000),
  );
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const isTransitioningRef = useRef(false);

  useEffect(() => {
    const listener = progressAnim.addListener(({ value }) => {
      const cycleProgress = value % 4;
      const currentCycle = Math.floor(value / 4) + 1;

      let newPhase: BreathingPhase;
      let phaseDuration: number;
      let phaseProgress: number;

      if (cycleProgress < 1) {
        newPhase = "inhale";
        phaseDuration = phaseDurations.inhale;
        phaseProgress = cycleProgress;
      } else if (cycleProgress < 2) {
        newPhase = "hold1";
        phaseDuration = phaseDurations.hold1;
        phaseProgress = cycleProgress - 1;
      } else if (cycleProgress < 3) {
        newPhase = "exhale";
        phaseDuration = phaseDurations.exhale;
        phaseProgress = cycleProgress - 2;
      } else {
        newPhase = "hold2";
        phaseDuration = phaseDurations.hold2;
        phaseProgress = cycleProgress - 3;
      }

      if (newPhase !== phase && !isTransitioningRef.current) {
        isTransitioningRef.current = true;

        // Calming fade transition - full fade out, then fade in (like "get settled")
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }).start(() => {
          // Update text at full fade
          setPhase(newPhase);
          setCycle(Math.min(currentCycle, cycles));

          // Smooth fade back in
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
            easing: Easing.out(Easing.ease),
          }).start(() => {
            isTransitioningRef.current = false;
          });
        });
      }

      // Update countdown
      const remainingTime = Math.ceil(
        (1 - phaseProgress) * (phaseDuration / 1000),
      );
      setCountdown(Math.max(1, remainingTime));
    });

    return () => progressAnim.removeListener(listener);
  }, [progressAnim, phase, phaseDurations, cycles, fadeAnim]);

  const renderPhaseLabel = () => {
    switch (phase) {
      case "inhale":
        return (
          <Typography variant="h2" align="center">
            Breathe{" "}
            <Typography
              variant="h2-italic"
              style={{ color: colors.primary.blue }}
            >
              in
            </Typography>
          </Typography>
        );
      case "exhale":
        return (
          <Typography variant="h2" align="center">
            Breathe{" "}
            <Typography
              variant="h2-italic"
              style={{ color: colors.primary.blue }}
            >
              out
            </Typography>
          </Typography>
        );
      case "hold1":
      case "hold2":
        return (
          <Typography variant="h2" align="center" color="secondary">
            Hold
          </Typography>
        );
      default:
        return null;
    }
  };

  return (
    <Animated.View style={{ opacity: fadeAnim, marginTop: 48 }}>
      {renderPhaseLabel()}
      <Typography
        variant="body-large"
        color="secondary"
        align="center"
        style={{ marginTop: 8 }}
      >
        {countdown}
      </Typography>
      <Typography
        variant="body-small"
        color="tertiary"
        align="center"
        style={{ marginTop: 32 }}
      >
        Cycle {cycle} of {cycles}
      </Typography>
    </Animated.View>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  centeredContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  settledLogoContainer: {
    width: 60,
    height: 60,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 40,
  },
  settledText: {
    color: colors.text.primary,
  },
  boxContainer: {
    width: BOX_SIZE + TRACK_STROKE_WIDTH * 2,
    height: BOX_SIZE + TRACK_STROKE_WIDTH * 2,
    alignItems: "center",
    justifyContent: "center",
  },
  logoCircle: {
    position: "absolute",
    backgroundColor: colors.neutralDark[200],
    alignItems: "center",
    justifyContent: "center",
  },
});

export default BreathingAnimation;
