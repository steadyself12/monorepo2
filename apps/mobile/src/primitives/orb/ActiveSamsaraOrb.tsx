/**
 * Active Samsara Orb Component
 *
 * SamsaraOrb as the base (with grains) + translucent swirling wisps of
 * blue, white, and purple flowing inside.
 */
import React, { useEffect, useState, useRef } from "react";
import { View, ViewStyle, Platform } from "react-native";
import {
  Canvas,
  Circle,
  LinearGradient,
  RadialGradient,
  vec,
  Group,
  BlurMask,
  FractalNoise,
  Path,
  Mask,
} from "@shopify/react-native-skia";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
  cancelAnimation,
} from "react-native-reanimated";

// ============================================
// TYPES
// ============================================
export type ActiveSamsaraOrbSize = "sm" | "md" | "lg" | "xl";

/**
 * Guided-breathing phase. When provided, the orb's scale is driven by the
 * phase (expand on inhale, hold, minimize on exhale) instead of the default
 * auto-breathing loop. `holdEmpty` (box breathing's 2nd hold) pins the orb
 * small. `ready` is the pre-breath cue: after the user confirms "yes" to "Are
 * you ready?", the orb contracts smaller than ambient to signal breathing is
 * about to begin, then expands on the first inhale. Kept as a local string
 * union so the primitives layer does not depend on the services layer.
 */
export type BreathingOrbPhase =
  | "inhale"
  | "hold"
  | "exhale"
  | "holdEmpty"
  | "ready";

export interface ActiveSamsaraOrbProps {
  isListening?: boolean;
  /** Preset size or custom numeric size in pixels */
  size?: ActiveSamsaraOrbSize | number;
  style?: ViewStyle;
  /**
   * When set, the orb switches to guided-breathing mode: it smoothly EXPANDS
   * (min→max) over the inhale duration, FREEZES at max on "hold", CONTRACTS
   * (max→min) over the exhale duration, and FREEZES at min on "holdEmpty". The
   * phase duration is breathingTotal × BREATHING_COUNT_MS, so the orb tracks
   * prompt.md's "2 seconds per count" cadence on a clock (not per spoken
   * number). When null/undefined, the orb uses its default ambient breathing
   * loop.
   */
  breathingPhase?: BreathingOrbPhase | null;
  /** Number of counts Samsara has spoken in the current phase (unused by the orb now). */
  breathingCount?: number;
  /** Total counts for the current phase (4/7/8 for 4-7-8, 4 each for box). */
  breathingTotal?: number;
}

const sizeConfig: Record<ActiveSamsaraOrbSize, number> = {
  sm: 200,
  md: 300,
  lg: 450,
  xl: 500,
};

/** Resolve a preset or numeric size to pixels. */
export function resolveActiveOrbSize(
  size: ActiveSamsaraOrbSize | number,
): number {
  return typeof size === "number" ? size : sizeConfig[size];
}

// Guided-breathing scale range. Inhale tweens min -> max over the phase
// duration, hold pins at max, exhale tweens max -> min, holdEmpty pins at min.
// The range is intentionally wide so the contraction (esp. the long 4-7-8
// exhale, 8 counts × 2s = 16s) is clearly visible — a narrow range spread over
// 16s reads as static.
const BREATHING_MIN_SCALE = 0.7;
const BREATHING_MAX_SCALE = 1.25;
// "Ready" pre-breath cue: after the user confirms "yes" to "Are you ready?",
// the orb contracts smaller than the ambient loop (which oscillates ~0.93) to
// signal breathing is about to begin, then expands on the first inhale. The
// contraction is deliberately slow (~1.4s) and to a distinctly small size so
// the "settle in" reads as a gentle easing-down, not a quick snap.
const BREATHING_READY_SCALE = 0.55;
const BREATHING_READY_DURATION_MS = 1400;
// Per-count cadence from prompt.md ("COUNT VERY SLOWLY — 2 seconds per
// number"). A phase lasts breathingTotal × this many ms.
const BREATHING_COUNT_MS = 2000;

