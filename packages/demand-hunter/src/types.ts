import { DemandSource as PrismaDemandSource, DemandUrgency, DemandStatus } from '@prisma/client';

export type { PrismaDemandSource as DemandSource };

export interface ScrapedDemand {
  source: PrismaDemandSource;
  sourceUrl: string;
  sourceId: string;
  title: string;
  description: string;
  rawContent?: string;
  category?: string;
  tags?: string[];
  location?: string;
  companySize?: string;
  industry?: string;
  estimatedBudget?: {
    min?: number;
    max?: number;
    currency: string;
  };
  metadata?: Record<string, unknown>;
}

export interface AnalyzedDemand extends ScrapedDemand {
  sentiment?: number;
  urgency: DemandUrgency;
  valueScore: number;
  competitionScore: number;
  fitScore: number;
  aiAnalysis?: {
    summary: string;
    opportunities: string[];
    risks: string[];
    recommendations: string[];
  };
}

export interface ScraperConfig {
  source: PrismaDemandSource;
  enabled: boolean;
  interval: number; // ms
  maxResults: number;
  keywords: string[];
  filters?: Record<string, unknown>;
}

export interface HunterConfig {
  tenantId: string;
  scrapers: ScraperConfig[];
  autoAnalyze: boolean;
  autoContact: boolean;
  minValueScore: number;
  maxConcurrent: number;
}
