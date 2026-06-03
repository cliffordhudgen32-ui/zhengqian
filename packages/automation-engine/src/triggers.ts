import { Trigger, ScheduleConfig, WebhookConfig, EventConfig, ConditionConfig } from './types';
import { logger } from '@autocash/core';

type TriggerHandler = (data: Record<string, unknown>) => void;

export class TriggerManager {
  private scheduledJobs: Map<string, NodeJS.Timeout> = new Map();
  private webhookRoutes: Map<string, TriggerHandler> = new Map();
  private eventListeners: Map<string, TriggerHandler[]> = new Map();
  private registeredTriggers: Map<string, Trigger> = new Map();

  // ============================================================================
  // Registration
  // ============================================================================

  async register(trigger: Trigger, handler: TriggerHandler): Promise<void> {
    this.registeredTriggers.set(trigger.id, trigger);

    switch (trigger.type) {
      case 'schedule':
        this.registerSchedule(trigger.id, trigger.config as ScheduleConfig, handler);
        break;
      case 'webhook':
        this.registerWebhook(trigger.id, trigger.config as WebhookConfig, handler);
        break;
      case 'event':
        this.registerEvent(trigger.id, trigger.config as EventConfig, handler);
        break;
      case 'condition':
        // Conditions are evaluated during execution
        break;
      case 'manual':
        // Manual triggers are invoked directly
        break;
    }

    logger.debug('Trigger registered', { triggerId: trigger.id, type: trigger.type });
  }

  async unregisterAll(automationId: string): Promise<void> {
    for (const [id, trigger] of this.registeredTriggers) {
      if (id.startsWith(automationId)) {
        this.unregister(id);
      }
    }
  }

  unregister(triggerId: string): void {
    const trigger = this.registeredTriggers.get(triggerId);
    if (!trigger) return;

    switch (trigger.type) {
      case 'schedule':
        const job = this.scheduledJobs.get(triggerId);
        if (job) {
          clearInterval(job);
          this.scheduledJobs.delete(triggerId);
        }
        break;
      case 'webhook':
        this.webhookRoutes.delete(triggerId);
        break;
      case 'event':
        const config = trigger.config as EventConfig;
        const listeners = this.eventListeners.get(config.eventType) || [];
        this.eventListeners.set(
          config.eventType,
          listeners.filter((_, i) => i !== listeners.findIndex((_, idx) => idx === 0))
        );
        break;
    }

    this.registeredTriggers.delete(triggerId);
  }

  // ============================================================================
  // Schedule Trigger
  // ============================================================================

  private registerSchedule(
    triggerId: string,
    config: ScheduleConfig,
    handler: TriggerHandler
  ): void {
    // Parse cron and set up interval
    const intervalMs = this.parseCronToInterval(config.cron);

    const job = setInterval(() => {
      handler({ source: 'schedule', cron: config.cron });
    }, intervalMs);

    this.scheduledJobs.set(triggerId, job);
  }

  private parseCronToInterval(cron: string): number {
    // Simple cron parser - would use cron library in production
    const parts = cron.split(' ');
    if (parts.length < 5) return 60000; // Default 1 minute

    const minutes = parts[0];
    if (minutes === '*') return 60000; // Every minute
    if (minutes.includes('/')) {
      const interval = parseInt(minutes.split('/')[1]);
      return interval * 60000;
    }

    return 60000; // Default
  }

  // ============================================================================
  // Webhook Trigger
  // ============================================================================

  private registerWebhook(
    triggerId: string,
    config: WebhookConfig,
    handler: TriggerHandler
  ): void {
    this.webhookRoutes.set(`${config.method}:${config.path}`, handler);
  }

  async handleWebhook(
    method: string,
    path: string,
    body: Record<string, unknown>
  ): Promise<boolean> {
    const handler = this.webhookRoutes.get(`${method}:${path}`);
    if (handler) {
      handler({ source: 'webhook', ...body });
      return true;
    }
    return false;
  }

  // ============================================================================
  // Event Trigger
  // ============================================================================

  private registerEvent(
    triggerId: string,
    config: EventConfig,
    handler: TriggerHandler
  ): void {
    const listeners = this.eventListeners.get(config.eventType) || [];
    listeners.push(handler);
    this.eventListeners.set(config.eventType, listeners);
  }

  async emitEvent(eventType: string, data: Record<string, unknown>): Promise<void> {
    const listeners = this.eventListeners.get(eventType) || [];
    for (const listener of listeners) {
      listener({ source: 'event', eventType, ...data });
    }
  }

  // ============================================================================
  // Manual Trigger
  // ============================================================================

  async triggerManual(
    handler: TriggerHandler,
    data: Record<string, unknown> = {}
  ): Promise<void> {
    handler({ source: 'manual', ...data });
  }

  // ============================================================================
  // Stats
  // ============================================================================

  getStats(): {
    scheduledJobs: number;
    webhookRoutes: number;
    eventListeners: number;
  } {
    let eventListenerCount = 0;
    for (const listeners of this.eventListeners.values()) {
      eventListenerCount += listeners.length;
    }

    return {
      scheduledJobs: this.scheduledJobs.size,
      webhookRoutes: this.webhookRoutes.size,
      eventListeners: eventListenerCount,
    };
  }
}
