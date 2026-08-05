/**
 * Home Screen
 *
 * Main home screen with daily topic
 * Based on Figma design: node 4-2935, 133-14386
 */
import React from "react";
import { View } from "react-native";
import Svg, { Defs, RadialGradient, Stop, Ellipse } from "react-native-svg";
import {
  Screen,
  HomeIndicator,
  Flex,
  Box,
  Typography,
  CogIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  colors,
  spacing,
  LifebuoyIcon,
  SamsaraOrb,
  Center,
  getResponsiveOrbSize,
  scaleVertical,
  screen,
} from "../primitives";
import { IconButton } from "../components/IconButton";
import { TouchableOpacity, StyleSheet, Text } from "react-native";
import { track } from "../../lib/amplitude";

// ============================================
// TYPES
// ============================================
export interface HomeScreenProps {
  /** Called when settings is pressed */
  onSettings?: () => void;
  /** Called when profile is pressed */
  onHelp?: () => void;
  /** Called when daily topic card is pressed */
  onDailyTopic?: () => void;
  /** Called when Samsara orb is pressed */
  onSamsara?: () => void;
  /**
   * Called when the TEST pill is pressed — opens the breathing-first TEST
   * Samsara. The pill only renders when this is provided, so shipping builds can
   * simply omit it.
   */
  onTestSamsara?: () => void;
  /** Day progress (e.g., "Day 5 of 33") */
  dayProgress?: string;
  /** Today's topic title */
  topicTitle?: string;
  /** Topic subtitle */
  topicSubtitle?: string;
  /** Hide the "Tap to talk" hint after first session */
  hasCompletedSamsaraSession?: boolean;
}

