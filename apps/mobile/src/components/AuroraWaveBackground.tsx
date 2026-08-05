/**
 * AuroraWaveBackground
 *
 * Full-screen living gradient for the TEST Samsara session. The screen stays
 * BLACK — slow aurora ribbons of yellow, pink and green drift through the middle
 * of it as faint light, so it feels alive without becoming a colourful screen.
 * Colour is the accent here, not the subject.
 *
 * How it's built, and why:
 *  - LAYER 1 base: black, with only a trace of the app's purple at the very
 *    centre. That trace matters — without any bed the hues read as neon stripes
 *    on a void instead of light in a dark room — but it stays near-black.
 *  - LAYER 2 ribbons: each ribbon is a wide band whose top and bottom edges are
 *    the SAME sum of two sine waves at different frequencies, so it undulates
 *    organically instead of marching like a single sine. Each has its own speed,
 *    phase and slow vertical drift, so the composite never visibly loops. They
 *    are drawn into one offscreen layer that is blurred as a whole and screened
 *    onto the bed, which is what keeps the look clean: overlapping ribbons ADD
 *    light and blend into new hues (pink over green -> warm white) rather than
 *    stacking as flat, muddy slabs.
 *  - LAYER 3 vignette: black at the corners so the header icons, the CTA and the
 *    orb keep their contrast no matter where the ribbons have drifted.
 *
 * Motion runs on the UI thread: Skia's `useClock` feeds `useDerivedValue`
 * worklets that rebuild each ribbon's path per frame. Nothing here re-renders
 * React, which matters because the Skia orb is already animating on the same
 * screen.
 *
 * Deliberately NOT a Reanimated/SVG component: the ribbons need a real Gaussian
 * blur to look like light, and react-native-svg's filter support in this build
 * is limited to the static decorations in GradientBackground.tsx.
 */
import React from "react";
import { Platform, StyleSheet, useWindowDimensions } from "react-native";
import {
  Blur,
  Canvas,
  Group,
  Paint,
  Path,
  RadialGradient,
  Rect,
  Skia,
  useClock,
  vec,
} from "@shopify/react-native-skia";
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  withTiming,
  Easing,
  type SharedValue,
} from "react-native-reanimated";

// ============================================
// PALETTE
// ============================================
// The bed is BLACK. Only the very centre carries a trace of the app's purple —
// just enough that the ribbons look like light inside a dark room rather than
// stripes floating on a void. Everything past the middle is true black.
const BASE_GRADIENT = ["#191233", "#0D0919", "#030208", "#000000"];
const BASE_STOPS = [0, 0.35, 0.68, 1];

// Ribbon hues. Green is the orb's own green (colors.gradientOrb.circle1) and
// yellow is the amber gradient's light end (colors.gradientA.amber.end), so the
// screen stays inside the product palette; the pink is the bridge between them.
const AURORA_PINK = "#F58CC4";
const AURORA_YELLOW = "#FFD280";
const AURORA_GREEN = "#9BEBBC";
const AURORA_VIOLET = "#A38DF2";

// ============================================
// RIBBON CONFIGURATION
// ============================================
interface BandConfig {
  color: string;
  /** Resting vertical position, as a fraction of screen height. */
  y: number;
  /** Band thickness, as a fraction of screen height. */
  thickness: number;
  /** Amplitude + wavelength of the two summed sine waves (fractions of height). */
  a1: number;
  k1: number;
  a2: number;
  k2: number;
  /** Horizontal travel speed of each wave (radians/sec). Opposite signs cross. */
  s1: number;
  s2: number;
  /** Slow vertical drift, so ribbons also rise and fall past each other. */
  driftAmount: number;
  driftSpeed: number;
  /** Starting phase — spread these out so nothing starts in sync. */
  phase: number;
  opacity: number;
}

