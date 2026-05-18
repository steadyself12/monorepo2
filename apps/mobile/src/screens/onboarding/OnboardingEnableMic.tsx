/**
 * Onboarding - Enable Microphone Screen
 *
 * Microphone permission request screen
 * Based on Figma design: node 135-21870
 */
import React from "react";
import { Linking, Platform, Alert } from "react-native";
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
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { ProgressBar } from "../../components/ProgressBar";
import { Button } from "../../components/Button";
import { TouchableOpacity } from "react-native";
import { track } from "../../../lib/amplitude";

// ============================================
// PERMISSION REQUEST HELPER
// ============================================
const requestMicPermission = async (): Promise<boolean> => {
  try {
    // Request microphone permission - shows in-app system dialog
    const { requestRecordingPermissionsAsync } = require("expo-audio");
    const { granted, canAskAgain } = await requestRecordingPermissionsAsync();

    if (granted) {
      return true;
    }

    // Permission denied - if can't ask again, offer to open settings
    if (!canAskAgain) {
      Alert.alert(
        "Microphone Access Required",
        "Please enable microphone access in Settings to use voice features.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Open Settings", onPress: () => Linking.openSettings() },
        ],
      );
    }

    return false;
  } catch (error) {
    if (__DEV__) console.error("Failed to request mic permission:", error);
    return false;
  }
};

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
  totalSteps = 6,
}) => {
  const handleEnable = async () => {
    const granted = await requestMicPermission();
    track("mobile_onboarding_mic_access", { clicked_item: "enable" });
    // Continue regardless of result - user can enable later
    onEnable?.();
  };

  const handleSkip = () => {
    track("mobile_onboarding_mic_access", { clicked_item: "skip" });
    onSkip?.();
  };

  return (
    <Screen>
      {/* Samsara Orb */}
      <Center position="absolute" top="37%" left={0} right={0}>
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

      <Flex flex={1} px="default" pt="xxl" pb="xs" justify="space-between">
        {/* Title and Description */}
        <Flex gap="md" align="center">
          <Typography variant="h2" align="center" color="primary">
            Turn on your mic to steady in
          </Typography>
          <Typography variant="body" align="center" color="secondary">
            Your voice helps steadyself guide you back to calm. Nothing is
            stored or shared.
          </Typography>
        </Flex>

        {/* Spacer */}
        <Box flex={1} />

        {/* Action Buttons */}
        <Flex gap="xs">
          <Button
            label="Enable"
            variant="filled"
            onPress={handleEnable}
            fullWidth
            style={{
              backgroundColor: colors.product.white,
            }}
            labelStyle={{
              color: colors.product.black,
            }}
          />
          <TouchableOpacity onPress={handleSkip}>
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
