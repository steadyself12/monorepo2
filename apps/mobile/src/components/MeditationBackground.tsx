/**
 * Meditation Background Animation
 *
 * Animated purple gradient orbs with breathing effects
 * Based on guided meditation visual design
 */
import React, { useEffect } from "react";
import { View, Dimensions, AccessibilityInfo, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
  interpolate,
} from "react-native-reanimated";
import Svg, {
  Defs,
  RadialGradient,
  Stop,
  Ellipse,
  Rect,
} from "react-native-svg";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

const AnimatedView = Animated.createAnimatedComponent(View);

// Colors from the design
const COLORS = {
  background: "#101010",
  purple1: "rgba(121, 46, 153, 0.58)",
  purple2: "rgba(163, 141, 242, 0.62)",
  accent: "rgba(163, 141, 242, 0.28)",
  edgeLight1: "rgba(215, 205, 248, 0.25)",
  edgeLight2: "rgba(163, 141, 242, 0.22)",
};

interface MeditationBackgroundProps {
  /** Whether to show reduced motion version */
  reduceMotion?: boolean;
}

export const MeditationBackground: React.FC<MeditationBackgroundProps> = ({
  reduceMotion = false,
}) => {
  const [shouldReduceMotion, setShouldReduceMotion] =
    React.useState(reduceMotion);

  // Animation values
  const orb1Progress = useSharedValue(0);
  const orb2Progress = useSharedValue(0);
  const breathingProgress = useSharedValue(0);
  const edgeProgress = useSharedValue(0);

  // Check system reduced motion preference
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setShouldReduceMotion);
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setShouldReduceMotion,
    );
    return () => subscription.remove();
  }, []);

  // Start animations
  useEffect(() => {
    if (shouldReduceMotion) return;

    // Orb 1 animation - 32 second cycle
    orb1Progress.value = withRepeat(
      withTiming(1, {
        duration: 32000,
        easing: Easing.bezier(0.45, 0.05, 0.55, 0.95),
      }),
      -1,
      false,
    );

    // Orb 2 animation - 26 second cycle
    orb2Progress.value = withRepeat(
      withTiming(1, {
        duration: 26000,
        easing: Easing.bezier(0.42, 0, 0.58, 1),
      }),
      -1,
      false,
    );

    // Breathing animation - 6 second cycle
    breathingProgress.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 3000, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );

    // Edge refraction animation - 12 second cycle
    edgeProgress.value = withRepeat(
      withTiming(1, {
        duration: 12000,
        easing: Easing.inOut(Easing.ease),
      }),
      -1,
      true,
    );
  }, [shouldReduceMotion]);

  // Orb 1 animated style - moves through different positions
  // Offset by -SCREEN_WIDTH to account for large ellipse centered at 1.25x
  const orb1Style = useAnimatedStyle(() => {
    const translateX = interpolate(
      orb1Progress.value,
      [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1],
      [
        -SCREEN_WIDTH * 1.1,
        -SCREEN_WIDTH * 0.5,
        -SCREEN_WIDTH * 0.3,
        -SCREEN_WIDTH * 0.7,
        -SCREEN_WIDTH * 1.2,
        -SCREEN_WIDTH * 1.0,
        -SCREEN_WIDTH * 0.8,
        -SCREEN_WIDTH * 0.4,
        -SCREEN_WIDTH * 1.1,
      ],
    );
    const translateY = interpolate(
      orb1Progress.value,
      [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1],
      [
        -SCREEN_HEIGHT * 0.4,
        SCREEN_HEIGHT * 0.1,
        SCREEN_HEIGHT * 0.2,
        SCREEN_HEIGHT * 0.3,
        SCREEN_HEIGHT * 0.2,
        -SCREEN_HEIGHT * 0.15,
        -SCREEN_HEIGHT * 0.35,
        -SCREEN_HEIGHT * 0.3,
        -SCREEN_HEIGHT * 0.4,
      ],
    );
    const opacity = interpolate(
      orb1Progress.value,
      [0, 0.25, 0.5, 0.75, 1],
      [0.9, 0.95, 0.85, 0.92, 0.9],
    );

    return {
      transform: [{ translateX }, { translateY }],
      opacity,
    };
  });

  // Orb 2 animated style - offset to traverse full screen
  const orb2Style = useAnimatedStyle(() => {
    const translateX = interpolate(
      orb2Progress.value,
      [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1],
      [
        -SCREEN_WIDTH * 0.4,
        -SCREEN_WIDTH * 0.9,
        -SCREEN_WIDTH * 1.1,
        -SCREEN_WIDTH * 0.6,
        -SCREEN_WIDTH * 0.3,
        -SCREEN_WIDTH * 0.2,
        -SCREEN_WIDTH * 0.6,
        -SCREEN_WIDTH * 1.0,
        -SCREEN_WIDTH * 0.4,
      ],
    );
    const translateY = interpolate(
      orb2Progress.value,
      [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1],
      [
        SCREEN_HEIGHT * 0.15,
        SCREEN_HEIGHT * 0.1,
        -SCREEN_HEIGHT * 0.25,
        -SCREEN_HEIGHT * 0.15,
        -SCREEN_HEIGHT * 0.2,
        -SCREEN_HEIGHT * 0.4,
        -SCREEN_HEIGHT * 0.35,
        SCREEN_HEIGHT * 0.2,
        SCREEN_HEIGHT * 0.15,
      ],
    );
    const opacity = interpolate(
      orb2Progress.value,
      [0, 0.25, 0.5, 0.75, 1],
      [0.9, 0.95, 0.88, 0.94, 0.9],
    );

    return {
      transform: [{ translateX }, { translateY }],
      opacity,
    };
  });

  // Breathing overlay style
  const breathingStyle = useAnimatedStyle(() => {
    const opacity = interpolate(breathingProgress.value, [0, 1], [0.12, 0.22]);
    const scale = interpolate(breathingProgress.value, [0, 1], [1, 1.05]);

    return {
      opacity,
      transform: [{ scale }],
    };
  });

  // Edge refraction style
  const edgeStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      edgeProgress.value,
      [0, 0.5, 1],
      [0.28, 0.42, 0.28],
    );

    return {
      opacity,
    };
  });

  return (
    <View style={styles.container}>
      {/* Base background */}
      <View style={styles.background} />

      {/* Orb 1 - Purple (#792E99) - Very diffused */}
      <AnimatedView style={[styles.orb, orb1Style]}>
        <Svg
          width={SCREEN_WIDTH * 2.5}
          height={SCREEN_HEIGHT * 2}
          style={styles.orbSvg}
        >
          <Defs>
            <RadialGradient
              id="orb1Gradient"
              cx="50%"
              cy="50%"
              rx="50%"
              ry="50%"
            >
              <Stop
                offset="0%"
                stopColor="rgb(121, 46, 153)"
                stopOpacity="0.35"
              />
              <Stop
                offset="8%"
                stopColor="rgb(121, 46, 153)"
                stopOpacity="0.32"
              />
              <Stop
                offset="15%"
                stopColor="rgb(121, 46, 153)"
                stopOpacity="0.28"
              />
              <Stop
                offset="25%"
                stopColor="rgb(121, 46, 153)"
                stopOpacity="0.22"
              />
              <Stop
                offset="35%"
                stopColor="rgb(121, 46, 153)"
                stopOpacity="0.15"
              />
              <Stop
                offset="50%"
                stopColor="rgb(121, 46, 153)"
                stopOpacity="0.08"
              />
              <Stop
                offset="70%"
                stopColor="rgb(121, 46, 153)"
                stopOpacity="0.03"
              />
              <Stop
                offset="100%"
                stopColor="rgb(121, 46, 153)"
                stopOpacity="0"
              />
            </RadialGradient>
          </Defs>
          <Ellipse
            cx={SCREEN_WIDTH * 1.25}
            cy={SCREEN_HEIGHT}
            rx={SCREEN_WIDTH * 1.2}
            ry={SCREEN_HEIGHT * 0.9}
            fill="url(#orb1Gradient)"
          />
        </Svg>
      </AnimatedView>

      {/* Orb 1 Inner Glow - adds depth */}
      <AnimatedView style={[styles.orb, orb1Style]}>
        <Svg
          width={SCREEN_WIDTH * 2}
          height={SCREEN_HEIGHT * 1.5}
          style={styles.orbSvg}
        >
          <Defs>
            <RadialGradient
              id="orb1InnerGradient"
              cx="50%"
              cy="50%"
              rx="50%"
              ry="50%"
            >
              <Stop
                offset="0%"
                stopColor="rgb(121, 46, 153)"
                stopOpacity="0.25"
              />
              <Stop
                offset="20%"
                stopColor="rgb(121, 46, 153)"
                stopOpacity="0.15"
              />
              <Stop
                offset="40%"
                stopColor="rgb(121, 46, 153)"
                stopOpacity="0.06"
              />
              <Stop
                offset="100%"
                stopColor="rgb(121, 46, 153)"
                stopOpacity="0"
              />
            </RadialGradient>
          </Defs>
          <Ellipse
            cx={SCREEN_WIDTH}
            cy={SCREEN_HEIGHT * 0.75}
            rx={SCREEN_WIDTH * 0.8}
            ry={SCREEN_HEIGHT * 0.6}
            fill="url(#orb1InnerGradient)"
          />
        </Svg>
      </AnimatedView>

      {/* Orb 2 - Light Purple (#A38DF2) - Very diffused */}
      <AnimatedView style={[styles.orb, orb2Style]}>
        <Svg
          width={SCREEN_WIDTH * 2.5}
          height={SCREEN_HEIGHT * 2}
          style={styles.orbSvg}
        >
          <Defs>
            <RadialGradient
              id="orb2Gradient"
              cx="50%"
              cy="50%"
              rx="50%"
              ry="50%"
            >
              <Stop
                offset="0%"
                stopColor="rgb(163, 141, 242)"
                stopOpacity="0.38"
              />
              <Stop
                offset="8%"
                stopColor="rgb(163, 141, 242)"
                stopOpacity="0.34"
              />
              <Stop
                offset="15%"
                stopColor="rgb(163, 141, 242)"
                stopOpacity="0.28"
              />
              <Stop
                offset="25%"
                stopColor="rgb(163, 141, 242)"
                stopOpacity="0.2"
              />
              <Stop
                offset="35%"
                stopColor="rgb(163, 141, 242)"
                stopOpacity="0.12"
              />
              <Stop
                offset="50%"
                stopColor="rgb(163, 141, 242)"
                stopOpacity="0.06"
              />
              <Stop
                offset="70%"
                stopColor="rgb(163, 141, 242)"
                stopOpacity="0.02"
              />
              <Stop
                offset="100%"
                stopColor="rgb(163, 141, 242)"
                stopOpacity="0"
              />
            </RadialGradient>
          </Defs>
          <Ellipse
            cx={SCREEN_WIDTH * 1.25}
            cy={SCREEN_HEIGHT}
            rx={SCREEN_WIDTH * 1.1}
            ry={SCREEN_HEIGHT * 0.95}
            fill="url(#orb2Gradient)"
          />
        </Svg>
      </AnimatedView>

      {/* Orb 2 Inner Glow - adds depth */}
      <AnimatedView style={[styles.orb, orb2Style]}>
        <Svg
          width={SCREEN_WIDTH * 2}
          height={SCREEN_HEIGHT * 1.5}
          style={styles.orbSvg}
        >
          <Defs>
            <RadialGradient
              id="orb2InnerGradient"
              cx="50%"
              cy="50%"
              rx="50%"
              ry="50%"
            >
              <Stop
                offset="0%"
                stopColor="rgb(163, 141, 242)"
                stopOpacity="0.28"
              />
              <Stop
                offset="20%"
                stopColor="rgb(163, 141, 242)"
                stopOpacity="0.16"
              />
              <Stop
                offset="40%"
                stopColor="rgb(163, 141, 242)"
                stopOpacity="0.05"
              />
              <Stop
                offset="100%"
                stopColor="rgb(163, 141, 242)"
                stopOpacity="0"
              />
            </RadialGradient>
          </Defs>
          <Ellipse
            cx={SCREEN_WIDTH}
            cy={SCREEN_HEIGHT * 0.75}
            rx={SCREEN_WIDTH * 0.7}
            ry={SCREEN_HEIGHT * 0.55}
            fill="url(#orb2InnerGradient)"
          />
        </Svg>
      </AnimatedView>

      {/* Ambient haze layer - blends everything together */}
      <View style={styles.hazeOverlay}>
        <Svg width={SCREEN_WIDTH} height={SCREEN_HEIGHT}>
          <Defs>
            <RadialGradient
              id="hazeGradient"
              cx="50%"
              cy="45%"
              rx="80%"
              ry="70%"
            >
              <Stop
                offset="0%"
                stopColor="rgb(140, 90, 200)"
                stopOpacity="0.12"
              />
              <Stop
                offset="30%"
                stopColor="rgb(140, 90, 200)"
                stopOpacity="0.08"
              />
              <Stop
                offset="60%"
                stopColor="rgb(140, 90, 200)"
                stopOpacity="0.04"
              />
              <Stop
                offset="100%"
                stopColor="rgb(140, 90, 200)"
                stopOpacity="0"
              />
            </RadialGradient>
          </Defs>
          <Rect
            x="0"
            y="0"
            width={SCREEN_WIDTH}
            height={SCREEN_HEIGHT}
            fill="url(#hazeGradient)"
          />
        </Svg>
      </View>

      {/* Breathing effect overlay - larger and more diffused */}
      {!shouldReduceMotion && (
        <AnimatedView style={[styles.breathingOverlay, breathingStyle]}>
          <Svg width={SCREEN_WIDTH * 1.5} height={SCREEN_HEIGHT * 1.2}>
            <Defs>
              <RadialGradient
                id="breathingGradient"
                cx="50%"
                cy="50%"
                rx="50%"
                ry="50%"
              >
                <Stop
                  offset="0%"
                  stopColor="rgb(163, 141, 242)"
                  stopOpacity="0.18"
                />
                <Stop
                  offset="20%"
                  stopColor="rgb(163, 141, 242)"
                  stopOpacity="0.12"
                />
                <Stop
                  offset="40%"
                  stopColor="rgb(163, 141, 242)"
                  stopOpacity="0.06"
                />
                <Stop
                  offset="70%"
                  stopColor="rgb(163, 141, 242)"
                  stopOpacity="0.02"
                />
                <Stop
                  offset="100%"
                  stopColor="rgb(163, 141, 242)"
                  stopOpacity="0"
                />
              </RadialGradient>
            </Defs>
            <Ellipse
              cx={SCREEN_WIDTH * 0.75}
              cy={SCREEN_HEIGHT * 0.6}
              rx={SCREEN_WIDTH * 0.7}
              ry={SCREEN_HEIGHT * 0.55}
              fill="url(#breathingGradient)"
            />
          </Svg>
        </AnimatedView>
      )}

      {/* Edge light refraction - top */}
      {!shouldReduceMotion && (
        <AnimatedView style={[styles.edgeTop, edgeStyle]}>
          <Svg width={SCREEN_WIDTH} height={SCREEN_HEIGHT * 0.3}>
            <Defs>
              <RadialGradient
                id="edgeTopGradient"
                cx="50%"
                cy="0%"
                rx="65%"
                ry="100%"
              >
                <Stop
                  offset="0%"
                  stopColor="rgb(215, 205, 248)"
                  stopOpacity="0.25"
                />
                <Stop
                  offset="50%"
                  stopColor="rgb(215, 205, 248)"
                  stopOpacity="0"
                />
              </RadialGradient>
            </Defs>
            <Ellipse
              cx={SCREEN_WIDTH / 2}
              cy={0}
              rx={SCREEN_WIDTH * 0.65}
              ry={SCREEN_HEIGHT * 0.15}
              fill="url(#edgeTopGradient)"
            />
          </Svg>
        </AnimatedView>
      )}

      {/* Edge light refraction - bottom */}
      {!shouldReduceMotion && (
        <AnimatedView style={[styles.edgeBottom, edgeStyle]}>
          <Svg width={SCREEN_WIDTH} height={SCREEN_HEIGHT * 0.3}>
            <Defs>
              <RadialGradient
                id="edgeBottomGradient"
                cx="50%"
                cy="100%"
                rx="65%"
                ry="100%"
              >
                <Stop
                  offset="0%"
                  stopColor="rgb(163, 141, 242)"
                  stopOpacity="0.22"
                />
                <Stop
                  offset="50%"
                  stopColor="rgb(163, 141, 242)"
                  stopOpacity="0"
                />
              </RadialGradient>
            </Defs>
            <Ellipse
              cx={SCREEN_WIDTH / 2}
              cy={SCREEN_HEIGHT * 0.3}
              rx={SCREEN_WIDTH * 0.65}
              ry={SCREEN_HEIGHT * 0.15}
              fill="url(#edgeBottomGradient)"
            />
          </Svg>
        </AnimatedView>
      )}

      {/* Edge light refraction - left */}
      {!shouldReduceMotion && (
        <AnimatedView style={[styles.edgeLeft, edgeStyle]}>
          <Svg width={SCREEN_WIDTH * 0.3} height={SCREEN_HEIGHT}>
            <Defs>
              <RadialGradient
                id="edgeLeftGradient"
                cx="0%"
                cy="50%"
                rx="100%"
                ry="55%"
              >
                <Stop
                  offset="0%"
                  stopColor="rgb(163, 141, 242)"
                  stopOpacity="0.22"
                />
                <Stop
                  offset="50%"
                  stopColor="rgb(163, 141, 242)"
                  stopOpacity="0"
                />
              </RadialGradient>
            </Defs>
            <Ellipse
              cx={0}
              cy={SCREEN_HEIGHT / 2}
              rx={SCREEN_WIDTH * 0.15}
              ry={SCREEN_HEIGHT * 0.275}
              fill="url(#edgeLeftGradient)"
            />
          </Svg>
        </AnimatedView>
      )}

      {/* Edge light refraction - right */}
      {!shouldReduceMotion && (
        <AnimatedView style={[styles.edgeRight, edgeStyle]}>
          <Svg width={SCREEN_WIDTH * 0.3} height={SCREEN_HEIGHT}>
            <Defs>
              <RadialGradient
                id="edgeRightGradient"
                cx="100%"
                cy="50%"
                rx="100%"
                ry="55%"
              >
                <Stop
                  offset="0%"
                  stopColor="rgb(215, 205, 248)"
                  stopOpacity="0.25"
                />
                <Stop
                  offset="50%"
                  stopColor="rgb(215, 205, 248)"
                  stopOpacity="0"
                />
              </RadialGradient>
            </Defs>
            <Ellipse
              cx={SCREEN_WIDTH * 0.3}
              cy={SCREEN_HEIGHT / 2}
              rx={SCREEN_WIDTH * 0.15}
              ry={SCREEN_HEIGHT * 0.275}
              fill="url(#edgeRightGradient)"
            />
          </Svg>
        </AnimatedView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
  },
  background: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#101010",
  },
  orb: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  orbSvg: {
    position: "absolute",
  },
  breathingOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  hazeOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  edgeTop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
  edgeBottom: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
  edgeLeft: {
    position: "absolute",
    top: 0,
    left: 0,
    bottom: 0,
  },
  edgeRight: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
  },
});

export default MeditationBackground;
