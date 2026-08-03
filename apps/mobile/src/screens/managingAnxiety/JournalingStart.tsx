/**
 * Managing Anxiety - Journaling Start Screen
 *
 * Introduction screen for micro-journaling
 * Based on Figma design: node 56-2918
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
  HourglassIcon,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Button } from "../../components/Button";

// ============================================
// TYPES
// ============================================
export interface JournalingStartProps {
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when begin button is pressed */
  onBegin?: () => void;
  /** Called when "View my jar" link is pressed (opens the reflection library) */
  onViewJar?: () => void;
}


// ============================================
// JOURNALING START SCREEN
// ============================================
export const JournalingStart: React.FC<JournalingStartProps> = ({
  onBack,
  onBegin,
  onViewJar,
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
          bg={colors.tints.amber08}
          borderRadius={radius.card}
          px="lg"
          py="xxl"
          style={{ flex: 1, overflow: "hidden" }}
        >
          {/* Icon */}
          <Box mb="default">
            <HourglassIcon size={60} color={colors.secondary.amber} />
          </Box>

          {/* Title */}
          <Box mb="sm">
            <Typography variant="h2">Today's question</Typography>
          </Box>

          {/* Description */}
          <Flex gap={0}>
            <Typography variant="body-default" color="secondary">
              Give yourself permission to slow down and let your answer come
              naturally.
            </Typography>
            <Box height={24} />
            <Typography variant="body-default" color="secondary">
              Remember, there's no right answer
            </Typography>
          </Flex>

          {/* Decorative Amber Gradient */}
          <GradientEllipse color="amber" />
        </Box>
      </Flex>

      {/* CTA */}
      <Flex px="default" py="default" align="center" gap="sm">
        <Button
          label="Begin today"
          variant="filled"
          onPress={onBegin}
          fullWidth
        />
        <Button
          label="View my jar"
          variant="filled"
          onPress={onViewJar}
          fullWidth
          // Solid amber fill (NOT a LinearGradient) — expo-linear-gradient's
          // native module isn't linked in this build, so rendering
          // <LinearGradient> would crash the screen. A solid amber background
          // matches the page's theme (the card tint, the HourglassIcon, and the
          // amber GradientEllipse are all amber) and needs no native module.
          style={{ backgroundColor: colors.secondary.amber }}
        />
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default JournalingStart;
