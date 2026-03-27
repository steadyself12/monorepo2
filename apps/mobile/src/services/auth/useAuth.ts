/**
 * useAuth Hook
 *
 * React hook for authentication state and methods.
 */
import { useState, useEffect, useCallback } from "react";
import { authService } from "./authService";
import {
  AuthState,
  SignUpData,
  SignUpResult,
  SignInData,
  SignInResult,
  AuthProvider,
  INITIAL_AUTH_STATE,
} from "./types";

export interface UseAuthReturn {
  // State
  state: AuthState;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  // Methods
  signUpWithEmail: (data: SignUpData) => Promise<SignUpResult>;
  signInWithEmail: (data: SignInData) => Promise<SignInResult>;
  signInWithOAuth: (
    provider: Exclude<AuthProvider, "email">,
  ) => Promise<SignInResult>;
  signOut: () => Promise<void>;
  sendPasswordResetEmail: (
    email: string,
  ) => Promise<{ success: boolean; error?: string }>;
  resendVerificationEmail: (
    email: string,
  ) => Promise<{ success: boolean; error?: string }>;
  updatePassword: (
    newPassword: string,
  ) => Promise<{ success: boolean; error?: string }>;
  clearError: () => void;
}

export function useAuth(): UseAuthReturn {
  const [state, setState] = useState<AuthState>(INITIAL_AUTH_STATE);

  // Subscribe to auth state changes
  useEffect(() => {
    const unsubscribe = authService.subscribe((newState) => {
      setState(newState);
    });

    return unsubscribe;
  }, []);

  // Sign up with email
  const signUpWithEmail = useCallback(
    async (data: SignUpData): Promise<SignUpResult> => {
      return authService.signUpWithEmail(data);
    },
    [],
  );

  // Sign in with email
  const signInWithEmail = useCallback(
    async (data: SignInData): Promise<SignInResult> => {
      return authService.signInWithEmail(data);
    },
    [],
  );

  // Sign in with OAuth
  const signInWithOAuth = useCallback(
    async (provider: Exclude<AuthProvider, "email">): Promise<SignInResult> => {
      return authService.signInWithOAuth(provider);
    },
    [],
  );

  // Sign out
  const signOut = useCallback(async (): Promise<void> => {
    return authService.signOut();
  }, []);

  // Send password reset email
  const sendPasswordResetEmail = useCallback(
    async (email: string): Promise<{ success: boolean; error?: string }> => {
      return authService.sendPasswordResetEmail(email);
    },
    [],
  );

  // Resend verification email
  const resendVerificationEmail = useCallback(
    async (email: string): Promise<{ success: boolean; error?: string }> => {
      return authService.resendVerificationEmail(email);
    },
    [],
  );

  // Update password (for password reset flow)
  const updatePassword = useCallback(
    async (
      newPassword: string,
    ): Promise<{ success: boolean; error?: string }> => {
      return authService.updatePassword(newPassword);
    },
    [],
  );

  // Clear error
  const clearError = useCallback(() => {
    setState((prev) => ({ ...prev, error: null }));
  }, []);

  return {
    // State
    state,
    isAuthenticated: state.status === "authenticated",
    isLoading: state.isLoading,
    error: state.error,

    // Methods
    signUpWithEmail,
    signInWithEmail,
    signInWithOAuth,
    signOut,
    sendPasswordResetEmail,
    resendVerificationEmail,
    updatePassword,
    clearError,
  };
}

export default useAuth;
