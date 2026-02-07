/**
 * SteadySelf Design System - Tile
 *
 * Selectable tile component for choices/options
 * Based on Figma design specifications
 */
import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { colors } from '../primitives/colors';
import { radius } from '../primitives/radius';
import { spacing } from '../primitives/spacing';
import { typography } from '../primitives/Typography';

// ============================================
// TILE TYPES
// ============================================
export interface TileProps {
  /** Tile text content */
  text: string;
  /** Whether the tile is selected */
  selected?: boolean;
  /** Press handler */
  onPress?: () => void;
  /** Disabled state */
  disabled?: boolean;
  /** Custom container style */
  style?: ViewStyle;
  /** Custom text style */
  textStyle?: TextStyle;
  /** Test ID for testing */
  testID?: string;
}

// ============================================
// TILE COMPONENT
// ============================================
export const Tile: React.FC<TileProps> = ({
  text,
  selected = false,
  onPress,
  disabled = false,
  style,
  textStyle,
  testID,
}) => {
  const getContainerStyle = (): ViewStyle => {
    const baseStyle: ViewStyle = {
      backgroundColor: colors.product.darkSurface, // #202020
      borderRadius: radius.md,
      padding: spacing.md,
      borderWidth: 2,
      minHeight: 72,
      justifyContent: 'center',
    };

    if (selected) {
      return {
        ...baseStyle,
        borderColor: colors.primary.purple, // Purple border when selected
      };
    }

    return {
      ...baseStyle,
      borderColor: colors.neutralDark[100], // Subtle border when default
    };
  };

  return (
    <TouchableOpacity
      style={[getContainerStyle(), style]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.8}
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={text}
    >
      <Text
        style={[
          styles.text,
          { opacity: disabled ? 0.5 : 1 },
          textStyle,
        ]}
      >
        {text}
      </Text>
    </TouchableOpacity>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  text: {
    fontSize: typography.fontSize.base,
    fontFamily: 'Rubik-Regular',
    lineHeight: typography.fontSize.base * 1.5,
    color: colors.text.primary,
  },
});

export default Tile;
