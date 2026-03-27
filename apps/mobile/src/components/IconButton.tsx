/**
 * SteadySelf Design System - IconButton
 *
 * Icon button component with filled, outlined, and ghost variants
 * Based on Figma design specifications
 */
import React from "react";
import { TouchableOpacity, View, StyleSheet, ViewStyle } from "react-native";
import { colors } from "../primitives/colors";
import { radius } from "../primitives/radius";
import { spacing } from "../primitives/spacing";

// ============================================
// ICON BUTTON TYPES
// ============================================
export type IconButtonVariant = "filled" | "outlined" | "ghost";
export type IconButtonSize = "small" | "medium" | "large";

export interface IconButtonProps {
  /** Icon to display (required) */
  icon: React.ReactNode;
  /** Button variant */
  variant?: IconButtonVariant;
  /** Button size */
  size?: IconButtonSize;
  /** Disabled state */
  disabled?: boolean;
  /** Press handler */
  onPress?: () => void;
  /** Custom container style */
  style?: ViewStyle;
  /** Accessibility label (required for icon-only buttons) */
  accessibilityLabel: string;
  /** Test ID for testing */
  testID?: string;
}

// ============================================
// SIZE CONFIGURATIONS
// ============================================
const sizeConfig = {
  small: {
    containerSize: 48, // Minimum 48px for accessibility
    iconSize: 24,
    padding: spacing.sm,
  },
  medium: {
    containerSize: 48,
    iconSize: 24,
    padding: spacing.sm,
  },
  large: {
    containerSize: 56,
    iconSize: 32,
    padding: spacing.sm,
  },
};

// ============================================
// ICON BUTTON COMPONENT
// ============================================
export const IconButton: React.FC<IconButtonProps> = ({
  icon,
  variant = "filled",
  size = "large",
  disabled = false,
  onPress,
  style,
  accessibilityLabel,
  testID,
}) => {
  // Get variant-specific styles
  const getContainerStyle = (): ViewStyle => {
    const { containerSize, padding } = sizeConfig[size];

    const baseStyle: ViewStyle = {
      width: containerSize,
      height: containerSize,
      borderRadius: radius.round,
      padding,
      alignItems: "center",
      justifyContent: "center",
    };

    switch (variant) {
      case "filled":
        return {
          ...baseStyle,
          backgroundColor: colors.background.button,
          opacity: disabled ? 0.4 : 1,
        };
      case "outlined":
        return {
          ...baseStyle,
          backgroundColor: "transparent",
          borderWidth: 1,
          borderColor: colors.icon.white,
          opacity: disabled ? 0.4 : 1,
        };
      case "ghost":
        return {
          ...baseStyle,
          backgroundColor: "transparent",
          opacity: disabled ? 0.4 : 1,
        };
      default:
        return baseStyle;
    }
  };

  // Get icon color based on variant
  const getIconColor = (): string => {
    if (variant === "filled") {
      return colors.text.black; // #101010
    }
    return colors.text.primary; // #F6F3F0
  };

  // Clone the icon with proper size and color
  const renderIcon = () => {
    const { iconSize } = sizeConfig[size];
    const iconColor = getIconColor();

    // If the icon is a valid React element, clone it with new props
    if (React.isValidElement(icon)) {
      const iconElement = icon as React.ReactElement<{
        size?: number;
        color?: string;
      }>;
      // Preserve the icon's existing color if provided, otherwise use variant color
      const finalColor = iconElement.props.color || iconColor;
      return React.cloneElement(iconElement, {
        size: iconSize,
        color: finalColor,
      });
    }

    return icon;
  };

  return (
    <TouchableOpacity
      style={[getContainerStyle(), style]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.8}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
    >
      <View style={styles.iconContainer}>{renderIcon()}</View>
    </TouchableOpacity>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  iconContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
});

export default IconButton;
