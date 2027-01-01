import { doc, getDoc, Timestamp } from 'firebase/firestore/lite';
import { db, getFirebaseIdToken } from '../firebase';
import { Booking, BookingStatus, Tenant, VisitType } from '../types';

export interface ClientNotificationItem {
  id: string;
  tenantId: string;
  tenantName?: string;
  targetAudience: 'owner' | 'admin';
  type: 'new_booking' | 'booking_status';
  title: string;
  body: string;
  bookingId?: string;
  referenceCode?: string;
  customerName?: string;
  customerPhone?: string;
  serviceId?: string;
  serviceTitle?: string;
  serviceDuration?: number;
  priceTRY?: number;
  priceUSD?: number;
  date?: string;
  time?: string;
  status?: string;
  url: string;
  createdAt: string;
  read?: boolean;
}

export interface RegisteredPushDevice {
  id: string;
  tenantId: string;
  role: 'owner' | 'admin';
  deviceLabel: string;
  platform: string;
  browser: string;
  endpointHash: string;
  createdAt: string;
  updatedAt: string;
  isCurrentDevice?: boolean;
}

export interface IOSPushContext {
  isIOS: boolean;
  isStandalone: boolean;
  needsHomeScreenInstall: boolean;
}

const BOOKING_BROADCAST_CHANNEL = 'sp_booking_alerts_v1';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function getIOSPushContext(): IOSPushContext {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { isIOS: false, isStandalone: false, needsHomeScreenInstall: false };
  }
  const ua = navigator.userAgent.toLowerCase();
  const isIOS =
    /iphone|ipad|ipod/.test(ua) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;
  return {
    isIOS,
    isStandalone,
    needsHomeScreenInstall: isIOS && !isStandalone,
  };
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  );
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

