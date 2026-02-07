/**
 * SteadySelf Design System - Switch
 *
 * Toggle switch component for binary on/off states
 * Based on Figma design specifications
 */
import React from 'react';
import {
  TouchableOpacity,
  View,
  StyleSheet,
  ViewStyle,
  Animated,
} from 'react-native';
import { colors } from '../primitives/colors';

// ============================================
// SWITCH TYPES
// ============================================
export interface SwitchProps {
  /** Whether the switch is on */
  value: boolean;
  /** Called when the switch value changes */
  onValueChange: (value: boolean) => void;
  /** Disabled state */
  disabled?: boolean;
  /** Custom container style */
  style?: ViewStyle;
  /** Accessibility label */
  accessibilityLabel?: string;
  /** Test ID for testing */
  testID?: string;
}

// Switch dimensions from Figma
const SWITCH_WIDTH = 52;
const SWITCH_HEIGHT = 32;
const THUMB_SIZE = 28;
const THUMB_MARGIN = 2;

// ============================================
// SWITCH COMPONENT
// ============================================
export const Switch: React.FC<SwitchProps> = ({
  value,
  onValueChange,
  disabled = false,
  style,
  accessibilityLabel = 'Toggle switch',
  testID,
}) => {
  // Animation for thumb position
  const translateX = React.useRef(
    new Animated.Value(value ? SWITCH_WIDTH - THUMB_SIZE - THUMB_MARGIN * 2 : 0)
  ).current;

  React.useEffect(() => {
    Animated.spring(translateX, {
      toValue: value ? SWITCH_WIDTH - THUMB_SIZE - THUMB_MARGIN * 2 : 0,
      useNativeDriver: true,
      friction: 8,
      tension: 100,
    }).start();
  }, [value, translateX]);

  const handlePress = () => {
    if (!disabled) {
      onValueChange(!value);
    }
  };

  // Track background color
  const trackColor = value
    ? colors.product.white // Selected: white
    : colors.neutralDark[100]; // Unselected: dark gray

  // Thumb color
  const thumbColor = value
    ? colors.product.black // Selected: black thumb
    : colors.neutralLight[500]; // Unselected: gray thumb

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={handlePress}
      disabled={disabled}
      style={[styles.container, style]}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      testID={testID}
    >
      <View
        style={[
          styles.track,
          {
            backgroundColor: trackColor,
            opacity: disabled ? 0.5 : 1,
          },
        ]}
      >
        <Animated.View
          style={[
            styles.thumb,
            {
              backgroundColor: thumbColor,
              transform: [{ translateX }],
            },
          ]}
        />
      </View>
    </TouchableOpacity>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  container: {
    width: SWITCH_WIDTH,
    height: SWITCH_HEIGHT,
  },
  track: {
    width: SWITCH_WIDTH,
    height: SWITCH_HEIGHT,
    borderRadius: SWITCH_HEIGHT / 2,
    padding: THUMB_MARGIN,
    justifyContent: 'center',
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
  },
});

export default Switch;
