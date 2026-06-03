import { v4 as uuid } from 'uuid';
import { prisma, AgentType, AgentRunStatus } from '@autocash/database';
import { AIClient } from '@autocash/ai';
import { logger } from '@autocash/core';
import { ToolRegistry } from './tools';
import { AgentDefinition, AgentState, AgentMessage, AgentEvent } from './types';

export class AgentRuntime {
  private client: AIClient;
  private toolRegistry: ToolRegistry;
  private agents: Map<string, AgentDefinition> = new Map();
  private states: Map<string, AgentState> = new Map();
  private eventHandlers: Map<string, (event: AgentEvent) => void> = new Map();

  constructor() {
    this.client = AIClient.fromEnv();
    this.toolRegistry = new ToolRegistry();
    this.registerDefaultTools();
  }

  // ============================================================================
  // Agent Management
  // ============================================================================

  registerAgent(definition: AgentDefinition): void {
    this.agents.set(definition.id, definition);
    logger.info('Agent registered', { agentId: definition.id, name: definition.name });
  }

  getAgent(agentId: string): AgentDefinition | undefined {
    return this.agents.get(agentId);
  }

  listAgents(): AgentDefinition[] {
    return Array.from(this.agents.values());
  }

  // ============================================================================
  // Execution
  // ============================================================================

  async execute(
    agentId: string,
    input: string | Record<string, unknown>,
    context?: Record<string, unknown>,
  ): Promise<{
    output: string;
    state: AgentState;
    cost: number;
  }> {
    const definition = this.agents.get(agentId);
    if (!definition) {
      throw new Error(`Agent ${agentId} not registered`);
    }

    // Initialize state
    const stateId = uuid();
    const state: AgentState = {
      id: stateId,
      agentId,
      status: 'running',
      iterations: 0,
      totalTokens: 0,
      totalCost: 0,
      history: [],
      metadata: context || {},
    };
    this.states.set(stateId, state);

    // Emit started event
    this.emit({ type: 'started', agentId, timestamp: new Date(), data: { stateId } });

    try {
      const inputText = typeof input === 'string' ? input : JSON.stringify(input);
      const messages: AgentMessage[] = [
        { role: 'system', content: definition.systemPrompt },
        { role: 'user', content: inputText, timestamp: new Date() },
      ];

      state.history = messages;
      const maxIterations = definition.maxIterations || 10;

      // Agent loop
      for (let i = 0; i < maxIterations; i++) {
        state.iterations = i + 1;

        // Get available tools
        const tools = definition.tools
          .map((name) => this.toolRegistry.getTool(name))
          .filter(Boolean);

        // Call AI
        const response = await this.client.complete(
          messages.map((m) => ({ role: m.role as any, content: m.content })),
          {
            model: definition.model,
            temperature: definition.temperature,
            maxTokens: definition.maxTokens,
          },
        );

        state.totalTokens += response.usage.totalTokens;

        // Parse response
        const assistantMessage: AgentMessage = {
          role: 'assistant',
          content: response.content,
          timestamp: new Date(),
        };
        messages.push(assistantMessage);
        state.history.push(assistantMessage);

        // Emit message event
        this.emit({
          type: 'message',
          agentId,
          timestamp: new Date(),
          data: { message: response.content },
        });

        // Check if done (no tool calls)
        if (!response.content.includes('```tool') && !response.content.includes('[')) {
          state.status = 'completed';
          break;
        }

        // Execute tool calls if present
        const toolCalls = this.parseToolCalls(response.content);
        if (toolCalls.length === 0) {
          state.status = 'completed';
          break;
        }

        for (const toolCall of toolCalls) {
          const tool = this.toolRegistry.getTool(toolCall.name);
          if (tool) {
            const toolContext = {
              tenantId: context?.tenantId as string || '',
              userId: context?.userId as string,
              agentId,
              metadata: context || {},
            };

            try {
              const toolResult = await tool.execute(toolCall.arguments, toolContext);

              const toolMessage: AgentMessage = {
                role: 'tool',
                content: JSON.stringify(toolResult),
                toolCall: {
                  id: uuid(),
                  name: toolCall.name,
                  arguments: toolCall.arguments,
                },
                timestamp: new Date(),
              };
              messages.push(toolMessage);
              state.history.push(toolMessage);

              this.emit({
                type: 'tool_call',
                agentId,
                timestamp: new Date(),
                data: { tool: toolCall.name, result: toolResult },
              });
            } catch (error) {
              logger.error({ tool: toolCall.name, error }, 'Tool execution failed');
            }
          }
        }
      }

      // Calculate cost
      const costPerToken = 0.000003;
      state.totalCost = state.totalTokens * costPerToken;

      // Get final output
      const lastAssistant = messages.filter((m) => m.role === 'assistant').pop();
      const output = lastAssistant?.content || 'No output';

      return { output, state, cost: state.totalCost };
    } catch (error) {
      state.status = 'error';
      this.emit({
        type: 'error',
        agentId,
        timestamp: new Date(),
        data: { error: (error as Error).message },
      });
      throw error;
    }
  }

