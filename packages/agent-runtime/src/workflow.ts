import { v4 as uuid } from 'uuid';
import { prisma, WorkflowStatus } from '@autocash/database';
import { AgentRuntime } from './runtime';
import { logger } from '@autocash/core';
import { WorkflowDefinition, WorkflowState, WorkflowStep, WorkflowEvent } from './types';

export class WorkflowEngine {
  private agentRuntime: AgentRuntime;
  private workflows: Map<string, WorkflowDefinition> = new Map();
  private states: Map<string, WorkflowState> = new Map();
  private eventHandlers: Map<string, (event: WorkflowEvent) => void> = new Map();

  constructor(agentRuntime: AgentRuntime) {
    this.agentRuntime = agentRuntime;
  }

  // ============================================================================
  // Workflow Management
  // ============================================================================

  registerWorkflow(definition: WorkflowDefinition): void {
    this.workflows.set(definition.id, definition);
    logger.info('Workflow registered', { workflowId: definition.id, name: definition.name });
  }

  async createWorkflow(tenantId: string, definition: Omit<WorkflowDefinition, 'id'>): Promise<string> {
    const workflow = await prisma.workflow.create({
      data: {
        tenantId,
        name: definition.name,
        description: definition.description,
        trigger: definition.trigger as any,
        steps: definition.steps as any,
        status: definition.enabled ? 'ACTIVE' : 'INACTIVE',
      },
    });

    this.workflows.set(workflow.id, { ...definition, id: workflow.id });
    return workflow.id;
  }

  async getWorkflow(workflowId: string): Promise<WorkflowDefinition | undefined> {
    return this.workflows.get(workflowId);
  }

  async listWorkflows(tenantId: string): Promise<WorkflowDefinition[]> {
    const dbWorkflows = await prisma.workflow.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });

    return dbWorkflows.map((w) => ({
      id: w.id,
      name: w.name,
      description: w.description || '',
      steps: w.steps as any[],
      trigger: w.trigger as any,
      enabled: w.status === 'ACTIVE',
    }));
  }

  // ============================================================================
  // Execution
  // ============================================================================

  async execute(
    workflowId: string,
    input: Record<string, unknown>,
    context?: Record<string, unknown>,
  ): Promise<WorkflowState> {
    const definition = this.workflows.get(workflowId);
    if (!definition) {
      throw new Error(`Workflow ${workflowId} not found`);
    }

    // Initialize state
    const stateId = uuid();
    const state: WorkflowState = {
      id: stateId,
      workflowId,
      status: 'running',
      startedAt: new Date(),
    };
    this.states.set(stateId, state);

    // Emit started event
    this.emit({ type: 'started', workflowId, timestamp: new Date(), data: { stateId, input } });

    try {
      let currentData = input;
      let currentStepId = definition.steps[0]?.id;

      // Execute steps
      while (currentStepId) {
        const step = definition.steps.find((s) => s.id === currentStepId);
        if (!step) {
          throw new Error(`Step ${currentStepId} not found`);
        }

        state.currentStep = currentStepId;
        this.emit({ type: 'step_started', workflowId, timestamp: new Date(), data: { stepId: currentStepId } });

        try {
          currentData = await this.executeStep(step, currentData, context);
          this.emit({ type: 'step_completed', workflowId, timestamp: new Date(), data: { stepId: currentStepId, output: currentData } });

          // Move to next step
          currentStepId = step.next;
        } catch (error) {
          logger.error({ stepId: currentStepId, error }, 'Step execution failed');

          if (step.onError) {
            currentStepId = step.onError;
          } else {
            throw error;
          }
        }
      }

      state.status = 'completed';
      state.completedAt = new Date();
      state.output = currentData;

      this.emit({ type: 'completed', workflowId, timestamp: new Date(), data: { output: currentData } });

      return state;
    } catch (error) {
      state.status = 'failed';
      state.completedAt = new Date();
      state.error = (error as Error).message;

      this.emit({ type: 'error', workflowId, timestamp: new Date(), data: { error: (error as Error).message } });

      return state;
    }
  }

  private async executeStep(
    step: WorkflowStep,
    input: Record<string, unknown>,
    context?: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    switch (step.type) {
      case 'agent':
        return this.executeAgentStep(step, input, context);
      case 'condition':
        return this.executeConditionStep(step, input);
      case 'transform':
        return this.executeTransformStep(step, input);
      case 'wait':
        return this.executeWaitStep(step, input);
      case 'webhook':
        return this.executeWebhookStep(step, input);
      default:
        throw new Error(`Unknown step type: ${step.type}`);
    }
  }

  private async executeAgentStep(
    step: WorkflowStep,
    input: Record<string, unknown>,
    context?: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const agentId = step.config.agentId as string;
    const prompt = step.config.prompt as string;

    const result = await this.agentRuntime.execute(agentId, prompt, {
      ...context,
      ...input,
    });

    return { ...input, agentOutput: result.output };
  }

  private async executeConditionStep(
    step: WorkflowStep,
    input: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const condition = step.config.condition as string;
    const field = step.config.field as string;
    const operator = step.config.operator as string;
    const value = step.config.value;

    const fieldValue = input[field];
    let result = false;

    switch (operator) {
      case 'equals':
        result = fieldValue === value;
        break;
      case 'not_equals':
        result = fieldValue !== value;
        break;
      case 'greater_than':
        result = (fieldValue as number) > (value as number);
        break;
      case 'less_than':
        result = (fieldValue as number) < (value as number);
        break;
      case 'contains':
        result = String(fieldValue).includes(String(value));
        break;
    }

    return { ...input, conditionResult: result };
  }

  private async executeTransformStep(
    step: WorkflowStep,
    input: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const transform = step.config.transform as string;

    // Simple template-based transform
    let output = transform;
    for (const [key, value] of Object.entries(input)) {
      output = output.replace(new RegExp(`{{${key}}}`, 'g'), String(value));
    }

    return { ...input, transformed: output };
  }

  private async executeWaitStep(
    step: WorkflowStep,
    input: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const duration = (step.config.duration as number) || 1000;
    await new Promise((resolve) => setTimeout(resolve, duration));
    return input;
  }

  private async executeWebhookStep(
    step: WorkflowStep,
    input: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const url = step.config.url as string;
    const method = (step.config.method as string) || 'POST';

    try {
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });

      const data = await response.json();
      return { ...input, webhookResponse: data };
    } catch (error) {
      logger.error({ url, error }, 'Webhook request failed');
      return { ...input, webhookError: (error as Error).message };
    }
  }

  // ============================================================================
  // State Management
  // ============================================================================

  getState(stateId: string): WorkflowState | undefined {
    return this.states.get(stateId);
  }

  pauseWorkflow(stateId: string): void {
    const state = this.states.get(stateId);
    if (state) {
      state.status = 'paused';
    }
  }

  resumeWorkflow(stateId: string): void {
    const state = this.states.get(stateId);
    if (state && state.status === 'paused') {
      state.status = 'running';
    }
  }

  // ============================================================================
  // Event Handling
  // ============================================================================

  on(eventType: string, handler: (event: WorkflowEvent) => void): void {
    this.eventHandlers.set(eventType, handler);
  }

  private emit(event: WorkflowEvent): void {
    const handler = this.eventHandlers.get(event.type);
    if (handler) {
      handler(event);
    }
  }
}
