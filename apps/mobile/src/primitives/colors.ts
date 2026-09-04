/**
 * steadyself Design System - Colors
 *
 * Primary colors, gradients, neutrals, and semantic colors
 * Based on Figma design specifications
 */

export const colors = {
  // ============================================
  // PRIMARY COLORS
  // ============================================
  primary: {
    /** Primary purple - used for Samsara, effortless and the affirmation
     *  exercise */
    purple: '#5E47E2',
    /** Primary blue - used for managing anxiety */
    blue: '#3077FD',
  },

  // ============================================
  // SECONDARY COLORS
  // ============================================
  secondary: {
    /** Deep violet - used for Samsara, effortless and affirmations */
    deepViolet: '#5239B8',
    /** Amber - used for journalling */
    amber: '#F4A528',
    /** Green - used for Mindfulness sounds (formerly the Confidence garden,
     *  and guided meditation before that). Taken from the logo's green. */
    green: '#3DC754',
    /** Sunrise beige - used for accents on orb glow and light aspects of theme */
    sunriseBeige: '#E8C8A0',
  },

  // ============================================
  // GRADIENT COLORS (Type A)
  // ============================================
  gradientA: {
    /** Gradient A purple - for Samsara, effortless and affirmations */
    purple: {
      start: '#5239B8',
      end: '#9179FF',
    },
    /** Gradient A blue - for breathing exercises */
    blue: {
      start: '#3A80FF',
      end: '#6AA4FF',
    },
    /** Gradient A orange - for reframe and refocus */
    orange: {
      start: '#ED9800',
      end: '#FFCB66',
    },
    /** Gradient A amber - for mood journalling */
    amber: {
      start: '#F4A528',
      end: '#FFD280',
    },
    /** Gradient A green - for Mindfulness sounds */
    green: {
      start: '#2E9E48',
      end: '#6FE58C',
    },
  },

  // ============================================
  // GRADIENT COLORS (Type B)
  // ============================================
  gradientB: {
    /** Gradient B blue - for breathing exercises */
    blue: {
      start: '#5E85FF',
      end: '#85A3FF',
    },
    /** Gradient B purple - for Samsara, effortless and affirmations */
    purple: {
      start: '#6A47FF',
      end: '#9A7FFF',
    },
    /** Gradient B beige - for reframes and reviews */
    beige: {
      start: '#E5D4B8',
      end: '#F0E8DC',
    },
    /** Gradient B amber - for mood journalling */
    amber: {
      start: '#E8A032',
      end: '#FFD280',
    },
  },

  // ============================================
  // GRADIENT ORB (Samsara Orb)
  // ============================================
  gradientOrb: {
    /** Circle No.1 @ 40% - orb inner glow */
    circle1: '#9BEBBC',
    /** Circle No.2 @ 25% - second layer */
    circle2: {
      start: 'rgba(190, 119, 0, 0.7)',
      mid: 'rgba(0, 0, 0, 0.87)',
    },
    /** Circle No.3 @ 100% - outer layer */
    circle3: {
      start: 'rgba(0, 0, 0, 0.8)',
      mid: 'rgba(0, 0, 0, 0.41)',
    },
  },

  // ============================================
  // NEUTRALS - LIGHT
  // ============================================
  neutralLight: {
    /** Neutral light 100 - for high emphasis (buttons, text, icons on dark bg) */
    100: '#E9E9E9',
    /** Neutral light 200 - for medium emphasis (secondary text, icons) */
    200: '#D4D4D4',
    /** Neutral light 300 - for label styles, switches, subtle surfaces */
    300: '#BFBFBF',
    /** Neutral light 400 - for disabled text, outlines, controls */
    400: '#AAAAAA',
    /** Neutral light 500 - for soft backgrounds (disabled fills or placeholders) */
    500: '#959595',
  },

  // ============================================
  // NEUTRALS - DARK
  // ============================================
  neutralDark: {
    /** Neutral dark 100 - for high emphasis (bold accents on light/mixed bg) */
    100: '#2A2A2A',
    /** Neutral dark 200 - for medium emphasis (secondary text and icons) */
    200: '#444444',
    /** Neutral dark 300 - for subdued text, icons, dividers */
    300: '#5E5E5E',
    /** Neutral dark 400 - for faint fills / subtle outlines */
    400: '#787878',
    /** Neutral dark 500 - for near backgrounds / light decoration */
    500: '#929292',
  },

  // ============================================
  // SEMANTIC COLORS
  // ============================================
  semantic: {
    /** Success - used for positive confirmation messages */
    success: '#10D091',
    /** Error - used to communicate errors (destructive actions, corrupted states, unexpected states) */
    error: '#DC3558',
    /** Error bright - for borders */
    errorBright: '#FF6968',
    /** Warning - used to draw attention to important messages, potential issues, or pending actions */
    warning: '#DCF165',
  },

  // ============================================
  // PRODUCT COLORS (Base)
  // ============================================
  product: {
    /** Cream white - primary light color */
    white: '#F6F3F0',
    /** Deep black - primary dark color */
    black: '#101010',
    /** Dark surface - for cards on dark bg */
    darkSurface: '#202020',
    /** Dark elevated - slightly lighter dark surface */
    darkElevated: '#2A2A2A',
  },

  // ============================================
  // BACKGROUND COLORS
  // ============================================
  background: {
    /** Base background - primary dark bg */
    base: '#101010',
    /** Button background */
    button: '#F6F3F0',
    /** Input background with transparency */
    input: 'rgba(246, 243, 240, 0.6)',
    /** Card background on dark */
    cardDark: '#202020',
  },

  // ============================================
  // TEXT COLORS
  // ============================================
  text: {
    /** Primary text on dark bg */
    primary: '#F6F3F0',
    /** Secondary text (60% opacity) */
    secondary: '#BDB8B5',
    /** Tertiary text (40% opacity) */
    tertiary: 'rgba(246, 243, 240, 0.4)',
    /** Primary text on light bg */
    primaryDark: '#101010',
    /** Black text */
    black: '#101010',
    /** Secondary text on light bg */
    secondaryDark: 'rgba(16, 16, 16, 0.6)',
    /** Tertiary text on light bg */
    tertiaryDark: 'rgba(16, 16, 16, 0.4)',
  },

  // ============================================
  // ICON COLORS
  // ============================================
  icon: {
    /** White icon color */
    white: '#F6F3F0',
    /** Black icon color */
    black: '#101010',
  },

  // ============================================
  // BUTTON COLORS
  // ============================================
  button: {
    /** Secondary button background */
    secondary: '#2A2A2A',
  },

  // ============================================
  // CARD BACKGROUND TINTS
  // ============================================
  tints: {
    /** Purple tint for cards - 8% opacity */
    purple08: 'rgba(163, 141, 242, 0.08)',
    /** Purple tint for gradients - 24% opacity */
    purple24: 'rgba(163, 141, 242, 0.24)',
    /** Blue tint for cards - 8% opacity */
    blue08: 'rgba(73, 163, 255, 0.08)',
    /** Orange tint for cards - 8% opacity */
    orange08: 'rgba(237, 152, 0, 0.08)',
    /** Amber tint for cards - 8% opacity */
    amber08: 'rgba(243, 178, 0, 0.08)',
    /** Beige tint for cards - 8% opacity */
    beige08: 'rgba(242, 228, 187, 0.08)',
    /** Green tint for cards - 8% opacity */
    green08: 'rgba(61, 199, 84, 0.08)',
  },

  // ============================================
  // ACCENT COLORS
  // ============================================
  accent: {
    /** Purple accent - for highlights */
    purple: '#A38DF2',
    /** Yellow/lime accent */
    lime: '#B2BF4B',
  },

  // ============================================
  // LOGO COLORS
  // ============================================
  logo: {
    red: '#F14138',
    yellow: '#FED710',
    blue: '#0F9DE2',
    green: '#3DC754',
    orange: '#FEAA0D',
    purple: '#A03BB4',
  },
} as const;

export type Colors = typeof colors;
