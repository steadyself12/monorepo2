/**
 * Base Service
 *
 * Abstract base class for all services with error handling and logging.
 */
import { supabase } from '../../../lib/supabase';
import { createLogger, type ServiceLogger } from './logger';
import {
  AppError,
  ErrorCode,
  createAppError,
  mapSupabaseAuthError,
  mapSupabaseDatabaseError,
} from '../types/errors.types';

export interface SupabaseError {
  message: string;
  code?: string;
  details?: string;
  hint?: string;
  status?: number;
}

/**
 * Check if an object is a Supabase error
 */
function isSupabaseError(error: unknown): error is SupabaseError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof (error as SupabaseError).message === 'string'
  );
}

/**
 * Abstract base class for services
 */
export abstract class BaseService {
  protected readonly serviceName: string;
  protected readonly logger: ServiceLogger;
  protected readonly supabase = supabase;

  constructor(serviceName: string) {
    this.serviceName = serviceName;
    this.logger = createLogger(serviceName);
  }

  /**
   * Handle and transform errors
   */
  protected handleError(
    error: unknown,
    operation: string,
    context?: Record<string, unknown>
  ): AppError {
    // Already an AppError
    if (error instanceof AppError) {
      this.logger.error(operation, error.userMessage, error, context);
      return error;
    }

    // Supabase error
    if (isSupabaseError(error)) {
      const appError = this.mapSupabaseError(error, context);
      this.logger.error(operation, appError.userMessage, error, context);
      return appError;
    }

    // Generic error
    const appError = createAppError(error, context);
    this.logger.error(operation, appError.userMessage, error, context);
    return appError;
  }

  /**
   * Map Supabase errors to AppErrors
   */
  private mapSupabaseError(
    error: SupabaseError,
    context?: Record<string, unknown>
  ): AppError {
    const { message, code, status } = error;

    // Auth errors (usually from supabase.auth methods)
    if (status === 400 || status === 401 || status === 422) {
      const errorCode = mapSupabaseAuthError(message);
      return new AppError(errorCode, error, context);
    }

    // Database errors (from supabase.from().select() etc)
    if (code) {
      const errorCode = mapSupabaseDatabaseError(code, message);
      return new AppError(errorCode, error, context);
    }

    // Network/timeout errors
    if (message.toLowerCase().includes('fetch') || message.toLowerCase().includes('network')) {
      return new AppError(ErrorCode.NETWORK_REQUEST_FAILED, error, context);
    }

    return new AppError(ErrorCode.UNKNOWN, error, context);
  }

  /**
   * Get the current user ID or throw if not authenticated
   */
  protected async requireAuth(): Promise<string> {
    const { data: { user }, error } = await this.supabase.auth.getUser();

    if (error) {
      throw this.handleError(error, 'requireAuth');
    }

    if (!user) {
      throw new AppError(ErrorCode.AUTH_SESSION_EXPIRED);
    }

    return user.id;
  }

  /**
   * Get the current user ID or null if not authenticated
   */
  protected async getCurrentUserId(): Promise<string | null> {
    const { data: { user } } = await this.supabase.auth.getUser();
    return user?.id ?? null;
  }

  /**
   * Execute a database query with error handling
   */
  protected async executeQuery<T>(
    operation: string,
    queryFn: () => Promise<{ data: T | null; error: SupabaseError | null }>,
    context?: Record<string, unknown>
  ): Promise<T> {
    try {
      this.logger.debug(operation, 'Starting query', context);

      const { data, error } = await queryFn();

      if (error) {
        throw error;
      }

      if (data === null) {
        throw new AppError(ErrorCode.DB_NOT_FOUND, null, context);
      }

      this.logger.debug(operation, 'Query successful');
      return data;
    } catch (error) {
      throw this.handleError(error, operation, context);
    }
  }

  /**
   * Execute a database query that may return null
   */
  protected async executeQueryOptional<T>(
    operation: string,
    queryFn: () => Promise<{ data: T | null; error: SupabaseError | null }>,
    context?: Record<string, unknown>
  ): Promise<T | null> {
    try {
      this.logger.debug(operation, 'Starting optional query', context);

      const { data, error } = await queryFn();

      if (error) {
        throw error;
      }

      this.logger.debug(operation, data ? 'Query found data' : 'Query returned null');
      return data;
    } catch (error) {
      throw this.handleError(error, operation, context);
    }
  }

  /**
   * Execute a database mutation (insert/update/delete)
   */
  protected async executeMutation<T>(
    operation: string,
    mutationFn: () => Promise<{ data: T | null; error: SupabaseError | null }>,
    context?: Record<string, unknown>
  ): Promise<T | null> {
    try {
      this.logger.debug(operation, 'Starting mutation', context);

      const { data, error } = await mutationFn();

      if (error) {
        throw error;
      }

      this.logger.info(operation, 'Mutation successful');
      return data;
    } catch (error) {
      throw this.handleError(error, operation, context);
    }
  }
}
