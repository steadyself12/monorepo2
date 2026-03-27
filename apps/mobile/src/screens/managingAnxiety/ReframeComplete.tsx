/**
 * Managing Anxiety - Reframe Complete Screen
 *
 * Completion screen shown after 5-4-3-2-1 grounding exercise
 * Based on Figma design: node 50-5239
 */
import React from "react";
import { View } from "react-native";
import Svg, { Defs, RadialGradient, Stop, Ellipse } from "react-native-svg";
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  Center,
  Typography,
  colors,
  radius,
  XMarkIcon,
  BlurredLogo,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Button } from "../../components/Button";
import { ProgressBar } from "../../components/ProgressBar";

// ============================================
// TYPES
// ============================================
export interface ReframeCompleteProps {
  /** Called when close button is pressed */
  onClose?: () => void;
  /** Called when "Go to next exercise" is pressed */
  onNextExercise?: () => void;
  /** Called when "Back to today's plan" is pressed */
  onBackToPlan?: () => void;
}

// ============================================
// BEIGE GRADIENT ELLIPSE COMPONENT
// ============================================
const BeigeGradientEllipse: React.FC = () => {
  return (
    <View
      style={{
        position: "absolute",
        bottom: -50,
        right: -50,
        width: 300,
        height: 300,
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 300 300">
        <Defs>
          <RadialGradient
            id="beigeGradientComplete"
            cx="50%"
            cy="50%"
            rx="50%"
            ry="50%"
          >
            <Stop offset="0%" stopColor="#F2E4BB" stopOpacity="0.3" />
            <Stop offset="25%" stopColor="#F2E4BB" stopOpacity="0.2" />
            <Stop offset="50%" stopColor="#F2E4BB" stopOpacity="0.12" />
            <Stop offset="75%" stopColor="#F2E4BB" stopOpacity="0.05" />
            <Stop offset="100%" stopColor="#F2E4BB" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse
          cx="150"
          cy="150"
          rx="150"
          ry="150"
          fill="url(#beigeGradientComplete)"
        />
      </Svg>
    </View>
  );
};

// ============================================
// REFRAME COMPLETE SCREEN
// ============================================
export const ReframeComplete: React.FC<ReframeCompleteProps> = ({
  onClose,
  onNextExercise,
  onBackToPlan,
}) => {
  return (
    <Screen bgColor="black">
      {/* Header with Close Button */}
      <Row align="center" justify="flex-end" px="default" py="xxs">
        <IconButton
          icon={<XMarkIcon />}
          variant="ghost"
          size="medium"
          onPress={onClose}
          accessibilityLabel="Close"
        />
      </Row>

      {/* Progress Bar - All complete */}
      <Row px="default" py="xs">
        <ProgressBar totalSteps={7} currentStep={7} style={{ flex: 1 }} />
      </Row>

      {/* Content Card */}
      <Flex flex={1} px="default" py="lg">
        <Box
          bg={colors.tints.beige08}
          borderRadius={radius.card}
          p="xxl"
          style={{ flex: 1 }}
        >
          {/* Centered content */}
          <Flex flex={1} justify="center" align="center">
            {/* Blurred Logo */}
            <Center mb="xl">
              <BlurredLogo width={400} height={400} />
            </Center>

            {/* Title */}
            <Typography variant="h2" align="center">
              Session complete
            </Typography>
          </Flex>

          {/* Decorative Beige Gradient */}
          <BeigeGradientEllipse />
        </Box>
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

export default ReframeComplete;
