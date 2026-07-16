/**
 * Notification Service
 *
 * Handles push notifications for the steadyself app:
 * - Daily check-ins: Gentle prompts to pause and notice how you're feeling
 * - Grounding prompts: Short cues to help recentre during overwhelming moments
 * - My Steady Plan: Daily nudge to stay consistent with 33-day plan
 */
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

// ============================================
// TYPES
// ============================================
export type NotificationType =
  | "dailyCheckIn"
  | "groundingPrompt"
  | "steadyPlan";

export interface NotificationPreferences {
  dailyCheckIns: boolean;
  groundingPrompts: boolean;
  mySteadyPlan: boolean;
}

export interface ScheduledNotification {
  type: NotificationType;
  identifier: string;
}

// Storage keys
const NOTIFICATION_STORAGE_KEY = "@steadyself_notifications";
const MESSAGE_INDEX_STORAGE_KEY = "@steadyself_notification_indices";

// ============================================
// NOTIFICATION CONTENT
// ============================================

// Daily check-in messages - gentle prompts to pause and notice feelings (7-day rotation)
const DAILY_CHECKIN_MESSAGES = [
  {
    title: "How are you feeling?",
    body: "Take a moment to pause and notice how you're doing today.",
  },
  {
    title: "Time for a check-in",
    body: "A gentle reminder to tune into your body and mind.",
  },
  {
    title: "Pause and breathe",
    body: "How are you feeling right now? Take a moment to notice.",
  },
  {
    title: "Self-awareness moment",
    body: "Check in with yourself. What emotions are present?",
  },
  {
    title: "Mindful moment",
    body: "How's your inner weather today? Take a breath and notice.",
  },
  {
    title: "A moment for you",
    body: "Pause wherever you are. How is your body feeling right now?",
  },
  {
    title: "Check in with yourself",
    body: "What do you need today? Take a breath and listen inward.",
  },
];

// Grounding prompts - short cues to help recentre during overwhelming moments (7-day rotation)
const GROUNDING_PROMPTS = [
  {
    title: "Ground yourself",
    body: "Name 5 things you can see. You're safe in this moment.",
  },
  {
    title: "Find your centre",
    body: "Feel your feet on the ground. Take 3 slow breaths.",
  },
  {
    title: "Anchor yourself",
    body: "Place your hand on your heart. Feel its steady rhythm.",
  },
  {
    title: "Come back to now",
    body: "What can you hear right now? Focus on the present.",
  },
  {
    title: "Reset with breath",
    body: "Breathe in for 4, hold for 4, out for 4. You've got this.",
  },
  {
    title: "Present moment",
    body: "Touch something nearby. Notice its texture. You are here.",
  },
  {
    title: "Steady yourself",
    body: "Press your palms together firmly. Feel your own strength.",
  },
];

// Steady Plan messages - nudge to stay consistent with 33-day plan (7-day rotation)
const STEADY_PLAN_MESSAGES = [
  {
    title: "Your daily practice awaits",
    body: "A few minutes today keeps anxiety at bay. Open your exercise.",
  },
  {
    title: "Stay steady today",
    body: "Your 33-day journey continues. Every day counts.",
  },
  {
    title: "Keep the momentum",
    body: "You're building something powerful. Complete today's practice.",
  },
  {
    title: "Daily progress",
    body: "Small steps lead to big changes. Your exercise is waiting.",
  },
  {
    title: "Your steady moment",
    body: "Consistency is key. Take a few minutes for yourself today.",
  },
  {
    title: "Show up for yourself",
    body: "You've made it this far. Today's practice is ready for you.",
  },
  {
    title: "One day at a time",
    body: "Progress, not perfection. Your exercise awaits.",
  },
];

// Central config — change times or messages here without touching scheduling logic
const NOTIFICATION_CONFIG = {
  dailyCheckIn:    { hour: 8,  minute: 0,  messages: DAILY_CHECKIN_MESSAGES },
  groundingPrompt: { hour: 14, minute: 0,  messages: GROUNDING_PROMPTS },
  steadyPlan:      { hour: 19, minute: 0,  messages: STEADY_PLAN_MESSAGES },
} satisfies Record<NotificationType, { hour: number; minute: number; messages: { title: string; body: string }[] }>;

