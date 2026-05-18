/**
 * steadyself Design System - Samsara Orb Component
 *
 * Soft glowing orb with stippled grain texture in the glow.
 * Supports Gemini Live states: idle, connecting, listening, speaking.
 */
import React, { useEffect, useState } from "react";
import { View, ViewStyle } from "react-native";
import {
  Canvas,
  Circle,
  LinearGradient,
  vec,
  Group,
  BlurMask,
  FractalNoise,
} from "@shopify/react-native-skia";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  withSpring,
  Easing,
  interpolate,
  cancelAnimation,
} from "react-native-reanimated";
// ============================================
// TYPES
// ============================================
export type SamsaraOrbVariant = "static" | "animated" | "active";
export type SamsaraOrbSize = "sm" | "md" | "lg" | "xl";
export type VoiceState = "idle" | "connecting" | "listening" | "speaking";

export interface SamsaraOrbProps {
  variant?: SamsaraOrbVariant;
  /** Preset size or custom numeric size in pixels */
  size?: SamsaraOrbSize | number;
  style?: ViewStyle;
  /** Whether the orb is in active/listening state (shows grain) */
  isActive?: boolean;
  /** Gemini Live state for advanced animations */
  geminiState?: VoiceState;
  /** Audio amplitude (0-1) for reactive animations */
  amplitude?: number;
}

// ============================================
// SIZE CONFIGURATIONS
// ============================================
const sizeConfig: Record<SamsaraOrbSize, number> = {
  sm: 200,
  md: 300,
  lg: 400,
  xl: 500,
};

// ============================================
// SKIA ORB WITH GRAIN
// ============================================
const SkiaOrb: React.FC<{
  size: number;
  grainSeed: number;
  grainOpacity: number;
  extraGlow?: number; // 0-1 for speaking state glow intensity
}> = React.memo(({ size, grainSeed, grainOpacity, extraGlow = 0 }) => {
  // Canvas larger to prevent blur clipping
  const canvasSize = size * 2;
  const center = canvasSize / 2;

  // Orb dimensions
  const orbRadius = size * 0.32;
  const glowBlur = size * 0.09;

  // Grain spread around orb - larger multiplier = wider grain aura
  const grainRadius = orbRadius * 1.25;

  // Extra glow for speaking state
  const speakingGlowRadius = orbRadius * (1.1 + extraGlow * 0.15);

  return (
    <Canvas
      style={{
        width: canvasSize,
        height: canvasSize,
        marginLeft: -(canvasSize - size) / 2,
        marginTop: -(canvasSize - size) / 2,
      }}
    >
      {/* LAYER 0: Fine grain stippling - fades naturally into background */}
      {grainOpacity > 0 && (
        <Group opacity={grainOpacity * 0.5}>
          {/* Colored grain base - heavy blur for natural fade into background */}
          <Circle cx={center} cy={center} r={grainRadius}>
            <LinearGradient
              start={vec(center, center - grainRadius * 0.4)}
              end={vec(center, center + grainRadius * 0.9)}
              colors={[
                "rgba(70, 140, 230, 0.5)",
                "rgba(150, 100, 240, 0.35)",
                "rgba(140, 90, 230, 0.15)",
                "rgba(140, 90, 230, 0)",
              ]}
            />
            <BlurMask blur={glowBlur * 4} style="normal" />
          </Circle>
          {/* Fine stippled noise - fills the expanded grain area */}
          <Circle
            cx={center}
            cy={center}
            r={grainRadius * 0.95}
            blendMode="softLight"
          >
            <FractalNoise
              freqX={0.45}
              freqY={0.45}
              octaves={4}
              seed={grainSeed}
              tileWidth={512}
              tileHeight={512}
            />
            <BlurMask blur={glowBlur * 0.25} style="normal" />
          </Circle>
        </Group>
      )}

      {/* LAYER 0.5: Speaking glow pulse */}
      {extraGlow > 0 && (
        <Group opacity={extraGlow * 0.4}>
          <Circle cx={center} cy={center} r={speakingGlowRadius}>
            <LinearGradient
              start={vec(center, center - speakingGlowRadius)}
              end={vec(center, center + speakingGlowRadius)}
              colors={["rgba(73, 163, 255, 0.6)", "rgba(163, 141, 242, 0.4)"]}
            />
            <BlurMask blur={glowBlur * 2} style="normal" />
          </Circle>
        </Group>
      )}

      {/* LAYER 1: Background glow */}
      <Circle cx={center} cy={center} r={orbRadius}>
        <LinearGradient
          start={vec(center, center - orbRadius)}
          end={vec(center, center + orbRadius)}
          colors={["#49A3FF", "#A38DF2"]}
        />
        <BlurMask blur={glowBlur * 0.6} style="normal" />
      </Circle>

      {/* LAYER 2: Cream to purple overlay - 32% opacity */}
      <Group opacity={0.32}>
        <Circle cx={center} cy={center} r={orbRadius}>
          <LinearGradient
            start={vec(center, center - orbRadius)}
            end={vec(center, center + orbRadius)}
            colors={["#F2E4BB", "#A38DF2"]}
          />
          <BlurMask blur={glowBlur * 0.15} style="normal" />
        </Circle>
      </Group>

      {/* LAYER 3: Inner cream highlight - 60% opacity */}
      <Group opacity={0.6}>
        <Circle cx={center} cy={center} r={orbRadius * 0.94}>
          <LinearGradient
            start={vec(center, center - orbRadius * 0.94)}
            end={vec(center, center + orbRadius * 0.94)}
            colors={["#F2E4BB", "rgba(144, 142, 140, 0)"]}
          />
          <BlurMask blur={1} style="normal" />
        </Circle>
      </Group>
    </Canvas>
  );
});

