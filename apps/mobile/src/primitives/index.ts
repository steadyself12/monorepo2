/**
 * steadyself Design System - Primitives
 *
 * Core design tokens and primitive components
 */

// Design Tokens
export * from "./colors";
export * from "./spacing";
export * from "./radius";
export * from "./responsive";

// Typography (component + legacy styles)
export { Typography, typography } from "./Typography";
export type { TypographyProps } from "./Typography";

// Layout Primitives
export { Box } from "./Box";
export type { BoxProps } from "./Box";

export { Flex, Row, Column, Center } from "./Flex";
export type { FlexProps } from "./Flex";

export { Screen, HomeIndicator } from "./Screen";
export type { ScreenProps, HomeIndicatorProps } from "./Screen";

export { GradientBackground } from "./GradientBackground";
export type { GradientBackgroundProps } from "./GradientBackground";

export { Orb } from "./orb/Orb";
export type { OrbProps } from "./orb/Orb";

export { SamsaraOrb } from "./orb/SamsaraOrb";
export type {
  SamsaraOrbProps,
  SamsaraOrbVariant,
  SamsaraOrbSize,
} from "./orb/SamsaraOrb";

export { ActiveSamsaraOrb } from "./orb/ActiveSamsaraOrb";
export type {
  ActiveSamsaraOrbProps,
  ActiveSamsaraOrbSize,
} from "./orb/ActiveSamsaraOrb";

export { BlurredOrb } from "./orb/BlurredOrb";
export type { BlurredOrbProps, BlurredOrbSize } from "./orb/BlurredOrb";

// Primitive Components
export * from "./logo";
export * from "./shapes";
export * from "./icon";
