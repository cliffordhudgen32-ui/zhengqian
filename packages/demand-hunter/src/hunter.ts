import { v4 as uuid } from 'uuid';
import { prisma, DemandSource, DemandStatus } from '@autocash/database';
import { AgentOrchestrator } from '@autocash/ai';
import { logger } from '@autocash/core';
import { ScraperFactory } from './scrapers';
import { DemandAnalyzer } from './analyzer';
import { HunterConfig, ScrapedDemand, AnalyzedDemand } from './types';

// ============================================================================
// Demand Hunter Service
// ============================================================================

export class DemandHunter {
  private orchestrator: AgentOrchestrator;
  private analyzer: DemandAnalyzer;
  private config: HunterConfig;
  private isRunning: boolean = false;
  private intervals: Map<string, NodeJS.Timeout> = new Map();

  constructor(config: HunterConfig) {
    this.orchestrator = new AgentOrchestrator();
    this.analyzer = new DemandAnalyzer(this.orchestrator);
    this.config = config;
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn('DemandHunter is already running');
      return;
    }

    this.isRunning = true;
    logger.info('Starting DemandHunter', { tenantId: this.config.tenantId });

    // Start each enabled scraper
    for (const scraperConfig of this.config.scrapers) {
      if (scraperConfig.enabled) {
        this.startScraper(scraperConfig);
      }
    }
  }

  async stop(): Promise<void> {
    this.isRunning = false;
    for (const [source, interval] of this.intervals) {
      clearInterval(interval);
      logger.info(`Stopped scraper for ${source}`);
    }
    this.intervals.clear();
    logger.info('DemandHunter stopped');
  }

  private startScraper(scraperConfig: HunterConfig['scrapers'][0]): void {
    const scrape = async () => {
      try {
        await this.scrapeAndAnalyze(scraperConfig.source, scraperConfig.keywords);
      } catch (error) {
        logger.error({ source: scraperConfig.source, error }, 'Scraping failed');
      }
    };

    // Run immediately
    scrape();

    // Then schedule
    const interval = setInterval(scrape, scraperConfig.interval);
    this.intervals.set(scraperConfig.source, interval);
    logger.info(`Started scraper for ${scraperConfig.source}`, {
      interval: scraperConfig.interval,
    });
  }

  async scrapeAndAnalyze(
    source: DemandSource,
    keywords: string[],
  ): Promise<AnalyzedDemand[]> {
    logger.info(`Scraping ${source}`, { keywords });

    // Create scraper
    const scraper = ScraperFactory.create(source);

    // Scrape demands
    const scrapedDemands = await scraper.scrape(keywords);
    logger.info(`Found ${scrapedDemands.length} demands from ${source}`);

    // Analyze each demand
    const analyzedDemands: AnalyzedDemand[] = [];

    for (const demand of scrapedDemands) {
      try {
        // Check if already exists
        const existing = await prisma.demand.findUnique({
          where: {
            tenantId_source_sourceId: {
              tenantId: this.config.tenantId,
              source: source,
              sourceId: demand.sourceId,
            },
          },
        });

        if (existing) {
          logger.debug(`Demand already exists: ${demand.sourceId}`);
          continue;
        }

        // Analyze with AI
        const analyzed = await this.analyzer.analyze(demand);

        // Filter by minimum score
        if (analyzed.valueScore >= this.config.minValueScore) {
          analyzedDemands.push(analyzed);

          // Save to database
          await this.saveDemand(analyzed);
        }
      } catch (error) {
        logger.error({ sourceId: demand.sourceId, error }, 'Failed to analyze demand');
      }
    }

    logger.info(`Analyzed ${analyzedDemands.length} high-value demands from ${source}`);
    return analyzedDemands;
  }

  private async saveDemand(demand: AnalyzedDemand): Promise<void> {
    await prisma.demand.create({
      data: {
        tenantId: this.config.tenantId,
        source: demand.source,
        sourceUrl: demand.sourceUrl,
        sourceId: demand.sourceId,
        title: demand.title,
        description: demand.description,
        rawContent: demand.rawContent,
        category: demand.category,
        tags: demand.tags || [],
        sentiment: demand.sentiment,
        urgency: demand.urgency,
        valueScore: demand.valueScore,
        competitionScore: demand.competitionScore,
        fitScore: demand.fitScore,
        estimatedBudgetMin: demand.estimatedBudget?.min,
        estimatedBudgetMax: demand.estimatedBudget?.max,
        currency: demand.estimatedBudget?.currency || 'USD',
        location: demand.location,
        companySize: demand.companySize,
        industry: demand.industry,
        aiAnalysis: demand.aiAnalysis as any,
        aiSummary: demand.aiAnalysis?.summary,
        status: DemandStatus.QUALIFIED,
      },
    });

    logger.info(`Saved demand: ${demand.title}`, {
      valueScore: demand.valueScore,
      urgency: demand.urgency,
    });
  }

  async getDemands(filters?: {
    status?: DemandStatus;
    minValueScore?: number;
    source?: DemandSource;
    limit?: number;
    offset?: number;
  }): Promise<any[]> {
    const where: any = {
      tenantId: this.config.tenantId,
    };

    if (filters?.status) {
      where.status = filters.status;
    }

    if (filters?.minValueScore) {
      where.valueScore = { gte: filters.minValueScore };
    }

    if (filters?.source) {
      where.source = filters.source;
    }

    return prisma.demand.findMany({
      where,
      orderBy: { valueScore: 'desc' },
      take: filters?.limit || 50,
      skip: filters?.offset || 0,
    });
  }

  async getStats(): Promise<{
    total: number;
    qualified: number;
    contacted: number;
    converted: number;
    avgValueScore: number;
  }> {
    const [total, qualified, contacted, converted, avgResult] = await Promise.all([
      prisma.demand.count({ where: { tenantId: this.config.tenantId } }),
      prisma.demand.count({
        where: { tenantId: this.config.tenantId, status: 'QUALIFIED' },
      }),
      prisma.demand.count({
        where: { tenantId: this.config.tenantId, status: 'CONTACTED' },
      }),
      prisma.demand.count({
        where: { tenantId: this.config.tenantId, status: 'CONVERTED' },
      }),
      prisma.demand.aggregate({
        where: { tenantId: this.config.tenantId },
        _avg: { valueScore: true },
      }),
    ]);

    return {
      total,
      qualified,
      contacted,
      converted,
      avgValueScore: avgResult._avg.valueScore || 0,
    };
  }
}