async function getReadyRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing) {
      return await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<ServiceWorkerRegistration>((resolve) =>
          window.setTimeout(() => resolve(existing), 1500)
        ),
      ]);
    }
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 2500)),
    ]);
  } catch {
    return null;
  }
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  const reg = await getReadyRegistration();
  if (!reg) return null;
  try {
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

const PUSH_SYNC_CACHE_KEY = 'sp_push_sync_fp_v1';
const PUSH_SYNC_RENEWAL_MS = 7 * 24 * 60 * 60_000; // Renew device record only every 7 days unless changed

export interface PushServerConfigStatus {
  configured: boolean;
  publicKey: string | null;
  reason?: 'configured' | 'missing' | 'invalid_format' | 'unreachable';
  message?: string;
}

let cachedPushServerConfig: PushServerConfigStatus | null = null;

export async function fetchPushServerConfig(forceRefresh = false): Promise<PushServerConfigStatus> {
  if (!forceRefresh && cachedPushServerConfig) {
    return cachedPushServerConfig;
  }
  try {
    const res = await fetch('/api/push/vapid-public-key');
    const data = (await res.json().catch(() => ({}))) as {
      configured?: boolean;
      publicKey?: string | null;
      reason?: 'missing' | 'invalid_format';
      message?: string;
      error?: string;
    };
    const status: PushServerConfigStatus =
      res.ok && data.configured === true && typeof data.publicKey === 'string' && data.publicKey
        ? {
            configured: true,
            publicKey: data.publicKey,
            reason: 'configured',
          }
        : {
            configured: false,
            publicKey: null,
            reason: data.reason || 'missing',
            message:
              data.message ||
              data.error ||
              'إشعارات الخلفية (Web Push) غير مفعّلة حتى ضبط مفاتيح VAPID في السيرفر.',
          };
    cachedPushServerConfig = status;
    return status;
  } catch {
    return {
      configured: false,
      publicKey: null,
      reason: 'unreachable',
      message: 'تعذّر التحقق من حالة خادم الإشعارات حالياً.',
    };
  }
}

export function buildPushSubscriptionFingerprint(subJson: PushSubscriptionJSON): string {
  const endpoint = String(subJson.endpoint || '');
  const p256dh = String(subJson.keys?.p256dh || '');
  const auth = String(subJson.keys?.auth || '');
  return `${endpoint}|${p256dh}|${auth}`;
}

export function readPushSyncCache(): Record<string, { fp: string; syncedAt: number }> {
  try {
    const raw = localStorage.getItem(PUSH_SYNC_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, { fp: string; syncedAt: number }>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function shouldSyncPushSubscription(
  scopeKey: string,
  subJson: PushSubscriptionJSON,
  nowMs = Date.now()
): boolean {
  const fp = buildPushSubscriptionFingerprint(subJson);
  if (!subJson.endpoint) return false;
  const cache = readPushSyncCache();
  const entry = cache[scopeKey];
  if (!entry) return true; // New device / never synced for this tenant
  if (entry.fp !== fp) return true; // Push subscription endpoint or keys changed
  if (nowMs - entry.syncedAt >= PUSH_SYNC_RENEWAL_MS) return true; // Scheduled 7-day renewal
  return false;
}

export function recordSyncedPushSubscription(
  scopeKey: string,
  subJson: PushSubscriptionJSON,
  nowMs = Date.now()
): void {
  try {
    const cache = readPushSyncCache();
    cache[scopeKey] = {
      fp: buildPushSubscriptionFingerprint(subJson),
      syncedAt: nowMs,
    };
    localStorage.setItem(PUSH_SYNC_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage restrictions
  }
}

export function clearSyncedPushSubscription(scopeKey: string): void {
  try {
    const cache = readPushSyncCache();
    delete cache[scopeKey];
    localStorage.setItem(PUSH_SYNC_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage restrictions
  }
}

export function clearAllPushSyncCache(): void {
  try {
    localStorage.removeItem(PUSH_SYNC_CACHE_KEY);
    localStorage.removeItem('sp_push_sync_cache_v1');
  } catch {
    // ignore storage restrictions
  }
}

export async function ensurePushSubscription(requestPermission = true): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  let perm = Notification.permission;
  if (perm === 'default' && requestPermission) {
    perm = await Notification.requestPermission();
  }
  if (perm !== 'granted') return null;

  const reg = await getReadyRegistration();
  if (!reg) return null;

  const existing = await reg.pushManager.getSubscription().catch(() => null);
  if (existing) return existing;

  const cfg = await fetchPushServerConfig();
  if (!cfg.configured || !cfg.publicKey) return null;

  return await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(cfg.publicKey),
  });
}

export async function enableOwnerMobilePush(params: {
  tenantId: string;
  role: 'owner' | 'admin';
  deviceLabel?: string;
}): Promise<{
  ok: boolean;
  reason?:
    | 'unsupported'
    | 'ios_install_required'
    | 'vapid_unconfigured'
    | 'denied'
    | 'unauthenticated'
    | 'error';
  device?: RegisteredPushDevice;
}> {
  const ios = getIOSPushContext();
  if (ios.needsHomeScreenInstall) {
    return { ok: false, reason: 'ios_install_required' };
  }
  if (!isPushSupported()) return { ok: false, reason: 'unsupported' };
  const serverCfg = await fetchPushServerConfig(true);
  if (!serverCfg.configured || !serverCfg.publicKey) {
    return { ok: false, reason: 'vapid_unconfigured' };
  }
  const token = await getFirebaseIdToken();
  if (!token) return { ok: false, reason: 'unauthenticated' };

  const perm =
    Notification.permission === 'default'
      ? await Notification.requestPermission()
      : Notification.permission;
  if (perm !== 'granted') return { ok: false, reason: 'denied' };

  try {
    const subscription = await ensurePushSubscription(false);
    if (!subscription) return { ok: false, reason: 'error' };
    const subJson = subscription.toJSON();

    const res = await fetch('/api/push/subscribe-owner', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        tenantId: params.tenantId,
        role: params.role,
        deviceLabel: params.deviceLabel,
        subscription: subJson,
      }),
    });
    if (!res.ok) return { ok: false, reason: 'error' };
    const data = (await res.json().catch(() => ({}))) as { device?: RegisteredPushDevice };
    recordSyncedPushSubscription(`${params.role}:${params.tenantId}`, subJson);
    return { ok: true, device: data.device };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

/**
 * Syncs the current browser's existing push subscription ONLY if:
 * - It is a new device (never synced for this tenant),
 * - The push endpoint or keys actually changed, or
 * - The 7-day renewal window has elapsed.
 * Otherwise performs 0 network requests & 0 Firestore reads/writes on dashboard reload!
 */
export async function syncExistingOwnerSubscription(params: {
  tenantId: string;
  role: 'owner' | 'admin';
}): Promise<boolean> {
  if (!isPushSupported() || Notification.permission !== 'granted') return false;
  const sub = await getCurrentPushSubscription();
  const scopeKey = `${params.role}:${params.tenantId}`;
  if (!sub) {
    clearSyncedPushSubscription(scopeKey);
    return false;
  }

  const subJson = sub.toJSON();
  if (!shouldSyncPushSubscription(scopeKey, subJson)) {
    // Already synced & unchanged — ZERO server calls, ZERO Firestore writes!
    return true;
  }

  const token = await getFirebaseIdToken();
  if (!token) return false;

  try {
    const res = await fetch('/api/push/subscribe-owner', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        tenantId: params.tenantId,
        role: params.role,
        subscription: subJson,
      }),
    });
    if (res.ok) {
      recordSyncedPushSubscription(scopeKey, subJson);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function disableOwnerMobilePush(
  tenantId: string,
  role: 'owner' | 'admin' = 'owner'
): Promise<boolean> {
  const scopeKey = `${role}:${tenantId}`;
  clearSyncedPushSubscription(scopeKey);
  clearAllPushSyncCache();
  try {
    const sub = await getCurrentPushSubscription();
    const token = await getFirebaseIdToken();
    if (sub && token) {
      await fetch('/api/push/unsubscribe-owner', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          tenantId,
          role,
          endpoint: sub.endpoint,
        }),
      }).catch(() => {});
    }
    if (sub) {
      await sub.unsubscribe().catch(() => false);
    }
    return true;
  } catch {
    return false;
  }
}

