import { v4 as uuid } from 'uuid';
import { prisma, WorkflowStatus } from '@autocash/database';
import { queueManager, QUEUE_NAMES } from '@autocash/queue';
import { AgentOrchestrator } from '@autocash/ai';
import { logger } from '@autocash/core';
import { Automation, Trigger, Action, WorkflowRun } from './types';
import { TriggerManager } from './triggers';
import { ActionExecutor } from './actions';

export class AutomationEngine {
  private automations: Map<string, Automation> = new Map();
  private triggerManager: TriggerManager;
  private actionExecutor: ActionExecutor;
  private agentOrchestrator: AgentOrchestrator;
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
    this.triggerManager = new TriggerManager();
    this.actionExecutor = new ActionExecutor(tenantId);
    this.agentOrchestrator = new AgentOrchestrator();
  }

  // ============================================================================
  // Automation Management
  // ============================================================================

  async createAutomation(data: {
    name: string;
    description?: string;
    triggers: Trigger[];
    actions: Action[];
  }): Promise<string> {
    const id = uuid();
    const automation: Automation = {
      id,
      tenantId: this.tenantId,
      name: data.name,
      description: data.description,
      triggers: data.triggers,
      actions: data.actions,
      enabled: true,
      runCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.automations.set(id, automation);

    // Save to database
    await prisma.workflow.create({
      data: {
        tenantId: this.tenantId,
        name: data.name,
        description: data.description,
        trigger: data.triggers as any,
        steps: data.actions as any,
        status: 'ACTIVE',
      },
    });

    // Register triggers
    for (const trigger of data.triggers) {
      await this.triggerManager.register(trigger, (data) =>
        this.executeAutomation(id, data)
      );
    }

    logger.info('Automation created', { id, name: data.name });
    return id;
  }

  async updateAutomation(
    id: string,
    data: Partial<{
      name: string;
      description: string;
      triggers: Trigger[];
      actions: Action[];
      enabled: boolean;
    }>
  ): Promise<void> {
    const automation = this.automations.get(id);
    if (!automation) {
      throw new Error(`Automation ${id} not found`);
    }

    if (data.name) automation.name = data.name;
    if (data.description !== undefined) automation.description = data.description;
    if (data.triggers) {
      automation.triggers = data.triggers;
      // Re-register triggers
      await this.triggerManager.unregisterAll(id);
      for (const trigger of data.triggers) {
        await this.triggerManager.register(trigger, (triggerData) =>
          this.executeAutomation(id, triggerData)
        );
      }
    }
    if (data.actions) automation.actions = data.actions;
    if (data.enabled !== undefined) automation.enabled = data.enabled;

    automation.updatedAt = new Date();

    await prisma.workflow.update({
      where: { id },
      data: {
        name: automation.name,
        description: automation.description,
        trigger: automation.triggers as any,
        steps: automation.actions as any,
        status: automation.enabled ? 'ACTIVE' : 'INACTIVE',
      },
    });

    logger.info('Automation updated', { id });
  }

  async deleteAutomation(id: string): Promise<void> {
    await this.triggerManager.unregisterAll(id);
    this.automations.delete(id);

    await prisma.workflow.delete({ where: { id } });
    logger.info('Automation deleted', { id });
  }

  async getAutomation(id: string): Promise<Automation | undefined> {
    if (this.automations.has(id)) {
      return this.automations.get(id);
    }

    // Load from database
    const workflow = await prisma.workflow.findUnique({ where: { id } });
    if (!workflow) return undefined;

    const automation: Automation = {
      id: workflow.id,
      tenantId: workflow.tenantId,
      name: workflow.name,
      description: workflow.description || undefined,
      triggers: workflow.trigger as Trigger[],
      actions: workflow.steps as Action[],
      enabled: workflow.status === 'ACTIVE',
      runCount: 0,
      createdAt: workflow.createdAt,
      updatedAt: workflow.updatedAt,
    };

    this.automations.set(id, automation);
    return automation;
  }

  async listAutomations(): Promise<Automation[]> {
    const workflows = await prisma.workflow.findMany({
      where: { tenantId: this.tenantId },
      orderBy: { createdAt: 'desc' },
    });

    return workflows.map((w) => ({
      id: w.id,
      tenantId: w.tenantId,
      name: w.name,
      description: w.description || undefined,
      triggers: w.trigger as Trigger[],
      actions: w.steps as Action[],
      enabled: w.status === 'ACTIVE',
      runCount: 0,
      createdAt: w.createdAt,
      updatedAt: w.updatedAt,
    }));
  }

  // ============================================================================
  // Execution
  // ============================================================================

  async executeAutomation(
    automationId: string,
    triggerData?: Record<string, unknown>
  ): Promise<WorkflowRun> {
    const automation = this.automations.get(automationId);
    if (!automation) {
      throw new Error(`Automation ${automationId} not found`);
    }

    if (!automation.enabled) {
      throw new Error(`Automation ${automationId} is disabled`);
    }

    const runId = uuid();
    const run: WorkflowRun = {
      id: runId,
      automationId,
      status: 'running',
      triggerData,
      results: [],
      startedAt: new Date(),
    };

    logger.info('Automation execution started', { runId, automationId });

    try {
      let currentData = triggerData || {};

      // Execute actions sequentially
      for (const action of automation.actions) {
        try {
          const result = await this.actionExecutor.execute(action, currentData);
          run.results?.push({ actionId: action.id, result });

          // Update data with result for next action
          if (result && typeof result === 'object') {
            currentData = { ...currentData, ...result };
          }
        } catch (error) {
          logger.error({ actionId: action.id, error }, 'Action execution failed');

          if (action.onError) {
            // Continue to error handler
            const errorAction = automation.actions.find((a) => a.id === action.onError);
            if (errorAction) {
              await this.actionExecutor.execute(errorAction, {
                ...currentData,
                error: (error as Error).message,
              });
            }
          } else {
            throw error;
          }
        }
      }

      run.status = 'completed';
      run.completedAt = new Date();
      run.duration = run.completedAt.getTime() - run.startedAt.getTime();

      // Update automation run count
      automation.runCount++;
      automation.lastRunAt = new Date();

      logger.info('Automation execution completed', {
        runId,
        automationId,
        duration: run.duration,
      });
    } catch (error) {
      run.status = 'failed';
      run.error = (error as Error).message;
      run.completedAt = new Date();
      run.duration = run.completedAt.getTime() - run.startedAt.getTime();

      logger.error('Automation execution failed', { runId, automationId, error });
    }

    return run;
  }

  // ============================================================================
  // Triggers
  // ============================================================================

  async triggerManual(automationId: string): Promise<WorkflowRun> {
    return this.executeAutomation(automationId, { source: 'manual' });
  }

  async triggerWebhook(
    automationId: string,
    path: string,
    data: Record<string, unknown>
  ): Promise<WorkflowRun> {
    return this.executeAutomation(automationId, { source: 'webhook', path, ...data });
  }

  async triggerEvent(
    automationId: string,
    eventType: string,
    eventData: Record<string, unknown>
  ): Promise<WorkflowRun> {
    return this.executeAutomation(automationId, { source: 'event', eventType, ...eventData });
  }

  // ============================================================================
  // Stats
  // ============================================================================

  async getStats(): Promise<{
    total: number;
    active: number;
    totalRuns: number;
    successRate: number;
  }> {
    const automations = await this.listAutomations();
    const active = automations.filter((a) => a.enabled).length;
    const totalRuns = automations.reduce((sum, a) => sum + a.runCount, 0);

    const runs = await prisma.agentRun.findMany({
      where: { tenantId: this.tenantId },
    });

    const successfulRuns = runs.filter((r) => r.status === 'COMPLETED').length;
    const successRate = runs.length > 0 ? (successfulRuns / runs.length) * 100 : 0;

    return {
      total: automations.length,
      active,
      totalRuns,
      successRate,
    };
  }
}
