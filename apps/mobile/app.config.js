/**
 * Dynamic Expo Configuration
 *
 * Supports separate DEV and PROD environments:
 * - DEV: development, preview builds (internal testing, TestFlight)
 * - PROD: production builds (App Store, Play Store)
 *
 * Environment is determined by APP_ENV variable set in eas.json
 */

const IS_DEV = process.env.APP_ENV !== "production";

// Bundle identifier - SAME for all builds
// We use TestFlight/Play Store tracks to separate internal vs public
const BUNDLE_ID = "com.steadyself.app";

// App display name - SAME for all builds (lowercase per brand guidelines)
const APP_NAME = "steadyself";

// Sentry project
const SENTRY_PROJECT = IS_DEV ? "steadyself-dev" : "steadyself-prod";

// Google Sign-In URL scheme (based on iOS client ID)
const GOOGLE_IOS_URL_SCHEME = "com.googleusercontent.apps.435419258136-g4e8qbp0l7rkjsthhn5nju7ro93rto82";

export default {
  expo: {
    name: APP_NAME,
    slug: "steadyself",
    version: "1.3.0",
    scheme: "steadyself",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "dark",
    newArchEnabled: true,
    splash: {
      image: "./assets/splash-icon.png",
      resizeMode: "contain",
      backgroundColor: "#101010",
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: BUNDLE_ID,
      buildNumber: "1",
      usesAppleSignIn: true,
      icon: "./assets/icon.png",
      infoPlist: {
        NSSpeechRecognitionUsageDescription:
          "steadyself uses speech recognition to allow you to speak with Samsara, your mental health companion.",
        NSMicrophoneUsageDescription:
          "steadyself needs microphone access so you can speak with Samsara during voice sessions.",
        NSPhotoLibraryUsageDescription:
          "steadyself allows you to save and share inspirational quotes as images.",
        ITSAppUsesNonExemptEncryption: false,
        UIBackgroundModes: ["remote-notification", "audio"],
      },
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#101010",
      },
      edgeToEdgeEnabled: true,
      predictiveBackGestureEnabled: false,
      package: BUNDLE_ID,
      versionCode: 1,
      googleServicesFile: "./google-services.json",
      permissions: [
        "android.permission.RECORD_AUDIO",
        "android.permission.INTERNET",
        "android.permission.POST_NOTIFICATIONS",
        "android.permission.SCHEDULE_EXACT_ALARM",
        "android.permission.RECEIVE_BOOT_COMPLETED",
        "android.permission.VIBRATE",
        "android.permission.FOREGROUND_SERVICE",
        "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
      ],
      intentFilters: [
        {
          action: "VIEW",
          autoVerify: true,
          data: [
            {
              scheme: "steadyself",
              host: "auth",
              pathPrefix: "/callback",
            },
            {
              scheme: "steadyself",
              host: "auth",
              pathPrefix: "/reset-password",
            },
          ],
          category: ["BROWSABLE", "DEFAULT"],
        },
      ],
    },
    web: {
      favicon: "./assets/favicon.png",
    },
    // OTA Updates configuration
    updates: {
      enabled: true,
      fallbackToCacheTimeout: 0,
      url: "https://u.expo.dev/a2b2db78-9d4d-4968-bd0d-3243f3b77716",
    },
    runtimeVersion: {
      policy: "appVersion",
    },
    extra: {
      eas: {
        projectId: "a2b2db78-9d4d-4968-bd0d-3243f3b77716",
      },
      // Expose environment to the app at runtime
      appEnv: process.env.APP_ENV || "development",
    },
    plugins: [
      "expo-font",
      "expo-apple-authentication",
      [
        "expo-audio",
        {
          microphonePermission:
            "steadyself needs microphone access for voice sessions with Samsara.",
          enableBackgroundPlayback: true,
        },
      ],
      [
        "expo-notifications",
        {
          icon: "./assets/icon.png",
          color: "#9D8DFF",
          sounds: [],
          defaultChannel: "default",
        },
      ],
      [
        "expo-speech-recognition",
        {
          microphonePermission:
            "steadyself needs microphone access so you can speak with Samsara during voice sessions.",
          speechRecognitionPermission:
            "steadyself uses speech recognition to allow you to speak with Samsara, your mental health companion.",
        },
      ],
      "expo-secure-store",
      "expo-updates",
      [
        "@react-native-google-signin/google-signin",
        {
          iosUrlScheme: GOOGLE_IOS_URL_SCHEME,
        },
      ],
      [
        "@sentry/react-native/expo",
        {
          organization: "steadyself",
          project: SENTRY_PROJECT,
        },
      ],
    ],
  },
};
