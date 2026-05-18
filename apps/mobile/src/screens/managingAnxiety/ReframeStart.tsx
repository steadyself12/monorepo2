/**
 * Managing Anxiety - Reframe Start Screen
 *
 * Introduction screen for 5-4-3-2-1 grounding method
 * Based on Figma design: node 56-4077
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
  SpiralIcon,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Button } from "../../components/Button";

// ============================================
// TYPES
// ============================================
export interface ReframeStartProps {
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when begin button is pressed */
  onBegin?: () => void;
}


// ============================================
// REFRAME START SCREEN
// ============================================
export const ReframeStart: React.FC<ReframeStartProps> = ({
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
          bg={colors.tints.beige08}
          borderRadius={radius.card}
          px="lg"
          py="xxl"
          style={{ flex: 1, overflow: "hidden" }}
        >
          {/* Icon */}
          <Box mb="default">
            <SpiralIcon size={60} color="#F2E4BB" />
          </Box>

          {/* Title */}
          <Box mb="sm">
            <Typography variant="h2">The 5 - 4 - 3 - 2 - 1 method</Typography>
          </Box>

          {/* Description */}
          <Typography variant="body-default" color="secondary">
            We're right here with you... ready when you are
          </Typography>

          {/* Decorative Beige Gradient */}
          <GradientEllipse color="beige" />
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

export default ReframeStart;
