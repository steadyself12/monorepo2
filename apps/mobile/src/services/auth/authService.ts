/**
 * Auth Service
 *
 * Singleton service for authentication operations.
 * Handles sign up, sign in, OAuth, password reset, and session management.
 */
import { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase";
import { createLogger } from "../core/logger";
import { identifyUser, resetUser, track } from "../../../lib/amplitude";
import {
  AppError,
  ErrorCode,
  mapSupabaseAuthError,
} from "../types/errors.types";
import {
  AuthState,
  AuthStateListener,
  AuthProvider,
  SignUpData,
  SignUpResult,
  SignInData,
  SignInResult,
  INITIAL_AUTH_STATE,
} from "./types";
import {
  validateSignUpForm,
  validateSignInForm,
  validateEmail,
} from "./validators";
import { clearUserProfileCache } from "../hooks/useUser";

const logger = createLogger("AuthService");

class AuthService {
  private state: AuthState = INITIAL_AUTH_STATE;
  private listeners: Set<AuthStateListener> = new Set();
  private initialized = false;

  constructor() {
    this.initialize();
  }

  /**
   * Initialize auth state and listeners
   */
  private async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();

      if (error) {
        logger.error("initialize", "Failed to get session", error);
        this.updateState({
          status: "error",
          error: error.message,
          isLoading: false,
        });
      } else {
        this.updateState({
          status: session ? "authenticated" : "unauthenticated",
          user: session?.user ?? null,
          session,
          isLoading: false,
        });
      }

      supabase.auth.onAuthStateChange(this.handleAuthChange.bind(this));
      this.initialized = true;
    } catch (error) {
      logger.error("initialize", "Auth initialization failed", error);
      this.updateState({
        status: "error",
        error: "Failed to initialize authentication",
        isLoading: false,
      });
    }
  }

  /**
   * Handle Supabase auth state changes
   */
  private handleAuthChange(
    event: AuthChangeEvent,
    session: Session | null,
  ): void {
    switch (event) {
      case "SIGNED_IN":
      case "TOKEN_REFRESHED":
        this.updateState({
          status: "authenticated",
          user: session?.user ?? null,
          session,
          error: null,
          isLoading: false,
        });

        // Identify user in Amplitude for analytics (no PII - only anonymized data)
        if (session?.user) {
          identifyUser(session.user.id, {
            createdAt: session.user.created_at,
            // Note: email and displayName intentionally excluded for privacy
          });
        }
        break;

      case "SIGNED_OUT":
        this.updateState({
          status: "unauthenticated",
          user: null,
          session: null,
          error: null,
          isLoading: false,
        });

        // Reset Amplitude user on sign out
        resetUser();
        break;

      case "USER_UPDATED":
        this.updateState({
          user: session?.user ?? this.state.user,
          session: session ?? this.state.session,
        });
        break;

      case "PASSWORD_RECOVERY":
        // User clicked password reset link - they should be signed in
        this.updateState({
          status: "authenticated",
          user: session?.user ?? null,
          session,
          error: null,
          isLoading: false,
        });
        break;
    }
  }

  /**
   * Update state and notify listeners
   */
  private updateState(partial: Partial<AuthState>): void {
    this.state = { ...this.state, ...partial };

    this.listeners.forEach((listener) => {
      try {
        listener(this.state);
      } catch (error) {
        logger.error("updateState", "Listener error", error);
      }
    });
  }

  /**
   * Get current auth state
   */
  getState(): AuthState {
    return { ...this.state };
  }

  /**
   * Get current user
   */
  getUser(): User | null {
    return this.state.user;
  }

  /**
   * Get current session
   */
  getSession(): Session | null {
    return this.state.session;
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): boolean {
    return this.state.status === "authenticated" && this.state.user !== null;
  }

  /**
   * Subscribe to auth state changes
   */
  subscribe(listener: AuthStateListener): () => void {
    this.listeners.add(listener);

    // Immediately call with current state
    listener(this.state);

    // Return unsubscribe function
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Sign up with email and password
   */
  async signUpWithEmail(data: SignUpData): Promise<SignUpResult> {
    const { email, password, displayName } = data;

    const validation = validateSignUpForm(email, password);
    if (!validation.isValid) {
      return {
        success: false,
        requiresEmailVerification: false,
        user: null,
        error: validation.error,
      };
    }

    track("Auth_SignUp_Started", { method: "email" });
    this.updateState({ isLoading: true, error: null });

    try {
      const { data: authData, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { display_name: displayName },
          emailRedirectTo: "steadyself://auth/callback",
        },
      });

      if (error) {
        const errorCode = mapSupabaseAuthError(error.message);
        const appError = new AppError(errorCode, error);

        // Use warn for expected/mapped errors, error for unknown
        if (errorCode === ErrorCode.UNKNOWN) {
          logger.error("signUpWithEmail", "Sign up failed", error);
        } else {
          logger.warn("signUpWithEmail", appError.userMessage);
        }

        this.updateState({
          status: "unauthenticated",
          error: appError.userMessage,
          isLoading: false,
        });

        track("Auth_SignUp_Failed", { method: "email", error: appError.userMessage });
        return {
          success: false,
          requiresEmailVerification: false,
          user: null,
          error: appError.userMessage,
        };
      }

      const requiresEmailVerification = !authData.session;

      this.updateState({
        status: requiresEmailVerification ? "unauthenticated" : "authenticated",
        isLoading: false,
      });

      track("Auth_SignUp_Completed", { method: "email", requires_verification: requiresEmailVerification });
      track("account_created");
      return {
        success: true,
        requiresEmailVerification,
        user: authData.user,
      };
    } catch (error) {
      logger.error("signUpWithEmail", "Unexpected error", error);
      const message = error instanceof Error ? error.message : "Sign up failed";

      this.updateState({
        status: "unauthenticated",
        error: message,
        isLoading: false,
      });

      track("Auth_SignUp_Failed", { method: "email", error: message });
      return {
        success: false,
        requiresEmailVerification: false,
        user: null,
        error: message,
      };
    }
  }

  /**
   * Sign in with email and password
   */
  async signInWithEmail(data: SignInData): Promise<SignInResult> {
    const { email, password } = data;

    const validation = validateSignInForm(email, password);
    if (!validation.isValid) {
      return { success: false, user: null, error: validation.error };
    }

    track("Auth_SignIn_Started", { method: "email" });
    this.updateState({ isLoading: true, error: null });

    try {
      const { data: authData, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        const errorCode = mapSupabaseAuthError(error.message);
        const appError = new AppError(errorCode, error);

        // Use warn for expected/mapped errors, error for unknown
        if (errorCode === ErrorCode.UNKNOWN) {
          logger.error("signInWithEmail", "Sign in failed", error);
        } else {
          logger.warn("signInWithEmail", appError.userMessage);
        }

        this.updateState({
          status: "unauthenticated",
          error: appError.userMessage,
          isLoading: false,
        });

        track("Auth_SignIn_Failed", { method: "email", error: appError.userMessage });
        return { success: false, user: null, error: appError.userMessage };
      }

      track("Auth_SignIn_Completed", { method: "email" });
      return { success: true, user: authData.user };
    } catch (error) {
      logger.error("signInWithEmail", "Unexpected error", error);
      const errorCode =
        error instanceof Error
          ? mapSupabaseAuthError(error.message)
          : ErrorCode.UNKNOWN;
      const appError = new AppError(errorCode, error);

      this.updateState({
        status: "unauthenticated",
        error: appError.userMessage,
        isLoading: false,
      });

      track("Auth_SignIn_Failed", { method: "email", error: appError.userMessage });
      return { success: false, user: null, error: appError.userMessage };
    }
  }

  /**
   * Sign in with OAuth provider (Apple, Google)
   */
  async signInWithOAuth(
    provider: Exclude<AuthProvider, "email">,
  ): Promise<SignInResult> {
    // Track Google auth specifically, or generic OAuth for others
    if (provider === "google") {
      track("Auth_Google_Started");
    } else {
      track("Auth_SignIn_Started", { method: provider });
    }

    this.updateState({ isLoading: true, error: null });

    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: "steadyself://auth/callback",
        },
      });

      if (error) {
        const appError = new AppError(ErrorCode.AUTH_OAUTH_ERROR, error);

        this.updateState({
          status: "unauthenticated",
          error: appError.userMessage,
          isLoading: false,
        });

        if (provider === "google") {
          track("Auth_Google_Failed", { error: appError.userMessage });
        } else {
          track("Auth_SignIn_Failed", { method: provider, error: appError.userMessage });
        }

        return {
          success: false,
          user: null,
          error: appError.userMessage,
        };
      }

      // OAuth redirects to the provider - the result comes through onAuthStateChange
      // Success tracking happens in handleAuthChange when SIGNED_IN event fires
      return {
        success: true,
        user: null, // User will be set after redirect
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Sign in failed";

      this.updateState({
        status: "unauthenticated",
        error: message,
        isLoading: false,
      });

      if (provider === "google") {
        track("Auth_Google_Failed", { error: message });
      } else {
        track("Auth_SignIn_Failed", { method: provider, error: message });
      }

      return {
        success: false,
        user: null,
        error: message,
      };
    }
  }

  /**
   * Send password reset email
   */
  async sendPasswordResetEmail(
    email: string,
  ): Promise<{ success: boolean; error?: string }> {
    // Validate email
    const validation = validateEmail(email);
    if (!validation.isValid) {
      return { success: false, error: validation.error };
    }

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: "steadyself://auth/reset-password",
        },
      );

      if (error) {
        const errorCode = mapSupabaseAuthError(error.message);
        const appError = new AppError(errorCode, error);
        return { success: false, error: appError.userMessage };
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to send reset email",
      };
    }
  }

  /**
   * Update password (when user is authenticated or has reset token)
   */
  async updatePassword(
    newPassword: string,
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        const errorCode = mapSupabaseAuthError(error.message);
        const appError = new AppError(errorCode, error);
        return { success: false, error: appError.userMessage };
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to update password",
      };
    }
  }

  /**
   * Sign out
   */
  async signOut(): Promise<void> {
    // Clear cached user data to prevent stale data on next login
    clearUserProfileCache();

    try {
      await supabase.auth.signOut();
      // State will be updated by onAuthStateChange
      track("Auth_SignOut_Completed");
    } catch (error) {
      // Force local state to unauthenticated even if API call failed
      this.updateState({
        status: "unauthenticated",
        user: null,
        session: null,
        error: null,
        isLoading: false,
      });
      // Still track signout even if API call failed
      track("Auth_SignOut_Completed");
    }
  }

  /**
   * Resend email verification
   */
  async resendVerificationEmail(
    email: string,
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: {
          emailRedirectTo: "steadyself://auth/callback",
        },
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to resend email",
      };
    }
  }
}

// Export singleton instance
export const authService = new AuthService();
