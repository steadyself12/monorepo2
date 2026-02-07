/**
 * SteadySelf Design System - Spacing
 *
 * Global spacing scale for padding, gaps, and margins
 * Based on Figma design specifications
 */

// ============================================
// SPACING SCALE
// ============================================
export const spacing = {
  /** 4px - Tiny padding, icon spacing, text gaps */
  xxs: 4,

  /** 8px - Small padding, spacing between form fields */
  xs: 8,

  /** 12px - Minor container padding, card content spacing */
  sm: 12,

  /** 16px - Standard spacing */
  md: 16,

  /** 20px - Default padding/margin, standard gaps */
  default: 20,

  /** 24px - Grouping elements, sections in lists */
  lg: 24,

  /** 32px - Section spacing, large grouping */
  xl: 32,

  /** 40px - Major separation, full-screen padding */
  xxl: 40,
} as const;

// ============================================
// USAGE GUIDELINES
// ============================================
/**
 * Do:
 * - Stick to the scale to maintain rhythm and consistency
 * - Combine multiples of tokens if needed (e.g., 16px + 24px = 40px)
 * - Use the same tokens for vertical and horizontal spacing
 *
 * Don't:
 * - Don't use arbitrary values outside the scale
 * - Don't mix spacing inconsistently between similar components
 */

export type Spacing = typeof spacing;
export type SpacingKey = keyof typeof spacing;
