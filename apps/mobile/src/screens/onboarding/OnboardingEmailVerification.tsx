/**
 * Onboarding - Email Verification Screen
 *
 * Email verification confirmation screen
 * Based on Figma design: node 135-21596
 */
import React, { useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import {
  Screen,
  HomeIndicator,
  Flex,
  Typography,
  Logo,
  BlurredLogo,
  colors,
} from '../../primitives';
import { Button } from '../../components/Button';
import { useAuth } from '../../services/auth';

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
export const OnboardingEmailVerification: React.FC<OnboardingEmailVerificationProps> = ({
  email,
  onBack,
  onContinue,
}) => {
  const [isResending, setIsResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
  const { resendVerificationEmail } = useAuth();

  const handleResend = async () => {
    if (!email || isResending) return;

    setIsResending(true);
    setResendSuccess(false);

    const result = await resendVerificationEmail(email);

    setIsResending(false);

    if (result.success) {
      setResendSuccess(true);
      // Reset success message after 3 seconds
      setTimeout(() => setResendSuccess(false), 3000);
    } else {
      Alert.alert('Error', result.error || 'Failed to resend verification email');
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
            You're almost there
          </Typography>
          <Typography variant="body" color="secondary">
            We've sent an email verification link to:
          </Typography>
          <Typography variant="body" color="primary" style={{ fontWeight: '600' }}>
            {email}
          </Typography>
          <Typography variant="body" color="secondary">
            Please click the link in your email to continue.
          </Typography>
          {resendSuccess && (
            <Typography variant="body-sm" color="success" align="center">
              Verification email sent!
            </Typography>
          )}
        </Flex>

        {/* Action Buttons */}
        <Flex gap="sm" px="default" pt="default" pb="sm">
          <Button
            label={isResending ? 'Sending...' : 'Resend verification email'}
            variant="ghost"
            onPress={handleResend}
            disabled={isResending}
            fullWidth
            labelStyle={{
              color: colors.text.secondary,
            }}
          />
          <Button
            label="I've verified my email"
            variant="filled"
            onPress={onContinue}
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
    position: 'absolute',
    top: '35%',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default OnboardingEmailVerification;
