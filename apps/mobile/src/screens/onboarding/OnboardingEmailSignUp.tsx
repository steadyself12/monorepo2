/**
 * Onboarding - Email Sign Up Screen
 *
 * Email and password sign up form
 * Based on Figma design: node 135-21562, 135-21579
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
  initialEmail = '',
  initialPassword = '',
}) => {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState(initialPassword);
  const [error, setError] = useState<string | null>(null);
  const { signUpWithEmail, isLoading } = useAuth();

  const handleSubmit = async () => {
    if (!email || !password) return;

    setError(null);
    const result = await signUpWithEmail({ email, password });

    if (result.success) {
      onSubmit?.(email, result.requiresEmailVerification);
    } else {
      setError(result.error || 'Sign up failed');
    }
  };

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
            Sign Up
          </Typography>
          <Typography variant="body" align="center" color="secondary">
            Find your steady self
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
            />
            
          </Box>

          <Box>
            <Typography variant="body-sm" color="primary" style={{ marginBottom: 8 }}>
              Password
            </Typography>
            <Input
              variant="onboarding"
              placeholder="Password"
              value={password}
              onChangeText={setPassword}
              isPassword
            />
          </Box>
        </Flex>

        {/* Error Message */}
        {error && (
          <Flex px="default">
            <Typography variant="body-sm" color="error" align="center">
              {error}
            </Typography>
          </Flex>
        )}

        {/* Submit Button */}
        <Flex px="default" pt="default" pb="sm">
          <Button
            label={isLoading ? 'Creating account...' : 'Create an account'}
            variant="filled"
            onPress={handleSubmit}
            disabled={!email || !password || isLoading}
            fullWidth
            style={{
              backgroundColor: colors.button.secondary,
              opacity: (!email || !password || isLoading) ? 0.5 : 1,
            }}
            labelStyle={{
              color: colors.text.primary,
            }}
          />
        </Flex>
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default OnboardingEmailSignUp;