// ============================================
// Generate organic blob path
// ============================================
const generateBlobPath = (
  centerX: number,
  centerY: number,
  baseRadius: number,
  time: number,
  seed: number,
): string => {
  "worklet";

  // Breathing effect
  const breathe = Math.sin(time * 0.6 + seed) * 0.04;
  const pulse = Math.cos(time * 0.8 + seed * 0.8) * 0.03;
  const flow = Math.sin(time * 0.4 + seed * 1.2) * 0.025;

  // Scale with breathing
  const scale = baseRadius * (1 + breathe + pulse + flow);

  // Multiple morph frequencies for organic shape
  const morph1 = Math.sin(time * 0.5 + seed * 0.7) * 0.12;
  const morph2 = Math.cos(time * 0.7 + seed * 1.3) * 0.1;
  const morph3 = Math.sin(time * 0.3 + seed * 0.9) * 0.08;

  // Generate 8 points around the blob
  const points: { x: number; y: number }[] = [];
  const numPoints = 8;

  for (let i = 0; i < numPoints; i++) {
    const angle = (i / numPoints) * Math.PI * 2;

    // Each point has unique morphing
    const pointMorph =
      Math.sin(time * 0.5 + angle * 2 + seed) * morph1 +
      Math.cos(time * 0.7 + angle * 3 + seed * 0.8) * morph2 +
      Math.sin(time * 0.4 + angle * 1.5 + seed * 1.2) * morph3;

    const r = scale * (1 + pointMorph);

    points.push({
      x: centerX + Math.cos(angle) * r,
      y: centerY + Math.sin(angle) * r,
    });
  }

  // Build smooth bezier path
  let path = `M ${points[0].x} ${points[0].y}`;

  for (let i = 0; i < numPoints; i++) {
    const curr = points[i];
    const next = points[(i + 1) % numPoints];
    const prev = points[(i - 1 + numPoints) % numPoints];
    const nextNext = points[(i + 2) % numPoints];

    const cp1x = curr.x + (next.x - prev.x) * 0.25;
    const cp1y = curr.y + (next.y - prev.y) * 0.25;
    const cp2x = next.x - (nextNext.x - curr.x) * 0.25;
    const cp2y = next.y - (nextNext.y - curr.y) * 0.25;

    path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${next.x} ${next.y}`;
  }

  path += " Z";
  return path;
};

// ============================================
// SKIA ACTIVE ORB - SamsaraOrb base + wisps
// ============================================
interface SkiaActiveOrbProps {
  size: number;
  time: number;
  wispOpacity: number;
  grainSeed: number;
  grainOpacity: number;
}

const SkiaActiveOrb: React.FC<SkiaActiveOrbProps> = ({
  size,
  time,
  wispOpacity,
  grainSeed,
  grainOpacity,
}) => {
  const canvasSize = size * 2;
  const center = canvasSize / 2;
  const orbRadius = size * 0.32;
  const glowBlur = size * 0.09;
  const grainRadius = orbRadius * 1.25;

  // White wisp - stays in center of orb
  const whiteX =
    center +
    Math.cos(time * 0.06) * orbRadius * 0.1 +
    Math.sin(time * 0.04) * orbRadius * 0.08;
  const whiteY =
    center +
    Math.sin(time * 0.05) * orbRadius * 0.08 +
    Math.cos(time * 0.03) * orbRadius * 0.06;

  // Many blue and purple wisps with randomized complex paths
  // Using prime-ish multipliers for non-repeating patterns
  const blob1X =
    center +
    Math.cos(time * 0.17) * orbRadius * 0.55 +
    Math.sin(time * 0.11) * orbRadius * 0.2;
  const blob1Y =
    center +
    Math.sin(time * 0.13) * orbRadius * 0.5 +
    Math.cos(time * 0.19) * orbRadius * 0.15;

  const blob2X =
    center +
    Math.cos(time * 0.14 + 0.7) * orbRadius * 0.6 +
    Math.sin(time * 0.09) * orbRadius * 0.15;
  const blob2Y = center + Math.sin(time * 0.16 + 0.7) * orbRadius * 0.55;

  const blob3X =
    center +
    Math.cos(time * 0.11 + 1.5) * orbRadius * 0.5 +
    Math.cos(time * 0.15) * orbRadius * 0.2;
  const blob3Y =
    center +
    Math.sin(time * 0.18 + 1.5) * orbRadius * 0.55 +
    Math.sin(time * 0.07) * orbRadius * 0.1;

  const blob4X = center + Math.cos(time * 0.19 + 2.3) * orbRadius * 0.45;
  const blob4Y =
    center +
    Math.sin(time * 0.12 + 2.3) * orbRadius * 0.6 +
    Math.cos(time * 0.16) * orbRadius * 0.1;

  const blob5X =
    center +
    Math.cos(time * 0.13 + 3.1) * orbRadius * 0.55 +
    Math.sin(time * 0.21) * orbRadius * 0.15;
  const blob5Y = center + Math.sin(time * 0.15 + 3.1) * orbRadius * 0.5;

  const blob6X =
    center +
    Math.cos(time * 0.16 + 4.0) * orbRadius * 0.5 +
    Math.cos(time * 0.08) * orbRadius * 0.2;
  const blob6Y = center + Math.sin(time * 0.14 + 4.0) * orbRadius * 0.6;

  const blob7X = center + Math.cos(time * 0.12 + 4.8) * orbRadius * 0.6;
  const blob7Y =
    center +
    Math.sin(time * 0.17 + 4.8) * orbRadius * 0.45 +
    Math.sin(time * 0.1) * orbRadius * 0.15;

  const blob8X =
    center +
    Math.cos(time * 0.2 + 5.5) * orbRadius * 0.5 +
    Math.sin(time * 0.13) * orbRadius * 0.1;
  const blob8Y =
    center +
    Math.sin(time * 0.11 + 5.5) * orbRadius * 0.55 +
    Math.cos(time * 0.18) * orbRadius * 0.15;

  // Generate blob paths - varied sizes for depth
  const whiteBlob = generateBlobPath(whiteX, whiteY, orbRadius * 0.35, time, 0);
  const blob1 = generateBlobPath(blob1X, blob1Y, orbRadius * 0.48, time, 2.5);
  const blob2 = generateBlobPath(blob2X, blob2Y, orbRadius * 0.42, time, 5.2);
  const blob3 = generateBlobPath(blob3X, blob3Y, orbRadius * 0.5, time, 7.8);
  const blob4 = generateBlobPath(blob4X, blob4Y, orbRadius * 0.38, time, 10.5);
  const blob5 = generateBlobPath(blob5X, blob5Y, orbRadius * 0.45, time, 13.2);
  const blob6 = generateBlobPath(blob6X, blob6Y, orbRadius * 0.4, time, 16.1);
  const blob7 = generateBlobPath(blob7X, blob7Y, orbRadius * 0.46, time, 19.3);
  const blob8 = generateBlobPath(blob8X, blob8Y, orbRadius * 0.43, time, 22.7);

  return (
    <Canvas
      style={{
        width: canvasSize,
        height: canvasSize,
        marginLeft: -(canvasSize - size) / 2,
        marginTop: -(canvasSize - size) / 2,
      }}
    >
      {/* ========== SAMSARA ORB BASE (from SamsaraOrb.tsx) ========== */}

      {/* LAYER 0: Fine grain stippling - simplified on Android (no FractalNoise) */}
      {grainOpacity > 0 && (
        <Group opacity={grainOpacity * 0.5}>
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
          {/* FractalNoise is very expensive - skip on Android to prevent crashes */}
          {Platform.OS !== "android" && (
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
          )}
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

      {/* LAYER 2: Cream to purple overlay - 25% opacity */}
      <Group opacity={0.25}>
        <Circle cx={center} cy={center} r={orbRadius}>
          <LinearGradient
            start={vec(center, center - orbRadius)}
            end={vec(center, center + orbRadius)}
            colors={["#F2E4BB", "#A38DF2"]}
          />
          <BlurMask blur={glowBlur * 0.15} style="normal" />
        </Circle>
      </Group>

      {/* ========== TRANSLUCENT WISPS ========== */}

      {/* Wisps clipped inside orb with edge fade */}
      <Mask
        mask={
          <Group>
            <Circle cx={center} cy={center} r={orbRadius * 0.92}>
              <RadialGradient
                c={vec(center, center)}
                r={orbRadius * 0.92}
                colors={[
                  "white",
                  "white",
                  "rgba(255,255,255,0.4)",
                  "rgba(255,255,255,0)",
                ]}
                positions={[0, 0.5, 0.8, 1]}
              />
            </Circle>
          </Group>
        }
      >
        {/* CENTER WHITE WISP - only white, stays in middle */}
        <Group opacity={wispOpacity * 0.65} blendMode="screen">
          <Path path={whiteBlob}>
            <RadialGradient
              c={vec(whiteX, whiteY)}
              r={orbRadius * 0.35}
              colors={[
                "rgba(255, 255, 255, 0.9)",
                "rgba(240, 245, 255, 0.65)",
                "rgba(200, 210, 240, 0.35)",
                "rgba(163, 141, 242, 0.08)",
              ]}
            />
            <BlurMask blur={size * 0.012} style="normal" />
          </Path>
        </Group>

        {/* BLUE & PURPLE WISPS - Android uses only 3 (vs 8 on iOS) to reduce GPU load */}

        {/* Deep Blue */}
        <Group opacity={wispOpacity * 0.55} blendMode="screen">
          <Path path={blob1}>
            <RadialGradient
              c={vec(blob1X, blob1Y)}
              r={orbRadius * 0.48}
              colors={[
                "rgba(60, 130, 220, 0.75)",
                "rgba(50, 100, 200, 0.55)",
                "rgba(70, 90, 180, 0.35)",
                "rgba(90, 70, 160, 0.1)",
              ]}
            />
            <BlurMask blur={size * 0.01} style="normal" />
          </Path>
        </Group>

        {/* Rich Purple */}
        <Group opacity={wispOpacity * 0.5} blendMode="screen">
          <Path path={blob2}>
            <RadialGradient
              c={vec(blob2X, blob2Y)}
              r={orbRadius * 0.42}
              colors={[
                "rgba(130, 90, 200, 0.75)",
                "rgba(110, 70, 180, 0.55)",
                "rgba(90, 50, 160, 0.35)",
                "rgba(70, 30, 140, 0.1)",
              ]}
            />
            <BlurMask blur={size * 0.011} style="normal" />
          </Path>
        </Group>

        {/* Bright Blue */}
        <Group opacity={wispOpacity * 0.5} blendMode="screen">
          <Path path={blob3}>
            <RadialGradient
              c={vec(blob3X, blob3Y)}
              r={orbRadius * 0.5}
              colors={[
                "rgba(73, 163, 255, 0.7)",
                "rgba(60, 140, 230, 0.5)",
                "rgba(80, 120, 200, 0.3)",
                "rgba(100, 100, 180, 0.08)",
              ]}
            />
            <BlurMask blur={size * 0.01} style="normal" />
          </Path>
        </Group>

        {/* iOS only: Additional 5 blobs for richer effect */}
        {Platform.OS !== "android" && (
          <>
            {/* Deep Violet */}
            <Group opacity={wispOpacity * 0.45} blendMode="screen">
              <Path path={blob4}>
                <RadialGradient
                  c={vec(blob4X, blob4Y)}
                  r={orbRadius * 0.38}
                  colors={[
                    "rgba(120, 80, 190, 0.75)",
                    "rgba(100, 60, 170, 0.55)",
                    "rgba(80, 40, 150, 0.35)",
                    "rgba(60, 20, 130, 0.08)",
                  ]}
                />
                <BlurMask blur={size * 0.012} style="normal" />
              </Path>
            </Group>

            {/* Lavender Blue */}
            <Group opacity={wispOpacity * 0.5} blendMode="screen">
              <Path path={blob5}>
                <RadialGradient
                  c={vec(blob5X, blob5Y)}
                  r={orbRadius * 0.45}
                  colors={[
                    "rgba(140, 150, 230, 0.7)",
                    "rgba(120, 130, 210, 0.5)",
                    "rgba(100, 110, 190, 0.3)",
                    "rgba(80, 90, 170, 0.08)",
                  ]}
                />
                <BlurMask blur={size * 0.01} style="normal" />
              </Path>
            </Group>

            {/* Deep Indigo */}
            <Group opacity={wispOpacity * 0.45} blendMode="screen">
              <Path path={blob6}>
                <RadialGradient
                  c={vec(blob6X, blob6Y)}
                  r={orbRadius * 0.4}
                  colors={[
                    "rgba(90, 80, 180, 0.75)",
                    "rgba(70, 60, 160, 0.55)",
                    "rgba(50, 40, 140, 0.35)",
                    "rgba(40, 30, 120, 0.08)",
                  ]}
                />
                <BlurMask blur={size * 0.011} style="normal" />
              </Path>
            </Group>

            {/* Sky Blue accent */}
            <Group opacity={wispOpacity * 0.5} blendMode="screen">
              <Path path={blob7}>
                <RadialGradient
                  c={vec(blob7X, blob7Y)}
                  r={orbRadius * 0.46}
                  colors={[
                    "rgba(100, 170, 250, 0.7)",
                    "rgba(80, 150, 230, 0.5)",
                    "rgba(90, 130, 210, 0.3)",
                    "rgba(110, 110, 190, 0.08)",
                  ]}
                />
                <BlurMask blur={size * 0.01} style="normal" />
              </Path>
            </Group>

            {/* Royal Purple */}
            <Group opacity={wispOpacity * 0.45} blendMode="screen">
              <Path path={blob8}>
                <RadialGradient
                  c={vec(blob8X, blob8Y)}
                  r={orbRadius * 0.43}
                  colors={[
                    "rgba(110, 70, 200, 0.75)",
                    "rgba(90, 50, 180, 0.55)",
                    "rgba(70, 35, 160, 0.35)",
                    "rgba(55, 25, 140, 0.08)",
                  ]}
                />
                <BlurMask blur={size * 0.011} style="normal" />
              </Path>
            </Group>
          </>
        )}
      </Mask>

      {/* LAYER 3: Inner cream highlight - 60% opacity (on top of wisps) */}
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
};

// ============================================
// ANIMATED WRAPPER
// ANDROID MEMORY FIX: Properly cancel animations and clean up intervals
// ============================================
const ActiveSamsaraOrbAnimated: React.FC<{
  size: number;
  isListening: boolean;
  breathingPhase?: BreathingOrbPhase | null;
  breathingCount?: number;
  breathingTotal?: number;
}> = ({ size, isListening, breathingPhase, breathingCount, breathingTotal }) => {
  const scale = useSharedValue(0.93);
  const [time, setTime] = useState(0);
  const [wispOpacity, setWispOpacity] = useState(1);
  const [grainSeed, setGrainSeed] = useState(9140);
  const [grainOpacity, setGrainOpacity] = useState(0);

  // Track all intervals for proper cleanup
  const animationRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const grainIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fadeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ANDROID MEMORY FIX: Breathing animation with proper cleanup on unmount.
  // In guided-breathing mode (breathingPhase set), the scale SMOOTHLY tweens
  // over the full phase duration (breathingTotal × BREATHING_COUNT_MS) so it
  // tracks prompt.md's "2 seconds per count" cadence on a clock, not per
  // spoken number: inhale tweens min -> max, hold pins at max, exhale tweens
  // max -> min, holdEmpty pins at min. When breathingPhase is null, the
  // ambient loop runs (also used for the inter-cycle pause).
  useEffect(() => {
    // Cancel any existing animation before starting new one
    cancelAnimation(scale);

    // inhale/exhale use LINEAR easing so the orb expands/contracts STEADILY
    // across every count — an ease-in-out over the long exhale (4-7-8 = 8
    // counts × 2s = 16s) has ~zero velocity at the start, so the orb sat
    // apparently frozen for the first several counts ("not shrinking"). Linear
    // makes each count visibly move the orb. The pin/settle phases (hold,
    // holdEmpty, ready) keep a gentle ease.
    const linearEasing = Easing.linear;
    const easeEasing = Easing.bezier(0.35, 0, 0.65, 1);
    const total = breathingTotal && breathingTotal > 0 ? breathingTotal : 4;
    const phaseDuration = total * BREATHING_COUNT_MS;

    if (breathingPhase === "inhale") {
      // Expand over the inhale counts.
      scale.value = withTiming(BREATHING_MAX_SCALE, {
        duration: phaseDuration,
        easing: linearEasing,
      });
    } else if (breathingPhase === "hold") {
      // Freeze expanded.
      scale.value = withTiming(BREATHING_MAX_SCALE, {
        duration: 300,
        easing: easeEasing,
      });
    } else if (breathingPhase === "exhale") {
      // Contract over the exhale counts.
      scale.value = withTiming(BREATHING_MIN_SCALE, {
        duration: phaseDuration,
        easing: linearEasing,
      });
    } else if (breathingPhase === "holdEmpty") {
      // Freeze contracted (box breathing's 2nd hold — lungs empty).
      scale.value = withTiming(BREATHING_MIN_SCALE, {
        duration: 300,
        easing: easeEasing,
      });
    } else if (breathingPhase === "ready") {
      // Pre-breath cue: slowly contract to a small size and hold until the
      // first inhale begins.
      scale.value = withTiming(BREATHING_READY_SCALE, {
        duration: BREATHING_READY_DURATION_MS,
        easing: easeEasing,
      });
    } else {
      // Ambient breathing loop (default / inter-cycle pause).
      scale.value = withRepeat(
        withSequence(
          withTiming(1.05, { duration: 1750, easing: easeEasing }),
          withTiming(0.93, { duration: 1750, easing: easeEasing }),
        ),
        -1,
        false,
      );
    }

    // CRITICAL: Cancel animation on unmount to prevent memory leak
    return () => {
      cancelAnimation(scale);
    };
  }, [scale, breathingPhase, breathingTotal]);

  // Grain animation (same as SamsaraOrb) - with proper cleanup
  useEffect(() => {
    // Clear any existing intervals first
    if (grainIntervalRef.current) {
      clearInterval(grainIntervalRef.current);
    }
    if (fadeIntervalRef.current) {
      clearInterval(fadeIntervalRef.current);
    }

    // Always show grain for active orb
    fadeIntervalRef.current = setInterval(() => {
      setGrainOpacity((prev) => {
        if (prev >= 1) {
          if (fadeIntervalRef.current) {
            clearInterval(fadeIntervalRef.current);
            fadeIntervalRef.current = null;
          }
          return 1;
        }
        return Math.min(prev + 0.05, 1);
      });
    }, 50);

    // Android: Slower grain animation to reduce CPU load
    const grainIntervalMs = Platform.OS === "android" ? 150 : 66;
    const grainStep = Platform.OS === "android" ? 3.4 : 1.5;
    grainIntervalRef.current = setInterval(() => {
      setGrainSeed((prev) => prev + grainStep);
    }, grainIntervalMs);

    return () => {
      if (grainIntervalRef.current) {
        clearInterval(grainIntervalRef.current);
        grainIntervalRef.current = null;
      }
      if (fadeIntervalRef.current) {
        clearInterval(fadeIntervalRef.current);
        fadeIntervalRef.current = null;
      }
    };
  }, []);

  // Wisp animation - with proper cleanup
  useEffect(() => {
    // Always clear previous animation interval first
    if (animationRef.current) {
      clearInterval(animationRef.current);
      animationRef.current = null;
    }

    if (isListening) {
      // Fade in wisps
      let fadeInInterval: ReturnType<typeof setInterval> | null = setInterval(() => {
        setWispOpacity((prev) => {
          if (prev >= 1) {
            if (fadeInInterval) {
              clearInterval(fadeInInterval);
              fadeInInterval = null;
            }
            return 1;
          }
          return prev + 0.05;
        });
      }, 50);

      // Animate time continuously - fast mesmerizing swirling
      // Android: Use slower animation (100ms) to reduce CPU load on low-end devices
      const animInterval = Platform.OS === "android" ? 100 : 33;
      const timeStep = Platform.OS === "android" ? 0.54 : 0.18;
      animationRef.current = setInterval(() => {
        setTime((prev) => prev + timeStep);
      }, animInterval);

      return () => {
        if (fadeInInterval) {
          clearInterval(fadeInInterval);
        }
        if (animationRef.current) {
          clearInterval(animationRef.current);
          animationRef.current = null;
        }
      };
    } else {
      // Fade out wisps
      let fadeOutInterval: ReturnType<typeof setInterval> | null = setInterval(() => {
        setWispOpacity((prev) => {
          if (prev <= 0) {
            if (fadeOutInterval) {
              clearInterval(fadeOutInterval);
              fadeOutInterval = null;
            }
            return 0;
          }
          return prev - 0.05;
        });
      }, 40);

      return () => {
        if (fadeOutInterval) {
          clearInterval(fadeOutInterval);
        }
      };
    }
  }, [isListening]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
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
      <SkiaActiveOrb
        size={size}
        time={time}
        wispOpacity={wispOpacity}
        grainSeed={grainSeed}
        grainOpacity={grainOpacity}
      />
    </Animated.View>
  );
};

// ============================================
// ACTIVE SAMSARA ORB COMPONENT
// ============================================
export const ActiveSamsaraOrb: React.FC<ActiveSamsaraOrbProps> = ({
  isListening = false,
  size = "lg",
  style,
  breathingPhase = null,
  breathingCount,
  breathingTotal,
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
      <ActiveSamsaraOrbAnimated
        size={orbSize}
        isListening={isListening}
        breathingPhase={breathingPhase}
        breathingCount={breathingCount}
        breathingTotal={breathingTotal}
      />
    </View>
  );
};

export default ActiveSamsaraOrb;
