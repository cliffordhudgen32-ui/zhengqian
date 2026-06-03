import { v4 as uuid } from 'uuid';
import { AgentOrchestrator } from '@autocash/ai';
import { logger } from '@autocash/core';
import { AgentListing } from './types';

export class AgentStore {
  private agents: Map<string, AgentListing> = new Map();
  private orchestrator: AgentOrchestrator;

  constructor() {
    this.orchestrator = new AgentOrchestrator();
    this.registerDefaultAgents();
  }

  // ============================================================================
  // Agent Management
  // ============================================================================

  registerAgent(agent: Omit<AgentListing, 'id' | 'rating' | 'usageCount'>): string {
    const id = uuid();
    const fullAgent: AgentListing = {
      ...agent,
      id,
      rating: 0,
      usageCount: 0,
    };
    this.agents.set(id, fullAgent);
    return id;
  }

  getAgent(id: string): AgentListing | undefined {
    return this.agents.get(id);
  }

  listAgents(filters?: {
    role?: string;
    search?: string;
    freeOnly?: boolean;
  }): AgentListing[] {
    let agents = Array.from(this.agents.values());

    if (filters?.role) {
      agents = agents.filter((a) => a.role === filters.role);
    }

    if (filters?.search) {
      const search = filters.search.toLowerCase();
      agents = agents.filter(
        (a) =>
          a.name.toLowerCase().includes(search) ||
          a.description.toLowerCase().includes(search)
      );
    }

    if (filters?.freeOnly) {
      agents = agents.filter((a) => a.pricing.model === 'free');
    }

    return agents.sort((a, b) => b.usageCount - a.usageCount);
  }

  incrementUsage(id: string): void {
    const agent = this.agents.get(id);
    if (agent) {
      agent.usageCount++;
    }
  }

  // ============================================================================
  // Agent Execution
  // ============================================================================

  async executeAgent(
    agentId: string,
    input: Record<string, unknown>,
  ): Promise<{ output: unknown; cost: number }> {
    const agent = this.agents.get(agentId);
    if (!agent) {
      throw new Error(`Agent ${agentId} not found`);
    }

    this.incrementUsage(agentId);

    const result = await this.orchestrator.executeTask(agent.role as any, {
      id: `marketplace-${agentId}-${Date.now()}`,
      type: agent.role,
      input,
    });

    return {
      output: result.output,
      cost: result.metadata.costUsd,
    };
  }

  // ============================================================================
  // Default Agents
  // ============================================================================

  private registerDefaultAgents(): void {
    // SEO Content Writer
    this.registerAgent({
      name: 'SEO Content Writer',
      description: 'Creates SEO-optimized blog posts and articles',
      role: 'content-writer',
      capabilities: ['blog-writing', 'seo-optimization', 'keyword-research'],
      pricing: { model: 'per_use', amount: 0.01 },
      author: 'AutoCash',
      status: 'published',
    });

    // Cold Email Writer
    this.registerAgent({
      name: 'Cold Email Writer',
      description: 'Writes personalized cold outreach emails',
      role: 'client-handler',
      capabilities: ['email-writing', 'personalization', 'follow-up'],
      pricing: { model: 'per_use', amount: 0.005 },
      author: 'AutoCash',
      status: 'published',
    });

    // Proposal Generator
    this.registerAgent({
      name: 'Proposal Generator',
      description: 'Creates professional project proposals',
      role: 'offer-generator',
      capabilities: ['proposal-writing', 'pricing', 'scope-creation'],
      pricing: { model: 'per_use', amount: 0.02 },
      author: 'AutoCash',
      status: 'published',
    });

    // Demand Analyzer
    this.registerAgent({
      name: 'Demand Analyzer',
      description: 'Analyzes and scores business opportunities',
      role: 'demand-hunter',
      capabilities: ['demand-analysis', 'scoring', 'qualification'],
      pricing: { model: 'per_use', amount: 0.005 },
      author: 'AutoCash',
      status: 'published',
    });

    // Social Media Manager
    this.registerAgent({
      name: 'Social Media Manager',
      description: 'Creates and schedules social media content',
      role: 'growth-agent',
      capabilities: ['content-creation', 'scheduling', 'analytics'],
      pricing: { model: 'subscription', amount: 29 },
      author: 'AutoCash',
      status: 'published',
    });
  }
}
