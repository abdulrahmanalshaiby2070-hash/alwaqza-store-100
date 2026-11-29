import { Capacitor } from '@capacitor/core';

// Server API client for Super Admin authentication, session lifecycle, and security controls.
// Never stores plaintext passcodes or persists tokens to localStorage/sessionStorage.

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

function isUnreachableLocalNativeBackend(): boolean {
  return Capacitor.isNativePlatform() && !API_BASE;
}

// Kept strictly in JS memory for Capacitor/cross-origin fallback alongside HttpOnly cookies on web.
let inMemoryAdminToken: string | null = null;

export interface SuperAdminSessionStatus {
  authenticated: boolean;
  role?: 'super_admin' | 'admin';
  isPrimary?: boolean;
  email?: string;
  primaryAdminEmail?: string;
  expiresAt?: number;
  idleTimeoutMs?: number;
  idleExpiresAt?: number;
  remainingIdleSeconds?: number;
  expiredReason?: string;
}

export interface SuperAdminLoginResult {
  ok: boolean;
  authenticated?: boolean;
  role?: 'super_admin' | 'admin';
  isPrimary?: boolean;
  email?: string;
  locked?: boolean;
  retryAfterSeconds?: number;
  remainingAttempts?: number;
  expiresAt?: number;
  idleTimeoutMs?: number;
  idleExpiresAt?: number;
  remainingIdleSeconds?: number;
  error?: string;
}

export interface SecurityAuditLog {
  id: string;
  timestamp: string;
  event: string;
  ipMasked: string;
  details: string;
}

export interface SecurityOverview {
  ok: boolean;
  idleTimeoutMinutes: number;
  maxFailedAttempts: number;
  lockoutMinutes: number;
  activeSessionsCount: number;
  activeSessions: {
    idPrefix: string;
    isCurrent: boolean;
    createdAt: string;
    lastActivityAt: string;
    ipMasked: string;
    userAgentShort: string;
  }[];
  auditLogs: SecurityAuditLog[];
}

function buildHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(extra || {}),
  };
  if (inMemoryAdminToken) {
    headers.Authorization = `Bearer ${inMemoryAdminToken}`;
  }
  return headers;
}

export function clearInMemoryAdminToken() {
  inMemoryAdminToken = null;
}

export async function loginSuperAdminWithFirebase(idToken: string): Promise<SuperAdminLoginResult> {
  const res = await fetch(`${API_BASE}/api/super-admin/firebase-login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return {
      ok: false,
      authenticated: false,
      error: 'تعذر الاتصال بخادم التحقق من هوية المسؤول.',
    };
  }

  const data = (await res.json().catch(() => ({}))) as SuperAdminLoginResult;
  if (res.ok && data.ok && data.authenticated) {
    if ((data as any).token) {
      inMemoryAdminToken = String((data as any).token);
    }
    return data;
  }

  return {
    ok: false,
    authenticated: false,
    error: data.error || 'تعذر التحقق من هوية المسؤول الرئيسي عبر Firebase.',
  };
}

export async function loginSuperAdmin(passcode: string): Promise<SuperAdminLoginResult> {
  const res = await fetch(`${API_BASE}/api/super-admin/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return {
      ok: false,
      authenticated: false,
      error:
        'خادم بوابة المسؤول الرئيسي غير متصل محلياً في تطبيق الهاتف. يرجى ربط VITE_API_BASE_URL أو الدخول من المتصفح المتصل بالخادم.',
    };
  }

  const data = (await res.json().catch(() => ({}))) as SuperAdminLoginResult;
  if (res.ok && data.ok && data.authenticated) {
    if ((data as any).token) {
      inMemoryAdminToken = String((data as any).token);
    }
    return data;
  }

  return {
    ok: false,
    authenticated: false,
    locked: Boolean(data.locked || res.status === 429),
    retryAfterSeconds: data.retryAfterSeconds,
    remainingAttempts: data.remainingAttempts,
    error: data.error || 'تعذر التحقق من رمز الدخول السري.',
  };
}

export async function fetchSuperAdminSession(): Promise<SuperAdminSessionStatus> {
  if (isUnreachableLocalNativeBackend()) {
    inMemoryAdminToken = null;
    return { authenticated: false };
  }
  try {
    const res = await fetch(`${API_BASE}/api/super-admin/session`, {
      method: 'GET',
      credentials: 'include',
      headers: buildHeaders(),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      inMemoryAdminToken = null;
      return { authenticated: false };
    }
    const data = (await res.json()) as SuperAdminSessionStatus;
    if (!data.authenticated) {
      inMemoryAdminToken = null;
    }
    return data;
  } catch {
    inMemoryAdminToken = null;
    return { authenticated: false };
  }
}

export async function pingSuperAdminActivity(): Promise<SuperAdminSessionStatus> {
  if (isUnreachableLocalNativeBackend()) {
    inMemoryAdminToken = null;
    return { authenticated: false };
  }
  try {
    const res = await fetch(`${API_BASE}/api/super-admin/activity`, {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      inMemoryAdminToken = null;
      return { authenticated: false, expiredReason: 'inactivity' };
    }
    return (await res.json()) as SuperAdminSessionStatus;
  } catch {
    return { authenticated: false };
  }
}

export async function logoutSuperAdmin(): Promise<void> {
  try {
    await fetch(`${API_BASE}/api/super-admin/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(),
    });
  } finally {
    inMemoryAdminToken = null;
  }
}

export async function changeSuperAdminPasscode(
  currentPasscode: string,
  newPasscode: string,
  confirmPasscode: string
): Promise<{
  ok: boolean;
  error?: string;
  message?: string;
  locked?: boolean;
  remainingAttempts?: number;
  idleTimeoutMs?: number;
  idleExpiresAt?: number;
}> {
  const res = await fetch(`${API_BASE}/api/super-admin/change-passcode`, {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders(),
    body: JSON.stringify({ currentPasscode, newPasscode, confirmPasscode }),
  });
  const data = await res.json().catch(() => ({}));
  if (res.ok && data.ok && data.token) {
    inMemoryAdminToken = String(data.token);
  }
  return data;
}

export async function fetchAdminSecurityOverview(): Promise<SecurityOverview> {
  const res = await fetch(`${API_BASE}/api/admin/security-overview`, {
    method: 'GET',
    credentials: 'include',
    headers: buildHeaders(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'غير مصرح بالوصول إلى بيانات الأمان.');
  }
  return data as SecurityOverview;
}

export async function updateAdminSecuritySettings(idleTimeoutMinutes: number): Promise<{
  ok: boolean;
  idleTimeoutMinutes?: number;
  idleTimeoutMs?: number;
  idleExpiresAt?: number;
  error?: string;
}> {
  const res = await fetch(`${API_BASE}/api/admin/security-settings`, {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders(),
    body: JSON.stringify({ idleTimeoutMinutes }),
  });
  return res.json().catch(() => ({ ok: false, error: 'تعذر تحديث الإعدادات.' }));
}

export async function revokeOtherAdminSessions(): Promise<{
  ok: boolean;
  revokedCount?: number;
  error?: string;
}> {
  const res = await fetch(`${API_BASE}/api/admin/revoke-other-sessions`, {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders(),
  });
  return res.json().catch(() => ({ ok: false, error: 'تعذر إنهاء الجلسات الأخرى.' }));
}
