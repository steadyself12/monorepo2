/**
 * Managing Anxiety - Breathing Start Screen
 *
 * Introduction screen for breathing exercises
 * Based on Figma design: node 37-2271
 */
import React from "react";
import { GradientEllipse } from "../../components/GradientEllipse";
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  Typography,
  colors,
  radius,
  spacing,
  ArrowLeftIcon,
  SproutIcon,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Button } from "../../components/Button";

// ============================================
// TYPES
// ============================================
export interface BreathingStartProps {
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when begin button is pressed */
  onBegin?: () => void;
}


// ============================================
// BREATHING START SCREEN
// ============================================
export const BreathingStart: React.FC<BreathingStartProps> = ({
  onBack,
  onBegin,
}) => {
  return (
    <Screen>
      {/* Header with Back Button */}
      <Row align="center" px="default" py="xxs">
        <IconButton
          icon={<ArrowLeftIcon />}
          variant="ghost"
          size="medium"
          onPress={onBack}
          accessibilityLabel="Go back"
        />
      </Row>

      {/* Content Card - fills available space */}
      <Flex flex={1} px="default" py="xl">
        <Box
          bg={colors.tints.blue08}
          borderRadius={radius.card}
          px="lg"
          py="xxl"
          style={{ flex: 1, overflow: "hidden" }}
        >
          {/* Icon */}
          <Box mb="default">
            <SproutIcon size={60} color={colors.primary.blue} />
          </Box>

          {/* Title */}
          <Box mb="sm">
            <Typography variant="h2">Today's breathing exercise</Typography>
          </Box>

          {/* Description */}
          <Flex gap={0}>
            <Typography variant="body-default" color="secondary">
              Picture a small square in your mind.{"\n"}
              Breathe in, hold, and breathe out with its rhythm.
            </Typography>
            <Box height={24} />
            <Typography variant="body-default" color="secondary">
              When you're ready, tap Begin to follow the flow.
            </Typography>
          </Flex>

          {/* Decorative Blue Gradient */}
          <GradientEllipse color="blue" />
        </Box>
      </Flex>

      {/* CTA */}
      <Flex px="default" py="default">
        <Button label="Begin" variant="filled" onPress={onBegin} fullWidth />
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default BreathingStart;
