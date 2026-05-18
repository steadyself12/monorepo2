/**
 * steadyself Design System - Yin Yang Icon
 *
 * Custom yin-yang icon for benefit cards
 * Based on Vector-yinyang.svg
 */
import React from 'react';
import { View, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../colors';

// ============================================
// TYPES
// ============================================
export interface YinYangIconProps {
  /** Size of the icon */
  size?: number;
  /** Color of the icon */
  color?: string;
  /** Custom style for container */
  style?: ViewStyle;
}

// ============================================
// YIN YANG ICON COMPONENT
// ============================================
export const YinYangIcon: React.FC<YinYangIconProps> = ({
  size = 24,
  color = colors.product.white,
  style,
}) => (
  <View style={[{ width: size, height: size }, style]}>
    <Svg width={size} height={size} viewBox="0 0 30 30" fill="none">
      <Path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M15 -6.10352e-05C23.2718 -6.02352e-05 30 6.72814 30 14.9999C30 23.2717 23.2718 29.9999 15 29.9999C6.7282 29.9999 0 23.2717 0 14.9999C4.18897e-07 6.72814 6.72967 -6.10352e-05 15 -6.10352e-05ZM15 2.08673C14.7776 2.08673 14.555 2.09265 14.3341 2.10443C14.5535 2.09412 14.7746 2.08856 14.9969 2.08856H15.0031C18.5674 2.09009 21.4557 4.97987 21.4557 8.54425C21.4557 11.9973 18.7435 14.8185 15.332 14.9914L14.668 15.0085C11.2564 15.1813 8.54432 18.0025 8.54431 21.4556C8.54431 25.02 11.4344 27.9113 14.9988 27.9113H15V27.9101C22.1184 27.9101 27.9112 22.1171 27.9114 14.9987C27.9114 7.8802 22.12 2.08673 15 2.08673ZM15.0403 5.80011C13.5268 5.80026 12.2998 7.02711 12.2998 8.54059C12.2998 10.054 13.5269 11.2809 15.0403 11.2811C16.5538 11.2811 17.7813 10.0541 17.7814 8.54059C17.7814 7.02702 16.5538 5.80011 15.0403 5.80011Z"
        fill={color}
      />
      <Path
        d="M15.0406 24.281C16.5541 24.281 17.7811 23.054 17.7811 21.5404C17.7811 20.0269 16.5541 18.7999 15.0406 18.7999C13.527 18.7999 12.3 20.0269 12.3 21.5404C12.3 23.054 13.527 24.281 15.0406 24.281Z"
        fill={color}
      />
    </Svg>
  </View>
);

export default YinYangIcon;
