import { prisma } from '@autocash/database';
import { logger } from '@autocash/core';
import { DashboardData, MetricData, TimeSeriesData } from './types';

export class DashboardMetrics {
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
  }

  // ============================================================================
  // Dashboard Data
  // ============================================================================

  async getDashboardData(): Promise<DashboardData> {
    const [overview, charts, topItems] = await Promise.all([
      this.getOverview(),
      this.getCharts(),
      this.getTopItems(),
    ]);

    return { overview, charts, topItems };
  }

  // ============================================================================
  // Overview Metrics
  // ============================================================================

  private async getOverview(): Promise<DashboardData['overview']> {
    const now = new Date();
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

    const [revenue, clients, projects, demands] = await Promise.all([
      this.getMetricComparison('revenue', thisMonth, lastMonth),
      this.getMetricComparison('clients', thisMonth, lastMonth),
      this.getMetricComparison('projects', thisMonth, lastMonth),
      this.getMetricComparison('demands', thisMonth, lastMonth),
    ]);

    return { revenue, clients, projects, demands };
  }

  private async getMetricComparison(
    metric: string,
    currentPeriod: Date,
    previousPeriod: Date,
  ): Promise<MetricData> {
    const now = new Date();

    switch (metric) {
      case 'revenue': {
        const [current, previous] = await Promise.all([
          this.getRevenueForPeriod(currentPeriod, now),
          this.getRevenueForPeriod(previousPeriod, currentPeriod),
        ]);
        return {
          name: 'Revenue',
          value: current,
          change: current - previous,
          changePercent: previous > 0 ? ((current - previous) / previous) * 100 : 0,
          timestamp: now,
        };
      }

      case 'clients': {
        const [current, previous] = await Promise.all([
          prisma.client.count({
            where: { tenantId: this.tenantId, createdAt: { gte: currentPeriod } },
          }),
          prisma.client.count({
            where: {
              tenantId: this.tenantId,
              createdAt: { gte: previousPeriod, lt: currentPeriod },
            },
          }),
        ]);
        return {
          name: 'Clients',
          value: current,
          change: current - previous,
          changePercent: previous > 0 ? ((current - previous) / previous) * 100 : 0,
          timestamp: now,
        };
      }

      case 'projects': {
        const [current, previous] = await Promise.all([
          prisma.project.count({
            where: { tenantId: this.tenantId, createdAt: { gte: currentPeriod } },
          }),
          prisma.project.count({
            where: {
              tenantId: this.tenantId,
              createdAt: { gte: previousPeriod, lt: currentPeriod },
            },
          }),
        ]);
        return {
          name: 'Projects',
          value: current,
          change: current - previous,
          changePercent: previous > 0 ? ((current - previous) / previous) * 100 : 0,
          timestamp: now,
        };
      }

      case 'demands': {
        const [current, previous] = await Promise.all([
          prisma.demand.count({
            where: { tenantId: this.tenantId, createdAt: { gte: currentPeriod } },
          }),
          prisma.demand.count({
            where: {
              tenantId: this.tenantId,
              createdAt: { gte: previousPeriod, lt: currentPeriod },
            },
          }),
        ]);
        return {
          name: 'Demands',
          value: current,
          change: current - previous,
          changePercent: previous > 0 ? ((current - previous) / previous) * 100 : 0,
          timestamp: now,
        };
      }

      default:
        return { name: metric, value: 0, change: 0, changePercent: 0, timestamp: now };
    }
  }

  private async getRevenueForPeriod(start: Date, end: Date): Promise<number> {
    const result = await prisma.invoice.aggregate({
      where: {
        tenantId: this.tenantId,
        status: 'PAID',
        paidAt: { gte: start, lt: end },
      },
      _sum: { total: true },
    });
    return Number(result._sum.total) || 0;
  }

  // ============================================================================
  // Charts Data
  // ============================================================================

  private async getCharts(): Promise<DashboardData['charts']> {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [revenueChart, clientGrowth, projectProgress, demandTrend] = await Promise.all([
      this.getRevenueChart(thirtyDaysAgo, now),
      this.getClientGrowthChart(thirtyDaysAgo, now),
      this.getProjectProgressChart(),
      this.getDemandTrendChart(thirtyDaysAgo, now),
    ]);

    return { revenueChart, clientGrowth, projectProgress, demandTrend };
  }

  private async getRevenueChart(start: Date, end: Date): Promise<TimeSeriesData[]> {
    const invoices = await prisma.invoice.findMany({
      where: {
        tenantId: this.tenantId,
        status: 'PAID',
        paidAt: { gte: start, lte: end },
      },
      select: { paidAt: true, total: true },
    });

    return this.aggregateByDay(invoices, 'paidAt', 'total');
  }

  private async getClientGrowthChart(start: Date, end: Date): Promise<TimeSeriesData[]> {
    const clients = await prisma.client.findMany({
      where: {
        tenantId: this.tenantId,
        createdAt: { gte: start, lte: end },
      },
      select: { createdAt: true },
    });

    return this.aggregateByDay(clients, 'createdAt', 1);
  }

  private async getProjectProgressChart(): Promise<TimeSeriesData[]> {
    const projects = await prisma.project.findMany({
      where: {
        tenantId: this.tenantId,
        status: 'IN_PROGRESS',
      },
      select: { name: true, progress: true },
    });

    return projects.map((p) => ({
      timestamp: new Date(),
      value: p.progress || 0,
      label: p.name,
    }));
  }

  private async getDemandTrendChart(start: Date, end: Date): Promise<TimeSeriesData[]> {
    const demands = await prisma.demand.findMany({
      where: {
        tenantId: this.tenantId,
        createdAt: { gte: start, lte: end },
      },
      select: { createdAt: true, valueScore: true },
    });

    return this.aggregateByDay(demands, 'createdAt', 'valueScore');
  }

  // ============================================================================
  // Top Items
  // ============================================================================

  private async getTopItems(): Promise<DashboardData['topItems']> {
    const [topClients, topProjects, topDemands] = await Promise.all([
      this.getTopClients(),
      this.getTopProjects(),
      this.getTopDemands(),
    ]);

    return { topClients, topProjects, topDemands };
  }

  private async getTopClients(): Promise<Array<{ id: string; name: string; value: number }>> {
    const clients = await prisma.client.findMany({
      where: { tenantId: this.tenantId },
      include: {
        invoices: {
          where: { status: 'PAID' },
          select: { total: true },
        },
      },
      take: 5,
    });

    return clients
      .map((c) => ({
        id: c.id,
        name: c.name,
        value: c.invoices.reduce((sum, inv) => sum + Number(inv.total), 0),
      }))
      .sort((a, b) => b.value - a.value);
  }

  private async getTopProjects(): Promise<Array<{ id: string; name: string; progress: number }>> {
    return prisma.project.findMany({
      where: {
        tenantId: this.tenantId,
        status: 'IN_PROGRESS',
      },
      select: { id: true, name: true, progress: true },
      orderBy: { progress: 'desc' },
      take: 5,
    });
  }

  private async getTopDemands(): Promise<Array<{ id: string; title: string; score: number }>> {
    return prisma.demand.findMany({
      where: {
        tenantId: this.tenantId,
        status: 'QUALIFIED',
      },
      select: { id: true, title: true, valueScore: true },
      orderBy: { valueScore: 'desc' },
      take: 5,
    });
  }

  // ============================================================================
  // Helpers
  // ============================================================================

  private aggregateByDay(
    data: any[],
    dateField: string,
    valueField: string | number,
  ): TimeSeriesData[] {
    const aggregated: Record<string, number> = {};

    for (const item of data) {
      const date = new Date(item[dateField]);
      const key = date.toISOString().split('T')[0];
      const value = typeof valueField === 'number' ? valueField : Number(item[valueField]) || 0;
      aggregated[key] = (aggregated[key] || 0) + value;
    }

    return Object.entries(aggregated)
      .map(([date, value]) => ({
        timestamp: new Date(date),
        value,
      }))
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }
}
