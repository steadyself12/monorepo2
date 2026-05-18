/**
 * Onboarding - Enable Notifications Screen
 *
 * Notifications permission request with frosted glass notification cards
 * Based on Figma design: node 2965-13791
 */
import React, { useState } from "react";
import {
  View,
  StyleSheet,
  Linking,
  StatusBar,
  TouchableOpacity,
  Alert,
  Platform,
} from "react-native";
import { BlurView } from "expo-blur";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import {
  HomeIndicator,
  Typography,
  ArrowLeftIcon,
  Logo,
  BlurredLogo,
  colors,
  spacing,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Button } from "../../components/Button";
import {
  requestPermissions,
  scheduleNotifications,
} from "../../services/notifications";
import { track } from "../../../lib/amplitude";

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
}

// ============================================
// NOTIFICATION DATA
// ============================================
const NOTIFICATIONS = [
  {
    title: "Take a moment to write",
    description:
      "Last week you visited Sun's Farmers Market, did you cook a delicious meal?",
    time: "9:41 AM",
  },
  {
    title: "Cool as ice in the summer",
    description:
      "You didn't use box breathing at all this month, we're glad to see it!",
    time: "6:30 PM",
  },
  {
    title: "Early bird gets the worm",
    description:
      "Fall asleep fast with guided meditation by your go-to narrator, Kamal Sarma.",
    time: "1:00 AM",
  },
];

// ============================================
// CLEAR GLASS NOTIFICATION CARD
// ============================================
interface NotificationCardProps {
  title: string;
  description: string;
  time: string;
  /** Which corner to show the glass highlight */
  highlightPosition?: "topLeft" | "topRight" | "bottomLeft" | "bottomRight";
  /** Show stacked cards effect behind */
  showStackedEffect?: boolean;
}

const NotificationCard: React.FC<NotificationCardProps> = ({
  title,
  description,
  time,
  highlightPosition = "topLeft",
  showStackedEffect = false,
}) => {
  // Get highlight style based on position
  const getHighlightStyle = () => {
    switch (highlightPosition) {
      case "topRight":
        return {
          borderTopWidth: 1,
          borderRightWidth: 1,
          borderTopColor: "rgba(255, 255, 255, 0.15)",
          borderRightColor: "rgba(255, 255, 255, 0.1)",
        };
      case "bottomLeft":
        return {
          borderBottomWidth: 1,
          borderLeftWidth: 1,
          borderBottomColor: "rgba(255, 255, 255, 0.12)",
          borderLeftColor: "rgba(255, 255, 255, 0.1)",
        };
      case "bottomRight":
        return {
          borderBottomWidth: 1,
          borderRightWidth: 1,
          borderBottomColor: "rgba(255, 255, 255, 0.12)",
          borderRightColor: "rgba(255, 255, 255, 0.15)",
        };
      case "topLeft":
      default:
        return {
          borderTopWidth: 1,
          borderLeftWidth: 1,
          borderTopColor: "rgba(255, 255, 255, 0.15)",
          borderLeftColor: "rgba(255, 255, 255, 0.1)",
        };
    }
  };

  const card = (
    <View style={styles.notificationCard}>
      {/* Clear Glass Effect - low intensity blur with default tint for transparency */}
      <BlurView intensity={20} tint="default" style={StyleSheet.absoluteFill} />
      {/* Glass corner highlight - varies by card */}
      <View style={[styles.glassBorder, getHighlightStyle()]} />

      {/* Content */}
      <View style={styles.notificationContent}>
        {/* App Icon */}
        <View style={styles.appIconContainer}>
          <Logo size="sm" />
        </View>

        {/* Text Content */}
        <View style={styles.textContent}>
          {/* Title and Time Row */}
          <View style={styles.titleRow}>
            <Typography variant="body-default" style={styles.notificationTitle}>
              {title}
            </Typography>
            <Typography variant="body-sm" style={styles.notificationTime}>
              {time}
            </Typography>
          </View>

          {/* Description */}
          <Typography
            variant="body-default"
            style={styles.notificationDescription}
          >
            {description}
          </Typography>
        </View>
      </View>
    </View>
  );

  if (showStackedEffect) {
    return (
      <View>
        {/* Stacked card shadows behind - creates "more below" effect */}
        <View style={styles.stackedCard2} />
        <View style={styles.stackedCard1} />
        {card}
      </View>
    );
  }

  return card;
};

// ============================================
// OPEN SETTINGS HELPER
// ============================================
const openNotificationSettings = async () => {
  try {
    await Linking.openSettings();
  } catch (error) {
    if (__DEV__) console.error("Failed to open settings:", error);
  }
};

// ============================================
// ONBOARDING ENABLE NOTIFICATIONS SCREEN
// ============================================
export const OnboardingEnableNotifications: React.FC<
  OnboardingEnableNotificationsProps
