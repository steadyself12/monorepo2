/**
 * Reset Password Screen
 *
 * Screen for setting a new password after clicking reset link from email.
 * User is already authenticated via the reset token - they just need to enter new password.
 */
import React, { useState, useEffect } from "react";
import {
  TextInput,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  View,
  Alert,
  ScrollView,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  Typography,
  colors,
  spacing,
  XMarkIcon,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Button } from "../../components/Button";
import { authService } from "../../services/auth";
import { supabase } from "../../../lib/supabase";

// ============================================
// TYPES
// ============================================
export interface ResetPasswordProps {
  /** Called when password is successfully reset */
  onSuccess?: () => void;
  /** Called when user closes the screen */
  onClose?: () => void;
}

// ============================================
// EYE ICON COMPONENT
// ============================================
const EyeIcon: React.FC<{
  size?: number;
  color?: string;
  closed?: boolean;
}> = ({ size = 24, color = colors.neutralDark[400], closed = false }) => (
  <View style={{ width: size, height: size }}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {closed ? (
        <>
          <Path
            d="M3 3L21 21"
            stroke={color}
            strokeWidth={1.5}
            strokeLinecap="round"
          />
          <Path
            d="M10.584 10.587C10.2087 10.962 9.99778 11.4708 9.99756 12.0013C9.99734 12.5318 10.2078 13.0408 10.5828 13.4161C10.9578 13.7914 11.4666 14.0023 11.9971 14.0025C12.5276 14.0028 13.0366 13.7923 13.412 13.4173"
            stroke={color}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M9.363 5.365C10.2204 5.11972 11.1082 4.99684 12 5C16 5 19.333 7.333 22 12C21.222 13.361 20.388 14.524 19.497 15.488M17.357 17.349C15.726 18.449 13.942 19 12 19C8 19 4.667 16.667 2 12C3.369 9.605 4.913 7.825 6.632 6.659"
            stroke={color}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <>
          <Path
            d="M12 5C16 5 19.333 7.333 22 12C19.333 16.667 16 19 12 19C8 19 4.667 16.667 2 12C4.667 7.333 8 5 12 5Z"
            stroke={color}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M12 15C13.6569 15 15 13.6569 15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15Z"
            stroke={color}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </Svg>
  </View>
);

// ============================================
// PASSWORD INPUT COMPONENT
// ============================================
interface PasswordInputProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
}

const PasswordInput: React.FC<PasswordInputProps> = ({
  label,
  value,
  onChangeText,
  placeholder = "● ● ● ● ● ● ● ●",
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <Box>
      <Typography variant="body-default" style={{ marginBottom: spacing.xs }}>
        {label}
      </Typography>
      <Box
        borderRadius={16}
        borderWidth={2}
        borderColor={isFocused ? colors.text.primary : colors.neutralDark[400]}
        p="md"
      >
        <Row align="center" justify="space-between">
          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={colors.neutralDark[400]}
            secureTextEntry={!showPassword}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            style={{
              flex: 1,
              fontFamily: "Rubik-Regular",
              fontSize: 16,
              color: colors.text.primary,
              padding: 0,
            }}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TouchableOpacity
            onPress={() => setShowPassword(!showPassword)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <EyeIcon closed={!showPassword} />
          </TouchableOpacity>
        </Row>
      </Box>
    </Box>
  );
};

// ============================================
// RESET PASSWORD SCREEN
// ============================================
export const ResetPassword: React.FC<ResetPasswordProps> = ({
  onSuccess,
  onClose,
}) => {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sessionValid, setSessionValid] = useState<boolean | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);

  // Verify session on mount - user must be authenticated to reset password
  useEffect(() => {
    const checkSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();

        if (__DEV__) {
          console.log("[ResetPassword] Session check:", {
            hasSession: !!session,
            userId: session?.user?.id,
            error: error?.message
          });
        }

        if (error) {
          setSessionError(error.message);
          setSessionValid(false);
          return;
        }

        if (!session) {
          setSessionError("No active session. The reset link may have expired.");
          setSessionValid(false);
          return;
        }

        setSessionValid(true);
      } catch (err) {
        if (__DEV__) {
          console.error("[ResetPassword] Session check error:", err);
        }
        setSessionError("Failed to verify session");
        setSessionValid(false);
      }
    };

    checkSession();
  }, []);

  // Validation
  const passwordsMatch = newPassword === confirmPassword;
  const isValidLength = newPassword.length >= 8;
  const isValid = isValidLength && passwordsMatch && newPassword.length > 0 && sessionValid === true;

  const handleResetPassword = async () => {
    if (!isValid) return;

    // Double-check session before update
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      Alert.alert(
        "Session Expired",
        "Your password reset session has expired. Please request a new reset link.",
        [{ text: "OK", onPress: onClose }]
      );
      return;
    }

    setIsLoading(true);
    try {
      if (__DEV__) {
        console.log("[ResetPassword] Attempting password update...");
      }

      const result = await authService.updatePassword(newPassword);

      if (__DEV__) {
        console.log("[ResetPassword] Update result:", result);
      }

      if (result && result.success) {
        Alert.alert(
          "Password Updated",
          "Your password has been successfully reset.",
          [{ text: "OK", onPress: onSuccess }],
        );
      } else if (result && result.error) {
        Alert.alert("Error", result.error);
      } else {
        Alert.alert("Error", "Failed to update password. Please try again.");
      }
    } catch (error: any) {
      if (__DEV__) {
        console.error("[ResetPassword] Update error:", error);
      }
      Alert.alert("Error", error?.message || "An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  // Show loading while checking session
  if (sessionValid === null) {
    return (
      <Screen>
        <Row align="center" justify="space-between" px="default" py="xxs">
          <Box width={48} height={48} />
          <Typography variant="body-lg-semibold" color="primary">
            Reset password
          </Typography>
          <IconButton
            icon={<XMarkIcon />}
            variant="ghost"
            size="medium"
            onPress={onClose}
            accessibilityLabel="Close"
          />
        </Row>
        <Flex flex={1} align="center" justify="center">
          <Typography variant="body-default" color="secondary">
            Verifying session...
          </Typography>
        </Flex>
        <HomeIndicator />
      </Screen>
    );
  }

  // Show error if session is invalid
  if (sessionValid === false) {
    return (
      <Screen>
        <Row align="center" justify="space-between" px="default" py="xxs">
          <Box width={48} height={48} />
          <Typography variant="body-lg-semibold" color="primary">
            Reset password
          </Typography>
          <IconButton
            icon={<XMarkIcon />}
            variant="ghost"
            size="medium"
            onPress={onClose}
            accessibilityLabel="Close"
          />
        </Row>
        <Flex flex={1} px="default" align="center" justify="center">
          <Typography
            variant="body-default"
            color="secondary"
            style={{ textAlign: "center", marginBottom: spacing.lg }}
          >
            {sessionError || "Unable to verify your session."}
          </Typography>
          <Typography
            variant="body-small"
            color="secondary"
            style={{ textAlign: "center", marginBottom: spacing.xl }}
          >
            Please request a new password reset link from the sign-in screen.
          </Typography>
          <Button
            label="Close"
            variant="filled"
            onPress={onClose}
          />
        </Flex>
        <HomeIndicator />
      </Screen>
    );
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        {/* Header */}
        <Row align="center" justify="space-between" px="default" py="xxs">
          <Box width={48} height={48} />
          <Typography variant="body-lg-semibold" color="primary">
            Reset password
          </Typography>
          <IconButton
            icon={<XMarkIcon />}
            variant="ghost"
            size="medium"
            onPress={onClose}
            accessibilityLabel="Close"
          />
        </Row>

        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Content */}
          <Flex flex={1} px="default" pt="xl">
            <Typography
              variant="body-default"
              color="secondary"
              style={{ marginBottom: spacing.xl }}
            >
              Enter your new password below. Make sure it's at least 8 characters
              long.
            </Typography>

            <Flex gap={32}>
              {/* New Password */}
              <PasswordInput
                label="New password"
                value={newPassword}
                onChangeText={setNewPassword}
              />

              {/* Confirm New Password */}
              <PasswordInput
                label="Confirm new password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
              />

              {/* Validation hints */}
              {newPassword.length > 0 && (
                <Flex gap={8}>
                  <Typography
                    variant="body-small"
                    style={{
                      color: isValidLength
                        ? colors.semantic.success
                        : colors.semantic.error,
                    }}
                  >
                    {isValidLength ? "✓" : "✗"} At least 8 characters
                  </Typography>
                  {confirmPassword.length > 0 && (
                    <Typography
                      variant="body-small"
                      style={{
                        color: passwordsMatch
                          ? colors.semantic.success
                          : colors.semantic.error,
                      }}
                    >
                      {passwordsMatch ? "✓" : "✗"} Passwords match
                    </Typography>
                  )}
                </Flex>
              )}
            </Flex>
          </Flex>
        </ScrollView>

        {/* Reset Password Button */}
        <Box px="default" pt="default">
          <Button
            label={isLoading ? "Updating..." : "Reset Password"}
            variant="filled"
            onPress={handleResetPassword}
            disabled={!isValid || isLoading}
            fullWidth
          />
        </Box>

        <HomeIndicator />
      </KeyboardAvoidingView>
    </Screen>
  );
};

export default ResetPassword;
