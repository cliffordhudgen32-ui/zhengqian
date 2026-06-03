import { z } from 'zod';

// ============================================================================
// Agent Types
// ============================================================================

export interface AgentDefinition {
  id: string;
  name: string;
  description: string;
  role: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  systemPrompt: string;
  tools: string[];
  maxIterations?: number;
  timeout?: number;
}

export interface AgentState {
  id: string;
  agentId: string;
  status: 'idle' | 'running' | 'paused' | 'error';
  currentTask?: string;
  iterations: number;
  totalTokens: number;
  totalCost: number;
  history: AgentMessage[];
  metadata: Record<string, unknown>;
}

export interface AgentMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  toolCall?: {
    id: string;
    name: string;
    arguments: Record<string, unknown>;
  };
  timestamp: Date;
}

// ============================================================================
// Workflow Types
// ============================================================================

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  steps: WorkflowStep[];
  trigger: WorkflowTrigger;
  enabled: boolean;
}

export interface WorkflowStep {
  id: string;
  type: 'agent' | 'condition' | 'transform' | 'wait' | 'webhook';
  config: Record<string, unknown>;
  next?: string;
  onError?: string;
}

export interface WorkflowTrigger {
  type: 'manual' | 'schedule' | 'webhook' | 'event';
  config: Record<string, unknown>;
}

export interface WorkflowState {
  id: string;
  workflowId: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'paused';
  currentStep?: string;
  startedAt: Date;
  completedAt?: Date;
  output?: Record<string, unknown>;
  error?: string;
}

// ============================================================================
// Tool Types
// ============================================================================

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: z.ZodObject<any>;
  execute: (params: Record<string, unknown>, context: ToolContext) => Promise<unknown>;
}

export interface ToolContext {
  tenantId: string;
  userId?: string;
  agentId?: string;
  workflowId?: string;
  metadata: Record<string, unknown>;
}

// ============================================================================
// Event Types
// ============================================================================

export interface AgentEvent {
  type: 'started' | 'message' | 'tool_call' | 'completed' | 'error';
  agentId: string;
  timestamp: Date;
  data: Record<string, unknown>;
}

export interface WorkflowEvent {
  type: 'started' | 'step_started' | 'step_completed' | 'completed' | 'error';
  workflowId: string;
  timestamp: Date;
  data: Record<string, unknown>;
}
