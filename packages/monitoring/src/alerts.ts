import { v4 as uuid } from 'uuid';
import { logger } from '@autocash/core';
import { AlertRule, Alert } from './types';
import { MetricsCollector } from './metrics';

export class AlertManager {
  private rules: Map<string, AlertRule> = new Map();
  private alerts: Map<string, Alert> = new Map();
  private metricsCollector: MetricsCollector;
  private checkInterval: NodeJS.Timeout | null = null;

  constructor(metricsCollector: MetricsCollector) {
    this.metricsCollector = metricsCollector;
  }

  // ============================================================================
  // Rule Management
  // ============================================================================

  addRule(rule: Omit<AlertRule, 'id'>): string {
    const id = uuid();
    this.rules.set(id, { ...rule, id });
    logger.info('Alert rule added', { ruleId: id, name: rule.name });
    return id;
  }

  removeRule(ruleId: string): void {
    this.rules.delete(ruleId);
    logger.info('Alert rule removed', { ruleId });
  }

  getRules(): AlertRule[] {
    return Array.from(this.rules.values());
  }

  // ============================================================================
  // Alert Management
  // ============================================================================

  getActiveAlerts(): Alert[] {
    return Array.from(this.alerts.values()).filter((a) => a.status === 'firing');
  }

  getAlertHistory(count: number = 50): Alert[] {
    return Array.from(this.alerts.values())
      .sort((a, b) => b.firedAt.getTime() - a.firedAt.getTime())
      .slice(0, count);
  }

  resolveAlert(alertId: string): void {
    const alert = this.alerts.get(alertId);
    if (alert) {
      alert.status = 'resolved';
      alert.resolvedAt = new Date();
      logger.info('Alert resolved', { alertId });
    }
  }

  // ============================================================================
  // Monitoring
  // ============================================================================

  startMonitoring(intervalMs: number = 60000): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
    }

    this.checkInterval = setInterval(() => {
      this.checkRules();
    }, intervalMs);

    logger.info('Alert monitoring started', { intervalMs });
  }

  stopMonitoring(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
    logger.info('Alert monitoring stopped');
  }

  private async checkRules(): Promise<void> {
    for (const rule of this.rules.values()) {
      if (!rule.enabled) continue;

      try {
        await this.evaluateRule(rule);
      } catch (error) {
        logger.error({ ruleId: rule.id, error }, 'Failed to evaluate alert rule');
      }
    }
  }

  private async evaluateRule(rule: AlertRule): Promise<void> {
    // Get metric value (simplified - would query actual metrics)
    const value = this.getMetricValue(rule.metric);

    let triggered = false;
    switch (rule.condition) {
      case 'gt':
        triggered = value > rule.threshold;
        break;
      case 'lt':
        triggered = value < rule.threshold;
        break;
      case 'eq':
        triggered = value === rule.threshold;
        break;
      case 'gte':
        triggered = value >= rule.threshold;
        break;
      case 'lte':
        triggered = value <= rule.threshold;
        break;
    }

    if (triggered) {
      const existingAlert = Array.from(this.alerts.values()).find(
        (a) => a.ruleId === rule.id && a.status === 'firing'
      );

      if (!existingAlert) {
        const alert: Alert = {
          id: uuid(),
          ruleId: rule.id,
          status: 'firing',
          value,
          message: `${rule.name}: ${rule.metric} is ${value} (${rule.condition} ${rule.threshold})`,
          firedAt: new Date(),
        };

        this.alerts.set(alert.id, alert);
        logger.warn({ alertId: alert.id, rule: rule.name }, 'Alert fired');
      }
    }
  }

  private getMetricValue(metric: string): number {
    // Simplified metric retrieval
    // In production, would query Prometheus or similar
    return Math.random() * 100;
  }

  // ============================================================================
  // Notification Hooks
  // ============================================================================

  private notificationHandlers: Array<(alert: Alert) => void> = [];

  onAlert(handler: (alert: Alert) => void): void {
    this.notificationHandlers.push(handler);
  }

  private async notifyAlert(alert: Alert): Promise<void> {
    for (const handler of this.notificationHandlers) {
      try {
        handler(alert);
      } catch (error) {
        logger.error({ alertId: alert.id, error }, 'Notification handler failed');
      }
    }
  }
}

export const alertManager = new AlertManager(new MetricsCollector());
export default alertManager;
