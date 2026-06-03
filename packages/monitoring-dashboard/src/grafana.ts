import { DashboardConfig, PanelConfig } from './types';
import { logger } from '@autocash/core';

export class GrafanaDashboard {
  private dashboards: Map<string, DashboardConfig> = new Map();

  constructor() {
    this.registerDefaults();
  }

  // ============================================================================
  // Dashboard Management
  // ============================================================================

  registerDashboard(id: string, config: DashboardConfig): void {
    this.dashboards.set(id, config);
    logger.debug('Grafana dashboard registered', { id, title: config.title });
  }

  getDashboard(id: string): DashboardConfig | undefined {
    return this.dashboards.get(id);
  }

  listDashboards(): Array<{ id: string; title: string }> {
    return Array.from(this.dashboards.entries()).map(([id, config]) => ({
      id,
      title: config.title,
    }));
  }

  // ============================================================================
  // Export
  // ============================================================================

  exportJSON(id: string): string {
    const dashboard = this.dashboards.get(id);
    if (!dashboard) {
      throw new Error(`Dashboard ${id} not found`);
    }

    return JSON.stringify(this.toGrafanaFormat(dashboard), null, 2);
  }

  private toGrafanaFormat(config: DashboardConfig): Record<string, unknown> {
    return {
      dashboard: {
        id: null,
        uid: null,
        title: config.title,
        description: config.description,
        tags: ['autocash'],
        style: 'dark',
        timezone: 'browser',
        editable: true,
        graphTooltip: 1,
        time: config.timeRange,
        refresh: config.refreshInterval,
        panels: config.panels.map((panel) => ({
          id: parseInt(panel.id),
          title: panel.title,
          type: panel.type,
          gridPos: panel.gridPos,
          targets: panel.targets.map((target) => ({
            expr: target.expr,
            legendFormat: target.legendFormat,
            refId: target.refId,
          })),
          options: panel.options || {},
        })),
        templating: {
          list: config.templating?.map((t) => ({
            name: t.name,
            type: t.type,
            query: t.query,
            multi: t.multi,
            includeAll: t.includeAll,
          })) || [],
        },
      },
      overwrite: true,
    };
  }

  // ============================================================================
  // Default Dashboards
  // ============================================================================

