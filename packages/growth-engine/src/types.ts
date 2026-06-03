import { SocialPlatform, ContentStatus } from '@prisma/client';

export interface SEOConfig {
  tenantId: string;
  keywords: string[];
  targetAudience: string;
  industry: string;
}

export interface ContentPlan {
  id: string;
  title: string;
  type: 'blog' | 'landing-page' | 'case-study' | 'documentation';
  targetKeywords: string[];
  publishDate: Date;
  status: ContentStatus;
}

export interface AnalyticsMetrics {
  pageViews: number;
  uniqueVisitors: number;
  conversionRate: number;
  bounceRate: number;
  avgTimeOnPage: number;
  topPages: Array<{ path: string; views: number }>;
  trafficSources: Record<string, number>;
}

export interface SocialPostConfig {
  platform: SocialPlatform;
  content: string;
  mediaUrls?: string[];
  scheduledAt?: Date;
}

export interface SEOPageConfig {
  title: string;
  slug: string;
  type: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  content?: string;
}
