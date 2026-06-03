export interface PerformanceMetrics {
  requestCount: number;
  averageResponseTime: number;
  p95ResponseTime: number;
  p99ResponseTime: number;
  errorRate: number;
  cacheHitRate: number;
  databaseQueryTime: number;
  memoryUsage: number;
  cpuUsage: number;
}

export interface QueryPlan {
  query: string;
  duration: number;
  rowsExamined: number;
  rowsReturned: number;
  indexesUsed: string[];
  suggestion?: string;
}

export interface CacheStrategy {
  ttl: number;
  invalidationPattern?: string;
  warmupQuery?: string;
}

export interface CompressionOptions {
  threshold: number;
  level: number;
  types: string[];
}
