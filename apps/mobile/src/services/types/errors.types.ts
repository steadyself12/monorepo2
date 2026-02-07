/**
 * Error Types
 *
 * Centralized error handling for the SteadySelf app.
 * Maps Supabase errors to user-friendly messages.
 */

/**
 * Error codes for categorizing errors
 */
export enum ErrorCode {
  // Authentication errors
  AUTH_INVALID_CREDENTIALS = 'AUTH_INVALID_CREDENTIALS',
  AUTH_EMAIL_NOT_CONFIRMED = 'AUTH_EMAIL_NOT_CONFIRMED',
  AUTH_USER_NOT_FOUND = 'AUTH_USER_NOT_FOUND',
  AUTH_EMAIL_ALREADY_EXISTS = 'AUTH_EMAIL_ALREADY_EXISTS',
  AUTH_WEAK_PASSWORD = 'AUTH_WEAK_PASSWORD',
  AUTH_INVALID_EMAIL = 'AUTH_INVALID_EMAIL',
  AUTH_SESSION_EXPIRED = 'AUTH_SESSION_EXPIRED',
  AUTH_OAUTH_ERROR = 'AUTH_OAUTH_ERROR',
  AUTH_RATE_LIMITED = 'AUTH_RATE_LIMITED',

  // Network errors
  NETWORK_OFFLINE = 'NETWORK_OFFLINE',
  NETWORK_TIMEOUT = 'NETWORK_TIMEOUT',
  NETWORK_REQUEST_FAILED = 'NETWORK_REQUEST_FAILED',

  // Database errors
  DB_NOT_FOUND = 'DB_NOT_FOUND',
  DB_DUPLICATE = 'DB_DUPLICATE',
  DB_CONSTRAINT_VIOLATION = 'DB_CONSTRAINT_VIOLATION',
  DB_PERMISSION_DENIED = 'DB_PERMISSION_DENIED',

  // Validation errors
  VALIDATION_REQUIRED = 'VALIDATION_REQUIRED',
  VALIDATION_INVALID_FORMAT = 'VALIDATION_INVALID_FORMAT',
  VALIDATION_OUT_OF_RANGE = 'VALIDATION_OUT_OF_RANGE',

  // General errors
  UNKNOWN = 'UNKNOWN',
  UNEXPECTED = 'UNEXPECTED',
}

/**
 * User-friendly error messages for each error code
 */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  // Auth
  [ErrorCode.AUTH_INVALID_CREDENTIALS]: 'Incorrect email or password. Please try again.',
  [ErrorCode.AUTH_EMAIL_NOT_CONFIRMED]: 'Please verify your email before signing in.',
  [ErrorCode.AUTH_USER_NOT_FOUND]: 'No account found with this email.',
  [ErrorCode.AUTH_EMAIL_ALREADY_EXISTS]: 'An account with this email already exists.',
  [ErrorCode.AUTH_WEAK_PASSWORD]: 'Password must be at least 8 characters.',
  [ErrorCode.AUTH_INVALID_EMAIL]: 'Please enter a valid email address.',
  [ErrorCode.AUTH_SESSION_EXPIRED]: 'Your session has expired. Please sign in again.',
  [ErrorCode.AUTH_OAUTH_ERROR]: 'Sign-in failed. Please try again.',
  [ErrorCode.AUTH_RATE_LIMITED]: 'Too many attempts. Please wait a moment and try again.',

  // Network
  [ErrorCode.NETWORK_OFFLINE]: 'No internet connection. Please check your connection.',
  [ErrorCode.NETWORK_TIMEOUT]: 'Request timed out. Please try again.',
  [ErrorCode.NETWORK_REQUEST_FAILED]: 'Something went wrong. Please try again.',

  // Database
  [ErrorCode.DB_NOT_FOUND]: 'The requested data was not found.',
  [ErrorCode.DB_DUPLICATE]: 'This entry already exists.',
  [ErrorCode.DB_CONSTRAINT_VIOLATION]: 'Unable to complete this action.',
  [ErrorCode.DB_PERMISSION_DENIED]: 'You don\'t have permission to do this.',

  // Validation
  [ErrorCode.VALIDATION_REQUIRED]: 'This field is required.',
  [ErrorCode.VALIDATION_INVALID_FORMAT]: 'Invalid format.',
  [ErrorCode.VALIDATION_OUT_OF_RANGE]: 'Value is out of allowed range.',

  // General
  [ErrorCode.UNKNOWN]: 'Something went wrong. Please try again.',
  [ErrorCode.UNEXPECTED]: 'An unexpected error occurred.',
};

