import { AgentOrchestrator } from '@autocash/ai';
import { logger } from '@autocash/core';
import { ScrapedDemand, AnalyzedDemand } from './types';

export class DemandAnalyzer {
  private orchestrator: AgentOrchestrator;

  constructor(orchestrator: AgentOrchestrator) {
    this.orchestrator = orchestrator;
  }

  async analyze(demand: ScrapedDemand): Promise<AnalyzedDemand> {
    logger.info(`Analyzing demand: ${demand.title}`);

    try {
      const result = await this.orchestrator.executeTask('demand-hunter', {
        id: `demand-${demand.sourceId}`,
        type: 'analyze-demand',
        input: {
          title: demand.title,
          description: demand.description,
          source: demand.source,
          sourceUrl: demand.sourceUrl,
          category: demand.category,
          tags: demand.tags,
          location: demand.location,
          estimatedBudget: demand.estimatedBudget,
        },
        context: {
          rawContent: demand.rawContent,
          metadata: demand.metadata,
        },
      });

      if (result.status === 'error') {
        logger.error({ sourceId: demand.sourceId, error: result.error }, 'AI analysis failed');
        return this.createFallbackAnalysis(demand);
      }

      return this.mergeAnalysis(demand, result.output);
    } catch (error) {
      logger.error({ sourceId: demand.sourceId, error }, 'Analysis failed');
      return this.createFallbackAnalysis(demand);
    }
  }

  private mergeAnalysis(
    demand: ScrapedDemand,
    aiOutput: Record<string, unknown>,
  ): AnalyzedDemand {
    return {
      ...demand,
      sentiment: aiOutput.sentiment as number || 0.5,
      urgency: this.parseUrgency(aiOutput.urgency as string),
      valueScore: (aiOutput.score as number) || 50,
      competitionScore: (aiOutput.competitionScore as number) || 50,
      fitScore: (aiOutput.fitScore as number) || 50,
      aiAnalysis: {
        summary: (aiOutput.summary as string) || '',
        opportunities: (aiOutput.recommendations as string[]) || [],
        risks: (aiOutput.risks as string[]) || [],
        recommendations: (aiOutput.recommendations as string[]) || [],
      },
      estimatedBudget: aiOutput.estimatedBudget as any || demand.estimatedBudget,
    };
  }

  private createFallbackAnalysis(demand: ScrapedDemand): AnalyzedDemand {
    // Basic keyword-based scoring
    const keywords = ['urgent', 'asap', 'quickly', 'budget', 'deadline', 'need', 'help'];
    const text = `${demand.title} ${demand.description}`.toLowerCase();

    let score = 50;
    for (const keyword of keywords) {
      if (text.includes(keyword)) {
        score += 10;
      }
    }

    return {
      ...demand,
      sentiment: 0.5,
      urgency: 'MEDIUM',
      valueScore: Math.min(score, 100),
      competitionScore: 50,
      fitScore: 50,
      aiAnalysis: {
        summary: 'Fallback analysis - AI analysis unavailable',
        opportunities: [],
        risks: [],
        recommendations: ['Review manually'],
      },
    };
  }

  private parseUrgency(urgency?: string): 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' {
    const normalized = urgency?.toLowerCase() || 'medium';
    if (normalized.includes('critical') || normalized.includes('urgent')) return 'CRITICAL';
    if (normalized.includes('high')) return 'HIGH';
    if (normalized.includes('low')) return 'LOW';
    return 'MEDIUM';
  }

  async batchAnalyze(demands: ScrapedDemand[]): Promise<AnalyzedDemand[]> {
    const results: AnalyzedDemand[] = [];

    // Process in batches of 5
    const batchSize = 5;
    for (let i = 0; i < demands.length; i += batchSize) {
      const batch = demands.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map((demand) => this.analyze(demand)),
      );
      results.push(...batchResults);
    }

    return results;
  }
}
