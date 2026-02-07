/**
 * Onboarding - Enable Microphone Screen
 *
 * Microphone permission request screen
 * Based on Figma design: node 135-21870
 */
import React from 'react';
import {
  Screen,
  HomeIndicator,
  Flex,
  Box,
  Center,
  Typography,
  ArrowLeftIcon,
  SamsaraOrb,
  colors,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { ProgressBar } from '../../components/ProgressBar';
import { Button } from '../../components/Button';
import { TouchableOpacity } from 'react-native';

// ============================================
// TYPES
// ============================================
export interface OnboardingEnableMicProps {
  /** Called when back is pressed */
  onBack?: () => void;
  /** Called when enable is pressed */
  onEnable?: () => void;
  /** Called when skip is pressed */
  onSkip?: () => void;
  /** Current step */
  currentStep?: number;
  /** Total steps */
  totalSteps?: number;
}

// ============================================
// ONBOARDING ENABLE MIC SCREEN
// ============================================
export const OnboardingEnableMic: React.FC<OnboardingEnableMicProps> = ({
  onBack,
  onEnable,
  onSkip,
  currentStep = 5,
  totalSteps = 5,
}) => {
  return (
    <Screen>
      {/* Samsara Orb */}
      <Center position="absolute" top="40%" left={0} right={0}>
        <SamsaraOrb variant="static" size="lg" />
      </Center>

      {/* Header with Progress */}
      <Flex row align="center" justify="space-between" px="default" py="xxs">
        <IconButton
          icon={<ArrowLeftIcon />}
          variant="ghost"
          size="medium"
          onPress={onBack}
          accessibilityLabel="Go back"
        />
        <ProgressBar
          totalSteps={totalSteps}
          currentStep={currentStep}
          style={{ flex: 1, marginHorizontal: 12 }}
        />
        <Box width={48} height={48} />
      </Flex>

      <Flex flex={1} px="default" py="xxl" justify="space-between">
        {/* Title and Description */}
        <Flex gap="md" align="center">
          <Typography variant="h2" align="center" color="primary">
            Turn on your mic to steady in
          </Typography>
          <Typography variant="body" align="center" color="secondary">
            Your voice helps steadyself guide you back to calm. Nothing is stored or shared.
          </Typography>
        </Flex>

        {/* Action Buttons */}
        <Flex gap="xs" mt="xl" pt="xl">
          <Button
            label="Enable"
            variant="filled"
            onPress={onEnable}
            fullWidth
            style={{
              backgroundColor: colors.product.white,
            }}
            labelStyle={{
              color: colors.product.black,
            }}
          />
          <TouchableOpacity onPress={onSkip}>
            <Typography variant="body" align="center" color="primary">
              Skip
            </Typography>
          </TouchableOpacity>
        </Flex>
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default OnboardingEnableMic;
