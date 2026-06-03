import { v4 as uuid } from 'uuid';
import { AIClient } from './client';
import { logger } from '@autocash/core';
import {
  AgentConfig,
  AgentRole,
  AgentTask,
  AgentResult,
  AIMessage,
  AgentTool,
  DEMAND_ANALYSIS_PROMPT,
  OFFER_GENERATION_PROMPT,
  CONTENT_CREATION_PROMPT,
  CLIENT_COMMUNICATION_PROMPT,
} from './types';

// ============================================================================
// Agent Orchestrator
// ============================================================================

export class AgentOrchestrator {
  private client: AIClient;
  private agents: Map<AgentRole, AgentConfig> = new Map();

  constructor(client?: AIClient) {
    this.client = client || AIClient.fromEnv();
    this.registerDefaultAgents();
  }

  private registerDefaultAgents(): void {
    // Demand Hunter Agent
    this.registerAgent({
      role: 'demand-hunter',
      model: 'claude-sonnet-4-20250514',
      temperature: 0.3,
      maxTokens: 2048,
    });

    // Offer Generator Agent
    this.registerAgent({
      role: 'offer-generator',
      model: 'claude-sonnet-4-20250514',
      temperature: 0.7,
      maxTokens: 4096,
    });

    // Content Writer Agent
    this.registerAgent({
      role: 'content-writer',
      model: 'claude-sonnet-4-20250514',
      temperature: 0.8,
      maxTokens: 4096,
    });

    // Client Handler Agent
    this.registerAgent({
      role: 'client-handler',
      model: 'claude-sonnet-4-20250514',
      temperature: 0.5,
      maxTokens: 2048,
    });

    // Delivery Agent
    this.registerAgent({
      role: 'delivery-agent',
      model: 'claude-sonnet-4-20250514',
      temperature: 0.3,
      maxTokens: 4096,
    });

    // Growth Agent
    this.registerAgent({
      role: 'growth-agent',
      model: 'claude-sonnet-4-20250514',
      temperature: 0.8,
      maxTokens: 4096,
    });
  }

  registerAgent(config: AgentConfig): void {
    this.agents.set(config.role, config);
  }

  async executeTask(
    role: AgentRole,
    task: AgentTask,
    tools?: AgentTool[],
  ): Promise<AgentResult> {
    const startTime = Date.now();
    const agentConfig = this.agents.get(role);

    if (!agentConfig) {
      throw new Error(`Agent ${role} not registered`);
    }

    logger.info({ taskId: task.id, role, type: task.type }, 'Executing agent task');

    try {
      const prompt = this.buildPrompt(role, task);
      const messages: AIMessage[] = [
        { role: 'system', content: prompt.system },
        { role: 'user', content: prompt.user },
      ];

      const response = await this.client.complete(messages, {
        model: agentConfig.model,
        temperature: agentConfig.temperature,
        maxTokens: agentConfig.maxTokens,
      });

      const output = this.parseResponse(response.content);
      const durationMs = Date.now() - startTime;

      // Calculate cost (rough estimate)
      const costPerToken = 0.000003; // $3 per million tokens
      const costUsd = response.usage.totalTokens * costPerToken;

      return {
        taskId: task.id,
        status: 'success',
        output,
        metadata: {
          model: response.model,
          tokensUsed: response.usage.totalTokens,
          durationMs,
          costUsd,
        },
      };
    } catch (error) {
      const durationMs = Date.now() - startTime;
      logger.error({ taskId: task.id, role, error }, 'Agent task failed');

      return {
        taskId: task.id,
        status: 'error',
        output: {},
        error: error instanceof Error ? error.message : 'Unknown error',
        metadata: {
          model: agentConfig.model || 'unknown',
          tokensUsed: 0,
          durationMs,
          costUsd: 0,
        },
      };
    }
  }

  async executeWorkflow(
    steps: Array<{ role: AgentRole; task: Omit<AgentTask, 'id'> }>,
  ): Promise<AgentResult[]> {
    const results: AgentResult[] = [];

    for (const step of steps) {
      const task: AgentTask = {
        ...step.task,
        id: uuid(),
      };

      const result = await this.executeTask(step.role, task);
      results.push(result);

      if (result.status === 'error') {
        logger.error({ step: step.role }, 'Workflow step failed, continuing...');
      }
    }

    return results;
  }

  private buildPrompt(
    role: AgentRole,
    task: AgentTask,
  ): { system: string; user: string } {
    let template;
    let variables: Record<string, string>;

    switch (role) {
      case 'demand-hunter':
        template = DEMAND_ANALYSIS_PROMPT;
        variables = {
          title: task.input.title as string || '',
          description: task.input.description as string || '',
          source: task.input.source as string || '',
          context: JSON.stringify(task.context || {}),
        };
        break;

      case 'offer-generator':
        template = OFFER_GENERATION_PROMPT;
        variables = {
          opportunity: JSON.stringify(task.input),
          clientContext: JSON.stringify(task.context || {}),
          budgetRange: task.input.budgetRange as string || 'Not specified',
          requirements: task.input.requirements as string || '',
        };
        break;

      case 'content-writer':
        template = CONTENT_CREATION_PROMPT;
        variables = {
          contentType: task.input.contentType as string || 'blog post',
          topic: task.input.topic as string || '',
          audience: task.input.audience as string || 'general',
          tone: task.input.tone as string || 'professional',
          keywords: task.input.keywords as string || '',
          length: task.input.length as string || '500-1000 words',
        };
        break;

      case 'client-handler':
        template = CLIENT_COMMUNICATION_PROMPT;
        variables = {
          clientName: task.input.clientName as string || 'Client',
          situation: task.input.situation as string || '',
          channel: task.input.channel as string || 'email',
          history: JSON.stringify(task.context?.history || []),
          goal: task.input.goal as string || '',
        };
        break;

      default:
        template = DEMAND_ANALYSIS_PROMPT;
        variables = {
          title: task.type,
          description: JSON.stringify(task.input),
          source: 'internal',
          context: JSON.stringify(task.context || {}),
        };
    }

    let system = template.systemPrompt;
    let user = template.userPrompt;

    for (const [key, value] of Object.entries(variables)) {
      system = system.replace(`{${key}}`, value);
      user = user.replace(`{${key}}`, value);
    }

    return { system, user };
  }

  private parseResponse(content: string): Record<string, unknown> {
    // Try to extract JSON from response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch {
        // Fall through
      }
    }

    // Return content as text if JSON parsing fails
    return { text: content };
  }
}
