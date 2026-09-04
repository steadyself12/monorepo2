/**
 * steadyself Mobile App
 *
 * Main entry point for the mobile application
 */
import React, { useEffect, useRef, useState } from "react";
import { Modal, StyleProp, View, ViewStyle } from "react-native";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  DMSerifDisplay_400Regular,
  DMSerifDisplay_400Regular_Italic,
} from "@expo-google-fonts/dm-serif-display";
import {
  DMSerifText_400Regular,
  DMSerifText_400Regular_Italic,
} from "@expo-google-fonts/dm-serif-text";
import {
  Rubik_400Regular,
  Rubik_500Medium,
  Rubik_600SemiBold,
  Rubik_700Bold,
} from "@expo-google-fonts/rubik";
import { OnboardingFlow } from "./src/screens/onboarding/OnboardingFlow";
import { ResetPassword } from "./src/screens/onboarding/ResetPassword";
import { useAuth, setupOAuthUrlListener } from "./src/services/auth";
import { observability, recordStartupTime } from "./src/services/core";
import { ErrorBoundary } from "./src/components/ErrorBoundary";
import {
  initializeNotifications,
  addNotificationResponseListener,
  addNotificationReceivedListener,
  getLastNotificationResponse,
  clearBadge,
  scheduleNotifications,
  checkPermissions,
} from "./src/services/notifications";
import { api } from "./src/services/api";
import { initSentry, withSentryErrorBoundary } from "./lib/sentry";

/**
 * Gesture Handler needs a root view above anything using a GestureDetector.
 * Nothing in the app currently does, but the root is kept because
 * react-native-gesture-handler expects it to wrap the tree.
 *
 * It is a NATIVE module, so an app binary built before it was added to
 * package.json does not contain it and importing it throws
 * "RNGestureHandlerModule could not be found" — which, at the app root, takes
 * down the entire app rather than the one feature that needs it. Resolve it
 * defensively: on a stale binary everything else still runs, and the fix is a
 * native rebuild (`expo run:ios`, or xcodebuild for the simulator).
 */
const GestureRoot: React.ComponentType<{
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}> = (() => {
  try {
    return require("react-native-gesture-handler").GestureHandlerRootView;
  } catch {
    if (__DEV__) {
      console.warn(
        "[App] react-native-gesture-handler is missing from this build — " +
          "rebuild the native app to restore gesture support.",
      );
    }
    return View;
  }
})();

// Initialize Sentry as early as possible
initSentry();

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync();

// Record app start time for startup metrics
const appStartTime = Date.now();