export async function fetchOwnerPushDevices(params: {
  tenantId: string;
  role: 'owner' | 'admin';
}): Promise<RegisteredPushDevice[]> {
  const token = await getFirebaseIdToken();
  if (!token) return [];
  try {
    const currentSub = await getCurrentPushSubscription();
    const qs = new URLSearchParams({
      role: params.role,
      tenantId: params.tenantId,
      ...(currentSub?.endpoint ? { currentEndpoint: currentSub.endpoint } : {}),
    });
    const res = await fetch(`/api/push/devices?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { devices?: RegisteredPushDevice[] };
    return Array.isArray(data.devices) ? data.devices : [];
  } catch {
    return [];
  }
}

export async function deleteOwnerPushDevice(params: {
  tenantId: string;
  role: 'owner' | 'admin';
  deviceId: string;
  isCurrentDevice?: boolean;
}): Promise<boolean> {
  const token = await getFirebaseIdToken();
  if (!token) return false;
  try {
    const qs = new URLSearchParams({
      role: params.role,
      tenantId: params.tenantId,
    });
    const res = await fetch(
      `/api/push/devices/${encodeURIComponent(params.deviceId)}?${qs.toString()}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (res.ok && params.isCurrentDevice) {
      clearSyncedPushSubscription(`${params.role}:${params.tenantId}`);
    }
    return res.ok;
  } catch {
    return false;
  }
}

export async function sendTestOwnerPush(params: {
  tenantId: string;
  role: 'owner' | 'admin';
}): Promise<boolean> {
  const token = await getFirebaseIdToken();
  if (!token) return false;
  try {
    const sub = await getCurrentPushSubscription();
    const res = await fetch('/api/push/test', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        tenantId: params.tenantId,
        role: params.role,
        subscription: sub ? sub.toJSON() : undefined,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function subscribeCustomerToBookingUpdates(params: {
  bookingId: string;
  tenantId: string;
  referenceCode?: string;
}): Promise<{ ok: boolean; permission: NotificationPermission | 'unsupported' }> {
  if (!isPushSupported()) {
    return { ok: false, permission: 'unsupported' };
  }
  try {
    const subscription = await ensurePushSubscription(true);
    if (!subscription) {
      return { ok: false, permission: getNotificationPermission() };
    }
    const res = await fetch('/api/push/subscribe-customer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookingId: params.bookingId,
        tenantId: params.tenantId,
        referenceCode: params.referenceCode || '',
        subscription: subscription.toJSON(),
      }),
    });
    return { ok: res.ok, permission: getNotificationPermission() };
  } catch {
    return { ok: false, permission: getNotificationPermission() };
  }
}

/**
 * Same-browser instant BroadcastChannel signal for local preview/open tabs.
 * Real cross-device Web Push + SSE are dispatched strictly on the trusted backend inside `POST /api/bookings`
 * ONLY after Firestore commits a non-duplicate booking (never triggered from unauthenticated visitor clients).
 */
export async function notifyBookingCreated(params: {
  booking: Booking;
  tenant: Tenant;
  customerSubscription?: PushSubscription | null;
}): Promise<void> {
  const { booking, tenant } = params;

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(BOOKING_BROADCAST_CHANNEL);
      bc.postMessage({
        type: 'new_booking',
        tenantId: tenant.id,
        booking,
      });
      bc.close();
    }
  } catch {
    // ignore BroadcastChannel failures
  }
}

