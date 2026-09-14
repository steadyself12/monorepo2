/**
 * Loading Screen Component
 *
 * Full-screen loading indicator shown during transitions
 * Matches the app splash screen with centered logo
 * Includes minimum display time to prevent visual flash
 */
import React, { useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { colors, Logo } from "../primitives";

export interface LoadingScreenProps {
  /** Background color */
  backgroundColor?: string;
  /** Minimum time to show loading screen in ms (prevents flash) */
  minimumDisplayTime?: number;
  /** Called when minimum display time has elapsed */
  onMinimumTimeElapsed?: () => void;
  /** Whether the actual loading is complete */
  isReady?: boolean;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  backgroundColor = colors.product.black,
  minimumDisplayTime = 1000, // Default 1 second minimum
  onMinimumTimeElapsed,
  isReady = false,
}) => {
  const [minimumTimeElapsed, setMinimumTimeElapsed] = useState(false);

  // Enforce minimum display time
  useEffect(() => {
    const timer = setTimeout(() => {
      setMinimumTimeElapsed(true);
      onMinimumTimeElapsed?.();
    }, minimumDisplayTime);

    return () => clearTimeout(timer);
  }, [minimumDisplayTime, onMinimumTimeElapsed]);

  // If both ready and minimum time elapsed, parent should hide this component
  // This component just renders the loading UI

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(200)}
      style={[styles.container, { backgroundColor }]}
    >
      <Logo size="xl" />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
  },
});

export default LoadingScreen;
