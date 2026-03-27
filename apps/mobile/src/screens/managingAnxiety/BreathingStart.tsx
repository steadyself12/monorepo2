/**
 * Managing Anxiety - Breathing Start Screen
 *
 * Introduction screen for breathing exercises
 * Based on Figma design: node 37-2271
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
  spacing,
  ArrowLeftIcon,
  SpiralIcon,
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
// BLUE GRADIENT ELLIPSE COMPONENT
// ============================================
const BlueGradientEllipse: React.FC = () => {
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
          <RadialGradient id="blueGradient" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop
              offset="0%"
              stopColor={colors.primary.blue}
              stopOpacity="0.5"
            />
            <Stop
              offset="25%"
              stopColor={colors.primary.blue}
              stopOpacity="0.35"
            />
            <Stop
              offset="50%"
              stopColor={colors.primary.blue}
              stopOpacity="0.2"
            />
            <Stop
              offset="75%"
              stopColor={colors.primary.blue}
              stopOpacity="0.08"
            />
            <Stop
              offset="100%"
              stopColor={colors.primary.blue}
              stopOpacity="0"
            />
          </RadialGradient>
        </Defs>
        <Ellipse
          cx="250"
          cy="250"
          rx="250"
          ry="250"
          fill="url(#blueGradient)"
        />
      </Svg>
    </View>
  );
};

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

      {/* Content Card */}
      <Flex flex={1} px="default" py="xl">
        <Box
          bg={colors.tints.blue08}
          borderRadius={radius.card}
          px="lg"
          py="xxl"
          style={{ height: 536, overflow: "hidden" }}
        >
          {/* Icon */}
          <Box mb="default">
            <SpiralIcon size={60} color={colors.primary.blue} />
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
          <BlueGradientEllipse />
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