// ============================================
// CONFIGURE NOTIFICATION HANDLER
// ============================================

/**
 * Configure how notifications are handled when the app is in foreground
 * Must be called once at app startup
 */
export const configureNotificationHandler = () => {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
};

// ============================================
// ANDROID CHANNEL
// ============================================

// Must be called on every launch — not just when permission is newly granted
const ensureAndroidChannel = async (): Promise<void> => {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "steadyself Notifications",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#9D8DFF",
    });
  }
};

// ============================================
// PERMISSION HANDLING
// ============================================

/**
 * Request notification permissions
 * Returns true if permissions were granted
 */
export const requestPermissions = async (): Promise<boolean> => {
  if (!Device.isDevice) {
    if (__DEV__) {
      console.log("Notifications not available on simulator/emulator");
    }
    return true;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();

  if (existingStatus === "granted") {
    await ensureAndroidChannel();
    return true;
  }

  const { status } = await Notifications.requestPermissionsAsync();

  if (status !== "granted") {
    if (__DEV__) {
      console.log("Notification permission denied");
    }
    return false;
  }

  await ensureAndroidChannel();
  return true;
};

/**
 * Check if notification permissions are granted
 */
export const checkPermissions = async (): Promise<boolean> => {
  const { status } = await Notifications.getPermissionsAsync();
  return status === "granted";
};

// ============================================
// NOTIFICATION SCHEDULING
// ============================================

/**
 * Get the next message index for a notification type (cycles through all messages)
 */
const getNextMessageIndex = async (
  type: NotificationType,
  messagesLength: number,
): Promise<number> => {
  try {
    const stored = await AsyncStorage.getItem(MESSAGE_INDEX_STORAGE_KEY);
    const indices = stored ? JSON.parse(stored) : {};

    const currentIndex = indices[type] ?? -1;
    const nextIndex = (currentIndex + 1) % messagesLength;

    indices[type] = nextIndex;
    await AsyncStorage.setItem(
      MESSAGE_INDEX_STORAGE_KEY,
      JSON.stringify(indices),
    );

    return nextIndex;
  } catch (error) {
    if (__DEV__) {
      console.error("Failed to get/save message index:", error);
    }
    return Math.floor(Math.random() * messagesLength);
  }
};

/**
 * Get the next message in rotation (ensures users see different messages each day)
 */
const getNextMessage = async (
  type: NotificationType,
  messages: Array<{ title: string; body: string }>,
): Promise<{ title: string; body: string }> => {
  const index = await getNextMessageIndex(type, messages.length);
  return messages[index];
};

/**
 * Schedule a daily notification
 */
const scheduleDailyNotification = async (
  type: NotificationType,
  hours: number,
  minutes: number,
  messages: Array<{ title: string; body: string }>,
): Promise<string | null> => {
  try {
    const message = await getNextMessage(type, messages);

    const identifier = await Notifications.scheduleNotificationAsync({
      content: {
        title: message.title,
        body: message.body,
        data: { type, action: "open_app" },
        sound: "default",
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: hours,
        minute: minutes,
      },
    });

    return identifier;
  } catch (error) {
    if (__DEV__) {
      console.error(`Failed to schedule ${type} notification:`, error);
    }
    return null;
  }
};

/**
 * Save scheduled notification identifiers to storage
 */
const saveNotificationIdentifiers = async (
  type: NotificationType,
  identifiers: string[],
) => {
  try {
    const stored = await AsyncStorage.getItem(NOTIFICATION_STORAGE_KEY);
    const data = stored ? JSON.parse(stored) : {};
    data[type] = identifiers;
    await AsyncStorage.setItem(NOTIFICATION_STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    if (__DEV__) {
      console.error("Failed to save notification identifiers:", error);
    }
  }
};

/**
 * Get scheduled notification identifiers from storage
 */
const getNotificationIdentifiers = async (
  type: NotificationType,
): Promise<string[]> => {
  try {
    const stored = await AsyncStorage.getItem(NOTIFICATION_STORAGE_KEY);
    if (!stored) return [];
    const data = JSON.parse(stored);
    return data[type] || [];
  } catch (error) {
    if (__DEV__) {
      console.error("Failed to get notification identifiers:", error);
    }
    return [];
  }
};

/**
 * Cancel notifications of a specific type
 */
const cancelNotificationsByType = async (type: NotificationType) => {
  const identifiers = await getNotificationIdentifiers(type);

  for (const id of identifiers) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {
      // Notification might already be cancelled
    }
  }

  await saveNotificationIdentifiers(type, []);
};

// ============================================
// PUBLIC API
// ============================================

/**
 * Schedule all notifications based on preferences.
 * Schedules exactly 3 notifications/day (1 per type) when all enabled.
 */
export const scheduleNotifications = async (
  preferences: NotificationPreferences,
): Promise<void> => {
  const hasPermission = await checkPermissions();
  if (!hasPermission) {
    if (__DEV__) {
      console.log("No notification permission, skipping scheduling");
    }
    return;
  }

  const prefMap: Record<NotificationType, boolean> = {
    dailyCheckIn: preferences.dailyCheckIns,
    groundingPrompt: preferences.groundingPrompts,
    steadyPlan: preferences.mySteadyPlan,
  };

  const types = Object.keys(NOTIFICATION_CONFIG) as NotificationType[];
  for (const type of types) {
    const config = NOTIFICATION_CONFIG[type];
    await cancelNotificationsByType(type);
    if (prefMap[type]) {
      const identifier = await scheduleDailyNotification(
        type,
        config.hour,
        config.minute,
        config.messages,
      );
      if (identifier) {
        await saveNotificationIdentifiers(type, [identifier]);
      }
    }
  }
};

/**
 * Cancel all scheduled notifications
 */
export const cancelAllNotifications = async (): Promise<void> => {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await AsyncStorage.removeItem(NOTIFICATION_STORAGE_KEY);
};

/**
 * Get all currently scheduled notifications
 */
export const getScheduledNotifications = async () => {
  return Notifications.getAllScheduledNotificationsAsync();
};

/**
 * Add notification response listener
 * This handles when a user taps on a notification
 * Returns a cleanup function
 */
export const addNotificationResponseListener = (
  callback: (response: Notifications.NotificationResponse) => void,
): (() => void) => {
  const subscription =
    Notifications.addNotificationResponseReceivedListener(callback);
  return () => subscription.remove();
};

/**
 * Add notification received listener
 * This handles when a notification is received while app is foregrounded
 * Returns a cleanup function
 */
export const addNotificationReceivedListener = (
  callback: (notification: Notifications.Notification) => void,
): (() => void) => {
  const subscription = Notifications.addNotificationReceivedListener(callback);
  return () => subscription.remove();
};

/**
 * Get the last notification response (for handling deep links on app launch)
 */
export const getLastNotificationResponse = async () => {
  return Notifications.getLastNotificationResponseAsync();
};

/**
 * Set app badge count
 */
export const setBadgeCount = async (count: number): Promise<void> => {
  try {
    await Notifications.setBadgeCountAsync(count);
  } catch (error) {
    if (__DEV__) {
      console.error("Failed to set badge count:", error);
    }
  }
};

/**
 * Clear app badge
 */
export const clearBadge = async (): Promise<void> => {
  await setBadgeCount(0);
};

// ============================================
// INITIALIZATION
// ============================================

/**
 * Initialize notification service
 * Call this once at app startup
 */
export const initializeNotifications = async (): Promise<void> => {
  configureNotificationHandler();
  await ensureAndroidChannel();
  await clearBadge();
};

export default {
  requestPermissions,
  checkPermissions,
  scheduleNotifications,
  cancelAllNotifications,
  getScheduledNotifications,
  addNotificationResponseListener,
  addNotificationReceivedListener,
  getLastNotificationResponse,
  setBadgeCount,
  clearBadge,
  initializeNotifications,
  configureNotificationHandler,
};
