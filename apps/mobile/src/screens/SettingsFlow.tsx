/**
 * Settings Flow
 *
 * Complete flow for settings screens
 * Handles navigation between SettingsMain and all sub-settings screens
 * Connected to backend for account management
 */
import React, { useState } from "react";
import { Alert, Linking, Platform, View, Modal, TextInput, StyleSheet, TouchableOpacity, KeyboardAvoidingView } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { Typography, colors, spacing, radius } from "../primitives";
import {
  SettingsMain,
  ManageAccountEmail,
  NotificationsSettings,
  FAQ,
  FoundersNote,
  MentalHealthHotlines,
} from "./settings";
import { useUser, usePreferences } from "../services/hooks";
import { useAuth } from "../services/auth";
import { supabase } from "../../lib/supabase";
import {
  scheduleNotifications,
  checkPermissions,
} from "../services/notifications";
import { track } from "../../lib/amplitude";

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

  // Edit name modal state (for Android compatibility)
  const [showEditNameModal, setShowEditNameModal] = useState(false);
  const [editNameValue, setEditNameValue] = useState("");

  // Backend hooks
  const { profile, updateProfile } = useUser();
  const { preferences, updatePreferences } = usePreferences();
  const { signOut, sendPasswordResetEmail, state } = useAuth();

  // Use profile data if available
  const displayName = profile?.display_name || userName;
  const email = profile?.email || userEmail;

  // Check if user signed in with OAuth (Google or Apple) - they can't change password
  // We check multiple sources because the magic link session can overwrite app_metadata.provider
  const isOAuthUser = (() => {
    const user = state.user;
    if (!user) return false;

    // Check 1: identities array (most reliable - shows all linked providers)
    const hasOAuthIdentity = user.identities?.some(
      (identity) => identity.provider === "google" || identity.provider === "apple"
    );

    // Check 2: app_metadata.providers array (set by our Edge Function)
    const providers = (user.app_metadata as { providers?: string[] })?.providers || [];
    const hasOAuthProvider = providers.includes("google") || providers.includes("apple");

    // Check 3: profile auth_provider (fallback, may be incorrect due to magic link)
    const profileIsOAuth = profile?.auth_provider === "google" || profile?.auth_provider === "apple";

    if (__DEV__) {
      console.log("[Settings] OAuth detection:", {
        identities: user.identities?.map(i => i.provider),
        appMetadataProviders: providers,
        appMetadataProvider: (user.app_metadata as { provider?: string })?.provider,
        profileAuthProvider: profile?.auth_provider,
        hasOAuthIdentity,
        hasOAuthProvider,
        profileIsOAuth,
      });
    }

    return hasOAuthIdentity || hasOAuthProvider || profileIsOAuth;
  })();

  const handleBack = () => {
    if (currentScreen === "main") {
      onExit?.();
    } else {
      setCurrentScreen("main");
    }
  };

  const handleLogout = async () => {
    track("mobile_log_out_clicked");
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
    if (Platform.OS === "ios") {
      // iOS supports Alert.prompt natively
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
    } else {
      // Android: show custom modal with text input
      setEditNameValue(displayName);
      setShowEditNameModal(true);
    }
  };

  const handleSaveNameAndroid = async () => {
    if (editNameValue && editNameValue.trim()) {
      try {
        await updateProfile({ displayName: editNameValue.trim() });
        setShowEditNameModal(false);
      } catch (error) {
        Alert.alert("Error", "Failed to update name");
      }
    }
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

  // Navigate based on current screen
  const renderScreen = () => {
    switch (currentScreen) {
      case "main":
        return (
          <SettingsMain
            userName={displayName}
            userEmail={email}
            onBack={handleBack}
            onManageAccount={() => {
              track("mobile_side_menu_item_clicked", { clicked_item: "manage_account" });
              setCurrentScreen("manageAccount");
            }}
            onNotifications={() => {
              track("mobile_side_menu_item_clicked", { clicked_item: "notifications" });
              setCurrentScreen("notifications");
            }}
            onManageSubscription={() => {
              track("mobile_side_menu_item_clicked", { clicked_item: "manage_subscription" });
              handleManageSubscription();
            }}
            onMentalHealthHotlines={() => {
              track("mobile_side_menu_item_clicked", { clicked_item: "mental_health_hotlines" });
              setCurrentScreen("helpline");
            }}
            onFAQ={() => {
              track("mobile_side_menu_item_clicked", { clicked_item: "faqs" });
              setCurrentScreen("faq");
            }}
            onFoundersNote={() => {
              track("mobile_side_menu_item_clicked", { clicked_item: "founders_note" });
              setCurrentScreen("foundersNote");
            }}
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
            onChangePassword={isOAuthUser ? undefined : handleChangePassword}
            onDeleteAccount={handleDeleteAccount}
            isChangingPassword={isChangingPassword}
            isOAuthUser={isOAuthUser}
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

      {/* Edit Name Modal (Android) */}
      <Modal
        visible={showEditNameModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEditNameModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <Typography variant="h4" style={{ marginBottom: spacing.sm }}>
              Edit Name
            </Typography>
            <Typography variant="body" color="secondary" style={{ marginBottom: spacing.md }}>
              Enter your new display name:
            </Typography>
            <TextInput
              style={styles.textInput}
              value={editNameValue}
              onChangeText={setEditNameValue}
              placeholder="Your name"
              placeholderTextColor={colors.text.tertiary}
              autoFocus
              selectTextOnFocus
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalButtonCancel}
                onPress={() => setShowEditNameModal(false)}
              >
                <Typography variant="body-semibold" color="secondary">
                  Cancel
                </Typography>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalButtonSave}
                onPress={handleSaveNameAndroid}
              >
                <Typography variant="body-semibold" style={{ color: colors.product.black }}>
                  Save
                </Typography>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.default,
  },
  modalContent: {
    backgroundColor: colors.product.darkSurface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    width: "100%",
    maxWidth: 340,
  },
  textInput: {
    backgroundColor: colors.product.darkElevated,
    borderRadius: radius.md,
    padding: spacing.md,
    color: colors.text.primary,
    fontSize: 16,
    fontFamily: "Rubik-Regular",
    marginBottom: spacing.lg,
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.sm,
  },
  modalButtonCancel: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  modalButtonSave: {
    backgroundColor: colors.product.white,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.round,
  },
});

export default SettingsFlow;
