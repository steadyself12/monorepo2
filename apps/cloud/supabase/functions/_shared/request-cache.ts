/**
 * Request Cache for Duplicate Prevention
 *
 * Short-circuits identical requests within a time window.
 * Prevents:
 * - Duplicate requests from UI glitches
 * - Rapid retries from stuck clients
 * - Wasted API calls for identical content
 */

// ============================================
// TYPES
// ============================================

interface CacheEntry<T> {
  response: T;
  timestamp: number;
  hash: string;
}

interface CacheConfig {
  /** Time-to-live in milliseconds (default: 5000 = 5 seconds) */
  ttlMs: number;
  /** Maximum cache size (default: 1000) */
  maxSize: number;
}

interface CacheResult<T> {
  hit: boolean;
  cached?: T;
  hash: string;
}

// ============================================
// DEFAULT CONFIG
// ============================================

const DEFAULT_CONFIG: CacheConfig = {
  ttlMs: 5000, // 5 second cache for identical requests
  maxSize: 1000,
};

// ============================================
// REQUEST CACHE CLASS
// ============================================

export class RequestCache<T = string> {
  private cache = new Map<string, CacheEntry<T>>();
  private config: CacheConfig;

  constructor(config: Partial<CacheConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Generate a hash for a request
   */
  private generateHash(...parts: (string | undefined | null)[]): string {
    // Simple hash function for request deduplication
    const str = parts
      .filter(Boolean)
      .map((p) => String(p).toLowerCase().trim())
      .join("|");

    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return hash.toString(36);
  }

  /**
   * Check if a request is cached
   */
  check(sessionId: string, content: string): CacheResult<T> {
    const hash = this.generateHash(sessionId, content);
    const entry = this.cache.get(hash);

    if (entry && Date.now() - entry.timestamp < this.config.ttlMs) {
      return {
        hit: true,
        cached: entry.response,
        hash,
      };
    }

    // Clean up expired entry
    if (entry) {
      this.cache.delete(hash);
    }

    return {
      hit: false,
      hash,
    };
  }

  /**
   * Store a response in cache
   */
  set(hash: string, response: T): void {
    // Evict oldest entries if cache is full
    if (this.cache.size >= this.config.maxSize) {
      this.evictOldest();
    }

    this.cache.set(hash, {
      response,
      timestamp: Date.now(),
      hash,
    });
  }

  /**
   * Store a response by request parameters
   */
  store(sessionId: string, content: string, response: T): void {
    const hash = this.generateHash(sessionId, content);
    this.set(hash, response);
  }

  /**
   * Evict the oldest entry
   */
  private evictOldest(): void {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.timestamp < oldestTime) {
        oldestTime = entry.timestamp;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey);
    }
  }

  /**
   * Clean up expired entries
   */
  cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp >= this.config.ttlMs) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Get cache statistics
   */
  getStats(): { size: number; maxSize: number; ttlMs: number } {
    return {
      size: this.cache.size,
      maxSize: this.config.maxSize,
      ttlMs: this.config.ttlMs,
    };
  }

  /**
   * Clear all cached entries
   */
  clear(): void {
    this.cache.clear();
  }
}

// Export singleton instance for Samsara requests
export const requestCache = new RequestCache<string>({
  ttlMs: 5000, // 5 second deduplication window
  maxSize: 500,
});
