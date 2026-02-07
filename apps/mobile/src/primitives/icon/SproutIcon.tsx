/**
 * SteadySelf Design System - Sprout/Tulip Icon
 *
 * Custom tulip icon for benefit cards
 * Based on Vector-tulip.svg
 */
import React from 'react';
import { View, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../colors';

// ============================================
// TYPES
// ============================================
export interface SproutIconProps {
  /** Size of the icon */
  size?: number;
  /** Color of the icon */
  color?: string;
  /** Custom style for container */
  style?: ViewStyle;
}

// ============================================
// SPROUT/TULIP ICON COMPONENT
// ============================================
export const SproutIcon: React.FC<SproutIconProps> = ({
  size = 24,
  color = colors.product.white,
  style,
}) => {
  // Maintain aspect ratio: 24:30 (width:height)
  const height = size * (30 / 24);
  return (
    <View style={[{ width: size, height: height }, style]}>
      <Svg width={size} height={height} viewBox="0 0 24 30" fill="none">
        <Path
          d="M12.0401 5.4811C13.6056 5.4811 14.8747 4.25411 14.8747 2.74055C14.8747 1.22699 13.6056 0 12.0401 0C10.4746 0 9.20545 1.22699 9.20545 2.74055C9.20545 4.25411 10.4746 5.4811 12.0401 5.4811Z"
          fill={color}
        />
        <Path
          d="M17.4828 4.30735C14.3877 4.79473 12.0251 7.39132 12.0251 10.5211C12.0251 7.39132 9.66256 4.79473 6.5675 4.30735C6.01311 4.21987 5.51331 4.6406 5.51331 5.18353V17.0501C5.51331 19.5189 8.42884 21.5198 12.0251 21.5198C15.6214 21.5198 18.537 19.5175 18.537 17.0501V5.18353C18.537 4.6406 18.0357 4.21987 17.4828 4.30735Z"
          fill={color}
        />
        <Path
          d="M20.1462 27.5698C22.2402 25.6939 24.0886 22.3086 23.9967 19.7509C23.9809 19.2899 23.5874 18.9219 23.1091 18.9177C20.7896 18.9011 17.6256 20.509 15.7901 22.1531C13.6961 24.029 12.6821 26.6089 12.7726 29.1666C12.7884 29.6276 13.182 29.9956 13.6602 29.9998C15.9797 30.0164 18.3107 29.2139 20.1462 27.5698Z"
          fill={color}
        />
        <Path
          d="M3.8538 27.5698C1.75979 25.6938 -0.0886296 22.3086 0.00328866 19.7508C0.0190871 19.2898 0.412611 18.9219 0.890873 18.9177C3.21037 18.9011 6.37437 20.509 8.20986 22.153C10.3039 24.029 11.3178 26.6089 11.2274 29.1666C11.2116 29.6276 10.818 29.9956 10.3398 29.9997C8.02028 30.0164 5.68929 29.2138 3.8538 27.5698Z"
          fill={color}
        />
      </Svg>
    </View>
  );
};

export default SproutIcon;
