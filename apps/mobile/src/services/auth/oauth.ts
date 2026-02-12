/**
 * OAuth Utilities
 *
 * Handles third-party OAuth authentication for Apple and Google.
 * - Apple: Uses native Sign In with Apple on iOS, falls back to web OAuth
 * - Google: Uses web OAuth with deep link callback
 */
import { Platform } from 'react-native';
import { supabase } from '../../../lib/supabase';
import { createLogger } from '../core/logger';

const logger = createLogger('OAuth');

// Lazy load expo modules to avoid crashes when native modules aren't available
let Linking: typeof import('expo-linking') | null = null;
let WebBrowser: typeof import('expo-web-browser') | null = null;

async function loadExpoModules() {
  if (!Linking || !WebBrowser) {
    try {
      Linking = await import('expo-linking');
      WebBrowser = await import('expo-web-browser');
      // Only call maybeCompleteAuthSession if the module is properly loaded
      if (WebBrowser?.maybeCompleteAuthSession) {
        WebBrowser.maybeCompleteAuthSession();
      } else {
        logger.warn('loadExpoModules', 'WebBrowser module loaded but maybeCompleteAuthSession not available');
      }
    } catch (error) {
      logger.error('loadExpoModules', 'Failed to load expo modules', error);
      throw new Error('OAuth is not available. Please rebuild your development client.');
    }
  }
  return { Linking: Linking!, WebBrowser: WebBrowser! };
}

// Types
export interface OAuthResult {
  success: boolean;
  error?: string;
}

/**
 * Get the OAuth redirect URL for the app
 */
export async function getOAuthRedirectUrl(): Promise<string> {
  const { Linking } = await loadExpoModules();
  return Linking.createURL('auth/callback');
}

/**
 * Handle OAuth callback URL
 * Called when the app receives a deep link after OAuth redirect
 */
export async function handleOAuthCallback(url: string): Promise<OAuthResult> {
  logger.info('handleOAuthCallback', 'Processing OAuth callback', { url });

  try {
    const { Linking } = await loadExpoModules();
    // Parse the URL to extract tokens
    const { queryParams } = Linking.parse(url);

    if (!queryParams) {
      logger.warn('handleOAuthCallback', 'No query params in callback URL');
      return { success: false, error: 'Invalid callback URL' };
    }

    // Check for error in callback
    if (queryParams.error) {
      const errorDescription = queryParams.error_description || queryParams.error;
      logger.error('handleOAuthCallback', 'OAuth error in callback', { error: errorDescription });
      return { success: false, error: String(errorDescription) };
    }

    // Handle access_token (implicit flow) or code (PKCE flow)
    if (queryParams.access_token) {
      // Supabase will handle this automatically via onAuthStateChange
      logger.info('handleOAuthCallback', 'Access token received, session will be set automatically');
      return { success: true };
    }

    // For code exchange (PKCE), Supabase handles this automatically
    // when the URL contains the code parameter
    logger.info('handleOAuthCallback', 'OAuth callback processed');
    return { success: true };
  } catch (error) {
    logger.error('handleOAuthCallback', 'Failed to handle OAuth callback', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'OAuth callback failed',
    };
  }
}

/**
 * Sign in with Google using web OAuth
 */
export async function signInWithGoogle(): Promise<OAuthResult> {
  logger.info('signInWithGoogle', 'Starting Google OAuth');

  try {
    const { WebBrowser } = await loadExpoModules();
    const redirectUrl = await getOAuthRedirectUrl();
    logger.debug('signInWithGoogle', 'Redirect URL', { redirectUrl });

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectUrl,
        skipBrowserRedirect: true,
      },
    });

    if (error) {
      logger.error('signInWithGoogle', 'Failed to initiate Google OAuth', error);
      return { success: false, error: error.message };
    }

    if (data.url) {
      // Open the OAuth URL in system browser
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);

      if (result.type === 'success' && result.url) {
        // Handle the callback
        return handleOAuthCallback(result.url);
      } else if (result.type === 'cancel') {
        logger.info('signInWithGoogle', 'User cancelled Google sign in');
        return { success: false, error: 'Sign in cancelled' };
      }
    }

    return { success: false, error: 'Failed to get OAuth URL' };
  } catch (error) {
    logger.error('signInWithGoogle', 'Google OAuth error', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Google sign in failed',
    };
  }
}

