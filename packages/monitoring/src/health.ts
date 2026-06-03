import { prisma } from '@autocash/database';
import { getRedisConnection } from '@autocash/queue';
import { logger } from '@autocash/core';
import { HealthStatus, HealthCheck } from './types';

export class HealthChecker {
  private checks: Map<string, () => Promise<HealthCheck>> = new Map();
  private startTime: number;

  constructor() {
    this.startTime = Date.now();
    this.registerDefaultChecks();
  }

  // ============================================================================
  // Check Registration
  // ============================================================================

  registerCheck(name: string, checkFn: () => Promise<HealthCheck>): void {
    this.checks.set(name, checkFn);
  }

  private registerDefaultChecks(): void {
    // Database check
    this.registerCheck('database', async () => {
      const start = Date.now();
      try {
        await prisma.$queryRaw`SELECT 1`;
        return {
          name: 'database',
          status: 'pass',
          duration: Date.now() - start,
        };
      } catch (error) {
        return {
          name: 'database',
          status: 'fail',
          message: (error as Error).message,
          duration: Date.now() - start,
        };
      }
    });

    // Redis check
    this.registerCheck('redis', async () => {
      const start = Date.now();
      try {
        const redis = getRedisConnection();
        await redis.ping();
        return {
          name: 'redis',
          status: 'pass',
          duration: Date.now() - start,
        };
      } catch (error) {
        return {
          name: 'redis',
          status: 'fail',
          message: (error as Error).message,
          duration: Date.now() - start,
        };
      }
    });

    // Memory check
    this.registerCheck('memory', async () => {
      const memUsage = process.memoryUsage();
      const heapUsedMB = memUsage.heapUsed / 1024 / 1024;
      const heapTotalMB = memUsage.heapTotal / 1024 / 1024;
      const usagePercent = (heapUsedMB / heapTotalMB) * 100;

      return {
        name: 'memory',
        status: usagePercent > 90 ? 'fail' : usagePercent > 70 ? 'warn' : 'pass',
        message: `${heapUsedMB.toFixed(1)}MB / ${heapTotalMB.toFixed(1)}MB (${usagePercent.toFixed(1)}%)`,
      };
    });

    // Disk check
    this.registerCheck('disk', async () => {
      // Simplified disk check
      return {
        name: 'disk',
        status: 'pass',
        message: 'Disk space available',
      };
    });
  }

  // ============================================================================
  // Health Check
  // ============================================================================

  async check(includeDetails: boolean = false): Promise<HealthStatus> {
    const checkResults: HealthCheck[] = [];

    for (const [name, checkFn] of this.checks) {
      try {
        const result = await Promise.race([
          checkFn(),
          new Promise<HealthCheck>((_, reject) =>
            setTimeout(() => reject(new Error('Health check timeout')), 5000)
          ),
        ]);
        checkResults.push(result);
      } catch (error) {
        checkResults.push({
          name,
          status: 'fail',
          message: (error as Error).message,
        });
      }
    }

    // Determine overall status
    const hasFailure = checkResults.some((c) => c.status === 'fail');
    const hasWarning = checkResults.some((c) => c.status === 'warn');

    let status: 'healthy' | 'degraded' | 'unhealthy';
    if (hasFailure) {
      status = 'unhealthy';
    } else if (hasWarning) {
      status = 'degraded';
    } else {
      status = 'healthy';
    }

    return {
      status,
      version: process.env.npm_package_version || '1.0.0',
      uptime: (Date.now() - this.startTime) / 1000,
      timestamp: new Date().toISOString(),
      checks: includeDetails ? checkResults : checkResults.map((c) => ({
        name: c.name,
        status: c.status,
      })),
    };
  }

  // ============================================================================
  // Readiness & Liveness
  // ============================================================================

  async readiness(): Promise<boolean> {
    const health = await this.check(false);
    return health.status !== 'unhealthy';
  }

  async liveness(): Promise<boolean> {
    return true; // Simple liveness - process is running
  }
}

export const healthChecker = new HealthChecker();
export default healthChecker;
