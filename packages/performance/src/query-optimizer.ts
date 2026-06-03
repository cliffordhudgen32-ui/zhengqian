import { cacheService } from '@autocash/cache';
import { logger } from '@autocash/core';
import { QueryPlan } from './types';

export class QueryOptimizer {
  private queryCache: Map<string, { result: unknown; timestamp: number }> = new Map();
  private queryStats: Map<string, { count: number; totalTime: number }> = new Map();

  // ============================================================================
  // Query Caching
  // ============================================================================

  async cachedQuery<T>(
    key: string,
    queryFn: () => Promise<T>,
    ttl: number = 300
  ): Promise<T> {
    // Check in-memory cache first
    const cached = this.queryCache.get(key);
    if (cached && Date.now() - cached.timestamp < ttl * 1000) {
      return cached.result as T;
    }

    // Check Redis cache
    const redisCached = await cacheService.get<T>(key);
    if (redisCached) {
      this.queryCache.set(key, { result: redisCached, timestamp: Date.now() });
      return redisCached;
    }

    // Execute query
    const start = Date.now();
    const result = await queryFn();
    const duration = Date.now() - start;

    // Store in caches
    this.queryCache.set(key, { result, timestamp: Date.now() });
    await cacheService.set(key, result, { ttl });

    // Track stats
    this.trackQuery(key, duration);

    return result;
  }

  // ============================================================================
  // Query Analysis
  // ============================================================================

  private trackQuery(query: string, duration: number): void {
    const stats = this.queryStats.get(query) || { count: 0, totalTime: 0 };
    stats.count++;
    stats.totalTime += duration;
    this.queryStats.set(query, stats);

    // Log slow queries
    if (duration > 1000) {
      logger.warn({ query, duration }, 'Slow query detected');
    }
  }

  getSlowQueries(threshold: number = 1000): Array<{ query: string; avgDuration: number }> {
    const slowQueries: Array<{ query: string; avgDuration: number }> = [];

    for (const [query, stats] of this.queryStats.entries()) {
      const avgDuration = stats.totalTime / stats.count;
      if (avgDuration > threshold) {
        slowQueries.push({ query, avgDuration });
      }
    }

    return slowQueries.sort((a, b) => b.avgDuration - a.avgDuration);
  }

  // ============================================================================
  // Index Recommendations
  // ============================================================================

  analyzeQueryPatterns(patterns: string[]): string[] {
    const recommendations: string[] = [];

    for (const pattern of patterns) {
      if (pattern.includes('WHERE') && pattern.includes('ORDER BY')) {
        recommendations.push(`Consider adding a composite index for: ${pattern}`);
      }
      if (pattern.includes('JOIN')) {
        recommendations.push(`Ensure join columns are indexed: ${pattern}`);
      }
      if (pattern.includes('LIKE '%')) {
        recommendations.push(`Full-text search may be more efficient: ${pattern}`);
      }
    }

    return recommendations;
  }

  // ============================================================================
  // Batch Queries
  // ============================================================================

  async batchQuery<T>(
    queries: Array<{ key: string; fn: () => Promise<T> }>,
    ttl: number = 300
  ): Promise<Map<string, T>> {
    const results = new Map<string, T>();
    const uncached: Array<{ key: string; fn: () => Promise<T> }> = [];

    // Check cache first
    for (const query of queries) {
      const cached = await cacheService.get<T>(query.key);
      if (cached) {
        results.set(query.key, cached);
      } else {
        uncached.push(query);
      }
    }

    // Execute uncached queries in parallel
    if (uncached.length > 0) {
      const promises = uncached.map(async (query) => {
        const result = await query.fn();
        await cacheService.set(query.key, result, { ttl });
        return { key: query.key, result };
      });

      const batchResults = await Promise.all(promises);
      for (const { key, result } of batchResults) {
        results.set(key, result);
      }
    }

    return results;
  }

  // ============================================================================
  // Stats
  // ============================================================================

  getStats(): {
    totalQueries: number;
    avgDuration: number;
    slowQueries: number;
    cacheHitRate: number;
  } {
    let totalQueries = 0;
    let totalTime = 0;
    let slowQueries = 0;

    for (const stats of this.queryStats.values()) {
      totalQueries += stats.count;
      totalTime += stats.totalTime;
      if (stats.totalTime / stats.count > 1000) {
        slowQueries++;
      }
    }

    return {
      totalQueries,
      avgDuration: totalQueries > 0 ? totalTime / totalQueries : 0,
      slowQueries,
      cacheHitRate: 0, // Would calculate from cache stats
    };
  }

  clearStats(): void {
    this.queryStats.clear();
    this.queryCache.clear();
  }
}

export const queryOptimizer = new QueryOptimizer();
export default queryOptimizer;
