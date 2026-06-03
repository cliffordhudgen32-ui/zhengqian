export class CacheKeyBuilder {
  private parts: string[] = [];

  static create(): CacheKeyBuilder {
    return new CacheKeyBuilder();
  }

  tenant(tenantId: string): this {
    this.parts.push(`tenant:${tenantId}`);
    return this;
  }

  user(userId: string): this {
    this.parts.push(`user:${userId}`);
    return this;
  }

  resource(type: string, id: string): this {
    this.parts.push(`${type}:${id}`);
    return this;
  }

  collection(type: string, filters?: Record<string, string>): this {
    let key = `list:${type}`;
    if (filters) {
      const sorted = Object.entries(filters)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k}=${v}`)
        .join(':');
      if (sorted) key += `:${sorted}`;
    }
    this.parts.push(key);
    return this;
  }

  session(sessionId: string): this {
    this.parts.push(`session:${sessionId}`);
    return this;
  }

  rateLimit(identifier: string): this {
    this.parts.push(`ratelimit:${identifier}`);
    return this;
  }

  otp(identifier: string): this {
    this.parts.push(`otp:${identifier}`);
    return this;
  }

  search(query: string): this {
    const normalized = query.toLowerCase().trim().replace(/\s+/g, ':');
    this.parts.push(`search:${normalized}`);
    return this;
  }

  build(): string {
    return this.parts.join(':');
  }

  toString(): string {
    return this.build();
  }
}

// Convenience methods
export const cacheKeys = {
  // User
  user: (id: string) => CacheKeyBuilder.create().resource('user', id).build(),
  userEmail: (email: string) => `user:email:${email}`,
  userSessions: (userId: string) => `user:${userId}:sessions`,

  // Tenant
  tenant: (id: string) => CacheKeyBuilder.create().resource('tenant', id).build(),
  tenantUsers: (tenantId: string) => `tenant:${tenantId}:users`,

  // Demand
  demand: (id: string) => `demand:${id}`,
  demandList: (tenantId: string, filters?: Record<string, string>) =>
    CacheKeyBuilder.create().tenant(tenantId).collection('demands', filters).build(),

  // Offer
  offer: (id: string) => `offer:${id}`,
  offerList: (tenantId: string) => `tenant:${tenantId}:offers`,

  // Project
  project: (id: string) => `project:${id}`,
  projectTasks: (projectId: string) => `project:${projectId}:tasks`,

  // Client
  client: (id: string) => `client:${id}`,
  clientList: (tenantId: string) => `tenant:${tenantId}:clients`,

  // Invoice
  invoice: (id: string) => `invoice:${id}`,

  // Cache patterns
  allDemands: (tenantId: string) => `tenant:${tenantId}:demand:*`,
  allOffers: (tenantId: string) => `tenant:${tenantId}:offer:*`,
  allProjects: (tenantId: string) => `tenant:${tenantId}:project:*`,
  allClients: (tenantId: string) => `tenant:${tenantId}:client:*`,

  // Rate limiting
  apiRateLimit: (ip: string) => `ratelimit:api:${ip}`,
  aiRateLimit: (tenantId: string) => `ratelimit:ai:${tenantId}`,

  // Sessions
  session: (id: string) => `session:${id}`,
  userSessions: (userId: string) => `user:${userId}:sessions`,

  // Temporary
  otp: (identifier: string) => `otp:${identifier}`,
  passwordReset: (token: string) => `password:reset:${token}`,
};
