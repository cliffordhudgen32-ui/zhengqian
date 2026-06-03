import { v4 as uuid } from 'uuid';
import { prisma } from '@autocash/database';
import { AgentOrchestrator } from '@autocash/ai';
import { logger } from '@autocash/core';
import { SEOConfig } from './types';

export class SEOGenerator {
  private orchestrator: AgentOrchestrator;
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
    this.orchestrator = new AgentOrchestrator();
  }

  async generateLandingPage(config: SEOConfig): Promise<string> {
    const result = await this.orchestrator.executeTask('growth-agent', {
      id: `seo-${uuid()}`,
      type: 'generate-seo-page',
      input: {
        topic: config.keywords[0],
        primaryKeyword: config.keywords[0],
        secondaryKeywords: config.keywords.slice(1).join(', '),
        audience: config.targetAudience,
        industry: config.industry,
        contentType: 'landing-page',
        wordCount: '1000-1500',
      },
    });

    if (result.status === 'error') {
      throw new Error(`Failed to generate SEO content: ${result.error}`);
    }

    const output = result.output as any;
    const slug = this.generateSlug(config.keywords[0]);

    const page = await prisma.contentPage.create({
      data: {
        tenantId: this.tenantId,
        title: output.title || config.keywords[0],
        slug,
        content: output.content || '',
        excerpt: output.excerpt,
        type: 'LANDING_PAGE',
        status: 'PUBLISHED',
        metaTitle: output.title,
        metaDescription: output.metaDescription,
        keywords: config.keywords,
        publishedAt: new Date(),
      },
    });

    logger.info('Landing page generated', { pageId: page.id, slug });
    return page.id;
  }

  async generateProgrammaticPage(keyword: string): Promise<string> {
    const result = await this.orchestrator.executeTask('growth-agent', {
      id: `prog-seo-${uuid()}`,
      type: 'generate-programmatic-seo',
      input: {
        topic: keyword,
        primaryKeyword: keyword,
        contentType: 'landing-page',
        wordCount: '500-800',
      },
    });

    if (result.status === 'error') {
      throw new Error(`Failed to generate programmatic page: ${result.error}`);
    }

    const output = result.output as any;
    const slug = this.generateSlug(keyword);

    const page = await prisma.contentPage.create({
      data: {
        tenantId: this.tenantId,
        title: output.title || keyword,
        slug,
        content: output.content || '',
        excerpt: output.excerpt,
        type: 'LANDING_PAGE',
        status: 'PUBLISHED',
        metaTitle: output.title,
        metaDescription: output.metaDescription,
        keywords: [keyword],
        publishedAt: new Date(),
      },
    });

    return page.id;
  }

  async generateBlogPost(config: {
    topic: string;
    keywords: string[];
    targetAudience: string;
  }): Promise<string> {
    const result = await this.orchestrator.executeTask('content-writer', {
      id: `blog-${uuid()}`,
      type: 'generate-blog-post',
      input: {
        topic: config.topic,
        primaryKeyword: config.keywords[0],
        secondaryKeywords: config.keywords.slice(1).join(', '),
        audience: config.targetAudience,
        contentType: 'blog-post',
        wordCount: '1500-2000',
      },
    });

    if (result.status === 'error') {
      throw new Error(`Failed to generate blog post: ${result.error}`);
    }

    const output = result.output as any;
    const slug = this.generateSlug(config.topic);

    const page = await prisma.contentPage.create({
      data: {
        tenantId: this.tenantId,
        title: output.title || config.topic,
        slug,
        content: output.content || '',
        excerpt: output.excerpt,
        type: 'BLOG_POST',
        status: 'DRAFT',
        metaTitle: output.title,
        metaDescription: output.metaDescription,
        keywords: config.keywords,
      },
    });

    return page.id;
  }

  private generateSlug(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .substring(0, 100);
  }

  async getPageSEOData(pageId: string): Promise<{
    score: number;
    recommendations: string[];
  }> {
    const page = await prisma.contentPage.findUnique({
      where: { id: pageId },
    });

    if (!page) {
      throw new Error('Page not found');
    }

    // Simple SEO scoring
    let score = 0;
    const recommendations: string[] = [];

    if (page.metaTitle) score += 20;
    else recommendations.push('Add meta title');

    if (page.metaDescription) score += 20;
    else recommendations.push('Add meta description');

    if (page.keywords?.length) score += 20;
    else recommendations.push('Add target keywords');

    if (page.content.length > 300) score += 20;
    else recommendations.push('Content too short, add more content');

    if (page.content.includes('#')) score += 20;
    else recommendations.push('Add headings for better structure');

    return { score, recommendations };
  }
}
