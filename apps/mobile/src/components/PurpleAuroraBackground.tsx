/**
 * GreenAuroraBackground
 *
 * Full-screen background for the affirmations practice (everything after
 * "Begin"). BLACK is the main colour — an aurora-green light rises from the
 * BOTTOM of the screen and fades out well before the top, so affirmation words
 * float directly on it with no card behind them and keep their contrast.
 *
 * The green is `colors.secondary.green` (#3DC754), which the design system
 * already designates for affirmations ("taken from the logo's green so the
 * exercise ties back to the brand mark") — so this reads as the same exercise,
 * not a new theme. It replaces PurpleGradientBackground on this screen only;
 * every other screen keeps the purple.
 *
 * Built from four stacked layers rather than one gradient, because a single
 * radial glow reads as a symmetrical spotlight — the aurora feel comes from the
 * asymmetry:
 *  - LAYER 1 base: true black, the dominant colour of the screen.
 *  - LAYER 2 rise: a wide, shallow ellipse hung off the bottom edge — the
 *    ambient wash of light coming up from below.
 *  - LAYER 3 core: a tighter, brighter ellipse at the very bottom, in a lighter
 *    green, so the light has a hot centre where it meets the edge instead of
 *    being uniformly dim.
 *  - LAYERS 4/5 drift: two faint, off-centre glows at different heights (one
 *    low-left, one higher-right). These are what stop it looking like a
 *    spotlight; they're deliberately very low opacity.
 *
 * Drawn with react-native-svg, NOT expo-linear-gradient: that native module
 * isn't linked in this build and rendering it would crash (see
 * PurpleGradientBackground). Static by design, matching the component it
 * replaces — the affirmation text and its transitions carry the motion here, and
 * the Skia-based AuroraWaveBackground exists if this ever needs to actually
 * drift.
 *
 * Positioned absolutely: drop it in as the first child of a <Screen>.
 */
import React from "react";
import { StyleSheet } from "react-native";
import Svg, { Defs, RadialGradient, Stop, Rect, Ellipse } from "react-native-svg";
import { colors } from "../primitives";

// The affirmations green, plus a lighter tint for the hot core where the light
// meets the bottom edge. Kept in one place so the whole glow shifts together.
const GREEN = colors.secondary.green; // #3DC754
const GREEN_BRIGHT = "#6FE58C";

export const GreenAuroraBackground: React.FC = () => (
  <Svg
    width="100%"
    height="100%"
    viewBox="0 0 100 100"
    preserveAspectRatio="xMidYMid slice"
    style={styles.fill}
  >
    <Defs>
      {/* Each gradient fades to fully transparent so the black base shows
          through and the layers add light rather than painting over it. */}
      <RadialGradient id="greenAuroraRise" cx="50%" cy="50%" r="50%">
        <Stop offset="0%" stopColor={GREEN} stopOpacity="0.34" />
        <Stop offset="45%" stopColor={GREEN} stopOpacity="0.15" />
        <Stop offset="75%" stopColor="#14512A" stopOpacity="0.06" />
        <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
      </RadialGradient>

      <RadialGradient id="greenAuroraCore" cx="50%" cy="50%" r="50%">
        <Stop offset="0%" stopColor={GREEN_BRIGHT} stopOpacity="0.40" />
        <Stop offset="40%" stopColor={GREEN} stopOpacity="0.22" />
        <Stop offset="100%" stopColor={GREEN} stopOpacity="0" />
      </RadialGradient>

      <RadialGradient id="greenAuroraDriftLow" cx="50%" cy="50%" r="50%">
        <Stop offset="0%" stopColor={GREEN} stopOpacity="0.16" />
        <Stop offset="100%" stopColor={GREEN} stopOpacity="0" />
      </RadialGradient>

      <RadialGradient id="greenAuroraDriftHigh" cx="50%" cy="50%" r="50%">
        <Stop offset="0%" stopColor={GREEN} stopOpacity="0.09" />
        <Stop offset="100%" stopColor={GREEN} stopOpacity="0" />
      </RadialGradient>
    </Defs>

    {/* 1. Black base — the main colour. */}
    <Rect width="100" height="100" fill="#000000" />

    {/* 2. Ambient rise: wide and shallow, centre pushed just past the bottom
           edge so only its upper half is on screen and the light appears to
           come from below the frame. */}
    <Ellipse cx="50" cy="104" rx="82" ry="54" fill="url(#greenAuroraRise)" />

    {/* 4/5. Off-centre drifts, under the core so the core stays the brightest
            point. Different heights and sizes = no mirror symmetry.
            NOTE the x positions: with a 100x100 viewBox and "xMidYMid slice",
            a tall phone crops to roughly x 27..73, so glows placed near the
            viewBox edges would be almost entirely off-screen. These sit inside
            the visible band on purpose. */}
    <Ellipse cx="33" cy="88" rx="34" ry="30" fill="url(#greenAuroraDriftLow)" />
    <Ellipse cx="70" cy="74" rx="28" ry="26" fill="url(#greenAuroraDriftHigh)" />

    {/* 3. Hot core at the bottom edge, drawn last so it reads as the source. */}
    <Ellipse cx="50" cy="101" rx="46" ry="27" fill="url(#greenAuroraCore)" />
  </Svg>
);

const styles = StyleSheet.create({
  fill: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 0,
  },
});

export default GreenAuroraBackground;