export async function notifyCustomerBookingStatus(params: {
  tenantId: string;
  tenantName: string;
  slug: string;
  booking: Booking;
  status: string;
}): Promise<void> {
  const token = await getFirebaseIdToken();
  if (!token) return;
  try {
    await fetch('/api/push/notify-customer', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        tenantId: params.tenantId,
        tenantName: params.tenantName,
        slug: params.slug,
        bookingId: params.booking.id,
        referenceCode: params.booking.referenceCode,
        date: params.booking.date,
        time: params.booking.time,
        status: params.status,
      }),
    });
  } catch {
    // Non-fatal
  }
}

/**
 * Fetches 1 single booking document from Firestore when the owner opens a deep-linked notification
 * (`/dashboard?tab=bookings&bookingId=...`) and the booking isn't yet in local dashboard state.
 * Consumes strictly 1 Firestore read (ZERO collection scans, ZERO polling).
 */
export async function fetchSingleBookingFromCloud(
  tenantId: string,
  bookingId: string
): Promise<Booking | null> {
  const safeTenantId = tenantId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const safeBookingId = bookingId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!safeTenantId || !safeBookingId) return null;
  try {
    const snap = await getDoc(doc(db, 'tenants', safeTenantId, 'bookings', safeBookingId));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    const createdRaw = raw.createdAt;
    const createdAt =
      createdRaw instanceof Timestamp
        ? createdRaw.toDate().toISOString().slice(0, 10)
        : typeof createdRaw === 'string'
        ? createdRaw
        : new Date().toISOString().slice(0, 10);

    return {
      id: snap.id,
      referenceCode: String(raw.referenceCode || snap.id),
      tenantId: safeTenantId,
      serviceId: String(raw.serviceId || 'general'),
      serviceTitle: String(raw.serviceTitle || 'حجز موعد'),
      serviceDuration: Number(raw.serviceDuration) || 30,
      staffMemberId: typeof raw.staffMemberId === 'string' ? raw.staffMemberId : undefined,
      staffMemberName: typeof raw.staffMemberName === 'string' ? raw.staffMemberName : undefined,
      visitType: raw.visitType as VisitType | undefined,
      priceTRY: Number(raw.priceTRY) || 0,
      priceUSD: Number(raw.priceUSD) || 0,
      date: String(raw.date || ''),
      time: String(raw.time || ''),
      customerName: String(raw.customerName || 'عميل'),
      customerPhone: String(raw.customerPhone || ''),
      notes: typeof raw.notes === 'string' ? raw.notes : '',
      status: (raw.status as BookingStatus) || 'pending',
      source: raw.source === 'manual' ? 'manual' : 'online',
      receiptToken: typeof raw.receiptToken === 'string' ? raw.receiptToken : undefined,
      createdAt,
    };
  } catch {
    return null;
  }
}

