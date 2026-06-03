import { v4 as uuid } from 'uuid';
import { prisma } from '@autocash/database';
import { logger } from '@autocash/core';
import { ReportConfig, ReportResult } from './types';
import { AnalyticsService } from './service';

export class ReportGenerator {
  private analytics: AnalyticsService;

  constructor(tenantId: string) {
    this.analytics = new AnalyticsService(tenantId);
  }

  // ============================================================================
  // Report Generation
  // ============================================================================

  async generateReport(config: ReportConfig): Promise<ReportResult> {
    const reportId = uuid();
    logger.info('Generating report', { reportId, type: config.type });

    let data: Record<string, unknown>;

    switch (config.type) {
      case 'revenue':
        data = await this.generateRevenueReport(config);
        break;
      case 'clients':
        data = await this.generateClientReport(config);
        break;
      case 'projects':
        data = await this.generateProjectReport(config);
        break;
      case 'demands':
        data = await this.generateDemandReport(config);
        break;
      case 'performance':
        data = await this.generatePerformanceReport(config);
        break;
      default:
        throw new Error(`Unknown report type: ${config.type}`);
    }

    return {
      reportId,
      type: config.type,
      generatedAt: new Date(),
      data,
      summary: this.calculateSummary(data),
    };
  }

  // ============================================================================
  // Revenue Report
  // ============================================================================

  private async generateRevenueReport(config: ReportConfig): Promise<Record<string, unknown>> {
    const metrics = await this.analytics.getRevenueMetrics(config.startDate, config.endDate);

    const invoices = await prisma.invoice.findMany({
      where: {
        tenantId: config.tenantId,
        createdAt: { gte: config.startDate, lte: config.endDate },
      },
    });

    const paidInvoices = invoices.filter((i) => i.status === 'PAID');
    const pendingInvoices = invoices.filter((i) => i.status === 'SENT' || i.status === 'VIEWED');

    return {
      period: {
        start: config.startDate,
        end: config.endDate,
      },
      overview: {
        totalRevenue: metrics.total,
        averageDaily: metrics.average,
        invoiceCount: invoices.length,
        paidCount: paidInvoices.length,
        pendingCount: pendingInvoices.length,
      },
      trend: metrics.trend,
      byMonth: metrics.byMonth,
      topInvoices: paidInvoices
        .sort((a, b) => Number(b.total) - Number(a.total))
        .slice(0, 10)
        .map((i) => ({
          id: i.id,
          number: i.invoiceNumber,
          total: Number(i.total),
          paidAt: i.paidAt,
        })),
    };
  }

  // ============================================================================
  // Client Report
  // ============================================================================

  private async generateClientReport(config: ReportConfig): Promise<Record<string, unknown>> {
    const metrics = await this.analytics.getClientMetrics();

    const newClients = await prisma.client.findMany({
      where: {
        tenantId: config.tenantId,
        createdAt: { gte: config.startDate, lte: config.endDate },
      },
    });

    return {
      period: {
        start: config.startDate,
        end: config.endDate,
      },
      overview: {
        totalClients: metrics.total,
        activeClients: metrics.active,
        newClients: newClients.length,
        churnRate: metrics.churnRate,
      },
      byStatus: metrics.byStatus,
      topClients: metrics.topClients,
      recentClients: newClients.map((c) => ({
        id: c.id,
        name: c.name,
        email: c.email,
        createdAt: c.createdAt,
      })),
    };
  }

  // ============================================================================
  // Project Report
  // ============================================================================

  private async generateProjectReport(config: ReportConfig): Promise<Record<string, unknown>> {
    const metrics = await this.analytics.getProjectMetrics();

    const projects = await prisma.project.findMany({
      where: {
        tenantId: config.tenantId,
        createdAt: { gte: config.startDate, lte: config.endDate },
      },
      include: {
        _count: { select: { tasks: true } },
      },
    });

    return {
      period: {
        start: config.startDate,
        end: config.endDate,
      },
      overview: {
        totalProjects: metrics.total,
        activeProjects: metrics.active,
        completedProjects: metrics.completed,
        avgCompletionTime: metrics.avgCompletionTime,
      },
      byType: metrics.byType,
      byStatus: metrics.byStatus,
      topProjects: metrics.topProjects,
      recentProjects: projects.map((p) => ({
        id: p.id,
        name: p.name,
        type: p.type,
        status: p.status,
        progress: p.progress,
        taskCount: p._count.tasks,
        createdAt: p.createdAt,
      })),
    };
  }

