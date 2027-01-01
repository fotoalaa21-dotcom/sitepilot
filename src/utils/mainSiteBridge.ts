import { getFirebaseIdToken } from '../firebase';

export interface MainSiteBridgeStatus {
  projectId: string;
  firestoreDatabaseId: string;
  mainSiteConfigured: boolean;
  mainSiteValid: boolean;
  mainSiteHost: string | null;
  syncKeyConfigured: boolean;
  superAdminEmail: string;
}

export interface MainSiteBridgeResponse {
  ok: boolean;
  status?: number;
  message?: string;
  error?: string;
  code?: string;
  autoActivated?: boolean;
  verified?: boolean;
  isMaster?: boolean;
  user?: Record<string, unknown> | null;
  customToken?: string;
  paymentUrl?: string;
  sessionId?: string;
  data?: Record<string, unknown> | null;
}

async function postBridge(
  path: string,
  body: Record<string, unknown>,
  requireAuth = true
): Promise<MainSiteBridgeResponse> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (requireAuth) {
    const token = await getFirebaseIdToken();
    if (!token) {
      return { ok: false, status: 401, error: 'يرجى تسجيل الدخول لإتمام هذه العملية.' };
    }
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const resp = await fetch(path, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    return {
      ok: resp.ok || resp.status === 202,
      status: resp.status,
      message: typeof data.message === 'string' ? data.message : undefined,
      error: typeof data.error === 'string' ? data.error : undefined,
      code: typeof data.code === 'string' ? data.code : undefined,
      autoActivated: typeof data.autoActivated === 'boolean' ? data.autoActivated : undefined,
      verified: typeof data.verified === 'boolean' ? data.verified : undefined,
      isMaster:
        typeof data.isMaster === 'boolean'
          ? data.isMaster
          : data.user &&
            typeof data.user === 'object' &&
            !Array.isArray(data.user) &&
            typeof (data.user as Record<string, unknown>).isMaster === 'boolean'
          ? Boolean((data.user as Record<string, unknown>).isMaster)
          : undefined,
      user:
        data.user && typeof data.user === 'object' && !Array.isArray(data.user)
          ? (data.user as Record<string, unknown>)
          : null,
      customToken: typeof data.customToken === 'string' ? data.customToken : undefined,
      paymentUrl: typeof data.paymentUrl === 'string' ? data.paymentUrl : undefined,
      sessionId: typeof data.sessionId === 'string' ? data.sessionId : undefined,
      data:
        data.data && typeof data.data === 'object' && !Array.isArray(data.data)
          ? (data.data as Record<string, unknown>)
          : null,
    };
  } catch {
    return { ok: false, error: 'تعذّر الاتصال بخادم المنصة حالياً.' };
  }
}

export async function fetchMainSiteBridgeStatus(): Promise<{
  ok: boolean;
  status?: MainSiteBridgeStatus;
  error?: string;
}> {
  const token = await getFirebaseIdToken();
  if (!token) {
    return { ok: false, error: 'يرجى تفعيل جلسة المدير السحابية أولاً.' };
  }
  try {
    const resp = await fetch('/api/sync/status', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return { ok: false, error: data?.error || 'تعذّر فحص حالة الربط.' };
    }
    return { ok: true, status: data as MainSiteBridgeStatus };
  } catch {
    return { ok: false, error: 'تعذّر الوصول إلى الخادم المحلي.' };
  }
}

export function sendMainSiteTestPing(): Promise<MainSiteBridgeResponse> {
  return postBridge('/api/sync/test-ping', {}, true);
}

export function sendMainSiteHeartbeat(payload: {
  tenantsCount: number;
  activeTenantsCount: number;
  catalogSummary: Array<{ id: string; name: string; slug: string; category: string }>;
}): Promise<MainSiteBridgeResponse> {
  return postBridge('/api/sync/heartbeat', payload, true);
}

export function sendMainSiteEvent(
  eventType: string,
  data: Record<string, unknown>
): Promise<MainSiteBridgeResponse> {
  return postBridge('/api/sync/event', { eventType, data }, true);
}

export function syncOrderWithMainSite(payload: {
  invoiceNumber: string;
  tenantId: string;
  tenantName: string;
  planId: string;
  planName: string;
  months: number;
  amountTRY: number;
  amountUSD: number;
  addons: string[];
  notes?: string;
}): Promise<MainSiteBridgeResponse> {
  return postBridge('/api/sync/order', payload, true);
}

export function requestRenewalOnMainSite(payload: {
  requestId: string;
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  requestedPlanId: string;
  months: number;
  amount?: number;
  transactionId?: string;
  paymentReference?: string;
  addons: string[];
  note?: string;
}): Promise<MainSiteBridgeResponse> {
  return postBridge('/api/sync/renew-subscription', payload, true);
}

export async function fetchMainSiteSubscriptionStatus(
  tenantId: string,
  options?: { force?: boolean }
): Promise<{
  ok: boolean;
  cached?: boolean;
  status?: string;
  approved?: boolean;
  subscriptionStatus?: 'active' | 'suspended';
  subscriptionEnd?: string;
  expiresAt?: string;
  updatedInCloud?: boolean;
  error?: string;
}> {
  const token = await getFirebaseIdToken();
  if (!token) {
    return { ok: false, error: 'يرجى تسجيل الدخول للتحقق من حالة الاشتراك.' };
  }
  try {
    const forceQuery = options?.force ? '&force=1' : '';
    const resp = await fetch(
      `/api/sync/subscription-status?tenantId=${encodeURIComponent(tenantId)}${forceQuery}`,
      {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      }
    );
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || data.ok !== true) {
      return {
        ok: false,
        error: typeof data.error === 'string' ? data.error : 'تعذّر تحديث حالة الاشتراك حالياً.',
      };
    }
    return {
      ok: true,
      cached: data.cached === true,
      status: typeof data.status === 'string' ? data.status : undefined,
      approved: data.approved === true,
      subscriptionStatus:
        data.subscriptionStatus === 'active' || data.subscriptionStatus === 'suspended'
          ? data.subscriptionStatus
          : undefined,
      subscriptionEnd: typeof data.subscriptionEnd === 'string' ? data.subscriptionEnd : undefined,
      expiresAt: typeof data.expiresAt === 'string' ? data.expiresAt : undefined,
      updatedInCloud: data.updatedInCloud === true,
    };
  } catch {
    return { ok: false, error: 'تعذّر الاتصال بخادم المنصة لتحديث الحالة.' };
  }
}

export function verifyMainSiteSsoServerSide(payload: {
  code: string;
  slug?: string;
}): Promise<MainSiteBridgeResponse> {
  return postBridge('/api/sso/verify', payload, false);
}

export function startMainSiteCardPayment(payload: {
  invoiceNumber: string;
  tenantId: string;
  tenantName: string;
  planId: string;
  planName: string;
  months: number;
  amountTRY: number;
  amountUSD: number;
  currency?: 'TRY' | 'USD';
  addons: string[];
}): Promise<MainSiteBridgeResponse> {
  return postBridge('/api/payments/start', payload, true);
}
