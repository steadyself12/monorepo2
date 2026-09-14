/**
 * Login - Forgot Password Screen
 *
 * Password reset email form
 */
import React, { useState } from 'react';
import {
  Screen,
  HomeIndicator,
  Flex,
  Box,
  Typography,
  ArrowLeftIcon,
  colors,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { useAuth } from '../../services/auth';

// ============================================
// TYPES
// ============================================
export interface LoginForgotPasswordProps {
  /** Called when back is pressed */
  onBack?: () => void;
  /** Called when reset email is sent successfully */
  onEmailSent?: () => void;
}

// ============================================
// LOGIN FORGOT PASSWORD SCREEN
// ============================================
export const LoginForgotPassword: React.FC<LoginForgotPasswordProps> = ({
  onBack,
  onEmailSent,
}) => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const { sendPasswordResetEmail, isLoading } = useAuth();

  const handleSubmit = async () => {
    if (!email) return;

    setError(null);
    const result = await sendPasswordResetEmail(email);

    if (result.success) {
      setSuccess(true);
      // Optionally navigate back after showing success
      setTimeout(() => {
        onEmailSent?.();
      }, 2000);
    } else {
      setError(result.error || 'Failed to send reset email');
    }
  };

  if (success) {
    return (
      <Screen>
        <Flex flex={1} px="default" justify="center" align="center">
          <Typography variant="h2" align="center" color="primary">
            Check your email
          </Typography>
          <Box pt="md">
            <Typography variant="body" align="center" color="secondary">
              We've sent a password reset link to {email}
            </Typography>
          </Box>
        </Flex>
        <HomeIndicator />
      </Screen>
    );
  }

  return (
    <Screen keyboardAvoiding>
      <Flex flex={1} px="default" justify="space-between">
        {/* Header */}
        <Flex gap="xs" pt="default">
          <IconButton
            icon={<ArrowLeftIcon />}
            variant="ghost"
            size="medium"
            onPress={onBack}
            accessibilityLabel="Go back"
            style={{ alignSelf: 'flex-start' }}
          />

          <Typography variant="h2" align="center" color="primary">
            Forgot password?
          </Typography>
          <Typography variant="body" align="center" color="secondary">
            Enter your email and we'll send you a link to reset your password.
          </Typography>
        </Flex>

        {/* Form */}
        <Flex gap="md" flex={1} justify="center">
          <Box>
            <Typography variant="body-sm" color="primary" style={{ marginBottom: 8 }}>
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
              state={error ? 'error' : undefined}
            />
          </Box>

          {/* Error Message */}
          {error && (
            <Flex row align="center" gap="xs">
              <Typography variant="body-sm" color="error">
                {error}
              </Typography>
            </Flex>
          )}
        </Flex>

        {/* Submit Button */}
        <Flex px="default" pt="default" pb="sm">
          <Button
            label={isLoading ? 'Sending...' : 'Send Reset Link'}
            variant="filled"
            onPress={handleSubmit}
            disabled={!email || isLoading}
            fullWidth
            style={{
              backgroundColor: colors.product.white,
              opacity: (!email || isLoading) ? 0.5 : 1,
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

export default LoginForgotPassword;
