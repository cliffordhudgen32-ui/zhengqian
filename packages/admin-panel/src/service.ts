import { prisma } from '@autocash/database';
import { logger } from '@autocash/core';
import { AdminStats, TenantInfo, SystemHealth } from './types';
import { TenantManager } from './tenants';
import { SystemMonitor } from './monitor';

export class AdminService {
  private tenantManager: TenantManager;
  private systemMonitor: SystemMonitor;

  constructor() {
    this.tenantManager = new TenantManager();
    this.systemMonitor = new SystemMonitor();
  }

  // ============================================================================
  // Dashboard Stats
  // ============================================================================

  async getAdminStats(): Promise<AdminStats> {
    const [tenants, users, revenue, usage] = await Promise.all([
      this.getTenantStats(),
      this.getUserStats(),
      this.getRevenueStats(),
      this.getUsageStats(),
    ]);

    return {
      tenants,
      users,
      revenue,
      usage,
    };
  }

  private async getTenantStats(): Promise<AdminStats['tenants']> {
    const [total, active, trial, paid] = await Promise.all([
      prisma.tenant.count(),
      prisma.tenant.count({ where: { status: 'ACTIVE' } }),
      prisma.tenant.count({ where: { plan: 'FREE' } }),
      prisma.tenant.count({ where: { plan: { not: 'FREE' } } }),
    ]);

    return { total, active, trial, paid };
  }

  private async getUserStats(): Promise<AdminStats['users']> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [total, active, newToday] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { status: 'ACTIVE' } }),
      prisma.user.count({ where: { createdAt: { gte: today } } }),
    ]);

    return { total, active, newToday };
  }

  private async getRevenueStats(): Promise<AdminStats['revenue']> {
    const now = new Date();
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const monthlyRevenue = await prisma.invoice.aggregate({
      where: {
        status: 'PAID',
        paidAt: { gte: thisMonth },
      },
      _sum: { total: true },
    });

    const mrr = Number(monthlyRevenue._sum.total) || 0;

    return {
      mrr,
      arr: mrr * 12,
      total: mrr, // Would calculate total historical
    };
  }

  private async getUsageStats(): Promise<AdminStats['usage']> {
    const agentRuns = await prisma.agentRun.aggregate({
      _sum: { tokensUsed: true },
    });

    return {
      apiCalls: 0, // Would track from metrics
      aiTokens: agentRuns._sum.tokensUsed || 0,
      storage: 0, // Would calculate from storage service
    };
  }

  // ============================================================================
  // Tenant Management
  // ============================================================================

  async listTenants(options?: {
    status?: string;
    plan?: string;
    limit?: number;
    offset?: number;
  }): Promise<TenantInfo[]> {
    return this.tenantManager.listTenants(options);
  }

  async getTenant(id: string): Promise<TenantInfo | null> {
    return this.tenantManager.getTenant(id);
  }

  async updateTenantPlan(id: string, plan: string): Promise<void> {
    return this.tenantManager.updatePlan(id, plan);
  }

  async suspendTenant(id: string, reason: string): Promise<void> {
    return this.tenantManager.suspend(id, reason);
  }

  async activateTenant(id: string): Promise<void> {
    return this.tenantManager.activate(id);
  }

  // ============================================================================
  // System Health
  // ============================================================================

  async getSystemHealth(): Promise<SystemHealth> {
    return this.systemMonitor.checkHealth();
  }

  async getSystemMetrics(): Promise<{
    cpu: number;
    memory: number;
    disk: number;
    network: { in: number; out: number };
  }> {
    return this.systemMonitor.getMetrics();
  }

  // ============================================================================
  // Audit Logs
  // ============================================================================

  async getAuditLogs(options?: {
    tenantId?: string;
    userId?: string;
    action?: string;
    limit?: number;
  }): Promise<any[]> {
    return prisma.auditLog.findMany({
      where: {
        ...(options?.tenantId && { tenantId: options.tenantId }),
        ...(options?.userId && { userId: options.userId }),
        ...(options?.action && { action: options.action }),
      },
      orderBy: { createdAt: 'desc' },
      take: options?.limit || 100,
    });
  }

  // ============================================================================
  // API Keys
  // ============================================================================

  async listAPIKeys(): Promise<any[]> {
    return prisma.apiKey.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeAPIKey(keyId: string): Promise<void> {
    await prisma.apiKey.delete({ where: { id: keyId } });
    logger.info('API key revoked', { keyId });
  }

  // ============================================================================
  // System Maintenance
  // ============================================================================

  async cleanupOldLogs(daysToKeep: number = 90): Promise<number> {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - daysToKeep);

    const result = await prisma.auditLog.deleteMany({
      where: { createdAt: { lt: cutoff } },
    });

    logger.info('Old logs cleaned up', { deleted: result.count });
    return result.count;
  }

  async getSystemInfo(): Promise<{
    version: string;
    nodeVersion: string;
    uptime: number;
    environment: string;
  }> {
    return {
      version: process.env.npm_package_version || '1.0.0',
      nodeVersion: process.version,
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
    };
  }
}

export const adminService = new AdminService();
export default adminService;
