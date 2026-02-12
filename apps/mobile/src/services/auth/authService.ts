/**
 * Auth Service
 *
 * Singleton service for authentication operations.
 * Handles sign up, sign in, OAuth, password reset, and session management.
 */
import { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { supabase } from '../../../lib/supabase';
import { createLogger } from '../core/logger';
import {
  AppError,
  ErrorCode,
  mapSupabaseAuthError,
} from '../types/errors.types';
import {
  AuthState,
  AuthStateListener,
  AuthProvider,
  SignUpData,
  SignUpResult,
  SignInData,
  SignInResult,
  INITIAL_AUTH_STATE,
} from './types';
import { validateSignUpForm, validateSignInForm, validateEmail } from './validators';

const logger = createLogger('AuthService');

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
      logger.debug('initialize', 'Starting auth initialization');

      // Get initial session
      const { data: { session }, error } = await supabase.auth.getSession();

      if (error) {
        logger.error('initialize', 'Failed to get session', error);
        this.updateState({
          status: 'error',
          error: error.message,
          isLoading: false,
        });
      } else {
        this.updateState({
          status: session ? 'authenticated' : 'unauthenticated',
          user: session?.user ?? null,
          session,
          isLoading: false,
        });
      }

      // Listen for auth changes
      supabase.auth.onAuthStateChange(this.handleAuthChange.bind(this));

      this.initialized = true;
      logger.info('initialize', 'Auth initialization complete', {
        isAuthenticated: !!session,
      });
    } catch (error) {
      logger.error('initialize', 'Auth initialization failed', error);
      this.updateState({
        status: 'error',
        error: 'Failed to initialize authentication',
        isLoading: false,
      });
    }
  }

  /**
   * Handle Supabase auth state changes
   */
  private handleAuthChange(event: AuthChangeEvent, session: Session | null): void {
    logger.debug('handleAuthChange', `Auth event: ${event}`, {
      hasSession: !!session,
    });

    switch (event) {
      case 'SIGNED_IN':
      case 'TOKEN_REFRESHED':
        this.updateState({
          status: 'authenticated',
          user: session?.user ?? null,
          session,
          error: null,
          isLoading: false,
        });
        break;

      case 'SIGNED_OUT':
        this.updateState({
          status: 'unauthenticated',
          user: null,
          session: null,
          error: null,
          isLoading: false,
        });
        break;

      case 'USER_UPDATED':
        this.updateState({
          user: session?.user ?? this.state.user,
          session: session ?? this.state.session,
        });
        break;

      case 'PASSWORD_RECOVERY':
        // User clicked password reset link - they should be signed in
        this.updateState({
          status: 'authenticated',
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
        logger.error('updateState', 'Listener error', error);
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
    return this.state.status === 'authenticated' && this.state.user !== null;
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

    logger.info('signUpWithEmail', 'Starting email sign up', { email });

    // Validate input
    const validation = validateSignUpForm(email, password);
    if (!validation.isValid) {
      logger.warn('signUpWithEmail', 'Validation failed', { error: validation.error });
      return {
        success: false,
        requiresEmailVerification: false,
        user: null,
        error: validation.error,
      };
    }

    this.updateState({ isLoading: true, error: null });

    try {
      const { data: authData, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            display_name: displayName,
          },
          // Redirect to app after email verification
          emailRedirectTo: 'steadyself://auth/callback',
        },
      });

      if (error) {
        const errorCode = mapSupabaseAuthError(error.message);
        const appError = new AppError(errorCode, error);
        logger.error('signUpWithEmail', 'Sign up failed', error);

        this.updateState({
          status: 'unauthenticated',
          error: appError.userMessage,
          isLoading: false,
        });

        return {
          success: false,
          requiresEmailVerification: false,
          user: null,
          error: appError.userMessage,
        };
      }

      // Check if email confirmation is required
      const requiresEmailVerification = !authData.session;

      if (requiresEmailVerification) {
        logger.info('signUpWithEmail', 'Sign up successful, email verification required');
        this.updateState({
          status: 'unauthenticated',
          isLoading: false,
        });
      } else {
        logger.info('signUpWithEmail', 'Sign up successful, user signed in');
        // Profile is auto-created via database trigger on auth.users insert
      }

      return {
        success: true,
        requiresEmailVerification,
        user: authData.user,
      };
    } catch (error) {
      logger.error('signUpWithEmail', 'Unexpected error', error);
      const message = error instanceof Error ? error.message : 'Sign up failed';

      this.updateState({
        status: 'unauthenticated',
        error: message,
        isLoading: false,
      });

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

    logger.info('signInWithEmail', 'Starting email sign in', { email });

    // Validate input
    const validation = validateSignInForm(email, password);
    if (!validation.isValid) {
      logger.warn('signInWithEmail', 'Validation failed', { error: validation.error });
      return {
        success: false,
        user: null,
        error: validation.error,
      };
    }

    this.updateState({ isLoading: true, error: null });

    try {
      const { data: authData, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        const errorCode = mapSupabaseAuthError(error.message);
        const appError = new AppError(errorCode, error);
        logger.error('signInWithEmail', 'Sign in failed', error);

        this.updateState({
          status: 'unauthenticated',
          error: appError.userMessage,
          isLoading: false,
        });

        return {
          success: false,
          user: null,
          error: appError.userMessage,
        };
      }

      logger.info('signInWithEmail', 'Sign in successful');
      // Profile was auto-created via database trigger on signup

      return {
        success: true,
        user: authData.user,
      };
    } catch (error) {
      logger.error('signInWithEmail', 'Unexpected error', error);
      const message = error instanceof Error ? error.message : 'Sign in failed';

      this.updateState({
        status: 'unauthenticated',
        error: message,
        isLoading: false,
      });

      return {
        success: false,
        user: null,
        error: message,
      };
    }
  }

  /**
   * Sign in with OAuth provider (Apple, Google)
   */
  async signInWithOAuth(provider: Exclude<AuthProvider, 'email'>): Promise<SignInResult> {
    logger.info('signInWithOAuth', `Starting ${provider} sign in`);

    this.updateState({ isLoading: true, error: null });

    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: 'steadyself://auth/callback',
        },
      });

      if (error) {
        const appError = new AppError(ErrorCode.AUTH_OAUTH_ERROR, error);
        logger.error('signInWithOAuth', `${provider} sign in failed`, error);

        this.updateState({
          status: 'unauthenticated',
          error: appError.userMessage,
          isLoading: false,
        });

        return {
          success: false,
          user: null,
          error: appError.userMessage,
        };
      }

      // OAuth redirects to the provider - the result comes through onAuthStateChange
      logger.info('signInWithOAuth', `${provider} OAuth initiated`, { url: data.url });

      return {
        success: true,
        user: null, // User will be set after redirect
      };
    } catch (error) {
      logger.error('signInWithOAuth', 'Unexpected error', error);
      const message = error instanceof Error ? error.message : 'Sign in failed';

      this.updateState({
        status: 'unauthenticated',
        error: message,
        isLoading: false,
      });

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
  async sendPasswordResetEmail(email: string): Promise<{ success: boolean; error?: string }> {
    logger.info('sendPasswordResetEmail', 'Sending password reset email', { email });

    // Validate email
    const validation = validateEmail(email);
    if (!validation.isValid) {
      return { success: false, error: validation.error };
    }

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: 'steadyself://auth/reset-password',
      });

      if (error) {
        const errorCode = mapSupabaseAuthError(error.message);
        const appError = new AppError(errorCode, error);
        logger.error('sendPasswordResetEmail', 'Failed to send reset email', error);
        return { success: false, error: appError.userMessage };
      }

      logger.info('sendPasswordResetEmail', 'Reset email sent successfully');
      return { success: true };
    } catch (error) {
      logger.error('sendPasswordResetEmail', 'Unexpected error', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send reset email',
      };
    }
  }

  /**
   * Update password (when user is authenticated or has reset token)
   */
  async updatePassword(newPassword: string): Promise<{ success: boolean; error?: string }> {
    logger.info('updatePassword', 'Updating password');

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        const errorCode = mapSupabaseAuthError(error.message);
        const appError = new AppError(errorCode, error);
        logger.error('updatePassword', 'Failed to update password', error);
        return { success: false, error: appError.userMessage };
      }

      logger.info('updatePassword', 'Password updated successfully');
      return { success: true };
    } catch (error) {
      logger.error('updatePassword', 'Unexpected error', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update password',
      };
    }
  }

  /**
   * Sign out
   */
  async signOut(): Promise<void> {
    logger.info('signOut', 'Signing out user');

    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        logger.error('signOut', 'Sign out error', error);
      }

      // State will be updated by onAuthStateChange
      logger.info('signOut', 'Sign out complete');
    } catch (error) {
      logger.error('signOut', 'Unexpected error during sign out', error);
      // Force local state to unauthenticated even if API call failed
      this.updateState({
        status: 'unauthenticated',
        user: null,
        session: null,
        error: null,
        isLoading: false,
      });
    }
  }

  /**
   * Resend email verification
   */
  async resendVerificationEmail(email: string): Promise<{ success: boolean; error?: string }> {
    logger.info('resendVerificationEmail', 'Resending verification email', { email });

    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
      });

      if (error) {
        logger.error('resendVerificationEmail', 'Failed to resend email', error);
        return { success: false, error: error.message };
      }

      logger.info('resendVerificationEmail', 'Verification email resent');
      return { success: true };
    } catch (error) {
      logger.error('resendVerificationEmail', 'Unexpected error', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to resend email',
      };
    }
  }

}


// Export singleton instance
export const authService = new AuthService();
