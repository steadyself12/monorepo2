/**
 * OAuth Utilities
 *
 * Handles OAuth authentication for Google.
 * Uses native Google Sign-In SDK with Supabase signInWithIdToken (nonce-verified).
 */
import { Platform } from "react-native";
import { supabase } from "../../../lib/supabase";
import * as Crypto from "expo-crypto";
import {
  GoogleSignin,
  isSuccessResponse,
  isErrorWithCode,
  statusCodes,
} from "@react-native-google-signin/google-signin";

// Lazy load expo modules to avoid crashes when native modules aren't available
let Linking: typeof import("expo-linking") | null = null;
let WebBrowser: typeof import("expo-web-browser") | null = null;
let modulesAvailable = false;
let modulesChecked = false;

async function loadExpoModules(): Promise<{
  Linking: typeof import("expo-linking");
  WebBrowser: typeof import("expo-web-browser");
} | null> {
  if (modulesChecked && !modulesAvailable) {
    return null;
  }

  if (!Linking || !WebBrowser) {
    try {
      Linking = await import("expo-linking");
      WebBrowser = await import("expo-web-browser");

      // Test if native modules are actually available
      // This will throw if running in Expo Go without native support
      const testUrl = Linking.createURL("test");
      if (!testUrl) {
        throw new Error("Linking not working");
      }

      // Only call maybeCompleteAuthSession if the module is properly loaded
      if (WebBrowser?.maybeCompleteAuthSession) {
        WebBrowser.maybeCompleteAuthSession();
      }

      modulesAvailable = true;
      modulesChecked = true;
    } catch (error) {
      modulesChecked = true;
      modulesAvailable = false;
      return null;
    }
  }
  return { Linking: Linking!, WebBrowser: WebBrowser! };
}

// Types
export interface OAuthResult {
  success: boolean;
  error?: string;
  /** True if this is a newly created user (created within last 10 seconds) */
  isNewUser?: boolean;
  /** True if this is a password recovery flow */
  isRecovery?: boolean;
}

// Valid URL schemes for deep links (production security)
const VALID_URL_SCHEMES = ["steadyself://", "exp://"] as const;

/**
 * Validate that a deep link URL is from a trusted source
 * Prevents deep link injection attacks
 */
function isValidAuthUrl(url: string): boolean {
  if (!url || typeof url !== "string") {
    return false;
  }

  // Check for valid scheme
  const hasValidScheme = VALID_URL_SCHEMES.some((scheme) =>
    url.toLowerCase().startsWith(scheme),
  );

  if (!hasValidScheme) {
    if (__DEV__) {
      console.warn(
        "[OAuth] Rejected URL with invalid scheme:",
        url.substring(0, 50),
      );
    }
    return false;
  }

  // Check for valid auth paths
  const hasValidPath =
    url.includes("auth/callback") || url.includes("auth/reset-password");

  if (!hasValidPath) {
    if (__DEV__) {
      console.warn(
        "[OAuth] Rejected URL with invalid path:",
        url.substring(0, 50),
      );
    }
    return false;
  }

  return true;
}

/**
 * Check if the current user was just created (within last 10 seconds)
 * Used to detect new vs existing users after OAuth
 */
async function checkIfNewUser(): Promise<boolean> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.created_at) {
      return false;
    }

    const createdAt = new Date(user.created_at).getTime();
    const now = Date.now();
    const tenSeconds = 10 * 1000;

    // User is "new" if created within the last 10 seconds
    return now - createdAt < tenSeconds;
  } catch {
    return false;
  }
}

/**
 * Get the OAuth redirect URL for the app
 */
export async function getOAuthRedirectUrl(): Promise<string> {
  const modules = await loadExpoModules();
  if (!modules) {
    return "steadyself://auth/callback"; // Fallback URL
  }
  return modules.Linking.createURL("auth/callback");
}

/**
 * Handle OAuth/Auth callback URL
 * Called when the app receives a deep link after OAuth redirect, email verification, or password reset
 */
export async function handleOAuthCallback(url: string): Promise<OAuthResult> {
  // Validate URL before processing
  if (!isValidAuthUrl(url)) {
    return { success: false, error: "Invalid authentication URL" };
  }

  try {
    const modules = await loadExpoModules();

    // Parse the URL - check both query params and fragment (hash) params
    // Email verification uses fragment: steadyself://auth/callback#access_token=...
    // OAuth may use query params: steadyself://auth/callback?code=...
    const parsed = modules ? modules.Linking.parse(url) : { queryParams: null };

    // Extract params from fragment if present (email verification, implicit OAuth)
    let params: Record<string, string> = {};

    // Check for fragment params (after #)
    const hashIndex = url.indexOf("#");
    if (hashIndex !== -1) {
      const fragment = url.substring(hashIndex + 1);
      const fragmentParams = new URLSearchParams(fragment);
      fragmentParams.forEach((value, key) => {
        params[key] = value;
      });
    }

    // Also check query params
    if (parsed.queryParams) {
      Object.entries(parsed.queryParams).forEach(([key, value]) => {
        if (value && typeof value === "string") {
          params[key] = value;
        }
      });
    }

    // Detect if this is a password recovery flow
    const isRecovery =
      params.type === "recovery" || url.includes("reset-password");

    // Check for error in callback
    if (params.error) {
      const errorDescription = params.error_description || params.error;
      return { success: false, error: String(errorDescription) };
    }

    // Handle access_token and refresh_token (from email verification or implicit OAuth)
    if (params.access_token) {
      const { error } = await supabase.auth.setSession({
        access_token: params.access_token,
        refresh_token: params.refresh_token || "",
      });

      if (error) {
        return { success: false, error: error.message };
      }

      // Check if user is new by comparing created_at with current time
      const isNewUser = await checkIfNewUser();
      return { success: true, isNewUser, isRecovery };
    }

    // Handle code exchange (PKCE flow) - Supabase handles this via exchangeCodeForSession
    if (params.code) {
      const { error } = await supabase.auth.exchangeCodeForSession(params.code);

      if (error) {
        return { success: false, error: error.message };
      }

      // Check if user is new by comparing created_at with current time
      const isNewUser = await checkIfNewUser();
      return { success: true, isNewUser, isRecovery };
    }

    return { success: false, error: "No authentication tokens found" };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Auth callback failed",
    };
  }
}

