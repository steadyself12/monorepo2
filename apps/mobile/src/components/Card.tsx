/**
 * steadyself Design System - Card
 *
 * Card components with various styles and gradient support
 * Based on Figma design specifications
 */
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ViewStyle,
  TextStyle,
  TouchableOpacity,
} from 'react-native';
// Note: expo-linear-gradient needs to be installed: npx expo install expo-linear-gradient
// Using conditional import to avoid build errors if not installed
let LinearGradient: any;
try {
  LinearGradient = require('expo-linear-gradient').LinearGradient;
} catch {
  // Fallback to View if expo-linear-gradient is not installed
  LinearGradient = require('react-native').View;
}
import { colors } from '../primitives/colors';
import { radius } from '../primitives/radius';
import { spacing } from '../primitives/spacing';
import { typography } from '../primitives/Typography';

// ============================================
// CARD TYPES
// ============================================
export type CardVariant =
  | 'home'
  | 'quote'
  | 'mini'
  | 'setup'
  | 'onboarding'
  | 'rr-input'
  | 'rr-complete'
  | 'rr-finished';

export type CardTool =
  | 'journalling'
  | 'meditation'
  | 'breathing'
  | 'reframe';

export interface CardProps {
  /** Card variant */
  variant?: CardVariant;
  /** Tool type (affects colors) */
  tool?: CardTool;
  /** Children content */
  children?: React.ReactNode;
  /** Press handler */
  onPress?: () => void;
  /** Custom container style */
  style?: ViewStyle;
  /** Test ID for testing */
  testID?: string;
}

// ============================================
// GRADIENT CONFIGURATIONS
// ============================================
const toolGradients: Record<CardTool, { colors: string[]; start: { x: number; y: number }; end: { x: number; y: number } }> = {
  journalling: {
    colors: [colors.gradientA.amber.start, colors.gradientA.amber.end],
    start: { x: 0, y: 0 },
    end: { x: 1, y: 1 },
  },
  meditation: {
    colors: [colors.gradientA.purple.start, colors.gradientA.purple.end],
    start: { x: 0, y: 0 },
    end: { x: 1, y: 1 },
  },
  breathing: {
    colors: [colors.gradientA.blue.start, colors.gradientA.blue.end],
    start: { x: 0, y: 0 },
    end: { x: 1, y: 1 },
  },
  reframe: {
    colors: [colors.gradientA.orange.start, colors.gradientA.orange.end],
    start: { x: 0, y: 0 },
    end: { x: 1, y: 1 },
  },
};

const toolTints: Record<CardTool, string> = {
  journalling: colors.tints.amber08,
  meditation: colors.tints.purple08,
  breathing: colors.tints.blue08,
  reframe: colors.tints.orange08,
};

// ============================================
// BASE CARD COMPONENT
// ============================================
export const Card: React.FC<CardProps> = ({
  variant = 'home',
  tool = 'meditation',
  children,
  onPress,
  style,
  testID,
}) => {
  const getCardStyle = (): ViewStyle => {
    const baseStyle: ViewStyle = {
      borderRadius: radius.lg,
      overflow: 'hidden',
    };

    switch (variant) {
      case 'home':
        return {
          ...baseStyle,
          backgroundColor: toolTints[tool],
          padding: spacing.lg,
          paddingHorizontal: spacing.default,
        };
      case 'quote':
        return {
          ...baseStyle,
          backgroundColor: colors.product.darkElevated,
          padding: spacing.lg,
        };
      case 'mini':
        return {
          ...baseStyle,
          width: 160,
          height: 212,
          padding: spacing.md,
        };
      case 'setup':
        return {
          ...baseStyle,
          padding: spacing.lg,
        };
      case 'onboarding':
        return {
          ...baseStyle,
          width: 164.5,
          height: 212,
          padding: spacing.md,
        };
      case 'rr-input':
      case 'rr-complete':
      case 'rr-finished':
        return {
          ...baseStyle,
          backgroundColor: colors.product.darkSurface,
          padding: spacing.lg,
        };
      default:
        return baseStyle;
    }
  };

  // Variants that use gradient backgrounds
  const useGradient = variant === 'mini' || variant === 'setup' || variant === 'onboarding';

  const content = (
    <View style={[getCardStyle(), style]} testID={testID}>
      {children}
    </View>
  );

  if (useGradient) {
    const gradient = toolGradients[tool];
    return (
      <TouchableOpacity
        activeOpacity={onPress ? 0.8 : 1}
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
      >
        <LinearGradient
          colors={gradient.colors}
          start={gradient.start}
          end={gradient.end}
          style={[getCardStyle(), style]}
        >
          {children}
        </LinearGradient>
      </TouchableOpacity>
    );
  }

  if (onPress) {
    return (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onPress}
        accessibilityRole="button"
      >
        {content}
      </TouchableOpacity>
    );
  }

  return content;
};

