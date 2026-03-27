/**
 * Screen Transition Component
 *
 * Wraps screens to provide smooth fade-in/fade-out transitions
 * Uses react-native-reanimated for performance
 */
import React, { useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  runOnJS,
} from "react-native-reanimated";
import { colors } from "../primitives";

export interface ScreenTransitionProps {
  /** Unique key for the screen (triggers transition on change) */
  screenKey: string;
  /** The screen content to render */
  children: React.ReactNode;
  /** Duration of fade transition in ms */
  duration?: number;
  /** Background color during transition */
  backgroundColor?: string;
}

export const ScreenTransition: React.FC<ScreenTransitionProps> = ({
  screenKey,
  children,
  duration = 250,
  backgroundColor = colors.product.black,
}) => {
  const opacity = useSharedValue(1);
  const [currentChildren, setCurrentChildren] = useState(children);
  const [currentKey, setCurrentKey] = useState(screenKey);

  useEffect(() => {
    if (screenKey !== currentKey) {
      // Fade out
      opacity.value = withTiming(
        0,
        {
          duration: duration / 2,
          easing: Easing.out(Easing.ease),
        },
        (finished) => {
          if (finished) {
            // Update content and fade in
            runOnJS(setCurrentChildren)(children);
            runOnJS(setCurrentKey)(screenKey);
            opacity.value = withTiming(1, {
              duration: duration / 2,
              easing: Easing.in(Easing.ease),
            });
          }
        },
      );
    } else {
      // Same screen, just update children
      setCurrentChildren(children);
    }
  }, [screenKey, children, currentKey, duration]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[styles.container, { backgroundColor }, animatedStyle]}
    >
      {currentChildren}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

export default ScreenTransition;
