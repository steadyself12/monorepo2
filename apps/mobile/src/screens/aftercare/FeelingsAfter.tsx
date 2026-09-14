/**
 * After Care - Feelings After Screen
 *
 * Screen to capture how the user is feeling after the session
 * Based on Figma design: node 30-1305
 */
import React, { useState } from 'react';
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  GradientBackground,
  Typography,
  ArrowRightIcon,
  ArrowLeftIcon,
  XMarkIcon,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { ProgressBar } from '../../components/ProgressBar';
import { Slider } from '../../components/Slider';

// ============================================
// TYPES
// ============================================
export interface FeelingsAfterProps {
  /** Called when user submits their feeling */
  onNext?: (value: number) => void;
  /** Called when user goes back */
  onBack?: () => void;
  /** Called when the user taps the close (X) button */
  onClose?: () => void;
  /** Current step in the flow (1-indexed) */
  currentStep?: number;
  /** Total steps in the flow */
  totalSteps?: number;
}

// ============================================
// FEELINGS AFTER SCREEN
// ============================================
export const FeelingsAfter: React.FC<FeelingsAfterProps> = ({
  onNext,
  onBack,
  onClose,
  currentStep = 2,
  totalSteps = 3,
}) => {
  const [feelingValue, setFeelingValue] = useState(5);

  const handleNext = () => {
    onNext?.(feelingValue);
  };

  return (
    <Screen>
      {/* Header with Progress. Back on the left, close on the RIGHT — the same
          corner as every other aftercare screen. */}
      <Row align="center" justify="space-between" px="default" py="xxs">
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
        <IconButton
          icon={<XMarkIcon />}
          variant="ghost"
          size="medium"
          onPress={onClose}
          accessibilityLabel="Close"
        />
      </Row>

      {/* Content */}
      <Flex flex={1} px="default" py="xxl" justify="center" gap={68}>
        {/* Purple Gradient Background */}
        <GradientBackground variant="feelings" />

        {/* Title */}
        <Flex align="center">
          <Typography variant="h2" align="center">
            How are you{'\n'}feeling <Typography variant="h2-italic" color="accent">after</Typography> talking{'\n'}with Samsara?
          </Typography>
        </Flex>

        {/* Slider Section */}
        <Slider
          value={feelingValue}
          onValueChange={setFeelingValue}
          min={0}
          max={5}
          minLabel="Not great"
          maxLabel="Great"
        />
      </Flex>

      {/* CTA */}
      <Row justify="flex-end" px="default" py="default">
        <IconButton
          icon={<ArrowRightIcon />}
          variant="filled"
          size="large"
          onPress={handleNext}
          accessibilityLabel="Next"
          style={{ width: 72, height: 72 }}
        />
      </Row>

      <HomeIndicator />
    </Screen>
  );
};

export default FeelingsAfter;
