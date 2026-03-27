/**
 * SteadySelf Design System - Typography Component
 *
 * A primitive component for rendering text with design system typography.
 * Usage: <Typography variant="h1" color="primary">Hello</Typography>
 */
import React from "react";
import { Text, TextStyle, StyleProp } from "react-native";
import { colors } from "./colors";

// ============================================
// FONT FAMILIES
// ============================================
const fontFamily = {
  rubik: {
    regular: "Rubik-Regular",
    medium: "Rubik-Medium",
    semiBold: "Rubik-SemiBold",
    bold: "Rubik-Bold",
  },
  dmSerifDisplay: {
    regular: "DMSerifDisplay-Regular",
    italic: "DMSerifDisplay-Italic",
  },
  dmSerifText: {
    regular: "DMSerifText-Regular",
    italic: "DMSerifText-Italic",
  },
} as const;

// ============================================
// FONT SIZES
// ============================================
const fontSizes = {
  sm: 14,
  base: 16,
  lg: 18,
  h4: 24,
  h3: 28,
  h2: 32,
  h1: 36,
} as const;

// ============================================
// LINE HEIGHT MULTIPLIERS
// ============================================
const lineHeights = {
  tight: 1.2, // For headings
  normal: 1.5, // For body text
} as const;

// ============================================
// VARIANT DEFINITIONS
// ============================================
type Variant =
  | "h1"
  | "h1-italic"
  | "h2"
  | "h2-italic"
  | "h3"
  | "h4"
  | "body-lg"
  | "body-lg-semibold"
  | "body-large" // alias for body-lg
  | "body"
  | "body-default" // alias for body
  | "body-semibold"
  | "body-sm"
  | "body-sm-semibold"
  | "body-small" // alias for body-sm
  | "link";

