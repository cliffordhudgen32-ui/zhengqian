import { prisma, ContentStatus, PostStatus } from '@autocash/database';
import { AgentOrchestrator } from '@autocash/ai';
import { logger } from '@autocash/core';
import { SEOGenerator } from './seo';
import { ContentScheduler } from './scheduler';
import { AnalyticsTracker } from './analytics';
import { SEOConfig, AnalyticsMetrics } from './types';

export class GrowthEngine {
  private orchestrator: AgentOrchestrator;
  private seoGenerator: SEOGenerator;
  private contentScheduler: ContentScheduler;
  private analyticsTracker: AnalyticsTracker;
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
    this.orchestrator = new AgentOrchestrator();
    this.seoGenerator = new SEOGenerator(tenantId);
    this.contentScheduler = new ContentScheduler(tenantId);
    this.analyticsTracker = new AnalyticsTracker(tenantId);
  }

  // ============================================================================
  // SEO Content Generation
  // ============================================================================

  async generateSEOContent(config: SEOConfig): Promise<string> {
    const pageId = await this.seoGenerator.generateLandingPage(config);
    logger.info('SEO content generated', { pageId, keywords: config.keywords });
    return pageId;
  }

  async generateProgrammaticSEO(keywords: string[]): Promise<string[]> {
    const pageIds: string[] = [];

    for (const keyword of keywords) {
      try {
        const pageId = await this.seoGenerator.generateProgrammaticPage(keyword);
        pageIds.push(pageId);
      } catch (error) {
        logger.error({ keyword, error }, 'Failed to generate programmatic SEO page');
      }
    }

    return pageIds;
  }

  // ============================================================================
  // Social Media
  // ============================================================================

  async scheduleSocialPost(post: {
    platform: any;
    content: string;
    mediaUrls?: string[];
    scheduledAt?: Date;
  }): Promise<string> {
    const postId = await this.contentScheduler.schedulePost(post);
    logger.info('Social post scheduled', { postId, platform: post.platform });
    return postId;
  }

  async generateSocialContent(topic: string, platforms: any[]): Promise<any[]> {
    const posts = await this.contentScheduler.generateContentForPlatforms(topic, platforms);
    logger.info('Social content generated', { topic, postCount: posts.length });
    return posts;
  }

  async getUpcomingPosts(): Promise<any[]> {
    return this.contentScheduler.getUpcomingPosts(this.tenantId);
  }

  // ============================================================================
  // Analytics
  // ============================================================================

  async getAnalytics(): Promise<AnalyticsMetrics> {
    return this.analyticsTracker.getMetrics(this.tenantId);
  }

  async trackConversion(pagePath: string, conversionType: string): Promise<void> {
    await this.analyticsTracker.trackConversion(pagePath, conversionType);
  }

  // ============================================================================
  // Growth Campaigns
  // ============================================================================

  async createGrowthCampaign(config: {
    name: string;
    type: string;
    targetAudience: string;
    channels: string[];
    budget?: number;
  }): Promise<string> {
    const campaign = await prisma.workflow.create({
      data: {
        tenantId: this.tenantId,
        name: config.name,
        description: `Growth campaign: ${config.type}`,
        trigger: {
          type: 'campaign',
          channels: config.channels,
        },
        steps: [
          {
            type: 'content_generation',
            config: { topic: config.name, audience: config.targetAudience },
          },
          {
            type: 'distribution',
            config: { channels: config.channels },
          },
          {
            type: 'tracking',
            config: { metrics: ['views', 'clicks', 'conversions'] },
          },
        ],
        status: 'ACTIVE',
      },
    });

    logger.info('Growth campaign created', { campaignId: campaign.id, name: config.name });
    return campaign.id;
  }

  async getCampaignMetrics(campaignId: string): Promise<any> {
    const runs = await prisma.agentRun.findMany({
      where: {
        tenantId: this.tenantId,
        workflowId: campaignId,
      },
    });

    return {
      totalRuns: runs.length,
      successfulRuns: runs.filter((r) => r.status === 'COMPLETED').length,
      failedRuns: runs.filter((r) => r.status === 'FAILED').length,
      totalTokensUsed: runs.reduce((sum, r) => sum + r.tokensUsed, 0),
      totalCost: runs.reduce((sum, r) => sum + Number(r.costUsd), 0),
    };
  }

  // ============================================================================
  // Newsletter
  // ============================================================================

  async createNewsletter(config: {
    subject: string;
    content: string;
    segment?: string;
  }): Promise<string> {
    // In production, this would integrate with an email service
    logger.info('Newsletter created', { subject: config.subject });
    return `newsletter-${Date.now()}`;
  }

  async sendNewsletter(newsletterId: string): Promise<void> {
    logger.info('Newsletter sent', { newsletterId });
  }

  // ============================================================================
  // Analytics Dashboard
  // ============================================================================

  async getDashboardData(): Promise<{
    overview: AnalyticsMetrics;
    topContent: any[];
    recentActivity: any[];
    growthTrend: Array<{ date: string; value: number }>;
  }> {
    const [overview, topContent, recentActivity] = await Promise.all([
      this.getAnalytics(),
      this.analyticsTracker.getTopContent(this.tenantId),
      this.analyticsTracker.getRecentActivity(this.tenantId),
    ]);

    // Generate mock growth trend
    const growthTrend = Array.from({ length: 30 }, (_, i) => ({
      date: new Date(Date.now() - (29 - i) * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      value: Math.floor(Math.random() * 100) + 50,
    }));

    return {
      overview,
      topContent,
      recentActivity,
      growthTrend,
    };
  }
}
