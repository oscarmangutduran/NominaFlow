import { Platform } from 'react-native';

const DEFAULT_API_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:3000/api' : 'http://localhost:3000/api';

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API_URL;

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error ?? `Error HTTP ${response.status}`);
  }

  return data as T;
}

export interface AuthUser {
  id: string;
  fullName: string;
  companyName: string;
  taxId: string;
  email: string;
  roleLabel: string;
  plan: 'FREE' | 'PRO' | 'PREMIUM';
}

export const api = {
  health: () => apiFetch<{ status: string; database: string }>('/health'),

  register: (payload: {
    fullName: string;
    companyName: string;
    taxId: string;
    email: string;
    password: string;
  }) =>
    apiFetch<{ user: AuthUser; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (email: string, password: string) =>
    apiFetch<{ user: AuthUser; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  me: () => apiFetch<{ user: AuthUser }>('/auth/me'),

  getClients: (query = '') =>
    apiFetch<{ clients: unknown[] }>(`/clients${query ? `?q=${encodeURIComponent(query)}` : ''}`),

  getTasks: () => apiFetch<{ tasks: unknown[] }>('/tasks'),

  toggleTask: (taskId: string, completed: boolean) =>
    apiFetch<{ task: unknown }>(`/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed }),
    }),

  getDocuments: (year?: number) =>
    apiFetch<{ documents: unknown[] }>(`/documents${year ? `?year=${year}` : ''}`),

  delegateToAssistant: (prompt: string) =>
    apiFetch<{ request: unknown }>('/assistant', {
      method: 'POST',
      body: JSON.stringify({ prompt }),
    }),
};
