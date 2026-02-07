/**
 * SteadySelf Design System - Orb Component
 *
 * The Samsara orb visual element.
 */
import React from 'react';
import { View, ViewStyle } from 'react-native';
import { colors } from '../colors';

// ============================================
// TYPES
// ============================================
export interface OrbProps {
  /** Orb size */
  size?: 'small' | 'medium' | 'large';
  /** Custom style */
  style?: ViewStyle;
}

// ============================================
// SIZE CONFIGURATIONS
// ============================================
const sizeConfig = {
  small: { outer: 180, inner: 130 },
  medium: { outer: 280, inner: 200 },
  large: { outer: 350, inner: 250 },
};

// ============================================
// ORB COMPONENT
// ============================================
export const Orb: React.FC<OrbProps> = ({
  size = 'medium',
  style,
}) => {
  const config = sizeConfig[size];

  return (
    <View style={[{
      width: config.outer,
      height: config.outer,
      justifyContent: 'center',
      alignItems: 'center',
    }, style]}>
      <View style={{
        width: config.outer,
        height: config.outer,
        borderRadius: config.outer / 2,
        backgroundColor: 'rgba(163, 141, 242, 0.3)',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: colors.accent.purple,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.6,
        shadowRadius: 60,
        elevation: 20,
      }}>
        <View style={{
          width: config.inner,
          height: config.inner,
          borderRadius: config.inner / 2,
          backgroundColor: 'rgba(180, 170, 220, 0.6)',
        }} />
      </View>
    </View>
  );
};

export default Orb;
