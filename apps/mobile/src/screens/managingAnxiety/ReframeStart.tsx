/**
 * Managing Anxiety - Reframe Start Screen
 *
 * Introduction screen for 5-4-3-2-1 grounding method
 * Based on Figma design: node 56-4077
 */
import React from 'react';
import { View } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Ellipse } from 'react-native-svg';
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
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { Button } from '../../components/Button';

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
// BEIGE GRADIENT ELLIPSE COMPONENT
// ============================================
const BeigeGradientEllipse: React.FC = () => {
  return (
    <View
      style={{
        position: 'absolute',
        bottom: -100,
        right: -50,
        width: 290,
        height: 254,
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 290 254">
        <Defs>
          <RadialGradient
            id="beigeGradient"
            cx="50%"
            cy="50%"
            rx="50%"
            ry="50%"
          >
            <Stop offset="0%" stopColor="#F2E4BB" stopOpacity="0.4" />
            <Stop offset="100%" stopColor="#F2E4BB" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse
          cx="145"
          cy="127"
          rx="145"
          ry="127"
          fill="url(#beigeGradient)"
        />
      </Svg>
    </View>
  );
};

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

      {/* Content Card */}
      <Flex flex={1} px="default" py="xl">
        <Box
          bg={colors.tints.beige08}
          borderRadius={radius.card}
          px="lg"
          py="xxl"
          style={{ height: 536, overflow: 'hidden' }}
        >
          {/* Icon */}
          <Box mb="default">
            <SpiralIcon size={60} color="#F2E4BB" />
          </Box>

          {/* Title */}
          <Box mb="sm">
            <Typography variant="h2">
              The 5 - 4 - 3 - 2 - 1 method
            </Typography>
          </Box>

          {/* Description */}
          <Typography variant="body-default" color="secondary">
            We're right here with you... ready when you are
          </Typography>

          {/* Decorative Beige Gradient */}
          <BeigeGradientEllipse />
        </Box>
      </Flex>

      {/* CTA */}
      <Flex px="default" py="default">
        <Button
          label="Begin"
          variant="filled"
          onPress={onBegin}
          fullWidth
        />
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default ReframeStart;
