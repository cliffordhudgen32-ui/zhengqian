import { prisma } from '@autocash/database';
import { logger } from '@autocash/core';
import { TenantInfo } from './types';

export class TenantManager {
  // ============================================================================
  // List Tenants
  // ============================================================================

  async listTenants(options?: {
    status?: string;
    plan?: string;
    limit?: number;
    offset?: number;
  }): Promise<TenantInfo[]> {
    const where: any = {};
    if (options?.status) where.status = options.status;
    if (options?.plan) where.plan = options.plan;

    const tenants = await prisma.tenant.findMany({
      where,
      include: {
        _count: {
          select: {
            users: true,
            projects: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: options?.limit || 50,
      skip: options?.offset || 0,
    });

    return tenants.map((t) => ({
      id: t.id,
      name: t.name,
      slug: t.slug,
      plan: t.plan,
      status: t.status,
      userCount: t._count.users,
      projectCount: t._count.projects,
      revenue: 0, // Would calculate from invoices
      createdAt: t.createdAt,
    }));
  }

  // ============================================================================
  // Get Tenant
  // ============================================================================

  async getTenant(id: string): Promise<TenantInfo | null> {
    const tenant = await prisma.tenant.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            users: true,
            projects: true,
          },
        },
      },
    });

    if (!tenant) return null;

    return {
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      plan: tenant.plan,
      status: tenant.status,
      userCount: tenant._count.users,
      projectCount: tenant._count.projects,
      revenue: 0,
      createdAt: tenant.createdAt,
    };
  }

  // ============================================================================
  // Update Plan
  // ============================================================================

  async updatePlan(id: string, plan: string): Promise<void> {
    await prisma.tenant.update({
      where: { id },
      data: { plan: plan as any },
    });

    logger.info('Tenant plan updated', { id, plan });
  }

  // ============================================================================
  // Suspend/Activate
  // ============================================================================

  async suspend(id: string, reason: string): Promise<void> {
    await prisma.tenant.update({
      where: { id },
      data: {
        status: 'SUSPENDED',
        metadata: {
          suspendedAt: new Date().toISOString(),
          suspendedReason: reason,
        },
      },
    });

    logger.info('Tenant suspended', { id, reason });
  }

  async activate(id: string): Promise<void> {
    await prisma.tenant.update({
      where: { id },
      data: { status: 'ACTIVE' },
    });

    logger.info('Tenant activated', { id });
  }

  // ============================================================================
  // Analytics
  // ============================================================================

  async getTenantStats(id: string): Promise<{
    users: number;
    projects: number;
    demands: number;
    offers: number;
    revenue: number;
    aiTokens: number;
  }> {
    const [users, projects, demands, offers, invoices, aiRuns] = await Promise.all([
      prisma.user.count({ where: { tenantId: id } }),
      prisma.project.count({ where: { tenantId: id } }),
      prisma.demand.count({ where: { tenantId: id } }),
      prisma.offer.count({ where: { tenantId: id } }),
      prisma.invoice.aggregate({
        where: { tenantId: id, status: 'PAID' },
        _sum: { total: true },
      }),
      prisma.agentRun.aggregate({
        where: { tenantId: id },
        _sum: { tokensUsed: true },
      }),
    ]);

    return {
      users,
      projects,
      demands,
      offers,
      revenue: Number(invoices._sum.total) || 0,
      aiTokens: aiRuns._sum.tokensUsed || 0,
    };
  }

  // ============================================================================
  // Search
  // ============================================================================

  async searchTenants(query: string): Promise<TenantInfo[]> {
    const tenants = await prisma.tenant.findMany({
      where: {
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { slug: { contains: query, mode: 'insensitive' } },
        ],
      },
      include: {
        _count: {
          select: {
            users: true,
            projects: true,
          },
        },
      },
      take: 20,
    });

    return tenants.map((t) => ({
      id: t.id,
      name: t.name,
      slug: t.slug,
      plan: t.plan,
      status: t.status,
      userCount: t._count.users,
      projectCount: t._count.projects,
      revenue: 0,
      createdAt: t.createdAt,
    }));
  }
}

export const tenantManager = new TenantManager();
export default tenantManager;