export async function fetchRecentNotifications(params: {
  tenantId?: string;
  role: 'owner' | 'admin';
}): Promise<ClientNotificationItem[]> {
  const token = await getFirebaseIdToken();
  if (!token) return [];
  try {
    const qs = new URLSearchParams({
      role: params.role,
      ...(params.tenantId ? { tenantId: params.tenantId } : {}),
    });
    const res = await fetch(`/api/notifications/recent?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: ClientNotificationItem[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

export async function markNotificationsRead(params: {
  tenantId?: string;
  role: 'owner' | 'admin';
  ids?: string[];
}): Promise<{ ok: boolean; lastReadAt?: string; error?: string; code?: string }> {
  const token = await getFirebaseIdToken();
  if (!token) {
    return {
      ok: false,
      code: 'UNAUTHENTICATED',
      error: 'يرجى تسجيل الدخول أولاً لتحديث حالة قراءة الإشعارات.',
    };
  }
  try {
    const res = await fetch('/api/notifications/mark-read', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as {
      lastReadAt?: string;
      error?: string;
      code?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        code: data.code || 'MARK_READ_FAILED',
        error: data.error || 'تعذّر حفظ حالة قراءة الإشعارات سحابياً. حاول مرة أخرى.',
      };
    }
    return { ok: true, lastReadAt: data.lastReadAt };
  } catch {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      error: 'تعذّر الاتصال بالخادم لتحديث حالة قراءة الإشعارات.',
    };
  }
}

export function subscribeToNotificationStream(params: {
  tenantId?: string;
  role?: 'owner' | 'admin';
  onNotification: (item: ClientNotificationItem) => void;
  onReadSync?: (lastReadAt: string) => void;
  onConnectionStatus?: (status: { webPushConfigured?: boolean }) => void;
}): () => void {
  let active = true;
  let es: EventSource | null = null;
  let reconnectTimer: number | null = null;

  const connect = async () => {
    if (!active) return;
    const token = await getFirebaseIdToken();
    if (!token || !active) return;

    const role = params.role || 'owner';
    let ticket = '';
    try {
      const ticketResp = await fetch('/api/notifications/stream-ticket', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          role,
          ...(params.tenantId ? { tenantId: params.tenantId } : {}),
        }),
      });
      if (!active) return;
      if (!ticketResp.ok) {
        if (ticketResp.status !== 401 && ticketResp.status !== 403) {
          reconnectTimer = window.setTimeout(() => {
            void connect();
          }, 6000);
        }
        return;
      }
      const ticketData = (await ticketResp.json().catch(() => ({}))) as {
        ok?: boolean;
        ticket?: string;
      };
      ticket = typeof ticketData.ticket === 'string' ? ticketData.ticket.trim() : '';
    } catch {
      if (active) {
        reconnectTimer = window.setTimeout(() => {
          void connect();
        }, 6000);
      }
      return;
    }

    if (!ticket || !active) return;

    const qs = new URLSearchParams({
      ticket,
      role,
      ...(params.tenantId ? { tenantId: params.tenantId } : {}),
    });
    es = new EventSource(`/api/notifications/stream?${qs.toString()}`);

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as {
          type?: string;
          notification?: ClientNotificationItem;
          lastReadAt?: string;
          webPushConfigured?: boolean;
        };
        if (data.type === 'connected') {
          params.onConnectionStatus?.({ webPushConfigured: data.webPushConfigured });
        } else if (data.type === 'notification' && data.notification) {
          params.onNotification(data.notification);
        } else if (data.type === 'read_sync' && data.lastReadAt) {
          params.onReadSync?.(data.lastReadAt);
        }
      } catch {
        // Ignore non-JSON heartbeat lines
      }
    };

    es.onerror = () => {
      es?.close();
      es = null;
      if (active) {
        reconnectTimer = window.setTimeout(() => {
          void connect();
        }, 6000);
      }
    };
  };

  void connect();

  return () => {
    active = false;
    if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
    es?.close();
  };
}

export function subscribeLocalBookingBroadcast(
  onNewBooking: (tenantId: string, booking: Booking) => void
): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  const bc = new BroadcastChannel(BOOKING_BROADCAST_CHANNEL);
  bc.onmessage = (event) => {
    const data = event.data as { type?: string; tenantId?: string; booking?: Booking };
    if (data?.type === 'new_booking' && data.tenantId && data.booking) {
      onNewBooking(data.tenantId, data.booking);
    }
  };
  return () => bc.close();
}

export function playBookingChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playNote = (freq: number, start: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    };

    playNote(660, now, 0.16);
    playNote(880, now + 0.14, 0.24);

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignore autoplay-policy blocks before first gesture
  }
}

export function buildOwnerWhatsappConfirmUrl(params: {
  customerPhone?: string;
  customerName?: string;
  tenantName?: string;
  serviceTitle?: string;
  date?: string;
  timeFormatted?: string;
  referenceCode?: string;
}): string | null {
  const digits = (params.customerPhone || '').replace(/[^0-9]/g, '');
  if (!digits) return null;

  const lines = [
    `مرحباً ${params.customerName || 'عميلنا العزيز'}،`,
    `تم تأكيد حجزك في ${params.tenantName || 'موقعنا'} بنجاح ✅`,
    params.serviceTitle ? `الخدمة: ${params.serviceTitle}` : '',
    params.date ? `اليوم والتاريخ: ${params.date}` : '',
    params.timeFormatted ? `الساعة: ${params.timeFormatted}` : '',
    params.referenceCode ? `رقم المرجع: ${params.referenceCode}` : '',
    'ننتظرك بكل سرور!',
  ].filter(Boolean);

  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
}