// Speeds are intentionally tiny: a full wave takes ~20-40s to cross. Anything
// faster stops reading as calm, which is the whole point of the screen.
const BANDS: BandConfig[] = [
  {
    color: AURORA_PINK,
    y: 0.3,
    thickness: 0.16,
    a1: 0.055,
    k1: 1.1,
    a2: 0.03,
    k2: 2.3,
    s1: 0.16,
    s2: -0.1,
    driftAmount: 0.05,
    driftSpeed: 0.07,
    phase: 0,
    opacity: 0.16,
  },
  {
    color: AURORA_YELLOW,
    y: 0.52,
    thickness: 0.12,
    a1: 0.045,
    k1: 0.8,
    a2: 0.028,
    k2: 1.9,
    s1: -0.12,
    s2: 0.19,
    driftAmount: 0.06,
    driftSpeed: -0.05,
    phase: 1.9,
    opacity: 0.11,
  },
  {
    color: AURORA_GREEN,
    y: 0.73,
    thickness: 0.18,
    a1: 0.06,
    k1: 1.3,
    a2: 0.025,
    k2: 2.7,
    s1: 0.09,
    s2: -0.15,
    driftAmount: 0.045,
    driftSpeed: 0.04,
    phase: 3.4,
    opacity: 0.13,
  },
  // Violet crown at the top — the faintest of the four, it bridges the three
  // bright hues back to the app's purple. iOS only (see BAND_COUNT).
  {
    color: AURORA_VIOLET,
    y: 0.13,
    thickness: 0.22,
    a1: 0.04,
    k1: 0.7,
    a2: 0.02,
    k2: 1.6,
    s1: -0.07,
    s2: 0.11,
    driftAmount: 0.04,
    driftSpeed: -0.03,
    phase: 5.1,
    opacity: 0.12,
  },
];

// Android runs one fewer ribbon at lower path resolution and a smaller blur —
// the same trade ActiveSamsaraOrb makes for its wisps, since a full-screen
// Gaussian blur is the expensive part and this canvas shares the GPU with the
// orb's.
const IS_ANDROID = Platform.OS === "android";
const BAND_COUNT = IS_ANDROID ? 3 : BANDS.length;
const BAND_STEPS = IS_ANDROID ? 16 : 28;
const BLUR_SCALE = IS_ANDROID ? 0.6 : 1;

// Blur applied to the whole ribbon layer, as a fraction of screen height. Large
// on purpose — at this radius the ribbons stop being shapes and become light,
// which is the entire difference between "aurora" and "coloured stripes".
const GROUP_BLUR = 0.06;

// Ribbons are drawn wider than the screen so their vertical end-caps sit safely
// off-screen — otherwise the blur reveals a soft seam down each edge.
const OVERHANG = 0.18;

// Dimming applied when `active` goes false: the aurora stays on screen (a hard
// cut to black would be jarring mid-session) but drops back so the breathing orb
// owns the stage.
const IDLE_OPACITY = 0.3;
const FADE_MS = 1400;

// ============================================
// COMPONENT
// ============================================
export interface AuroraWaveBackgroundProps {
  /**
   * Full intensity while true; fades back to a quiet wash when false. Drive this
   * from "is the user still on the first screen" so the ribbons recede once the
   * breathing program takes over.
   */
  active?: boolean;
}

export const AuroraWaveBackground: React.FC<AuroraWaveBackgroundProps> = ({
  active = true,
}) => {
  const { width, height } = useWindowDimensions();
  const clock = useClock();

  const fadeStyle = useAnimatedStyle(() => ({
    opacity: withTiming(active ? 1 : IDLE_OPACITY, {
      duration: FADE_MS,
      easing: Easing.bezier(0.35, 0, 0.65, 1),
    }),
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.layer, fadeStyle]}
    >
      <Canvas style={StyleSheet.absoluteFill}>
        {/* LAYER 1 — the black bed, with a trace of purple at its centre. */}
        <Rect x={0} y={0} width={width} height={height}>
          <RadialGradient
            c={vec(width * 0.5, height * 0.42)}
            r={Math.max(width, height) * 0.85}
            colors={BASE_GRADIENT}
            positions={BASE_STOPS}
          />
        </Rect>

        {/* LAYER 2 — the ribbons, drawn into ONE offscreen layer that is blurred
            as a whole and then screened onto the purple bed. One Gaussian pass
            for every ribbon instead of one each, which is the difference between
            this canvas being affordable next to the orb's and not.
            `screen` on the children blends the ribbons with each other inside
            the layer; `screen` on the layer paint blends the result onto the
            bed, so overlaps ADD light and mix into new hues rather than stacking
            as flat, muddy slabs. */}
        <Group
          layer={
            <Paint blendMode="screen">
              <Blur blur={height * GROUP_BLUR * BLUR_SCALE} />
            </Paint>
          }
        >
          {BANDS.slice(0, BAND_COUNT).map((band, i) => (
            <AuroraBand
              key={i}
              band={band}
              clock={clock}
              width={width}
              height={height}
            />
          ))}
        </Group>

        {/* LAYER 3 — vignette. Pulled in hard and early: colour is confined to
            the middle of the screen and everything outward crushes to true
            black, which is what keeps the screen black-first with the ribbons
            as a hint rather than a wash. Also guarantees the header icons and
            the CTA keep their contrast wherever the ribbons have drifted. */}
        <Rect x={0} y={0} width={width} height={height}>
          <RadialGradient
            c={vec(width * 0.5, height * 0.45)}
            r={Math.max(width, height) * 0.7}
            colors={[
              "rgba(0,0,0,0)",
              "rgba(0,0,0,0.25)",
              "rgba(0,0,0,0.75)",
              "rgba(0,0,0,0.96)",
            ]}
            positions={[0, 0.38, 0.72, 1]}
          />
        </Rect>
      </Canvas>
    </Animated.View>
  );
};

