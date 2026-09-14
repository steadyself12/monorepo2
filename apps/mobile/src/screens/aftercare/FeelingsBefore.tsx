/**
 * After Care - Feelings Before Screen
 *
 * Screen to capture how the user was feeling before the session
 * Based on Figma design: node 30-1280
 */
import React, { useState } from 'react';
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  GradientBackground,
  Typography,
  ArrowRightIcon,
  XMarkIcon,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { ProgressBar } from '../../components/ProgressBar';
import { Slider } from '../../components/Slider';

// ============================================
// TYPES
// ============================================
export interface FeelingsBeforeProps {
  /** Called when user submits their feeling */
  onNext?: (value: number) => void;
  /** Called when the user taps the close (X) button */
  onClose?: () => void;
  /** Current step in the flow (1-indexed) */
  currentStep?: number;
  /** Total steps in the flow */
  totalSteps?: number;
}

// ============================================
// FEELINGS BEFORE SCREEN
// ============================================
export const FeelingsBefore: React.FC<FeelingsBeforeProps> = ({
  onNext,
  onClose,
  currentStep = 1,
  totalSteps = 3,
}) => {
  const [feelingValue, setFeelingValue] = useState(0);

  const handleNext = () => {
    onNext?.(feelingValue);
  };

  return (
    <Screen>
      {/* Header with Progress + close button. The X sits on the RIGHT across
          every aftercare screen (and the Samsara session screen), so the way out
          is always in the same corner; the left slot is the back arrow, or an
          equal-sized spacer on the first step where there is nothing to go back
          to. */}
      <Row align="center" justify="space-between" px="default" py="xxs">
        <Box width={48} height={48} />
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
            How were you{'\n'}feeling <Typography variant="h2-italic" color="accent">before?</Typography>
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

export default FeelingsBefore;
