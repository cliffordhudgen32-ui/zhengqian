import { Registry, Counter, Histogram, Gauge, collectDefaultMetrics } from 'prom-client';
import { logger } from '@autocash/core';
import { MetricData } from './types';

export class MetricsCollector {
  private registry: Registry;
  private counters: Map<string, Counter> = new Map();
  private histograms: Map<string, Histogram> = new Map();
  private gauges: Map<string, Gauge> = new Map();

  constructor() {
    this.registry = new Registry();
    collectDefaultMetrics({ register: this.registry });
  }

  // ============================================================================
  // Counter Methods
  // ============================================================================

  createCounter(name: string, help: string, labelNames: string[] = []): Counter {
    if (this.counters.has(name)) {
      return this.counters.get(name)!;
    }

    const counter = new Counter({
      name,
      help,
      labelNames,
      registers: [this.registry],
    });

    this.counters.set(name, counter);
    return counter;
  }

  incrementCounter(name: string, labels: Record<string, string> = {}, value: number = 1): void {
    const counter = this.counters.get(name);
    if (counter) {
      counter.inc(labels, value);
    }
  }

  // ============================================================================
  // Histogram Methods
  // ============================================================================

  createHistogram(
    name: string,
    help: string,
    labelNames: string[] = [],
    buckets?: number[]
  ): Histogram {
    if (this.histograms.has(name)) {
      return this.histograms.get(name)!;
    }

    const histogram = new Histogram({
      name,
      help,
      labelNames,
      buckets: buckets || [0.01, 0.05, 0.1, 0.5, 1, 2, 5, 10],
      registers: [this.registry],
    });

    this.histograms.set(name, histogram);
    return histogram;
  }

  observeHistogram(name: string, value: number, labels: Record<string, string> = {}): void {
    const histogram = this.histograms.get(name);
    if (histogram) {
      histogram.observe(labels, value);
    }
  }

  // ============================================================================
  // Gauge Methods
  // ============================================================================

  createGauge(name: string, help: string, labelNames: string[] = []): Gauge {
    if (this.gauges.has(name)) {
      return this.gauges.get(name)!;
    }

    const gauge = new Gauge({
      name,
      help,
      labelNames,
      registers: [this.registry],
    });

    this.gauges.set(name, gauge);
    return gauge;
  }

  setGauge(name: string, value: number, labels: Record<string, string> = {}): void {
    const gauge = this.gauges.get(name);
    if (gauge) {
      gauge.set(labels, value);
    }
  }

  // ============================================================================
  // Pre-built Metrics
  // ============================================================================

  private initialized = false;

  initializeDefaultMetrics(): void {
    if (this.initialized) return;
    this.initialized = true;

    // Request metrics
    this.createCounter('http_requests_total', 'Total HTTP requests', ['method', 'path', 'status']);
    this.createHistogram('http_request_duration_seconds', 'HTTP request duration', ['method', 'path']);

    // AI metrics
    this.createCounter('ai_requests_total', 'Total AI requests', ['provider', 'model']);
    this.createCounter('ai_tokens_used_total', 'Total AI tokens used', ['provider', 'model']);
    this.createHistogram('ai_request_duration_seconds', 'AI request duration', ['provider', 'model']);

    // Business metrics
    this.createCounter('demands_discovered_total', 'Total demands discovered', ['source']);
    this.createCounter('offers_created_total', 'Total offers created');
    this.createCounter('projects_completed_total', 'Total projects completed');
    this.createCounter('revenue_total', 'Total revenue', ['currency']);

    // System metrics
    this.createGauge('active_connections', 'Active connections');
    this.createGauge('queue_size', 'Queue size', ['queue']);
    this.createGauge('memory_usage_bytes', 'Memory usage');
  }

  // ============================================================================
  // Recording Methods
  // ============================================================================

  recordRequest(method: string, path: string, status: string, duration: number): void {
    this.incrementCounter('http_requests_total', { method, path, status });
    this.observeHistogram('http_request_duration_seconds', duration / 1000, { method, path });
  }

  recordAIRequest(provider: string, model: string, duration: number, tokens: number): void {
    this.incrementCounter('ai_requests_total', { provider, model });
    this.incrementCounter('ai_tokens_used_total', { provider, model }, tokens);
    this.observeHistogram('ai_request_duration_seconds', duration / 1000, { provider, model });
  }

  recordDemand(source: string): void {
    this.incrementCounter('demands_discovered_total', { source });
  }

  recordOffer(): void {
    this.incrementCounter('offers_created_total');
  }

  recordProject(): void {
    this.incrementCounter('projects_completed_total');
  }

  recordRevenue(amount: number, currency: string = 'USD'): void {
    this.incrementCounter('revenue_total', { currency }, amount);
  }

  // ============================================================================
  // Export
  // ============================================================================

  async getMetrics(): Promise<string> {
    return this.registry.metrics();
  }

  async getMetricsAsJSON(): Promise<MetricData[]> {
    const metrics = await this.registry.getMetrics();
    return Object.values(metrics).map((m) => ({
      name: m.name,
      value: (m as any).values?.[0]?.value || 0,
      timestamp: new Date(),
    }));
  }
}

export const metricsCollector = new MetricsCollector();
export default metricsCollector;
