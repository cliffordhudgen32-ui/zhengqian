import { FeatureFlag, FlagRule, EvaluationContext, EvaluationResult } from './types';
import { logger } from '@autocash/core';

export class FlagEvaluator {
  // ============================================================================
  // Evaluate Flag
  // ============================================================================

  evaluate(flag: FeatureFlag, context: EvaluationContext): EvaluationResult {
    // If no rules, return enabled state
    if (!flag.rules || flag.rules.length === 0) {
      return {
        flagKey: flag.key,
        enabled: flag.enabled,
      };
    }

    // Evaluate rules
    for (const rule of flag.rules) {
      const matches = this.evaluateRule(rule, context);
      if (matches) {
        // Check if rule specifies a variant
        if (rule.variant) {
          return {
            flagKey: flag.key,
            enabled: true,
            variant: rule.variant,
          };
        }

        // Check percentage rollout
        if (rule.percentage !== undefined) {
          const inRollout = this.checkPercentage(rule.percentage, context);
          if (inRollout) {
            return { flagKey: flag.key, enabled: true };
          }
          continue;
        }

        return { flagKey: flag.key, enabled: true };
      }
    }

    // No rules matched
    return {
      flagKey: flag.key,
      enabled: flag.enabled,
    };
  }

  // ============================================================================
  // Rule Evaluation
  // ============================================================================

  private evaluateRule(rule: FlagRule, context: EvaluationContext): boolean {
    const value = this.getAttributeValue(rule.attribute, context);
    if (value === undefined) return false;

    switch (rule.operator) {
      case 'eq':
        return value === rule.value;
      case 'neq':
        return value !== rule.value;
      case 'in':
        return Array.isArray(rule.value) && rule.value.includes(value);
      case 'not_in':
        return Array.isArray(rule.value) && !rule.value.includes(value);
      case 'gt':
        return Number(value) > Number(rule.value);
      case 'lt':
        return Number(value) < Number(rule.value);
      case 'contains':
        return String(value).includes(String(rule.value));
      default:
        return false;
    }
  }

  private getAttributeValue(attribute: string, context: EvaluationContext): unknown {
    switch (attribute) {
      case 'userId':
        return context.userId;
      case 'tenantId':
        return context.tenantId;
      default:
        return context.attributes?.[attribute];
    }
  }

  // ============================================================================
  // Percentage Rollout
  // ============================================================================

  private checkPercentage(percentage: number, context: EvaluationContext): boolean {
    // Use consistent hashing for deterministic rollout
    const hash = this.hashString(context.userId || context.tenantId || 'anonymous');
    const bucket = hash % 100;
    return bucket < percentage;
  }

  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash |= 0;
    }
    return Math.abs(hash);
  }

  // ============================================================================
  // Variant Selection
  // ============================================================================

  selectVariant(
    variants: Array<{ key: string; weight: number }>,
    context: EvaluationContext
  ): string {
    const totalWeight = variants.reduce((sum, v) => sum + v.weight, 0);
    const random = this.hashString(context.userId || 'anonymous') % totalWeight;

    let accumulated = 0;
    for (const variant of variants) {
      accumulated += variant.weight;
      if (random < accumulated) {
        return variant.key;
      }
    }

    return variants[variants.length - 1].key;
  }
}

export const flagEvaluator = new FlagEvaluator();
export default flagEvaluator;
