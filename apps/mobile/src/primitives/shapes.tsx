/**
 * steadyself Design System - Shapes
 *
 * Decorative shapes used throughout the app
 * All shapes are paired with supporting text to ensure meaning is conveyed visually and verbally
 * Based on Figma design specifications
 */
import React from 'react';
import { View, ViewStyle } from 'react-native';
import Svg, { Path, G, Circle } from 'react-native-svg';
import { colors } from './colors';

// ============================================
// SHAPE PROPS
// ============================================
interface ShapeProps {
  /** Size of the shape (width and height) */
  size?: number;
  /** Color of the shape - defaults to secondary deep violet */
  color?: string;
  /** Custom style for the container */
  style?: ViewStyle;
}

// Default shape color
const defaultColor = colors.secondary.deepViolet;

// ============================================
// TRIANGLE SHAPE
// ============================================
export const Triangle: React.FC<ShapeProps> = ({
  size = 60,
  color = defaultColor,
  style,
}) => (
  <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
    <Svg width={size} height={size} viewBox="0 0 60 60" fill="none">
      <Path
        d="M30 5L55 50H5L30 5Z"
        fill={color}
      />
    </Svg>
  </View>
);

// ============================================
// PENTAGON SHAPE
// ============================================
export const Pentagon: React.FC<ShapeProps> = ({
  size = 60,
  color = defaultColor,
  style,
}) => (
  <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
    <Svg width={size} height={size} viewBox="0 0 60 60" fill="none">
      <Path
        d="M30 3L57 22L47 55H13L3 22L30 3Z"
        fill={color}
      />
    </Svg>
  </View>
);

// ============================================
// STAR SHAPE
// ============================================
export const Star: React.FC<ShapeProps> = ({
  size = 60,
  color = defaultColor,
  style,
}) => (
  <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
    <Svg width={size} height={size} viewBox="0 0 60 60" fill="none">
      <Path
        d="M30 3L36.5 22.5H57L40.5 35L47 55L30 42L13 55L19.5 35L3 22.5H23.5L30 3Z"
        fill={color}
      />
    </Svg>
  </View>
);

// ============================================
// HEART SHAPE
// ============================================
export const Heart: React.FC<ShapeProps> = ({
  size = 60,
  color = defaultColor,
  style,
}) => {
  const aspectRatio = 60 / 50; // width/height ratio from Figma
  const height = size / aspectRatio;

  return (
    <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Svg width={size} height={height} viewBox="0 0 60 50" fill="none">
        <Path
          d="M30 50C30 50 3 32 3 15C3 7 9 2 17 2C23 2 28 6 30 10C32 6 37 2 43 2C51 2 57 7 57 15C57 32 30 50 30 50Z"
          fill={color}
        />
      </Svg>
    </View>
  );
};

// ============================================
// FLOWER SHAPE
// ============================================
export const Flower: React.FC<ShapeProps> = ({
  size = 60,
  color = defaultColor,
  style,
}) => (
  <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
    <Svg width={size * 0.8} height={size} viewBox="0 0 48 60" fill="none">
      <Path
        d="M24 60C24 60 20 45 20 35V30C15 30 5 28 5 20C5 12 15 10 20 10V5C20 5 22 0 24 0C26 0 28 5 28 5V10C33 10 43 12 43 20C43 28 33 30 28 30V35C28 45 24 60 24 60Z"
        fill={color}
      />
    </Svg>
  </View>
);

// ============================================
// IMBALANCE SHAPE
// ============================================
export const Imbalance: React.FC<ShapeProps> = ({
  size = 60,
  color = defaultColor,
  style,
}) => (
  <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
    <Svg width={size * 0.85} height={size} viewBox="0 0 51 60" fill="none">
      <G>
        <Circle cx="25.5" cy="12" r="12" fill={color} />
        <Path
          d="M25.5 24V60"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
        />
        <Path
          d="M10 45L25.5 35L41 45"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </G>
    </Svg>
  </View>
);

// ============================================
// HOURGLASS SHAPE
// ============================================
export const Hourglass: React.FC<ShapeProps> = ({
  size = 60,
  color = defaultColor,
  style,
}) => (
  <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
    <Svg width={size * 0.73} height={size} viewBox="0 0 44 60" fill="none">
      <Path
        d="M2 2H42L22 30L42 58H2L22 30L2 2Z"
        fill={color}
      />
    </Svg>
  </View>
);

// ============================================
// SPIRAL SHAPE
// ============================================
export const Spiral: React.FC<ShapeProps> = ({
  size = 60,
  color = defaultColor,
  style,
}) => (
  <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
    <Svg width={size} height={size} viewBox="0 0 60 60" fill="none">
      <Path
        d="M30 30C30 30 35 30 35 25C35 20 30 20 30 20C25 20 20 25 20 30C20 40 30 45 40 45C50 45 55 35 55 30C55 15 40 5 30 5C15 5 5 20 5 30C5 50 25 60 30 60"
        stroke={color}
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  </View>
);

// ============================================
// YIN YANG SHAPE
// ============================================
export const YinYang: React.FC<ShapeProps> = ({
  size = 60,
  color = defaultColor,
  style,
}) => (
  <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
    <Svg width={size} height={size} viewBox="0 0 60 60" fill="none">
      <Circle cx="30" cy="30" r="28" fill={color} />
      <Path
        d="M30 2C30 2 30 30 30 30C30 30 15 30 15 15C15 2 30 2 30 2Z"
        fill="white"
      />
      <Path
        d="M30 58C30 58 30 30 30 30C30 30 45 30 45 45C45 58 30 58 30 58Z"
        fill="white"
      />
      <Circle cx="30" cy="15" r="5" fill={color} />
      <Circle cx="30" cy="45" r="5" fill="white" />
    </Svg>
  </View>
);

// ============================================
// SHAPE REGISTRY
// ============================================
export const shapes = {
  triangle: Triangle,
  pentagon: Pentagon,
  star: Star,
  heart: Heart,
  flower: Flower,
  imbalance: Imbalance,
  hourglass: Hourglass,
  spiral: Spiral,
  yinyang: YinYang,
} as const;

export type ShapeName = keyof typeof shapes;

// ============================================
// GENERIC SHAPE COMPONENT
// ============================================
interface GenericShapeProps extends ShapeProps {
  name: ShapeName;
}

export const Shape: React.FC<GenericShapeProps> = ({ name, ...props }) => {
  const ShapeComponent = shapes[name];
  return <ShapeComponent {...props} />;
};

export default shapes;
