import { prisma } from '@autocash/database';
import { logger } from '@autocash/core';
import { LeadScore, LeadScoreFactor } from './types';

export class LeadScorer {
  private weights: Record<string, number> = {
    engagement: 0.3,
    recency: 0.25,
    budget: 0.2,
    fit: 0.15,
    intent: 0.1,
  };

  async scoreClient(clientId: string): Promise<LeadScore> {
    const client = await prisma.client.findUnique({
      where: { id: clientId },
      include: {
        conversations: {
          include: { messages: true },
        },
        projects: true,
        invoices: true,
      },
    });

    if (!client) {
      throw new Error('Client not found');
    }

    const factors: LeadScoreFactor[] = [];

    // Engagement score
    const engagementScore = this.calculateEngagement(client);
    factors.push({
      factor: 'engagement',
      weight: this.weights.engagement,
      value: engagementScore,
      contribution: engagementScore * this.weights.engagement,
    });

    // Recency score
    const recencyScore = this.calculateRecency(client);
    factors.push({
      factor: 'recency',
      weight: this.weights.recency,
      value: recencyScore,
      contribution: recencyScore * this.weights.recency,
    });

    // Budget score
    const budgetScore = this.calculateBudget(client);
    factors.push({
      factor: 'budget',
      weight: this.weights.budget,
      value: budgetScore,
      contribution: budgetScore * this.weights.budget,
    });

    // Fit score
    const fitScore = this.calculateFit(client);
    factors.push({
      factor: 'fit',
      weight: this.weights.fit,
      value: fitScore,
      contribution: fitScore * this.weights.fit,
    });

    // Intent score
    const intentScore = this.calculateIntent(client);
    factors.push({
      factor: 'intent',
      weight: this.weights.intent,
      value: intentScore,
      contribution: intentScore * this.weights.intent,
    });

    // Calculate total score
    const totalScore = factors.reduce((sum, f) => sum + f.contribution, 0);

    // Generate recommendations
    const recommendations = this.generateRecommendations(factors);

    // Determine next action
    const nextAction = this.determineNextAction(totalScore, factors);

    return {
      clientId,
      score: Math.round(totalScore * 100),
      factors,
      recommendations,
      nextAction,
    };
  }

  private calculateEngagement(client: any): number {
    let score = 0;

    // Number of conversations
    const conversationCount = client.conversations?.length || 0;
    score += Math.min(conversationCount * 10, 40);

    // Total messages
    const messageCount = client.conversations?.reduce(
      (sum: number, c: any) => sum + (c.messages?.length || 0),
      0,
    ) || 0;
    score += Math.min(messageCount * 2, 30);

    // Has projects
    if (client.projects?.length > 0) {
      score += 30;
    }

    return Math.min(score / 100, 1);
  }

  private calculateRecency(client: any): number {
    const lastContact = client.conversations?.[0]?.updatedAt || client.updatedAt;
    if (!lastContact) return 0;

    const daysSinceContact = Math.floor(
      (Date.now() - new Date(lastContact).getTime()) / (1000 * 60 * 60 * 24),
    );

    if (daysSinceContact <= 1) return 1;
    if (daysSinceContact <= 7) return 0.8;
    if (daysSinceContact <= 30) return 0.5;
    if (daysSinceContact <= 90) return 0.3;
    return 0.1;
  }

  private calculateBudget(client: any): number {
    // Check invoices for historical spending
    const totalSpent = client.invoices?.reduce(
      (sum: number, inv: any) => sum + (parseFloat(inv.total) || 0),
      0,
    ) || 0;

    if (totalSpent >= 10000) return 1;
    if (totalSpent >= 5000) return 0.8;
    if (totalSpent >= 1000) return 0.6;
    if (totalSpent > 0) return 0.4;

    // Check budget from profile
    const budget = client.budget as any;
    if (budget?.max >= 10000) return 0.7;
    if (budget?.max >= 5000) return 0.5;
    if (budget?.max >= 1000) return 0.3;

    return 0.2; // Unknown budget
  }

  private calculateFit(client: any): number {
    let score = 0.5; // Base score

    // Industry fit
    const highValueIndustries = ['technology', 'finance', 'healthcare', 'ecommerce'];
    if (client.industry && highValueIndustries.includes(client.industry.toLowerCase())) {
      score += 0.2;
    }

    // Company size
    const highValueSizes = ['enterprise', 'mid-market', '100+', '50+'];
    if (client.companySize && highValueSizes.includes(client.companySize.toLowerCase())) {
      score += 0.15;
    }

    // Has website
    if (client.website) {
      score += 0.1;
    }

    return Math.min(score, 1);
  }

  private calculateIntent(client: any): number {
    let score = 0.3; // Base score

    // Check for explicit signals in notes or messages
    const text = `${client.notes || ''} ${client.aiProfile || ''}`.toLowerCase();

    if (text.includes('urgent') || text.includes('asap')) score += 0.3;
    if (text.includes('budget') || text.includes('price')) score += 0.2;
    if (text.includes('timeline') || text.includes('deadline')) score += 0.2;

    return Math.min(score, 1);
  }

  private generateRecommendations(factors: LeadScoreFactor[]): string[] {
    const recommendations: string[] = [];

    const engagement = factors.find((f) => f.factor === 'engagement');
    if (engagement && engagement.value < 0.3) {
      recommendations.push('Increase engagement through personalized outreach');
    }

    const recency = factors.find((f) => f.factor === 'recency');
    if (recency && recency.value < 0.3) {
      recommendations.push('Schedule a follow-up to re-engage');
    }

    const budget = factors.find((f) => f.factor === 'budget');
    if (budget && budget.value < 0.3) {
      recommendations.push('Qualify budget during next conversation');
    }

    const fit = factors.find((f) => f.factor === 'fit');
    if (fit && fit.value < 0.3) {
      recommendations.push('Consider if this lead matches your ideal customer profile');
    }

    return recommendations;
  }

  private determineNextAction(score: number, factors: LeadScoreFactor[]): string {
    if (score >= 0.8) return 'Schedule a sales call immediately';
    if (score >= 0.6) return 'Send a personalized proposal';
    if (score >= 0.4) return 'Send a case study or relevant content';
    if (score >= 0.2) return 'Add to nurture campaign';
    return 'Continue monitoring';
  }
}