/**
 * Sign in with Apple
 * Uses native Sign In with Apple on iOS, web OAuth on other platforms
 */
export async function signInWithApple(): Promise<OAuthResult> {
  logger.info('signInWithApple', 'Starting Apple sign in', { platform: Platform.OS });

  // Use native Apple Sign In on iOS
  if (Platform.OS === 'ios') {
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
    const AppleAuthentication = await import('expo-apple-authentication');

    // Check if Apple Auth is available
    const isAvailable = await AppleAuthentication.isAvailableAsync();
    if (!isAvailable) {
      logger.warn('signInWithAppleNative', 'Apple Auth not available, falling back to web');
      return signInWithAppleWeb();
    }

    // Request Apple Sign In
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });

    logger.info('signInWithAppleNative', 'Got Apple credential', {
      hasIdentityToken: !!credential.identityToken,
      hasEmail: !!credential.email,
    });

    if (!credential.identityToken) {
      return { success: false, error: 'No identity token received from Apple' };
    }

    // Sign in to Supabase with the Apple ID token
    // Note: Apple only provides name on first sign in, store it if available
    const displayName = credential.fullName
      ? `${credential.fullName.givenName || ''} ${credential.fullName.familyName || ''}`.trim()
      : undefined;

    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: credential.identityToken,
    });

    // If we got a display name, update the user profile after sign in
    if (!error && displayName) {
      await supabase.auth.updateUser({
        data: { display_name: displayName },
      });
    }

    if (error) {
      logger.error('signInWithAppleNative', 'Supabase sign in failed', error);
      return { success: false, error: error.message };
    }

    logger.info('signInWithAppleNative', 'Apple sign in successful');
    return { success: true };
  } catch (error: unknown) {
    // Handle user cancellation
    if (error && typeof error === 'object' && 'code' in error) {
      const appleError = error as { code: string };
      if (appleError.code === 'ERR_REQUEST_CANCELED') {
        logger.info('signInWithAppleNative', 'User cancelled Apple sign in');
        return { success: false, error: 'Sign in cancelled' };
      }
    }

    logger.error('signInWithAppleNative', 'Apple sign in error', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Apple sign in failed',
    };
  }
}

/**
 * Web-based Apple Sign In (fallback for non-iOS)
 */
async function signInWithAppleWeb(): Promise<OAuthResult> {
  logger.info('signInWithAppleWeb', 'Starting Apple web OAuth');

  try {
    const { WebBrowser } = await loadExpoModules();
    const redirectUrl = await getOAuthRedirectUrl();

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'apple',
      options: {
        redirectTo: redirectUrl,
        skipBrowserRedirect: true,
      },
    });

    if (error) {
      logger.error('signInWithAppleWeb', 'Failed to initiate Apple OAuth', error);
      return { success: false, error: error.message };
    }

    if (data.url) {
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);

      if (result.type === 'success' && result.url) {
        return handleOAuthCallback(result.url);
      } else if (result.type === 'cancel') {
        logger.info('signInWithAppleWeb', 'User cancelled Apple sign in');
        return { success: false, error: 'Sign in cancelled' };
      }
    }

    return { success: false, error: 'Failed to get OAuth URL' };
  } catch (error) {
    logger.error('signInWithAppleWeb', 'Apple web OAuth error', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Apple sign in failed',
    };
  }
}

/**
 * Setup URL listener for OAuth callbacks
 * Call this in App.tsx to handle deep links
 */
export function setupOAuthUrlListener(
  onCallback: (result: OAuthResult) => void
): () => void {
  let subscription: { remove: () => void } | null = null;

  const handleUrl = async (event: { url: string }) => {
    const { url } = event;

    // Check if this is an auth callback
    if (url.includes('auth/callback')) {
      const result = await handleOAuthCallback(url);
      onCallback(result);
    }
  };

  // Setup listener asynchronously
  loadExpoModules()
    .then(({ Linking }) => {
      // Listen for incoming URLs
      subscription = Linking.addEventListener('url', handleUrl);

      // Check for initial URL (app opened via deep link)
      Linking.getInitialURL().then((url) => {
        if (url && url.includes('auth/callback')) {
          handleOAuthCallback(url).then(onCallback);
        }
      });
    })
    .catch((error) => {
      logger.warn('setupOAuthUrlListener', 'OAuth URL listener not available', error);
    });

  // Return cleanup function
  return () => {
    subscription?.remove();
  };
}
