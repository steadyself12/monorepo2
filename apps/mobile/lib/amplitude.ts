/**
 * Amplitude Analytics
 *
 * Single source of truth for all Amplitude tracking.
 * Integrates with existing observability service.
 *
 * Setup:
 * 1. Create two projects in Amplitude:
 *    - steadyself DEV (for development + TestFlight)
 *    - steadyself PROD (for App Store / Play Store)
 * 2. Add API keys to .env and eas.json
 */
import * as amplitude from "@amplitude/analytics-react-native";
import { Platform } from "react-native";

// ━━━ TYPES ━━━

export type AmplitudeEvent =
  // ── AUTH ──
  | "Auth_SignUp_Started"
  | "Auth_SignUp_Completed"
  | "Auth_SignUp_Failed"
  | "Auth_SignIn_Started"
  | "Auth_SignIn_Completed"
  | "Auth_SignIn_Failed"
  | "Auth_SignOut_Completed"
  | "Auth_Google_Started"
  | "Auth_Google_Completed"
  | "Auth_Google_Failed"
  | "Auth_PasswordReset_Requested"
  | "Auth_EmailVerification_Sent"
  | "Auth_EmailVerification_Completed"
  | "account_created"

  // ── ONBOARDING ──
  | "Onboarding_Started"
  | "Onboarding_StepViewed"
  | "Onboarding_StepCompleted"
  | "Onboarding_Completed"
  | "Onboarding_Skipped"
  | "Onboarding_PermissionGranted"
  | "Onboarding_PermissionDenied"
  | "mobile_onboarding_terms_and_conditions_accepted"
  | "mobile_onboarding_what_brings_you_here"
  | "mobile_onboarding_help_you_steady_continue"
  | "mobile_onboarding_pricing_plan_clicked"
  | "mobile_onboarding_mic_access"
  | "mobile_onboarding_notifications_access"

  // ── NAVIGATION ──
  | "Screen_Viewed"
  | "mobile_top_nav_item_clicked"
  | "mobile_side_menu_item_clicked"

  // ── SAMSARA (Voice AI) ──
  | "Samsara_SessionStarted"
  | "Samsara_SessionEnded"
  | "Samsara_SessionFailed"
  | "Samsara_SwitchedToText"
  | "Samsara_MessageSent"
  | "mobile_samsara_chat_started"

  // ── MANAGING ANXIETY (33-Day Program) ──
  | "Program_DayStarted"
  | "Program_DayCompleted"
  | "Program_ExerciseStarted"
  | "Program_ExerciseCompleted"
  | "Program_ExerciseSkipped"
  | "mobile_managing_anxiety_screen_opened"
  | "mobile_micro_journaling_started"
  | "mobile_micro_journaling_send_message"
  | "mobile_breathing_exercises_started"
  | "mobile_breathing_exercises_session_complete"
  | "mobile_guided_meditation_started"
  | "mobile_reframe_and_refocus_started"
  | "mobile_affirmations_started"
  | "mobile_all_exercises_complete"

  // ── BREATHING ──
  | "Breathing_Started"
  | "Breathing_Completed"
  | "Breathing_Cancelled"

  // ── JOURNALING ──
  | "Journaling_Started"
  | "Journaling_Completed"
  | "Journaling_Saved"
  | "Journaling_Shared"

  // ── MEDITATION ──
  | "Meditation_Started"
  | "Meditation_Completed"
  | "Meditation_Paused"
  | "Meditation_Cancelled"

  // ── REFRAME ──
  | "Reframe_Started"
  | "Reframe_Completed"
  | "Reframe_GroundingCompleted"

  // ── AFTERCARE ──
  | "Aftercare_FeelingRated"
  | "Aftercare_CareLinkSent"
  | "Aftercare_QuoteViewed"
  | "mobile_quote_of_the_day_action_taken"

  // ── SETTINGS ──
  | "Settings_NotificationToggled"
  | "Settings_ProfileUpdated"
  | "Settings_PasswordChanged"
  | "Settings_AccountDeleted"
  | "Settings_FeedbackSent"
  | "mobile_give_feedback_clicked"
  | "mobile_log_out_clicked"

  // ── SUBSCRIPTION ──
  | "Subscription_Viewed"
  | "Subscription_Started"
  | "Subscription_Completed"
  | "Subscription_Cancelled"
  | "Subscription_Restored"

  // ── ERRORS ──
  | "Error_Occurred"
  | "Error_ApiFailure"
  | "Error_NetworkFailure";

