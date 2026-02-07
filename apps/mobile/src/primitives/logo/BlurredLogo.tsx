/**
 * SteadySelf Design System - Blurred Logo Primitive
 *
 * Large heavily blurred version of the logo
 * Creates a soft, organic, glowing effect with strong blur
 * Based on Figma design with enhanced blur filter
 */
import React from 'react';
import { View, ViewStyle } from 'react-native';
import Svg, { G, Path, Defs, Filter, FeFlood, FeBlend, FeGaussianBlur } from 'react-native-svg';
import { colors } from '../colors';

// ============================================
// TYPES
// ============================================
export interface BlurredLogoProps {
  /** Custom width */
  width?: number;
  /** Custom height */
  height?: number;
  /** Custom style */
  style?: ViewStyle;
}

// ============================================
// BLURRED LOGO COMPONENT
// ============================================
/**
 * Blurred Logo - Large heavily blurred version 
 * Creates a soft, organic, glowing effect with strong blur
 * Uses original viewBox coordinates to maintain proper shape
 */
export const BlurredLogo: React.FC<BlurredLogoProps> = ({
  width = 500,
  height = 500,
  style,
}) => {
  const finalWidth = width;
  const finalHeight = height || width;

  // Original viewBox from the provided SVG: "68 68 215.854 191"
  // We expand it to show blur extending beyond edges
  const blurPadding = 150; // Large padding for blur to extend
  const originalViewBoxX = 68;
  const originalViewBoxY = 68;
  const originalViewBoxWidth = 215.854;
  const originalViewBoxHeight = 191;
  
  // Expanded viewBox to accommodate blur
  const viewBoxX = originalViewBoxX - blurPadding;
  const viewBoxY = originalViewBoxY - blurPadding;
  const viewBoxWidth = originalViewBoxWidth + blurPadding * 2;
  const viewBoxHeight = originalViewBoxHeight + blurPadding * 2;

  // Strong blur but not so strong that colors become muddy
  // Reduced from 70 to maintain color vibrancy while still being heavily blurred
  const blurStdDev = 45;

  return (
    <View style={[{ width: finalWidth, height: finalHeight }, style]}>
      <Svg
        width={finalWidth}
        height={finalHeight}
        viewBox={`${viewBoxX} ${viewBoxY} ${viewBoxWidth} ${viewBoxHeight}`}
        fill="none"
        preserveAspectRatio="xMidYMid meet"
      >
        <Defs>
          <Filter
            id="filter0_f_135_21604"
            x={`${viewBoxX - blurPadding}`}
            y={`${viewBoxY - blurPadding}`}
            width={viewBoxWidth + blurPadding * 2}
            height={viewBoxHeight + blurPadding * 2}
            filterUnits="userSpaceOnUse"
          >
            <FeFlood floodOpacity="0" result="BackgroundImageFix" />
            <FeBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
            <FeGaussianBlur stdDeviation={blurStdDev} result="effect1_foregroundBlur_135_21604" />
          </Filter>
        </Defs>
        <G filter="url(#filter0_f_135_21604)">
          {/* Logo paths in their original coordinate system - no translation needed */}
          <Path
            d="M174.914 180.911C182.265 132.724 137.701 118.693 137.701 118.693L98.3157 187.217C139.328 148.54 174.914 180.911 174.914 180.911Z"
            fill={colors.logo.red}
          />
          <Path
            d="M174.914 180.899C171.833 181.903 153.313 188.243 144.863 207.494C137.487 224.306 140.634 244.428 152.859 259.423H256.345C154.718 239.648 174.914 180.899 174.914 180.899Z"
            fill={colors.logo.yellow}
          />
          <Path
            d="M174.913 180.916C174.913 180.916 213.795 215.444 245.481 174.054L208.31 109.38C208.31 109.38 226.83 165.557 174.922 180.916H174.913Z"
            fill={colors.logo.blue}
          />
          <Path
            d="M281.29 236.37L252.032 185.454L245.482 174.061C213.795 215.443 174.914 180.923 174.914 180.923C174.914 180.923 154.717 239.673 256.344 259.447H268.024C279.812 259.447 287.18 246.626 281.282 236.37H281.29Z"
            fill={colors.logo.green}
          />
          <Path
            d="M144.862 207.513C153.312 188.262 171.832 181.914 174.913 180.918C174.913 180.918 139.327 148.548 98.3149 187.225L92.9374 196.585L70.0728 236.366C64.175 246.622 71.5432 259.442 83.3307 259.442H152.858C140.624 244.448 137.477 224.325 144.862 207.513Z"
            fill={colors.logo.orange}
          />
          <Path
            d="M174.914 180.91C226.822 165.551 208.302 109.374 208.302 109.374L201.586 97.6901L188.94 75.6922C183.042 65.4359 168.297 65.4359 162.408 75.6922L144.83 106.27L137.693 118.684C137.693 118.684 182.257 132.716 174.905 180.902L174.914 180.91Z"
            fill={colors.logo.purple}
          />
        </G>
      </Svg>
    </View>
  );
};

export default BlurredLogo;
