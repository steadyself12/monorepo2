// apps/mobile/constants/supabase.ts
/**
 * Supabase Configuration
 *
 * SECURITY NOTES:
 * - Production builds MUST have EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY set
 * - HTTPS is enforced in production
 * - Local development uses the standard Supabase local anon key
 */
import { Platform } from "react-native";

// Standard local Supabase anon key (same for all local Supabase installations)
// This is safe to commit - it only works with local Supabase instances
const LOCAL_SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";

/**
 * Get Supabase URL with environment-based validation
 */
const getSupabaseUrl = (): string => {
  const envUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;

  if (envUrl) {
    const cleanUrl = envUrl.replace(/\/$/, ""); // trim trailing slash

    // Enforce HTTPS in production
    if (!__DEV__ && !cleanUrl.startsWith("https://")) {
      throw new Error(
        "[Supabase] Production URL must use HTTPS. " +
          "Set EXPO_PUBLIC_SUPABASE_URL to your https:// Supabase project URL.",
      );
    }

    return cleanUrl;
  }

  // Production requires explicit URL
  if (!__DEV__) {
    throw new Error(
      "[Supabase] EXPO_PUBLIC_SUPABASE_URL environment variable is required for production builds. " +
        "Add it to your eas.json or .env file.",
    );
  }

  // Development fallback: local Supabase
  // Android emulator uses 10.0.2.2 to reach host machine's localhost
  if (Platform.OS === "android") {
    return "http://10.0.2.2:54321";
  }
  return "http://127.0.0.1:54321";
};

/**
 * Get Supabase anon key with environment-based validation
 */
const getSupabaseAnonKey = (): string => {
  const envKey =
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (envKey) {
    return envKey;
  }

  // Production requires explicit key
  if (!__DEV__) {
    throw new Error(
      "[Supabase] EXPO_PUBLIC_SUPABASE_ANON_KEY environment variable is required for production builds. " +
        "Add it to your eas.json or .env file.",
    );
  }

  // Development fallback: standard local Supabase anon key
  return LOCAL_SUPABASE_ANON_KEY;
};

export const supabaseUrl = getSupabaseUrl();
export const supabaseAnonKey = getSupabaseAnonKey();
