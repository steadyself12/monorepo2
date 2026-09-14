/**
 * Onboarding - What Brings You Here Screen
 *
 * Multi-select options for why user is here
 * Based on Figma design: node 135-21816, 135-21834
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
  radius,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { ProgressBar } from '../../components/ProgressBar';
import { Button } from '../../components/Button';
import { TouchableOpacity, ScrollView } from 'react-native';
import { track } from '../../../lib/amplitude';

// ============================================
// TYPES
// ============================================
export interface OnboardingWhatBringsYouProps {
  /** Called when back is pressed */
  onBack?: () => void;
  /** Called when continue is pressed */
  onContinue?: (selectedOptions: string[]) => void;
  /** Current step */
  currentStep?: number;
  /** Total steps */
  totalSteps?: number;
}

// ============================================
// OPTIONS
// ============================================
const OPTIONS = [
  "I experience panic attacks and want help steadying myself",
  "I'm feeling anxious and want to steady my mind",
  "I can feel panic rising and want to calm my body",
  "I want tools to stay steady and focused through the day",
  "I want to check in and see how I'm really feeling",
];

// Map option text to analytics keys
const OPTION_KEYS: Record<string, string> = {
  "I experience panic attacks and want help steadying myself": "panic_attacks",
  "I'm feeling anxious and want to steady my mind": "feeling_anxious",
  "I can feel panic rising and want to calm my body": "calm_body",
  "I want tools to stay steady and focused through the day": "stay_steady",
  "I want to check in and see how I'm really feeling": "check_in_with_myself",
};

// ============================================
// ONBOARDING WHAT BRINGS YOU SCREEN
// ============================================
export const OnboardingWhatBringsYou: React.FC<OnboardingWhatBringsYouProps> = ({
  onBack,
  onContinue,
  currentStep = 1,
  totalSteps = 5,
}) => {
  const [selectedOptions, setSelectedOptions] = useState<string[]>([]);

  const toggleOption = (option: string) => {
    setSelectedOptions(prev =>
      prev.includes(option)
        ? prev.filter(o => o !== option)
        : [...prev, option]
    );
  };

  const handleContinue = () => {
    if (selectedOptions.length > 0) {
      // Map selected options to their analytics keys
      const clickedItems = selectedOptions.map(option => OPTION_KEYS[option] || option);
      track("mobile_onboarding_what_brings_you_here", { clicked_item: clickedItems });
      onContinue?.(selectedOptions);
    }
  };

  return (
    <Screen>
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

      {/* Title - Centered, moved up */}
      <Flex gap="xs" align="center" px="default" pt="default" pb="xs">
        <Typography variant="h2" color="primary" style={{ textAlign: 'center' }}>
          What brings you{'\n'}here?
        </Typography>
        <Typography variant="body" color="secondary" style={{ textAlign: 'center' }}>
          Select all that apply
        </Typography>
      </Flex>

      <Flex flex={1} px="default">
        {/* Scrollable Options */}
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingVertical: 16 }}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <Flex gap="sm">
            {OPTIONS.map((option, index) => {
              const isSelected = selectedOptions.includes(option);
              return (
                <TouchableOpacity
                  key={index}
                  onPress={() => toggleOption(option)}
                  activeOpacity={0.7}
                >
                  <Box
                    p="sm"
                    borderRadius={radius.md}
                    borderWidth={isSelected ? 2 : 1}
                    borderColor={isSelected ? colors.accent.purple : colors.neutralLight[500]}
                    bg={isSelected ? colors.tints.purple24 : undefined}
                  >
                    <Typography
                      variant="body"
                      color="primary"
                      style={{ textAlign: 'left' }}
                    >
                      {option}
                    </Typography>
                  </Box>
                </TouchableOpacity>
              );
            })}
          </Flex>
        </ScrollView>

        {/* Continue Button - Fixed at bottom */}
        <Flex pt="md" pb="sm">
          <Button
            label="Continue"
            variant="filled"
            onPress={handleContinue}
            disabled={selectedOptions.length === 0}
            fullWidth
            style={{
              backgroundColor: selectedOptions.length > 0
                ? colors.product.white
                : colors.button.secondary,
              opacity: selectedOptions.length > 0 ? 1 : 0.5,
            }}
            labelStyle={{
              color: selectedOptions.length > 0
                ? colors.product.black
                : colors.text.primary,
            }}
          />
        </Flex>
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default OnboardingWhatBringsYou;