// ============================================
// HOME CARD
// ============================================
export interface HomeCardProps {
  /** Day progress text (e.g., "Day 5 of 33") */
  dayProgress?: string;
  /** Card title */
  title: string;
  /** Card subtitle */
  subtitle?: string;
  /** Tool type */
  tool?: CardTool;
  /** Press handler */
  onPress?: () => void;
  /** Custom style */
  style?: ViewStyle;
}

export const HomeCard: React.FC<HomeCardProps> = ({
  dayProgress,
  title,
  subtitle,
  tool = 'meditation',
  onPress,
  style,
}) => {
  return (
    <Card variant="home" tool={tool} onPress={onPress} style={style}>
      <View style={styles.homeCardContent}>
        {dayProgress && (
          <View style={styles.homeCardHeader}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{dayProgress}</Text>
            </View>
          </View>
        )}
        <View style={styles.homeCardBody}>
          <Text style={styles.homeCardTitle}>{title}</Text>
          {subtitle && (
            <Text style={styles.homeCardSubtitle}>{subtitle}</Text>
          )}
        </View>
      </View>
    </Card>
  );
};

// ============================================
// MINI CARD
// ============================================
export interface MiniCardProps {
  /** Card title */
  title: string;
  /** Tool type */
  tool?: CardTool;
  /** Icon or shape component */
  icon?: React.ReactNode;
  /** Press handler */
  onPress?: () => void;
  /** Custom style */
  style?: ViewStyle;
}

export const MiniCard: React.FC<MiniCardProps> = ({
  title,
  tool = 'journalling',
  icon,
  onPress,
  style,
}) => {
  return (
    <Card variant="mini" tool={tool} onPress={onPress} style={style}>
      <View style={styles.miniCardContent}>
        <Text style={styles.miniCardTitle}>{title}</Text>
        {icon && <View style={styles.miniCardIcon}>{icon}</View>}
      </View>
    </Card>
  );
};

// ============================================
// SETUP CARD
// ============================================
export interface SetupCardProps {
  /** Card title */
  title: string;
  /** Card description */
  description?: string;
  /** Tool type */
  tool?: CardTool;
  /** Duration text */
  duration?: string;
  /** Icon or shape component */
  icon?: React.ReactNode;
  /** Press handler */
  onPress?: () => void;
  /** Custom style */
  style?: ViewStyle;
}

export const SetupCard: React.FC<SetupCardProps> = ({
  title,
  description,
  tool = 'breathing',
  duration,
  icon,
  onPress,
  style,
}) => {
  return (
    <Card variant="setup" tool={tool} onPress={onPress} style={style}>
      <View style={styles.setupCardContent}>
        <View style={styles.setupCardHeader}>
          <Text style={styles.setupCardTitle}>{title}</Text>
          {duration && (
            <Text style={styles.setupCardDuration}>{duration}</Text>
          )}
        </View>
        {description && (
          <Text style={styles.setupCardDescription}>{description}</Text>
        )}
        {icon && <View style={styles.setupCardIcon}>{icon}</View>}
      </View>
    </Card>
  );
};

