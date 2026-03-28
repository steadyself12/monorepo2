/**
 * Amplitude Analytics
 *
 * Single source of truth for all Amplitude tracking.
 * Integrates with existing observability service.
 *
 * Setup:
 * 1. Create two projects in Amplitude:
 *    - SteadySelf DEV (for development + TestFlight)
 *    - SteadySelf PROD (for App Store / Play Store)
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

  // ── ONBOARDING ──
  | "Onboarding_Started"
  | "Onboarding_StepViewed"
  | "Onboarding_StepCompleted"
  | "Onboarding_Completed"
  | "Onboarding_Skipped"
  | "Onboarding_PermissionGranted"
  | "Onboarding_PermissionDenied"

  // ── NAVIGATION ──
  | "Screen_Viewed"

  // ── SAMSARA (Voice AI) ──
  | "Samsara_SessionStarted"
  | "Samsara_SessionEnded"
  | "Samsara_SessionFailed"
  | "Samsara_SwitchedToText"
  | "Samsara_MessageSent"

  // ── MANAGING ANXIETY (33-Day Program) ──
  | "Program_DayStarted"
  | "Program_DayCompleted"
  | "Program_ExerciseStarted"
  | "Program_ExerciseCompleted"
  | "Program_ExerciseSkipped"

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

  // ── SETTINGS ──
  | "Settings_NotificationToggled"
  | "Settings_ProfileUpdated"
  | "Settings_PasswordChanged"
  | "Settings_AccountDeleted"
  | "Settings_FeedbackSent"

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
    email?: string;
    createdAt?: string;
    plan?: string;
    displayName?: string;
  }
): void {
  if (!isInitialized) return;

  amplitude.setUserId(userId);

  if (traits) {
    const identify = new amplitude.Identify();
    if (traits.email) identify.set("email", traits.email);
    if (traits.createdAt) identify.set("created_at", traits.createdAt);
    if (traits.plan) identify.set("plan", traits.plan);
    if (traits.displayName) identify.set("display_name", traits.displayName);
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
  properties?: Record<string, string | number | boolean | null | undefined>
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
