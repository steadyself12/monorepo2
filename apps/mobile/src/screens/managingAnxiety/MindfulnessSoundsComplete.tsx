/**
 * Managing Anxiety - Mindfulness Sounds Complete Screen
 *
 * Shown when the day's sound has played through. Mirrors BreathingComplete so
 * every exercise in the daily four ends the same way.
 */
import React from "react";
import {
  Screen,
  HomeIndicator,
  Flex,
  Center,
  Typography,
  BlurredLogo,
} from "../../primitives";
import { Button } from "../../components/Button";

// ============================================
// TYPES
// ============================================
export interface MindfulnessSoundsCompleteProps {
  /** Called when "Go to next exercise" is pressed */
  onNextExercise?: () => void;
  /** Called when "Back to today's plan" is pressed */
  onBackToPlan?: () => void;
}

// ============================================
// MINDFULNESS SOUNDS COMPLETE SCREEN
// ============================================
export const MindfulnessSoundsComplete: React.FC<
  MindfulnessSoundsCompleteProps
> = ({ onNextExercise, onBackToPlan }) => {
  return (
    <Screen bgColor="black">
      {/* Main content */}
      <Flex flex={1} justify="center" align="center" px="default">
        <Center mb="xl">
          <BlurredLogo width={400} height={400} />
        </Center>

        <Typography variant="h2" align="center">
          Session complete
        </Typography>
      </Flex>

      {/* CTAs */}
      <Flex px="default" py="default" gap="sm">
        <Button
          label="Go to next exercise"
          variant="filled"
          onPress={onNextExercise}
          fullWidth
        />
        <Button
          label="Back to today's plan"
          variant="outlined"
          onPress={onBackToPlan}
          fullWidth
        />
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default MindfulnessSoundsComplete;
