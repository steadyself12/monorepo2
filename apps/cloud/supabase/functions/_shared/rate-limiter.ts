/**
 * Rate Limiter for AI API Requests
 *
 * Implements per-user rate limiting to:
 * - Prevent runaway bugs (infinite request loops)
 * - Block abuse (bots, malicious actors)
 * - Ensure fair usage across users
 *
 * DOES NOT prevent legitimate usage patterns like:
 * - Multiple sessions per hour
 * - Long conversations
 * - Frequent app usage
 */

// ============================================
// TYPES
// ============================================

interface RateLimitEntry {
  /** Timestamps of recent requests */
  requests: number[];
  /** Whether user currently has an in-flight request */
  inFlight: boolean;
  /** Last request timestamp */
  lastRequest: number;
}

interface RateLimitConfig {
  /** Maximum requests per window (default: 15) */
  maxRequestsPerWindow: number;
  /** Window size in milliseconds (default: 60000 = 1 minute) */
  windowMs: number;
  /** Allow concurrent requests (default: false) */
  allowConcurrent: boolean;
  /** Minimum time between requests in ms (default: 500) */
  minIntervalMs: number;
}

interface RateLimitResult {
  allowed: boolean;
  reason?: string;
  retryAfterMs?: number;
  requestsRemaining?: number;
}

// ============================================
// DEFAULT CONFIG
// ============================================

const DEFAULT_CONFIG: RateLimitConfig = {
  maxRequestsPerWindow: 15, // 15 requests per minute (normal conversation is ~4/min)
  windowMs: 60 * 1000, // 1 minute window
  allowConcurrent: false, // One request at a time per user
  minIntervalMs: 500, // 500ms minimum between requests
};

// ============================================
// RATE LIMITER CLASS
// ============================================

export class RateLimiter {
  private entries = new Map<string, RateLimitEntry>();
  private config: RateLimitConfig;
  private cleanupInterval: number | null = null;

  constructor(config: Partial<RateLimitConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };

    // Clean up old entries every 5 minutes
    this.cleanupInterval = setInterval(
      () => this.cleanup(),
      5 * 60 * 1000,
    ) as unknown as number;
  }

  /**
   * Check if a request should be allowed
   */
  checkLimit(userId: string): RateLimitResult {
    const now = Date.now();
    let entry = this.entries.get(userId);

    // Create entry if doesn't exist
    if (!entry) {
      entry = {
        requests: [],
        inFlight: false,
        lastRequest: 0,
      };
      this.entries.set(userId, entry);
    }

    // Check concurrent request limit
    if (!this.config.allowConcurrent && entry.inFlight) {
      return {
        allowed: false,
        reason: "concurrent_request",
        retryAfterMs: 1000,
      };
    }

    // Check minimum interval
    const timeSinceLastRequest = now - entry.lastRequest;
    if (timeSinceLastRequest < this.config.minIntervalMs) {
      return {
        allowed: false,
        reason: "too_fast",
        retryAfterMs: this.config.minIntervalMs - timeSinceLastRequest,
      };
    }

    // Remove requests outside the window
    const windowStart = now - this.config.windowMs;
    entry.requests = entry.requests.filter((ts) => ts > windowStart);

    // Check rate limit
    if (entry.requests.length >= this.config.maxRequestsPerWindow) {
      const oldestRequest = entry.requests[0];
      const retryAfterMs = oldestRequest + this.config.windowMs - now;
      return {
        allowed: false,
        reason: "rate_limit_exceeded",
        retryAfterMs: Math.max(retryAfterMs, 1000),
        requestsRemaining: 0,
      };
    }

    // Request is allowed
    return {
      allowed: true,
      requestsRemaining:
        this.config.maxRequestsPerWindow - entry.requests.length - 1,
    };
  }

  /**
   * Record that a request has started
   */
  recordRequestStart(userId: string): void {
    const entry = this.entries.get(userId);
    if (entry) {
      entry.requests.push(Date.now());
      entry.inFlight = true;
      entry.lastRequest = Date.now();
    }
  }

  /**
   * Record that a request has completed
   */
  recordRequestEnd(userId: string): void {
    const entry = this.entries.get(userId);
    if (entry) {
      entry.inFlight = false;
    }
  }

  /**
   * Wrap an async function with rate limiting
   */
  async withRateLimit<T>(
    userId: string,
    fn: () => Promise<T>,
  ): Promise<{ result?: T; rateLimited?: RateLimitResult }> {
    const check = this.checkLimit(userId);

    if (!check.allowed) {
      return { rateLimited: check };
    }

    this.recordRequestStart(userId);
    try {
      const result = await fn();
      return { result };
    } finally {
      this.recordRequestEnd(userId);
    }
  }

  /**
   * Clean up old entries to prevent memory leaks
   */
  private cleanup(): void {
    const now = Date.now();
    const staleThreshold = 30 * 60 * 1000; // 30 minutes

    for (const [userId, entry] of this.entries.entries()) {
      if (now - entry.lastRequest > staleThreshold && !entry.inFlight) {
        this.entries.delete(userId);
      }
    }
  }

  /**
   * Get current stats for a user (for debugging/monitoring)
   */
  getStats(
    userId: string,
  ): { requestsInWindow: number; inFlight: boolean } | null {
    const entry = this.entries.get(userId);
    if (!entry) return null;

    const now = Date.now();
    const windowStart = now - this.config.windowMs;
    const requestsInWindow = entry.requests.filter(
      (ts) => ts > windowStart,
    ).length;

    return {
      requestsInWindow,
      inFlight: entry.inFlight,
    };
  }

  /**
   * Stop the cleanup interval (for graceful shutdown)
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }
}

// Export singleton instance with default config for Samsara
export const rateLimiter = new RateLimiter({
  maxRequestsPerWindow: 15, // 15 requests per minute
  windowMs: 60 * 1000, // 1 minute
  allowConcurrent: false, // One at a time
  minIntervalMs: 500, // 500ms minimum gap
});
