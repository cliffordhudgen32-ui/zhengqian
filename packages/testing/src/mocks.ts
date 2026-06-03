import { LLMProvider } from '@autocash/ai';
import { logger } from '@autocash/core';

export class MockAIProvider implements LLMProvider {
  name = 'mock';
  private responses: Map<string, string> = new Map();
  private callCount = 0;
  private totalTokens = 0;

  constructor() {
    this.setupDefaultResponses();
  }

  private setupDefaultResponses(): void {
    this.responses.set('demand-analysis', JSON.stringify({
      score: 75,
      urgency: 'MEDIUM',
      category: 'web-development',
      estimatedBudget: { min: 1000, max: 5000, currency: 'USD' },
      recommendations: ['Quick response needed', 'High-value opportunity'],
      risks: ['Budget constraints'],
      fitScore: 80,
      summary: 'Good opportunity for web development services',
    }));

    this.responses.set('offer-generation', JSON.stringify({
      title: 'Professional Web Development Services',
      description: 'We will build a modern, responsive website for your business.',
      deliverables: [
        { name: 'Custom Design', description: 'Unique, branded design', timeline: '1 week' },
        { name: 'Development', description: 'Full-stack implementation', timeline: '2 weeks' },
      ],
      pricing: { base: 3000, discount: 0, final: 3000, currency: 'USD', model: 'FIXED' },
      timeline: '3 weeks',
      valueProps: ['Professional quality', 'Timely delivery'],
      risks: [],
      nextSteps: ['Review proposal', 'Schedule call'],
    }));
  }

  setResponse(key: string, response: string): void {
    this.responses.set(key, response);
  }

  async complete(params: {
    model: string;
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
    temperature?: number;
    maxTokens?: number;
  }): Promise<{
    content: string;
    usage?: { prompt: number; completion: number; total: number };
  }> {
    this.callCount++;

    // Get last user message
    const lastUserMessage = params.messages.find((m) => m.role === 'user');
    const content = lastUserMessage?.content || '';

    // Find matching response
    let response = 'Mock response';
    for (const [key, value] of this.responses.entries()) {
      if (content.toLowerCase().includes(key.toLowerCase())) {
        response = value;
        break;
      }
    }

    const tokens = Math.floor(Math.random() * 100) + 50;
    this.totalTokens += tokens;

    return {
      content: response,
      usage: {
        prompt: tokens,
        completion: Math.floor(Math.random() * 200) + 100,
        total: tokens + Math.floor(Math.random() * 200) + 100,
      },
    };
  }

  getStats(): { callCount: number; totalTokens: number } {
    return {
      callCount: this.callCount,
      totalTokens: this.totalTokens,
    };
  }

  reset(): void {
    this.callCount = 0;
    this.totalTokens = 0;
  }
}

export class MockWebhookProvider {
  private deliveries: Array<{
    url: string;
    payload: unknown;
    timestamp: Date;
  }> = [];

  async deliver(url: string, payload: unknown): Promise<{ success: boolean; status: number }> {
    this.deliveries.push({
      url,
      payload,
      timestamp: new Date(),
    });

    return { success: true, status: 200 };
  }

  getDeliveries(): typeof this.deliveries {
    return this.deliveries;
  }

  reset(): void {
    this.deliveries = [];
  }
}
