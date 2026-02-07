/**
 * Auth Services Barrel Export
 */
export { authService } from './authService';
export { useAuth, type UseAuthReturn } from './useAuth';
export { validateEmail, validatePassword, validatePasswordMatch, validateSignUpForm, validateSignInForm, PASSWORD_REQUIREMENTS, type ValidationResult } from './validators';
export type { AuthState, AuthStatus, AuthProvider, SignUpData, SignInData, SignUpResult, SignInResult, AuthEvent, AuthEventType, AuthStateListener } from './types';

// OAuth utilities
export {
  signInWithGoogle,
  signInWithApple,
  setupOAuthUrlListener,
  handleOAuthCallback,
  getOAuthRedirectUrl,
  type OAuthResult,
} from './oauth';
