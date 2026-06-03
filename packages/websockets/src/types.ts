import { WebSocket } from 'ws';

export interface WebSocketConfig {
  port: number;
  path?: string;
  heartbeatInterval?: number;
  maxPayload?: number;
}

export interface WebSocketMessage {
  type: string;
  data?: unknown;
  id?: string;
  timestamp?: number;
}

export interface WebSocketClient {
  id: string;
  ws: WebSocket;
  userId?: string;
  tenantId?: string;
  isAlive: boolean;
  lastActivity: number;
}
