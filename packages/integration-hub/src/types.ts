export type IntegrationType = 'slack' | 'discord' | 'telegram' | 'webhook' | 'email';

export interface Integration {
  id: string;
  tenantId: string;
  type: IntegrationType;
  name: string;
  config: IntegrationConfig;
  enabled: boolean;
  lastSyncAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface IntegrationConfig {
  slack?: SlackConfig;
  discord?: DiscordConfig;
  telegram?: TelegramConfig;
  webhook?: WebhookConfig;
}

export interface SlackConfig {
  botToken: string;
  signingSecret: string;
  appId: string;
  channels?: string[];
}

export interface DiscordConfig {
  botToken: string;
  guildId?: string;
  channels?: string[];
}

export interface TelegramConfig {
  botToken: string;
  webhookUrl?: string;
  chatIds?: string[];
}

export interface WebhookConfig {
  url: string;
  secret?: string;
  headers?: Record<string, string>;
}

export interface IntegrationEvent {
  integrationId: string;
  type: string;
  data: Record<string, unknown>;
  timestamp: Date;
}

export interface MessagePayload {
  channel?: string;
  text?: string;
  blocks?: unknown[];
  attachments?: unknown[];
  embed?: {
    title?: string;
    description?: string;
    color?: number;
    fields?: Array<{ name: string; value: string; inline?: boolean }>;
  };
}
