/**
 * SteadySelf Design System - Badge
 *
 * Badge component with outlined and tinted variants
 * Based on Figma design specifications
 */
import React from 'react';
import { View, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { colors } from '../primitives/colors';
import { radius } from '../primitives/radius';
import { spacing } from '../primitives/spacing';
import { typography } from '../primitives/Typography';

// ============================================
// BADGE TYPES
// ============================================
export type BadgeVariant = 'outlined' | 'tinted';

export interface BadgeProps {
  /** Badge text label */
  label: string;
  /** Badge variant */
  variant?: BadgeVariant;
  /** Custom container style */
  style?: ViewStyle;
  /** Custom label style */
  labelStyle?: TextStyle;
  /** Test ID for testing */
  testID?: string;
}

// ============================================
// BADGE COMPONENT
// ============================================
export const Badge: React.FC<BadgeProps> = ({
  label,
  variant = 'outlined',
  style,
  labelStyle,
  testID,
}) => {
  const getContainerStyle = (): ViewStyle => {
    switch (variant) {
      case 'outlined':
        // Used on tinted or colored backgrounds (like cards)
        return {
          backgroundColor: 'rgba(73, 163, 255, 0.08)', // base/tints/blue-08
          borderRadius: radius.md,
          paddingHorizontal: spacing.sm,
          paddingVertical: spacing.xs,
        };
      case 'tinted':
        // Used on dark backgrounds
        return {
          backgroundColor: colors.neutralDark[100], // #2E2E2D
          borderWidth: 2,
          borderColor: colors.neutralLight[200], // #D7D8E0
          borderRadius: radius.md,
          paddingHorizontal: 14,
          paddingVertical: spacing.xs,
        };
      default:
        return {};
    }
  };

  const getTextColor = (): string => {
    switch (variant) {
      case 'outlined':
        return colors.text.primary; // #F6F3F0
      case 'tinted':
        return colors.text.secondary; // #BDB8B5
      default:
        return colors.text.primary;
    }
  };

  return (
    <View
      style={[styles.container, getContainerStyle(), style]}
      testID={testID}
      accessibilityRole="text"
    >
      <Text style={[styles.label, { color: getTextColor() }, labelStyle]}>
        {label}
      </Text>
    </View>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    overflow: 'hidden',
  },
  label: {
    fontSize: typography.fontSize.base,
    fontFamily: 'Rubik-Regular',
    lineHeight: typography.fontSize.base * 1.5,
  },
});

export default Badge;
