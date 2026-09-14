/**
 * steadyself Design System - Checkbox
 *
 * Checkbox component for multiple selections or options
 * Based on Figma design specifications
 */
import React from 'react';
import {
  TouchableOpacity,
  View,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { colors } from '../primitives/colors';
import { CheckIcon } from '../primitives';

// ============================================
// CHECKBOX TYPES
// ============================================
export type CheckboxState = 'selected' | 'unselected' | 'error';

export interface CheckboxProps {
  /** Whether the checkbox is checked */
  checked: boolean;
  /** Called when the checkbox value changes */
  onCheckedChange: (checked: boolean) => void;
  /** Error state */
  error?: boolean;
  /** Disabled state */
  disabled?: boolean;
  /** Custom container style */
  style?: ViewStyle;
  /** Accessibility label */
  accessibilityLabel?: string;
  /** Test ID for testing */
  testID?: string;
}

// Checkbox dimensions from Figma
const CHECKBOX_SIZE = 24;
const BORDER_WIDTH = 2;

// ============================================
// CHECKBOX COMPONENT
// ============================================
export const Checkbox: React.FC<CheckboxProps> = ({
  checked,
  onCheckedChange,
  error = false,
  disabled = false,
  style,
  accessibilityLabel = 'Checkbox',
  testID,
}) => {
  const handlePress = () => {
    if (!disabled) {
      onCheckedChange(!checked);
    }
  };

  // Determine current visual state
  const getState = (): CheckboxState => {
    if (error && !checked) return 'error';
    if (checked) return 'selected';
    return 'unselected';
  };

  const state = getState();

  // Get border color based on state
  const getBorderColor = (): string => {
    switch (state) {
      case 'selected':
        return colors.product.white; // White border when selected
      case 'error':
        return colors.semantic.errorBright; // Red border on error
      case 'unselected':
      default:
        return colors.product.white; // White border unselected
    }
  };

  // Get background color based on state
  const getBackgroundColor = (): string => {
    if (checked) {
      return colors.product.white; // White fill when checked
    }
    return 'transparent'; // Transparent when unchecked
  };

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={handlePress}
      disabled={disabled}
      style={[styles.container, style]}
      accessibilityRole="checkbox"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked, disabled }}
      testID={testID}
    >
      <View
        style={[
          styles.checkbox,
          {
            borderColor: getBorderColor(),
            backgroundColor: getBackgroundColor(),
            opacity: disabled ? 0.5 : 1,
          },
        ]}
      >
        {checked && (
          <CheckIcon
            size={16}
            color={colors.product.black}
          />
        )}
      </View>
    </TouchableOpacity>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  container: {
    width: CHECKBOX_SIZE,
    height: CHECKBOX_SIZE,
  },
  checkbox: {
    width: CHECKBOX_SIZE,
    height: CHECKBOX_SIZE,
    borderWidth: BORDER_WIDTH,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default Checkbox;