> = ({ onBack, onAllow, onMaybeLater }) => {
  const insets = useSafeAreaInsets();
  const [isRequesting, setIsRequesting] = useState(false);

  const handleAllow = async () => {
    setIsRequesting(true);

    try {
      // Request notification permissions
      const granted = await requestPermissions();

      if (granted) {
        // Schedule default notifications (all enabled, daily check-in at 8am)
        await scheduleNotifications({
          dailyCheckIns: true,
          groundingPrompts: true,
          mySteadyPlan: true,
        });
        track("mobile_onboarding_notifications_access", { clicked_item: "allow_notifications" });
        onAllow?.();
      } else {
        // Permission denied - offer to open settings
        Alert.alert(
          "Notifications Disabled",
          "To receive gentle reminders, please enable notifications in your device settings.",
          [
            {
              text: "Maybe Later",
              style: "cancel",
              onPress: () => {
                track("mobile_onboarding_notifications_access", { clicked_item: "maybe_later" });
                onMaybeLater?.();
              },
            },
            {
              text: "Open Settings",
              onPress: async () => {
                await openNotificationSettings();
                track("mobile_onboarding_notifications_access", { clicked_item: "allow_notifications" });
                onAllow?.();
              },
            },
          ],
        );
      }
    } catch (error) {
      if (__DEV__)
        console.error("Failed to request notification permissions:", error);
      Alert.alert(
        "Something went wrong",
        "We couldn't enable notifications. You can enable them later in Settings.",
        [{ text: "OK", onPress: () => {
          track("mobile_onboarding_notifications_access", { clicked_item: "maybe_later" });
          onMaybeLater?.();
        }}],
      );
    } finally {
      setIsRequesting(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={colors.product.black}
      />

      {/* Blurred Logo Background - Centered */}
      <View style={styles.backgroundLogo}>
        <BlurredLogo width={550} height={550} />
      </View>

      {/* Safe Area Content */}
      <SafeAreaView style={styles.safeArea}>
        {/* Header with Back Button */}
        <View style={styles.header}>
          <IconButton
            icon={<ArrowLeftIcon />}
            variant="ghost"
            size="medium"
            onPress={onBack}
            accessibilityLabel="Go back"
          />
        </View>

        {/* Title and Description */}
        <View style={styles.titleSection}>
          <Typography variant="h1" color="primary">
            Turn on notifications{"\n"}and stay steady
          </Typography>
          <View style={{ height: 12 }} />
          <Typography variant="body-default" color="secondary">
            We can send gentle reminders to practice check-ins with yourself
          </Typography>
        </View>

        {/* Notification Cards - pushed down */}
        <View style={styles.notificationsSection}>
          {NOTIFICATIONS.map((notification, index) => {
            // Vary highlight positions across cards
            const highlightPositions: Array<
              "topLeft" | "topRight" | "bottomLeft" | "bottomRight"
            > = ["topLeft", "bottomRight", "topRight"];
            const isLastCard = index === NOTIFICATIONS.length - 1;

            return (
              <View key={index} style={styles.notificationWrapper}>
                <NotificationCard
                  title={notification.title}
                  description={notification.description}
                  time={notification.time}
                  highlightPosition={highlightPositions[index]}
                  showStackedEffect={isLastCard}
                />
              </View>
            );
          })}
        </View>
      </SafeAreaView>

      {/* Bottom Buttons - Fixed at bottom of screen */}
      <View
        style={[
          styles.bottomSection,
          { paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <Button
          label={isRequesting ? "Enabling..." : "Allow notifications"}
          variant="filled"
          onPress={handleAllow}
          fullWidth
          disabled={isRequesting}
          style={{
            backgroundColor: colors.product.white,
            opacity: isRequesting ? 0.7 : 1,
          }}
          labelStyle={{
            color: colors.product.black,
          }}
        />
        <TouchableOpacity
          onPress={() => {
            track("mobile_onboarding_notifications_access", { clicked_item: "maybe_later" });
            onMaybeLater?.();
          }}
          style={styles.maybeLaterButton}
        >
          <Typography
            variant="body-lg"
            align="center"
            style={styles.maybeLaterText}
          >
            Maybe later
          </Typography>
        </TouchableOpacity>
        <HomeIndicator />
      </View>
    </View>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.product.black,
  },
  safeArea: {
    flex: 1,
  },
  backgroundLogo: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.5,
    zIndex: 0,
  },
  header: {
    paddingHorizontal: spacing.default,
    paddingVertical: spacing.xxs,
    zIndex: 1,
  },
  titleSection: {
    paddingHorizontal: spacing.default,
    paddingTop: spacing.xs,
    zIndex: 1,
  },
  notificationsSection: {
    paddingHorizontal: spacing.default,
    paddingTop: 40,
    zIndex: 1,
  },
  notificationWrapper: {
    marginBottom: 16,
  },
  bottomSection: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.default,
    zIndex: 10,
  },
  notificationCard: {
    borderRadius: 24,
    overflow: "hidden",
    position: "relative",
    // Add subtle border for glass effect
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    zIndex: 3,
  },
  glassBorder: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 24,
    // Base style - specific borders added via getHighlightStyle()
  },
  // Stacked cards effect - creates illusion of more notifications below
  stackedCard1: {
    position: "absolute",
    top: 8,
    left: 6,
    right: 6,
    height: "100%",
    borderRadius: 24,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.06)",
    zIndex: 2,
  },
  stackedCard2: {
    position: "absolute",
    top: 16,
    left: 12,
    right: 12,
    height: "100%",
    borderRadius: 24,
    backgroundColor: "rgba(255, 255, 255, 0.02)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.03)",
    zIndex: 1,
  },
  notificationContent: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 13,
    paddingLeft: 14,
    paddingRight: 17,
    gap: 10,
  },
  appIconContainer: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#202020",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  textContent: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  notificationTitle: {
    fontSize: 15,
    fontWeight: "600",
    flex: 1,
    lineHeight: 17,
    letterSpacing: -0.23,
    color: colors.text.primary,
  },
  notificationDescription: {
    fontSize: 15,
    fontWeight: "400",
    lineHeight: 18,
    letterSpacing: -0.23,
    color: colors.text.primary,
  },
  notificationTime: {
    fontSize: 15,
    fontWeight: "400",
    color: "rgba(255, 255, 255, 0.3)",
    marginLeft: spacing.md,
  },
  maybeLaterButton: {
    paddingVertical: spacing.sm,
    marginTop: spacing.sm,
  },
  maybeLaterText: {
    color: "rgba(246, 243, 240, 0.6)",
  },
});

export default OnboardingEnableNotifications;
