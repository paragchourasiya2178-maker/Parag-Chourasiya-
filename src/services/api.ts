import type {
  User,
  UserRole,
  CompanySettings,
  Customer,
  Product,
  Invoice,
  Estimate,
  PaymentRecord,
  CropSchedule,
  Salesman,
  SalesFollowUp,
  SyncLog,
} from '../types';

export interface OnlineErpState {
  settings: CompanySettings;
  customers: Customer[];
  products: Product[];
  invoices: Invoice[];
  estimates: Estimate[];
  payments: PaymentRecord[];
  cropSchedules: CropSchedule[];
  salesmen: Salesman[];
  followUps: SalesFollowUp[];
  syncLogs: SyncLog[];
}

// Strictly held in JS/React memory (never persisted to localStorage or sessionStorage)
let sessionToken: string | null = null;

export function setApiSessionToken(token: string | null): void {
  sessionToken = token;
}

export function getApiSessionToken(): string | null {
  return sessionToken;
}

export class ApiAuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiAuthError';
    this.status = status;
  }
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (sessionToken) {
    headers.set('Authorization', `Bearer ${sessionToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    cache: 'no-store',
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    if (res.status === 401) {
      sessionToken = null;
    }
    throw new ApiAuthError(data.error || `Request failed (${res.status})`, res.status);
  }
  return data;
}

export async function pingOnlineServer(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }
  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 6000);
    const res = await fetch('/api/health', {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    window.clearTimeout(timeout);
    return res.ok;
  } catch {
    return false;
  }
}

export async function loginAdminWithGoogleIdToken(
  idToken: string
): Promise<{ token: string; user: User }> {
  const res = await apiFetch<{ token: string; user: User }>('/api/auth/admin-google', {
    method: 'POST',
    body: JSON.stringify({ idToken }),
  });
  sessionToken = res.token;
  return res;
}

export async function loginStaffWithCredentials(
  loginId: string,
  password: string
): Promise<{ token: string; user: User }> {
  const res = await apiFetch<{ token: string; user: User }>('/api/auth/staff-login', {
    method: 'POST',
    body: JSON.stringify({ loginId, password }),
  });
  sessionToken = res.token;
  return res;
}

export async function fetchOnlineErpState(): Promise<{
  erp: OnlineErpState;
  users: User[];
  updatedAt: string;
}> {
  return apiFetch('/api/erp/state', { method: 'GET' });
}

export async function syncOnlineErpState(
  action: string,
  erp: OnlineErpState
): Promise<{ status: string; syncedAt: string; erp: OnlineErpState }> {
  return apiFetch('/api/erp/sync', {
    method: 'POST',
    body: JSON.stringify({ action, erp }),
  });
}

export async function fetchServerUsers(): Promise<{ users: User[] }> {
  return apiFetch('/api/users', { method: 'GET' });
}

export async function createServerStaffUser(payload: {
  name: string;
  loginId: string;
  password: string;
  role: UserRole;
  phone?: string;
  email?: string;
}): Promise<{ user: User; users: User[] }> {
  return apiFetch('/api/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateServerUser(
  id: string,
  payload: {
    name?: string;
    loginId?: string;
    password?: string;
    role?: UserRole;
    phone?: string;
    email?: string;
    active?: boolean;
  }
): Promise<{ user: User; users: User[] }> {
  return apiFetch(`/api/users/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}
