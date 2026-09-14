/**
 * steadyself Design System - Screen Component
 *
 * A screen container primitive with SafeAreaView, StatusBar, and common layout.
 * Used as the root component for all screens.
 */
import React from "react";
import {
  View,
  StatusBar,
  StatusBarStyle,
  KeyboardAvoidingView,
  Platform,
  ViewStyle,
  StyleProp,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "./colors";

// ============================================
// TYPES
// ============================================
export interface ScreenProps {
  children: React.ReactNode;
  /** Background color preset */
  bg?: "black" | "white" | "surface";
  /** Custom background color */
  bgColor?: string;
  /** Status bar style */
  statusBar?: StatusBarStyle;
  /** Enable keyboard avoiding behavior */
  keyboardAvoiding?: boolean;
  /** Keyboard vertical offset */
  keyboardOffset?: number;
  /** Additional style for the outer container */
  style?: StyleProp<ViewStyle>;
  /** Additional style for the safe area */
  safeAreaStyle?: StyleProp<ViewStyle>;
  /** Test ID */
  testID?: string;
}

// ============================================
// HELPER FUNCTIONS
// ============================================
const getBgColor = (bg: ScreenProps["bg"]): string => {
  switch (bg) {
    case "white":
      return colors.product.white;
    case "surface":
      return colors.product.darkSurface;
    case "black":
    default:
      return colors.product.black;
  }
};

// ============================================
// SCREEN COMPONENT
// ============================================
export const Screen: React.FC<ScreenProps> = ({
  children,
  bg = "black",
  bgColor,
  statusBar = "light-content",
  keyboardAvoiding = false,
  keyboardOffset = 0,
  style,
  safeAreaStyle,
  testID,
}) => {
  const backgroundColor = bgColor || getBgColor(bg);

  const content = (
    <View style={[{ flex: 1, backgroundColor }, style]} testID={testID}>
      <StatusBar barStyle={statusBar} backgroundColor={backgroundColor} />
      <SafeAreaView style={[{ flex: 1 }, safeAreaStyle]}>
        {children}
      </SafeAreaView>
    </View>
  );

  if (keyboardAvoiding) {
    return (
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={keyboardOffset}
      >
        <StatusBar barStyle={statusBar} backgroundColor={backgroundColor} />
        <SafeAreaView style={[{ flex: 1 }, safeAreaStyle]}>
          {children}
        </SafeAreaView>
      </KeyboardAvoidingView>
    );
  }

  return content;
};

// ============================================
// HOME INDICATOR COMPONENT
// ============================================
export interface HomeIndicatorProps {
  color?: string;
}

/**
 * HomeIndicator - A spacer component for bottom safe area
 * Note: iOS handles the home indicator natively, so this just provides
 * consistent bottom spacing. On Android, it provides equivalent spacing.
 * The actual visual indicator is handled by the OS.
 */
export const HomeIndicator: React.FC<HomeIndicatorProps> = () => {
  // Just return a small spacer - the OS handles the actual home indicator
  // This prevents duplicate indicators and works on both platforms
  return <View style={{ height: Platform.OS === "ios" ? 8 : 16 }} />;
};

export default Screen;
