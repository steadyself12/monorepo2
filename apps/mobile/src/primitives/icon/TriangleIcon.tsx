/**
 * steadyself Design System - Triangle Icon
 *
 * Custom triangle icon for benefit cards
 */
import React from 'react';
import { View, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../colors';

// ============================================
// TYPES
// ============================================
export interface TriangleIconProps {
  /** Size of the icon */
  size?: number;
  /** Color of the icon */
  color?: string;
  /** Custom style for container */
  style?: ViewStyle;
}

// ============================================
// TRIANGLE ICON COMPONENT
// ============================================
export const TriangleIcon: React.FC<TriangleIconProps> = ({
  size = 32,
  color = colors.product.white,
  style,
}) => (
  <View style={[{ width: size, height: size }, style]}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 4L20 18H4L12 4Z"
        fill={color}
      />
    </Svg>
  </View>
);

export default TriangleIcon;
