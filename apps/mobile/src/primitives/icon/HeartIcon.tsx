/**
 * steadyself Design System - Heart Icon
 *
 * Custom heart icon for benefit cards
 */
import React from 'react';
import { View, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../colors';

// ============================================
// TYPES
// ============================================
export interface HeartIconProps {
  /** Size of the icon */
  size?: number;
  /** Color of the icon */
  color?: string;
  /** Custom style for container */
  style?: ViewStyle;
}

// ============================================
// HEART ICON COMPONENT
// ============================================
export const HeartIcon: React.FC<HeartIconProps> = ({
  size = 32,
  color = colors.product.white,
  style,
}) => (
  <View style={[{ width: size, height: size }, style]}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 21C12 21 4 15 4 9C4 6.5 5.5 5 8 5C9.25 5 10.5 5.5 12 6.5C13.5 5.5 14.75 5 16 5C18.5 5 20 6.5 20 9C20 15 12 21 12 21Z"
        fill={color}
      />
    </Svg>
  </View>
);

export default HeartIcon;