  // ============================================================================
  // Demand Report
  // ============================================================================

  private async generateDemandReport(config: ReportConfig): Promise<Record<string, unknown>> {
    const metrics = await this.analytics.getDemandMetrics();

    const demands = await prisma.demand.findMany({
      where: {
        tenantId: config.tenantId,
        createdAt: { gte: config.startDate, lte: config.endDate },
      },
      orderBy: { valueScore: 'desc' },
      take: 20,
    });

    return {
      period: {
        start: config.startDate,
        end: config.endDate,
      },
      overview: {
        totalDemands: metrics.total,
        qualifiedDemands: metrics.qualified,
        convertedDemands: metrics.converted,
        conversionRate: metrics.conversionRate,
        avgValueScore: metrics.avgValueScore,
      },
      bySource: metrics.bySource,
      byUrgency: metrics.byUrgency,
      topDemands: demands.map((d) => ({
        id: d.id,
        title: d.title,
        source: d.source,
        valueScore: d.valueScore,
        status: d.status,
        createdAt: d.createdAt,
      })),
    };
  }

  // ============================================================================
  // Performance Report
  // ============================================================================

  private async generatePerformanceReport(config: ReportConfig): Promise<Record<string, unknown>> {
    const aiMetrics = await this.analytics.getAIPerformanceMetrics();

    const runs = await prisma.agentRun.findMany({
      where: {
        tenantId: config.tenantId,
        createdAt: { gte: config.startDate, lte: config.endDate },
      },
    });

    // Calculate daily success rates
    const dailyStats = this.calculateDailyStats(runs, config.startDate, config.endDate);

    return {
      period: {
        start: config.startDate,
        end: config.endDate,
      },
      overview: {
        totalRuns: aiMetrics.totalRuns,
        successRate: aiMetrics.successRate,
        totalTokens: aiMetrics.totalTokens,
        totalCost: aiMetrics.totalCost,
      },
      byAgent: aiMetrics.byAgent,
      dailyStats,
      recentRuns: runs
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 20)
        .map((r) => ({
          id: r.id,
          type: r.agentType,
          status: r.status,
          duration: r.durationMs,
          tokens: r.tokensUsed,
          cost: Number(r.costUsd),
          createdAt: r.createdAt,
        })),
    };
  }

  // ============================================================================
  // Helpers
  // ============================================================================

  private calculateSummary(data: Record<string, unknown>): {
    total: number;
    change: number;
    changePercent: number;
  } {
    const overview = data.overview as any;
    if (!overview) {
      return { total: 0, change: 0, changePercent: 0 };
    }

    const total = Object.values(overview)
      .filter((v) => typeof v === 'number')
      .reduce((sum, v) => sum + (v as number), 0);

    return {
      total,
      change: 0, // Would compare with previous period
      changePercent: 0,
    };
  }

  private calculateDailyStats(
    runs: any[],
    startDate: Date,
    endDate: Date,
  ): Array<{ date: string; count: number; successRate: number }> {
    const stats: Array<{ date: string; count: number; successRate: number }> = [];
    const current = new Date(startDate);

    while (current <= endDate) {
      const dayStart = new Date(current);
      dayStart.setHours(0, 0, 0, 0);

      const dayEnd = new Date(current);
      dayEnd.setHours(23, 59, 59, 999);

      const dayRuns = runs.filter((r) => {
        const runDate = new Date(r.createdAt);
        return runDate >= dayStart && runDate <= dayEnd;
      });

      const successful = dayRuns.filter((r) => r.status === 'COMPLETED').length;

      stats.push({
        date: current.toISOString().split('T')[0],
        count: dayRuns.length,
        successRate: dayRuns.length > 0 ? (successful / dayRuns.length) * 100 : 0,
      });

      current.setDate(current.getDate() + 1);
    }

    return stats;
  }

  // ============================================================================
  // Export
  // ============================================================================

  async exportToCSV(data: Record<string, unknown>): Promise<string> {
    // Would implement CSV export
    return JSON.stringify(data);
  }

  async exportToPDF(data: Record<string, unknown>): Promise<Buffer> {
    // Would implement PDF export using puppeteer or similar
    return Buffer.from(JSON.stringify(data));
  }
}
