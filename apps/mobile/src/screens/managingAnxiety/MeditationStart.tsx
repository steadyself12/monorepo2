/**
 * Managing Anxiety - Meditation Start Screen
 *
 * Introduction screen for guided meditation
 * Based on Figma design: node 56-2760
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
  ArrowLeftIcon,
  YinYangIcon,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Button } from "../../components/Button";

// ============================================
// TYPES
// ============================================
export interface MeditationStartProps {
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when begin button is pressed */
  onBegin?: () => void;
}


// ============================================
// MEDITATION START SCREEN
// ============================================
export const MeditationStart: React.FC<MeditationStartProps> = ({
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
          bg={colors.tints.purple08}
          borderRadius={radius.card}
          px="lg"
          py="xxl"
          style={{ flex: 1, overflow: "hidden" }}
        >
          {/* Icon */}
          <Box mb="default">
            <YinYangIcon size={60} color={colors.accent.purple} />
          </Box>

          {/* Title */}
          <Box mb="sm">
            <Typography variant="h2">Today's meditation</Typography>
          </Box>

          {/* Description */}
          <Flex gap={0}>
            <Typography variant="body-default" color="secondary">
              This moment is yours to slow down and breathe. Let your attention
              soften and turn inward.
            </Typography>
            <Box height={24} />
            <Typography variant="body-default" color="secondary">
              Tap Begin when you're ready.
            </Typography>
          </Flex>

          {/* Decorative Purple Gradient */}
          <GradientEllipse color="purple" />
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

export default MeditationStart;
