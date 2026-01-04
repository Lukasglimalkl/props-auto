import axios, { AxiosError, AxiosRequestConfig } from 'axios';
import { ApiResponse } from '../types';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for auth token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  const workspaceId = localStorage.getItem('workspaceId');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (workspaceId) {
    config.headers['X-Workspace-Id'] = workspaceId;
  }

  return config;
});

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiResponse<unknown>>) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('workspaceId');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth
export const authApi = {
  login: (email: string, password: string) =>
    api.post<ApiResponse<{ user: unknown; workspaces: unknown[]; token: string }>>('/auth/login', { email, password }),

  register: (data: { email: string; password: string; name: string; workspaceName?: string }) =>
    api.post<ApiResponse<{ user: unknown; workspace: unknown; token: string }>>('/auth/register', data),

  me: () => api.get<ApiResponse<unknown>>('/auth/me'),
};

// Workspaces
export const workspaceApi = {
  create: (name: string) =>
    api.post<ApiResponse<unknown>>('/workspaces', { name }),

  getCurrent: () =>
    api.get<ApiResponse<unknown>>('/workspaces/current'),

  getStats: () =>
    api.get<ApiResponse<unknown>>('/workspaces/current/stats'),

  update: (data: Record<string, unknown>) =>
    api.patch<ApiResponse<unknown>>('/workspaces/current', data),

  inviteMember: (email: string, role: string) =>
    api.post<ApiResponse<unknown>>('/workspaces/current/members', { email, role }),

  removeMember: (memberId: string) =>
    api.delete<ApiResponse<unknown>>(`/workspaces/current/members/${memberId}`),
};

// Niches
export const nicheApi = {
  list: () =>
    api.get<ApiResponse<unknown[]>>('/niches'),

  get: (id: string) =>
    api.get<ApiResponse<unknown>>(`/niches/${id}`),

  create: (data: { name: string; description?: string; keywords?: string[] }) =>
    api.post<ApiResponse<unknown>>('/niches', data),

  update: (id: string, data: Record<string, unknown>) =>
    api.patch<ApiResponse<unknown>>(`/niches/${id}`, data),

  delete: (id: string) =>
    api.delete<ApiResponse<unknown>>(`/niches/${id}`),
};

// Leads
export const leadApi = {
  list: (params?: Record<string, unknown>) =>
    api.get<ApiResponse<unknown[]>>('/leads', { params }),

  get: (id: string) =>
    api.get<ApiResponse<unknown>>(`/leads/${id}`),

  update: (id: string, data: Record<string, unknown>) =>
    api.patch<ApiResponse<unknown>>(`/leads/${id}`, data),

  delete: (id: string) =>
    api.delete<ApiResponse<unknown>>(`/leads/${id}`),

  bulkUpdate: (leadIds: string[], updates: Record<string, unknown>) =>
    api.post<ApiResponse<{ updated: number }>>('/leads/bulk-update', { leadIds, updates }),

  getConversations: (id: string) =>
    api.get<ApiResponse<unknown[]>>(`/leads/${id}/conversations`),
};

// Campaigns
export const campaignApi = {
  list: (params?: Record<string, unknown>) =>
    api.get<ApiResponse<unknown[]>>('/campaigns', { params }),

  get: (id: string) =>
    api.get<ApiResponse<unknown>>(`/campaigns/${id}`),

  create: (data: { name: string; nicheId: string; city: string; state?: string; country?: string }) =>
    api.post<ApiResponse<unknown>>('/campaigns', data),

  update: (id: string, data: Record<string, unknown>) =>
    api.patch<ApiResponse<unknown>>(`/campaigns/${id}`, data),

  delete: (id: string) =>
    api.delete<ApiResponse<unknown>>(`/campaigns/${id}`),

  startScraping: (id: string, limit?: number) =>
    api.post<ApiResponse<unknown>>(`/campaigns/${id}/scrape`, { limit }),

  getStats: (id: string) =>
    api.get<ApiResponse<unknown>>(`/campaigns/${id}/stats`),
};

export default api;
