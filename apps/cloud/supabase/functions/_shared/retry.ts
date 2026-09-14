/**
 * Retry Utility with Exponential Backoff
 *
 * Handles transient failures gracefully:
 * - API rate limits (429)
 * - Temporary network issues
 * - Service unavailability
 *
 * Uses exponential backoff to avoid hammering failing services.
 */

// ============================================
// TYPES
// ============================================

interface RetryConfig {
  /** Maximum number of retry attempts (default: 3) */
  maxRetries: number;
  /** Initial delay in milliseconds (default: 1000) */
  initialDelayMs: number;
  /** Maximum delay in milliseconds (default: 10000) */
  maxDelayMs: number;
  /** Backoff multiplier (default: 2) */
  backoffMultiplier: number;
  /** Add jitter to delays to prevent thundering herd (default: true) */
  jitter: boolean;
  /** HTTP status codes that should trigger a retry */
  retryableStatuses: number[];
  /** Error messages that should trigger a retry */
  retryableErrors: string[];
}

interface RetryResult<T> {
  success: boolean;
  result?: T;
  error?: Error;
  attempts: number;
  totalDelayMs: number;
}

// ============================================
// DEFAULT CONFIG
// ============================================

const DEFAULT_CONFIG: RetryConfig = {
  maxRetries: 3,
  initialDelayMs: 1000,
  maxDelayMs: 10000,
  backoffMultiplier: 2,
  jitter: true,
  retryableStatuses: [429, 500, 502, 503, 504],
  retryableErrors: [
    "ECONNRESET",
    "ETIMEDOUT",
    "ENOTFOUND",
    "rate limit",
    "quota exceeded",
    "temporarily unavailable",
    "service unavailable",
  ],
};

// ============================================
// RETRY FUNCTIONS
// ============================================

/**
 * Check if an error is retryable
 */
function isRetryable(error: unknown, config: RetryConfig): boolean {
  if (error instanceof Error) {
    const message = error.message.toLowerCase();

    // Check retryable error messages
    for (const pattern of config.retryableErrors) {
      if (message.includes(pattern.toLowerCase())) {
        return true;
      }
    }

    // Check if it's an HTTP error with a retryable status
    const statusMatch = message.match(/status[:\s]+(\d+)/i);
    if (statusMatch) {
      const status = parseInt(statusMatch[1], 10);
      return config.retryableStatuses.includes(status);
    }

    // Check for status property on error
    if ("status" in error && typeof (error as any).status === "number") {
      return config.retryableStatuses.includes((error as any).status);
    }
  }

  return false;
}

/**
 * Calculate delay for a given attempt
 */
function calculateDelay(attempt: number, config: RetryConfig): number {
  // Exponential backoff: delay = initialDelay * (multiplier ^ attempt)
  let delay =
    config.initialDelayMs * Math.pow(config.backoffMultiplier, attempt);

  // Cap at max delay
  delay = Math.min(delay, config.maxDelayMs);

  // Add jitter (±25%)
  if (config.jitter) {
    const jitterRange = delay * 0.25;
    delay = delay + Math.random() * jitterRange * 2 - jitterRange;
  }

  return Math.floor(delay);
}

/**
 * Sleep for a given number of milliseconds
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Execute a function with retry logic
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  config: Partial<RetryConfig> = {},
): Promise<RetryResult<T>> {
  const fullConfig = { ...DEFAULT_CONFIG, ...config };
  let lastError: Error | undefined;
  let totalDelayMs = 0;

  for (let attempt = 0; attempt <= fullConfig.maxRetries; attempt++) {
    try {
      const result = await fn();
      return {
        success: true,
        result,
        attempts: attempt + 1,
        totalDelayMs,
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Check if we should retry
      if (attempt < fullConfig.maxRetries && isRetryable(error, fullConfig)) {
        const delay = calculateDelay(attempt, fullConfig);
        console.warn(
          `Retry attempt ${attempt + 1}/${fullConfig.maxRetries} after ${delay}ms:`,
          lastError.message,
        );
        await sleep(delay);
        totalDelayMs += delay;
      } else {
        // Not retryable or max retries reached
        break;
      }
    }
  }

  return {
    success: false,
    error: lastError,
    attempts: fullConfig.maxRetries + 1,
    totalDelayMs,
  };
}

/**
 * Simple retry wrapper that throws on failure
 */
export async function retry<T>(
  fn: () => Promise<T>,
  config: Partial<RetryConfig> = {},
): Promise<T> {
  const result = await withRetry(fn, config);

  if (result.success && result.result !== undefined) {
    return result.result;
  }

  throw result.error || new Error("Retry failed without error");
}

/**
 * Create a retryable fetch wrapper
 */
export async function fetchWithRetry(
  url: string,
  options?: RequestInit,
  retryConfig: Partial<RetryConfig> = {},
): Promise<Response> {
  return retry(async () => {
    const response = await fetch(url, options);

    // Throw on retryable status codes so retry logic kicks in
    if (
      retryConfig.retryableStatuses?.includes(response.status) ||
      DEFAULT_CONFIG.retryableStatuses.includes(response.status)
    ) {
      const error = new Error(
        `HTTP ${response.status}: ${response.statusText}`,
      );
      (error as any).status = response.status;
      throw error;
    }

    return response;
  }, retryConfig);
}
