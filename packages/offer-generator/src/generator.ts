import { v4 as uuid } from 'uuid';
import { prisma, OfferStatus, PricingModel } from '@autocash/database';
import { AgentOrchestrator } from '@autocash/ai';
import { logger } from '@autocash/core';
import { GeneratedOffer, ProposalConfig } from './types';
import { OfferTemplateEngine } from './templates';

export class OfferGenerator {
  private orchestrator: AgentOrchestrator;
  private templateEngine: OfferTemplateEngine;
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
    this.orchestrator = new AgentOrchestrator();
    this.templateEngine = new OfferTemplateEngine();
  }

  async generateOffer(params: {
    demandId?: string;
    title: string;
    description: string;
    budget?: { min: number; max: number; currency: string };
    requirements?: string[];
    templateId?: string;
  }): Promise<GeneratedOffer> {
    logger.info('Generating offer', { title: params.title });

    // Use template if provided
    if (params.templateId) {
      const template = this.templateEngine.getTemplate(params.templateId);
      if (template) {
        return this.generateFromTemplate(template, params);
      }
    }

    // Generate with AI
    const result = await this.orchestrator.executeTask('offer-generator', {
      id: `offer-${uuid()}`,
      type: 'generate-offer',
      input: {
        title: params.title,
        description: params.description,
        budgetRange: params.budget
          ? `$${params.budget.min} - $${params.budget.max}`
          : 'Not specified',
        requirements: params.requirements?.join('\n') || '',
      },
    });

    if (result.status === 'error') {
      throw new Error(`Failed to generate offer: ${result.error}`);
    }

    return this.parseOffer(result.output);
  }

  private parseOffer(output: Record<string, unknown>): GeneratedOffer {
    return {
      title: (output.title as string) || 'Untitled Offer',
      description: (output.description as string) || '',
      deliverables: (output.deliverables as any[]) || [],
      pricing: {
        base: (output.pricing as any)?.base || 0,
        discount: (output.pricing as any)?.discount || 0,
        final: (output.pricing as any)?.final || 0,
        currency: (output.pricing as any)?.currency || 'USD',
        model: ((output.pricing as any)?.model as any) || 'FIXED',
      },
      timeline: (output.timeline as string) || '2-4 weeks',
      valueProps: (output.valueProps as string[]) || [],
      risks: (output.risks as any[]) || [],
      nextSteps: (output.nextSteps as string[]) || [],
    };
  }

  private generateFromTemplate(
    template: any,
    params: {
      title: string;
      description: string;
      budget?: { min: number; max: number; currency: string };
    },
  ): GeneratedOffer {
    const basePrice = params.budget?.min || 1000;
    const multiplier = template.config.baseMultiplier;

    return {
      title: params.title,
      description: params.description,
      deliverables: template.config.deliverables,
      pricing: {
        base: basePrice * multiplier,
        discount: 0,
        final: basePrice * multiplier,
        currency: params.budget?.currency || 'USD',
        model: template.config.pricingModel as any,
      },
      timeline: `${template.config.timelineMultiplier * 2} weeks`,
      valueProps: [
        'Professional quality delivery',
        'Timely completion',
        'Clear communication',
        'Post-delivery support',
      ],
      risks: [],
      nextSteps: [
        'Review and approve this proposal',
        'Sign the agreement',
        'Provide project materials',
        'Schedule kickoff call',
      ],
    };
  }

  async saveOffer(
    offer: GeneratedOffer,
    demandId?: string,
  ): Promise<string> {
    const result = await prisma.offer.create({
      data: {
        tenantId: this.tenantId,
        demandId,
        title: offer.title,
        description: offer.description,
        deliverables: offer.deliverables as any,
        timeline: offer.timeline,
        pricing: offer.pricing as any,
        basePrice: offer.pricing.base,
        discount: offer.pricing.discount,
        finalPrice: offer.pricing.final,
        currency: offer.pricing.currency,
        pricingModel: offer.pricing.model as PricingModel,
        status: OfferStatus.DRAFT,
        variant: offer.variant || 'A',
      },
    });

    logger.info('Offer saved', { offerId: result.id });
    return result.id;
  }

  async updateOfferStatus(
    offerId: string,
    status: OfferStatus,
  ): Promise<void> {
    const updateData: any = { status };

    switch (status) {
      case OfferStatus.SENT:
        updateData.sentAt = new Date();
        break;
      case OfferStatus.VIEWED:
        updateData.viewedAt = new Date();
        break;
      case OfferStatus.ACCEPTED:
        updateData.acceptedAt = new Date();
        break;
      case OfferStatus.REJECTED:
        updateData.rejectedAt = new Date();
        break;
    }

    await prisma.offer.update({
      where: { id: offerId },
      data: updateData,
    });

    logger.info('Offer status updated', { offerId, status });
  }

  async getOffers(filters?: {
    status?: OfferStatus;
    limit?: number;
    offset?: number;
  }): Promise<any[]> {
    return prisma.offer.findMany({
      where: {
        tenantId: this.tenantId,
        ...(filters?.status && { status: filters.status }),
      },
      orderBy: { createdAt: 'desc' },
      take: filters?.limit || 50,
      skip: filters?.offset || 0,
    });
  }

  async getOfferStats(): Promise<{
    total: number;
    draft: number;
    sent: number;
    accepted: number;
    rejected: number;
    conversionRate: number;
    totalRevenue: number;
  }> {
    const [total, draft, sent, accepted, rejected] = await Promise.all([
      prisma.offer.count({ where: { tenantId: this.tenantId } }),
      prisma.offer.count({ where: { tenantId: this.tenantId, status: 'DRAFT' } }),
      prisma.offer.count({ where: { tenantId: this.tenantId, status: 'SENT' } }),
      prisma.offer.count({ where: { tenantId: this.tenantId, status: 'ACCEPTED' } }),
      prisma.offer.count({ where: { tenantId: this.tenantId, status: 'REJECTED' } }),
    ]);

    const revenue = await prisma.offer.aggregate({
      where: { tenantId: this.tenantId, status: 'ACCEPTED' },
      _sum: { finalPrice: true },
    });

    return {
      total,
      draft,
      sent,
      accepted,
      rejected,
      conversionRate: sent > 0 ? (accepted / sent) * 100 : 0,
      totalRevenue: Number(revenue._sum.finalPrice) || 0,
    };
  }

  async createABVariants(
    offer: GeneratedOffer,
    count: number = 2,
  ): Promise<GeneratedOffer[]> {
    const variants: GeneratedOffer[] = [offer];

    for (let i = 1; i < count; i++) {
      const variant = { ...offer };
      variant.title = `${offer.title} (Variant ${String.fromCharCode(65 + i)})`;
      variant.variant = String.fromCharCode(65 + i);

      // Modify pricing slightly
      const priceAdjustment = (Math.random() - 0.5) * 0.2; // ±10%
      variant.pricing = {
        ...offer.pricing,
        base: offer.pricing.base * (1 + priceAdjustment),
        final: offer.pricing.final * (1 + priceAdjustment),
      };

      variants.push(variant);
    }

    return variants;
  }
}
