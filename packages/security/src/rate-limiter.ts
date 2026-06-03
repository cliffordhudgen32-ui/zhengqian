import { logger } from '@autocash/core';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export class RateLimiter {
  private store: Map<string, RateLimitEntry> = new Map();
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(
    private readonly maxRequests: number = 100,
    private readonly windowMs: number = 60000
  ) {
    this.startCleanup();
  }

  private startCleanup(): void {
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, this.windowMs);
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (now > entry.resetAt) {
        this.store.delete(key);
      }
    }
  }

  check(key: string): { allowed: boolean; remaining: number; resetAt: number } {
    const now = Date.now();
    const entry = this.store.get(key);

    if (!entry || now > entry.resetAt) {
      // New window
      this.store.set(key, {
        count: 1,
        resetAt: now + this.windowMs,
      });

      return {
        allowed: true,
        remaining: this.maxRequests - 1,
        resetAt: now + this.windowMs,
      };
    }

    if (entry.count >= this.maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        resetAt: entry.resetAt,
      };
    }

    entry.count++;
    return {
      allowed: true,
      remaining: this.maxRequests - entry.count,
      resetAt: entry.resetAt,
    };
  }

  reset(key: string): void {
    this.store.delete(key);
  }

  resetAll(): void {
    this.store.clear();
  }

  getStats(): { totalKeys: number; activeWindows: number } {
    const now = Date.now();
    let activeWindows = 0;

    for (const entry of this.store.values()) {
      if (now <= entry.resetAt) {
        activeWindows++;
      }
    }

    return {
      totalKeys: this.store.size,
      activeWindows,
    };
  }

  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
  }
}

// Pre-configured limiters
export const apiLimiter = new RateLimiter(1000, 60000); // 1000 req/min
export const authLimiter = new RateLimiter(10, 900000); // 10 req/15min
export const aiLimiter = new RateLimiter(50, 60000); // 50 req/min
export const scrapingLimiter = new RateLimiter(20, 60000); // 20 req/min
