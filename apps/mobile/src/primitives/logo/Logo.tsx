/**
 * SteadySelf Design System - Logo
 *
 * Primary logo, logo with wordmark variants
 * Based on Figma design specifications
 */
import React from "react";
import { View, StyleSheet, ViewStyle } from "react-native";
import Svg, { G, Path, ClipPath, Rect, Defs } from "react-native-svg";
import { colors } from "../colors";
import { radius } from "../radius";

// ============================================
// LOGO SVG COMPONENT
// ============================================
interface LogoSvgProps {
  width?: number;
  height?: number;
}

/**
 * Primary Logo SVG - The colorful pinwheel mark
 */
export const LogoSvg: React.FC<LogoSvgProps> = ({
  width = 41,
  height = 36,
}) => {
  const scale = width / 41;
  const scaledHeight = 36 * scale;

  return (
    <Svg width={width} height={scaledHeight} viewBox="0 0 41 36" fill="none">
      <G clipPath="url(#clip0_logo)">
        <Path
          d="M20.3539 21.2334C21.7535 12.1717 13.2695 9.53296 13.2695 9.53296L5.77148 22.4193C13.5793 15.146 20.3539 21.2334 20.3539 21.2334Z"
          fill={colors.logo.red}
        />
        <Path
          d="M20.3539 21.2334C19.7673 21.4222 16.2416 22.6144 14.6329 26.2347C13.2286 29.3962 13.8277 33.1803 16.1551 36.0001H35.8562C16.5089 32.2815 20.3539 21.2334 20.3539 21.2334Z"
          fill={colors.logo.yellow}
        />
        <Path
          d="M20.3535 21.2333C20.3535 21.2333 27.7556 27.7264 33.788 19.9428L26.7114 7.78052C26.7114 7.78052 30.2371 18.3449 20.3551 21.2333H20.3535Z"
          fill={colors.logo.blue}
        />
        <Path
          d="M40.605 31.6619L35.035 22.0869L33.788 19.9443C27.7556 27.7264 20.3535 21.2348 20.3535 21.2348C20.3535 21.2348 16.5086 32.283 35.8559 36.0016H38.0795C40.3236 36.0016 41.7263 33.5906 40.6035 31.6619H40.605Z"
          fill={colors.logo.green}
        />
        <Path
          d="M14.6329 26.2363C16.2416 22.616 19.7673 21.4222 20.3539 21.235C20.3539 21.235 13.5792 15.1476 5.77144 22.4209L4.7477 24.1811L0.394826 31.662C-0.727987 33.5908 0.674744 36.0017 2.9188 36.0017H16.1551C13.8261 33.1819 13.227 29.3978 14.6329 26.2363Z"
          fill={colors.logo.orange}
        />
        <Path
          d="M20.3536 21.2333C30.2356 18.3449 26.7099 7.78049 26.7099 7.78049L25.4314 5.58335L23.0238 1.44655C21.901 -0.482185 19.0939 -0.482185 17.9727 1.44655L14.6263 7.19688L13.2676 9.53134C13.2676 9.53134 21.7516 12.1701 20.352 21.2317L20.3536 21.2333Z"
          fill={colors.logo.purple}
        />
      </G>
      <Defs>
        <ClipPath id="clip0_logo">
          <Rect width="41" height="36" fill="white" />
        </ClipPath>
      </Defs>
    </Svg>
  );
};

// ============================================
// LOGO VARIANTS
// ============================================
export interface LogoProps {
  /** Size variant */
  size?: "sm" | "md" | "lg" | "xl" | "2xl" | "3xl";
  /** Show logo on dark background container */
  withBackground?: boolean;
  /** Custom style for container */
  style?: ViewStyle;
}

const logoSizes = {
  sm: { width: 24, height: 21 },
  md: { width: 36, height: 32 },
  lg: { width: 41, height: 36 },
  xl: { width: 52, height: 46 },
  "2xl": { width: 72, height: 63 },
  "3xl": { width: 96, height: 84 },
};

const containerSizes = {
  sm: 40,
  md: 56,
  lg: 64,
  xl: 80,
  "2xl": 100,
  "3xl": 120,
};

/**
 * Primary Logo - Just the pinwheel mark
 */
export const Logo: React.FC<LogoProps> = ({
  size = "md",
  withBackground = false,
  style,
}) => {
  const { width, height } = logoSizes[size];

  if (withBackground) {
    return (
      <View
        style={[
          styles.container,
          { width: containerSizes[size], height: containerSizes[size] },
          style,
        ]}
      >
        <LogoSvg width={width} height={height} />
      </View>
    );
  }

  return (
    <View style={style}>
      <LogoSvg width={width} height={height} />
    </View>
  );
};

// ============================================
// APP ICON (Logo on dark rounded square)
// ============================================
export interface AppIconProps {
  /** Size of the icon */
  size?: number;
  /** Border radius style */
  variant?: "squircle" | "rounded";
  /** Custom style */
  style?: ViewStyle;
}

/**
 * App Icon - Logo on dark background with rounded corners
 * Used for app icon display and home page
 */
export const AppIcon: React.FC<AppIconProps> = ({
  size = 64,
  variant = "rounded",
  style,
}) => {
  const logoWidth = size * 0.63; // Logo takes ~63% of container
  const borderRadiusValue = variant === "squircle" ? size * 0.22 : radius.md;

  return (
    <View
      style={[
        styles.appIconContainer,
        {
          width: size,
          height: size,
          borderRadius: borderRadiusValue,
        },
        style,
      ]}
    >
      <LogoSvg width={logoWidth} height={logoWidth * (36 / 41)} />
    </View>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.product.black,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  appIconContainer: {
    backgroundColor: colors.product.darkSurface,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
});

export default Logo;
