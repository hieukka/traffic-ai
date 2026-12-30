import { apiRequest } from './api';
import type {
  AnalyticsResponse,
  Camera,
  CameraPayload,
  DashboardSummary,
  User,
  Violation,
  ViolationStatus,
} from '@/types';

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export const trafficApi = {
  login: (email: string, password: string) =>
    apiRequest<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getDashboard: () => apiRequest<DashboardSummary>('/api/dashboard'),

  getCameras: () => apiRequest<Camera[]>('/api/cameras'),

  createCamera: (payload: CameraPayload) =>
    apiRequest<Camera>('/api/cameras', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCamera: (id: number, payload: Partial<CameraPayload>) =>
    apiRequest<Camera>(`/api/cameras/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteCamera: (id: number) =>
    apiRequest<void>(`/api/cameras/${id}`, { method: 'DELETE' }),

  getViolations: (params?: { status?: string; type?: string; search?: string }) => {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.type) query.set('violation_type', params.type);
    if (params?.search) query.set('search', params.search);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return apiRequest<Violation[]>(`/api/violations${suffix}`);
  },

  getViolation: (id: number) => apiRequest<Violation>(`/api/violations/${id}`),

  verifyViolation: (id: number, status: ViolationStatus, review_notes?: string) =>
    apiRequest<Violation>(`/api/violations/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ status, review_notes }),
    }),

  getAnalytics: (days = 7) =>
    apiRequest<AnalyticsResponse>(`/api/analytics?days=${days}`),
};
