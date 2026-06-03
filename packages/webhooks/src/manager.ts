import { WebhookService } from './service';
import { logger } from '@autocash/core';

export class WebhookManager {
  private services: Map<string, WebhookService> = new Map();

  getService(tenantId: string): WebhookService {
    if (!this.services.has(tenantId)) {
      this.services.set(tenantId, new WebhookService(tenantId));
    }
    return this.services.get(tenantId)!;
  }

  async emitEvent(
    tenantId: string,
    event: string,
    data: Record<string, unknown>
  ): Promise<void> {
    const service = this.getService(tenantId);
    await service.emit(event, data);
  }
}

export const webhookManager = new WebhookManager();
export default webhookManager;
