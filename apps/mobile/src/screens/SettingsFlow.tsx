/**
 * Settings Flow
 *
 * Complete flow for settings screens
 * Handles navigation between SettingsMain and all sub-settings screens
 * Connected to backend for account management
 */
import React, { useState, useEffect } from "react";
import { Alert, Linking, Platform, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import {
  SettingsMain,
  ManageAccountEmail,
  NotificationsSettings,
  FAQ,
  FoundersNote,
  MentalHealthHotlines,
} from "./settings";
import { LoadingScreen } from "../components/LoadingScreen";
import { useUser, usePreferences } from "../services/hooks";
import { useAuth } from "../services/auth";
import { supabase } from "../../lib/supabase";
import { colors } from "../primitives";
import {
  scheduleNotifications,
  checkPermissions,
} from "../services/notifications";

// ============================================
// TYPES
// ============================================
type SettingsScreen =
  | "main"
  | "manageAccount"
  | "notifications"
  | "helpline"
  | "faq"
  | "foundersNote";

export interface SettingsFlowProps {
  /** Called when user exits the flow */
  onExit?: () => void;
  /** Initial screen to show */
  initialScreen?: SettingsScreen;
  /** User's name */
  userName?: string;
  /** User's email */
  userEmail?: string;
  /** Called when user logs out */
  onLogout?: () => void;
}

// ============================================
// SETTINGS FLOW COMPONENT
// ============================================
export const SettingsFlow: React.FC<SettingsFlowProps> = ({
  onExit,
  initialScreen = "main",
  userName = "User",
  userEmail = "user@example.com",
  onLogout,
}) => {
  const [currentScreen, setCurrentScreen] =
    useState<SettingsScreen>(initialScreen);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Backend hooks
  const { profile, updateProfile } = useUser();
  const { preferences, updatePreferences } = usePreferences();
  const { signOut, sendPasswordResetEmail } = useAuth();

  // Use profile data if available
  const displayName = profile?.display_name || userName;
  const email = profile?.email || userEmail;

  const handleBack = () => {
    if (currentScreen === "main") {
      onExit?.();
    } else {
      setCurrentScreen("main");
    }
  };

  const handleLogout = async () => {
    Alert.alert("Log Out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log Out",
        style: "destructive",
        onPress: async () => {
          await signOut();
          onLogout?.();
        },
      },
    ]);
  };

  const handleEditName = () => {
    Alert.prompt(
      "Edit Name",
      "Enter your new display name:",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Save",
          onPress: async (newName: string | undefined) => {
            if (newName && newName.trim()) {
              try {
                await updateProfile({ displayName: newName.trim() });
              } catch (error) {
                Alert.alert("Error", "Failed to update name");
              }
            }
          },
        },
      ],
      "plain-text",
      displayName,
    );
  };

  const handleChangePassword = async () => {
    if (email) {
      setIsChangingPassword(true);
      try {
        const result = await sendPasswordResetEmail(email);
        if (result.success) {
          Alert.alert(
            "Password Reset",
            "A password reset link has been sent to your email.",
          );
        } else {
          Alert.alert(
            "Error",
            result.error || "Failed to send password reset email",
          );
        }
      } catch (error) {
        Alert.alert("Error", "Failed to send password reset email");
      } finally {
        setIsChangingPassword(false);
      }
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      "Delete Account",
      "This action cannot be undone. All your data will be permanently deleted.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              // Call delete-account edge function
              const {
                data: { session },
              } = await supabase.auth.getSession();
              if (session) {
                // Add timeout to prevent hanging requests
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout

                try {
                  const response = await fetch(
                    `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/delete-account`,
                    {
                      method: "POST",
                      headers: {
                        Authorization: `Bearer ${session.access_token}`,
                        "Content-Type": "application/json",
                      },
                      signal: controller.signal,
                    },
                  );
                  clearTimeout(timeoutId);

                  if (response.ok) {
                    await signOut();
                    onLogout?.();
                  } else {
                    Alert.alert("Error", "Failed to delete account");
                  }
                } catch (fetchError: any) {
                  clearTimeout(timeoutId);
                  if (fetchError.name === "AbortError") {
                    Alert.alert(
                      "Error",
                      "Request timed out. Please try again.",
                    );
                  } else {
                    throw fetchError;
                  }
                }
              }
            } catch (error) {
              Alert.alert("Error", "Failed to delete account");
            }
          },
        },
      ],
    );
  };

  const handlePreferencesChange = async (prefs: {
    dailyCheckIns: boolean;
    groundingPrompts: boolean;
    mySteadyPlan: boolean;
  }) => {
    try {
      // Save to backend
      await updatePreferences({
        dailyCheckinEnabled: prefs.dailyCheckIns,
        groundingPromptsEnabled: prefs.groundingPrompts,
        steadyPlanEnabled: prefs.mySteadyPlan,
      });

      // Schedule/cancel notifications based on new preferences
      const hasPermission = await checkPermissions();
      if (hasPermission) {
        await scheduleNotifications(prefs);
      }
    } catch (error) {
      if (__DEV__) {
        console.error("Failed to update preferences:", error);
      }
    }
  };

  const handleManageSubscription = async () => {
    try {
      // Open platform-specific subscription management
      const url =
        Platform.OS === "ios"
          ? "https://apps.apple.com/account/subscriptions"
          : "https://play.google.com/store/account/subscriptions";
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
      } else {
        Alert.alert("Error", "Could not open subscription management");
      }
    } catch (error) {
      Alert.alert("Error", "Could not open subscription management");
    }
  };

  const handleSendFeedback = async () => {
    const email = "feedback@steadyself.app";
    const subject = "SteadySelf App Feedback";
    const mailtoUrl = `mailto:${email}?subject=${encodeURIComponent(subject)}`;
    try {
      const canOpen = await Linking.canOpenURL(mailtoUrl);
      if (canOpen) {
        await Linking.openURL(mailtoUrl);
      } else {
        Alert.alert("Error", "Could not open email client");
      }
    } catch (error) {
      Alert.alert("Error", "Could not open email client");
    }
  };

  // Navigate based on current screen
  const renderScreen = () => {
    switch (currentScreen) {
      case "main":
        return (
          <SettingsMain
            userName={displayName}
            userEmail={email}
            onBack={handleBack}
            onManageAccount={() => setCurrentScreen("manageAccount")}
            onNotifications={() => setCurrentScreen("notifications")}
            onManageSubscription={handleManageSubscription}
            onMentalHealthHotlines={() => setCurrentScreen("helpline")}
            onFAQ={() => setCurrentScreen("faq")}
            onSendFeedback={handleSendFeedback}
            onFoundersNote={() => setCurrentScreen("foundersNote")}
            onLogout={handleLogout}
          />
        );

      case "manageAccount":
        return (
          <ManageAccountEmail
            fullName={displayName}
            email={email}
            onBack={handleBack}
            onEditName={handleEditName}
            onChangePassword={handleChangePassword}
            onDeleteAccount={handleDeleteAccount}
            isChangingPassword={isChangingPassword}
          />
        );

      case "notifications":
        return (
          <NotificationsSettings
            preferences={{
              dailyCheckIns: preferences?.daily_checkin_enabled ?? true,
              groundingPrompts: preferences?.grounding_prompts_enabled ?? true,
              mySteadyPlan: preferences?.steady_plan_enabled ?? true,
            }}
            onBack={handleBack}
            onPreferencesChange={handlePreferencesChange}
          />
        );

      case "helpline":
        return <MentalHealthHotlines onBack={handleBack} />;

      case "faq":
        return <FAQ onBack={handleBack} />;

      case "foundersNote":
        return <FoundersNote onBack={handleBack} />;

      default:
        return (
          <SettingsMain
            userName={displayName}
            userEmail={email}
            onBack={handleBack}
            onManageAccount={() => setCurrentScreen("manageAccount")}
            onNotifications={() => setCurrentScreen("notifications")}
            onManageSubscription={handleManageSubscription}
            onMentalHealthHotlines={() => setCurrentScreen("helpline")}
            onFAQ={() => setCurrentScreen("faq")}
            onSendFeedback={handleSendFeedback}
            onFoundersNote={() => setCurrentScreen("foundersNote")}
            onLogout={handleLogout}
          />
        );
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.product.black }}>
      <Animated.View
        key={currentScreen}
        entering={FadeIn.duration(200)}
        exiting={FadeOut.duration(150)}
        style={{ flex: 1 }}
      >
        {renderScreen()}
      </Animated.View>
    </View>
  );
};

export default SettingsFlow;
