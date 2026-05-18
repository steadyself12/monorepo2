/**
 * Onboarding - Email Verification Screen
 *
 * Email verification confirmation screen
 * Based on Figma design: node 135-21596
 */
import React, { useState } from "react";
import { View, StyleSheet, Alert, Linking, Platform } from "react-native";
import {
  Screen,
  HomeIndicator,
  Flex,
  Typography,
  Logo,
  BlurredLogo,
  colors,
} from "../../primitives";
import { Button } from "../../components/Button";
import { useAuth } from "../../services/auth";

// ============================================
// TYPES
// ============================================
export interface OnboardingEmailVerificationProps {
  /** The email address to verify */
  email: string;
  /** Called when back is pressed */
  onBack?: () => void;
  /** Called when verification is confirmed/skipped */
  onContinue?: () => void;
}

// ============================================
// ONBOARDING EMAIL VERIFICATION SCREEN
// ============================================
export const OnboardingEmailVerification: React.FC<
  OnboardingEmailVerificationProps
> = ({ email, onBack, onContinue }) => {
  const [isResending, setIsResending] = useState(false);
  const { resendVerificationEmail } = useAuth();

  const handleOpenEmail = async () => {
    // Platform-specific email app opening
    // Prioritize Gmail (most common), then fallback to native Mail, then Outlook
    try {
      if (Platform.OS === "ios") {
        // Try Gmail first (most users have it)
        const canOpenGmail = await Linking.canOpenURL("googlegmail://");
        if (canOpenGmail) {
          await Linking.openURL("googlegmail://");
          return;
        }
        // Try native Mail app
        const canOpenMail = await Linking.canOpenURL("message://");
        if (canOpenMail) {
          await Linking.openURL("message://");
          return;
        }
        // Try Outlook
        const canOpenOutlook = await Linking.canOpenURL("ms-outlook://");
        if (canOpenOutlook) {
          await Linking.openURL("ms-outlook://");
          return;
        }
        // Try Yahoo Mail
        const canOpenYahoo = await Linking.canOpenURL("ymail://");
        if (canOpenYahoo) {
          await Linking.openURL("ymail://");
          return;
        }
        Alert.alert(
          "Open Email",
          "Please open your email app to verify your account.",
        );
      } else {
        // Android: Try Gmail first, then use intent launcher
        const canOpenGmail = await Linking.canOpenURL("googlegmail://");
        if (canOpenGmail) {
          await Linking.openURL("googlegmail://");
          return;
        }
        // Try intent launcher for email category
        try {
          const IntentLauncher = require("expo-intent-launcher");
          await IntentLauncher.startActivityAsync(
            "android.intent.action.MAIN",
            {
              category: "android.intent.category.APP_EMAIL",
            },
          );
        } catch {
          Alert.alert(
            "Open Email",
            "Please open your email app to verify your account.",
          );
        }
      }
    } catch {
      Alert.alert(
        "Open Email",
        "Please open your email app to verify your account.",
      );
    }
  };

  const handleResendEmail = async () => {
    if (!email || isResending) return;

    setIsResending(true);

    const result = await resendVerificationEmail(email);

    setIsResending(false);

    if (result.success) {
      Alert.alert(
        "Email Sent",
        "We've sent another verification link to your email.",
      );
    } else {
      Alert.alert("Error", result.error || "Failed to send verification email");
    }
  };

  return (
    <Screen>
      {/* Blurred Logo - Centered horizontally, positioned in middle */}
      <View style={styles.logoContainer}>
        <BlurredLogo width={500} height={500} />
      </View>

      <Flex flex={1} px="default" justify="space-between" mt="default">
        {/* Header */}
        <Flex gap="md" pt="default">
          <Logo size="sm" />

          <Typography variant="h2" color="primary">
            Check your email
          </Typography>
          <Typography variant="body" color="secondary">
            We've sent a verification link to:
          </Typography>
          <Typography
            variant="body"
            color="primary"
            style={{ fontWeight: "600" }}
          >
            {email}
          </Typography>
          <Typography variant="body" color="secondary">
            Click the link in your email to verify your account and continue.
          </Typography>
        </Flex>

        {/* Action Buttons */}
        <Flex gap="sm" px="default" pt="default" pb="sm">
          <Button
            label={isResending ? "Sending..." : "Resend email"}
            variant="ghost"
            onPress={handleResendEmail}
            disabled={isResending}
            fullWidth
            labelStyle={{
              color: colors.text.secondary,
            }}
          />
          <Button
            label="Open Email"
            variant="filled"
            onPress={handleOpenEmail}
            fullWidth
            style={{
              backgroundColor: colors.product.white,
            }}
            labelStyle={{
              color: colors.product.black,
            }}
          />
        </Flex>
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

const styles = StyleSheet.create({
  logoContainer: {
    position: "absolute",
    top: "35%",
    left: 0,
    right: 0,
    alignItems: "center",
    justifyContent: "center",
  },
});

export default OnboardingEmailVerification;
