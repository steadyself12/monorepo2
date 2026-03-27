/**
 * Onboarding - We're Here to Help Screen
 *
 * 2x2 grid of benefit cards
 * Based on Figma design: node 135-21852
 */
import React from "react";
import { TouchableOpacity, Text } from "react-native";
import {
  Screen,
  HomeIndicator,
  Flex,
  Box,
  Typography,
  ArrowLeftIcon,
  colors,
  radius,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { ProgressBar } from "../../components/ProgressBar";
import {
  TriangleIcon,
  HeartIcon,
  YinYangIcon,
  SproutIcon,
} from "../../primitives";

// ============================================
// TYPES
// ============================================
export interface OnboardingWeAreHereProps {
  /** Called when back is pressed */
  onBack?: () => void;
  /** Called when continue is pressed */
  onContinue?: () => void;
  /** Current step */
  currentStep?: number;
  /** Total steps */
  totalSteps?: number;
}

// ============================================
// BENEFIT CARDS DATA
// ============================================
const BENEFITS = [
  {
    icon: "triangle",
    iconColor: colors.accent.purple,
    title: "Ground yourself during moments of crisis",
  },
  {
    icon: "heart",
    iconColor: colors.primary.blue,
    title: "Find steady when anxiety hits",
  },
  {
    icon: "yin-yang",
    iconColor: colors.secondary.amber,
    title: "Stay grounded through the day",
  },
  {
    icon: "sprout",
    iconColor: colors.secondary.sunriseBeige,
    title: "Strengthen your everyday wellbeing",
  },
];

// ============================================
// ICON RENDERER
// ============================================
const renderIcon = (type: string, color: string, size: number = 24) => {
  switch (type) {
    case "triangle":
      return <TriangleIcon color={color} size={size} />;
    case "heart":
      return <HeartIcon color={color} size={size} />;
    case "yin-yang":
      return <YinYangIcon color={color} size={size} />;
    case "sprout":
      return <SproutIcon color={color} size={size} />;
    default:
      return null;
  }
};

// ============================================
// ONBOARDING WE ARE HERE SCREEN
// ============================================
export const OnboardingWeAreHere: React.FC<OnboardingWeAreHereProps> = ({
  onBack,
  onContinue,
  currentStep = 2,
  totalSteps = 5,
}) => {
  return (
    <Screen>
      {/* Header with Progress */}
      <Flex row align="center" justify="space-between" px="default" py="xxs">
        <IconButton
          icon={<ArrowLeftIcon />}
          variant="ghost"
          size="medium"
          onPress={onBack}
          accessibilityLabel="Go back"
        />
        <ProgressBar
          totalSteps={totalSteps}
          currentStep={currentStep}
          style={{ flex: 1, marginHorizontal: 12 }}
        />
        <Box width={48} height={48} />
      </Flex>

      {/* Title - Bigger and Centered */}
      <Flex align="center" px="default" pt="default" pb="lg">
        <Typography
          variant="h1"
          color="primary"
          style={{ textAlign: "center" }}
        >
          We're here to{"\n"}help you steady:
        </Typography>
      </Flex>

      <Flex flex={1} px="default" pb="default" justify="space-between">
        {/* Benefit Cards Grid - 2x2 */}
        <Flex
          row
          wrap="wrap"
          gap="sm"
          justify="space-between"
          align="flex-start"
        >
          {BENEFITS.map((benefit, index) => (
            <Box
              key={index}
              bg={colors.product.darkElevated}
              borderRadius={radius.md}
              p="default"
              width="48%"
              height={200}
            >
              <Flex gap="md" align="flex-start" flex={1}>
                {/* Icon with dark circular background - color is in the icon itself */}
                <Box
                  bg={colors.product.darkSurface}
                  borderRadius={999}
                  width={64}
                  height={64}
                  style={{
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {renderIcon(benefit.icon, benefit.iconColor, 32)}
                </Box>
                <Typography variant="body" color="primary">
                  {benefit.title}
                </Typography>
              </Flex>
            </Box>
          ))}
        </Flex>

        {/* Continue Button */}
        <TouchableOpacity
          onPress={onContinue}
          activeOpacity={0.7}
          style={{
            backgroundColor: colors.product.white,
            height: 56,
            borderRadius: 28,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 12,
          }}
        >
          <Text
            style={{
              color: colors.product.black,
              fontSize: 16,
              fontWeight: "600",
            }}
          >
            Continue
          </Text>
        </TouchableOpacity>
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default OnboardingWeAreHere;
