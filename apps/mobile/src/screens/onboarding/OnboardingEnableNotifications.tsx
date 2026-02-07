/**
 * Onboarding - Enable Notifications Screen
 *
 * Notifications permission request with example cards
 * Based on Figma design: node 135-22419, 133-14295
 */
import React from 'react';
import {
  Screen,
  HomeIndicator,
  Flex,
  Box,
  Typography,
  ArrowLeftIcon,
  AppIcon,
  colors,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { ProgressBar } from '../../components/ProgressBar';
import { Button } from '../../components/Button';
import { TouchableOpacity, StyleSheet } from 'react-native';

// ============================================
// TYPES
// ============================================
export interface OnboardingEnableNotificationsProps {
  /** Called when back is pressed */
  onBack?: () => void;
  /** Called when allow is pressed */
  onAllow?: () => void;
  /** Called when maybe later is pressed */
  onMaybeLater?: () => void;
  /** Current step */
  currentStep?: number;
  /** Total steps */
  totalSteps?: number;
}

// ============================================
// NOTIFICATION EXAMPLES
// ============================================
const NOTIFICATIONS = [
  {
    title: 'Take a moment to write',
    description: 'Last week you visited Sun\'s Farmers Market. Did you cook a meal?',
    time: '9:41 AM',
  },
  {
    title: 'Steady as ever',
    description: 'You\'ve been consistent with your check-ins. Keep it up!',
    time: '6:30 PM',
  },
  {
    title: 'Early bird gets the worm',
    description: 'Start your day with a quick check-in.',
    time: '1:00 AM',
  },
];

// ============================================
// ONBOARDING ENABLE NOTIFICATIONS SCREEN
// ============================================
export const OnboardingEnableNotifications: React.FC<OnboardingEnableNotificationsProps> = ({
  onBack,
  onAllow,
  onMaybeLater,
}) => {
  return (
    <Screen>
      {/* Header */}
      <Flex row align="center" px="default" py="xxs">
        <IconButton
          icon={<ArrowLeftIcon />}
          variant="ghost"
          size="medium"
          onPress={onBack}
          accessibilityLabel="Go back"
        />
      </Flex>

      <Flex flex={1} px="default" py="xxl" justify="space-between">
        {/* Title and Description */}
        <Flex gap="sm">
          <Typography variant="h2" color="primary">
            Turn on notifications{'\n'}and stay steady
          </Typography>
          <Typography variant="body" color="secondary">
            We can send gentle reminders to practice check-ins with yourself
          </Typography>
        </Flex>

        {/* Notification Examples */}
        <Flex gap="sm" flex={1} justify="center">
          {NOTIFICATIONS.map((notification, index) => (
            <Box
              key={index}
              bg={colors.product.darkElevated}
              borderRadius={16}
              p="md"
            >
              <Flex row align="center" gap="md">
                <AppIcon size={40} />
                <Flex flex={1} gap="xxs">
                  <Typography variant="body-lg-semibold" color="primary">
                    {notification.title}
                  </Typography>
                  <Typography variant="body-sm" color="secondary">
                    {notification.description}
                  </Typography>
                </Flex>
                <Typography variant="body-sm" color="secondary">
                  {notification.time}
                </Typography>
              </Flex>
            </Box>
          ))}
        </Flex>

        {/* Action Buttons */}
        <Flex gap="sm">
          <Button
            label="Allow notifications"
            variant="filled"
            onPress={onAllow}
            fullWidth
            style={{
              backgroundColor: colors.product.white,
            }}
            labelStyle={{
              color: colors.product.black,
            }}
          />
          <TouchableOpacity onPress={onMaybeLater}>
            <Typography variant="body" align="center" color="secondary">
              Maybe later
            </Typography>
          </TouchableOpacity>
        </Flex>
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default OnboardingEnableNotifications;
