import axios, { AxiosInstance } from 'axios';
import { UserSession } from './types';
import { logger } from '@autocash/core';

export class APIClient {
  private client: AxiosInstance;
  private session: UserSession | null = null;

  constructor(baseUrl: string) {
    this.client = axios.create({
      baseURL: baseUrl,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  // ============================================================================
  // Interceptors
  // ============================================================================

  private setupInterceptors(): void {
    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        if (this.session?.token) {
          config.headers.Authorization = `Bearer ${this.session.token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor
    this.client.interceptors.response.use(
      (response) => response,
      async (error) => {
        if (error.response?.status === 401 && this.session?.refreshToken) {
          // Try to refresh token
          try {
            await this.refreshToken();
            return this.client(error.config);
          } catch (refreshError) {
            this.logout();
            return Promise.reject(refreshError);
          }
        }
        return Promise.reject(error);
      }
    );
  }

  // ============================================================================
  // Auth
  // ============================================================================

  async login(email: string, password: string): Promise<UserSession> {
    const response = await this.client.post('/api/v1/auth/login', {
      email,
      password,
    });

    this.session = {
      userId: response.data.user.id,
      tenantId: response.data.user.tenantId,
      token: response.data.token,
      refreshToken: response.data.refreshToken,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    };

    return this.session;
  }

  async logout(): Promise<void> {
    this.session = null;
  }

  async refreshToken(): Promise<void> {
    if (!this.session?.refreshToken) {
      throw new Error('No refresh token');
    }

    const response = await this.client.post('/api/v1/auth/refresh', {
      refreshToken: this.session.refreshToken,
    });

    this.session.token = response.data.token;
    this.session.refreshToken = response.data.refreshToken;
  }

  // ============================================================================
  // Demands
  // ============================================================================

  async getDemands(params?: { status?: string; limit?: number }) {
    const response = await this.client.get('/api/v1/demands', { params });
    return response.data;
  }

  async scanDemands(sources: string[], keywords: string[]) {
    const response = await this.client.post('/api/v1/demands/scan', {
      sources,
      keywords,
    });
    return response.data;
  }

  // ============================================================================
  // Offers
  // ============================================================================

  async getOffers(params?: { status?: string; limit?: number }) {
    const response = await this.client.get('/api/v1/offers', { params });
    return response.data;
  }

  async generateOffer(data: { title: string; description: string; budget?: number }) {
    const response = await this.client.post('/api/v1/offers/generate', data);
    return response.data;
  }

  // ============================================================================
  // Projects
  // ============================================================================

  async getProjects(params?: { status?: string; limit?: number }) {
    const response = await this.client.get('/api/v1/projects', { params });
    return response.data;
  }

  async createProject(data: { name: string; type: string; description?: string }) {
    const response = await this.client.post('/api/v1/projects', data);
    return response.data;
  }

  // ============================================================================
  // Clients
  // ============================================================================

  async getClients(params?: { status?: string; limit?: number }) {
    const response = await this.client.get('/api/v1/clients', { params });
    return response.data;
  }

  async createClient(data: { name: string; email: string; company?: string }) {
    const response = await this.client.post('/api/v1/clients', data);
    return response.data;
  }

  // ============================================================================
  // Analytics
  // ============================================================================

  async getDashboard() {
    const response = await this.client.get('/api/v1/analytics/dashboard');
    return response.data;
  }

  async getMetrics() {
    const response = await this.client.get('/api/v1/analytics/metrics');
    return response.data;
  }
}
