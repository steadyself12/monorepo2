/**
 * steadyself Design System - Button
 *
 * Button component with filled, outlined, and ghost variants
 * Based on Figma design specifications
 */
import React from 'react';
import {
  TouchableOpacity,
  Text,
  View,
  StyleSheet,
  ViewStyle,
  TextStyle,
  ActivityIndicator,
} from 'react-native';
import { colors } from '../primitives/colors';
import { radius } from '../primitives/radius';
import { spacing } from '../primitives/spacing';
import { typography } from '../primitives/Typography';

// Conditional import (mirrors Card.tsx) so the build still works if
// expo-linear-gradient isn't installed. It IS a dependency, so the gradient
// path is active; the View fallback simply renders no fill.
let LinearGradient: any;
try {
  LinearGradient = require('expo-linear-gradient').LinearGradient;
} catch {
  LinearGradient = require('react-native').View;
}

/** Optional gradient fill for the filled variant. When provided (and the
 *  button isn't disabled/loading), the fill is a linear gradient instead of a
 *  solid backgroundColor — used to match a screen's color design (e.g. the
 *  amber journalling gradient on "View my jar"). */
export interface ButtonGradient {
  colors: string[];
  start?: { x: number; y: number };
  end?: { x: number; y: number };
}

// ============================================
// BUTTON TYPES
// ============================================
export type ButtonVariant = 'filled' | 'outlined' | 'ghost';
export type ButtonSize = 'small' | 'medium' | 'large';

export interface ButtonProps {
  /** Button text label */
  label: string;
  /** Button variant */
  variant?: ButtonVariant;
  /** Button size */
  size?: ButtonSize;
  /** Disabled state */
  disabled?: boolean;
  /** Loading state */
  loading?: boolean;
  /** Icon to show on the left */
  iconLeft?: React.ReactNode;
  /** Icon to show on the right */
  iconRight?: React.ReactNode;
  /** Full width button */
  fullWidth?: boolean;
  /** Press handler */
  onPress?: () => void;
  /** Custom container style */
  style?: ViewStyle;
  /** Custom label style */
  labelStyle?: TextStyle;
  /** Gradient fill for the filled variant (overrides backgroundColor). */
  gradient?: ButtonGradient;
  /** Test ID for testing */
  testID?: string;
}

// ============================================
// SIZE CONFIGURATIONS
// ============================================
const sizeConfig = {
  small: {
    height: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minWidth: 100,
  },
  medium: {
    height: 52,
    paddingHorizontal: spacing.default,
    paddingVertical: spacing.md,
    minWidth: 150,
  },
  large: {
    height: 60,
    paddingHorizontal: spacing.default,
    paddingVertical: spacing.md,
    minWidth: 332,
  },
};

// ============================================
// BUTTON COMPONENT
// ============================================
export const Button: React.FC<ButtonProps> = ({
  label,
  variant = 'filled',
  size = 'large',
  disabled = false,
  loading = false,
  iconLeft,
  iconRight,
  fullWidth = false,
  onPress,
  style,
  labelStyle,
  gradient,
  testID,
}) => {
  const isDisabled = disabled || loading;
  // A gradient fill only applies to the filled variant, and only when the
  // button is actionable (disabled/loading keep the muted solid style so the
  // state still reads).
  const useGradientFill =
    variant === 'filled' && !!gradient && !isDisabled;

  // Get variant-specific styles
  const getContainerStyle = (): ViewStyle => {
    const baseStyle: ViewStyle = {
      height: sizeConfig[size].height,
      paddingHorizontal: sizeConfig[size].paddingHorizontal,
      paddingVertical: sizeConfig[size].paddingVertical,
      minWidth: fullWidth ? undefined : sizeConfig[size].minWidth,
      width: fullWidth ? '100%' : undefined,
      borderRadius: radius.round,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
    };

    switch (variant) {
      case 'filled':
        return {
          ...baseStyle,
          backgroundColor: isDisabled
            ? colors.neutralDark[100]
            : colors.background.button,
          opacity: isDisabled && !disabled ? 0.7 : 1,
        };
      case 'outlined':
        return {
          ...baseStyle,
          backgroundColor: colors.button.secondary,
          borderWidth: 2,
          borderColor: colors.text.primary,
        };
      case 'ghost':
        return {
          ...baseStyle,
          backgroundColor: 'transparent',
        };
      default:
        return baseStyle;
    }
  };

  // Get text color based on variant and state
  const getTextColor = (): string => {
    if (variant === 'filled') {
      return isDisabled ? colors.text.primary : colors.text.black;
    }
    if (variant === 'ghost') {
      return colors.text.secondary;
    }
    return colors.text.primary;
  };

  // Get text opacity for disabled state
  const getTextOpacity = (): number => {
    if (disabled && variant === 'filled') {
      return 0.2;
    }
    return 1;
  };

  // Get font weight based on variant
  const getFontWeight = (): TextStyle['fontWeight'] => {
    return variant === 'filled' ? '600' : '400';
  };

  const textStyle: TextStyle = {
    ...typography.body.defaultRegular,
    color: getTextColor(),
    opacity: getTextOpacity(),
    fontWeight: getFontWeight(),
    fontFamily: variant === 'filled' ? 'Rubik-SemiBold' : 'Rubik-Regular',
  };

  const containerStyle = getContainerStyle();
  // When a gradient fill is used, drop the solid backgroundColor (the
  // LinearGradient fills the button) and clip it to the rounded corners.
  const finalContainerStyle = useGradientFill
    ? {
        ...containerStyle,
        backgroundColor: 'transparent',
        overflow: 'hidden' as const,
      }
    : containerStyle;

  return (
    <TouchableOpacity
      style={[finalContainerStyle, style]}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.7}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
    >
      {useGradientFill && gradient && (
        <LinearGradient
          colors={gradient.colors}
          start={gradient.start ?? { x: 0, y: 0 }}
          end={gradient.end ?? { x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}
      {loading ? (
        <ActivityIndicator
          color={variant === 'filled' ? colors.text.black : colors.text.primary}
          size="small"
        />
      ) : (
        <>
          {iconLeft && <View style={styles.iconContainer}>{iconLeft}</View>}
          <Text style={[textStyle, labelStyle]}>{label}</Text>
          {iconRight && <View style={styles.iconContainer}>{iconRight}</View>}
        </>
      )}
    </TouchableOpacity>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  iconContainer: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default Button;