const variantStyles: Record<Variant, TextStyle> = {
  h1: {
    fontFamily: fontFamily.dmSerifDisplay.regular,
    fontSize: fontSizes.h1,
    lineHeight: fontSizes.h1 * lineHeights.tight,
  },
  "h1-italic": {
    fontFamily: fontFamily.dmSerifDisplay.italic,
    fontSize: fontSizes.h1,
    lineHeight: fontSizes.h1 * lineHeights.tight,
    // Note: fontStyle: 'italic' removed - Android doesn't handle both fontFamily italic AND fontStyle italic well
    letterSpacing: fontSizes.h1 * 0.02,
  },
  h2: {
    fontFamily: fontFamily.dmSerifDisplay.regular,
    fontSize: fontSizes.h2,
    lineHeight: fontSizes.h2 * lineHeights.tight,
    fontStyle: "normal",
    fontWeight: "400",
  },
  "h2-italic": {
    fontFamily: fontFamily.dmSerifDisplay.italic,
    fontSize: fontSizes.h2,
    lineHeight: fontSizes.h2 * lineHeights.tight,
    // Note: fontStyle: 'italic' removed - Android doesn't handle both fontFamily italic AND fontStyle italic well
    letterSpacing: fontSizes.h2 * 0.02,
  },
  h3: {
    fontFamily: fontFamily.dmSerifText.regular,
    fontSize: fontSizes.h3,
    lineHeight: fontSizes.h3 * lineHeights.tight,
  },
  h4: {
    fontFamily: fontFamily.dmSerifText.regular,
    fontSize: fontSizes.h4,
    lineHeight: fontSizes.h4 * lineHeights.tight,
  },
  "body-lg": {
    fontFamily: fontFamily.rubik.regular,
    fontSize: fontSizes.lg,
    lineHeight: fontSizes.lg * lineHeights.normal,
  },
  "body-lg-semibold": {
    fontFamily: fontFamily.rubik.semiBold,
    fontSize: fontSizes.lg,
    lineHeight: fontSizes.lg * lineHeights.normal,
    fontWeight: "600",
  },
  "body-large": {
    fontFamily: fontFamily.rubik.regular,
    fontSize: fontSizes.lg,
    lineHeight: fontSizes.lg * lineHeights.normal,
  },
  body: {
    fontFamily: fontFamily.rubik.regular,
    fontSize: fontSizes.base,
    lineHeight: fontSizes.base * lineHeights.normal,
  },
  "body-default": {
    fontFamily: fontFamily.rubik.regular,
    fontSize: fontSizes.base,
    lineHeight: fontSizes.base * lineHeights.normal,
  },
  "body-semibold": {
    fontFamily: fontFamily.rubik.semiBold,
    fontSize: fontSizes.base,
    lineHeight: fontSizes.base * lineHeights.normal,
    fontWeight: "600",
  },
  "body-sm": {
    fontFamily: fontFamily.rubik.regular,
    fontSize: fontSizes.sm,
    lineHeight: fontSizes.sm * lineHeights.normal,
  },
  "body-sm-semibold": {
    fontFamily: fontFamily.rubik.semiBold,
    fontSize: fontSizes.sm,
    lineHeight: fontSizes.sm * lineHeights.normal,
    fontWeight: "600",
  },
  "body-small": {
    fontFamily: fontFamily.rubik.regular,
    fontSize: fontSizes.sm,
    lineHeight: fontSizes.sm * lineHeights.normal,
  },
  link: {
    fontFamily: fontFamily.rubik.bold,
    fontSize: fontSizes.sm,
    lineHeight: fontSizes.sm * lineHeights.normal,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
};

// ============================================
// COLOR DEFINITIONS
// ============================================
type ColorVariant =
  | "primary"
  | "secondary"
  | "tertiary"
  | "black"
  | "primaryDark"
  | "secondaryDark"
  | "tertiaryDark"
  | "accent"
  | "error"
  | "success";

const colorMap: Record<ColorVariant, string> = {
  primary: colors.text.primary,
  secondary: colors.text.secondary,
  tertiary: colors.text.tertiary,
  black: colors.text.black,
  primaryDark: colors.text.primaryDark,
  secondaryDark: colors.text.secondaryDark,
  tertiaryDark: colors.text.tertiaryDark,
  accent: colors.accent.purple,
  error: colors.semantic.error,
  success: colors.semantic.success,
};

// ============================================
// TYPES
// ============================================
export interface TypographyProps {
  /** Typography variant */
  variant?: Variant;
  /** Text color */
  color?: ColorVariant;
  /** Text alignment */
  align?: "left" | "center" | "right";
  /** Additional styles */
  style?: StyleProp<TextStyle>;
  /** Children */
  children: React.ReactNode;
  /** Number of lines (for truncation) */
  numberOfLines?: number;
}

// ============================================
// TYPOGRAPHY COMPONENT
// ============================================
export const Typography: React.FC<TypographyProps> = ({
  variant = "body",
  color = "primary",
  align,
  style,
  children,
  numberOfLines,
}) => {
  const variantStyle = variantStyles[variant];
  const textColor = colorMap[color];

  return (
    <Text
      style={[
        variantStyle,
        { color: textColor },
        align && { textAlign: align },
        style,
      ]}
      numberOfLines={numberOfLines}
    >
      {children}
    </Text>
  );
};

// ============================================
// LEGACY EXPORTS (for backwards compatibility)
// ============================================
export const typography = {
  fontFamily,
  fontSize: fontSizes,
  lineHeight: lineHeights,
  headings: {
    h1Regular: variantStyles["h1"],
    h1Italic: variantStyles["h1-italic"],
    h2Regular: variantStyles["h2"],
    h2Italic: variantStyles["h2-italic"],
    h3Regular: variantStyles["h3"],
    h4Regular: variantStyles["h4"],
  },
  body: {
    largeRegular: variantStyles["body-lg"],
    largeSemiBold: variantStyles["body-lg-semibold"],
    defaultRegular: variantStyles["body"],
    defaultSemiBold: variantStyles["body-semibold"],
    smallRegular: variantStyles["body-sm"],
    smallSemiBold: variantStyles["body-sm-semibold"],
    linkDefault: variantStyles["link"],
  },
} as const;

export default Typography;
