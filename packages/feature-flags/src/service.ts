import { v4 as uuid } from 'uuid';
import { cacheService } from '@autocash/cache';
import { logger } from '@autocash/core';
import { FeatureFlag, EvaluationContext, EvaluationResult } from './types';
import { FlagEvaluator } from './evaluator';

export class FeatureFlagService {
  private flags: Map<string, FeatureFlag> = new Map();
  private evaluator: FlagEvaluator;

  constructor() {
    this.evaluator = new FlagEvaluator();
    this.registerDefaults();
  }

  // ============================================================================
  // Flag Management
  // ============================================================================

  async createFlag(data: Omit<FeatureFlag, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    const id = uuid();
    const flag: FeatureFlag = {
      ...data,
      id,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.flags.set(flag.key, flag);
    await cacheService.set(`flag:${flag.key}`, flag, { ttl: 300 });

    logger.info('Feature flag created', { key: flag.key });
    return id;
  }

  async updateFlag(key: string, data: Partial<FeatureFlag>): Promise<void> {
    const flag = this.flags.get(key);
    if (!flag) {
      throw new Error(`Flag ${key} not found`);
    }

    Object.assign(flag, data, { updatedAt: new Date() });
    await cacheService.set(`flag:${key}`, flag, { ttl: 300 });

    logger.info('Feature flag updated', { key });
  }

  async deleteFlag(key: string): Promise<void> {
    this.flags.delete(key);
    await cacheService.del(`flag:${key}`);
    logger.info('Feature flag deleted', { key });
  }

  async getFlag(key: string): Promise<FeatureFlag | undefined> {
    // Check cache first
    const cached = await cacheService.get<FeatureFlag>(`flag:${key}`);
    if (cached) return cached;

    // Check in-memory
    const flag = this.flags.get(key);
    if (flag) {
      await cacheService.set(`flag:${key}`, flag, { ttl: 300 });
    }

    return flag;
  }

  async listFlags(): Promise<FeatureFlag[]> {
    return Array.from(this.flags.values());
  }

  // ============================================================================
  // Evaluation
  // ============================================================================

  async evaluate(key: string, context: EvaluationContext = {}): Promise<EvaluationResult> {
    const flag = await this.getFlag(key);
    if (!flag) {
      return { flagKey: key, enabled: false };
    }

    return this.evaluator.evaluate(flag, context);
  }

  async evaluateAll(context: EvaluationContext = {}): Promise<Record<string, boolean>> {
    const results: Record<string, boolean> = {};

    for (const [key] of this.flags) {
      const result = await this.evaluate(key, context);
      results[key] = result.enabled;
    }

    return results;
  }

  async isEnabled(key: string, context: EvaluationContext = {}): Promise<boolean> {
    const result = await this.evaluate(key, context);
    return result.enabled;
  }

  // ============================================================================
  // Bulk Operations
  // ============================================================================

  async setFlags(flags: Record<string, boolean>): Promise<void> {
    for (const [key, enabled] of Object.entries(flags)) {
      const flag = this.flags.get(key);
      if (flag) {
        flag.enabled = enabled;
        flag.updatedAt = new Date();
        await cacheService.set(`flag:${key}`, flag, { ttl: 300 });
      }
    }
  }

  // ============================================================================
  // Default Flags
  // ============================================================================

  private registerDefaults(): void {
    const defaults: Omit<FeatureFlag, 'id' | 'createdAt' | 'updatedAt'>[] = [
      {
        name: 'AI Demand Hunter',
        key: 'ai-demand-hunter',
        description: 'Enable AI-powered demand discovery',
        enabled: true,
      },
      {
        name: 'AI Offer Generator',
        key: 'ai-offer-generator',
        description: 'Enable AI offer generation',
        enabled: true,
      },
      {
        name: 'Browser Automation',
        key: 'browser-automation',
        description: 'Enable browser automation features',
        enabled: false,
      },
      {
        name: 'Beta Features',
        key: 'beta-features',
        description: 'Enable beta features',
        enabled: false,
        rules: [
          {
            id: uuid(),
            attribute: 'plan',
            operator: 'in',
            value: ['PRO', 'ENTERPRISE'],
          },
        ],
      },
      {
        name: 'Advanced Analytics',
        key: 'advanced-analytics',
        description: 'Enable advanced analytics dashboard',
        enabled: true,
        rules: [
          {
            id: uuid(),
            attribute: 'plan',
            operator: 'in',
            value: ['PRO', 'ENTERPRISE'],
          },
        ],
      },
    ];

    for (const flag of defaults) {
      this.createFlag(flag);
    }
  }
}

export const featureFlagService = new FeatureFlagService();
export default featureFlagService;
