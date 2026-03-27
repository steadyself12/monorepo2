/**
 * useNotifications Hook
 *
 * React hook for managing notification state and handling notification responses
 */
import { useEffect, useRef, useCallback } from "react";
import * as Notifications from "expo-notifications";
import {
  initializeNotifications,
  requestPermissions,
  checkPermissions,
  scheduleNotifications,
  cancelAllNotifications,
  addNotificationResponseListener,
  addNotificationReceivedListener,
  getLastNotificationResponse,
  clearBadge,
  NotificationPreferences,
  NotificationType,
} from "./notificationService";

export interface UseNotificationsOptions {
  /** Callback when user taps a notification */
  onNotificationTap?: (
    type: NotificationType,
    data: Record<string, unknown>,
  ) => void;
  /** Callback when notification is received while app is in foreground */
  onNotificationReceived?: (
    type: NotificationType,
    data: Record<string, unknown>,
  ) => void;
}

export interface UseNotificationsReturn {
  /** Request notification permissions */
  requestPermissions: () => Promise<boolean>;
  /** Check if permissions are granted */
  checkPermissions: () => Promise<boolean>;
  /** Schedule notifications based on preferences */
  scheduleNotifications: (
    preferences: NotificationPreferences,
  ) => Promise<void>;
  /** Cancel all scheduled notifications */
  cancelAllNotifications: () => Promise<void>;
  /** Clear the app badge */
  clearBadge: () => Promise<void>;
}

/**
 * Hook for managing notifications
 *
 * Usage:
 * ```tsx
 * const { requestPermissions, scheduleNotifications } = useNotifications({
 *   onNotificationTap: (type, data) => {
 *     // Handle notification tap - navigate to appropriate screen
 *     if (type === 'dailyCheckIn') {
 *       navigation.navigate('Home');
 *     }
 *   },
 * });
 *
 * // Request permissions during onboarding
 * const granted = await requestPermissions();
 *
 * // Schedule notifications based on user preferences
 * await scheduleNotifications({
 *   dailyCheckIns: true,
 *   groundingPrompts: true,
 *   mySteadyPlan: true,
 * });
 * ```
 */
export const useNotifications = (
  options: UseNotificationsOptions = {},
): UseNotificationsReturn => {
  const { onNotificationTap, onNotificationReceived } = options;
  const initializedRef = useRef(false);

  // Handle notification response (user tapped notification)
  const handleNotificationResponse = useCallback(
    (response: Notifications.NotificationResponse) => {
      const data = response.notification.request.content.data;
      const type = data?.type as NotificationType | undefined;

      if (type && onNotificationTap) {
        onNotificationTap(type, data as Record<string, unknown>);
      }

      // Clear badge when notification is tapped
      clearBadge();
    },
    [onNotificationTap],
  );

  // Handle notification received while app is in foreground
  const handleNotificationReceived = useCallback(
    (notification: Notifications.Notification) => {
      const data = notification.request.content.data;
      const type = data?.type as NotificationType | undefined;

      if (type && onNotificationReceived) {
        onNotificationReceived(type, data as Record<string, unknown>);
      }
    },
    [onNotificationReceived],
  );

  // Initialize notifications and set up listeners
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    // Initialize notification service
    initializeNotifications();

    // Check for notification that launched the app
    getLastNotificationResponse().then((response) => {
      if (response) {
        handleNotificationResponse(response);
      }
    });

    // Set up listeners
    const responseCleanup = addNotificationResponseListener(
      handleNotificationResponse,
    );
    const receivedCleanup = addNotificationReceivedListener(
      handleNotificationReceived,
    );

    return () => {
      responseCleanup();
      receivedCleanup();
    };
  }, [handleNotificationResponse, handleNotificationReceived]);

  return {
    requestPermissions,
    checkPermissions,
    scheduleNotifications,
    cancelAllNotifications,
    clearBadge,
  };
};

export default useNotifications;
