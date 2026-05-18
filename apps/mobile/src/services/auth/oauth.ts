/**
 * OAuth Utilities
 *
 * Handles third-party OAuth authentication for Apple and Google.
 * - Apple: Uses native Sign In with Apple on iOS, falls back to web OAuth
 * - Google: Uses native Google Sign-In SDK (shows app name, not domain)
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

// Configure Google Sign-In lazily to avoid crashes on startup
let googleSignInConfigured = false;

function ensureGoogleSignInConfigured(): boolean {
  if (googleSignInConfigured) return true;

  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

  // Don't configure if webClientId is missing - it will crash
  if (!webClientId) {
    if (__DEV__)
      console.error(
        "[OAuth] Google Sign-In not configured: missing EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID",
      );
    return false;
  }

  try {
    const config: Parameters<typeof GoogleSignin.configure>[0] & { iosClientId?: string } = {
      webClientId,
      scopes: ["profile", "email"],
      offlineAccess: true,
    };

    // Only add iosClientId on iOS
    if (Platform.OS === "ios" && process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID) {
      config.iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
    }

    GoogleSignin.configure(config as Parameters<typeof GoogleSignin.configure>[0]);
    googleSignInConfigured = true;
    return true;
  } catch (error) {
    if (__DEV__)
      console.error("[OAuth] Failed to configure Google Sign-In:", error);
    return false;
  }
}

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
 * Decode a JWT token and extract the payload
 * Used to extract the nonce from Google's id_token
 */
function decodeJwtPayload(token: string): { nonce?: string } {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) {
      return {};
    }

    // Base64url decode the payload (middle part)
    const payload = parts[1];
    // Convert base64url to base64
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    // Pad with '=' if needed
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    // Decode using built-in base64 (available in React Native's JS engine)
    const decoded = decodeURIComponent(
      Array.from(atob(padded))
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join(""),
    );
    return JSON.parse(decoded);
  } catch (error) {
    if (__DEV__) {
      console.warn("[OAuth] Failed to decode JWT:", error);
    }
    return {};
  }
}

/**
 * Sign in with Google using native Google Sign-In SDK
 * Shows your app name in Google's UI instead of the Supabase domain
 *
 * Uses a custom Edge Function to bypass Supabase's nonce verification,
 * which fails on iOS because the native SDK doesn't expose the raw nonce.
 */
