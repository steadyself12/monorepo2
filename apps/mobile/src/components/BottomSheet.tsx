/**
 * steadyself Design System - BottomSheet
 *
 * Bottom sheet component for modal content
 * Based on Figma design specifications
 */
import React from "react";
import {
  View,
  StyleSheet,
  Modal,
  TouchableWithoutFeedback,
  Pressable,
  ViewStyle,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { colors } from "../primitives/colors";
import { radius } from "../primitives/radius";
import { spacing } from "../primitives/spacing";
import { IconButton } from "./IconButton";
import { ArrowLeftIcon } from "../primitives";

// ============================================
// BOTTOM SHEET TYPES
// ============================================
export type BottomSheetVariant = "light" | "dark";

export interface BottomSheetProps {
  /** Whether the bottom sheet is visible */
  visible: boolean;
  /** Called when the sheet should close */
  onClose: () => void;
  /** Children content */
  children: React.ReactNode;
  /** Variant - light for onboarding, dark for in-app */
  variant?: BottomSheetVariant;
  /** Show back button */
  showBackButton?: boolean;
  /** Back button press handler */
  onBackPress?: () => void;
  /** Show handle indicator at top */
  showHandle?: boolean;
  /** Custom container style */
  style?: ViewStyle;
  /** Test ID for testing */
  testID?: string;
}

// ============================================
// BOTTOM SHEET COMPONENT
// ============================================
export const BottomSheet: React.FC<BottomSheetProps> = ({
  visible,
  onClose,
  children,
  variant = "light",
  showBackButton = true,
  onBackPress,
  showHandle = false,
  style,
  testID,
}) => {
  const isLight = variant === "light";

  const containerStyle: ViewStyle = {
    backgroundColor: isLight
      ? colors.product.white
      : colors.product.darkSurface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.default,
    paddingBottom: spacing.xl, // Extra padding for home indicator
  };

  const handleBackPress = () => {
    if (onBackPress) {
      onBackPress();
    } else {
      onClose();
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      testID={testID}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <KeyboardAvoidingView
              behavior={Platform.OS === "ios" ? "padding" : "height"}
              style={styles.keyboardView}
            >
              <View style={[containerStyle, style]}>
                {/* Handle indicator */}
                {showHandle && (
                  <View style={styles.handleContainer}>
                    <View
                      style={[
                        styles.handle,
                        {
                          backgroundColor: isLight
                            ? colors.neutralLight[300]
                            : colors.neutralDark[300],
                        },
                      ]}
                    />
                  </View>
                )}

                {/* Back button header */}
                {showBackButton && (
                  <View style={styles.header}>
                    <IconButton
                      icon={
                        <ArrowLeftIcon
                          color={
                            isLight
                              ? colors.product.black
                              : colors.product.white
                          }
                        />
                      }
                      variant="ghost"
                      size="medium"
                      onPress={handleBackPress}
                      accessibilityLabel="Go back"
                    />
                  </View>
                )}

                {/* Content */}
                <View style={styles.content}>{children}</View>

                {/* Home indicator */}
                <View style={styles.homeIndicator}>
                  <View
                    style={[
                      styles.homeIndicatorBar,
                      {
                        backgroundColor: isLight
                          ? colors.product.black
                          : colors.product.white,
                      },
                    ]}
                  />
                </View>
              </View>
            </KeyboardAvoidingView>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  keyboardView: {
    justifyContent: "flex-end",
  },
  handleContainer: {
    alignItems: "center",
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
  },
  content: {
    // No top padding - content starts right after header
  },
  homeIndicator: {
    alignItems: "center",
    paddingTop: spacing.lg,
    paddingBottom: spacing.xs,
  },
  homeIndicatorBar: {
    width: 144,
    height: 5,
    borderRadius: 100,
  },
});

export default BottomSheet;
