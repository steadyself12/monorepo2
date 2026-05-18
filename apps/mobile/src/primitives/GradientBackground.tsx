/**
 * steadyself Design System - Gradient Background Component
 *
 * Decorative gradient background elements used across screens.
 * Creates soft, smoky purple gradient shapes (triangles, pentagons, circles) with blur filters.
 */
import React from 'react';
import { DimensionValue, StyleSheet } from 'react-native';
import Svg, { Defs, Filter, FeGaussianBlur, FeBlend, FeFlood, Path, Circle, Polygon } from 'react-native-svg';
import { colors } from './colors';

// ============================================
// TYPES
// ============================================
export interface GradientBackgroundProps {
  /** Preset position/style */
  variant?: 'feelings' | 'careLink' | 'quote' | 'centered';
  /** Custom color with opacity */
  color?: string;
  /** Custom width */
  width?: number;
  /** Custom height */
  height?: number;
  /** Custom rotation */
  rotate?: string;
  /** Custom top position */
  top?: DimensionValue;
  /** Custom right position */
  right?: DimensionValue;
  /** Custom left position */
  left?: DimensionValue;
}

// ============================================
// PRESET CONFIGURATIONS
// ============================================
interface PresetConfig {
  filterId: string;
  shape: 'triangle' | 'pentagon' | 'circle';
  // For triangle/pentagon: path data
  pathData?: string;
  // For circle: center and radius
  circleCenter?: { x: number; y: number };
  circleRadius?: number;
  // For pentagon: points array
  polygonPoints?: string;
  width: number;
  height: number;
  viewBox: string;
  blurStdDev: number;
  fillOpacity: number;
  rotate: string;
  top?: DimensionValue;
  right?: DimensionValue;
  left?: DimensionValue;
  translateY?: number;
}

const presets: Record<string, PresetConfig> = {
  feelings: {
    filterId: 'filter-feelings',
    shape: 'triangle',
    // Triangle path based on the provided SVG (scaled and positioned)
    pathData: 'M226.992 80.6636C251.013 57.3022 290.764 63.7168 306.218 93.4481L399.694 273.292C418.652 309.766 387.945 352.262 347.363 345.713L108.585 307.181C68.0042 300.633 52.2228 250.635 81.6909 221.976L226.992 80.6636Z',
    width: 471.936,
    height: 412.886,
    viewBox: '0 0 471.936 412.886',
    blurStdDev: 33.25,
    fillOpacity: 0.24,
    rotate: '9deg',
    top: 28,
    right: -230, // Pushed to the right (less negative = more to the right)
  },
  careLink: {
    filterId: 'filter-careLink',
    shape: 'pentagon',
    polygonPoints: '250,50 400,150 350,300 150,300 100,150',
    width: 500,
    height: 800, // Increased height to reach bottom of text box
    viewBox: '0 0 500 700',
    blurStdDev: 30,
    fillOpacity: 0.15,
    rotate: '1deg',
    top: '50%',
    left: -200,
    translateY: -200, // Adjusted to position gradient lower to touch text box bottom
  },
  quote: {
    filterId: 'filter-quote',
    shape: 'circle',
    circleCenter: { x: 200, y: 190 },
    circleRadius: 180,
    width: 400,
    height: 380,
    viewBox: '0 0 400 380',
    blurStdDev: 30,
    fillOpacity: 0.1,
    rotate: '1deg',
  },
  centered: {
    filterId: 'filter-centered',
    shape: 'circle',
    circleCenter: { x: 200, y: 200 },
    circleRadius: 180,
    width: 400,
    height: 400,
    viewBox: '0 0 400 400',
    blurStdDev: 30,
    fillOpacity: 0.2,
    rotate: '0deg',
  },
};

// ============================================
// GRADIENT BACKGROUND COMPONENT
// ============================================
export const GradientBackground: React.FC<GradientBackgroundProps> = ({
  variant = 'feelings',
  color,
  width,
  height,
  rotate,
  top,
  right,
  left,
}) => {
  const preset = presets[variant];
  const finalWidth = width || preset.width;
  const finalHeight = height || preset.height;
  const finalRotate = rotate || preset.rotate;
  const finalTop = top !== undefined ? top : preset.top;
  const finalRight = right !== undefined ? right : preset.right;
  const finalLeft = left !== undefined ? left : preset.left;
  
  // Use custom color if provided, otherwise use default purple
  const fillColor = color || '#A38DF2';
  const finalOpacity = color ? 0.24 : preset.fillOpacity;

  // Extract numeric value from rotate string (e.g., "9deg" -> 9)
  const rotateValue = finalRotate.replace('deg', '');
  
  // Build transform for React Native View (only translateY, rotation handled by SVG)
  const viewStyle: any = {
    top: finalTop,
    right: finalRight,
    left: finalLeft,
  };
  
  if (preset.translateY !== undefined) {
    viewStyle.transform = [{ translateY: preset.translateY }];
  }

  // Render the appropriate shape
  const renderShape = () => {
    switch (preset.shape) {
      case 'triangle':
        return (
          <Path
            d={preset.pathData}
            fill={fillColor}
            fillOpacity={finalOpacity}
            filter={`url(#${preset.filterId})`}
          />
        );
      case 'pentagon':
        return (
          <Polygon
            points={preset.polygonPoints}
            fill={fillColor}
            fillOpacity={finalOpacity}
            filter={`url(#${preset.filterId})`}
          />
        );
      case 'circle':
        return (
          <Circle
            cx={preset.circleCenter!.x}
            cy={preset.circleCenter!.y}
            r={preset.circleRadius}
            fill={fillColor}
            fillOpacity={finalOpacity}
            filter={`url(#${preset.filterId})`}
          />
        );
    }
  };

  return (
    <Svg
      width={finalWidth}
      height={finalHeight}
      viewBox={preset.viewBox}
      style={[styles.container, viewStyle]}
      transform={`rotate(${rotateValue})`}
    >
      <Defs>
        <Filter
          id={preset.filterId}
          x="0"
          y="0"
          width="100%"
          height="100%"
          filterUnits="userSpaceOnUse"
        >
          <FeFlood floodOpacity="0" result="BackgroundImageFix" />
          <FeBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <FeGaussianBlur stdDeviation={preset.blurStdDev} result="effect1_foregroundBlur" />
        </Filter>
      </Defs>
      {renderShape()}
    </Svg>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    opacity: 1,
  },
});

export default GradientBackground;
