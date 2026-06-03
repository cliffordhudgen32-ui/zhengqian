import { v4 as uuid } from 'uuid';
import { prisma, Channel, ConversationStatus, SenderType, ContentType } from '@autocash/database';
import { AgentOrchestrator } from '@autocash/ai';
import { logger } from '@autocash/core';
import { CRMConfig, ConversationContext, ConversationMessage } from './types';

export class ConversationManager {
  private orchestrator: AgentOrchestrator;
  private config: CRMConfig;

  constructor(config: CRMConfig) {
    this.config = config;
    this.orchestrator = new AgentOrchestrator();
  }

  async startConversation(
    clientId: string,
    channel: Channel,
    initialMessage?: string,
  ): Promise<string> {
    // Check for existing open conversation
    const existing = await prisma.conversation.findFirst({
      where: {
        clientId,
        channel,
        status: ConversationStatus.OPEN,
      },
    });

    if (existing) {
      logger.info('Using existing conversation', { conversationId: existing.id });
      return existing.id;
    }

    // Create new conversation
    const conversation = await prisma.conversation.create({
      data: {
        clientId,
        channel,
        status: ConversationStatus.OPEN,
        aiEnabled: this.config.autoReply,
      },
    });

    logger.info('Conversation started', {
      conversationId: conversation.id,
      clientId,
      channel,
    });

    // Send initial message if provided
    if (initialMessage) {
      await this.sendMessage(conversation.id, initialMessage, 'AI');
    }

    return conversation.id;
  }

  async sendMessage(
    conversationId: string,
    content: string,
    senderType: 'USER' | 'AI' | 'CLIENT' = 'USER',
  ): Promise<string> {
    const message = await prisma.message.create({
      data: {
        conversationId,
        senderType: senderType as SenderType,
        content,
        contentType: ContentType.TEXT,
        aiGenerated: senderType === 'AI',
      },
    });

    // Update conversation timestamp
    await prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    logger.debug('Message sent', { messageId: message.id, conversationId });
    return message.id;
  }

  async generateAIResponse(conversationId: string): Promise<string> {
    // Get conversation context
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        client: true,
        messages: {
          orderBy: { createdAt: 'asc' },
          take: 50,
        },
      },
    });

    if (!conversation) {
      throw new Error('Conversation not found');
    }

    if (!conversation.aiEnabled) {
      return 'AI responses are disabled for this conversation.';
    }

    // Build context
    const context: ConversationContext = {
      conversationId,
      clientId: conversation.clientId,
      channel: conversation.channel,
      history: conversation.messages.map((m) => ({
        id: m.id,
        senderType: m.senderType,
        content: m.content,
        timestamp: m.createdAt,
      })),
      clientProfile: {
        id: conversation.client.id,
        name: conversation.client.name,
        email: conversation.client.email || undefined,
        company: conversation.client.company || undefined,
        industry: conversation.client.industry || undefined,
        status: conversation.client.status,
        score: conversation.client.score,
        tags: conversation.client.tags,
        lastContact: conversation.updatedAt,
      },
    };

    // Generate response
    const result = await this.orchestrator.executeTask('client-handler', {
      id: `conv-${conversationId}`,
      type: 'generate-response',
      input: {
        clientName: context.clientProfile.name,
        situation: 'Client inquiry',
        channel: context.channel,
        goal: 'Provide helpful, professional response',
      },
      context: {
        history: context.history.slice(-10), // Last 10 messages
        clientProfile: context.clientProfile,
      },
    });

    if (result.status === 'error') {
      logger.error({ conversationId, error: result.error }, 'AI response generation failed');
      return 'I apologize, but I am experiencing technical difficulties. A team member will respond shortly.';
    }

    const response = (result.output as any)?.content ||
      (result.output as any)?.text ||
      'Thank you for your message. I will get back to you shortly.';

    // Save AI response
    await this.sendMessage(conversationId, response, 'AI');

    return response;
  }

  async analyzeConversation(conversationId: string): Promise<{
    sentiment: number;
    intent: string;
    urgency: string;
    nextActions: string[];
  }> {
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!conversation) {
      throw new Error('Conversation not found');
    }

    const messages = conversation.messages.map((m) => m.content).join('\n');

    // Basic analysis
    const sentiment = this.calculateSentiment(messages);
    const intent = this.detectIntent(messages);
    const urgency = this.detectUrgency(messages);

    return {
      sentiment,
      intent,
      urgency,
      nextActions: this.suggestNextActions(intent, urgency),
    };
  }

  private calculateSentiment(text: string): number {
    const positiveWords = ['great', 'excellent', 'love', 'happy', 'thank', 'good', 'awesome'];
    const negativeWords = ['bad', 'terrible', 'hate', 'angry', 'problem', 'issue', 'bad'];

    const lowerText = text.toLowerCase();
    let positive = 0;
    let negative = 0;

    for (const word of positiveWords) {
      if (lowerText.includes(word)) positive++;
    }
    for (const word of negativeWords) {
      if (lowerText.includes(word)) negative++;
    }

    const total = positive + negative;
    if (total === 0) return 0.5;

    return positive / total;
  }

  private detectIntent(text: string): string {
    const lowerText = text.toLowerCase();

    if (lowerText.includes('price') || lowerText.includes('cost') || lowerText.includes('budget')) {
      return 'pricing_inquiry';
    }
    if (lowerText.includes('urgent') || lowerText.includes('asap') || lowerText.includes('quickly')) {
      return 'urgent_request';
    }
    if (lowerText.includes('help') || lowerText.includes('support') || lowerText.includes('issue')) {
      return 'support_request';
    }
    if (lowerText.includes('proposal') || lowerText.includes('quote')) {
      return 'proposal_request';
    }

    return 'general_inquiry';
  }

  private detectUrgency(text: string): string {
    const lowerText = text.toLowerCase();

    if (lowerText.includes('urgent') || lowerText.includes('asap') || lowerText.includes('immediately')) {
      return 'HIGH';
    }
    if (lowerText.includes('soon') || lowerText.includes('quickly') || lowerText.includes('deadline')) {
      return 'MEDIUM';
    }

    return 'LOW';
  }

  private suggestNextActions(intent: string, urgency: string): string[] {
    const actions: string[] = [];

    if (urgency === 'HIGH') {
      actions.push('Respond immediately');
      actions.push('Escalate to team');
    }

    switch (intent) {
      case 'pricing_inquiry':
        actions.push('Send pricing information');
        actions.push('Schedule a call');
        break;
      case 'proposal_request':
        actions.push('Generate proposal');
        actions.push('Follow up within 24 hours');
        break;
      case 'support_request':
        actions.push('Create support ticket');
        actions.push('Provide solution');
        break;
      default:
        actions.push('Send follow-up message');
    }

    return actions;
  }

  async getConversationHistory(conversationId: string): Promise<ConversationMessage[]> {
    const messages = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
    });

    return messages.map((m) => ({
      id: m.id,
      senderType: m.senderType,
      content: m.content,
      timestamp: m.createdAt,
    }));
  }
}
