import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { env } from '@autocash/config';
import { logger } from '@autocash/core';
import { AIClientConfig, AIMessage, AIResponse, AIStreamChunk } from './types';

export class AIClient {
  private anthropic?: Anthropic;
  private openai?: OpenAI;
  private config: Required<AIClientConfig>;

  constructor(config: AIClientConfig) {
    this.config = {
      model: config.provider === 'anthropic' ? 'claude-sonnet-4-20250514' : 'gpt-4-turbo',
      maxTokens: 4096,
      temperature: 0.7,
      ...config,
    };

    if (config.provider === 'anthropic') {
      this.anthropic = new Anthropic({
        apiKey: config.apiKey || env.ANTHROPIC_API_KEY,
      });
    } else if (config.provider === 'openai') {
      this.openai = new OpenAI({
        apiKey: config.apiKey || env.OPENAI_API_KEY,
      });
    }
  }

  async complete(
    messages: AIMessage[],
    options?: {
      model?: string;
      maxTokens?: number;
      temperature?: number;
      system?: string;
    },
  ): Promise<AIResponse> {
    try {
      if (this.config.provider === 'anthropic') {
        return this.completeAnthropic(messages, options);
      } else {
        return this.completeOpenAI(messages, options);
      }
    } catch (error) {
      logger.error({ error, provider: this.config.provider }, 'AI completion failed');
      throw error;
    }
  }

  private async completeAnthropic(
    messages: AIMessage[],
    options?: {
      model?: string;
      maxTokens?: number;
      temperature?: number;
      system?: string;
    },
  ): Promise<AIResponse> {
    const systemMessage = options?.system || messages.find(m => m.role === 'system')?.content;
    const userMessages = messages.filter(m => m.role !== 'system');

    const response = await this.anthropic!.messages.create({
      model: options?.model || this.config.model,
      max_tokens: options?.maxTokens || this.config.maxTokens,
      temperature: options?.temperature ?? this.config.temperature,
      system: systemMessage,
      messages: userMessages.map(m => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      })),
    });

    const content = response.content[0];
    if (content.type !== 'text') {
      throw new Error('Unexpected response type');
    }

    return {
      content: content.text,
      usage: {
        promptTokens: response.usage.input_tokens,
        completionTokens: response.usage.output_tokens,
        totalTokens: response.usage.input_tokens + response.usage.output_tokens,
      },
      model: response.model,
      stopReason: response.stop_reason || undefined,
    };
  }

  private async completeOpenAI(
    messages: AIMessage[],
    options?: {
      model?: string;
      maxTokens?: number;
      temperature?: number;
      system?: string;
    },
  ): Promise<AIResponse> {
    const formattedMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [];

    if (options?.system) {
      formattedMessages.push({ role: 'system', content: options.system });
    }

    for (const msg of messages) {
      formattedMessages.push({ role: msg.role, content: msg.content });
    }

    const response = await this.openai!.chat.completions.create({
      model: options?.model || this.config.model,
      messages: formattedMessages,
      max_tokens: options?.maxTokens || this.config.maxTokens,
      temperature: options?.temperature ?? this.config.temperature,
    });

    const choice = response.choices[0];
    if (!choice.message.content) {
      throw new Error('No content in response');
    }

    return {
      content: choice.message.content,
      usage: {
        promptTokens: response.usage?.prompt_tokens || 0,
        completionTokens: response.usage?.completion_tokens || 0,
        totalTokens: response.usage?.total_tokens || 0,
      },
      model: response.model,
      stopReason: choice.finish_reason || undefined,
    };
  }

  async *stream(
    messages: AIMessage[],
    options?: {
      model?: string;
      maxTokens?: number;
      temperature?: number;
      system?: string;
    },
  ): AsyncGenerator<AIStreamChunk> {
    if (this.config.provider === 'anthropic') {
      yield* this.streamAnthropic(messages, options);
    } else {
      yield* this.streamOpenAI(messages, options);
    }
  }

  private async *streamAnthropic(
    messages: AIMessage[],
    options?: {
      model?: string;
      maxTokens?: number;
      temperature?: number;
      system?: string;
    },
  ): AsyncGenerator<AIStreamChunk> {
    const systemMessage = options?.system || messages.find(m => m.role === 'system')?.content;
    const userMessages = messages.filter(m => m.role !== 'system');

    const stream = this.anthropic!.messages.stream({
      model: options?.model || this.config.model,
      max_tokens: options?.maxTokens || this.config.maxTokens,
      temperature: options?.temperature ?? this.config.temperature,
      system: systemMessage,
      messages: userMessages.map(m => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      })),
    });

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        yield { type: 'text', content: event.delta.text };
      }
    }

    yield { type: 'done' };
  }

  private async *streamOpenAI(
    messages: AIMessage[],
    options?: {
      model?: string;
      maxTokens?: number;
      temperature?: number;
      system?: string;
    },
  ): AsyncGenerator<AIStreamChunk> {
    const formattedMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [];

    if (options?.system) {
      formattedMessages.push({ role: 'system', content: options.system });
    }

    for (const msg of messages) {
      formattedMessages.push({ role: msg.role, content: msg.content });
    }

    const stream = await this.openai!.chat.completions.create({
      model: options?.model || this.config.model,
      messages: formattedMessages,
      max_tokens: options?.maxTokens || this.config.maxTokens,
      temperature: options?.temperature ?? this.config.temperature,
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        yield { type: 'text', content };
      }
    }

    yield { type: 'done' };
  }

  static fromEnv(provider: 'anthropic' | 'openai' = 'anthropic'): AIClient {
    return new AIClient({
      provider,
      apiKey: provider === 'anthropic' ? env.ANTHROPIC_API_KEY! : env.OPENAI_API_KEY!,
    });
  }
}
