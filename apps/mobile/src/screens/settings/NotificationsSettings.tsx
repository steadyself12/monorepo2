/**
 * Settings - Notifications Settings
 *
 * Screen for managing notification preferences
 * Based on Figma design: node 92-1562
 */
import React, { useState } from 'react';
import { Switch, TouchableOpacity, ScrollView, View } from 'react-native';
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  Typography,
  colors,
  spacing,
  ArrowLeftIcon,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';

// ============================================
// TYPES
// ============================================
export interface NotificationPreferences {
  dailyCheckIns: boolean;
  groundingPrompts: boolean;
  mySteadyPlan: boolean;
  alertTime: string;
}

export interface NotificationsSettingsProps {
  /** Initial notification preferences */
  preferences?: NotificationPreferences;
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when preferences change */
  onPreferencesChange?: (preferences: NotificationPreferences) => void;
  /** Called when alert time is pressed */
  onAlertTimePress?: () => void;
}

// ============================================
// NOTIFICATION TOGGLE COMPONENT
// ============================================
interface NotificationToggleProps {
  title: string;
  description: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}

const NotificationToggle: React.FC<NotificationToggleProps> = ({
  title,
  description,
  value,
  onValueChange,
}) => {
  return (
    <Row align="center" gap={32}>
      <Flex flex={1}>
        <Typography variant="body-lg-semibold">{title}</Typography>
        <Typography variant="body-small" color="secondary">
          {description}
        </Typography>
      </Flex>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{
          false: colors.neutralDark[300],
          true: colors.accent.purple,
        }}
        thumbColor={colors.text.primary}
        ios_backgroundColor={colors.neutralDark[300]}
      />
    </Row>
  );
};

// ============================================
// NOTIFICATIONS SETTINGS SCREEN
// ============================================
export const NotificationsSettings: React.FC<NotificationsSettingsProps> = ({
  preferences: initialPreferences,
  onBack,
  onPreferencesChange,
  onAlertTimePress,
}) => {
  const [preferences, setPreferences] = useState<NotificationPreferences>(
    initialPreferences || {
      dailyCheckIns: true,
      groundingPrompts: true,
      mySteadyPlan: true,
      alertTime: '9:00am',
    }
  );

  const updatePreference = (
    key: keyof NotificationPreferences,
    value: boolean | string
  ) => {
    const newPreferences = { ...preferences, [key]: value };
    setPreferences(newPreferences);
    onPreferencesChange?.(newPreferences);
  };

  return (
    <Screen>
      {/* Header */}
      <Row align="center" justify="space-between" px="default" py="xxs">
        <IconButton
          icon={<ArrowLeftIcon />}
          variant="ghost"
          size="medium"
          onPress={onBack}
          accessibilityLabel="Go back"
        />
        <Typography variant="body-lg-semibold" color="secondary">
          Notifications
        </Typography>
        <Box width={48} height={48} />
      </Row>

      {/* Content */}
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        <Box px="default" pt="xl" pb="xxl">
          <Flex gap={24}>
            {/* Daily Check-ins */}
            <NotificationToggle
              title="Daily check-ins"
              description="Gentle prompts to pause and notice how you're feeling."
              value={preferences.dailyCheckIns}
              onValueChange={(value) => updatePreference('dailyCheckIns', value)}
            />

            {/* Grounding Prompts */}
            <NotificationToggle
              title="Grounding prompts"
              description="Short cues to help you recentre during overwhelming moments."
              value={preferences.groundingPrompts}
              onValueChange={(value) => updatePreference('groundingPrompts', value)}
            />

            {/* My Steady Plan */}
            <Box>
              <NotificationToggle
                title="My Steady Plan"
                description="Daily nudge to stay consistent with your 33-day plan."
                value={preferences.mySteadyPlan}
                onValueChange={(value) => updatePreference('mySteadyPlan', value)}
              />

              {/* Divider */}
              <View
                style={{
                  height: 1,
                  backgroundColor: colors.neutralDark[100],
                  marginTop: spacing.xs,
                }}
              />

              {/* Alert Time */}
              <TouchableOpacity
                onPress={onAlertTimePress}
                activeOpacity={0.7}
                disabled={!preferences.mySteadyPlan}
                style={{ opacity: preferences.mySteadyPlan ? 1 : 0.5 }}
              >
                <Row
                  align="center"
                  justify="space-between"
                  py="sm"
                >
                  <Typography variant="body-small" color="secondary" style={{ fontWeight: '600' }}>
                    Alert time
                  </Typography>
                  <Typography
                    variant="body-small"
                    style={{ color: colors.accent.purple, fontWeight: '600' }}
                  >
                    {preferences.alertTime}
                  </Typography>
                </Row>
              </TouchableOpacity>
            </Box>
          </Flex>
        </Box>
      </ScrollView>

      <HomeIndicator />
    </Screen>
  );
};

export default NotificationsSettings;
