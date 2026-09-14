/**
 * Onboarding - We're Here to Help Screen
 *
 * 2x2 grid of benefit cards
 * Based on Figma design: node 135-21852
 */
import React from "react";
import { TouchableOpacity, Text, ScrollView, useWindowDimensions } from "react-native";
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
import { track } from "../../../lib/amplitude";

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
  const { height: screenHeight } = useWindowDimensions();
  // Calculate card height based on screen size - smaller screens get smaller cards
  const cardHeight = screenHeight < 700 ? 140 : screenHeight < 800 ? 160 : 180;
  const iconSize = screenHeight < 700 ? 48 : 64;

  const handleContinue = () => {
    track("mobile_onboarding_help_you_steady_continue");
    onContinue?.();
  };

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

      <Flex flex={1} px="default">
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* Title - Bigger and Centered */}
          <Flex align="center" pt="sm" pb="md">
            <Typography
              variant="h1"
              color="primary"
              style={{ textAlign: "center" }}
            >
              We're here to{"\n"}help you steady:
            </Typography>
          </Flex>

          {/* Benefit Cards Grid - 2x2 */}
          <Flex
            row
            wrap="wrap"
            gap="sm"
            justify="space-between"
            align="flex-start"
            style={{ paddingBottom: 16 }}
          >
            {BENEFITS.map((benefit, index) => (
              <Box
                key={index}
                bg={colors.product.darkElevated}
                borderRadius={radius.md}
                p="sm"
                width="48%"
                style={{ minHeight: cardHeight }}
              >
                <Flex gap="sm" align="flex-start" flex={1}>
                  {/* Icon with dark circular background */}
                  <Box
                    bg={colors.product.darkSurface}
                    borderRadius={999}
                    width={iconSize}
                    height={iconSize}
                    style={{
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {renderIcon(benefit.icon, benefit.iconColor, iconSize * 0.5)}
                  </Box>
                  <Typography
                    variant="body"
                    color="primary"
                    style={{ fontSize: screenHeight < 700 ? 14 : 16 }}
                  >
                    {benefit.title}
                  </Typography>
                </Flex>
              </Box>
            ))}
          </Flex>
        </ScrollView>

        {/* Continue Button - Fixed at bottom */}
        <Flex pt="sm" pb="sm">
          <TouchableOpacity
            onPress={handleContinue}
            activeOpacity={0.7}
            style={{
              backgroundColor: colors.product.white,
              height: 56,
              borderRadius: 28,
              alignItems: "center",
              justifyContent: "center",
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
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default OnboardingWeAreHere;
