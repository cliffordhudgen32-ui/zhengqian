import { CacheService } from './service';
import { logger } from '@autocash/core';

export class CacheManager {
  private caches: Map<string, CacheService> = new Map();
  private defaultCache: CacheService;

  constructor() {
    this.defaultCache = new CacheService();
  }

  // ============================================================================
  // Cache Instance Management
  // ============================================================================

  getCache(name: string = 'default'): CacheService {
    if (!this.caches.has(name)) {
      this.caches.set(name, new CacheService({
        prefix: `cache:${name}:`,
      }));
    }
    return this.caches.get(name)!;
  }

  getDefaultCache(): CacheService {
    return this.defaultCache;
  }

  // ============================================================================
  // Multi-Level Caching
  // ============================================================================

  async get<T>(
    key: string,
    options?: { l1?: boolean; l2?: boolean },
  ): Promise<T | null> {
    const useL1 = options?.l1 !== false;
    const useL2 = options?.l2 !== false;

    // L1: In-memory cache (would use a library like node-cache)
    if (useL1) {
      const l1Value = this.getFromMemory<T>(key);
      if (l1Value !== null) {
        return l1Value;
      }
    }

    // L2: Redis cache
    if (useL2) {
      const l2Value = await this.defaultCache.get<T>(key);
      if (l2Value !== null) {
        // Populate L1
        if (useL1) {
          this.setInMemory(key, l2Value, 60); // 1 minute L1 TTL
        }
        return l2Value;
      }
    }

    return null;
  }

  async set<T>(
    key: string,
    value: T,
    options?: { ttl?: number; l1?: boolean; l2?: boolean },
  ): Promise<void> {
    const useL1 = options?.l1 !== false;
    const useL2 = options?.l2 !== false;
    const ttl = options?.ttl || 3600;

    // L1: In-memory
    if (useL1) {
      this.setInMemory(key, value, Math.min(ttl, 300)); // Max 5 min L1
    }

    // L2: Redis
    if (useL2) {
      await this.defaultCache.set(key, value, { ttl });
    }
  }

  async invalidate(key: string): Promise<void> {
    this.deleteFromMemory(key);
    await this.defaultCache.del(key);
  }

  async invalidatePattern(pattern: string): Promise<void> {
    this.clearMemoryPattern(pattern);
    await this.defaultCache.deleteByPattern(pattern);
  }

  // ============================================================================
  // In-Memory Cache (L1)
  // ============================================================================

  private memoryCache: Map<string, { value: unknown; expiresAt: number }> = new Map();

  private getFromMemory<T>(key: string): T | null {
    const entry = this.memoryCache.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.memoryCache.delete(key);
      return null;
    }

    return entry.value as T;
  }

  private setInMemory<T>(key: string, value: T, ttl: number): void {
    this.memoryCache.set(key, {
      value,
      expiresAt: Date.now() + ttl * 1000,
    });
  }

  private deleteFromMemory(key: string): void {
    this.memoryCache.delete(key);
  }

  private clearMemoryPattern(pattern: string): void {
    const regex = new RegExp(pattern.replace(/\*/g, '.*'));
    for (const key of this.memoryCache.keys()) {
      if (regex.test(key)) {
        this.memoryCache.delete(key);
      }
    }
  }

  // ============================================================================
  // Statistics
  // ============================================================================

  async getStats(): Promise<{
    l1: { size: number };
    l2: Awaited<ReturnType<CacheService['getStats']>>;
  }> {
    return {
      l1: { size: this.memoryCache.size },
      l2: await this.defaultCache.getStats(),
    };
  }

  async flush(): Promise<void> {
    this.memoryCache.clear();
    await this.defaultCache.flush();
  }
}

export const cacheManager = new CacheManager();
export default cacheManager;
