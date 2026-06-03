import { logger } from '@autocash/core';
import { PerformanceMetric } from './types';

export class PerformanceMonitor {
  private metrics: PerformanceMetric[] = [];
  private timers: Map<string, number> = new Map();
  private maxMetrics: number;

  constructor(maxMetrics: number = 10000) {
    this.maxMetrics = maxMetrics;
  }

  // ============================================================================
  // Timer Methods
  // ============================================================================

  startTimer(operation: string): string {
    const timerId = `${operation}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    this.timers.set(timerId, performance.now());
    return timerId;
  }

  endTimer(timerId: string, success: boolean = true, metadata?: Record<string, unknown>): PerformanceMetric | null {
    const startTime = this.timers.get(timerId);
    if (!startTime) return null;

    const duration = performance.now() - startTime;
    this.timers.delete(timerId);

    const metric: PerformanceMetric = {
      operation: timerId.split('-').slice(0, -2).join('-'),
      duration,
      timestamp: new Date(),
      success,
      metadata,
    };

    this.recordMetric(metric);
    return metric;
  }

  // ============================================================================
  // Direct Recording
  // ============================================================================

  record(operation: string, duration: number, success: boolean = true, metadata?: Record<string, unknown>): void {
    const metric: PerformanceMetric = {
      operation,
      duration,
      timestamp: new Date(),
      success,
      metadata,
    };

    this.recordMetric(metric);
  }

  private recordMetric(metric: PerformanceMetric): void {
    this.metrics.push(metric);

    // Trim if exceeding max
    if (this.metrics.length > this.maxMetrics) {
      this.metrics = this.metrics.slice(-this.maxMetrics);
    }

    // Log slow operations
    if (metric.duration > 1000) {
      logger.warn({
        operation: metric.operation,
        duration: metric.duration,
      }, 'Slow operation detected');
    }
  }

  // ============================================================================
  // Analysis
  // ============================================================================

  getStats(operation?: string): {
    count: number;
    avgDuration: number;
    minDuration: number;
    maxDuration: number;
    p50: number;
    p95: number;
    p99: number;
    successRate: number;
  } {
    let filtered = this.metrics;
    if (operation) {
      filtered = filtered.filter((m) => m.operation === operation);
    }

    if (filtered.length === 0) {
      return {
        count: 0,
        avgDuration: 0,
        minDuration: 0,
        maxDuration: 0,
        p50: 0,
        p95: 0,
        p99: 0,
        successRate: 100,
      };
    }

    const durations = filtered.map((m) => m.duration).sort((a, b) => a - b);
    const successCount = filtered.filter((m) => m.success).length;

    return {
      count: filtered.length,
      avgDuration: durations.reduce((a, b) => a + b, 0) / durations.length,
      minDuration: durations[0],
      maxDuration: durations[durations.length - 1],
      p50: this.percentile(durations, 50),
      p95: this.percentile(durations, 95),
      p99: this.percentile(durations, 99),
      successRate: (successCount / filtered.length) * 100,
    };
  }

  private percentile(sorted: number[], p: number): number {
    const index = Math.ceil((p / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }

  // ============================================================================
  // Export
  // ============================================================================

  getRecentMetrics(count: number = 100): PerformanceMetric[] {
    return this.metrics.slice(-count);
  }

  getSlowestOperations(count: number = 10): Array<{ operation: string; avgDuration: number }> {
    const operationStats = new Map<string, number[]>();

    for (const metric of this.metrics) {
      const durations = operationStats.get(metric.operation) || [];
      durations.push(metric.duration);
      operationStats.set(metric.operation, durations);
    }

    const avgDurations = Array.from(operationStats.entries()).map(([operation, durations]) => ({
      operation,
      avgDuration: durations.reduce((a, b) => a + b, 0) / durations.length,
    }));

    return avgDurations
      .sort((a, b) => b.avgDuration - a.avgDuration)
      .slice(0, count);
  }

  clear(): void {
    this.metrics = [];
    this.timers.clear();
  }
}

export const performanceMonitor = new PerformanceMonitor();
export default performanceMonitor;
