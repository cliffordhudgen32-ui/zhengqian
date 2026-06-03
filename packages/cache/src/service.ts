import Redis from 'ioredis';
import { env } from '@autocash/config';
import { logger } from '@autocash/core';
import { CacheOptions, CacheStats } from './types';

export class CacheService {
  private redis: Redis;
  private prefix: string;
  private defaultTTL: number;
  private stats = { hits: 0, misses: 0 };

  constructor(config?: { redisUrl?: string; prefix?: string; defaultTTL?: number }) {
    this.redis = new Redis(config?.redisUrl || env.REDIS_URL, {
      maxRetriesPerRequest: 3,
      retryStrategy(times) {
        return Math.min(times * 50, 2000);
      },
    });

    this.prefix = config?.prefix || 'cache:';
    this.defaultTTL = config?.defaultTTL || 3600; // 1 hour

    this.redis.on('error', (error) => {
      logger.error({ error }, 'Redis cache error');
    });

    this.redis.on('connect', () => {
      logger.info('Cache connected');
    });
  }

  // ============================================================================
  // Basic Operations
  // ============================================================================

  async get<T>(key: string): Promise<T | null> {
    try {
      const fullKey = this.getFullKey(key);
      const value = await this.redis.get(fullKey);

      if (value === null) {
        this.stats.misses++;
        return null;
      }

      this.stats.hits++;
      return JSON.parse(value) as T;
    } catch (error) {
      logger.error({ key, error }, 'Cache get failed');
      return null;
    }
  }

  async set<T>(key: string, value: T, options?: CacheOptions): Promise<void> {
    try {
      const fullKey = this.getFullKey(key);
      const ttl = options?.ttl || this.defaultTTL;
      const serialized = JSON.stringify(value);

      if (ttl > 0) {
        await this.redis.setex(fullKey, ttl, serialized);
      } else {
        await this.redis.set(fullKey, serialized);
      }
    } catch (error) {
      logger.error({ key, error }, 'Cache set failed');
    }
  }

  async del(key: string): Promise<void> {
    try {
      const fullKey = this.getFullKey(key);
      await this.redis.del(fullKey);
    } catch (error) {
      logger.error({ key, error }, 'Cache delete failed');
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const fullKey = this.getFullKey(key);
      const exists = await this.redis.exists(fullKey);
      return exists === 1;
    } catch (error) {
      return false;
    }
  }

  // ============================================================================
  // TTL Operations
  // ============================================================================

  async ttl(key: string): Promise<number> {
    const fullKey = this.getFullKey(key);
    return this.redis.ttl(fullKey);
  }

  async expire(key: string, seconds: number): Promise<void> {
    const fullKey = this.getFullKey(key);
    await this.redis.expire(fullKey, seconds);
  }

  async persist(key: string): Promise<void> {
    const fullKey = this.getFullKey(key);
    await this.redis.persist(fullKey);
  }

  // ============================================================================
  // Pattern Operations
  // ============================================================================

  async keys(pattern: string): Promise<string[]> {
    try {
      const fullPattern = this.getFullKey(pattern);
      const keys = await this.redis.keys(fullPattern);
      return keys.map((key) => key.replace(this.prefix, ''));
    } catch (error) {
      logger.error({ pattern, error }, 'Cache keys failed');
      return [];
    }
  }

  async deleteByPattern(pattern: string): Promise<number> {
    try {
      const keys = await this.keys(pattern);
      if (keys.length === 0) return 0;

      const fullKeys = keys.map((key) => this.getFullKey(key));
      return await this.redis.del(...fullKeys);
    } catch (error) {
      logger.error({ pattern, error }, 'Cache delete by pattern failed');
      return 0;
    }
  }

  // ============================================================================
  // Atomic Operations
  // ============================================================================

  async increment(key: string, amount: number = 1): Promise<number> {
    const fullKey = this.getFullKey(key);
    return this.redis.incrby(fullKey, amount);
  }

  async decrement(key: string, amount: number = 1): Promise<number> {
    const fullKey = this.getFullKey(key);
    return this.redis.decrby(fullKey, amount);
  }

  // ============================================================================
  // Hash Operations
  // ============================================================================

  async hget<T>(key: string, field: string): Promise<T | null> {
    try {
      const fullKey = this.getFullKey(key);
      const value = await this.redis.hget(fullKey, field);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      return null;
    }
  }

  async hset(key: string, field: string, value: unknown): Promise<void> {
    try {
      const fullKey = this.getFullKey(key);
      await this.redis.hset(fullKey, field, JSON.stringify(value));
    } catch (error) {
      logger.error({ key, field, error }, 'Cache hset failed');
    }
  }

  async hgetall<T>(key: string): Promise<Record<string, T> | null> {
    try {
      const fullKey = this.getFullKey(key);
      const hash = await this.redis.hgetall(fullKey);
      if (Object.keys(hash).length === 0) return null;

      const result: Record<string, T> = {};
      for (const [field, value] of Object.entries(hash)) {
        result[field] = JSON.parse(value);
      }
      return result;
    } catch (error) {
      return null;
    }
  }

  // ============================================================================
  // List Operations
  // ============================================================================

  async lpush(key: string, ...values: unknown[]): Promise<number> {
    const fullKey = this.getFullKey(key);
    const serialized = values.map((v) => JSON.stringify(v));
    return this.redis.lpush(fullKey, ...serialized);
  }

  async rpush(key: string, ...values: unknown[]): Promise<number> {
    const fullKey = this.getFullKey(key);
    const serialized = values.map((v) => JSON.stringify(v));
    return this.redis.rpush(fullKey, ...serialized);
  }

  async lrange<T>(key: string, start: number, stop: number): Promise<T[]> {
    try {
      const fullKey = this.getFullKey(key);
      const values = await this.redis.lrange(fullKey, start, stop);
      return values.map((v) => JSON.parse(v));
    } catch (error) {
      return [];
    }
  }

  // ============================================================================
  // Cache-Aside Pattern
  // ============================================================================

  async getOrSet<T>(
    key: string,
    factory: () => Promise<T>,
    options?: CacheOptions,
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    const value = await factory();
    await this.set(key, value, options);
    return value;
  }

  // ============================================================================
  // Statistics
  // ============================================================================

  async getStats(): Promise<CacheStats> {
    const info = await this.redis.info('memory');
    const memoryMatch = info.match(/used_memory_human:(\S+)/);

    const keys = await this.keys('*');

    const total = this.stats.hits + this.stats.misses;
    return {
      hits: this.stats.hits,
      misses: this.stats.misses,
      hitRate: total > 0 ? (this.stats.hits / total) * 100 : 0,
      totalKeys: keys.length,
      memoryUsage: memoryMatch?.[1] || 'unknown',
    };
  }

  resetStats(): void {
    this.stats.hits = 0;
    this.stats.misses = 0;
  }

  // ============================================================================
  // Utilities
  // ============================================================================

  private getFullKey(key: string): string {
    return `${this.prefix}${key}`;
  }

  async flush(): Promise<void> {
    const keys = await this.keys('*');
    if (keys.length > 0) {
      const fullKeys = keys.map((key) => this.getFullKey(key));
      await this.redis.del(...fullKeys);
    }
  }

  async disconnect(): Promise<void> {
    await this.redis.quit();
  }
}

export const cacheService = new CacheService();
export default cacheService;
