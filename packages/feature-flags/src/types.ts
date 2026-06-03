export interface FeatureFlag {
  id: string;
  name: string;
  key: string;
  description?: string;
  enabled: boolean;
  rules?: FlagRule[];
  variants?: FlagVariant[];
  createdAt: Date;
  updatedAt: Date;
}

export interface FlagRule {
  id: string;
  attribute: string;
  operator: 'eq' | 'neq' | 'in' | 'not_in' | 'gt' | 'lt' | 'contains';
  value: unknown;
  variant?: string;
  percentage?: number;
}

export interface FlagVariant {
  key: string;
  name: string;
  payload?: unknown;
  weight: number;
}

export interface EvaluationContext {
  userId?: string;
  tenantId?: string;
  attributes?: Record<string, unknown>;
}

export interface EvaluationResult {
  flagKey: string;
  enabled: boolean;
  variant?: string;
  payload?: unknown;
}
