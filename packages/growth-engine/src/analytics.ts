import { prisma } from '@autocash/database';
import { logger } from '@autocash/core';
import { AnalyticsMetrics } from './types';

export class AnalyticsTracker {
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
  }

  async getMetrics(tenantId: string): Promise<AnalyticsMetrics> {
    // In production, this would query analytics data from a data warehouse
    // For now, return mock data based on database records

    const [pageViews, contentPages, socialPosts] = await Promise.all([
      prisma.contentPage.aggregate({
        where: { tenantId },
        _sum: { views: true, conversions: true },
      }),
      prisma.contentPage.count({ where: { tenantId } }),
      prisma.socialPost.aggregate({
        where: { tenantId },
        _sum: { impressions: true, engagement: true, clicks: true },
      }),
    ]);

    const totalViews = pageViews._sum.views || 0;
    const totalConversions = pageViews._sum.conversions || 0;

    return {
      pageViews: totalViews,
      uniqueVisitors: Math.floor(totalViews * 0.7), // Rough estimate
      conversionRate: totalViews > 0 ? (totalConversions / totalViews) * 100 : 0,
      bounceRate: 45, // Mock data
      avgTimeOnPage: 180, // 3 minutes mock
      topPages: [
        { path: '/', views: Math.floor(totalViews * 0.3) },
        { path: '/pricing', views: Math.floor(totalViews * 0.2) },
        { path: '/features', views: Math.floor(totalViews * 0.15) },
      ],
      trafficSources: {
        organic: 45,
        direct: 25,
        social: 15,
        referral: 10,
        paid: 5,
      },
    };
  }

  async trackConversion(pagePath: string, conversionType: string): Promise<void> {
    // Track conversion event
    await prisma.activity.create({
      data: {
        tenantId: this.tenantId,
        action: 'CONVERSION',
        entityType: 'page',
        description: `Conversion on ${pagePath}: ${conversionType}`,
        metadata: {
          pagePath,
          conversionType,
          timestamp: new Date().toISOString(),
        },
      },
    });

    logger.info('Conversion tracked', { pagePath, conversionType });
  }

  async trackPageView(pagePath: string): Promise<void> {
    // Update page views count
    await prisma.contentPage.updateMany({
      where: {
        tenantId: this.tenantId,
        slug: pagePath,
      },
      data: {
        views: { increment: 1 },
      },
    });
  }

  async getTopContent(tenantId: string): Promise<any[]> {
    return prisma.contentPage.findMany({
      where: { tenantId },
      orderBy: { views: 'desc' },
      take: 10,
      select: {
        id: true,
        title: true,
        slug: true,
        views: true,
        conversions: true,
        type: true,
      },
    });
  }

  async getRecentActivity(tenantId: string): Promise<any[]> {
    return prisma.activity.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  async getContentPerformance(): Promise<{
    totalPages: number;
    totalViews: number;
    totalConversions: number;
    avgViewsPerPage: number;
    topPerforming: any[];
  }> {
    const pages = await prisma.contentPage.findMany({
      where: { tenantId: this.tenantId },
    });

    const totalViews = pages.reduce((sum, p) => sum + (p.views || 0), 0);
    const totalConversions = pages.reduce((sum, p) => sum + (p.conversions || 0), 0);

    const topPerforming = pages
      .sort((a, b) => (b.views || 0) - (a.views || 0))
      .slice(0, 5)
      .map((p) => ({
        title: p.title,
        views: p.views,
        conversions: p.conversions,
        conversionRate: p.views > 0 ? ((p.conversions || 0) / p.views) * 100 : 0,
      }));

    return {
      totalPages: pages.length,
      totalViews,
      totalConversions,
      avgViewsPerPage: pages.length > 0 ? totalViews / pages.length : 0,
      topPerforming,
    };
  }
}
