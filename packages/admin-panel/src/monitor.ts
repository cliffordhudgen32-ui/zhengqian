import { prisma } from '@autocash/database';
import { cacheService } from '@autocash/cache';
import { logger } from '@autocash/core';
import { SystemHealth, ServiceHealth } from './types';

export class SystemMonitor {
  private startTime = Date.now();

  // ============================================================================
  // Health Check
  // ============================================================================

  async checkHealth(): Promise<SystemHealth> {
    const [database, redis, api, ai] = await Promise.all([
      this.checkDatabase(),
      this.checkRedis(),
      this.checkAPI(),
      this.checkAI(),
    ]);

    const services = { database, redis, api, ai };
    const allUp = Object.values(services).every((s) => s.status === 'up');
    const anyDown = Object.values(services).some((s) => s.status === 'down');

    let status: 'healthy' | 'degraded' | 'unhealthy';
    if (allUp) {
      status = 'healthy';
    } else if (anyDown) {
      status = 'unhealthy';
    } else {
      status = 'degraded';
    }

    return {
      status,
      services,
      uptime: (Date.now() - this.startTime) / 1000,
      version: process.env.npm_package_version || '1.0.0',
    };
  }

  private async checkDatabase(): Promise<ServiceHealth> {
    const start = Date.now();
    try {
      await prisma.$queryRaw`SELECT 1`;
      return {
        status: 'up',
        latency: Date.now() - start,
        lastChecked: new Date(),
      };
    } catch (error) {
      return {
        status: 'down',
        latency: Date.now() - start,
        lastChecked: new Date(),
        error: (error as Error).message,
      };
    }
  }

  private async checkRedis(): Promise<ServiceHealth> {
    const start = Date.now();
    try {
      await cacheService.get('__health_check');
      return {
        status: 'up',
        latency: Date.now() - start,
        lastChecked: new Date(),
      };
    } catch (error) {
      return {
        status: 'down',
        latency: Date.now() - start,
        lastChecked: new Date(),
        error: (error as Error).message,
      };
    }
  }

  private async checkAPI(): Promise<ServiceHealth> {
    const start = Date.now();
    try {
      // Would check actual API endpoint
      return {
        status: 'up',
        latency: Date.now() - start,
        lastChecked: new Date(),
      };
    } catch (error) {
      return {
        status: 'down',
        latency: Date.now() - start,
        lastChecked: new Date(),
        error: (error as Error).message,
      };
    }
  }

  private async checkAI(): Promise<ServiceHealth> {
    const start = Date.now();
    try {
      // Would check AI provider connectivity
      return {
        status: 'up',
        latency: Date.now() - start,
        lastChecked: new Date(),
      };
    } catch (error) {
      return {
        status: 'degraded',
        latency: Date.now() - start,
        lastChecked: new Date(),
        error: (error as Error).message,
      };
    }
  }

  // ============================================================================
  // System Metrics
  // ============================================================================

  async getMetrics(): Promise<{
    cpu: number;
    memory: number;
    disk: number;
    network: { in: number; out: number };
  }> {
    const memUsage = process.memoryUsage();

    return {
      cpu: process.cpuUsage().user / 1000000, // Convert to seconds
      memory: memUsage.heapUsed / memUsage.heapTotal,
      disk: 0, // Would get actual disk usage
      network: { in: 0, out: 0 }, // Would get network stats
    };
  }

  // ============================================================================
  // Process Info
  // ============================================================================

  getProcessInfo(): {
    pid: number;
    uptime: number;
    memoryUsage: NodeJS.MemoryUsage;
    cpuUsage: NodeJS.CpuUsage;
  } {
    return {
      pid: process.pid,
      uptime: process.uptime(),
      memoryUsage: process.memoryUsage(),
      cpuUsage: process.cpuUsage(),
    };
  }
}

export const systemMonitor = new SystemMonitor();
export default systemMonitor;
