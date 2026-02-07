/**
 * SteadySelf Design System - ProgressBar
 *
 * Progress bar for multi-step linear processes
 * Based on Figma design specifications
 */
import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { colors } from '../primitives/colors';
import { radius } from '../primitives/radius';
import { spacing } from '../primitives/spacing';

// ============================================
// PROGRESS BAR TYPES
// ============================================
export interface ProgressBarProps {
  /** Total number of steps */
  totalSteps: number;
  /** Current active step (1-indexed) */
  currentStep: number;
  /** Custom container style */
  style?: ViewStyle;
  /** Gap between steps */
  gap?: number;
  /** Height of each step */
  stepHeight?: number;
  /** Test ID for testing */
  testID?: string;
}

// ============================================
// PROGRESS STEP COMPONENT
// ============================================
interface ProgressStepProps {
  /** Whether this step is active/completed */
  active: boolean;
  /** Height of the step */
  height: number;
}

const ProgressStep: React.FC<ProgressStepProps> = ({ active, height }) => {
  return (
    <View
      style={[
        styles.step,
        {
          height,
          backgroundColor: active
            ? colors.neutralLight[100] // #F0EDEA - active
            : colors.neutralDark[100], // #2E2E2D - inactive
        },
      ]}
    />
  );
};

// ============================================
// PROGRESS BAR COMPONENT
// ============================================
export const ProgressBar: React.FC<ProgressBarProps> = ({
  totalSteps,
  currentStep,
  style,
  gap = spacing.xs,
  stepHeight = 5,
  testID,
}) => {
  // Ensure currentStep is within valid range
  const validCurrentStep = Math.max(1, Math.min(currentStep, totalSteps));

  return (
    <View
      style={[styles.container, { gap }, style]}
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityValue={{
        min: 0,
        max: totalSteps,
        now: validCurrentStep,
      }}
      accessibilityLabel={`Step ${validCurrentStep} of ${totalSteps}`}
    >
      {Array.from({ length: totalSteps }, (_, index) => (
        <ProgressStep
          key={index}
          active={index < validCurrentStep}
          height={stepHeight}
        />
      ))}
    </View>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  step: {
    flex: 1,
    borderRadius: radius.round,
  },
});

export default ProgressBar;
