export interface WebhookPayload {
  event: string;
  timestamp: string;
  data: Record<string, unknown>;
  tenantId: string;
}

export interface WebhookEvent {
  id: string;
  tenantId: string;
  url: string;
  event: string;
  payload: WebhookPayload;
  status: 'pending' | 'success' | 'failed';
  attempts: number;
  lastAttemptAt?: Date;
  lastResponse?: {
    status: number;
    body: string;
  };
  createdAt: Date;
}

export interface WebhookConfig {
  tenantId: string;
  url: string;
  events: string[];
  secret: string;
}
