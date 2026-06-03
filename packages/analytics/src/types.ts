export interface AnalyticsQuery {
  tenantId: string;
  metric: string;
  startDate: Date;
  endDate: Date;
  granularity?: 'hour' | 'day' | 'week' | 'month';
  filters?: Record<string, unknown>;
  groupBy?: string[];
}

export interface ReportConfig {
  tenantId: string;
  type: 'revenue' | 'clients' | 'projects' | 'demands' | 'performance';
  startDate: Date;
  endDate: Date;
  format?: 'json' | 'csv' | 'pdf';
}

export interface MetricData {
  name: string;
  value: number;
  change: number;
  changePercent: number;
  timestamp: Date;
}

export interface TimeSeriesData {
  timestamp: Date;
  value: number;
  label?: string;
}

export interface ReportResult {
  reportId: string;
  type: string;
  generatedAt: Date;
  data: Record<string, unknown>;
  summary: {
    total: number;
    change: number;
    changePercent: number;
  };
}

export interface DashboardData {
  overview: {
    revenue: MetricData;
    clients: MetricData;
    projects: MetricData;
    demands: MetricData;
  };
  charts: {
    revenueChart: TimeSeriesData[];
    clientGrowth: TimeSeriesData[];
    projectProgress: TimeSeriesData[];
    demandTrend: TimeSeriesData[];
  };
  topItems: {
    topClients: Array<{ id: string; name: string; value: number }>;
    topProjects: Array<{ id: string; name: string; progress: number }>;
    topDemands: Array<{ id: string; title: string; score: number }>;
  };
}