/**
 * Generate a random nonce for OAuth security
 * Uses expo-crypto for React Native compatibility
 */
function generateNonce(length = 32): string {
  const randomBytes = Crypto.getRandomBytes(length);
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars[randomBytes[i] % chars.length];
  }
  return result;
}

/**
 * Hash a string using SHA-256
 * Uses expo-crypto for React Native compatibility
 */
async function sha256(message: string): Promise<string> {
  return await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    message,
  );
}

/**
 * Sign in with Google using native Google Sign-In SDK + Supabase signInWithIdToken.
 * A per-attempt nonce is generated, hashed, and passed to both Google and Supabase
 * so Supabase can verify the token without a custom Edge Function.
 */
export async function signInWithGoogle(): Promise<OAuthResult> {
  try {
    const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
    if (!webClientId) {
      return {
        success: false,
        error: "Google Sign-In not available. Please try another sign-in method.",
      };
    }

    // Generate a fresh nonce for this sign-in attempt
    const rawNonce = generateNonce();
    const hashedNonce = await sha256(rawNonce);

    // Configure with the hashed nonce so Google embeds it in the ID token
    const config: Parameters<typeof GoogleSignin.configure>[0] & { iosClientId?: string; nonce?: string } = {
      webClientId,
      scopes: ["profile", "email"],
      offlineAccess: true,
      nonce: hashedNonce,
    };
    if (Platform.OS === "ios" && process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID) {
      config.iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
    }
    GoogleSignin.configure(config as Parameters<typeof GoogleSignin.configure>[0]);

    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) {
      return { success: false, error: "Google sign in failed" };
    }

    const idToken = response.data.idToken;
    if (!idToken) {
      return { success: false, error: "No ID token received from Google" };
    }

    // Supabase verifies sha256(rawNonce) matches the nonce embedded in idToken
    const { error } = await supabase.auth.signInWithIdToken({
      provider: "google",
      token: idToken,
      nonce: rawNonce,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    const isNewUser = await checkIfNewUser();
    return { success: true, isNewUser };
  } catch (error: unknown) {
    if (isErrorWithCode(error)) {
      switch (error.code) {
        case statusCodes.SIGN_IN_CANCELLED:
          return { success: false, error: "Sign in cancelled" };
        case statusCodes.IN_PROGRESS:
          return { success: false, error: "Sign in already in progress" };
        case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
          return { success: false, error: "Google Play Services not available" };
        default:
          return { success: false, error: error.message ?? "Google sign in failed" };
      }
    }

    return {
      success: false,
      error: error instanceof Error ? error.message : "Google sign in failed",
    };
  }
}

/**
 * Setup URL listener for auth callbacks (OAuth, email verification, password reset)
 * Call this in App.tsx to handle deep links
 */
export function setupOAuthUrlListener(
  onCallback: (result: OAuthResult) => void,
): () => void {
  let subscription: { remove: () => void } | null = null;

  const handleUrl = async (event: { url: string }) => {
    const { url } = event;

    // Validate URL before processing (security check)
    if (!isValidAuthUrl(url)) {
      return;
    }

    // Check if this is an auth callback (handles OAuth, email verification, password reset)
    if (url.includes("auth/callback") || url.includes("auth/reset-password")) {
      const result = await handleOAuthCallback(url);
      onCallback(result);
    }
  };

  // Setup listener asynchronously
  loadExpoModules()
    .then((modules) => {
      if (!modules) {
        return;
      }

      const { Linking } = modules;

      // Listen for incoming URLs
      subscription = Linking.addEventListener("url", handleUrl);

      // Check for initial URL (app opened via deep link)
      Linking.getInitialURL().then((url) => {
        if (url && isValidAuthUrl(url)) {
          if (
            url.includes("auth/callback") ||
            url.includes("auth/reset-password")
          ) {
            handleOAuthCallback(url).then(onCallback);
          }
        }
      });
    })
    .catch(() => {
      // Auth URL listener not available
    });

  // Return cleanup function
  return () => {
    subscription?.remove();
  };
}
