/**
 * Managing Anxiety - Breathing Complete Screen
 *
 * Completion screen shown after breathing exercise
 * Based on Figma design: node 37-2380
 */
import React from 'react';
import { View } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Ellipse, G } from 'react-native-svg';
import {
  Screen,
  HomeIndicator,
  Flex,
  Center,
  Typography,
  colors,
  spacing,
  BlurredLogo,
} from '../../primitives';
import { Button } from '../../components/Button';

// ============================================
// TYPES
// ============================================
export interface BreathingCompleteProps {
  /** Called when "Go to next exercise" is pressed */
  onNextExercise?: () => void;
  /** Called when "Back to today's plan" is pressed */
  onBackToPlan?: () => void;
}

// ============================================
// COLORFUL GRADIENT ORB COMPONENT
// ============================================
const ColorfulGradientOrb: React.FC = () => {
  return (
    <View style={{ width: 200, height: 200 }}>
      <Svg width="200" height="200" viewBox="0 0 200 200">
        <Defs>
          {/* Red/Pink gradient */}
          <RadialGradient id="redGradient" cx="30%" cy="40%" r="50%">
            <Stop offset="0%" stopColor="#FF6B6B" stopOpacity="0.8" />
            <Stop offset="100%" stopColor="#FF6B6B" stopOpacity="0" />
          </RadialGradient>
          {/* Orange/Yellow gradient */}
          <RadialGradient id="orangeGradient" cx="20%" cy="70%" r="50%">
            <Stop offset="0%" stopColor="#FFB347" stopOpacity="0.8" />
            <Stop offset="100%" stopColor="#FFB347" stopOpacity="0" />
          </RadialGradient>
          {/* Green gradient */}
          <RadialGradient id="greenGradient" cx="80%" cy="70%" r="50%">
            <Stop offset="0%" stopColor="#4CD964" stopOpacity="0.8" />
            <Stop offset="100%" stopColor="#4CD964" stopOpacity="0" />
          </RadialGradient>
          {/* Blue gradient */}
          <RadialGradient id="blueGradient" cx="70%" cy="30%" r="50%">
            <Stop offset="0%" stopColor="#5AC8FA" stopOpacity="0.8" />
            <Stop offset="100%" stopColor="#5AC8FA" stopOpacity="0" />
          </RadialGradient>
          {/* Purple gradient */}
          <RadialGradient id="purpleGradient" cx="50%" cy="30%" r="50%">
            <Stop offset="0%" stopColor="#AF52DE" stopOpacity="0.8" />
            <Stop offset="100%" stopColor="#AF52DE" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <G>
          {/* Layered colored ellipses to create the blurred effect */}
          <Ellipse cx="60" cy="80" rx="60" ry="60" fill="url(#redGradient)" />
          <Ellipse cx="40" cy="140" rx="55" ry="55" fill="url(#orangeGradient)" />
          <Ellipse cx="160" cy="140" rx="55" ry="55" fill="url(#greenGradient)" />
          <Ellipse cx="140" cy="60" rx="55" ry="55" fill="url(#blueGradient)" />
          <Ellipse cx="100" cy="60" rx="50" ry="50" fill="url(#purpleGradient)" />
        </G>
      </Svg>
    </View>
  );
};

// ============================================
// BREATHING COMPLETE SCREEN
// ============================================
export const BreathingComplete: React.FC<BreathingCompleteProps> = ({
  onNextExercise,
  onBackToPlan,
}) => {
  return (
    <Screen bgColor="black">
      {/* Main content */}
      <Flex flex={1} justify="center" align="center" px="default">
        {/* Blurred Logo */}
        <Center mb="xl">
          <BlurredLogo width={400} height={400} />
        </Center>

        {/* Title */}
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

export default BreathingComplete;
