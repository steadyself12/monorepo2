/**
 * PurpleGradientBackground
 *
 * Full-screen calm gradient that mixes purple and black — a soft purple glow
 * fading out to black at the edges, so content (affirmation words) can float
 * directly on it with no card behind it.
 *
 * Drawn with react-native-svg because expo-linear-gradient's native module
 * isn't linked in this build (rendering <LinearGradient> from expo would
 * crash). Positioned absolutely so it sits behind a screen's content — drop
 * it in as the first child of a <Screen>.
 */
import React from "react";
import { StyleSheet } from "react-native";
import Svg, { Defs, RadialGradient, Stop, Rect } from "react-native-svg";

export const PurpleGradientBackground: React.FC = () => (
  <Svg
    width="100%"
    height="100%"
    viewBox="0 0 100 100"
    preserveAspectRatio="xMidYMid slice"
    style={styles.fill}
  >
    <Defs>
      <RadialGradient
        id="purpleGradientBackground"
        cx="50%"
        cy="46%"
        r="78%"
      >
        <Stop offset="0%" stopColor="#4A34A0" />
        <Stop offset="45%" stopColor="#2A1B5E" />
        <Stop offset="80%" stopColor="#120C26" />
        <Stop offset="100%" stopColor="#000000" />
      </RadialGradient>
    </Defs>
    <Rect width="100" height="100" fill="url(#purpleGradientBackground)" />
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

export default PurpleGradientBackground;