/**
 * Onboarding - Email Sign Up Screen
 *
 * Email and password sign up form
 * Based on Figma design: node 135-21562, 135-21579
 */
import React, { useState } from "react";
import { ScrollView, KeyboardAvoidingView, Platform } from "react-native";
import {
  Screen,
  HomeIndicator,
  Flex,
  Box,
  Typography,
  ArrowLeftIcon,
  colors,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Input } from "../../components/Input";
import { Button } from "../../components/Button";
import { useAuth } from "../../services/auth";

// ============================================
// TYPES
// ============================================
export interface OnboardingEmailSignUpProps {
  /** Called when back is pressed */
  onBack?: () => void;
  /** Called when form is submitted successfully */
  onSubmit?: (email: string, requiresEmailVerification: boolean) => void;
  /** Initial email value */
  initialEmail?: string;
  /** Initial password value */
  initialPassword?: string;
}

// ============================================
// ONBOARDING EMAIL SIGN UP SCREEN
// ============================================
export const OnboardingEmailSignUp: React.FC<OnboardingEmailSignUpProps> = ({
  onBack,
  onSubmit,
  initialEmail = "",
  initialPassword = "",
}) => {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState(initialPassword);
  const [error, setError] = useState<string | null>(null);
  const { signUpWithEmail, isLoading } = useAuth();

  const handleSubmit = async () => {
    if (!email || !password) return;

    setError(null);

    try {
      const result = await signUpWithEmail({ email, password });

      if (result.success) {
        onSubmit?.(email, result.requiresEmailVerification);
      } else {
        setError(result.error || "Sign up failed");
      }
    } catch (err) {
      setError("An unexpected error occurred");
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Flex flex={1} px="default">
            {/* Header */}
            <Flex gap="xs" pt="default">
              <IconButton
                icon={<ArrowLeftIcon />}
                variant="ghost"
                size="medium"
                onPress={onBack}
                accessibilityLabel="Go back"
                style={{ alignSelf: "flex-start" }}
              />

              <Typography variant="h2" align="center" color="primary">
                Sign Up
              </Typography>
              <Typography variant="body" align="center" color="secondary">
                Find your steady self
              </Typography>
            </Flex>

            {/* Form - with spacing from header */}
            <Flex gap="md" pt="xl" pb="lg">
              <Box>
                <Typography
                  variant="body-sm"
                  color="primary"
                  style={{ marginBottom: 8 }}
                >
                  Email
                </Typography>
                <Input
                  variant="onboarding"
                  placeholder="Enter your email"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  state={error ? "error" : undefined}
                />
              </Box>

              <Box>
                <Typography
                  variant="body-sm"
                  color="primary"
                  style={{ marginBottom: 8 }}
                >
                  Password
                </Typography>
                <Input
                  variant="onboarding"
                  placeholder="Password"
                  value={password}
                  onChangeText={setPassword}
                  isPassword
                  state={error ? "error" : undefined}
                />
              </Box>

              {/* Error Message */}
              {error && (
                <Flex
                  row
                  align="center"
                  gap="xs"
                  style={{
                    backgroundColor: "rgba(220, 53, 88, 0.15)",
                    padding: 12,
                    borderRadius: 8,
                    borderLeftWidth: 3,
                    borderLeftColor: colors.semantic?.error || "#DC3558",
                  }}
                >
                  <Typography variant="body-sm" color="error">
                    {error}
                  </Typography>
                </Flex>
              )}
            </Flex>

            {/* Spacer to push button down */}
            <Flex flex={1} />

            {/* Submit Button */}
            <Flex pt="default" pb="sm">
              <Button
                label={isLoading ? "Creating account..." : "Create an account"}
                variant="filled"
                onPress={handleSubmit}
                disabled={!email || !password || isLoading}
                fullWidth
                style={{
                  backgroundColor: colors.product.white,
                  opacity: !email || !password || isLoading ? 0.5 : 1,
                }}
                labelStyle={{
                  color: colors.product.black,
                }}
              />
            </Flex>
          </Flex>
        </ScrollView>
      </KeyboardAvoidingView>

      <HomeIndicator />
    </Screen>
  );
};

export default OnboardingEmailSignUp;
