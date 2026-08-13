/**
 * Gradient Ellipse Component
 *
 * Shared decorative radial gradient ellipse for card backgrounds.
 * Uses smooth opacity transitions to avoid jarring bright spots.
 */
import React from "react";
import { View, ViewStyle } from "react-native";
import Svg, { Defs, RadialGradient, Stop, Ellipse } from "react-native-svg";
import { colors } from "../primitives";

// ============================================
// TYPES
// ============================================
export type GradientColor =
  | "purple"
  | "amber"
  | "blue"
  | "beige"
  | "orange"
  | "green";

export interface GradientEllipseProps {
  /** Color theme for the gradient */
  color: GradientColor;
  /** Size of the ellipse (default: 500). Use for square gradients. */
  size?: number;
  /** Width of the ellipse. Overrides size if provided. */
  width?: number;
  /** Height of the ellipse. Overrides size if provided. */
  height?: number;
  /** Custom position styles */
  style?: ViewStyle;
}

// ============================================
// COLOR MAPPINGS
// ============================================
const colorMap: Record<GradientColor, string> = {
  purple: colors.accent.purple,
  amber: colors.secondary.amber,
  blue: colors.primary.blue,
  beige: "#F2E4BB",
  orange: colors.gradientA.orange.start,
  green: colors.secondary.green,
};

// ============================================
// GRADIENT ELLIPSE COMPONENT
// ============================================
export const GradientEllipse: React.FC<GradientEllipseProps> = ({
  color,
  size = 600,
  width: widthProp,
  height: heightProp,
  style,
}) => {
  const gradientColor = colorMap[color];
  const gradientId = `${color}GradientSmooth`;

  // Use width/height if provided, otherwise fall back to size
  const width = widthProp ?? size;
  const height = heightProp ?? size;

  return (
    <View
      style={[
        {
          position: "absolute",
          bottom: -180,
          right: -200,
          width,
          height,
        },
        style,
      ]}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <RadialGradient
            id={gradientId}
            cx="50%"
            cy="50%"
            rx="50%"
            ry="50%"
          >
            {/* Visible gradient - matches exercise card gradients */}
            <Stop offset="0%" stopColor={gradientColor} stopOpacity="0.35" />
            <Stop offset="25%" stopColor={gradientColor} stopOpacity="0.25" />
            <Stop offset="50%" stopColor={gradientColor} stopOpacity="0.15" />
            <Stop offset="75%" stopColor={gradientColor} stopOpacity="0.06" />
            <Stop offset="100%" stopColor={gradientColor} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse
          cx={width / 2}
          cy={height / 2}
          rx={width / 2}
          ry={height / 2}
          fill={`url(#${gradientId})`}
        />
      </Svg>
    </View>
  );
};

export default GradientEllipse;