function App() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const startupRecorded = useRef(false);
  const initialLoadCompleteRef = useRef(false);
  const [showResetPassword, setShowResetPassword] = useState(false);
  // Track if email verification just completed via deep link (triggers navigation in OnboardingFlow)
  const [emailVerificationCompleted, setEmailVerificationCompleted] = useState(false);

  const [fontsLoaded, fontError] = useFonts({
    "DMSerifDisplay-Regular": DMSerifDisplay_400Regular,
    "DMSerifDisplay-Italic": DMSerifDisplay_400Regular_Italic,
    "DMSerifText-Regular": DMSerifText_400Regular,
    "DMSerifText-Italic": DMSerifText_400Regular_Italic,
    "Rubik-Regular": Rubik_400Regular,
    "Rubik-Medium": Rubik_500Medium,
    "Rubik-SemiBold": Rubik_600SemiBold,
    "Rubik-Bold": Rubik_700Bold,
  });


  // Initialize observability service
  useEffect(() => {
    observability.initialize();

    // Cleanup on unmount
    return () => {
      observability.cleanup();
    };
  }, []);

  // Initialize notifications
  useEffect(() => {
    // Initialize notification service (configures handlers, clears badge)
    initializeNotifications();

    // Check if app was opened from a notification
    getLastNotificationResponse()
      .then((response) => {
        if (response) {
          // App was opened from a notification - clear badge
          clearBadge();
          // Navigation will be handled by the OnboardingFlow based on auth state
          // The notification data can be used here if needed for specific routing
          if (__DEV__) {
            const notificationType =
              response.notification.request.content.data?.type;
            console.log("App opened from notification:", notificationType);
          }
        }
      })
      .catch((error) => {
        if (__DEV__) console.error("Failed to get last notification:", error);
      });

    // Listen for notification taps while app is running
    const responseCleanup = addNotificationResponseListener((response) => {
      // Clear badge when notification is tapped
      clearBadge();

      if (__DEV__) {
        const notificationType =
          response.notification.request.content.data?.type;
        console.log("Notification tapped:", notificationType);
      }
      // The app is already open, so the current screen handles the user's context
      // No special navigation needed - opening the app is the expected behavior
    });

    // Listen for notifications received while app is in foreground
    const receivedCleanup = addNotificationReceivedListener((notification) => {
      if (__DEV__)
        console.log(
          "Notification received in foreground:",
          notification.request.content.title,
        );
      // Notification will be displayed as configured in the handler
    });

    return () => {
      responseCleanup();
      receivedCleanup();
    };
  }, []);

  // Restore notification schedules when user is authenticated
  useEffect(() => {
    if (!isAuthenticated) return;

    const restoreNotifications = async () => {
      try {
        // Check if we have notification permission
        const hasPermission = await checkPermissions();
        if (!hasPermission) {
          if (__DEV__) console.log("No notification permission, skipping restore");
          return;
        }

        // Fetch user preferences from Supabase
        const prefs = await api.preferences.get();

        // Schedule notifications based on saved preferences
        await scheduleNotifications({
          dailyCheckIns: prefs.daily_checkin_enabled,
          groundingPrompts: prefs.grounding_prompts_enabled,
          mySteadyPlan: prefs.steady_plan_enabled,
        });

        if (__DEV__) console.log("Notifications restored from preferences");
      } catch (error) {
        if (__DEV__) console.error("Failed to restore notifications:", error);
      }
    };

    restoreNotifications();
  }, [isAuthenticated]);

  useEffect(() => {
    // Hide splash screen once fonts AND initial auth state are ready
    // Also proceed if font loading failed to prevent stuck splash screen
    const fontsReady = fontsLoaded || fontError;
    if (fontsReady && !authLoading && !initialLoadCompleteRef.current) {
      SplashScreen.hideAsync();
      initialLoadCompleteRef.current = true;

      // Record startup time (only once)
      if (!startupRecorded.current) {
        const startupTime = Date.now() - appStartTime;
        recordStartupTime(startupTime);
        startupRecorded.current = true;
      }
    }
  }, [fontsLoaded, fontError, authLoading]);

  // Set up OAuth URL listener for deep link handling
  useEffect(() => {
    const cleanup = setupOAuthUrlListener((result) => {
      if (__DEV__) {
        console.log("[App] OAuth callback result:", {
          success: result.success,
          isRecovery: result.isRecovery,
          isNewUser: result.isNewUser,
          error: result.error,
        });
      }

      // Auth state will be updated automatically via onAuthStateChange
      // If this is a password recovery flow, show the reset password screen
      if (result.success && result.isRecovery) {
        if (__DEV__) {
          console.log("[App] Showing reset password modal");
        }
        setShowResetPassword(true);
      } else if (result.success && !result.isRecovery) {
        // Email verification or OAuth completed - signal to OnboardingFlow
        // This handles the case where user clicks email verification link
        if (__DEV__) {
          console.log("[App] Auth callback success - signaling email verification completed");
        }
        setEmailVerificationCompleted(true);
      } else if (!result.success && result.error) {
        // Log error for debugging
        if (__DEV__) {
          console.error("[App] OAuth callback error:", result.error);
        }
      }
    });

    return cleanup;
  }, []);

  // Wait for fonts and initial auth check to complete
  // Only block on authLoading during initial load to prevent unmounting during auth operations
  // Also proceed if font loading failed (fontError) to prevent infinite blank screen
  const fontsReady = fontsLoaded || fontError;
  if (!fontsReady || (!initialLoadCompleteRef.current && authLoading)) {
    return null;
  }

  const handleComplete = () => {
    // Onboarding completed
  };

  return (
    <GestureRoot style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ErrorBoundary>
        <OnboardingFlow
          onComplete={handleComplete}
          // Always start at splash - OnboardingFlow handles auth-based routing
          initialStep="splash"
          emailVerificationCompleted={emailVerificationCompleted}
          onEmailVerificationHandled={() => setEmailVerificationCompleted(false)}
        />

        {/* Reset Password Modal - shown when user clicks reset password link in email */}
        <Modal
          visible={showResetPassword}
          animationType="slide"
          presentationStyle="fullScreen"
        >
          <ResetPassword
            onSuccess={() => setShowResetPassword(false)}
            onClose={() => setShowResetPassword(false)}
          />
        </Modal>
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureRoot>
  );
}

// Wrap with Sentry for native crash reporting
export default withSentryErrorBoundary(App);
