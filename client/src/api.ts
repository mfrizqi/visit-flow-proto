import type { ActivitySummary, EntityOption, VisitActivity, VisitStatus } from './types';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000';

export interface SalesUserOption {
  id: string;
  name: string;
  email: string;
  role: string;
}

async function request<T>(path: string, token: string | null, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined)
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Permintaan gagal (${res.status}).`);
  }
  return data as T;
}

export function loginDemo(email: string, password: string) {
  return request<{
    token: string;
    user: { id: string; name: string; email: string; role: 'sales' | 'supervisor' };
  }>('/api/auth/login', null, {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
}

export function fetchSalesUsers(token: string) {
  return request<{ data: SalesUserOption[] }>('/api/sales', token);
}

export function fetchEntities(
  token: string,
  params: { segment?: string; search?: string }
) {
  const sp = new URLSearchParams();
  if (params.segment) sp.set('segment', params.segment);
  if (params.search) sp.set('search', params.search);
  const qs = sp.toString();
  return request<{ data: EntityOption[]; source: string }>(
    `/api/entities${qs ? `?${qs}` : ''}`,
    token
  );
}

export function fetchActivities(
  token: string,
  params: {
    segment?: string;
    status?: string;
    from?: string;
    to?: string;
    search?: string;
  }
) {
  const sp = new URLSearchParams();
  if (params.segment) sp.set('segment', params.segment);
  if (params.status) sp.set('status', params.status);
  if (params.from) sp.set('from', params.from);
  if (params.to) sp.set('to', params.to);
  if (params.search) sp.set('search', params.search);
  const qs = sp.toString();
  return request<{ data: VisitActivity[]; summary: ActivitySummary }>(
    `/api/activities${qs ? `?${qs}` : ''}`,
    token
  );
}

export function createActivity(
  token: string,
  payload: {
    entityId: string;
    segment: 'B2G' | 'B2B';
    visitDate: string;
    salesId?: string;
    salesName?: string;
  }
) {
  return request<{ data: VisitActivity }>('/api/activities', token, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function updateActivityStatus(token: string, id: string, status: VisitStatus) {
  return request<{ data: VisitActivity }>(`/api/activities/${id}`, token, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  });
}
