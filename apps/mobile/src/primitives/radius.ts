/**
 * steadyself Design System - Border Radius
 *
 * Radius scale for rounded corners throughout the UI
 * Based on Figma design specifications
 */

// ============================================
// RADIUS SCALE
// ============================================
export const radius = {
  /** 12px - Smallest radius (soft, calm look) */
  sm: 12,

  /** 16px - Chips, pills, select fields, input (onboarding) */
  md: 16,

  /** 24px - Cards (all sizes) */
  lg: 24,

  /** 24px - Cards (alias for lg) */
  card: 24,

  /** 32px - Input fields (short and long) within the app */
  xl: 32,

  /** 999px - Full rounded shapes (icons, buttons, pills) */
  round: 999,

  /** 999px - Full rounded shapes (alias for round) */
  button: 999,
} as const;

// ============================================
// USAGE GUIDELINES
// ============================================
/**
 * Do:
 * - Use 12px as the smallest radius for a soft, calm look
 * - Apply larger radii (16-32px) to bigger surfaces like cards or modals
 * - Keep radius values consistent across components
 *
 * Don't:
 * - Don't go below 12px - it feels too sharp
 * - Don't mix too many radii on one screen
 * - Don't change radius between states
 */

export type Radius = typeof radius;
export type RadiusKey = keyof typeof radius;