// ============================================
// HOME SCREEN
// ============================================
export const HomeScreen: React.FC<HomeScreenProps> = ({
  onSettings,
  onHelp,
  onDailyTopic,
  onSamsara,
  onTestSamsara,
  dayProgress = "Day 5 of 33",
  topicTitle = "Insert today's topic",
  topicSubtitle = "A four-step cycle",
  hasCompletedSamsaraSession = false,
}) => {
  // Responsive sizing
  const orbSize = getResponsiveOrbSize();
  const orbBottomPadding = scaleVertical(60, 0.5, 1.5); // Scales with height but bounded

  const handleSettingsPress = () => {
    track("mobile_top_nav_item_clicked", { clicked_item: "side_menu" });
    onSettings?.();
  };

  const handleHelpPress = () => {
    track("mobile_top_nav_item_clicked", { clicked_item: "hotline" });
    onHelp?.();
  };

  const handleSamsaraPress = () => {
    track("mobile_samsara_chat_started");
    onSamsara?.();
  };

  // Not tracked: this is a dev/QA entry point, not a product surface, so it
  // deliberately stays out of the analytics event union.
  const handleTestPress = () => {
    onTestSamsara?.();
  };

  const handleDailyTopicPress = () => {
    track("mobile_managing_anxiety_screen_opened");
    onDailyTopic?.();
  };

  return (
    <Screen>
      {/* Header */}
      <Flex row justify="space-between" align="center" px="default" py="sm">
        <IconButton
          icon={<CogIcon color={colors.text.tertiary} />}
          variant="ghost"
          size="medium"
          onPress={handleSettingsPress}
          accessibilityLabel="Settings"
          style={{ transform: [{ rotate: "90deg" }] }}
        />
        <Flex row align="center" gap="xs">
          {/* Dev/QA entry point to the breathing-first TEST Samsara. Renders
              only when onTestSamsara is wired, so it can be dropped by simply
              not passing the prop. */}
          {onTestSamsara && (
            <TouchableOpacity
              onPress={handleTestPress}
              activeOpacity={0.7}
              style={styles.testPill}
              accessibilityRole="button"
              accessibilityLabel="Open test Samsara"
            >
              <Text style={styles.testPillText}>TEST</Text>
            </TouchableOpacity>
          )}
          <IconButton
            icon={<LifebuoyIcon color={colors.text.tertiary} />}
            variant="ghost"
            size="medium"
            onPress={handleHelpPress}
            accessibilityLabel="Help"
          />
        </Flex>
      </Flex>

      <Flex flex={1} px="default" pt="lg" justify="flex-start" gap="sm">
        {/* Title */}
        <Flex align="center" gap="xs">
          <Typography variant="h2" align="center" color="primary">
            Return to your{"\n"}
            <Typography variant="h2-italic" color="accent">
              steady
            </Typography>{" "}
            self
          </Typography>
        </Flex>

        {/* Samsara Orb - Centered and Clickable */}
        <View
          style={{
            flex: 1,
            justifyContent: "flex-start",
            alignItems: "center",
            marginTop: -16,
            marginHorizontal: -spacing.default, // Counteract parent px="default" padding for true centering
          }}
          pointerEvents="box-none"
        >
          <TouchableOpacity
            onPress={handleSamsaraPress}
            activeOpacity={0.8}
            style={{
              width: orbSize,
              height: orbSize,
              borderRadius: orbSize / 2,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <View pointerEvents="none">
              <SamsaraOrb variant="animated" size={orbSize} />
            </View>
          </TouchableOpacity>

          {/* Tap hint - only shown until user completes first session */}
          {!hasCompletedSamsaraSession && (
            <View style={styles.tapHintContainer}>
              <ArrowUpIcon size={14} color={colors.text.tertiary} />
              <Typography
                variant="body-sm"
                style={styles.tapHintText}
              >
                Tap to talk to samsara
              </Typography>
            </View>
          )}
        </View>
      </Flex>

      {/* Daily Topic Card with Purple Gradient - Outside main flex for bottom positioning */}
      <View style={{ paddingHorizontal: spacing.default, marginBottom: -20 }}>
        <TouchableOpacity onPress={handleDailyTopicPress} activeOpacity={0.8}>
          <Box
            bg={colors.tints.purple08}
            borderRadius={32}
            px="xl"
            py="lg"
            style={{ overflow: "hidden" }}
          >
            {/* Purple Gradient Background - Left Side */}
            <View
              style={{
                position: "absolute",
                bottom: -60,
                left: -60,
                width: 240,
                height: 240,
                zIndex: 0,
              }}
            >
              <Svg width="240" height="240" viewBox="0 0 240 240">
                <Defs>
                  <RadialGradient
                    id="purpleGradientHome"
                    cx="50%"
                    cy="50%"
                    rx="50%"
                    ry="50%"
                  >
                    <Stop
                      offset="0%"
                      stopColor={colors.accent.purple}
                      stopOpacity="0.35"
                    />
                    <Stop
                      offset="25%"
                      stopColor={colors.accent.purple}
                      stopOpacity="0.25"
                    />
                    <Stop
                      offset="50%"
                      stopColor={colors.accent.purple}
                      stopOpacity="0.15"
                    />
                    <Stop
                      offset="75%"
                      stopColor={colors.accent.purple}
                      stopOpacity="0.06"
                    />
                    <Stop
                      offset="100%"
                      stopColor={colors.accent.purple}
                      stopOpacity="0"
                    />
                  </RadialGradient>
                </Defs>
                <Ellipse
                  cx="120"
                  cy="120"
                  rx="120"
                  ry="120"
                  fill="url(#purpleGradientHome)"
                />
              </Svg>
            </View>
            <Flex gap="md" style={{ zIndex: 1 }}>
              <Flex row justify="space-between" align="center">
                <Box
                  bg="transparent"
                  borderRadius={16}
                  borderWidth={1}
                  borderColor={colors.product.white}
                  px="sm"
                  py="xxs"
                >
                  <Typography variant="body-sm" color="primary">
                    {dayProgress}
                  </Typography>
                </Box>
                <IconButton
                  icon={<ArrowRightIcon />}
                  variant="ghost"
                  size="medium"
                  onPress={handleDailyTopicPress}
                  accessibilityLabel="View topic"
                />
              </Flex>
              <Flex gap="xs">
                <Typography variant="h3" color="primary">
                  {topicTitle}
                </Typography>
                <Typography variant="body" color="secondary">
                  {topicSubtitle}
                </Typography>
              </Flex>
            </Flex>
          </Box>
        </TouchableOpacity>
      </View>

      <HomeIndicator />
    </Screen>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  // Small outlined pill in the header — visually quiet so it doesn't compete
  // with the orb, but obvious enough to find while testing.
  testPill: {
    borderWidth: 1,
    borderColor: colors.text.tertiary,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  testPillText: {
    color: colors.text.tertiary,
    fontSize: 10,
    letterSpacing: 1.2,
    fontWeight: "600",
  },
  tapHintContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: -16, // Pull up closer to orb
    marginBottom: 16, // Space above the card
    gap: 4,
  },
  tapHintText: {
    color: colors.text.tertiary,
    fontStyle: "italic",
    fontSize: 13,
  },
});

export default HomeScreen;