// ============================================
// ANIMATED WRAPPER
// ============================================
const SamsaraOrbAnimated: React.FC<{
  size: number;
  isActive?: boolean;
  geminiState?: VoiceState;
  amplitude?: number;
}> = ({ size, isActive = false, geminiState, amplitude = 0 }) => {
  const scale = useSharedValue(0.93);
  const rotation = useSharedValue(0);
  const [grainSeed, setGrainSeed] = useState(9140);
  const [grainOpacity, setGrainOpacity] = useState(0);
  const [extraGlow, setExtraGlow] = useState(0);

  // Determine effective state (backward compatible with isActive prop)
  // Handle undefined geminiState (when prop not passed)
  const currentGeminiState = geminiState ?? "idle";
  const effectiveState: VoiceState =
    currentGeminiState !== "idle"
      ? currentGeminiState
      : isActive
        ? "listening"
        : "idle";

  // Animation based on state
  useEffect(() => {
    cancelAnimation(scale);
    cancelAnimation(rotation);

    switch (effectiveState) {
      case "idle":
        // Gentle breathing: 3.5s per cycle (93% → 105% → 93%)
        scale.value = withRepeat(
          withSequence(
            withTiming(1.05, {
              duration: 1750,
              easing: Easing.bezier(0.35, 0, 0.65, 1),
            }),
            withTiming(0.93, {
              duration: 1750,
              easing: Easing.bezier(0.35, 0, 0.65, 1),
            }),
          ),
          -1,
          false,
        );
        rotation.value = withTiming(0, { duration: 500 });
        break;

      case "connecting":
        // Slow continuous spin
        scale.value = withTiming(1, { duration: 300 });
        rotation.value = withRepeat(
          withTiming(360, {
            duration: 3000,
            easing: Easing.linear,
          }),
          -1,
          false,
        );
        break;

      case "listening":
        // Expanded, ready state - will react to amplitude
        scale.value = withSpring(1.02, { damping: 15, stiffness: 100 });
        rotation.value = withTiming(0, { duration: 300 });
        break;

      case "speaking":
        // Gentle pulsing while speaking
        scale.value = withRepeat(
          withSequence(
            withTiming(1.08, { duration: 400, easing: Easing.out(Easing.sin) }),
            withTiming(1.02, { duration: 400, easing: Easing.in(Easing.sin) }),
          ),
          -1,
          true,
        );
        rotation.value = withTiming(0, { duration: 200 });
        break;

      default:
        // Fallback to breathing animation
        scale.value = withRepeat(
          withSequence(
            withTiming(1.05, {
              duration: 1750,
              easing: Easing.bezier(0.35, 0, 0.65, 1),
            }),
            withTiming(0.93, {
              duration: 1750,
              easing: Easing.bezier(0.35, 0, 0.65, 1),
            }),
          ),
          -1,
          false,
        );
        break;
    }
  }, [effectiveState]);

  // React to amplitude in listening state
  useEffect(() => {
    if (effectiveState === "listening" && amplitude > 0.05) {
      // Scale reacts to voice amplitude
      const targetScale = 1.02 + amplitude * 0.12; // Max ~1.14
      scale.value = withSpring(targetScale, { damping: 20, stiffness: 200 });
    }
  }, [effectiveState, amplitude]);

  // Update extra glow for speaking state
  useEffect(() => {
    if (effectiveState === "speaking") {
      // Pulsing glow effect
      const glowInterval = setInterval(() => {
        setExtraGlow((prev) => {
          const next = prev + 0.15;
          return next > 1 ? 0 : next;
        });
      }, 80);
      return () => clearInterval(glowInterval);
    } else {
      setExtraGlow(0);
    }
  }, [effectiveState]);

  // Grain animation
  useEffect(() => {
    let grainInterval: ReturnType<typeof setInterval> | null = null;
    let fadeInterval: ReturnType<typeof setInterval> | null = null;
    let fadeTimeout: ReturnType<typeof setTimeout> | null = null;

    const showGrain =
      effectiveState === "listening" || effectiveState === "speaking";

    if (showGrain) {
      // Fade in grain
      fadeInterval = setInterval(() => {
        setGrainOpacity((prev) => Math.min(prev + 0.05, 1));
      }, 50);

      fadeTimeout = setTimeout(() => {
        if (fadeInterval) clearInterval(fadeInterval);
        fadeInterval = null;
      }, 1500);

      // Update grain seed at 15fps
      grainInterval = setInterval(() => {
        setGrainSeed((prev) => prev + 1.5);
      }, 66);
    } else {
      // Fade out grain
      fadeInterval = setInterval(() => {
        setGrainOpacity((prev) => {
          if (prev <= 0) {
            if (fadeInterval) clearInterval(fadeInterval);
            fadeInterval = null;
            return 0;
          }
          return prev - 0.05;
        });
      }, 40);
    }

    return () => {
      if (grainInterval) clearInterval(grainInterval);
      if (fadeInterval) clearInterval(fadeInterval);
      if (fadeTimeout) clearTimeout(fadeTimeout);
    };
  }, [effectiveState]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { rotate: `${rotation.value}deg` }],
  }));

  return (
    <Animated.View
      style={[
        {
          width: size,
          height: size,
          overflow: "visible",
        },
        animatedStyle,
      ]}
    >
      <SkiaOrb
        size={size}
        grainSeed={grainSeed}
        grainOpacity={grainOpacity}
        extraGlow={extraGlow}
      />
    </Animated.View>
  );
};

// ============================================
// SAMSARA ORB COMPONENT
// ============================================
export const SamsaraOrb: React.FC<SamsaraOrbProps> = ({
  size = "md",
  style,
  isActive = false,
  geminiState,
  amplitude,
}) => {
  // Support both preset sizes and custom numeric sizes
  const orbSize = typeof size === "number" ? size : sizeConfig[size];

  return (
    <View
      style={[
        {
          width: orbSize,
          height: orbSize,
          justifyContent: "center",
          alignItems: "center",
          overflow: "visible",
        },
        style,
      ]}
    >
      <SamsaraOrbAnimated
        size={orbSize}
        isActive={isActive}
        geminiState={geminiState}
        amplitude={amplitude}
      />
    </View>
  );
};

export default SamsaraOrb;
