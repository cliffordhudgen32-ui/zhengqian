import { Channel, ClientStatus, ConversationStatus } from '@prisma/client';

export interface CRMConfig {
  tenantId: string;
  autoReply: boolean;
  autoScoring: boolean;
  followUpInterval: number; // hours
  maxFollowUps: number;
}

export interface LeadScore {
  clientId: string;
  score: number;
  factors: LeadScoreFactor[];
  recommendations: string[];
  nextAction: string;
}

export interface LeadScoreFactor {
  factor: string;
  weight: number;
  value: number;
  contribution: number;
}

export interface ConversationContext {
  conversationId: string;
  clientId: string;
  channel: Channel;
  history: ConversationMessage[];
  clientProfile: ClientProfile;
  currentIntent?: string;
  sentiment?: number;
}

export interface ConversationMessage {
  id: string;
  senderType: 'USER' | 'CLIENT' | 'AI' | 'SYSTEM';
  content: string;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

export interface ClientProfile {
  id: string;
  name: string;
  email?: string;
  company?: string;
  industry?: string;
  status: ClientStatus;
  score: number;
  tags: string[];
  lastContact?: Date;
  notes?: string;
}

export interface FollowUpSchedule {
  clientId: string;
  conversationId: string;
  scheduledAt: Date;
  type: 'email' | 'message' | 'call';
  template?: string;
  status: 'PENDING' | 'SENT' | 'CANCELLED';
}
