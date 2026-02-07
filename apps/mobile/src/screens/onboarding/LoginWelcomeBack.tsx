/**
 * Login - Welcome Back Screen
 *
 * Email and password login form
 * Based on Figma design: node 135-21615, 135-21629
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
import { TouchableOpacity } from 'react-native';
import { useAuth } from '../../services/auth';

// ============================================
// TYPES
// ============================================
export interface LoginWelcomeBackProps {
  /** Called when back is pressed */
  onBack?: () => void;
  /** Called when form is submitted */
  onSubmit?: (email: string, password: string) => void;
  /** Show error state (legacy prop, now handled internally) */
  showError?: boolean;
  /** Error message (legacy prop, now handled internally) */
  errorMessage?: string;
  /** Called when forgot password is pressed */
  onForgotPassword?: () => void;
}

// ============================================
// LOGIN WELCOME BACK SCREEN
// ============================================
export const LoginWelcomeBack: React.FC<LoginWelcomeBackProps> = ({
  onBack,
  onSubmit,
  onForgotPassword,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { signInWithEmail, isLoading } = useAuth();

  const handleSubmit = async () => {
    if (!email || !password) return;

    setError(null);
    const result = await signInWithEmail({ email, password });

    if (result.success) {
      onSubmit?.(email, password);
    } else {
      setError(result.error || 'Sign in failed');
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
            Welcome back
          </Typography>
          <Typography variant="body" align="center" color="secondary">
            Return to your steady self.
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

          <Box>
            <Flex row justify="space-between" align="center" style={{ marginBottom: 8 }}>
              <Typography variant="body-sm" color="primary">
                Password
              </Typography>
              <TouchableOpacity onPress={onForgotPassword}>
                <Typography variant="body-sm" color="secondary">
                  Forgot password?
                </Typography>
              </TouchableOpacity>
            </Flex>
            <Input
              variant="onboarding"
              placeholder="Password"
              value={password}
              onChangeText={setPassword}
              isPassword
              state={error ? 'error' : undefined}
            />
          </Box>

          {/* Error Message */}
          {error && (
            <Flex row align="center" gap="xs">
              <Typography variant="body-sm" color="error">
                ⓘ {error}
              </Typography>
            </Flex>
          )}
        </Flex>

        {/* Submit Button */}
        <Flex px="default" pt="default" pb="sm">
          <Button
            label={isLoading ? 'Signing in...' : 'Log In'}
            variant="filled"
            onPress={handleSubmit}
            disabled={!email || !password || isLoading}
            fullWidth
            style={{
              backgroundColor: colors.product.white,
              opacity: (!email || !password || isLoading) ? 0.5 : 1,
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

export default LoginWelcomeBack;