/**
 * Application error class with user-friendly messages
 */
export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly userMessage: string;
  public readonly originalError?: unknown;
  public readonly context?: Record<string, unknown>;

  constructor(
    code: ErrorCode,
    originalError?: unknown,
    context?: Record<string, unknown>
  ) {
    const userMessage = ERROR_MESSAGES[code];
    super(userMessage);

    this.name = 'AppError';
    this.code = code;
    this.userMessage = userMessage;
    this.originalError = originalError;
    this.context = context;

    // Maintains proper stack trace for where our error was thrown
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AppError);
    }
  }

  /**
   * Convert to a plain object for logging
   */
  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      code: this.code,
      userMessage: this.userMessage,
      message: this.message,
      context: this.context,
      originalError: this.originalError instanceof Error
        ? { message: this.originalError.message, stack: this.originalError.stack }
        : this.originalError,
      stack: this.stack,
    };
  }
}

/**
 * Map Supabase auth error codes to AppError codes
 */
export function mapSupabaseAuthError(errorMessage: string): ErrorCode {
  const message = errorMessage.toLowerCase();

  if (message.includes('invalid login credentials')) {
    return ErrorCode.AUTH_INVALID_CREDENTIALS;
  }
  if (message.includes('email not confirmed')) {
    return ErrorCode.AUTH_EMAIL_NOT_CONFIRMED;
  }
  if (message.includes('user not found')) {
    return ErrorCode.AUTH_USER_NOT_FOUND;
  }
  if (message.includes('user already registered') || message.includes('email already in use')) {
    return ErrorCode.AUTH_EMAIL_ALREADY_EXISTS;
  }
  if (message.includes('password') && (message.includes('weak') || message.includes('short') || message.includes('at least'))) {
    return ErrorCode.AUTH_WEAK_PASSWORD;
  }
  if (message.includes('invalid email') || message.includes('email') && message.includes('invalid')) {
    return ErrorCode.AUTH_INVALID_EMAIL;
  }
  if (message.includes('session') && message.includes('expired')) {
    return ErrorCode.AUTH_SESSION_EXPIRED;
  }
  if (message.includes('rate limit') || message.includes('too many requests')) {
    return ErrorCode.AUTH_RATE_LIMITED;
  }
  if (message.includes('oauth') || message.includes('provider')) {
    return ErrorCode.AUTH_OAUTH_ERROR;
  }

  return ErrorCode.UNKNOWN;
}

/**
 * Map Supabase database error codes to AppError codes
 */
export function mapSupabaseDatabaseError(code: string, message: string): ErrorCode {
  // PostgreSQL error codes
  if (code === 'PGRST116' || message.includes('not found')) {
    return ErrorCode.DB_NOT_FOUND;
  }
  if (code === '23505' || message.includes('duplicate')) {
    return ErrorCode.DB_DUPLICATE;
  }
  if (code === '23503' || code === '23514' || message.includes('constraint')) {
    return ErrorCode.DB_CONSTRAINT_VIOLATION;
  }
  if (code === '42501' || message.includes('permission denied') || message.includes('RLS')) {
    return ErrorCode.DB_PERMISSION_DENIED;
  }

  return ErrorCode.UNKNOWN;
}

/**
 * Check if an error is a network error
 */
export function isNetworkError(error: unknown): boolean {
  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    return (
      message.includes('network') ||
      message.includes('fetch') ||
      message.includes('connection') ||
      message.includes('offline') ||
      message.includes('timeout')
    );
  }
  return false;
}

/**
 * Create an AppError from any error
 */
export function createAppError(
  error: unknown,
  context?: Record<string, unknown>
): AppError {
  // Already an AppError
  if (error instanceof AppError) {
    return error;
  }

  // Check for network errors
  if (isNetworkError(error)) {
    const message = error instanceof Error ? error.message.toLowerCase() : '';
    if (message.includes('timeout')) {
      return new AppError(ErrorCode.NETWORK_TIMEOUT, error, context);
    }
    if (message.includes('offline')) {
      return new AppError(ErrorCode.NETWORK_OFFLINE, error, context);
    }
    return new AppError(ErrorCode.NETWORK_REQUEST_FAILED, error, context);
  }

  // Generic error
  return new AppError(ErrorCode.UNEXPECTED, error, context);
}
