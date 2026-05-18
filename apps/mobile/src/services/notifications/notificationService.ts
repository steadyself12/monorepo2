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
// PERMISSION HANDLING
// ============================================

/**
 * Request notification permissions
 * Returns true if permissions were granted
 */
export const requestPermissions = async (): Promise<boolean> => {
  // Check if we're on a physical device
  if (!Device.isDevice) {
    if (__DEV__) {
      console.log("Notifications not available on simulator/emulator");
    }
    // Return true for simulators to allow testing flow
    return true;
  }

  // Check existing permissions
  const { status: existingStatus } = await Notifications.getPermissionsAsync();

  if (existingStatus === "granted") {
    return true;
  }

  // Request permission
  const { status } = await Notifications.requestPermissionsAsync();

  if (status !== "granted") {
    if (__DEV__) {
      console.log("Notification permission denied");
    }
    return false;
  }

  // Configure Android notification channel
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "steadyself Notifications",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#9D8DFF", // Purple accent color
    });
  }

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
 * Parse time string to hours and minutes
 * @param timeStr Format: "9:00am" or "2:30pm"
 */
const parseTime = (
  timeStr: string | undefined,
): { hours: number; minutes: number } => {
  if (!timeStr) {
    return { hours: 8, minutes: 0 }; // Default to 8:00 AM
  }

  const match = timeStr.toLowerCase().match(/(\d{1,2}):(\d{2})(am|pm)/);
  if (!match) {
    return { hours: 8, minutes: 0 }; // Default to 8:00 AM
  }

  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const period = match[3];

  if (period === "pm" && hours !== 12) {
    hours += 12;
  } else if (period === "am" && hours === 12) {
    hours = 0;
  }

  return { hours, minutes };
};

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

    // Get current index, default to -1 (so first call returns 0)
    const currentIndex = indices[type] ?? -1;

    // Calculate next index (cycles back to 0 after reaching end)
    const nextIndex = (currentIndex + 1) % messagesLength;

    // Save the new index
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
    // Fallback to random if storage fails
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
    // Get next message in rotation (cycles through all messages)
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
 * Schedule grounding prompts throughout the day
 * Schedules 3 prompts at different times, cycling through messages
 */
const scheduleGroundingPrompts = async (): Promise<string[]> => {
  const identifiers: string[] = [];

  // Schedule 3 prompts during waking hours
  const hours = [10, 14, 18]; // 10am, 2pm, 6pm

  for (let i = 0; i < hours.length; i++) {
    try {
      // Get next message in rotation (cycles through all messages)
      const message = await getNextMessage(
        "groundingPrompt",
        GROUNDING_PROMPTS,
      );
      const randomMinute = Math.floor(Math.random() * 60);

      const identifier = await Notifications.scheduleNotificationAsync({
        content: {
          title: message.title,
          body: message.body,
          data: {
            type: "groundingPrompt" as NotificationType,
            action: "open_app",
          },
          sound: "default",
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: hours[i],
          minute: randomMinute,
        },
      });

      identifiers.push(identifier);
    } catch (error) {
      if (__DEV__) {
        console.error("Failed to schedule grounding prompt:", error);
      }
    }
  }

  return identifiers;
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
    } catch (error) {
      // Notification might already be cancelled
    }
  }

  await saveNotificationIdentifiers(type, []);
};

// ============================================
// PUBLIC API
// ============================================

/**
 * Schedule all notifications based on preferences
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

  // Daily Check-ins - 8am every morning
  if (preferences.dailyCheckIns) {
    await cancelNotificationsByType("dailyCheckIn");
    const identifier = await scheduleDailyNotification(
      "dailyCheckIn",
      8, // 8 AM
      0,
      DAILY_CHECKIN_MESSAGES,
    );
    if (identifier) {
      await saveNotificationIdentifiers("dailyCheckIn", [identifier]);
    }
  } else {
    await cancelNotificationsByType("dailyCheckIn");
  }

  // Grounding Prompts - multiple times throughout the day
  if (preferences.groundingPrompts) {
    await cancelNotificationsByType("groundingPrompt");
    const identifiers = await scheduleGroundingPrompts();
    await saveNotificationIdentifiers("groundingPrompt", identifiers);
  } else {
    await cancelNotificationsByType("groundingPrompt");
  }

  // My Steady Plan - evening reminder
  if (preferences.mySteadyPlan) {
    await cancelNotificationsByType("steadyPlan");
    // Schedule for evening (7pm) to remind about daily practice
    const identifier = await scheduleDailyNotification(
      "steadyPlan",
      19, // 7 PM
      0,
      STEADY_PLAN_MESSAGES,
    );
    if (identifier) {
      await saveNotificationIdentifiers("steadyPlan", [identifier]);
    }
  } else {
    await cancelNotificationsByType("steadyPlan");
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
  // Configure notification handler
  configureNotificationHandler();

  // Clear badge on app open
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
