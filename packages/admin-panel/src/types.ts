export interface AdminStats {
  tenants: {
    total: number;
    active: number;
    trial: number;
    paid: number;
  };
  users: {
    total: number;
    active: number;
    newToday: number;
  };
  revenue: {
    mrr: number;
    arr: number;
    total: number;
  };
  usage: {
    apiCalls: number;
    aiTokens: number;
    storage: number;
  };
}

export interface TenantInfo {
  id: string;
  name: string;
  slug: string;
  plan: string;
  status: string;
  userCount: number;
  projectCount: number;
  revenue: number;
  createdAt: Date;
  lastActiveAt?: Date;
}

export interface SystemHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  services: {
    database: ServiceHealth;
    redis: ServiceHealth;
    api: ServiceHealth;
    ai: ServiceHealth;
  };
  uptime: number;
  version: string;
}

export interface ServiceHealth {
  status: 'up' | 'down' | 'degraded';
  latency: number;
  lastChecked: Date;
  error?: string;
}
