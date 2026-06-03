import { Registry, Counter, Histogram, Gauge, collectDefaultMetrics } from 'prom-client';
import { PrometheusMetric } from './types';
import { logger } from '@autocash/core';

export class PrometheusExporter {
  private registry: Registry;
  private metrics: Map<string, Counter | Histogram | Gauge> = new Map();

  constructor() {
    this.registry = new Registry();
    collectDefaultMetrics({ register: this.registry });
  }

  // ============================================================================
  // Metric Creation
  // ============================================================================

  createCounter(config: {
    name: string;
    help: string;
    labelNames?: string[];
  }): Counter {
    if (this.metrics.has(config.name)) {
      return this.metrics.get(config.name) as Counter;
    }

    const counter = new Counter({
      name: config.name,
      help: config.help,
      labelNames: config.labelNames || [],
      registers: [this.registry],
    });

    this.metrics.set(config.name, counter);
    return counter;
  }

  createHistogram(config: {
    name: string;
    help: string;
    labelNames?: string[];
    buckets?: number[];
  }): Histogram {
    if (this.metrics.has(config.name)) {
      return this.metrics.get(config.name) as Histogram;
    }

    const histogram = new Histogram({
      name: config.name,
      help: config.help,
      labelNames: config.labelNames || [],
      buckets: config.buckets || [0.01, 0.05, 0.1, 0.5, 1, 2, 5, 10],
      registers: [this.registry],
    });

    this.metrics.set(config.name, histogram);
    return histogram;
  }

  createGauge(config: {
    name: string;
    help: string;
    labelNames?: string[];
  }): Gauge {
    if (this.metrics.has(config.name)) {
      return this.metrics.get(config.name) as Gauge;
    }

    const gauge = new Gauge({
      name: config.name,
      help: config.help,
      labelNames: config.labelNames || [],
      registers: [this.registry],
    });

    this.metrics.set(config.name, gauge);
    return gauge;
  }

  // ============================================================================
  // Pre-built Metrics
  // ============================================================================

  initializeDefaultMetrics(): void {
    // HTTP Metrics
    this.createCounter({
      name: 'http_requests_total',
      help: 'Total HTTP requests',
      labelNames: ['method', 'path', 'status'],
    });

    this.createHistogram({
      name: 'http_request_duration_seconds',
      help: 'HTTP request duration in seconds',
      labelNames: ['method', 'path'],
    });

    // AI Metrics
    this.createCounter({
      name: 'ai_requests_total',
      help: 'Total AI requests',
      labelNames: ['provider', 'model'],
    });

    this.createCounter({
      name: 'ai_tokens_used_total',
      help: 'Total AI tokens used',
      labelNames: ['provider', 'model'],
    });

    this.createHistogram({
      name: 'ai_request_duration_seconds',
      help: 'AI request duration in seconds',
      labelNames: ['provider', 'model'],
    });

    // Business Metrics
    this.createCounter({
      name: 'demands_discovered_total',
      help: 'Total demands discovered',
      labelNames: ['source'],
    });

    this.createCounter({
      name: 'offers_created_total',
      help: 'Total offers created',
    });

    this.createCounter({
      name: 'projects_completed_total',
      help: 'Total projects completed',
    });

    this.createCounter({
      name: 'revenue_total',
      help: 'Total revenue in cents',
      labelNames: ['currency'],
    });

    // System Metrics
    this.createGauge({
      name: 'active_connections',
      help: 'Active connections',
    });

    this.createGauge({
      name: 'queue_size',
      help: 'Queue size',
      labelNames: ['queue'],
    });

    logger.info('Prometheus metrics initialized');
  }

  // ============================================================================
  // Recording
  // ============================================================================

  recordHTTPRequest(
    method: string,
    path: string,
    status: string,
    duration: number
  ): void {
    const counter = this.metrics.get('http_requests_total') as Counter;
    const histogram = this.metrics.get('http_request_duration_seconds') as Histogram;

    if (counter) {
      counter.inc({ method, path, status });
    }
    if (histogram) {
      histogram.observe({ method, path }, duration / 1000);
    }
  }

  recordAIRequest(
    provider: string,
    model: string,
    duration: number,
    tokens: number
  ): void {
    const counter = this.metrics.get('ai_requests_total') as Counter;
    const tokenCounter = this.metrics.get('ai_tokens_used_total') as Counter;
    const histogram = this.metrics.get('ai_request_duration_seconds') as Histogram;

    if (counter) counter.inc({ provider, model });
    if (tokenCounter) tokenCounter.inc({ provider, model }, tokens);
    if (histogram) histogram.observe({ provider, model }, duration / 1000);
  }

  // ============================================================================
  // Export
  // ============================================================================

  async getMetrics(): Promise<string> {
    return this.registry.metrics();
  }

  async getMetricsAsJSON(): Promise<PrometheusMetric[]> {
    const metrics = await this.registry.getMetrics();
    return Object.values(metrics).map((m) => ({
      name: m.name,
      help: m.help,
      type: (m as any).type || 'gauge',
    }));
  }

  getContentType(): string {
    return this.registry.contentType;
  }
}

export const prometheusExporter = new PrometheusExporter();
export default prometheusExporter;