  private registerDefaults(): void {
    // Overview Dashboard
    this.registerDashboard('overview', {
      title: 'AutoCash Overview',
      description: 'System overview and key metrics',
      refreshInterval: '30s',
      timeRange: { from: 'now-24h', to: 'now' },
      panels: [
        {
          id: '1',
          title: 'Request Rate',
          type: 'graph',
          gridPos: { h: 8, w: 12, x: 0, y: 0 },
          targets: [
            {
              expr: 'rate(http_requests_total[5m])',
              legendFormat: '{{method}} {{path}}',
              refId: 'A',
            },
          ],
        },
        {
          id: '2',
          title: 'Response Time',
          type: 'graph',
          gridPos: { h: 8, w: 12, x: 12, y: 0 },
          targets: [
            {
              expr: 'histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))',
              legendFormat: 'p95',
              refId: 'A',
            },
          ],
        },
        {
          id: '3',
          title: 'Active Users',
          type: 'stat',
          gridPos: { h: 4, w: 6, x: 0, y: 8 },
          targets: [
            {
              expr: 'count(active_connections)',
              refId: 'A',
            },
          ],
        },
        {
          id: '4',
          title: 'Error Rate',
          type: 'gauge',
          gridPos: { h: 4, w: 6, x: 6, y: 8 },
          targets: [
            {
              expr: 'rate(http_requests_total{status=~"5.."}[5m]) / rate(http_requests_total[5m]) * 100',
              refId: 'A',
            },
          ],
        },
        {
          id: '5',
          title: 'CPU Usage',
          type: 'gauge',
          gridPos: { h: 4, w: 6, x: 12, y: 8 },
          targets: [
            {
              expr: 'process_cpu_seconds_total',
              refId: 'A',
            },
          ],
        },
        {
          id: '6',
          title: 'Memory Usage',
          type: 'gauge',
          gridPos: { h: 4, w: 6, x: 18, y: 8 },
          targets: [
            {
              expr: 'process_resident_memory_bytes / 1024 / 1024',
              legendFormat: '{{instance}}',
              refId: 'A',
            },
          ],
        },
      ],
      templating: [
        {
          name: 'instance',
          query: 'label_values(http_requests_total, instance)',
          type: 'query',
          multi: true,
          includeAll: true,
        },
      ],
    });

    // AI Performance Dashboard
    this.registerDashboard('ai-performance', {
      title: 'AI Performance',
      description: 'AI agent execution metrics',
      refreshInterval: '30s',
      timeRange: { from: 'now-24h', to: 'now' },
      panels: [
        {
          id: '1',
          title: 'AI Requests',
          type: 'graph',
          gridPos: { h: 8, w: 12, x: 0, y: 0 },
          targets: [
            {
              expr: 'rate(ai_requests_total[5m])',
              legendFormat: '{{provider}} {{model}}',
              refId: 'A',
            },
          ],
        },
        {
          id: '2',
          title: 'Token Usage',
          type: 'graph',
          gridPos: { h: 8, w: 12, x: 12, y: 0 },
          targets: [
            {
              expr: 'rate(ai_tokens_used_total[5m])',
              legendFormat: '{{provider}}',
              refId: 'A',
            },
          ],
        },
        {
          id: '3',
          title: 'AI Latency',
          type: 'graph',
          gridPos: { h: 8, w: 12, x: 0, y: 8 },
          targets: [
            {
              expr: 'histogram_quantile(0.95, rate(ai_request_duration_seconds_bucket[5m]))',
              legendFormat: 'p95 {{provider}}',
              refId: 'A',
            },
          ],
        },
        {
          id: '4',
          title: 'Success Rate',
          type: 'stat',
          gridPos: { h: 8, w: 12, x: 12, y: 8 },
          targets: [
            {
              expr: '100 - (rate(ai_requests_total{status="error"}[5m]) / rate(ai_requests_total[5m]) * 100)',
              refId: 'A',
            },
          ],
        },
      ],
    });

    // Business Metrics Dashboard
    this.registerDashboard('business', {
      title: 'Business Metrics',
      description: 'Revenue, clients, and growth metrics',
      refreshInterval: '5m',
      timeRange: { from: 'now-30d', to: 'now' },
      panels: [
        {
          id: '1',
          title: 'Total Revenue',
          type: 'stat',
          gridPos: { h: 6, w: 8, x: 0, y: 0 },
          targets: [
            {
              expr: 'sum(increase(invoice_total[30d]))',
              refId: 'A',
            },
          ],
        },
        {
          id: '2',
          title: 'New Clients',
          type: 'stat',
          gridPos: { h: 6, w: 8, x: 8, y: 0 },
          targets: [
            {
              expr: 'increase(clients_total[30d])',
              refId: 'A',
            },
          ],
        },
        {
          id: '3',
          title: 'Active Projects',
          type: 'stat',
          gridPos: { h: 6, w: 8, x: 16, y: 0 },
          targets: [
            {
              expr: 'projects_active',
              refId: 'A',
            },
          ],
        },
        {
          id: '4',
          title: 'Revenue Trend',
          type: 'graph',
          gridPos: { h: 8, w: 12, x: 0, y: 6 },
          targets: [
            {
              expr: 'increase(invoice_total[1d])',
              legendFormat: 'Daily Revenue',
              refId: 'A',
            },
          ],
        },
        {
          id: '5',
          title: 'Demand Sources',
          type: 'bargauge',
          gridPos: { h: 8, w: 12, x: 12, y: 6 },
          targets: [
            {
              expr: 'demands_by_source',
              legendFormat: '{{source}}',
              refId: 'A',
            },
          ],
        },
      ],
    });
  }

  // ============================================================================
  // Fastify Plugin
  // ============================================================================

  getFastifyPlugin() {
    return async (request: any, reply: any) => {
      const dashboards = this.listDashboards();
      return dashboards;
    };
  }
}

export const grafanaDashboard = new GrafanaDashboard();
export default grafanaDashboard;
