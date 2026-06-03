export interface CacheOptions {
  ttl?: number; // Time to live in seconds
  prefix?: string;
  serialize?: boolean;
}

export interface CacheStats {
  hits: number;
  misses: number;
  hitRate: number;
  totalKeys: number;
  memoryUsage: string;
}

export interface CacheEntry<T> {
  value: T;
  expiresAt?: number;
  metadata?: Record<string, unknown>;
}
