/**
 * SteadySelf Design System - Button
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
  testID,
}) => {
  const isDisabled = disabled || loading;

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

  return (
    <TouchableOpacity
      style={[getContainerStyle(), style]}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.7}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
    >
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
