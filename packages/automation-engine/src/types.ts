import { z } from 'zod';

// ============================================================================
// Trigger Types
// ============================================================================

export type TriggerType =
  | 'schedule'
  | 'webhook'
  | 'event'
  | 'manual'
  | 'condition';

export interface Trigger {
  id: string;
  type: TriggerType;
  config: ScheduleConfig | WebhookConfig | EventConfig | ConditionConfig;
  enabled: boolean;
}

export interface ScheduleConfig {
  cron: string;
  timezone?: string;
}

export interface WebhookConfig {
  path: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  secret?: string;
}

export interface EventConfig {
  eventType: string;
  filter?: Record<string, unknown>;
}

export interface ConditionConfig {
  field: string;
  operator: 'eq' | 'neq' | 'gt' | 'lt' | 'gte' | 'lte' | 'contains';
  value: unknown;
}

// ============================================================================
// Action Types
// ============================================================================

export type ActionType =
  | 'http_request'
  | 'send_email'
  | 'run_agent'
  | 'update_database'
  | 'send_notification'
  | 'transform_data'
  | 'wait'
  | 'condition'
  | 'parallel'
  | 'webhook';

export interface Action {
  id: string;
  type: ActionType;
  config: Record<string, unknown>;
  next?: string;
  onError?: string;
}

export interface HttpRequestConfig {
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  headers?: Record<string, string>;
  body?: unknown;
}

export interface SendEmailConfig {
  to: string | string[];
  subject: string;
  template?: string;
  body?: string;
}

export interface RunAgentConfig {
  agentRole: string;
  input: Record<string, unknown>;
}

export interface UpdateDatabaseConfig {
  model: string;
  operation: 'create' | 'update' | 'delete';
  data?: Record<string, unknown>;
  where?: Record<string, unknown>;
}

export interface SendNotificationConfig {
  type: string;
  title: string;
  message: string;
  channels?: string[];
}

export interface TransformDataConfig {
  expression: string;
  outputField: string;
}

// ============================================================================
// Workflow Types
// ============================================================================

export interface Automation {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  triggers: Trigger[];
  actions: Action[];
  enabled: boolean;
  lastRunAt?: Date;
  runCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  variables?: Record<string, unknown>;
}

export interface WorkflowNode {
  id: string;
  type: 'trigger' | 'action' | 'condition' | 'delay';
  position: { x: number; y: number };
  data: Record<string, unknown>;
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  condition?: string;
}

export interface WorkflowRun {
  id: string;
  automationId: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  triggerData?: Record<string, unknown>;
  results?: Record<string, unknown>[];
  error?: string;
  startedAt: Date;
  completedAt?: Date;
  duration?: number;
}
