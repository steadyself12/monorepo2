/**
 * SteadySelf Design System - Samsara Orb Component
 *
 * The Samsara orb visual element with gradient glow effect.
 * Based on Figma design: node 135-21880
 *
 * Variants:
 * - static: Basic static orb with gentle pulse animation
 * - animated: Animated orb for home page (future)
 * - active: Advanced animated orb for voice input (future)
 */
import React, { useEffect, useRef } from 'react';
import { View, ViewStyle, Animated, Easing } from 'react-native';

// Pre-rendered orb image with all effects baked in
const SamsaraOrbStaticImage = require('../../../assets/samsara-orb-static.png');

// ============================================
// TYPES
// ============================================
export type SamsaraOrbVariant = 'static' | 'animated' | 'active';
export type SamsaraOrbSize = 'sm' | 'md' | 'lg' | 'xl';

export interface SamsaraOrbProps {
  /** Orb variant */
  variant?: SamsaraOrbVariant;
  /** Orb size */
  size?: SamsaraOrbSize;
  /** Custom style */
  style?: ViewStyle;
}

// ============================================
// SIZE CONFIGURATIONS
// ============================================
const sizeConfig: Record<SamsaraOrbSize, number> = {
  sm: 200,
  md: 300,
  lg: 400,
  xl: 500,
};

// ============================================
// SAMSARA ORB STATIC COMPONENT (with pulse)
// ============================================
/**
 * Static Samsara orb with gentle pulse animation
 * Used on onboarding mic access screen
 */
const SamsaraOrbStatic: React.FC<{ size: number }> = ({ size }) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 1500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();

    return () => pulse.stop();
  }, [pulseAnim]);

  return (
    <Animated.Image
      source={SamsaraOrbStaticImage}
      style={{
        width: size,
        height: size,
        transform: [{ scale: pulseAnim }],
      }}
      resizeMode="contain"
    />
  );
};

// ============================================
// SAMSARA ORB COMPONENT
// ============================================
export const SamsaraOrb: React.FC<SamsaraOrbProps> = ({
  variant = 'static',
  size = 'md',
  style,
}) => {
  const orbSize = sizeConfig[size];

  return (
    <View
      style={[
        {
          width: orbSize,
          height: orbSize,
          justifyContent: 'center',
          alignItems: 'center',
        },
        style,
      ]}
    >
      {variant === 'static' && <SamsaraOrbStatic size={orbSize} />}
      {/* Future variants will use different assets */}
      {variant === 'animated' && <SamsaraOrbStatic size={orbSize} />}
      {variant === 'active' && <SamsaraOrbStatic size={orbSize} />}
    </View>
  );
};

export default SamsaraOrb;
