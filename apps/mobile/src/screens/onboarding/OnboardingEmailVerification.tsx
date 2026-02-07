/**
 * Onboarding - Email Verification Screen
 *
 * Email verification confirmation screen
 * Based on Figma design: node 135-21596
 */
import React from 'react';
import { View, StyleSheet } from 'react-native';
import {
  Screen,
  HomeIndicator,
  Flex,
  Typography,
  Logo,
  BlurredLogo,
  colors,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { Button } from '../../components/Button';

// ============================================
// TYPES
// ============================================
export interface OnboardingEmailVerificationProps {
  /** Called when back is pressed */
  onBack?: () => void;
  /** Called when "Send link" is pressed */
  onSendLink?: () => void;
}

// ============================================
// ONBOARDING EMAIL VERIFICATION SCREEN
// ============================================
export const OnboardingEmailVerification: React.FC<OnboardingEmailVerificationProps> = ({
  onBack,
  onSendLink,
}) => {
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
            We've sent an email verification link to your inbox.
          </Typography>
          <Typography variant="body" color="secondary">
            Please click the link to continue.
          </Typography>
        </Flex>

        {/* Action Button */}
        <Flex px="default" pt="default" pb="sm">
          <Button
            label="Send link"
            variant="filled"
            onPress={onSendLink}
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
