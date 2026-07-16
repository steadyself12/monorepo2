/**
 * Settings - Notifications Settings
 *
 * Screen for managing notification preferences
 */
import React, { useState, useEffect } from "react";
import { Switch, ScrollView, Alert, View } from "react-native";
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  Typography,
  colors,
  ArrowLeftIcon,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import {
  checkPermissions,
  requestPermissions,
  NotificationPreferences,
} from "../../services/notifications";

// ============================================
// TYPES
// ============================================
export interface NotificationsSettingsProps {
  /** Initial notification preferences */
  preferences?: NotificationPreferences;
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when preferences change — should throw on failure so the toggle can be reverted */
  onPreferencesChange?: (preferences: NotificationPreferences) => Promise<void> | void;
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
}) => {
  const [preferences, setPreferences] = useState<NotificationPreferences>(
    initialPreferences || {
      dailyCheckIns: true,
      groundingPrompts: true,
      mySteadyPlan: true,
    },
  );
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);

  // Check notification permissions on mount
  useEffect(() => {
    checkPermissions().then(setHasPermission);
  }, []);

  const updatePreference = async (
    key: keyof NotificationPreferences,
    value: boolean,
  ) => {
    // If enabling a notification and no permission, request it first
    if (value === true && hasPermission === false) {
      const granted = await requestPermissions();
      setHasPermission(granted);
      if (!granted) {
        Alert.alert(
          "Notifications Disabled",
          "Please enable notifications in your device settings to receive reminders.",
          [{ text: "OK" }],
        );
        return;
      }
    }

    const previousPreferences = preferences;
    const newPreferences = { ...preferences, [key]: value };

    // Optimistic update
    setPreferences(newPreferences);

    try {
      await onPreferencesChange?.(newPreferences);
    } catch (error) {
      // Revert toggle if saving or scheduling failed
      setPreferences(previousPreferences);
      if (__DEV__) {
        console.error("Failed to update notification preference:", error);
      }
    }
  };

  return (
    <Screen>
      {/* Header */}
      <Row
        align="center"
        justify="space-between"
        px="default"
        py="xxs"
      >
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
              description="Gentle prompts at 8am to pause and notice how you're feeling."
              value={preferences.dailyCheckIns}
              onValueChange={(value) =>
                updatePreference("dailyCheckIns", value)
              }
            />

            {/* Grounding Prompts */}
            <NotificationToggle
              title="Grounding prompts"
              description="Short cues to help you recentre during overwhelming moments."
              value={preferences.groundingPrompts}
              onValueChange={(value) =>
                updatePreference("groundingPrompts", value)
              }
            />

            {/* My Steady Plan */}
            <NotificationToggle
              title="My Steady Plan"
              description="Daily nudge to stay consistent with your 33-day plan."
              value={preferences.mySteadyPlan}
              onValueChange={(value) => updatePreference("mySteadyPlan", value)}
            />
          </Flex>
        </Box>
      </ScrollView>

      <HomeIndicator />
    </Screen>
  );
};

export default NotificationsSettings;
