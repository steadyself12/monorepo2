/**
 * Home Screen
 *
 * Main home screen with daily topic
 * Based on Figma design: node 4-2935, 133-14386
 */
import React from 'react';
import { View } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Ellipse } from 'react-native-svg';
import {
  Screen,
  HomeIndicator,
  Flex,
  Box,
  Typography,
  CogIcon,
  ArrowRightIcon,
  colors,
  LifebuoyIcon,
  SamsaraOrb,
  Center,
} from '../primitives';
import { IconButton } from '../components/IconButton';
import { TouchableOpacity, StyleSheet } from 'react-native';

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
  /** Day progress (e.g., "Day 5 of 33") */
  dayProgress?: string;
  /** Today's topic title */
  topicTitle?: string;
  /** Topic subtitle */
  topicSubtitle?: string;
}

// ============================================
// HOME SCREEN
// ============================================
export const HomeScreen: React.FC<HomeScreenProps> = ({
  onSettings,
  onHelp,
  onDailyTopic,
  onSamsara,
  dayProgress = 'Day 5 of 33',
  topicTitle = 'Insert today\'s topic',
  topicSubtitle = 'A four-step cycle',
}) => {
  return (
    <Screen>
      {/* Header */}
      <Flex row justify="space-between" align="center" px="default" py="sm">
        <IconButton
          icon={<CogIcon />}
          variant="ghost"
          size="medium"
          onPress={onSettings}
          accessibilityLabel="Settings"
          style={{ transform: [{ rotate: '90deg' }] }}
        />
        <IconButton
            icon={<LifebuoyIcon color={colors.text.tertiary} />}
            variant="ghost"
            size="medium"
            onPress={onHelp}
            accessibilityLabel="Help"
        />
      </Flex>

      <Flex flex={1} px="default" pt="xxs" pb="default" justify="flex-start" gap="sm">
        {/* Title */}
        <Flex align="center" gap="xs">
          <Typography variant="h2" align="center" color="primary">
            Return to your{'\n'}
            <Typography variant="h2-italic" color="accent">steady</Typography> self
          </Typography>
        </Flex>

        {/* Samsara Orb - Centered and Clickable */}
        <TouchableOpacity onPress={() => onSamsara?.()} activeOpacity={0.8}>
          <Center>
            <SamsaraOrb variant="animated" size="lg" />
          </Center>
        </TouchableOpacity>

        {/* Daily Topic Card with Purple Gradient */}
        <TouchableOpacity onPress={onDailyTopic} activeOpacity={0.8}>
          <Box
            bg={colors.tints.purple08}
            borderRadius={32}
            p="lg"
            style={{ overflow: 'hidden' }}
          >
            {/* Purple Gradient Background */}
            <View
              style={{
                position: 'absolute',
                bottom: -50,
                right: -50,
                width: 200,
                height: 200,
                zIndex: 0,
              }}
            >
              <Svg width="200" height="200" viewBox="0 0 200 200">
                <Defs>
                  <RadialGradient
                    id="purpleGradientHome"
                    cx="50%"
                    cy="50%"
                    rx="50%"
                    ry="50%"
                  >
                    <Stop offset="0%" stopColor={colors.accent.purple} stopOpacity="0.4" />
                    <Stop offset="100%" stopColor={colors.accent.purple} stopOpacity="0" />
                  </RadialGradient>
                </Defs>
                <Ellipse
                  cx="100"
                  cy="100"
                  rx="100"
                  ry="100"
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
                  onPress={onDailyTopic}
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
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default HomeScreen;
