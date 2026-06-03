import { z } from 'zod';

// ============================================================================
// AI Client Types
// ============================================================================

export interface AIClientConfig {
  provider: 'anthropic' | 'openai';
  apiKey: string;
  model?: string;
  maxTokens?: number;
  temperature?: number;
}

export interface AIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AIResponse {
  content: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  model: string;
  stopReason?: string;
}

export interface AIStreamChunk {
  type: 'text' | 'tool_use' | 'error' | 'done';
  content?: string;
  tool?: {
    name: string;
    input: Record<string, unknown>;
  };
  error?: string;
}

// ============================================================================
// Agent Types
// ============================================================================

export const AgentRoleSchema = z.enum([
  'demand-hunter',
  'offer-generator',
  'content-writer',
  'client-handler',
  'delivery-agent',
  'growth-agent',
  'support-agent',
]);

export type AgentRole = z.infer<typeof AgentRoleSchema>;

export interface AgentConfig {
  role: AgentRole;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  tools?: AgentTool[];
  systemPrompt?: string;
}

export interface AgentTool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  execute: (params: Record<string, unknown>) => Promise<unknown>;
}

export interface AgentTask {
  id: string;
  type: string;
  input: Record<string, unknown>;
  context?: Record<string, unknown>;
}

export interface AgentResult {
  taskId: string;
  status: 'success' | 'error' | 'partial';
  output: Record<string, unknown>;
  error?: string;
  metadata: {
    model: string;
    tokensUsed: number;
    durationMs: number;
    costUsd: number;
  };
}

// ============================================================================
// Prompt Templates
// ============================================================================

export interface PromptTemplate {
  name: string;
  description: string;
  systemPrompt: string;
  userPrompt: string;
  variables: string[];
}

export const DEMAND_ANALYSIS_PROMPT: PromptTemplate = {
  name: 'demand-analysis',
  description: 'Analyze a discovered demand/opportunity',
  systemPrompt: `You are an expert business analyst specializing in identifying high-value opportunities.
Your task is to analyze the given demand and provide comprehensive insights.

Output a JSON object with:
- score: Business value score (0-100)
- urgency: LOW, MEDIUM, HIGH, CRITICAL
- category: Industry or service category
- estimatedBudget: { min, max, currency }
- recommendations: Array of actionable recommendations
- risks: Array of potential risks
- fitScore: How well this fits our services (0-100)
- summary: Brief executive summary`,
  userPrompt: `Analyze this demand:

Title: {title}
Description: {description}
Source: {source}
Context: {context}`,
  variables: ['title', 'description', 'source', 'context'],
};

export const OFFER_GENERATION_PROMPT: PromptTemplate = {
  name: 'offer-generation',
  description: 'Generate a service offer/proposal',
  systemPrompt: `You are an expert sales consultant creating compelling service proposals.
Create a detailed, professional offer that addresses the client's needs.

Output a JSON object with:
- title: Compelling offer title
- description: Executive summary
- deliverables: Array of { name, description, timeline }
- pricing: { base, discount, final, currency, model }
- timeline: Overall project timeline
- valueProps: Key value propositions
- risks: Mitigation strategies
- nextSteps: Clear call to action`,
  userPrompt: `Create an offer for this opportunity:

Opportunity: {opportunity}
Client Context: {clientContext}
Budget Range: {budgetRange}
Requirements: {requirements}`,
  variables: ['opportunity', 'clientContext', 'budgetRange', 'requirements'],
};

export const CONTENT_CREATION_PROMPT: PromptTemplate = {
  name: 'content-creation',
  description: 'Create marketing content',
  systemPrompt: `You are an expert content marketer creating high-converting content.
Focus on clarity, persuasion, and value delivery.

Output a JSON object with:
- title: Catchy, SEO-optimized title
- content: Main content in markdown
- excerpt: Brief summary
- keywords: Array of SEO keywords
- cta: Call to action
- metadata: { readability, sentiment, wordCount }`,
  userPrompt: `Create {contentType} content:

Topic: {topic}
Target Audience: {audience}
Tone: {tone}
Keywords: {keywords}
Length: {length}`,
  variables: ['contentType', 'topic', 'audience', 'tone', 'keywords', 'length'],
};

export const CLIENT_COMMUNICATION_PROMPT: PromptTemplate = {
  name: 'client-communication',
  description: 'Generate client communication',
  systemPrompt: `You are a professional client relations expert.
Craft personalized, empathetic, and effective communications.

Output a JSON object with:
- subject: Email/message subject
- content: Main message content
- tone: Professional, friendly, urgent, etc.
- nextSteps: Suggested follow-up actions
- alternatives: Alternative response options`,
  userPrompt: `Generate communication for:

Client: {clientName}
Situation: {situation}
Channel: {channel}
History: {history}
Goal: {goal}`,
  variables: ['clientName', 'situation', 'channel', 'history', 'goal'],
};
