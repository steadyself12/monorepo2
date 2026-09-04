/**
 * Managing Anxiety - Affirmations Start Screen
 *
 * Introduction screen for the affirmations practice: the user holds the mic
 * to speak each "I am …" affirmation aloud, releasing to move on. Replaces
 * the former 5-4-3-2-1 grounding intro. Black background with a glowing
 * purple glassmorphic card — purple is the affirmations colour, matching the
 * exercise's card on MAHome.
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
  HeartIcon,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Button } from "../../components/Button";

// Glassmorphic purple card surface: translucent purple fill + a faint purple
// hairline edge so it reads as frosted glass over the black background. Built
// from accent purple (#A38DF2), the affirmations accent.
const GLASS_BG = "rgba(163, 141, 242, 0.10)";
const GLASS_BORDER = "rgba(163, 141, 242, 0.28)";

// ============================================
// TYPES
// ============================================
export interface AffirmationsStartProps {
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when begin button is pressed */
  onBegin?: () => void;
}

// ============================================
// AFFIRMATIONS START SCREEN
// ============================================
export const AffirmationsStart: React.FC<AffirmationsStartProps> = ({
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

      {/* Content Card - glowing purple glassmorphic panel */}
      <Flex flex={1} px="default" py="xl">
        <Box
          borderRadius={radius.card}
          px="lg"
          py="xxl"
          style={{
            flex: 1,
            overflow: "hidden",
            backgroundColor: GLASS_BG,
            borderWidth: 1,
            borderColor: GLASS_BORDER,
          }}
        >
          {/* Icon */}
          <Box mb="default">
            <HeartIcon size={60} color={colors.accent.purple} />
          </Box>

          {/* Title */}
          <Box mb="sm">
            <Typography variant="h2">Affirmation exercise</Typography>
          </Box>

          {/* Description */}
          <Typography variant="body-default" color="secondary">
            Hold the mic and speak each one aloud. Release to move on.
          </Typography>

          {/* Glowing purple gradient filling the card */}
          <GradientEllipse color="purple" size={620} style={{ bottom: -160, right: -180 }} />
          <GradientEllipse
            color="purple"
            size={360}
            style={{ bottom: -40, right: -40, opacity: 0.7 }}
          />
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

export default AffirmationsStart;