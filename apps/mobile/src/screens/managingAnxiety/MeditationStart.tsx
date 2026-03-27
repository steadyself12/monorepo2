/**
 * Managing Anxiety - Meditation Start Screen
 *
 * Introduction screen for guided meditation
 * Based on Figma design: node 56-2760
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
// PURPLE GRADIENT ELLIPSE COMPONENT
// ============================================
const PurpleGradientEllipse: React.FC = () => {
  return (
    <View
      style={{
        position: "absolute",
        bottom: -150,
        right: -180,
        width: 500,
        height: 500,
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 500 500">
        <Defs>
          <RadialGradient
            id="purpleGradient"
            cx="50%"
            cy="50%"
            rx="50%"
            ry="50%"
          >
            <Stop
              offset="0%"
              stopColor={colors.accent.purple}
              stopOpacity="0.5"
            />
            <Stop
              offset="25%"
              stopColor={colors.accent.purple}
              stopOpacity="0.35"
            />
            <Stop
              offset="50%"
              stopColor={colors.accent.purple}
              stopOpacity="0.2"
            />
            <Stop
              offset="75%"
              stopColor={colors.accent.purple}
              stopOpacity="0.08"
            />
            <Stop
              offset="100%"
              stopColor={colors.accent.purple}
              stopOpacity="0"
            />
          </RadialGradient>
        </Defs>
        <Ellipse
          cx="250"
          cy="250"
          rx="250"
          ry="250"
          fill="url(#purpleGradient)"
        />
      </Svg>
    </View>
  );
};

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

      {/* Content Card */}
      <Flex flex={1} px="default" py="xl">
        <Box
          bg={colors.tints.purple08}
          borderRadius={radius.card}
          px="lg"
          py="xxl"
          style={{ height: 536, overflow: "hidden" }}
        >
          {/* Icon */}
          <Box mb="default">
            <YinYangIcon size={60} color={colors.accent.purple} />
          </Box>

          {/* Title */}
          <Box mb="xs">
            <Typography variant="body-default" color="secondary">
              Guided Meditation
            </Typography>
          </Box>
          <Box mb="sm">
            <Typography variant="h2" style={{ fontWeight: "700" }}>
              Intro to Stillness
            </Typography>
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
          <PurpleGradientEllipse />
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
