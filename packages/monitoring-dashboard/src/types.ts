export interface DashboardConfig {
  title: string;
  description?: string;
  refreshInterval: string;
  timeRange: {
    from: string;
    to: string;
  };
  panels: PanelConfig[];
  templating?: TemplatingConfig[];
}

export interface PanelConfig {
  id: string;
  title: string;
  type: 'graph' | 'stat' | 'table' | 'heatmap' | 'gauge' | 'bargauge';
  gridPos: {
    h: number;
    w: number;
    x: number;
    y: number;
  };
  targets: QueryTarget[];
  options?: Record<string, unknown>;
}

export interface QueryTarget {
  expr: string;
  legendFormat?: string;
  refId: string;
}

export interface TemplatingConfig {
  name: string;
  query: string;
  type: 'query' | 'custom' | 'interval';
  multi?: boolean;
  includeAll?: boolean;
}

export interface PrometheusMetric {
  name: string;
  help: string;
  type: 'counter' | 'gauge' | 'histogram' | 'summary';
  labels?: string[];
}
