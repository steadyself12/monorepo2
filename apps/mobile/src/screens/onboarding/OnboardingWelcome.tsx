/**
 * Onboarding - Welcome Screen
 *
 * Welcome screen with logo, brand name, tagline, and action buttons
 * Based on Figma design: node 135-21663
 */
import React from 'react';
import {
  Screen,
  HomeIndicator,
  Flex,
  Center,
  Logo,
  Typography,
  colors,
} from '../../primitives';
import { Button } from '../../components/Button';

// ============================================
// TYPES
// ============================================
export interface OnboardingWelcomeProps {
  /** Called when "Let's get started" is pressed */
  onGetStarted?: () => void;
  /** Called when "I already have an account" is pressed */
  onHaveAccount?: () => void;
}

// ============================================
// ONBOARDING WELCOME SCREEN
// ============================================
export const OnboardingWelcome: React.FC<OnboardingWelcomeProps> = ({
  onGetStarted,
  onHaveAccount,
}) => {
  return (
    <Screen>
      <Flex flex={1} px="default" justify="space-between">
        {/* Logo and Branding */}
        <Center flex={1} gap="md" pt="xxl">
          <Logo size="xl" />
          <Typography variant="h1" align="center" color="primary">
            steadyself
          </Typography>
          <Typography variant="body" align="center" color="secondary">
            become your steady self
          </Typography>
        </Center>

        {/* Action Buttons */}
        <Flex gap="sm" px="default" pt="default" pb="sm">
          <Button
            label="Let's get started"
            variant="filled"
            onPress={onGetStarted}
            fullWidth
          />
          <Button
            label="I already have an account"
            variant="outlined"
            onPress={onHaveAccount}
            fullWidth
            style={{
              backgroundColor: colors.button.secondary,
              borderColor: colors.product.white,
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

export default OnboardingWelcome;