// ============================================
// ONE RIBBON
// ============================================
/**
 * A single aurora ribbon. Kept as its own component so each one owns its
 * `useDerivedValue` (hooks can't be called in a loop over a runtime-sized list).
 */
const AuroraBand: React.FC<{
  band: BandConfig;
  clock: SharedValue<number>;
  width: number;
  height: number;
}> = ({ band, clock, width, height }) => {
  const path = useDerivedValue(
    () => buildBandPath(clock.value / 1000, width, height, band),
    [width, height, band],
  );

  // No per-band blur: the parent Group blurs the whole ribbon layer in one pass.
  return (
    <Path
      path={path}
      color={band.color}
      opacity={band.opacity}
      blendMode="screen"
    />
  );
};

// ============================================
// PATH MATH (UI thread)
// ============================================
/**
 * Vertical offset of the ribbon's centre line at horizontal position `u`
 * (0..1 across the drawn width) and time `t` (seconds). Two sine waves of
 * different wavelength travelling in OPPOSITE directions — their interference is
 * what makes the motion look organic instead of a sliding sine.
 */
const waveOffset = (
  u: number,
  t: number,
  band: BandConfig,
  height: number,
): number => {
  "worklet";
  const TAU = Math.PI * 2;
  return (
    Math.sin(u * band.k1 * TAU + t * band.s1 + band.phase) * height * band.a1 +
    Math.sin(u * band.k2 * TAU + t * band.s2 + band.phase * 1.7) *
      height *
      band.a2
  );
};

/**
 * Build the ribbon as a closed band: trace the top edge left-to-right, then the
 * bottom edge back right-to-left. Both edges use the SAME wave offset, so the
 * band keeps a constant thickness as it undulates. Straight segments between
 * sample points are invisible under the blur, which is why BAND_STEPS can stay
 * low enough to be cheap.
 */
const buildBandPath = (
  t: number,
  width: number,
  height: number,
  band: BandConfig,
) => {
  "worklet";
  const path = Skia.Path.Make();
  const drawnWidth = width * (1 + OVERHANG * 2);
  const startX = -width * OVERHANG;
  const half = (height * band.thickness) / 2;
  const centre =
    height * band.y +
    Math.sin(t * band.driftSpeed + band.phase) * height * band.driftAmount;

  for (let i = 0; i <= BAND_STEPS; i++) {
    const u = i / BAND_STEPS;
    const x = startX + u * drawnWidth;
    const y = centre + waveOffset(u, t, band, height) - half;
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  for (let i = BAND_STEPS; i >= 0; i--) {
    const u = i / BAND_STEPS;
    const x = startX + u * drawnWidth;
    path.lineTo(x, centre + waveOffset(u, t, band, height) + half);
  }
  path.close();
  return path;
};

const styles = StyleSheet.create({
  layer: {
    // Behind every child of the screen it is dropped into.
    zIndex: 0,
  },
});

export default AuroraWaveBackground;
