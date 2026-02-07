/**
 * Auth Types
 *
 * Types for authentication state and operations.
 */
import { User, Session } from '@supabase/supabase-js';

/**
 * Supported OAuth providers
 */
export type AuthProvider = 'email' | 'apple' | 'google';

/**
 * Authentication status
 */
export type AuthStatus =
  | 'loading'
  | 'authenticated'
  | 'unauthenticated'
  | 'error';

/**
 * Authentication state
 */
export interface AuthState {
  status: AuthStatus;
  user: User | null;
  session: Session | null;
  error: string | null;
  isLoading: boolean;
}

/**
 * Initial auth state
 */
export const INITIAL_AUTH_STATE: AuthState = {
  status: 'loading',
  user: null,
  session: null,
  error: null,
  isLoading: true,
};

/**
 * Data for email sign up
 */
export interface SignUpData {
  email: string;
  password: string;
  displayName?: string;
}

/**
 * Data for email sign in
 */
export interface SignInData {
  email: string;
  password: string;
}

/**
 * Result from sign up operation
 */
export interface SignUpResult {
  success: boolean;
  requiresEmailVerification: boolean;
  user: User | null;
  error?: string;
}

/**
 * Result from sign in operation
 */
export interface SignInResult {
  success: boolean;
  user: User | null;
  error?: string;
}

/**
 * Auth event types
 */
export type AuthEventType =
  | 'SIGNED_IN'
  | 'SIGNED_OUT'
  | 'USER_UPDATED'
  | 'PASSWORD_RECOVERY'
  | 'TOKEN_REFRESHED'
  | 'INITIAL_SESSION';

/**
 * Auth event data
 */
export interface AuthEvent {
  type: AuthEventType;
  session: Session | null;
}

/**
 * Auth state change listener
 */
export type AuthStateListener = (state: AuthState) => void;