export async function signInWithGoogle(): Promise<OAuthResult> {
  try {
    // Ensure Google Sign-In is configured before use
    if (!ensureGoogleSignInConfigured()) {
      return {
        success: false,
        error:
          "Google Sign-In not available. Please try another sign-in method.",
      };
    }

    // Check for Google Play Services (Android) or availability
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

    // Trigger native Google Sign-In UI
    const response = await GoogleSignin.signIn();

    if (!isSuccessResponse(response)) {
      return { success: false, error: "Google sign in failed" };
    }

    const idToken = response.data.idToken;

    if (!idToken) {
      return { success: false, error: "No ID token received from Google" };
    }

    if (__DEV__) {
      console.log("[OAuth] Got Google ID token, calling Edge Function...");
    }

    // Call our Edge Function that handles token verification without nonce issues
    const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
    const anonKey =
      process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    const edgeFunctionUrl = `${supabaseUrl}/functions/v1/google-signin`;

    const edgeResponse = await fetch(edgeFunctionUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${anonKey}`,
      },
      body: JSON.stringify({ idToken }),
    });

    const result = await edgeResponse.json();

    if (!edgeResponse.ok || result.error) {
      if (__DEV__) {
        console.log("[OAuth] Edge Function error:", result.error);
      }
      return { success: false, error: result.error || "Sign in failed" };
    }

    if (__DEV__) {
      console.log("[OAuth] Edge Function success, setting session...");
    }

    // Set the session returned by our Edge Function
    const { error: sessionError } = await supabase.auth.setSession({
      access_token: result.session.access_token,
      refresh_token: result.session.refresh_token,
    });

    if (sessionError) {
      if (__DEV__) {
        console.log("[OAuth] Failed to set session:", sessionError.message);
      }
      return { success: false, error: sessionError.message };
    }

    return { success: true, isNewUser: result.isNewUser };
  } catch (error: unknown) {
    if (isErrorWithCode(error)) {
      switch (error.code) {
        case statusCodes.SIGN_IN_CANCELLED:
          return { success: false, error: "Sign in cancelled" };
        case statusCodes.IN_PROGRESS:
          return { success: false, error: "Sign in already in progress" };
        case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
          return {
            success: false,
            error: "Google Play Services not available",
          };
        default:
          return {
            success: false,
            error: error.message ?? "Google sign in failed",
          };
      }
    }

    return {
      success: false,
      error: error instanceof Error ? error.message : "Google sign in failed",
    };
  }
}

/**
 * Sign in with Apple
 * Uses native Sign In with Apple on iOS, web OAuth on other platforms
 */
export async function signInWithApple(): Promise<OAuthResult> {
  // Use native Apple Sign In on iOS
  if (Platform.OS === "ios") {
    return signInWithAppleNative();
  }

  // Fall back to web OAuth on other platforms
  return signInWithAppleWeb();
}

/**
 * Native Apple Sign In for iOS
 */
async function signInWithAppleNative(): Promise<OAuthResult> {
  try {
    // Dynamically import to avoid errors on non-iOS platforms
    const AppleAuthentication = await import("expo-apple-authentication");

    // Check if Apple Auth is available
    const isAvailable = await AppleAuthentication.isAvailableAsync();
    if (!isAvailable) {
      return signInWithAppleWeb();
    }

    // Request Apple Sign In
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });

    if (!credential.identityToken) {
      return { success: false, error: "No identity token received from Apple" };
    }

    // Sign in to Supabase with the Apple ID token
    // Note: Apple only provides name on first sign in, store it if available
    const displayName = credential.fullName
      ? `${credential.fullName.givenName || ""} ${credential.fullName.familyName || ""}`.trim()
      : undefined;

    const { error } = await supabase.auth.signInWithIdToken({
      provider: "apple",
      token: credential.identityToken,
    });

    // If we got a display name, update the user profile after sign in
    if (!error && displayName) {
      await supabase.auth.updateUser({
        data: { display_name: displayName },
      });
    }

    if (error) {
      return { success: false, error: error.message };
    }

    // Check if user is new
    const isNewUser = await checkIfNewUser();
    return { success: true, isNewUser };
  } catch (error: unknown) {
    // Handle user cancellation
    if (error && typeof error === "object" && "code" in error) {
      const appleError = error as { code: string };
      if (appleError.code === "ERR_REQUEST_CANCELED") {
        return { success: false, error: "Sign in cancelled" };
      }
    }

    return {
      success: false,
      error: error instanceof Error ? error.message : "Apple sign in failed",
    };
  }
}

/**
 * Web-based Apple Sign In (fallback for non-iOS)
 */
async function signInWithAppleWeb(): Promise<OAuthResult> {
  try {
    const modules = await loadExpoModules();
    if (!modules) {
      return {
        success: false,
        error: "OAuth not available. Please use a development build.",
      };
    }
    const { WebBrowser } = modules;
    const redirectUrl = await getOAuthRedirectUrl();

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "apple",
      options: {
        redirectTo: redirectUrl,
        skipBrowserRedirect: true,
      },
    });

    if (error) {
      return { success: false, error: error.message };
    }

    if (data.url) {
      const result = await WebBrowser.openAuthSessionAsync(
        data.url,
        redirectUrl,
      );

      if (result.type === "success" && result.url) {
        return handleOAuthCallback(result.url);
      } else if (result.type === "cancel") {
        return { success: false, error: "Sign in cancelled" };
      }
    }

    return { success: false, error: "Failed to get OAuth URL" };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Apple sign in failed",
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
