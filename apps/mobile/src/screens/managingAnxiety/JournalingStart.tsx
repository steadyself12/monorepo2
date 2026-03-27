/**
 * Managing Anxiety - Journaling Start Screen
 *
 * Introduction screen for micro-journaling
 * Based on Figma design: node 56-2918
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
}

// ============================================
// AMBER GRADIENT ELLIPSE COMPONENT
// ============================================
const AmberGradientEllipse: React.FC = () => {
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
            id="amberGradient"
            cx="50%"
            cy="50%"
            rx="50%"
            ry="50%"
          >
            <Stop
              offset="0%"
              stopColor={colors.secondary.amber}
              stopOpacity="0.5"
            />
            <Stop
              offset="25%"
              stopColor={colors.secondary.amber}
              stopOpacity="0.35"
            />
            <Stop
              offset="50%"
              stopColor={colors.secondary.amber}
              stopOpacity="0.2"
            />
            <Stop
              offset="75%"
              stopColor={colors.secondary.amber}
              stopOpacity="0.08"
            />
            <Stop
              offset="100%"
              stopColor={colors.secondary.amber}
              stopOpacity="0"
            />
          </RadialGradient>
        </Defs>
        <Ellipse
          cx="250"
          cy="250"
          rx="250"
          ry="250"
          fill="url(#amberGradient)"
        />
      </Svg>
    </View>
  );
};

// ============================================
// JOURNALING START SCREEN
// ============================================
export const JournalingStart: React.FC<JournalingStartProps> = ({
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
          bg={colors.tints.amber08}
          borderRadius={radius.card}
          px="lg"
          py="xxl"
          style={{ height: 536, overflow: "hidden" }}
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
          <AmberGradientEllipse />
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

export default JournalingStart;
