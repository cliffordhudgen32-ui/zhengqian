import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

export const api = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    // Add auth token if available
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      // Add tenant ID
      const tenantId = localStorage.getItem('tenantId');
      if (tenantId) {
        config.headers['X-Tenant-Id'] = tenantId;
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Handle unauthorized
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authApi = {
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  register: (data: { email: string; password: string; name: string; tenantName: string }) =>
    api.post('/auth/register', data),
  refreshToken: (refreshToken: string) =>
    api.post('/auth/refresh', { refreshToken }),
  getMe: () => api.get('/auth/me'),
};

// Demands API
export const demandsApi = {
  list: (params?: any) => api.get('/demands', { params }),
  get: (id: string) => api.get(`/demands/${id}`),
  scan: (data: { sources?: string[]; keywords?: string[] }) =>
    api.post('/demands/scan', data),
  updateStatus: (id: string, status: string) =>
    api.patch(`/demands/${id}/status`, { status }),
  getStats: () => api.get('/demands/stats/overview'),
};

// Offers API
export const offersApi = {
  list: (params?: any) => api.get('/offers', { params }),
  get: (id: string) => api.get(`/offers/${id}`),
  generate: (data: any) => api.post('/offers/generate', data),
  updateStatus: (id: string, status: string) =>
    api.patch(`/offers/${id}/status`, { status }),
  getStats: () => api.get('/offers/stats/overview'),
  getLandingPage: (id: string) => api.get(`/offers/${id}/landing-page`),
};

// Projects API
export const projectsApi = {
  list: (params?: any) => api.get('/projects', { params }),
  get: (id: string) => api.get(`/projects/${id}`),
  create: (data: any) => api.post('/projects', data),
  start: (id: string) => api.post(`/projects/${id}/start`),
  pause: (id: string) => api.post(`/projects/${id}/pause`),
  complete: (id: string) => api.post(`/projects/${id}/complete`),
  getStatus: (id: string) => api.get(`/projects/${id}/status`),
  getStats: () => api.get('/projects/stats/overview'),
};

// Clients API
export const clientsApi = {
  list: (params?: any) => api.get('/clients', { params }),
  get: (id: string) => api.get(`/clients/${id}`),
  create: (data: any) => api.post('/clients', data),
  update: (id: string, data: any) => api.patch(`/clients/${id}`, data),
  search: (q: string) => api.get('/clients/search', { params: { q } }),
  getStats: () => api.get('/clients/stats/overview'),
  getPipeline: () => api.get('/clients/stats/pipeline'),
  startConversation: (id: string, channel: string) =>
    api.post(`/clients/${id}/conversations`, { channel }),
  sendMessage: (id: string, conversationId: string, content: string) =>
    api.post(`/clients/${id}/conversations/${conversationId}/messages`, { content }),
  getAIResponse: (id: string, conversationId: string) =>
    api.post(`/clients/${id}/conversations/${conversationId}/ai-response`),
};

// Analytics API
export const analyticsApi = {
  getDashboard: () => api.get('/analytics/dashboard'),
  getMetrics: () => api.get('/analytics/metrics'),
  trackConversion: (pagePath: string, conversionType: string) =>
    api.post('/analytics/conversions', { pagePath, conversionType }),
};

// Agents API
export const agentsApi = {
  run: (data: { role: string; task: any }) => api.post('/agents/run', data),
  getRuns: (params?: any) => api.get('/agents/runs', { params }),
  getStats: () => api.get('/agents/stats'),
};
