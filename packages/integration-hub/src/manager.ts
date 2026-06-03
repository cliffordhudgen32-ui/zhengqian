import { v4 as uuid } from 'uuid';
import { prisma } from '@autocash/database';
import { logger } from '@autocash/core';
import { Integration, IntegrationType, IntegrationConfig, MessagePayload } from './types';
import { SlackIntegration } from './slack';
import { DiscordIntegration } from './discord';
import { TelegramIntegration } from './telegram';

export class IntegrationManager {
  private integrations: Map<string, Integration> = new Map();
  private instances: Map<string, SlackIntegration | DiscordIntegration | TelegramIntegration> = new Map();
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
  }

  // ============================================================================
  // Integration Management
  // ============================================================================

  async createIntegration(data: {
    type: IntegrationType;
    name: string;
    config: IntegrationConfig;
  }): Promise<string> {
    const id = uuid();
    const integration: Integration = {
      id,
      tenantId: this.tenantId,
      type: data.type,
      name: data.name,
      config: data.config,
      enabled: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.integrations.set(id, integration);

    // Save to database
    await prisma.webhook.create({
      data: {
        tenantId: this.tenantId,
        url: `integration://${data.type}/${id}`,
        events: ['*'],
        secret: '',
        status: 'ACTIVE',
      },
    });

    // Initialize integration instance
    await this.initializeIntegration(integration);

    logger.info('Integration created', { id, type: data.type, name: data.name });
    return id;
  }

  async updateIntegration(
    id: string,
    data: Partial<{
      name: string;
      config: IntegrationConfig;
      enabled: boolean;
    }>
  ): Promise<void> {
    const integration = this.integrations.get(id);
    if (!integration) {
      throw new Error(`Integration ${id} not found`);
    }

    if (data.name) integration.name = data.name;
    if (data.config) integration.config = data.config;
    if (data.enabled !== undefined) integration.enabled = data.enabled;
    integration.updatedAt = new Date();

    // Reinitialize if config changed
    if (data.config) {
      await this.initializeIntegration(integration);
    }

    logger.info('Integration updated', { id });
  }

  async deleteIntegration(id: string): Promise<void> {
    const instance = this.instances.get(id);
    if (instance && 'disconnect' in instance) {
      await (instance as any).disconnect();
    }

    this.instances.delete(id);
    this.integrations.delete(id);

    logger.info('Integration deleted', { id });
  }

  async getIntegration(id: string): Promise<Integration | undefined> {
    return this.integrations.get(id);
  }

  async listIntegrations(): Promise<Integration[]> {
    return Array.from(this.integrations.values());
  }

  // ============================================================================
  // Message Sending
  // ============================================================================

  async sendMessage(
    integrationId: string,
    payload: MessagePayload
  ): Promise<boolean> {
    const integration = this.integrations.get(integrationId);
    if (!integration || !integration.enabled) {
      return false;
    }

    const instance = this.instances.get(integrationId);
    if (!instance) {
      return false;
    }

    try {
      if (instance instanceof SlackIntegration) {
        await instance.sendMessage(payload.channel || '', payload.text || '', payload);
      } else if (instance instanceof DiscordIntegration) {
        await instance.sendMessage(payload.channel || '', payload.text || '', payload);
      } else if (instance instanceof TelegramIntegration) {
        await instance.sendMessage(payload.channel || '', payload.text || '', payload);
      }

      return true;
    } catch (error) {
      logger.error({ integrationId, error }, 'Failed to send message');
      return false;
    }
  }

  async sendToAll(payload: MessagePayload): Promise<string[]> {
    const sent: string[] = [];

    for (const [id, integration] of this.integrations.entries()) {
      if (integration.enabled) {
        const success = await this.sendMessage(id, payload);
        if (success) sent.push(id);
      }
    }

    return sent;
  }

  // ============================================================================
  // Event Handling
  // ============================================================================

  async handleEvent(
    integrationId: string,
    event: { type: string; data: Record<string, unknown> }
  ): Promise<void> {
    const integration = this.integrations.get(integrationId);
    if (!integration) return;

    // Emit event for automation engine
    logger.info('Integration event received', {
      integrationId,
      type: event.type,
    });

    // Would emit to event bus for automation triggers
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private async initializeIntegration(integration: Integration): Promise<void> {
    switch (integration.type) {
      case 'slack':
        if (integration.config.slack) {
          const slack = new SlackIntegration(integration.config.slack);
          await slack.connect();
          this.instances.set(integration.id, slack);
        }
        break;

      case 'discord':
        if (integration.config.discord) {
          const discord = new DiscordIntegration(integration.config.discord);
          await discord.connect();
          this.instances.set(integration.id, discord);
        }
        break;

      case 'telegram':
        if (integration.config.telegram) {
          const telegram = new TelegramIntegration(integration.config.telegram);
          await telegram.connect();
          this.instances.set(integration.id, telegram);
        }
        break;
    }
  }

  // ============================================================================
  // Stats
  // ============================================================================

  async getStats(): Promise<{
    total: number;
    active: number;
    byType: Record<string, number>;
  }> {
    const integrations = Array.from(this.integrations.values());
    const active = integrations.filter((i) => i.enabled).length;

    const byType: Record<string, number> = {};
    for (const integration of integrations) {
      byType[integration.type] = (byType[integration.type] || 0) + 1;
    }

    return {
      total: integrations.length,
      active,
      byType,
    };
  }
}