// ━━━ STATE ━━━

let isInitialized = false;

// ━━━ INITIALIZATION ━━━

export function initializeAmplitude(): void {
  if (isInitialized) return;

  const apiKey = process.env.EXPO_PUBLIC_AMPLITUDE_API_KEY;

  if (!apiKey || apiKey === "your_dev_api_key_here" || apiKey.startsWith("YOUR_")) {
    if (__DEV__) {
      console.warn(
        "[Amplitude] API key not configured. Set EXPO_PUBLIC_AMPLITUDE_API_KEY in .env"
      );
    }
    return;
  }

  amplitude.init(apiKey, undefined, {
    trackingOptions: {
      ipAddress: false, // Privacy: don't track IP
      carrier: false,
      country: true,
      language: true,
      platform: true,
      osName: true,
      osVersion: true,
      deviceModel: true,
    },
    trackingSessionEvents: true, // Auto track session start/end
  });

  // Tag every event with platform
  amplitude.setGroup("platform", Platform.OS);

  isInitialized = true;

  // Send initialization event to confirm connection
  amplitude.track("App_Initialized", {
    platform: Platform.OS,
    timestamp: new Date().toISOString(),
  });

  if (__DEV__) {
    console.log("[Amplitude] Initialized for", Platform.OS);
  }
}

// ━━━ USER IDENTIFICATION ━━━

export function identifyUser(
  userId: string,
  traits?: {
    // Note: email and displayName intentionally excluded for GDPR/privacy compliance
    createdAt?: string;
    plan?: string;
  }
): void {
  if (!isInitialized) return;

  amplitude.setUserId(userId);

  if (traits) {
    const identify = new amplitude.Identify();
    if (traits.createdAt) identify.set("created_at", traits.createdAt);
    if (traits.plan) identify.set("plan", traits.plan);
    amplitude.identify(identify);
  }

  if (__DEV__) {
    console.log("[Amplitude] User identified:", userId, traits);
  }
}

export function resetUser(): void {
  if (!isInitialized) return;

  amplitude.setUserId(undefined);
  amplitude.reset();

  if (__DEV__) {
    console.log("[Amplitude] User reset");
  }
}

// ━━━ EVENT TRACKING ━━━

export function track(
  event: AmplitudeEvent,
  properties?: Record<string, string | number | boolean | string[] | null | undefined>
): void {
  if (__DEV__) {
    console.log("[Amplitude]", event, properties ?? {});
  }

  if (!isInitialized) return;

  // Filter out undefined/null properties
  const cleanProperties = properties
    ? Object.fromEntries(
        Object.entries(properties).filter(
          ([, v]) => v !== undefined && v !== null
        )
      )
    : undefined;

  amplitude.track(event, cleanProperties);
}

// ━━━ SCREEN TRACKING ━━━

export function trackScreen(
  screenName: string,
  properties?: Record<string, string | number | boolean>
): void {
  track("Screen_Viewed", {
    screen_name: screenName,
    ...properties,
  });
}

// ━━━ USER PROPERTIES ━━━

export function setUserProperty(
  property: string,
  value: string | number | boolean
): void {
  if (!isInitialized) return;

  const identify = new amplitude.Identify();
  identify.set(property, value);
  amplitude.identify(identify);
}

export function incrementUserProperty(property: string, value = 1): void {
  if (!isInitialized) return;

  const identify = new amplitude.Identify();
  identify.add(property, value);
  amplitude.identify(identify);
}

// ━━━ REVENUE TRACKING ━━━

export function trackRevenue(
  productId: string,
  price: number,
  quantity = 1
): void {
  if (!isInitialized) return;

  const revenue = new amplitude.Revenue()
    .setProductId(productId)
    .setPrice(price)
    .setQuantity(quantity);

  amplitude.revenue(revenue);

  if (__DEV__) {
    console.log("[Amplitude] Revenue:", { productId, price, quantity });
  }
}

// ━━━ FLUSH (for critical events) ━━━

export function flushAmplitude(): void {
  if (!isInitialized) return;
  amplitude.flush();
}

export default {
  initialize: initializeAmplitude,
  identify: identifyUser,
  reset: resetUser,
  track,
  trackScreen,
  setUserProperty,
  incrementUserProperty,
  trackRevenue,
  flush: flushAmplitude,
};
