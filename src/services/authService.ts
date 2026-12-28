import { getRouletteDayKey } from '../utils/roulette';

export interface PublicRegistration {
  id: string;
  name: string;
  email: string;
  ip: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
}

export interface AuthenticatedMember {
  id: string;
  name: string;
  email: string;
  ip: string;
  status: 'approved';
  role: 'seller';
}

export interface RequestAccessResponse {
  registration: PublicRegistration;
  autoEmailSent: boolean;
}

const DEVICE_ID_KEY = 'salaty_device_id_v1';

function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const generated = `dev_${Math.random().toString(36).slice(2, 12)}_${Date.now().toString(36)}`;
    localStorage.setItem(DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return 'dev_browser';
  }
}

async function parseJsonSafe<T>(res: Response): Promise<T & { error?: string }> {
  try {
    return (await res.json()) as T & { error?: string };
  } catch {
    return {} as T & { error?: string };
  }
}

export async function fetchClientInfo(): Promise<{ ip: string }> {
  const res = await fetch('/api/client-info');
  if (!res.ok) return { ip: '' };
  const data = await parseJsonSafe<{ ip?: string }>(res);
  return {
    ip: data.ip || '',
  };
}

export async function checkIsAdmin(firebaseIdToken: string): Promise<boolean> {
  try {
    const res = await fetch('/api/auth/admin-check', {
      headers: { Authorization: `Bearer ${firebaseIdToken}` },
    });
    if (!res.ok) return false;
    const data = await parseJsonSafe<{ isAdmin?: boolean }>(res);
    return Boolean(data.isAdmin);
  } catch {
    return false;
  }
}

export async function requestMemberAccess(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<RequestAccessResponse> {
  const res = await fetch('/api/auth/request-access', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<RequestAccessResponse>(res);
  if (!res.ok) {
    throw new Error(data.error || 'تعذر إرسال طلب التسجيل حالياً.');
  }
  return data;
}

export async function loginMember(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; member: AuthenticatedMember }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<{
    token: string;
    member: AuthenticatedMember;
    status?: string;
  }>(res);
  if (!res.ok) {
    throw new Error(data.error || 'تعذر تسجيل الدخول.');
  }
  return { token: data.token, member: data.member };
}

export async function checkRegistrationStatus(
  id: string,
  email: string,
): Promise<PublicRegistration> {
  const res = await fetch(
    `/api/auth/status?id=${encodeURIComponent(id)}&email=${encodeURIComponent(email)}`,
  );
  const data = await parseJsonSafe<{ registration: PublicRegistration }>(res);
  if (!res.ok) {
    throw new Error(data.error || 'لم يتم العثور على الطلب.');
  }
  return data.registration;
}

export async function fetchAdminRegistrations(
  firebaseIdToken: string,
): Promise<PublicRegistration[]> {
  const res = await fetch('/api/admin/registrations', {
    headers: { Authorization: `Bearer ${firebaseIdToken}` },
  });
  const data = await parseJsonSafe<{ registrations: PublicRegistration[] }>(res);
  if (!res.ok) {
    throw new Error(data.error || 'تعذر تحميل طلبات الموافقة.');
  }
  return data.registrations || [];
}

export async function submitAdminDecision(
  firebaseIdToken: string,
  id: string,
  action: 'approve' | 'reject',
): Promise<PublicRegistration> {
  const res = await fetch(`/api/admin/registrations/${encodeURIComponent(id)}/decision`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${firebaseIdToken}`,
    },
    body: JSON.stringify({ action }),
  });
  const data = await parseJsonSafe<{ registration: PublicRegistration }>(res);
  if (!res.ok) {
    throw new Error(data.error || 'تعذر تحديث حالة الطلب.');
  }
  return data.registration;
}

export async function checkRouletteDailyStatus(
  dayKey: string = getRouletteDayKey(),
): Promise<{ canSpin: boolean; lastSpinDayKey: string | null }> {
  try {
    const res = await fetch(`/api/roulette/status?dayKey=${encodeURIComponent(dayKey)}`, {
      headers: { 'x-salaty-device': getOrCreateDeviceId() },
    });
    if (!res.ok) return { canSpin: true, lastSpinDayKey: null };
    const data = await parseJsonSafe<{ canSpin?: boolean; lastSpinDayKey?: string | null }>(res);
    return {
      canSpin: data.canSpin !== false,
      lastSpinDayKey: data.lastSpinDayKey || null,
    };
  } catch {
    return { canSpin: true, lastSpinDayKey: null };
  }
}

export async function consumeRouletteDailySpin(
  dayKey: string = getRouletteDayKey(),
): Promise<{ allowed: boolean; error?: string; lastSpinDayKey?: string }> {
  try {
    const res = await fetch('/api/roulette/spin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-salaty-device': getOrCreateDeviceId(),
      },
      body: JSON.stringify({ dayKey }),
    });
    const data = await parseJsonSafe<{ allowed?: boolean; lastSpinDayKey?: string }>(res);
    if (res.status === 429 || data.allowed === false) {
      return {
        allowed: false,
        error: data.error,
        lastSpinDayKey: data.lastSpinDayKey || dayKey,
      };
    }
    return { allowed: true, lastSpinDayKey: data.lastSpinDayKey || dayKey };
  } catch {
    return { allowed: true, lastSpinDayKey: dayKey };
  }
}
