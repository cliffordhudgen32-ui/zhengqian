import { createHmac } from 'crypto';
import { prisma } from '@autocash/database';
import { queueManager, QUEUE_NAMES } from '@autocash/queue';
import { logger } from '@autocash/core';
import { WebhookPayload } from './types';

export class WebhookService {
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
  }

  // ============================================================================
  // Webhook Management
  // ============================================================================

  async registerWebhook(url: string, events: string[]): Promise<string> {
    const secret = this.generateSecret();

    const webhook = await prisma.webhook.create({
      data: {
        tenantId: this.tenantId,
        url,
        events,
        secret,
        status: 'ACTIVE',
      },
    });

    logger.info('Webhook registered', { webhookId: webhook.id, url });
    return webhook.id;
  }

  async unregisterWebhook(webhookId: string): Promise<void> {
    await prisma.webhook.delete({
      where: { id: webhookId },
    });

    logger.info('Webhook unregistered', { webhookId });
  }

  async getWebhooks(): Promise<any[]> {
    return prisma.webhook.findMany({
      where: { tenantId: this.tenantId },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ============================================================================
  // Event Emission
  // ============================================================================

  async emit(event: string, data: Record<string, unknown>): Promise<void> {
    // Find all webhooks subscribed to this event
    const webhooks = await prisma.webhook.findMany({
      where: {
        tenantId: this.tenantId,
        status: 'ACTIVE',
        events: { has: event },
      },
    });

    if (webhooks.length === 0) {
      return;
    }

    const payload: WebhookPayload = {
      event,
      timestamp: new Date().toISOString(),
      data,
      tenantId: this.tenantId,
    };

    // Queue webhook deliveries
    for (const webhook of webhooks) {
      await queueManager.addJob(
        QUEUE_NAMES.NOTIFICATIONS,
        {
          type: 'webhook',
          webhookId: webhook.id,
          url: webhook.url,
          payload,
          secret: webhook.secret,
        },
        {
          priority: 1,
          attempts: 3,
        }
      );
    }

    logger.debug('Webhook events queued', { event, webhookCount: webhooks.length });
  }

  // ============================================================================
  // Delivery
  // ============================================================================

  async deliverWebhook(
    url: string,
    payload: WebhookPayload,
    secret: string,
  ): Promise<{ success: boolean; status: number; body: string }> {
    const signature = this.signPayload(payload, secret);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': signature,
          'X-Webhook-Event': payload.event,
          'X-Webhook-Timestamp': payload.timestamp,
        },
        body: JSON.stringify(payload),
      });

      const body = await response.text();

      return {
        success: response.ok,
        status: response.status,
        body,
      };
    } catch (error) {
      logger.error({ url, error }, 'Webhook delivery failed');
      return {
        success: false,
        status: 0,
        body: (error as Error).message,
      };
    }
  }

  // ============================================================================
  // Verification
  // ============================================================================

  verifySignature(
    payload: WebhookPayload,
    signature: string,
    secret: string,
  ): boolean {
    const expectedSignature = this.signPayload(payload, secret);
    return signature === expectedSignature;
  }

  private signPayload(payload: WebhookPayload, secret: string): string {
    const data = JSON.stringify(payload);
    return createHmac('sha256', secret).update(data).digest('hex');
  }

  // ============================================================================
  // Testing
  // ============================================================================

  async testWebhook(webhookId: string): Promise<boolean> {
    const webhook = await prisma.webhook.findUnique({
      where: { id: webhookId },
    });

    if (!webhook) {
      throw new Error('Webhook not found');
    }

    const testPayload: WebhookPayload = {
      event: 'test',
      timestamp: new Date().toISOString(),
      data: { message: 'This is a test webhook delivery' },
      tenantId: this.tenantId,
    };

    const result = await this.deliverWebhook(
      webhook.url,
      testPayload,
      webhook.secret
    );

    // Update webhook stats
    await prisma.webhook.update({
      where: { id: webhookId },
      data: {
        lastTriggeredAt: new Date(),
        lastStatus: result.status,
        failureCount: result.success ? 0 : { increment: 1 },
      },
    });

    return result.success;
  }

  // ============================================================================
  // Utilities
  // ============================================================================

  private generateSecret(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < 32; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }
}
