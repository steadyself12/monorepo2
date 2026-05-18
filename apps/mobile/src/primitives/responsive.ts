/**
 * steadyself Design System - Responsive Utilities
 *
 * Provides consistent scaling across all device sizes.
 * Uses iPhone 14 Pro (393 x 852) as the base design reference.
 */
import { Dimensions, Platform, PixelRatio } from "react-native";

// ============================================
// BASE DESIGN DIMENSIONS (iPhone 14 Pro)
// ============================================
const BASE_WIDTH = 393;
const BASE_HEIGHT = 852;

// ============================================
// SCREEN DIMENSIONS (updates on rotation)
// ============================================
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

// ============================================
// SCALING FACTORS
// ============================================
// Width scale factor - for horizontal sizing
const widthScale = SCREEN_WIDTH / BASE_WIDTH;

// Height scale factor - for vertical sizing
const heightScale = SCREEN_HEIGHT / BASE_HEIGHT;

// Average scale - for elements that should scale proportionally
const averageScale = (widthScale + heightScale) / 2;

// Font scale - accounts for device accessibility settings
const fontScale = PixelRatio.getFontScale();

// ============================================
// SCALING FUNCTIONS
// ============================================

/**
 * Scale a value based on screen width
 * Use for: horizontal padding, margins, widths
 */
export const scaleWidth = (size: number): number => {
  return Math.round(size * widthScale);
};

/**
 * Scale a value based on screen height
 * Use for: vertical padding, margins, heights
 */
export const scaleHeight = (size: number): number => {
  return Math.round(size * heightScale);
};

/**
 * Scale a value proportionally (average of width and height scale)
 * Use for: icons, orbs, elements that should maintain aspect ratio
 */
export const scale = (size: number): number => {
  return Math.round(size * averageScale);
};

/**
 * Scale font size with bounds to prevent extreme sizes
 * Respects device accessibility font scale settings
 */
export const scaleFont = (size: number): number => {
  const scaled = size * widthScale;
  // Clamp to reasonable bounds (80% to 130% of original)
  const minSize = size * 0.8;
  const maxSize = size * 1.3;
  return Math.round(Math.min(Math.max(scaled, minSize), maxSize));
};

/**
 * Moderate scaling - less aggressive for subtle adjustments
 * Use for: spacing that shouldn't vary too much between devices
 */
export const moderateScale = (size: number, factor: number = 0.5): number => {
  return Math.round(size + (scale(size) - size) * factor);
};

/**
 * Scale vertically with bounds to prevent extreme values
 * Use for: spacing that needs to adapt but not too drastically
 */
export const scaleVertical = (
  size: number,
  minRatio: number = 0.7,
  maxRatio: number = 1.4,
): number => {
  const scaled = size * heightScale;
  return Math.round(
    Math.min(Math.max(scaled, size * minRatio), size * maxRatio),
  );
};

// ============================================
// RESPONSIVE VALUES
// ============================================

/**
 * Responsive spacing values
 * Automatically scaled based on screen size
 */
export const responsiveSpacing = {
  xxs: scaleWidth(4),
  xs: scaleWidth(8),
  sm: scaleWidth(12),
  md: scaleWidth(16),
  default: scaleWidth(20),
  lg: scaleWidth(24),
  xl: scaleWidth(32),
  xxl: scaleWidth(48),
} as const;

/**
 * Get responsive orb size based on screen dimensions
 * Returns a size that works well across all devices
 *
 * The orb "size" is the container/canvas size, not the visible orb.
 * Visible orb is roughly size * 0.64 (orbRadius * 2)
 */
export const getResponsiveOrbSize = (): number => {
  // Base size on screen width - orb should be prominent
  // iPhone 15 (393px) -> ~400px (same as original "lg")
  // iPhone 17 Max (~430px) -> ~440px
  // Small phones (~360px) -> ~370px
  const idealSize = SCREEN_WIDTH * 1.02;
  const minSize = 350;
  const maxSize = 500;
  return Math.round(Math.min(Math.max(idealSize, minSize), maxSize));
};

/**
 * Calculate available content height (accounting for typical UI elements)
 * Useful for determining how much space is available for flexible content
 */
export const getContentHeight = (
  headerHeight: number = 60,
  footerHeight: number = 100,
  safeAreaTop: number = 0,
  safeAreaBottom: number = 0,
): number => {
  return (
    SCREEN_HEIGHT - headerHeight - footerHeight - safeAreaTop - safeAreaBottom
  );
};

// ============================================
// DEVICE INFO
// ============================================
export const screen = {
  width: SCREEN_WIDTH,
  height: SCREEN_HEIGHT,
  isSmallDevice: SCREEN_WIDTH < 375,
  isMediumDevice: SCREEN_WIDTH >= 375 && SCREEN_WIDTH < 414,
  isLargeDevice: SCREEN_WIDTH >= 414,
  isShortDevice: SCREEN_HEIGHT < 700,
  isTallDevice: SCREEN_HEIGHT >= 850,
  aspectRatio: SCREEN_HEIGHT / SCREEN_WIDTH,
  isAndroid: Platform.OS === "android",
  isIOS: Platform.OS === "ios",
} as const;

// ============================================
// BREAKPOINT HELPERS
// ============================================

/**
 * Select a value based on screen size breakpoints
 */
export const selectByWidth = <T>(options: {
  small: T;
  medium?: T;
  large?: T;
}): T => {
  if (screen.isLargeDevice && options.large !== undefined) {
    return options.large;
  }
  if (screen.isMediumDevice && options.medium !== undefined) {
    return options.medium;
  }
  return options.small;
};

/**
 * Select a value based on screen height breakpoints
 */
export const selectByHeight = <T>(options: {
  short: T;
  medium?: T;
  tall?: T;
}): T => {
  if (screen.isTallDevice && options.tall !== undefined) {
    return options.tall;
  }
  if (
    !screen.isShortDevice &&
    !screen.isTallDevice &&
    options.medium !== undefined
  ) {
    return options.medium;
  }
  return options.short;
};

// ============================================
// EXPORTS
// ============================================
export default {
  scaleWidth,
  scaleHeight,
  scale,
  scaleFont,
  moderateScale,
  scaleVertical,
  responsiveSpacing,
  getResponsiveOrbSize,
  getContentHeight,
  screen,
  selectByWidth,
  selectByHeight,
};