// ============================================
// QUOTE CARD
// ============================================
export interface QuoteCardProps {
  /** Quote text */
  quote: string;
  /** Attribution name */
  attribution?: string;
  /** Highlighted word in quote */
  highlightWord?: string;
  /** Press handler */
  onPress?: () => void;
  /** Custom style */
  style?: ViewStyle;
}

export const QuoteCard: React.FC<QuoteCardProps> = ({
  quote,
  attribution,
  onPress,
  style,
}) => {
  return (
    <Card variant="quote" onPress={onPress} style={style}>
      <View style={styles.quoteCardContent}>
        <Text style={styles.quoteIcon}>"</Text>
        <Text style={styles.quoteText}>{quote}</Text>
        {attribution && (
          <Text style={styles.quoteAttribution}>— {attribution}</Text>
        )}
      </View>
    </Card>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  // Home Card
  homeCardContent: {
    gap: spacing.default,
  },
  homeCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badge: {
    backgroundColor: colors.neutralDark[100],
    borderWidth: 2,
    borderColor: colors.neutralLight[200],
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: spacing.xs,
  },
  badgeText: {
    color: colors.text.secondary,
    fontSize: typography.fontSize.base,
    fontFamily: 'Rubik-Regular',
  },
  homeCardBody: {
    gap: spacing.xxs,
  },
  homeCardTitle: {
    color: colors.text.primary,
    fontSize: typography.fontSize.h3,
    fontFamily: 'DMSerifText-Regular',
    lineHeight: typography.fontSize.h3 * 1.2,
  },
  homeCardSubtitle: {
    color: colors.text.secondary,
    fontSize: typography.fontSize.base,
    fontFamily: 'Rubik-Regular',
    lineHeight: typography.fontSize.base * 1.5,
  },

  // Mini Card
  miniCardContent: {
    flex: 1,
    justifyContent: 'space-between',
  },
  miniCardTitle: {
    color: colors.text.primary,
    fontSize: typography.fontSize.h4,
    fontFamily: 'DMSerifText-Regular',
    lineHeight: typography.fontSize.h4 * 1.2,
  },
  miniCardIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Setup Card
  setupCardContent: {
    flex: 1,
    gap: spacing.md,
  },
  setupCardHeader: {
    gap: spacing.xs,
  },
  setupCardTitle: {
    color: colors.text.primary,
    fontSize: typography.fontSize.h3,
    fontFamily: 'DMSerifText-Regular',
    lineHeight: typography.fontSize.h3 * 1.2,
  },
  setupCardDuration: {
    color: colors.text.secondary,
    fontSize: typography.fontSize.base,
    fontFamily: 'Rubik-Regular',
  },
  setupCardDescription: {
    color: colors.text.secondary,
    fontSize: typography.fontSize.base,
    fontFamily: 'Rubik-Regular',
    lineHeight: typography.fontSize.base * 1.5,
  },
  setupCardIcon: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 'auto',
  },

  // Quote Card
  quoteCardContent: {
    gap: spacing.lg,
  },
  quoteIcon: {
    color: colors.accent.purple,
    fontSize: 48,
    fontFamily: 'DMSerifDisplay-Regular',
    lineHeight: 48,
  },
  quoteText: {
    color: colors.text.primary,
    fontSize: typography.fontSize.h1, // 36px
    fontFamily: 'DMSerifDisplay-Regular',
    lineHeight: typography.fontSize.h1 * 1.2,
  },
  quoteAttribution: {
    color: colors.text.secondary,
    fontSize: typography.fontSize.lg,
    fontFamily: 'Rubik-Regular',
    lineHeight: typography.fontSize.lg * 1.5,
  },
});

export default Card;