  // ============================================================================
  // Tool Parsing
  // ============================================================================

  private parseToolCalls(content: string): Array<{ name: string; arguments: Record<string, unknown> }> {
    const toolCalls: Array<{ name: string; arguments: Record<string, unknown> }> = [];

    // Parse ```tool blocks
    const toolBlockRegex = /```tool\n([\s\S]*?)\n```/g;
    let match;
    while ((match = toolBlockRegex.exec(content)) !== null) {
      try {
        const parsed = JSON.parse(match[1]);
        toolCalls.push({
          name: parsed.name,
          arguments: parsed.arguments || {},
        });
      } catch {
        // Ignore parse errors
      }
    }

    return toolCalls;
  }

  // ============================================================================
  // Event Handling
  // ============================================================================

  on(eventType: string, handler: (event: AgentEvent) => void): void {
    this.eventHandlers.set(eventType, handler);
  }

  private emit(event: AgentEvent): void {
    const handler = this.eventHandlers.get(event.type);
    if (handler) {
      handler(event);
    }
  }

  // ============================================================================
  // State Management
  // ============================================================================

  getState(stateId: string): AgentState | undefined {
    return this.states.get(stateId);
  }

  pauseAgent(stateId: string): void {
    const state = this.states.get(stateId);
    if (state) {
      state.status = 'paused';
    }
  }

  resumeAgent(stateId: string): void {
    const state = this.states.get(stateId);
    if (state && state.status === 'paused') {
      state.status = 'running';
    }
  }

  // ============================================================================
  // Default Tools
  // ============================================================================

  private registerDefaultTools(): void {
    // Web search tool
    this.toolRegistry.register({
      name: 'web_search',
      description: 'Search the web for information',
      parameters: {
        query: { type: 'string', description: 'Search query' },
      },
      execute: async (params) => {
        // Placeholder - would integrate with search API
        return { results: [`Search results for: ${params.query}`] };
      },
    });

    // Database query tool
    this.toolRegistry.register({
      name: 'database_query',
      description: 'Query the database',
      parameters: {
        table: { type: 'string', description: 'Table name' },
        filter: { type: 'object', description: 'Filter conditions' },
      },
      execute: async (params, context) => {
        // Placeholder - would execute actual query
        return { rows: [] };
      },
    });

    // Send email tool
    this.toolRegistry.register({
      name: 'send_email',
      description: 'Send an email',
      parameters: {
        to: { type: 'string', description: 'Recipient email' },
        subject: { type: 'string', description: 'Email subject' },
        body: { type: 'string', description: 'Email body' },
      },
      execute: async (params) => {
        // Placeholder - would send actual email
        return { sent: true, messageId: uuid() };
      },
    });
  }
}
