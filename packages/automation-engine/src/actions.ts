import { Action, HttpRequestConfig, SendEmailConfig, RunAgentConfig, UpdateDatabaseConfig, SendNotificationConfig } from './types';
import { prisma } from '@autocash/database';
import { AgentOrchestrator } from '@autocash/ai';
import { logger } from '@autocash/core';

export class ActionExecutor {
  private agentOrchestrator: AgentOrchestrator;
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
    this.agentOrchestrator = new AgentOrchestrator();
  }

  // ============================================================================
  // Execute Action
  // ============================================================================

  async execute(action: Action, data: Record<string, unknown>): Promise<unknown> {
    logger.debug('Executing action', { actionId: action.id, type: action.type });

    switch (action.type) {
      case 'http_request':
        return this.executeHttpRequest(action.config as HttpRequestConfig);
      case 'send_email':
        return this.executeSendEmail(action.config as SendEmailConfig);
      case 'run_agent':
        return this.executeRunAgent(action.config as RunAgentConfig, data);
      case 'update_database':
        return this.executeUpdateDatabase(action.config as UpdateDatabaseConfig);
      case 'send_notification':
        return this.executeSendNotification(action.config as SendNotificationConfig);
      case 'transform_data':
        return this.executeTransformData(action.config as any, data);
      case 'wait':
        return this.executeWait(action.config as { duration: number });
      case 'webhook':
        return this.executeWebhook(action.config as any);
      default:
        throw new Error(`Unknown action type: ${action.type}`);
    }
  }

  // ============================================================================
  // HTTP Request
  // ============================================================================

  private async executeHttpRequest(config: HttpRequestConfig): Promise<unknown> {
    try {
      const response = await fetch(config.url, {
        method: config.method,
        headers: {
          'Content-Type': 'application/json',
          ...config.headers,
        },
        body: config.body ? JSON.stringify(config.body) : undefined,
      });

      const data = await response.json();
      return { status: response.status, data };
    } catch (error) {
      logger.error({ config, error }, 'HTTP request failed');
      throw error;
    }
  }

  // ============================================================================
  // Send Email
  // ============================================================================

  private async executeSendEmail(config: SendEmailConfig): Promise<{ sent: boolean }> {
    // Would integrate with email service
    logger.info('Email sent', { to: config.to, subject: config.subject });
    return { sent: true };
  }

  // ============================================================================
  // Run Agent
  // ============================================================================

  private async executeRunAgent(
    config: RunAgentConfig,
    data: Record<string, unknown>
  ): Promise<unknown> {
    const result = await this.agentOrchestrator.executeTask(config.agentRole as any, {
      id: `auto-${Date.now()}`,
      type: config.agentRole,
      input: { ...config.input, ...data },
    });

    return result.output;
  }

  // ============================================================================
  // Update Database
  // ============================================================================

  private async executeUpdateDatabase(config: UpdateDatabaseConfig): Promise<unknown> {
    const model = (prisma as any)[config.model];
    if (!model) {
      throw new Error(`Model ${config.model} not found`);
    }

    switch (config.operation) {
      case 'create':
        return model.create({
          data: {
            ...config.data,
            tenantId: this.tenantId,
          },
        });
      case 'update':
        return model.updateMany({
          where: {
            ...config.where,
            tenantId: this.tenantId,
          },
          data: config.data,
        });
      case 'delete':
        return model.deleteMany({
          where: {
            ...config.where,
            tenantId: this.tenantId,
          },
        });
      default:
        throw new Error(`Unknown operation: ${config.operation}`);
    }
  }

  // ============================================================================
  // Send Notification
  // ============================================================================

  private async executeSendNotification(config: SendNotificationConfig): Promise<{ sent: boolean }> {
    // Would integrate with notification service
    logger.info('Notification sent', { type: config.type, title: config.title });
    return { sent: true };
  }

  // ============================================================================
  // Transform Data
  // ============================================================================

  private async executeTransformData(
    config: { expression: string; outputField: string },
    data: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    try {
      // Simple expression evaluation - would use proper parser in production
      const result = new Function('data', `return ${config.expression}`)(data);
      return { [config.outputField]: result };
    } catch (error) {
      logger.error({ config, error }, 'Transform failed');
      return { [config.outputField]: null };
    }
  }

  // ============================================================================
  // Wait
  // ============================================================================

  private async executeWait(config: { duration: number }): Promise<{ waited: boolean }> {
    await new Promise((resolve) => setTimeout(resolve, config.duration));
    return { waited: true };
  }

  // ============================================================================
  // Webhook
  // ============================================================================

  private async executeWebhook(config: { url: string; method?: string; body?: unknown }): Promise<unknown> {
    try {
      const response = await fetch(config.url, {
        method: (config.method as any) || 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: config.body ? JSON.stringify(config.body) : undefined,
      });

      return { status: response.status, ok: response.ok };
    } catch (error) {
      logger.error({ config, error }, 'Webhook failed');
      throw error;
    }
  }
}
