/**
 * SteadySelf Design System - Blurred Orb Component
 *
 * Soft blurred orb WITHOUT grain texture.
 * Used as background element (e.g., in text chat).
 * Same colors as SamsaraOrb but with heavy blur and no grain.
 */
import React from "react";
import { View, ViewStyle } from "react-native";
import {
  Canvas,
  Circle,
  LinearGradient,
  vec,
  Group,
  BlurMask,
} from "@shopify/react-native-skia";

// ============================================
// TYPES
// ============================================
export type BlurredOrbSize = "sm" | "md" | "lg" | "xl";

export interface BlurredOrbProps {
  /** Preset size or custom numeric size in pixels */
  size?: BlurredOrbSize | number;
  style?: ViewStyle;
  /** Opacity of the orb (0-1) */
  opacity?: number;
}

// ============================================
// SIZE CONFIGURATIONS
// ============================================
const sizeConfig: Record<BlurredOrbSize, number> = {
  sm: 200,
  md: 300,
  lg: 400,
  xl: 500,
};

// ============================================
// SKIA BLURRED ORB (NO GRAIN)
// ============================================
const SkiaBlurredOrb: React.FC<{
  size: number;
}> = React.memo(({ size }) => {
  // Use the size directly - no need for larger canvas since we're just doing blur
  const canvasSize = size;
  const center = canvasSize / 2;

  // Orb dimensions
  const orbRadius = size * 0.35;
  const glowBlur = size * 0.12;

  return (
    <Canvas
      style={{
        width: canvasSize,
        height: canvasSize,
      }}
    >
      {/* LAYER 1: Outer soft glow */}
      <Circle cx={center} cy={center} r={orbRadius * 1.3}>
        <LinearGradient
          start={vec(center, center - orbRadius * 1.3)}
          end={vec(center, center + orbRadius * 1.3)}
          colors={[
            "rgba(73, 163, 255, 0.3)",
            "rgba(163, 141, 242, 0.2)",
            "rgba(163, 141, 242, 0)",
          ]}
        />
        <BlurMask blur={glowBlur * 1.5} style="normal" />
      </Circle>

      {/* LAYER 2: Main gradient glow */}
      <Circle cx={center} cy={center} r={orbRadius}>
        <LinearGradient
          start={vec(center, center - orbRadius)}
          end={vec(center, center + orbRadius)}
          colors={["#49A3FF", "#A38DF2"]}
        />
        <BlurMask blur={glowBlur} style="normal" />
      </Circle>

      {/* LAYER 3: Cream to purple overlay - 25% opacity */}
      <Group opacity={0.25}>
        <Circle cx={center} cy={center} r={orbRadius}>
          <LinearGradient
            start={vec(center, center - orbRadius)}
            end={vec(center, center + orbRadius)}
            colors={["#F2E4BB", "#A38DF2"]}
          />
          <BlurMask blur={glowBlur * 0.8} style="normal" />
        </Circle>
      </Group>

      {/* LAYER 4: Inner cream highlight - 50% opacity */}
      <Group opacity={0.5}>
        <Circle cx={center} cy={center} r={orbRadius * 0.7}>
          <LinearGradient
            start={vec(center, center - orbRadius * 0.7)}
            end={vec(center, center + orbRadius * 0.7)}
            colors={["#F2E4BB", "rgba(144, 142, 140, 0)"]}
          />
          <BlurMask blur={glowBlur * 0.5} style="normal" />
        </Circle>
      </Group>
    </Canvas>
  );
});

// ============================================
// BLURRED ORB COMPONENT
// ============================================
export const BlurredOrb: React.FC<BlurredOrbProps> = ({
  size = "lg",
  style,
  opacity = 0.7,
}) => {
  // Support both preset sizes and custom numeric sizes
  const orbSize = typeof size === "number" ? size : sizeConfig[size];

  return (
    <View
      style={[
        {
          width: orbSize,
          height: orbSize,
          opacity,
        },
        style,
      ]}
    >
      <SkiaBlurredOrb size={orbSize} />
    </View>
  );
};

export default BlurredOrb;
