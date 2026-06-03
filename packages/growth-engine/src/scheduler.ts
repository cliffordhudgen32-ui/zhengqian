import { prisma, SocialPlatform, PostStatus } from '@autocash/database';
import { AgentOrchestrator } from '@autocash/ai';
import { logger } from '@autocash/core';

export class ContentScheduler {
  private orchestrator: AgentOrchestrator;
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
    this.orchestrator = new AgentOrchestrator();
  }

  async schedulePost(post: {
    platform: SocialPlatform;
    content: string;
    mediaUrls?: string[];
    scheduledAt?: Date;
  }): Promise<string> {
    const socialPost = await prisma.socialPost.create({
      data: {
        tenantId: this.tenantId,
        platform: post.platform,
        content: post.content,
        mediaUrls: post.mediaUrls || [],
        status: post.scheduledAt ? PostStatus.SCHEDULED : PostStatus.DRAFT,
        scheduledAt: post.scheduledAt,
      },
    });

    return socialPost.id;
  }

  async generateContentForPlatforms(
    topic: string,
    platforms: SocialPlatform[],
  ): Promise<any[]> {
    const posts = [];

    for (const platform of platforms) {
      const result = await this.orchestrator.executeTask('growth-agent', {
        id: `social-${platform}-${Date.now()}`,
        type: 'generate-social-content',
        input: {
          topic,
          platform,
          tone: 'professional',
        },
      });

      if (result.status === 'success') {
        const output = result.output as any;
        posts.push({
          platform,
          content: output.content || output.text,
          mediaUrls: output.mediaUrls,
        });
      }
    }

    return posts;
  }

  async getUpcomingPosts(tenantId: string): Promise<any[]> {
    return prisma.socialPost.findMany({
      where: {
        tenantId,
        status: PostStatus.SCHEDULED,
        scheduledAt: { gte: new Date() },
      },
      orderBy: { scheduledAt: 'asc' },
      take: 20,
    });
  }

  async getPostStats(): Promise<{
    total: number;
    published: number;
    scheduled: number;
    draft: number;
    totalEngagement: number;
  }> {
    const [total, published, scheduled, draft] = await Promise.all([
      prisma.socialPost.count({ where: { tenantId: this.tenantId } }),
      prisma.socialPost.count({
        where: { tenantId: this.tenantId, status: PostStatus.PUBLISHED },
      }),
      prisma.socialPost.count({
        where: { tenantId: this.tenantId, status: PostStatus.SCHEDULED },
      }),
      prisma.socialPost.count({
        where: { tenantId: this.tenantId, status: PostStatus.DRAFT },
      }),
    ]);

    const engagement = await prisma.socialPost.aggregate({
      where: { tenantId: this.tenantId, status: PostStatus.PUBLISHED },
      _sum: { impressions: true, clicks: true },
    });

    return {
      total,
      published,
      scheduled,
      draft,
      totalEngagement:
        (engagement._sum.impressions || 0) + (engagement._sum.clicks || 0),
    };
  }
}
