import { prisma, Channel, ClientStatus } from '@autocash/database';
import { AgentOrchestrator } from '@autocash/ai';
import { logger } from '@autocash/core';
import { ConversationManager } from './conversations';
import { LeadScorer } from './scoring';
import { CRMConfig, ClientProfile, FollowUpSchedule } from './types';

export class CRMService {
  private orchestrator: AgentOrchestrator;
  private conversationManager: ConversationManager;
  private leadScorer: LeadScorer;
  private config: CRMConfig;

  constructor(config: CRMConfig) {
    this.config = config;
    this.orchestrator = new AgentOrchestrator();
    this.conversationManager = new ConversationManager(config);
    this.leadScorer = new LeadScorer();
  }

  // ============================================================================
  // Client Management
  // ============================================================================

  async createClient(data: {
    name: string;
    email?: string;
    phone?: string;
    company?: string;
    source?: string;
    tags?: string[];
  }): Promise<string> {
    const client = await prisma.client.create({
      data: {
        tenantId: this.config.tenantId,
        name: data.name,
        email: data.email,
        phone: data.phone,
        company: data.company,
        source: data.source,
        tags: data.tags || [],
        status: ClientStatus.LEAD,
        score: 0,
      },
    });

    logger.info('Client created', { clientId: client.id, name: data.name });
    return client.id;
  }

  async updateClient(
    clientId: string,
    data: Partial<{
      name: string;
      email: string;
      phone: string;
      company: string;
      status: ClientStatus;
      tags: string[];
      notes: string;
    }>,
  ): Promise<void> {
    await prisma.client.update({
      where: { id: clientId },
      data,
    });

    logger.info('Client updated', { clientId, fields: Object.keys(data) });
  }

  async getClient(clientId: string): Promise<ClientProfile | null> {
    const client = await prisma.client.findUnique({
      where: { id: clientId },
      include: {
        conversations: {
          orderBy: { updatedAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!client) return null;

    return {
      id: client.id,
      name: client.name,
      email: client.email || undefined,
      company: client.company || undefined,
      industry: client.industry || undefined,
      status: client.status,
      score: client.score,
      tags: client.tags,
      lastContact: client.conversations[0]?.updatedAt,
      notes: client.notes || undefined,
    };
  }

  async searchClients(query: string): Promise<ClientProfile[]> {
    const clients = await prisma.client.findMany({
      where: {
        tenantId: this.config.tenantId,
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { email: { contains: query, mode: 'insensitive' } },
          { company: { contains: query, mode: 'insensitive' } },
        ],
      },
      take: 20,
    });

    return clients.map((c) => ({
      id: c.id,
      name: c.name,
      email: c.email || undefined,
      company: c.company || undefined,
      industry: c.industry || undefined,
      status: c.status,
      score: c.score,
      tags: c.tags,
      lastContact: undefined,
      notes: c.notes || undefined,
    }));
  }

  // ============================================================================
  // Conversation Management
  // ============================================================================

  async startConversation(
    clientId: string,
    channel: Channel,
    initialMessage?: string,
  ): Promise<string> {
    return this.conversationManager.startConversation(clientId, channel, initialMessage);
  }

  async sendMessage(
    conversationId: string,
    content: string,
    senderType: 'USER' | 'AI' = 'USER',
  ): Promise<string> {
    return this.conversationManager.sendMessage(conversationId, content, senderType);
  }

  async getAIResponse(conversationId: string): Promise<string> {
    return this.conversationManager.generateAIResponse(conversationId);
  }

  // ============================================================================
  // Lead Scoring
  // ============================================================================

  async scoreLead(clientId: string): Promise<void> {
    const score = await this.leadScorer.scoreClient(clientId);

    await prisma.client.update({
      where: { id: clientId },
      data: { score: score.score },
    });

    // Update status based on score
    let newStatus: ClientStatus;
    if (score.score >= 80) {
      newStatus = ClientStatus.ACTIVE;
    } else if (score.score >= 50) {
      newStatus = ClientStatus.PROSPECT;
    } else {
      newStatus = ClientStatus.LEAD;
    }

    await prisma.client.update({
      where: { id: clientId },
      data: { status: newStatus },
    });

    logger.info('Lead scored', { clientId, score: score.score, status: newStatus });
  }

  async scoreAllLeads(): Promise<void> {
    const clients = await prisma.client.findMany({
      where: { tenantId: this.config.tenantId },
    });

    for (const client of clients) {
      try {
        await this.scoreLead(client.id);
      } catch (error) {
        logger.error({ clientId: client.id, error }, 'Failed to score lead');
      }
    }
  }

  // ============================================================================
  // Follow-up Management
  // ============================================================================

  async scheduleFollowUp(
    clientId: string,
    conversationId: string,
    scheduledAt: Date,
    type: 'email' | 'message' | 'call' = 'message',
  ): Promise<void> {
    await prisma.activity.create({
      data: {
        tenantId: this.config.tenantId,
        action: 'SCHEDULE_FOLLOW_UP',
        entityType: 'client',
        entityId: clientId,
        description: `Follow-up scheduled for ${scheduledAt.toISOString()}`,
        metadata: {
          conversationId,
          type,
          scheduledAt: scheduledAt.toISOString(),
        },
      },
    });

    logger.info('Follow-up scheduled', { clientId, scheduledAt, type });
  }

  async getPendingFollowUps(): Promise<any[]> {
    // In production, this would query a scheduled tasks table
    const activities = await prisma.activity.findMany({
      where: {
        tenantId: this.config.tenantId,
        action: 'SCHEDULE_FOLLOW_UP',
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return activities.filter((a) => {
      const metadata = a.metadata as any;
      const scheduledAt = new Date(metadata?.scheduledAt);
      return scheduledAt <= new Date();
    });
  }

  // ============================================================================
  // Analytics
  // ============================================================================

  async getStats(): Promise<{
    totalClients: number;
    leads: number;
    prospects: number;
    active: number;
    avgScore: number;
    conversionRate: number;
  }> {
    const [total, leads, prospects, active, avgResult] = await Promise.all([
      prisma.client.count({ where: { tenantId: this.config.tenantId } }),
      prisma.client.count({ where: { tenantId: this.config.tenantId, status: 'LEAD' } }),
      prisma.client.count({ where: { tenantId: this.config.tenantId, status: 'PROSPECT' } }),
      prisma.client.count({ where: { tenantId: this.config.tenantId, status: 'ACTIVE' } }),
      prisma.client.aggregate({
        where: { tenantId: this.config.tenantId },
        _avg: { score: true },
      }),
    ]);

    return {
      totalClients: total,
      leads,
      prospects,
      active,
      avgScore: avgResult._avg.score || 0,
      conversionRate: total > 0 ? (active / total) * 100 : 0,
    };
  }

  async getLeadPipeline(): Promise<Record<ClientStatus, number>> {
    const counts = await prisma.client.groupBy({
      by: ['status'],
      where: { tenantId: this.config.tenantId },
      _count: true,
    });

    const pipeline: Record<string, number> = {};
    for (const count of counts) {
      pipeline[count.status] = count._count;
    }

    return pipeline as Record<ClientStatus, number>;
  }
}
