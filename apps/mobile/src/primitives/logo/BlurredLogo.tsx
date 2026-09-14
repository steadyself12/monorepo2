/**
 * steadyself Design System - Blurred Logo Primitive
 *
 * Uses React Native Skia to render the logo paths with a real Gaussian blur filter
 * This works on iOS, Android, and supports animations
 */
import React from "react";
import { ViewStyle } from "react-native";
import { Canvas, Group, Path, Blur } from "@shopify/react-native-skia";

// ============================================
// TYPES
// ============================================
export interface BlurredLogoProps {
  /** Custom width */
  width?: number;
  /** Custom height */
  height?: number;
  /** Blur intensity (default: 34 to match original SVG) */
  blur?: number;
  /** Custom style */
  style?: ViewStyle;
}

// ============================================
// VIBRANT COLORS (higher saturation than base logo colors)
// ============================================
const VIBRANT_COLORS = {
  red: "#FF3030", // More vivid red
  yellow: "#FFE014", // Brighter yellow
  blue: "#14B4FF", // More vivid cyan-blue
  green: "#30E858", // Brighter green
  orange: "#FFB414", // More vivid orange
  purple: "#C040D8", // More vivid purple/magenta
};

// ============================================
// LOGO PATH DATA
// ============================================
// Original paths from the SVG, using the viewBox coordinates
const LOGO_PATHS = [
  {
    // Red
    d: "M174.914 180.911C182.265 132.724 137.701 118.693 137.701 118.693L98.3157 187.217C139.328 148.54 174.914 180.911 174.914 180.911Z",
    color: VIBRANT_COLORS.red,
  },
  {
    // Yellow
    d: "M174.914 180.899C171.833 181.903 153.313 188.243 144.863 207.494C137.487 224.306 140.634 244.428 152.859 259.423H256.345C154.718 239.648 174.914 180.899 174.914 180.899Z",
    color: VIBRANT_COLORS.yellow,
  },
  {
    // Blue
    d: "M174.913 180.916C174.913 180.916 213.795 215.444 245.481 174.054L208.31 109.38C208.31 109.38 226.83 165.557 174.922 180.916H174.913Z",
    color: VIBRANT_COLORS.blue,
  },
  {
    // Green
    d: "M281.29 236.37L252.032 185.454L245.482 174.061C213.795 215.443 174.914 180.923 174.914 180.923C174.914 180.923 154.717 239.673 256.344 259.447H268.024C279.812 259.447 287.18 246.626 281.282 236.37H281.29Z",
    color: VIBRANT_COLORS.green,
  },
  {
    // Orange
    d: "M144.862 207.513C153.312 188.262 171.832 181.914 174.913 180.918C174.913 180.918 139.327 148.548 98.3149 187.225L92.9374 196.585L70.0728 236.366C64.175 246.622 71.5432 259.442 83.3307 259.442H152.858C140.624 244.448 137.477 224.325 144.862 207.513Z",
    color: VIBRANT_COLORS.orange,
  },
  {
    // Purple
    d: "M174.914 180.91C226.822 165.551 208.302 109.374 208.302 109.374L201.586 97.6901L188.94 75.6922C183.042 65.4359 168.297 65.4359 162.408 75.6922L144.83 106.27L137.693 118.684C137.693 118.684 182.257 132.716 174.905 180.902L174.914 180.91Z",
    color: VIBRANT_COLORS.purple,
  },
];

// Original SVG viewBox: "0 0 352 327" with logo at transform="translate(68 68)"
// Logo actual bounds: width=215.854, height=191
const ORIGINAL_WIDTH = 351.854;
const ORIGINAL_HEIGHT = 327;

// ============================================
// BLURRED LOGO COMPONENT
// ============================================
export const BlurredLogo: React.FC<BlurredLogoProps> = ({
  width = 400,
  height,
  blur = 34,
  style,
}) => {
  // Calculate height maintaining aspect ratio if not provided
  const aspectRatio = ORIGINAL_HEIGHT / ORIGINAL_WIDTH;
  const finalWidth = width;
  const finalHeight = height || width * aspectRatio;

  // Scale factor to fit the logo into the component size
  const scaleX = finalWidth / ORIGINAL_WIDTH;
  const scaleY = finalHeight / ORIGINAL_HEIGHT;
  const scale = Math.min(scaleX, scaleY);

  // Center offset
  const offsetX = (finalWidth - ORIGINAL_WIDTH * scale) / 2;
  const offsetY = (finalHeight - ORIGINAL_HEIGHT * scale) / 2;

  return (
    <Canvas style={[{ width: finalWidth, height: finalHeight }, style]}>
      <Group
        transform={[
          { translateX: offsetX },
          { translateY: offsetY },
          { scale: scale },
        ]}
      >
        <Group>
          {/* Apply Gaussian blur to all paths */}
          <Blur blur={blur} />

          {/* Render all logo paths */}
          {LOGO_PATHS.map((path, index) => (
            <Path key={index} path={path.d} color={path.color} />
          ))}
        </Group>
      </Group>
    </Canvas>
  );
};

export default BlurredLogo;
