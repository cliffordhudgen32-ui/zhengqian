import { prisma } from '@autocash/database';
import { cacheService } from '@autocash/cache';
import { logger } from '@autocash/core';
import { AnalyticsQuery, TimeSeriesData } from './types';

export class AnalyticsService {
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
  }

  // ============================================================================
  // Revenue Analytics
  // ============================================================================

  async getRevenueMetrics(startDate: Date, endDate: Date): Promise<{
    total: number;
    average: number;
    trend: TimeSeriesData[];
    byMonth: Array<{ month: string; revenue: number }>;
  }> {
    const cacheKey = `analytics:revenue:${this.tenantId}:${startDate.getTime()}:${endDate.getTime()}`;
    const cached = await cacheService.get<any>(cacheKey);
    if (cached) return cached;

    const invoices = await prisma.invoice.findMany({
      where: {
        tenantId: this.tenantId,
        status: 'PAID',
        paidAt: { gte: startDate, lte: endDate },
      },
    });

    const total = invoices.reduce((sum, inv) => sum + Number(inv.total), 0);
    const days = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const average = days > 0 ? total / days : 0;

    // Generate trend data
    const trend = this.generateDailyTrend(invoices, startDate, endDate, 'total');

    // Group by month
    const byMonth = this.groupByMonth(invoices, startDate, endDate);

    const result = { total, average, trend, byMonth };
    await cacheService.set(cacheKey, result, { ttl: 300 });
    return result;
  }

  // ============================================================================
  // Client Analytics
  // ============================================================================

  async getClientMetrics(): Promise<{
    total: number;
    active: number;
    newThisMonth: number;
    churnRate: number;
    byStatus: Record<string, number>;
    topClients: Array<{ id: string; name: string; revenue: number }>;
  }> {
    const cacheKey = `analytics:clients:${this.tenantId}`;
    const cached = await cacheService.get<any>(cacheKey);
    if (cached) return cached;

    const [total, byStatus, newThisMonth] = await Promise.all([
      prisma.client.count({ where: { tenantId: this.tenantId } }),
      prisma.client.groupBy({
        by: ['status'],
        where: { tenantId: this.tenantId },
        _count: true,
      }),
      prisma.client.count({
        where: {
          tenantId: this.tenantId,
          createdAt: { gte: this.getStartOfMonth() },
        },
      }),
    ]);

    const active = byStatus.find((s) => s.status === 'ACTIVE')?._count || 0;
    const churned = byStatus.find((s) => s.status === 'CHURNED')?._count || 0;
    const churnRate = total > 0 ? (churned / total) * 100 : 0;

    // Get top clients by revenue
    const topClients = await this.getTopClientsByRevenue();

    const statusMap: Record<string, number> = {};
    for (const s of byStatus) {
      statusMap[s.status] = s._count;
    }

    const result = {
      total,
      active,
      newThisMonth,
      churnRate,
      byStatus: statusMap,
      topClients,
    };

    await cacheService.set(cacheKey, result, { ttl: 300 });
    return result;
  }

  // ============================================================================
  // Project Analytics
  // ============================================================================

  async getProjectMetrics(): Promise<{
    total: number;
    active: number;
    completed: number;
    avgCompletionTime: number;
    byType: Record<string, number>;
    byStatus: Record<string, number>;
    topProjects: Array<{ id: string; name: string; progress: number }>;
  }> {
    const [total, byType, byStatus] = await Promise.all([
      prisma.project.count({ where: { tenantId: this.tenantId } }),
      prisma.project.groupBy({
        by: ['type'],
        where: { tenantId: this.tenantId },
        _count: true,
      }),
      prisma.project.groupBy({
        by: ['status'],
        where: { tenantId: this.tenantId },
        _count: true,
      }),
    ]);

    const active = byStatus.find((s) => s.status === 'IN_PROGRESS')?._count || 0;
    const completed = byStatus.find((s) => s.status === 'COMPLETED')?._count || 0;

    // Calculate average completion time
    const completedProjects = await prisma.project.findMany({
      where: {
        tenantId: this.tenantId,
        status: 'COMPLETED',
        completedAt: { not: null },
        startDate: { not: null },
      },
      select: { startDate: true, completedAt: true },
    });

    let avgCompletionTime = 0;
    if (completedProjects.length > 0) {
      const totalTime = completedProjects.reduce((sum, p) => {
        const start = new Date(p.startDate!).getTime();
        const end = new Date(p.completedAt!).getTime();
        return sum + (end - start);
      }, 0);
      avgCompletionTime = totalTime / completedProjects.length / (1000 * 60 * 60 * 24); // days
    }

    // Get top projects
    const topProjects = await prisma.project.findMany({
      where: {
        tenantId: this.tenantId,
        status: 'IN_PROGRESS',
      },
      select: { id: true, name: true, progress: true },
      orderBy: { progress: 'desc' },
      take: 5,
    });

    const typeMap: Record<string, number> = {};
    for (const t of byType) {
      typeMap[t.type] = t._count;
    }

    const statusMap: Record<string, number> = {};
    for (const s of byStatus) {
      statusMap[s.status] = s._count;
    }

    return {
      total,
      active,
      completed,
      avgCompletionTime,
      byType: typeMap,
      byStatus: statusMap,
      topProjects,
    };
  }

  // ============================================================================
  // Demand Analytics
  // ============================================================================

  async getDemandMetrics(): Promise<{
    total: number;
    qualified: number;
    converted: number;
    conversionRate: number;
    bySource: Record<string, number>;
    byUrgency: Record<string, number>;
    avgValueScore: number;
  }> {
    const [total, bySource, byUrgency] = await Promise.all([
      prisma.demand.count({ where: { tenantId: this.tenantId } }),
      prisma.demand.groupBy({
        by: ['source'],
        where: { tenantId: this.tenantId },
        _count: true,
      }),
      prisma.demand.groupBy({
        by: ['urgency'],
        where: { tenantId: this.tenantId },
        _count: true,
      }),
    ]);

    const qualified = await prisma.demand.count({
      where: { tenantId: this.tenantId, status: 'QUALIFIED' },
    });

    const converted = await prisma.demand.count({
      where: { tenantId: this.tenantId, status: 'CONVERTED' },
    });

    const conversionRate = total > 0 ? (converted / total) * 100 : 0;

    const avgResult = await prisma.demand.aggregate({
      where: { tenantId: this.tenantId },
      _avg: { valueScore: true },
    });

    const sourceMap: Record<string, number> = {};
    for (const s of bySource) {
      sourceMap[s.source] = s._count;
    }

    const urgencyMap: Record<string, number> = {};
    for (const u of byUrgency) {
      urgencyMap[u.urgency] = u._count;
    }

    return {
      total,
      qualified,
      converted,
      conversionRate,
      bySource: sourceMap,
      byUrgency: urgencyMap,
      avgValueScore: avgResult._avg.valueScore || 0,
    };
  }

  // ============================================================================
  // AI Performance Analytics
  // ============================================================================

  async getAIPerformanceMetrics(): Promise<{
    totalRuns: number;
    successRate: number;
    totalTokens: number;
    totalCost: number;
    byAgent: Array<{
      type: string;
      runs: number;
      successRate: number;
      avgDuration: number;
    }>;
  }> {
    const runs = await prisma.agentRun.findMany({
      where: { tenantId: this.tenantId },
    });

    const totalRuns = runs.length;
    const successfulRuns = runs.filter((r) => r.status === 'COMPLETED').length;
    const successRate = totalRuns > 0 ? (successfulRuns / totalRuns) * 100 : 0;

    const totalTokens = runs.reduce((sum, r) => sum + r.tokensUsed, 0);
    const totalCost = runs.reduce((sum, r) => sum + Number(r.costUsd), 0);

    // Group by agent type
    const agentGroups = new Map<string, any[]>();
    for (const run of runs) {
      const existing = agentGroups.get(run.agentType) || [];
      existing.push(run);
      agentGroups.set(run.agentType, existing);
    }

    const byAgent = Array.from(agentGroups.entries()).map(([type, agentRuns]) => {
      const successful = agentRuns.filter((r) => r.status === 'COMPLETED').length;
      const avgDuration = agentRuns.reduce((sum, r) => sum + (r.durationMs || 0), 0) / agentRuns.length;

      return {
        type,
        runs: agentRuns.length,
        successRate: agentRuns.length > 0 ? (successful / agentRuns.length) * 100 : 0,
        avgDuration,
      };
    });

    return {
      totalRuns,
      successRate,
      totalTokens,
      totalCost,
      byAgent,
    };
  }

  // ============================================================================
  // Helpers
  // ============================================================================

  private generateDailyTrend(
    data: any[],
    startDate: Date,
    endDate: Date,
    valueField: string,
  ): TimeSeriesData[] {
    const trend: TimeSeriesData[] = [];
    const current = new Date(startDate);

    while (current <= endDate) {
      const dayStart = new Date(current);
      dayStart.setHours(0, 0, 0, 0);

      const dayEnd = new Date(current);
      dayEnd.setHours(23, 59, 59, 999);

      const dayTotal = data
        .filter((item) => {
          const itemDate = new Date(item.createdAt || item.paidAt);
          return itemDate >= dayStart && itemDate <= dayEnd;
        })
        .reduce((sum, item) => sum + Number(item[valueField] || 0), 0);

      trend.push({
        timestamp: new Date(current),
        value: dayTotal,
      });

      current.setDate(current.getDate() + 1);
    }

    return trend;
  }

  private groupByMonth(data: any[], startDate: Date, endDate: Date): Array<{ month: string; revenue: number }> {
    const months: Record<string, number> = {};

    for (const item of data) {
      const date = new Date(item.createdAt || item.paidAt);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      months[monthKey] = (months[monthKey] || 0) + Number(item.total || 0);
    }

    return Object.entries(months)
      .map(([month, revenue]) => ({ month, revenue }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }

  private async getTopClientsByRevenue(): Promise<Array<{ id: string; name: string; revenue: number }>> {
    const clients = await prisma.client.findMany({
      where: { tenantId: this.tenantId },
      include: {
        invoices: {
          where: { status: 'PAID' },
          select: { total: true },
        },
      },
      take: 10,
    });

    return clients
      .map((c) => ({
        id: c.id,
        name: c.name,
        revenue: c.invoices.reduce((sum, inv) => sum + Number(inv.total), 0),
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }

  private getStartOfMonth(): Date {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }
}
