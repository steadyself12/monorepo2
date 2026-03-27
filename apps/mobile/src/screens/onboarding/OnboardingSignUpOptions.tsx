/**
 * Onboarding - Sign Up Options Screen
 *
 * Sign up screen with social login options in a bottom sheet
 * Based on Figma design: node 135-21701
 */
import React, { useEffect, useRef } from "react";
import { Animated, View, StyleSheet, Dimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Screen,
  Flex,
  Box,
  Typography,
  GoogleIcon,
  AppleIcon,
  ArrowLeftIcon,
  colors,
  BlurredLogo,
  radius,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Button } from "../../components/Button";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

// ============================================
// TYPES
// ============================================
export interface OnboardingSignUpOptionsProps {
  /** Called when back is pressed */
  onBack?: () => void;
  /** Called when Google sign in is selected */
  onGoogleSignUp?: () => void;
  /** Called when Apple sign in is selected */
  onAppleSignUp?: () => void;
  /** Called when Email sign in is selected */
  onEmailSignUp?: () => void;
}

// ============================================
// ONBOARDING SIGN UP OPTIONS SCREEN
// ============================================
export const OnboardingSignUpOptions: React.FC<
  OnboardingSignUpOptionsProps
> = ({ onBack, onGoogleSignUp, onAppleSignUp, onEmailSignUp }) => {
  // Start from bottom of screen
  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  // Use safe area insets for proper bottom padding on both platforms
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom + 16, 24);

  useEffect(() => {
    // Smooth spring animation for bottom sheet
    Animated.parallel([
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 65,
        friction: 10,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <Screen bg="black">
      {/* Blurred Logo - positioned in top area */}
      <Box
        position="absolute"
        top={80}
        left={0}
        right={0}
        style={{ alignItems: "center" }}
      >
        <BlurredLogo width={300} height={300} />
      </Box>

      {/* Bottom Sheet */}
      <Animated.View
        style={[
          styles.bottomSheet,
          {
            transform: [{ translateY: slideAnim }],
            opacity: opacityAnim,
          },
        ]}
      >
        <View
          style={[styles.bottomSheetContent, { paddingBottom: bottomPadding }]}
        >
          {/* Back Button */}
          <IconButton
            icon={<ArrowLeftIcon color={colors.product.black} />}
            variant="ghost"
            size="medium"
            onPress={onBack}
            accessibilityLabel="Go back"
            style={{ marginBottom: 8 }}
          />

          {/* Title and Subtitle */}
          <Flex align="center" gap="xs" mb="xl">
            <Typography variant="h2" align="center" color="black">
              Sign up
            </Typography>
            <Typography
              variant="body"
              align="center"
              style={{ color: colors.text.secondaryDark }}
            >
              No account? No problem - get started below
            </Typography>
          </Flex>

          {/* Sign Up Options */}
          <Flex gap="sm">
            <Button
              label="Continue with Google"
              variant="filled"
              iconLeft={<GoogleIcon size={24} />}
              onPress={onGoogleSignUp}
              fullWidth
              style={{
                backgroundColor: colors.product.black,
              }}
              labelStyle={{
                color: colors.product.white,
              }}
            />
            <Button
              label="Continue with Apple"
              variant="filled"
              iconLeft={<AppleIcon size={24} color={colors.product.white} />}
              onPress={onAppleSignUp}
              fullWidth
              style={{
                backgroundColor: colors.product.black,
              }}
              labelStyle={{
                color: colors.product.white,
              }}
            />
            <Button
              label="Continue with Email"
              variant="outlined"
              onPress={onEmailSignUp}
              fullWidth
              style={{
                backgroundColor: "transparent",
                borderColor: colors.product.black,
              }}
              labelStyle={{
                color: colors.product.black,
              }}
            />
          </Flex>
        </View>
      </Animated.View>
    </Screen>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  bottomSheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.product.white,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    shadowColor: colors.product.black,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  bottomSheetContent: {
    paddingHorizontal: 24,
    paddingTop: 24,
  },
});

export default OnboardingSignUpOptions;
