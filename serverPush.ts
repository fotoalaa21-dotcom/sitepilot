import crypto from 'node:crypto';
import type { Express, Request, Response } from 'express';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue } from 'firebase-admin/firestore';
import * as webpushPkg from 'web-push';
import type { PushSubscription } from 'web-push';
import { assertIsolatedFirestoreDatabaseId, getAdminBookingFirestore } from './serverBookings.js';

const webpush = (webpushPkg as unknown as { default?: typeof webpushPkg }).default || webpushPkg;

export interface FirebaseServerConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

export interface AuthenticatedPushUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  isAdmin: boolean;
}

export interface StoredPushDevice {
  id: string;
  tenantId: string;
  role: 'owner' | 'admin';
  userUid: string;
  subscription: PushSubscription;
  deviceLabel: string;
  platform: string;
  browser: string;
  endpointHash: string;
  userAgent: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicDeviceSummary {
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

export interface StoredCustomerPushSubscription {
  bookingId: string;
  tenantId: string;
  referenceCode: string;
  subscription: PushSubscription;
  createdAt: string;
}

/**
 * Lightweight in-dashboard notification item (NO customerPhone, NO customer notes, NO full booking copy).
 * Full booking details remain strictly inside authenticated `/tenants/{tenantId}/bookings/{bookingId}`.
 */
export interface ServerNotificationItem {
  id: string;
  tenantId: string;
  tenantName: string;
  targetAudience: 'owner' | 'admin';
  type: 'new_booking' | 'booking_status';
  title: string;
  body: string;
  bookingId?: string;
  referenceCode?: string;
  date?: string;
  time?: string;
  status?: string;
  url: string;
  createdAt: string;
  read?: boolean;
  readBy: string[];
}

export interface CommittedBookingEvent {
  tenantId: string;
  tenantName: string;
  bookingId: string;
  referenceCode: string;
  date: string;
  time: string;
  status: string;
  createdAt?: string;
}

export interface SafeWebPushPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
  icon: string;
  badge: string;
  requireInteraction: boolean;
  bookingId?: string;
  tenantId?: string;
}

export type PushDispatchState =
  | 'sent'
  | 'failed'
  | 'deduplicated_sent'
  | 'deduplicated_in_flight'
  | 'skipped_unconfigured'
  | 'max_attempts'
  | 'booking_not_found';

export interface PushDispatchResult {
  deduplicated: boolean;
  pushState: PushDispatchState;
  sseDelivered: number;
  ownerPushSent: number;
  adminPushSent: number;
  transientFailures: number;
  removedExpired: number;
  firestoreReads: number;
  firestoreWrites: number;
}

export interface PushDispatchClaimResult {
  allowed: boolean;
  reason:
    | 'claimed'
    | 'retry_after_failure'
    | 'reclaimed_expired_lease'
    | 'already_sent'
    | 'in_flight'
    | 'max_attempts'
    | 'booking_not_found';
  attempts: number;
  reads: number;
  writes: number;
}

export interface PushStorageAdapter {
  isPersistentFirestore: boolean;
  verifyTenantOwner: (
    tenantId: string,
    userUid: string
  ) => Promise<{ allowed: boolean; tenantName?: string; reads: number }>;
  upsertDevice: (
    device: StoredPushDevice
  ) => Promise<{ reads: number; writes: number; skippedUnchanged: boolean }>;
  listDevices: (scope: { role: 'owner' | 'admin'; tenantId: string }) => Promise<{
    devices: StoredPushDevice[];
    reads: number;
  }>;
  deleteDevice: (scope: {
    role: 'owner' | 'admin';
    tenantId: string;
    deviceId: string;
    userUid: string;
    isAdmin: boolean;
  }) => Promise<{ deleted: boolean; reads: number; writes: number }>;
  deleteDeviceByEndpoint: (scope: {
    role: 'owner' | 'admin';
    tenantId: string;
    endpointHash: string;
    userUid: string;
    isAdmin: boolean;
  }) => Promise<{ deleted: boolean; reads: number; writes: number }>;
  removeExpiredDevices: (scope: {
    role: 'owner' | 'admin';
    tenantId: string;
    deviceIds: string[];
  }) => Promise<{ removed: number; writes: number }>;
  claimBookingPushDispatch: (params: {
    tenantId: string;
    bookingId: string;
    claimId: string;
    nowMs: number;
    leaseTtlMs: number;
    maxAttempts: number;
  }) => Promise<PushDispatchClaimResult>;
  finalizeBookingPushDispatch: (params: {
    tenantId: string;
    bookingId: string;
    claimId: string;
    state: 'sent' | 'failed';
    nowMs: number;
    sentCount: number;
    failedCount: number;
    lastError?: string;
  }) => Promise<{ writes: number }>;
  getOwnerNotificationsLastReadAt: (tenantId: string) => Promise<{
    lastReadAtIso: string | null;
    lastReadAtMs: number | null;
    reads: number;
  }>;
  markOwnerNotificationsRead: (tenantId: string) => Promise<{
    ok: boolean;
    reason?: 'missing_doc' | 'error';
    error?: string;
    lastReadAtIso?: string;
    lastReadAtMs?: number;
    reads: number;
    writes: number;
  }>;
  listRecentBookingSummaries: (
    tenantId: string,
    tenantName: string,
    limitCount: number
  ) => Promise<{
    items: ServerNotificationItem[];
    reads: number;
  }>;
  verifyCustomerBooking?: (params: {
    tenantId: string;
    bookingId: string;
    referenceCode: string;
  }) => Promise<{ valid: boolean; reason?: 'not_found' | 'reference_mismatch' }>;
  getBookingSummary?: (
    tenantId: string,
    bookingId: string
  ) => Promise<{
    referenceCode: string;
    date: string;
    time: string;
    status: string;
  } | null>;
  saveCustomerSubscription: (entry: StoredCustomerPushSubscription) => Promise<{ writes: number }>;
  getCustomerSubscription: (
    tenantId: string,
    bookingId: string
  ) => Promise<{ sub: StoredCustomerPushSubscription | null; reads: number }>;
  deleteCustomerSubscription: (tenantId: string, bookingId: string) => Promise<{ writes: number }>;
}

export type PushSenderFn = (
  subscription: PushSubscription,
  payloadJson: string
) => Promise<{ ok: true } | { ok: false; statusCode: number; error?: string }>;

export interface PushNotificationController {
  notifyCommittedBooking: (event: CommittedBookingEvent) => Promise<PushDispatchResult>;
  getActiveSseClientCount: () => number;
  isWebPushConfigured: () => boolean;
}

const SUPER_ADMIN_EMAIL = (
  process.env.SUPER_ADMIN_EMAIL ||
  process.env.VITE_SUPER_ADMIN_EMAIL ||
  'fotoalaa21@gmail.com'
)
  .trim()
  .toLowerCase();
export const ADMIN_PUSH_TENANT_ID = 'admin';
const LEGACY_ADMIN_PUSH_TENANT_ID = '__admin__';
const MAX_DEVICES_PER_TENANT = 20;
const MAX_IN_MEMORY_ADMIN_NOTIFICATIONS = 100;
const DEFAULT_PUSH_LEASE_TTL_MS = 45_000;
const MAX_PUSH_RETRY_ATTEMPTS = 5;

interface SseClient {
  id: string;
  userUid: string;
  isAdmin: boolean;
  tenantId: string;
  res: Response;
}

function trimText(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

export function sanitizeFsId(val: unknown, maxLen = 128): string {
  return String(val ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, maxLen);
}

export function hashEndpoint(endpoint: string): string {
  return crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 24);
}

export function buildDeterministicDeviceId(
  role: 'owner' | 'admin',
  tenantId: string,
  endpointHash: string
): string {
  return sanitizeFsId(`${role}_${tenantId}_${endpointHash}`, 128);
}

const ALLOWED_PUSH_HOST_SUFFIXES = [
  '.googleapis.com',
  '.notify.windows.com',
  '.push.apple.com',
  '.push.services.mozilla.com',
  '.services.mozilla.com',
];

const ALLOWED_PUSH_HOSTS = new Set([
  'fcm.googleapis.com',
  'android.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
  'push.apple.com',
]);

function isAllowedWebPushEndpoint(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(':')) {
      return false;
    }
    if (ALLOWED_PUSH_HOSTS.has(host)) return true;
    return ALLOWED_PUSH_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
  } catch {
    return false;
  }
}

export function isValidPushSubscription(sub: unknown): sub is PushSubscription {
  if (!sub || typeof sub !== 'object') return false;
  const s = sub as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (
    typeof s.endpoint !== 'string' ||
    !s.endpoint.startsWith('https://') ||
    s.endpoint.length > 2000 ||
    !isAllowedWebPushEndpoint(s.endpoint)
  ) {
    return false;
  }
  if (!s.keys || typeof s.keys.p256dh !== 'string' || typeof s.keys.auth !== 'string') {
    return false;
  }
  if (s.keys.p256dh.length < 16 || s.keys.auth.length < 8) {
    return false;
  }
  return true;
}

export function normalizeAndValidateVapidKeyPair(
  publicKeyRaw: unknown,
  privateKeyRaw: unknown
): { publicKey: string; privateKey: string } | null {
  const cleanKey = (raw: unknown): string => {
    if (typeof raw !== 'string') return '';
    return raw
      .trim()
      .replace(/^['"]+|['"]+$/g, '')
      .replace(/\s+/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
  };

  const publicKey = cleanKey(publicKeyRaw);
  const privateKey = cleanKey(privateKeyRaw);
  if (!publicKey || !privateKey) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(publicKey) || !/^[A-Za-z0-9_-]+$/.test(privateKey)) {
    return null;
  }

  try {
    const pubBuf = Buffer.from(publicKey, 'base64url');
    const privBuf = Buffer.from(privateKey, 'base64url');
    // RFC 8292 / Web Push VAPID: uncompressed P-256 public key (65 bytes starting with 0x04) & 32-byte private key
    if (pubBuf.length !== 65 || pubBuf[0] !== 0x04 || privBuf.length !== 32) {
      return null;
    }
    return { publicKey, privateKey };
  } catch {
    return null;
  }
}

export function parseTimestampToMs(raw: unknown): number | null {
  if (raw == null) return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (raw instanceof Date) {
    const t = raw.getTime();
    return Number.isFinite(t) ? t : null;
  }
  if (typeof raw === 'object') {
    const maybeTs = raw as { toMillis?: () => number; toDate?: () => Date; _seconds?: number };
    if (typeof maybeTs.toMillis === 'function') {
      const t = maybeTs.toMillis();
      return Number.isFinite(t) ? t : null;
    }
    if (typeof maybeTs.toDate === 'function') {
      const t = maybeTs.toDate().getTime();
      return Number.isFinite(t) ? t : null;
    }
    if (typeof maybeTs._seconds === 'number') {
      return maybeTs._seconds * 1000;
    }
  }
  if (typeof raw === 'string' && raw.trim()) {
    const parsed = Date.parse(raw.trim());
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function parseDeviceMetadata(userAgentRaw: string): {
  platform: string;
  browser: string;
  deviceLabel: string;
} {
  const ua = (userAgentRaw || '').trim();
  const lower = ua.toLowerCase();

  let platform = 'جهاز كمبيوتر';
  if (/iphone/.test(lower)) platform = 'iPhone';
  else if (/ipad/.test(lower)) platform = 'iPad';
  else if (/android/.test(lower)) platform = 'Android';
  else if (/mac os x|macintosh/.test(lower)) platform = 'Mac';
  else if (/windows/.test(lower)) platform = 'Windows';
  else if (/linux/.test(lower)) platform = 'Linux';

  let browser = 'متصفح';
  if (/edg\//.test(lower)) browser = 'Edge';
  else if (/opr\/|opera/.test(lower)) browser = 'Opera';
  else if (/firefox|fxios/.test(lower)) browser = 'Firefox';
  else if (/crios|chrome/.test(lower)) browser = 'Chrome';
  else if (/safari/.test(lower)) browser = 'Safari';

  return {
    platform,
    browser,
    deviceLabel: `${platform} · ${browser}`,
  };
}

/**
 * Lock-screen safe Web Push payload builder.
 * NEVER includes customerPhone, customer notes, or owner email!
 */
export function buildSafeBookingPushPayload(event: CommittedBookingEvent): SafeWebPushPayload {
  const safeTenantName = trimText(event.tenantName, 100) || 'موقعك';
  const safeBookingId = sanitizeFsId(event.bookingId, 128);
  const safeTenantId = sanitizeFsId(event.tenantId, 128);
  const safeDate = trimText(event.date, 16);
  const safeTime = trimText(event.time, 10);
  const safeRef = trimText(event.referenceCode, 32);

  const deepLinkUrl = safeBookingId
    ? `/dashboard?tab=bookings&bookingId=${encodeURIComponent(safeBookingId)}`
    : '/dashboard?tab=bookings';

  const bodyParts = [`موعد يوم ${safeDate} الساعة ${safeTime}`];
  if (safeRef) bodyParts.push(`مرجع ${safeRef}`);

  return {
    title: `حجز جديد — ${safeTenantName}`,
    body: bodyParts.join(' · '),
    url: deepLinkUrl,
    tag: `booking-${safeBookingId || Date.now()}`,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    requireInteraction: true,
    bookingId: safeBookingId,
    tenantId: safeTenantId,
  };
}

export function buildInAppBookingNotification(
  event: CommittedBookingEvent,
  audience: 'owner' | 'admin'
): ServerNotificationItem {
  const safeTenantName = trimText(event.tenantName, 100) || 'موقعك';
  const safeBookingId = sanitizeFsId(event.bookingId, 128);
  const safeTenantId = sanitizeFsId(event.tenantId, 128);
  const safeDate = trimText(event.date, 16);
  const safeTime = trimText(event.time, 10);
  const safeRef = trimText(event.referenceCode, 32);
  const safeStatus = trimText(event.status, 24) || 'pending';

  const url =
    audience === 'admin'
      ? `/master-admin?tenantId=${encodeURIComponent(safeTenantId)}&bookingId=${encodeURIComponent(safeBookingId)}`
      : `/dashboard?tab=bookings&bookingId=${encodeURIComponent(safeBookingId)}`;

  return {
    id: `ntf-${safeBookingId}-${audience}`,
    tenantId: safeTenantId,
    tenantName: safeTenantName,
    targetAudience: audience,
    type: 'new_booking',
    title:
      audience === 'admin'
        ? `حجز جديد عبر المنصة — ${safeTenantName}`
        : `حجز جديد — ${safeTenantName}`,
    body: `${safeDate} الساعة ${safeTime}${safeRef ? ` · ${safeRef}` : ''}`,
    bookingId: safeBookingId,
    referenceCode: safeRef,
    date: safeDate,
    time: safeTime,
    status: safeStatus,
    url,
    createdAt: event.createdAt || new Date().toISOString(),
    readBy: [],
  };
}

export function toPublicDeviceSummary(
  device: StoredPushDevice,
  currentEndpointHash?: string
): PublicDeviceSummary {
  return {
    id: device.id,
    tenantId: device.tenantId,
    role: device.role,
    deviceLabel: device.deviceLabel,
    platform: device.platform,
    browser: device.browser,
    endpointHash: device.endpointHash,
    createdAt: device.createdAt,
    updatedAt: device.updatedAt,
    isCurrentDevice: currentEndpointHash ? device.endpointHash === currentEndpointHash : undefined,
  };
}

/**
 * Persistent Firestore-backed push storage targeting ONLY the isolated sub-platform database.
 * - NEVER uses `(default)`
 * - NEVER writes VAPID private keys to Firestore
 * - NEVER creates a duplicate notifications collection (reads directly from existing `bookings`)
 * - Uses atomic `pushDispatch` lease on existing booking docs for cross-instance deduplication
 */
export function createFirestorePushStorage(
  firebaseConfig: FirebaseServerConfig
): PushStorageAdapter {
  assertIsolatedFirestoreDatabaseId(firebaseConfig.firestoreDatabaseId);

  const getDb = () => getAdminBookingFirestore(firebaseConfig);

  const getDevicesCollection = (scope: { role: 'owner' | 'admin'; tenantId: string }) => {
    const db = getDb();
    if (scope.role === 'admin') {
      return db.collection('adminPushDevices');
    }
    const safeTenantId = sanitizeFsId(scope.tenantId);
    return db.collection('tenants').doc(safeTenantId).collection('pushDevices');
  };

  return {
    isPersistentFirestore: true,

    // FAIL-CLOSED tenant ownership verification (also returns tenantName to avoid duplicate reads!)
    async verifyTenantOwner(tenantId: string, userUid: string) {
      const safeTenantId = sanitizeFsId(tenantId);
      const cleanUid = trimText(userUid, 128);
      if (!safeTenantId || !cleanUid) return { allowed: false, reads: 0 };
      try {
        const snap = await getDb().collection('tenants').doc(safeTenantId).get();
        if (!snap.exists) return { allowed: false, reads: 1 };
        const data = snap.data() as { ownerUid?: unknown; name?: unknown } | undefined;
        const ownerUid = typeof data?.ownerUid === 'string' ? data.ownerUid.trim() : '';
        const tenantName = typeof data?.name === 'string' ? data.name.trim() : undefined;
        return {
          allowed: Boolean(ownerUid && ownerUid === cleanUid),
          tenantName,
          reads: 1,
        };
      } catch {
        return { allowed: false, reads: 1 };
      }
    },

    // Skip Firestore write if device subscription keys & metadata are completely unchanged.
    // For admin devices, also migrate any legacy `__admin__` deterministic doc seamlessly.
    async upsertDevice(device: StoredPushDevice) {
      const col = getDevicesCollection({ role: device.role, tenantId: device.tenantId });
      const ref = col.doc(device.id);
      const existingSnap = await ref.get();
      let reads = 1;
      let writes = 0;

      if (existingSnap.exists) {
        const prev = existingSnap.data() as Partial<StoredPushDevice> | undefined;
        const sameSub =
          prev?.userUid === device.userUid &&
          prev?.tenantId === device.tenantId &&
          prev?.subscription?.endpoint === device.subscription.endpoint &&
          prev?.subscription?.keys?.p256dh === device.subscription.keys?.p256dh &&
          prev?.subscription?.keys?.auth === device.subscription.keys?.auth &&
          prev?.deviceLabel === device.deviceLabel;
        if (sameSub) {
          return { reads, writes, skippedUnchanged: true };
        }
        await ref.set({
          ...device,
          createdAt: typeof prev?.createdAt === 'string' ? prev.createdAt : device.createdAt,
        });
        writes += 1;
        return { reads, writes, skippedUnchanged: false };
      }

      if (device.role === 'admin' && device.tenantId === ADMIN_PUSH_TENANT_ID) {
        const legacyId = buildDeterministicDeviceId(
          'admin',
          LEGACY_ADMIN_PUSH_TENANT_ID,
          device.endpointHash
        );
        if (legacyId !== device.id) {
          const legacyRef = col.doc(legacyId);
          const legacySnap = await legacyRef.get();
          reads += 1;
          if (legacySnap.exists) {
            const prevLegacy = legacySnap.data() as Partial<StoredPushDevice> | undefined;
            await ref.set({
              ...device,
              createdAt:
                typeof prevLegacy?.createdAt === 'string' ? prevLegacy.createdAt : device.createdAt,
            });
            await legacyRef.delete();
            writes += 2;
            return { reads, writes, skippedUnchanged: false };
          }
        }
      }

      await ref.set(device);
      writes += 1;
      return { reads, writes, skippedUnchanged: false };
    },

    async listDevices(scope) {
      const col = getDevicesCollection(scope);
      const snap = await col.limit(MAX_DEVICES_PER_TENANT).get();
      const devices: StoredPushDevice[] = [];
      for (const docSnap of snap.docs) {
        const data = docSnap.data() as Partial<StoredPushDevice>;
        if (!data || !isValidPushSubscription(data.subscription)) continue;
        const normalizedTenantId =
          scope.role === 'admin' &&
          (!data.tenantId || data.tenantId === LEGACY_ADMIN_PUSH_TENANT_ID)
            ? ADMIN_PUSH_TENANT_ID
            : String(data.tenantId || scope.tenantId);
        devices.push({
          id: docSnap.id,
          tenantId: normalizedTenantId,
          role: scope.role === 'admin' || data.role === 'admin' ? 'admin' : 'owner',
          userUid: String(data.userUid || ''),
          subscription: data.subscription,
          deviceLabel: String(data.deviceLabel || 'جهاز مسجّل'),
          platform: String(data.platform || 'جهاز'),
          browser: String(data.browser || 'متصفح'),
          endpointHash: String(data.endpointHash || hashEndpoint(data.subscription.endpoint)),
          userAgent: String(data.userAgent || ''),
          createdAt: String(data.createdAt || data.updatedAt || new Date().toISOString()),
          updatedAt: String(data.updatedAt || new Date().toISOString()),
        });
      }
      devices.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return { devices, reads: Math.max(1, snap.size) };
    },

    async deleteDevice(scope) {
      const safeId = sanitizeFsId(scope.deviceId);
      if (!safeId) return { deleted: false, reads: 0, writes: 0 };
      const ref = getDevicesCollection(scope).doc(safeId);
      const snap = await ref.get();
      if (!snap.exists) return { deleted: false, reads: 1, writes: 0 };
      const data = snap.data() as Partial<StoredPushDevice>;
      if (!scope.isAdmin && data.userUid !== scope.userUid) {
        return { deleted: false, reads: 1, writes: 0 };
      }
      await ref.delete();
      return { deleted: true, reads: 1, writes: 1 };
    },

    // Direct deterministic doc lookup (1 read + 1 write; falls back to legacy `__admin__` ID only if canonical missing)
    async deleteDeviceByEndpoint(scope) {
      const deterministicId = buildDeterministicDeviceId(
        scope.role,
        scope.tenantId,
        scope.endpointHash
      );
      const primary = await this.deleteDevice({
        role: scope.role,
        tenantId: scope.tenantId,
        deviceId: deterministicId,
        userUid: scope.userUid,
        isAdmin: scope.isAdmin,
      });
      if (primary.deleted || scope.role !== 'admin') {
        return primary;
      }

      const legacyId = buildDeterministicDeviceId(
        'admin',
        LEGACY_ADMIN_PUSH_TENANT_ID,
        scope.endpointHash
      );
      if (legacyId === deterministicId) {
        return primary;
      }
      const fallback = await this.deleteDevice({
        role: 'admin',
        tenantId: ADMIN_PUSH_TENANT_ID,
        deviceId: legacyId,
        userUid: scope.userUid,
        isAdmin: scope.isAdmin,
      });
      return {
        deleted: fallback.deleted,
        reads: primary.reads + fallback.reads,
        writes: primary.writes + fallback.writes,
      };
    },

    async removeExpiredDevices(scope) {
      if (scope.deviceIds.length === 0) return { removed: 0, writes: 0 };
      const col = getDevicesCollection(scope);
      const safeIds = scope.deviceIds.map((id) => sanitizeFsId(id)).filter(Boolean);
      await Promise.all(safeIds.map((id) => col.doc(id).delete()));
      return { removed: safeIds.length, writes: safeIds.length };
    },

    // Distributed atomic claim on existing booking document (survives restarts & multi-instance Cloud Run)
    async claimBookingPushDispatch(params) {
      const safeTenantId = sanitizeFsId(params.tenantId);
      const safeBookingId = sanitizeFsId(params.bookingId);
      if (!safeTenantId || !safeBookingId) {
        return { allowed: false, reason: 'booking_not_found', attempts: 0, reads: 0, writes: 0 };
      }

      const db = getDb();
      const bookingRef = db
        .collection('tenants')
        .doc(safeTenantId)
        .collection('bookings')
        .doc(safeBookingId);

      return db.runTransaction(async (tx) => {
        const snap = await tx.get(bookingRef);
        if (!snap.exists) {
          return {
            allowed: false,
            reason: 'booking_not_found' as const,
            attempts: 0,
            reads: 1,
            writes: 0,
          };
        }

        const data = snap.data() as {
          pushDispatch?: {
            state?: string;
            claimId?: string;
            claimedAt?: unknown;
            claimedAtMs?: number;
            attempts?: number;
          };
        };

        const prev = data.pushDispatch;
        const prevAttempts = typeof prev?.attempts === 'number' ? prev.attempts : 0;

        if (prev?.state === 'sent') {
          return {
            allowed: false,
            reason: 'already_sent' as const,
            attempts: prevAttempts,
            reads: 1,
            writes: 0,
          };
        }

        if (prev?.state === 'sending') {
          const claimedMs =
            typeof prev.claimedAtMs === 'number'
              ? prev.claimedAtMs
              : parseTimestampToMs(prev.claimedAt) ?? 0;
          if (claimedMs > 0 && params.nowMs - claimedMs < params.leaseTtlMs) {
            return {
              allowed: false,
              reason: 'in_flight' as const,
              attempts: prevAttempts,
              reads: 1,
              writes: 0,
            };
          }
        }

        if (prevAttempts >= params.maxAttempts) {
          return {
            allowed: false,
            reason: 'max_attempts' as const,
            attempts: prevAttempts,
            reads: 1,
            writes: 0,
          };
        }

        const nextAttempts = prevAttempts + 1;
        tx.update(bookingRef, {
          pushDispatch: {
            state: 'sending',
            claimId: params.claimId,
            claimedAt: FieldValue.serverTimestamp(),
            claimedAtMs: params.nowMs,
            attempts: nextAttempts,
          },
        });

        const reason =
          prev?.state === 'failed'
            ? ('retry_after_failure' as const)
            : prev?.state === 'sending'
            ? ('reclaimed_expired_lease' as const)
            : ('claimed' as const);

        return {
          allowed: true,
          reason,
          attempts: nextAttempts,
          reads: 1,
          writes: 1,
        };
      });
    },

    async finalizeBookingPushDispatch(params) {
      const safeTenantId = sanitizeFsId(params.tenantId);
      const safeBookingId = sanitizeFsId(params.bookingId);
      if (!safeTenantId || !safeBookingId) return { writes: 0 };

      const db = getDb();
      const bookingRef = db
        .collection('tenants')
        .doc(safeTenantId)
        .collection('bookings')
        .doc(safeBookingId);

      return db.runTransaction(async (tx) => {
        const snap = await tx.get(bookingRef);
        if (!snap.exists) return { writes: 0 };
        const data = snap.data() as {
          pushDispatch?: { claimId?: string; attempts?: number; claimedAt?: unknown; claimedAtMs?: number };
        };
        if (data.pushDispatch?.claimId && data.pushDispatch.claimId !== params.claimId) {
          // Another instance took over an expired lease; do not overwrite its state
          return { writes: 0 };
        }

        const nextDispatch: Record<string, unknown> = {
          state: params.state,
          claimId: params.claimId,
          claimedAt: data.pushDispatch?.claimedAt ?? FieldValue.serverTimestamp(),
          claimedAtMs: data.pushDispatch?.claimedAtMs ?? params.nowMs,
          attempts: data.pushDispatch?.attempts ?? 1,
          sentCount: params.sentCount,
          failedCount: params.failedCount,
        };

        if (params.state === 'sent') {
          nextDispatch.sentAt = FieldValue.serverTimestamp();
          nextDispatch.sentAtMs = params.nowMs;
        } else {
          nextDispatch.failedAt = FieldValue.serverTimestamp();
          nextDispatch.failedAtMs = params.nowMs;
          if (params.lastError) {
            nextDispatch.lastError = trimText(params.lastError, 200);
          }
        }

        tx.update(bookingRef, { pushDispatch: nextDispatch });
        return { writes: 1 };
      });
    },

    async getOwnerNotificationsLastReadAt(tenantId) {
      const safeTenantId = sanitizeFsId(tenantId);
      if (!safeTenantId) return { lastReadAtIso: null, lastReadAtMs: null, reads: 0 };
      const snap = await getDb().collection('tenantPrivate').doc(safeTenantId).get();
      if (!snap.exists) return { lastReadAtIso: null, lastReadAtMs: null, reads: 1 };
      const data = snap.data() as { notificationsLastReadAt?: unknown } | undefined;
      const ms = parseTimestampToMs(data?.notificationsLastReadAt);
      return {
        lastReadAtIso: ms !== null ? new Date(ms).toISOString() : null,
        lastReadAtMs: ms,
        reads: 1,
      };
    },

    // Safely updates ONLY `notificationsLastReadAt` using server timestamp inside a transaction.
    // NEVER creates a partial `tenantPrivate` document and NEVER modifies `ownerUid` or `ownerEmail`.
    async markOwnerNotificationsRead(tenantId) {
      const safeTenantId = sanitizeFsId(tenantId);
      if (!safeTenantId) {
        return {
          ok: false,
          reason: 'missing_doc' as const,
          error: 'معرّف الموقع غير صالح.',
          reads: 0,
          writes: 0,
        };
      }
      const db = getDb();
      const ref = db.collection('tenantPrivate').doc(safeTenantId);
      try {
        return await db.runTransaction(async (tx) => {
          const snap = await tx.get(ref);
          if (!snap.exists) {
            return {
              ok: false,
              reason: 'missing_doc' as const,
              error: 'تعذّر تحديث حالة القراءة لأن وثيقة إعدادات الموقع الخاصة (tenantPrivate) غير موجودة.',
              reads: 1,
              writes: 0,
            };
          }
          const serverNowMs = Date.now();
          const serverNowIso = new Date(serverNowMs).toISOString();
          tx.update(ref, {
            notificationsLastReadAt: FieldValue.serverTimestamp(),
          });
          return {
            ok: true,
            lastReadAtIso: serverNowIso,
            lastReadAtMs: serverNowMs,
            reads: 1,
            writes: 1,
          };
        });
      } catch {
        return {
          ok: false,
          reason: 'error' as const,
          error: 'تعذّر حفظ حالة قراءة الإشعارات سحابياً. حاول مرة أخرى.',
          reads: 1,
          writes: 0,
        };
      }
    },

    // Uses existing `tenants/{tenantId}/bookings` ordered by createdAt desc (limit <= 20) — 0 duplicate notification docs!
    async listRecentBookingSummaries(tenantId, tenantName, limitCount) {
      const safeTenantId = sanitizeFsId(tenantId);
      if (!safeTenantId) return { items: [], reads: 0 };
      const safeLimit = Math.min(20, Math.max(1, limitCount));
      const snap = await getDb()
        .collection('tenants')
        .doc(safeTenantId)
        .collection('bookings')
        .orderBy('createdAt', 'desc')
        .limit(safeLimit)
        .get();

      const items: ServerNotificationItem[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const createdMs = parseTimestampToMs(data.createdAt);
        const createdIso = createdMs !== null ? new Date(createdMs).toISOString() : new Date(0).toISOString();
        return buildInAppBookingNotification(
          {
            tenantId: safeTenantId,
            tenantName: tenantName || 'موقعك',
            bookingId: d.id,
            referenceCode: String(data.referenceCode || ''),
            date: String(data.date || ''),
            time: String(data.time || ''),
            status: String(data.status || 'pending'),
            createdAt: createdIso,
          },
          'owner'
        );
      });

      return { items, reads: Math.max(1, snap.size) };
    },

    async verifyCustomerBooking(params) {
      const safeTenantId = sanitizeFsId(params.tenantId);
      const safeBookingId = sanitizeFsId(params.bookingId);
      if (!safeTenantId || !safeBookingId) return { valid: false, reason: 'not_found' };
      const snap = await getDb()
        .collection('tenants')
        .doc(safeTenantId)
        .collection('bookings')
        .doc(safeBookingId)
        .get();
      if (!snap.exists) return { valid: false, reason: 'not_found' };
      const data = snap.data() as { referenceCode?: unknown } | undefined;
      const storedRef = trimText(data?.referenceCode, 40).toUpperCase();
      const providedRef = trimText(params.referenceCode, 40).toUpperCase();
      if (!storedRef || !providedRef || storedRef !== providedRef) {
        return { valid: false, reason: 'reference_mismatch' };
      }
      return { valid: true };
    },

    async getBookingSummary(tenantId, bookingId) {
      const safeTenantId = sanitizeFsId(tenantId);
      const safeBookingId = sanitizeFsId(bookingId);
      if (!safeTenantId || !safeBookingId) return null;
      const snap = await getDb()
        .collection('tenants')
        .doc(safeTenantId)
        .collection('bookings')
        .doc(safeBookingId)
        .get();
      if (!snap.exists) return null;
      const data = snap.data() as Record<string, unknown> | undefined;
      if (!data) return null;
      return {
        referenceCode: trimText(data.referenceCode, 40),
        date: trimText(data.date, 24),
        time: trimText(data.time, 16),
        status: trimText(data.status, 32) || 'pending',
      };
    },

    async saveCustomerSubscription(entry) {
      const safeTenantId = sanitizeFsId(entry.tenantId);
      const safeBookingId = sanitizeFsId(entry.bookingId);
      if (!safeTenantId || !safeBookingId) return { writes: 0 };
      await getDb()
        .collection('tenants')
        .doc(safeTenantId)
        .collection('customerPush')
        .doc(safeBookingId)
        .set(entry);
      return { writes: 1 };
    },

    async getCustomerSubscription(tenantId, bookingId) {
      const safeTenantId = sanitizeFsId(tenantId);
      const safeBookingId = sanitizeFsId(bookingId);
      if (!safeTenantId || !safeBookingId) return { sub: null, reads: 0 };
      const snap = await getDb()
        .collection('tenants')
        .doc(safeTenantId)
        .collection('customerPush')
        .doc(safeBookingId)
        .get();
      if (!snap.exists) return { sub: null, reads: 1 };
      const data = snap.data() as Partial<StoredCustomerPushSubscription>;
      if (!data || !isValidPushSubscription(data.subscription)) return { sub: null, reads: 1 };
      return {
        sub: {
          bookingId: safeBookingId,
          tenantId: safeTenantId,
          referenceCode: String(data.referenceCode || ''),
          subscription: data.subscription,
          createdAt: String(data.createdAt || new Date().toISOString()),
        },
        reads: 1,
      };
    },

    async deleteCustomerSubscription(tenantId, bookingId) {
      const safeTenantId = sanitizeFsId(tenantId);
      const safeBookingId = sanitizeFsId(bookingId);
      if (!safeTenantId || !safeBookingId) return { writes: 0 };
      await getDb()
        .collection('tenants')
        .doc(safeTenantId)
        .collection('customerPush')
        .doc(safeBookingId)
        .delete();
      return { writes: 1 };
    },
  };
}

const PUSH_ADMIN_CACHE_TTL_MS = 60_000;
const pushAdminUidCache = new Map<string, { isAdmin: boolean; expiresAt: number }>();

function hasPushAdminClaim(claims: Record<string, unknown> | null | undefined): boolean {
  if (!claims) return false;
  return (
    claims.isMaster === true ||
    claims.admin === true ||
    (typeof claims.role === 'string' && claims.role.trim().toLowerCase() === 'super_admin')
  );
}

async function isPushAdminUidInFirestore(
  uid: string,
  firebaseConfig: FirebaseServerConfig
): Promise<boolean> {
  if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) return false;
  const now = Date.now();
  const cached = pushAdminUidCache.get(uid);
  if (cached && cached.expiresAt > now) {
    return cached.isAdmin;
  }
  try {
    const db = getAdminBookingFirestore(firebaseConfig);
    const snap = await db.collection('admins').doc(uid).get();
    const isAdmin = snap.exists;
    if (pushAdminUidCache.size > 200) pushAdminUidCache.clear();
    pushAdminUidCache.set(uid, { isAdmin, expiresAt: now + PUSH_ADMIN_CACHE_TTL_MS });
    return isAdmin;
  } catch {
    return false;
  }
}

async function verifyFirebaseUserDefault(
  rawToken: string,
  firebaseConfig: FirebaseServerConfig
): Promise<AuthenticatedPushUser | null> {
  const idToken = rawToken.trim();
  if (!idToken || idToken.length > 4096) return null;

  try {
    getAdminBookingFirestore(firebaseConfig);
    const decoded = await getAuth().verifyIdToken(idToken);
    const email = (decoded.email || '').trim();
    const emailVerified = decoded.email_verified === true;
    const isAdmin =
      (emailVerified && email.toLowerCase() === SUPER_ADMIN_EMAIL) ||
      hasPushAdminClaim(decoded as unknown as Record<string, unknown>) ||
      (emailVerified && (await isPushAdminUidInFirestore(decoded.uid, firebaseConfig)));
    return {
      uid: decoded.uid,
      email,
      emailVerified,
      isAdmin,
    };
  } catch {
    // Fallback to Identity Toolkit lookup in local sandbox
  }

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        firebaseConfig.apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        customAttributes?: string;
      }>;
    };
    const user = data.users?.[0];
    if (!user || !user.localId) return null;
    const email = user.email || '';
    const emailVerified = user.emailVerified === true;
    let parsedClaims: Record<string, unknown> | null = null;
    if (typeof user.customAttributes === 'string' && user.customAttributes.trim()) {
      try {
        parsedClaims = JSON.parse(user.customAttributes) as Record<string, unknown>;
      } catch {
        parsedClaims = null;
      }
    }
    const isAdmin =
      (emailVerified && email.toLowerCase() === SUPER_ADMIN_EMAIL) ||
      hasPushAdminClaim(parsedClaims) ||
      (emailVerified && (await isPushAdminUidInFirestore(user.localId, firebaseConfig)));
    return {
      uid: user.localId,
      email,
      emailVerified,
      isAdmin,
    };
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string {
  const authHeader = String(req.headers.authorization || '');
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return '';
}

export function registerPushAndNotificationRoutes(
  app: Express,
  opts: {
    firebaseConfig: FirebaseServerConfig;
    createRateLimiter: (cfg: {
      windowMs: number;
      max: number;
      keyPrefix: string;
      message: string;
    }) => (req: Request, res: Response, next: () => void) => void;
    customStorage?: PushStorageAdapter;
    customUserVerifier?: (rawToken: string) => Promise<AuthenticatedPushUser | null>;
    customPushSender?: PushSenderFn;
    /** Optional VAPID override for isolated automated tests (production uses process.env ONLY). */
    customVapidKeys?: { publicKey: string; privateKey: string } | null;
    /** Optional clock override for deterministic lease/read-state tests. */
    nowProvider?: () => number;
    /** Optional lease TTL override for deterministic crash-recovery tests. */
    pushLeaseTtlMs?: number;
  }
): PushNotificationController {
  assertIsolatedFirestoreDatabaseId(opts.firebaseConfig.firestoreDatabaseId);

  const storage: PushStorageAdapter =
    opts.customStorage || createFirestorePushStorage(opts.firebaseConfig);
  const verifyUser =
    opts.customUserVerifier ||
    ((token: string) => verifyFirebaseUserDefault(token, opts.firebaseConfig));
  const nowMsFn = opts.nowProvider || (() => Date.now());
  const leaseTtlMs = opts.pushLeaseTtlMs ?? DEFAULT_PUSH_LEASE_TTL_MS;

  const sseClients = new Set<SseClient>();
  // Lightweight admin-only in-memory buffer (owners always read directly from existing `bookings`!)
  const adminRecentNotifications: ServerNotificationItem[] = [];

  // Strict env-only VAPID resolution (NO Firestore systemPrivate/vapidConfig fallback!)
  const resolveVapidConfig = (): {
    keys: { publicKey: string; privateKey: string } | null;
    reason: 'configured' | 'missing' | 'invalid_format';
  } => {
    const rawPub =
      opts.customVapidKeys !== undefined
        ? opts.customVapidKeys?.publicKey
        : process.env.VAPID_PUBLIC_KEY;
    const rawPriv =
      opts.customVapidKeys !== undefined
        ? opts.customVapidKeys?.privateKey
        : process.env.VAPID_PRIVATE_KEY;

    const hasAnyInput = Boolean(
      (typeof rawPub === 'string' && rawPub.trim()) ||
        (typeof rawPriv === 'string' && rawPriv.trim())
    );
    if (!hasAnyInput) {
      return { keys: null, reason: 'missing' };
    }
    const valid = normalizeAndValidateVapidKeyPair(rawPub, rawPriv);
    if (!valid) {
      return { keys: null, reason: 'invalid_format' };
    }
    return { keys: valid, reason: 'configured' };
  };

  let vapidConfigured = false;
  const vapidCheck = resolveVapidConfig();
  if (vapidCheck.keys) {
    const subject = process.env.VAPID_SUBJECT?.trim() || 'mailto:notifications@alaareklam.com';
    try {
      webpush.setVapidDetails(subject, vapidCheck.keys.publicKey, vapidCheck.keys.privateKey);
      vapidConfigured = true;
    } catch {
      vapidConfigured = false;
    }
  } else {
    console.warn(
      `[WebPush] VAPID keys ${vapidCheck.reason === 'missing' ? 'not set' : 'invalid'} in environment. Background Web Push is paused while bookings & SSE remain active.`
    );
  }

  const defaultPushSender: PushSenderFn = async (sub, payloadJson) => {
    if (!vapidConfigured) {
      return { ok: false, statusCode: 0, error: 'VAPID keys are not configured' };
    }
    try {
      await webpush.sendNotification(sub, payloadJson, {
        TTL: 86400,
        urgency: 'high',
      });
      return { ok: true };
    } catch (err: unknown) {
      const statusCode =
        typeof err === 'object' && err !== null && 'statusCode' in err
          ? Number((err as { statusCode?: unknown }).statusCode)
          : 0;
      return {
        ok: false,
        statusCode,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  };

  const pushSender: PushSenderFn = opts.customPushSender || defaultPushSender;
  const isWebPushReady = () => Boolean(vapidConfigured && vapidCheck.keys);

  const broadcastSseNotification = (notification: ServerNotificationItem): number => {
    const payload = `data: ${JSON.stringify({ type: 'notification', notification })}\n\n`;
    let delivered = 0;
    for (const client of sseClients) {
      const matchesTarget =
        (notification.targetAudience === 'admin' && client.isAdmin) ||
        (notification.targetAudience === 'owner' &&
          ((!client.isAdmin && client.tenantId === notification.tenantId) ||
            (client.isAdmin && client.tenantId === notification.tenantId)));
      if (!matchesTarget) continue;
      try {
        client.res.write(payload);
        delivered += 1;
      } catch {
        sseClients.delete(client);
      }
    }
    return delivered;
  };

  const broadcastSseReadSync = (tenantId: string, lastReadAt: string): number => {
    const payload = `data: ${JSON.stringify({ type: 'read_sync', tenantId, lastReadAt })}\n\n`;
    let delivered = 0;
    for (const client of sseClients) {
      if (client.tenantId !== tenantId) continue;
      try {
        client.res.write(payload);
        delivered += 1;
      } catch {
        sseClients.delete(client);
      }
    }
    return delivered;
  };

  const sendPushToStoredDevices = async (
    scope: { role: 'owner' | 'admin'; tenantId: string },
    devices: StoredPushDevice[],
    payload: SafeWebPushPayload
  ): Promise<{
    sent: number;
    transientFailures: number;
    removedExpired: number;
    writes: number;
    lastError?: string;
  }> => {
    if (devices.length === 0) {
      return { sent: 0, transientFailures: 0, removedExpired: 0, writes: 0 };
    }

    const jsonPayload = JSON.stringify(payload);
    let sent = 0;
    let transientFailures = 0;
    let lastError: string | undefined;
    const expiredIds: string[] = [];

    await Promise.all(
      devices.map(async (dev) => {
        const res = await pushSender(dev.subscription, jsonPayload);
        if (res.ok) {
          sent += 1;
        } else if (res.statusCode === 404 || res.statusCode === 410) {
          expiredIds.push(dev.id);
        } else {
          transientFailures += 1;
          lastError = res.error || `HTTP ${res.statusCode}`;
        }
      })
    );

    let removedExpired = 0;
    let writes = 0;
    if (expiredIds.length > 0) {
      const pruned = await storage.removeExpiredDevices({
        role: scope.role,
        tenantId: scope.tenantId,
        deviceIds: expiredIds,
      });
      removedExpired = pruned.removed;
      writes = pruned.writes;
    }

    return { sent, transientFailures, removedExpired, writes, lastError };
  };

  /**
   * Trusted server-side notification dispatcher:
   * - Real-time SSE works even if VAPID keys are not configured.
   * - Web Push uses a distributed atomic lease on the existing booking doc (`pushDispatch`):
   *   * Survives server restarts & multiple Cloud Run instances.
   *   * Never marks `'sent'` before actual send attempts.
   *   * Marks `'failed'` on transient send failures so retries succeed without duplicates.
   * - Zero separate notifications collection created in Firestore.
   */
  const notifyCommittedBooking = async (
    event: CommittedBookingEvent
  ): Promise<PushDispatchResult> => {
    const cleanBookingId = sanitizeFsId(event.bookingId, 128);
    const cleanTenantId = sanitizeFsId(event.tenantId, 128);
    if (!cleanBookingId || !cleanTenantId) {
      return {
        deduplicated: false,
        pushState: 'booking_not_found',
        sseDelivered: 0,
        ownerPushSent: 0,
        adminPushSent: 0,
        transientFailures: 0,
        removedExpired: 0,
        firestoreReads: 0,
        firestoreWrites: 0,
      };
    }

    const nowMs = nowMsFn();
    const createdIso = event.createdAt || new Date(nowMs).toISOString();
    const eventWithTime: CommittedBookingEvent = { ...event, createdAt: createdIso };
    const ownerNotification = buildInAppBookingNotification(eventWithTime, 'owner');
    const adminNotification = buildInAppBookingNotification(eventWithTime, 'admin');

    // Update lightweight admin-only in-memory buffer (0 Firestore writes)
    const filteredAdmin = adminRecentNotifications.filter((n) => n.bookingId !== cleanBookingId);
    adminRecentNotifications.length = 0;
    adminRecentNotifications.push(
      adminNotification,
      ...filteredAdmin.slice(0, MAX_IN_MEMORY_ADMIN_NOTIFICATIONS - 1)
    );

    // 1. Live in-dashboard SSE delivery (always active, even if VAPID is unconfigured!)
    const sseDelivered =
      broadcastSseNotification(ownerNotification) + broadcastSseNotification(adminNotification);

    // 2. If VAPID is not configured, pause background Web Push cleanly (0 Firestore reads/writes!)
    if (!isWebPushReady()) {
      return {
        deduplicated: false,
        pushState: 'skipped_unconfigured',
        sseDelivered,
        ownerPushSent: 0,
        adminPushSent: 0,
        transientFailures: 0,
        removedExpired: 0,
        firestoreReads: 0,
        firestoreWrites: 0,
      };
    }

    // 3. Distributed atomic claim on the existing booking doc (survives restarts & multi-instance Cloud Run)
    const claimId = `clm_${crypto.randomBytes(8).toString('hex')}`;
    const claim = await storage.claimBookingPushDispatch({
      tenantId: cleanTenantId,
      bookingId: cleanBookingId,
      claimId,
      nowMs,
      leaseTtlMs,
      maxAttempts: MAX_PUSH_RETRY_ATTEMPTS,
    });

    if (!claim.allowed) {
      const pushState: PushDispatchState =
        claim.reason === 'already_sent'
          ? 'deduplicated_sent'
          : claim.reason === 'in_flight'
          ? 'deduplicated_in_flight'
          : claim.reason === 'max_attempts'
          ? 'max_attempts'
          : 'booking_not_found';

      return {
        deduplicated: claim.reason === 'already_sent' || claim.reason === 'in_flight',
        pushState,
        sseDelivered,
        ownerPushSent: 0,
        adminPushSent: 0,
        transientFailures: 0,
        removedExpired: 0,
        firestoreReads: claim.reads,
        firestoreWrites: claim.writes,
      };
    }

    // 4. Fetch registered devices and attempt actual Web Push delivery BEFORE finalizing state
    const ownerPushPayload = buildSafeBookingPushPayload(eventWithTime);
    const adminPushPayload: SafeWebPushPayload = {
      ...ownerPushPayload,
      title: `حجز جديد عبر المنصة — ${trimText(event.tenantName, 100) || 'موقع'}`,
      url: adminNotification.url,
      tag: `admin-booking-${cleanBookingId}`,
    };

    const [ownerDevRes, adminDevRes] = await Promise.all([
      storage.listDevices({ role: 'owner', tenantId: cleanTenantId }),
      storage.listDevices({ role: 'admin', tenantId: ADMIN_PUSH_TENANT_ID }),
    ]);

    const [ownerPushRes, adminPushRes] = await Promise.all([
      sendPushToStoredDevices(
        { role: 'owner', tenantId: cleanTenantId },
        ownerDevRes.devices,
        ownerPushPayload
      ),
      sendPushToStoredDevices(
        { role: 'admin', tenantId: ADMIN_PUSH_TENANT_ID },
        adminDevRes.devices,
        adminPushPayload
      ),
    ]);

    const totalSent = ownerPushRes.sent + adminPushRes.sent;
    const totalTransientFailures = ownerPushRes.transientFailures + adminPushRes.transientFailures;
    const totalRemovedExpired = ownerPushRes.removedExpired + adminPushRes.removedExpired;

    // Never mark `'sent'` if delivery failed transiently with 0 successful deliveries -> mark `'failed'` to allow safe retry!
    const finalState: 'sent' | 'failed' =
      totalTransientFailures > 0 && totalSent === 0 ? 'failed' : 'sent';

    const finalized = await storage.finalizeBookingPushDispatch({
      tenantId: cleanTenantId,
      bookingId: cleanBookingId,
      claimId,
      state: finalState,
      nowMs: nowMsFn(),
      sentCount: totalSent,
      failedCount: totalTransientFailures,
      lastError: ownerPushRes.lastError || adminPushRes.lastError,
    });

    return {
      deduplicated: false,
      pushState: finalState,
      sseDelivered,
      ownerPushSent: ownerPushRes.sent,
      adminPushSent: adminPushRes.sent,
      transientFailures: totalTransientFailures,
      removedExpired: totalRemovedExpired,
      firestoreReads: claim.reads + ownerDevRes.reads + adminDevRes.reads,
      firestoreWrites:
        claim.writes + ownerPushRes.writes + adminPushRes.writes + finalized.writes,
    };
  };

  const pushLimiter = opts.createRateLimiter({
    windowMs: 60_000,
    max: 45,
    keyPrefix: 'push',
    message: 'طلبات إشعارات كثيرة جداً. يرجى الانتظار قليلاً.',
  });

  // Helper: verify user + fail-closed tenant ownership (returns tenantName to avoid extra Firestore read)
  const requireAuthorizedScope = async (
    req: Request,
    res: Response,
    params: { roleRaw?: unknown; tenantIdRaw?: unknown }
  ): Promise<{
    user: AuthenticatedPushUser;
    role: 'owner' | 'admin';
    tenantId: string;
    tenantName?: string;
  } | null> => {
    const token = extractBearerToken(req);
    const user = await verifyUser(token);
    if (!user) {
      res.status(401).json({ ok: false, error: 'يرجى تسجيل الدخول أولاً.' });
      return null;
    }

    // Fail-closed: reject non-admin callers explicitly requesting role=admin with 0 Firestore reads
    if (params.roleRaw === 'admin' && !user.isAdmin) {
      res.status(403).json({ ok: false, error: 'غير مصرح بالوصول إلى أجهزة أو إشعارات المدير العام.' });
      return null;
    }

    const resolvedRole: 'owner' | 'admin' =
      params.roleRaw === 'admin' && user.isAdmin ? 'admin' : 'owner';
    const cleanTenantId =
      resolvedRole === 'admin' ? ADMIN_PUSH_TENANT_ID : sanitizeFsId(params.tenantIdRaw, 128);

    if (!cleanTenantId) {
      res.status(400).json({ ok: false, error: 'معرّف الموقع مطلوب.' });
      return null;
    }

    let tenantName: string | undefined;
    if (resolvedRole === 'owner' && !user.isAdmin) {
      const check = await storage.verifyTenantOwner(cleanTenantId, user.uid);
      if (!check.allowed) {
        res.status(403).json({ ok: false, error: 'غير مصرح بالوصول إلى إشعارات أو أجهزة هذا الموقع.' });
        return null;
      }
      tenantName = check.tenantName;
    }

    return { user, role: resolvedRole, tenantId: cleanTenantId, tenantName };
  };

  // Public: expose VAPID public key & configuration status (NEVER exposes VAPID_PRIVATE_KEY!)
  app.get('/api/push/vapid-public-key', (_req: Request, res: Response) => {
    if (!isWebPushReady() || !vapidCheck.keys) {
      res.json({
        ok: true,
        configured: false,
        publicKey: null,
        reason: vapidCheck.reason,
        persistentStorage: storage.isPersistentFirestore,
        message: 'إشعارات الخلفية (Web Push) غير مفعّلة حتى ضبط مفاتيح VAPID في متغيرات البيئة.',
      });
      return;
    }

    res.json({
      ok: true,
      configured: true,
      publicKey: vapidCheck.keys.publicKey,
      persistentStorage: storage.isPersistentFirestore,
    });
  });

  // Authenticated: register/update owner or Super Admin device persistently (skips write if unchanged!)
  app.post('/api/push/subscribe-owner', pushLimiter, async (req: Request, res: Response) => {
    const { tenantId, role, subscription, deviceLabel } = (req.body || {}) as {
      tenantId?: unknown;
      role?: unknown;
      subscription?: unknown;
      deviceLabel?: unknown;
    };

    const scope = await requireAuthorizedScope(req, res, {
      roleRaw: role,
      tenantIdRaw: tenantId,
    });
    if (!scope) return;

    if (!isValidPushSubscription(subscription)) {
      res.status(400).json({ ok: false, error: 'بيانات اشتراك الإشعارات غير صالحة.' });
      return;
    }

    const ua = trimText(req.headers['user-agent'], 200);
    const meta = parseDeviceMetadata(ua);
    const epHash = hashEndpoint(subscription.endpoint);
    const deviceId = buildDeterministicDeviceId(scope.role, scope.tenantId, epHash);
    const nowIso = new Date(nowMsFn()).toISOString();

    const record: StoredPushDevice = {
      id: deviceId,
      tenantId: scope.tenantId,
      role: scope.role,
      userUid: scope.user.uid,
      subscription,
      deviceLabel: trimText(deviceLabel, 80) || meta.deviceLabel,
      platform: meta.platform,
      browser: meta.browser,
      endpointHash: epHash,
      userAgent: ua,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const upsertRes = await storage.upsertDevice(record);

    res.json({
      ok: true,
      id: deviceId,
      tenantId: scope.tenantId,
      role: scope.role,
      skippedUnchanged: upsertRes.skippedUnchanged,
      writes: upsertRes.writes,
      device: toPublicDeviceSummary(record, epHash),
    });
  });

  // Authenticated: list registered devices for this owner/admin (masked metadata ONLY, no crypto keys!)
  app.get('/api/push/devices', pushLimiter, async (req: Request, res: Response) => {
    const scope = await requireAuthorizedScope(req, res, {
      roleRaw: req.query.role,
      tenantIdRaw: req.query.tenantId,
    });
    if (!scope) return;

    const currentEndpoint = trimText(req.query.currentEndpoint, 2000);
    const currentHash = currentEndpoint ? hashEndpoint(currentEndpoint) : undefined;

    const { devices } = await storage.listDevices({
      role: scope.role,
      tenantId: scope.tenantId,
    });

    const visibleDevices = devices
      .filter((d) => scope.user.isAdmin || d.userUid === scope.user.uid)
      .map((d) => toPublicDeviceSummary(d, currentHash));

    res.json({
      ok: true,
      devices: visibleDevices,
      configured: isWebPushReady(),
      persistentStorage: storage.isPersistentFirestore,
    });
  });

  // Authenticated: delete a specific registered device (strict tenant & owner isolation)
  app.delete('/api/push/devices/:deviceId', pushLimiter, async (req: Request, res: Response) => {
    const scope = await requireAuthorizedScope(req, res, {
      roleRaw: req.query.role ?? (req.body as { role?: unknown } | undefined)?.role,
      tenantIdRaw: req.query.tenantId ?? (req.body as { tenantId?: unknown } | undefined)?.tenantId,
    });
    if (!scope) return;

    const cleanDeviceId = sanitizeFsId(req.params.deviceId, 128);
    if (!cleanDeviceId) {
      res.status(400).json({ ok: false, error: 'معرّف الجهاز غير صالح.' });
      return;
    }

    const result = await storage.deleteDevice({
      role: scope.role,
      tenantId: scope.tenantId,
      deviceId: cleanDeviceId,
      userUid: scope.user.uid,
      isAdmin: scope.user.isAdmin,
    });

    if (!result.deleted) {
      res.status(404).json({ ok: false, error: 'لم يتم العثور على الجهاز أو لا تملك صلاحية حذفه.' });
      return;
    }

    res.json({ ok: true, deletedId: cleanDeviceId });
  });

  // Authenticated: unsubscribe current device by endpoint (direct deterministic doc delete = 1 read + 1 write)
  app.post('/api/push/unsubscribe-owner', pushLimiter, async (req: Request, res: Response) => {
    const { endpoint, tenantId, role } = (req.body || {}) as {
      endpoint?: unknown;
      tenantId?: unknown;
      role?: unknown;
    };

    const scope = await requireAuthorizedScope(req, res, {
      roleRaw: role,
      tenantIdRaw: tenantId,
    });
    if (!scope) return;

    const cleanEndpoint = trimText(endpoint, 2000);
    if (!cleanEndpoint) {
      res.status(400).json({ ok: false, error: 'رابط اشتراك الجهاز مطلوب.' });
      return;
    }

    await storage.deleteDeviceByEndpoint({
      role: scope.role,
      tenantId: scope.tenantId,
      endpointHash: hashEndpoint(cleanEndpoint),
      userUid: scope.user.uid,
      isAdmin: scope.user.isAdmin,
    });

    res.json({ ok: true });
  });

  // Authenticated: send a test push notification to verified owner/admin devices
  app.post('/api/push/test', pushLimiter, async (req: Request, res: Response) => {
    const { tenantId, role, subscription } = (req.body || {}) as {
      tenantId?: unknown;
      role?: unknown;
      subscription?: unknown;
    };

    const scope = await requireAuthorizedScope(req, res, {
      roleRaw: role,
      tenantIdRaw: tenantId,
    });
    if (!scope) return;

    if (!isWebPushReady()) {
      res.status(503).json({
        ok: false,
        configured: false,
        error: 'إشعارات الخلفية (Web Push) غير مفعّلة حتى ضبط مفاتيح VAPID في متغيرات البيئة.',
      });
      return;
    }

    const testPayload: SafeWebPushPayload = {
      title: 'اختبار إشعارات الحجوزات — يعمل بنجاح',
      body: 'ستصلك إشعارات الحجوزات الجديدة فوراً على هذا الجهاز حتى لو كانت لوحة التحكم مغلقة.',
      url: scope.role === 'admin' ? '/master-admin' : '/dashboard?tab=bookings',
      tag: `test-${nowMsFn()}`,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      requireInteraction: false,
      tenantId: scope.tenantId,
    };

    if (isValidPushSubscription(subscription)) {
      const single = await pushSender(subscription, JSON.stringify(testPayload));
      if (single.ok) {
        res.json({ ok: true, sent: 1, totalDevices: 1, removedExpired: 0 });
        return;
      }
    }

    const { devices } = await storage.listDevices({
      role: scope.role,
      tenantId: scope.tenantId,
    });
    const ownedDevices = devices.filter(
      (d) => scope.user.isAdmin || d.userUid === scope.user.uid
    );

    if (ownedDevices.length === 0) {
      res.status(404).json({
        ok: false,
        error: 'لم يتم العثور على جهاز مشترك بعد. فعّل الإشعارات أولاً ثم أعد الاختبار.',
      });
      return;
    }

    const batchRes = await sendPushToStoredDevices(
      { role: scope.role, tenantId: scope.tenantId },
      ownedDevices,
      testPayload
    );

    res.json({
      ok: batchRes.sent > 0,
      sent: batchRes.sent,
      totalDevices: ownedDevices.length,
      removedExpired: batchRes.removedExpired,
    });
  });

  // Public (rate-limited): optional customer subscription for status updates on their own booking
  app.post('/api/push/subscribe-customer', pushLimiter, async (req: Request, res: Response) => {
    const { bookingId, tenantId, referenceCode, subscription } = (req.body || {}) as {
      bookingId?: unknown;
      tenantId?: unknown;
      referenceCode?: unknown;
      subscription?: unknown;
    };

    const cleanBookingId = sanitizeFsId(bookingId, 128);
    const cleanTenantId = sanitizeFsId(tenantId, 128);
    const cleanRef = trimText(referenceCode, 40);

    if (!cleanBookingId || !cleanTenantId || !isValidPushSubscription(subscription)) {
      res.status(400).json({ ok: false, error: 'بيانات اشتراك العميل غير صالحة.' });
      return;
    }

    if (storage.verifyCustomerBooking) {
      const verification = await storage.verifyCustomerBooking({
        tenantId: cleanTenantId,
        bookingId: cleanBookingId,
        referenceCode: cleanRef,
      });
      if (!verification.valid) {
        res.status(verification.reason === 'reference_mismatch' ? 403 : 404).json({
          ok: false,
          error: 'تعذّر التحقق من الحجز أو رمز المرجع لاشتراك الإشعارات.',
        });
        return;
      }
    }

    await storage.saveCustomerSubscription({
      bookingId: cleanBookingId,
      tenantId: cleanTenantId,
      referenceCode: cleanRef,
      subscription,
      createdAt: new Date(nowMsFn()).toISOString(),
    });

    res.json({ ok: true });
  });

  // HARDENED (Authenticated Owner/Admin ONLY): manual / retry booking notification trigger
  app.post('/api/push/notify-booking', pushLimiter, async (req: Request, res: Response) => {
    const { tenantId, tenantName, bookingId, referenceCode, date, time, status } = (req.body ||
      {}) as Record<string, unknown>;

    const scope = await requireAuthorizedScope(req, res, {
      roleRaw: 'owner',
      tenantIdRaw: tenantId,
    });
    if (!scope) return;

    const cleanBookingId = sanitizeFsId(bookingId, 128);
    if (!cleanBookingId) {
      res.status(400).json({ ok: false, error: 'بيانات الحجز غير مكتملة.' });
      return;
    }

    const authoritative = storage.getBookingSummary
      ? await storage.getBookingSummary(scope.tenantId, cleanBookingId)
      : null;
    if (storage.getBookingSummary && !authoritative) {
      res.status(404).json({ ok: false, error: 'الحجز غير موجود في قاعدة البيانات.' });
      return;
    }

    const cleanDate = authoritative?.date || trimText(date, 16);
    const cleanTime = authoritative?.time || trimText(time, 10);
    if (!cleanDate || !cleanTime) {
      res.status(400).json({ ok: false, error: 'بيانات الحجز غير مكتملة.' });
      return;
    }

    const result = await notifyCommittedBooking({
      tenantId: scope.tenantId,
      tenantName: scope.tenantName || trimText(tenantName, 140) || 'موقعك',
      bookingId: cleanBookingId,
      referenceCode: authoritative?.referenceCode || trimText(referenceCode, 40),
      date: cleanDate,
      time: cleanTime,
      status: authoritative?.status || trimText(status, 24) || 'pending',
    });

    res.json({ ok: true, ...result });
  });

  // Authenticated: notify customer when business owner confirms/updates their booking in dashboard
  app.post('/api/push/notify-customer', pushLimiter, async (req: Request, res: Response) => {
    const { tenantId, tenantName, bookingId, referenceCode, status, date, time, slug } =
      (req.body || {}) as Record<string, unknown>;

    const scope = await requireAuthorizedScope(req, res, {
      roleRaw: 'owner',
      tenantIdRaw: tenantId,
    });
    if (!scope) return;

    if (!isWebPushReady()) {
      res.json({ ok: true, sent: 0, configured: false });
      return;
    }

    const cleanBookingId = sanitizeFsId(bookingId, 128);
    const cleanTenantName = scope.tenantName || trimText(tenantName, 140) || 'الموقع';
    const cleanSlug = trimText(slug, 80);

    if (!cleanBookingId) {
      res.status(400).json({ ok: false, error: 'بيانات التحديث ناقصة.' });
      return;
    }

    const authoritative = storage.getBookingSummary
      ? await storage.getBookingSummary(scope.tenantId, cleanBookingId)
      : null;
    if (storage.getBookingSummary && !authoritative) {
      res.status(404).json({ ok: false, error: 'الحجز غير موجود في قاعدة البيانات.' });
      return;
    }

    const cleanStatus = authoritative?.status || trimText(status, 32);
    const cleanRef = authoritative?.referenceCode || trimText(referenceCode, 40);
    const cleanDate = authoritative?.date || trimText(date, 24);
    const cleanTime = authoritative?.time || trimText(time, 16);

    if (!cleanStatus) {
      res.status(400).json({ ok: false, error: 'بيانات التحديث ناقصة.' });
      return;
    }

    const statusLabelMap: Record<string, string> = {
      confirmed: 'تم تأكيد موعدك رسمياً',
      completed: 'تم تسجيل موعدك كمكتمل',
      cancelled: 'تم إلغاء الموعد',
      pending: 'طلب الحجز قيد المراجعة',
    };

    const { sub } = await storage.getCustomerSubscription(scope.tenantId, cleanBookingId);
    if (!sub) {
      res.json({ ok: true, sent: 0 });
      return;
    }

    const payload: SafeWebPushPayload = {
      title: `${statusLabelMap[cleanStatus] || 'تحديث على موعدك'} — ${cleanTenantName}`,
      body: `${cleanDate} الساعة ${cleanTime}${cleanRef ? ` · ${cleanRef}` : ''}`,
      url: cleanSlug ? `/booking-view/?slug=${encodeURIComponent(cleanSlug)}` : '/',
      tag: `cust-status-${cleanBookingId}`,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      requireInteraction: false,
      bookingId: cleanBookingId,
      tenantId: scope.tenantId,
    };

    const sendRes = await pushSender(sub.subscription, JSON.stringify(payload));
    if (!sendRes.ok && (sendRes.statusCode === 404 || sendRes.statusCode === 410)) {
      await storage.deleteCustomerSubscription(scope.tenantId, cleanBookingId);
    }

    res.json({ ok: true, sent: sendRes.ok ? 1 : 0 });
  });

  // Authenticated: fetch newest up to 20 bookings from existing `tenants/{tenantId}/bookings`
  // + compute unread state using server-stored `tenantPrivate/{tenantId}.notificationsLastReadAt`
  app.get('/api/notifications/recent', async (req: Request, res: Response) => {
    const scope = await requireAuthorizedScope(req, res, {
      roleRaw: req.query.role,
      tenantIdRaw: req.query.tenantId,
    });
    if (!scope) return;

    if (scope.role === 'admin') {
      const adminItems = adminRecentNotifications.slice(0, 20).map((n) => ({
        ...n,
        read: n.readBy.includes(scope.user.uid),
      }));
      res.json({
        ok: true,
        lastReadAt: null,
        unreadCount: adminItems.filter((i) => !i.read).length,
        items: adminItems,
      });
      return;
    }

    try {
      const [readState, recentBookings] = await Promise.all([
        storage.getOwnerNotificationsLastReadAt(scope.tenantId),
        storage.listRecentBookingSummaries(scope.tenantId, scope.tenantName || 'موقعك', 20),
      ]);

      const lastReadMs = readState.lastReadAtMs;
      const items = recentBookings.items.map((item) => {
        const itemMs = parseTimestampToMs(item.createdAt) ?? 0;
        const isRead = lastReadMs !== null && itemMs > 0 && itemMs <= lastReadMs;
        return {
          ...item,
          read: isRead,
        };
      });

      res.json({
        ok: true,
        lastReadAt: readState.lastReadAtIso,
        unreadCount: items.filter((i) => !i.read).length,
        items,
      });
    } catch {
      res.json({
        ok: true,
        lastReadAt: null,
        unreadCount: 0,
        items: [],
      });
    }
  });

  // Authenticated: mark all owner notifications as read using SERVER timestamp in `tenantPrivate/{tenantId}`
  // Syncs across all owner devices (via Firestore + instant SSE `read_sync` broadcast) with 1 single write!
  app.post('/api/notifications/mark-read', async (req: Request, res: Response) => {
    const { tenantId, role } = (req.body || {}) as {
      tenantId?: unknown;
      role?: unknown;
    };
    const scope = await requireAuthorizedScope(req, res, {
      roleRaw: role,
      tenantIdRaw: tenantId,
    });
    if (!scope) return;

    if (scope.role === 'admin') {
      for (const item of adminRecentNotifications) {
        if (!item.readBy.includes(scope.user.uid)) {
          item.readBy.push(scope.user.uid);
        }
      }
      res.json({ ok: true, lastReadAt: new Date(nowMsFn()).toISOString() });
      return;
    }

    const updated = await storage.markOwnerNotificationsRead(scope.tenantId);
    if (!updated.ok || !updated.lastReadAtIso) {
      const statusCode = updated.reason === 'missing_doc' ? 404 : 500;
      res.status(statusCode).json({
        ok: false,
        code: updated.reason === 'missing_doc' ? 'TENANT_PRIVATE_NOT_FOUND' : 'MARK_READ_FAILED',
        error:
          updated.error ||
          'تعذّر تحديث حالة قراءة الإشعارات سحابياً. لم تتغيّر حالة الإشعارات.',
      });
      return;
    }

    broadcastSseReadSync(scope.tenantId, updated.lastReadAtIso);

    res.json({
      ok: true,
      lastReadAt: updated.lastReadAtIso,
      writes: updated.writes,
    });
  });

  interface SseStreamTicket {
    user: AuthenticatedPushUser;
    role: 'owner' | 'admin';
    tenantId: string;
    tenantName?: string;
    expiresAt: number;
  }
  const sseTickets = new Map<string, SseStreamTicket>();
  const SSE_TICKET_TTL_MS = 60_000;

  // Issue a short-lived, single-use SSE connection ticket (never expose Firebase ID tokens in query URLs)
  app.post('/api/notifications/stream-ticket', pushLimiter, async (req: Request, res: Response) => {
    const { tenantId, role } = (req.body || {}) as {
      tenantId?: unknown;
      role?: unknown;
    };
    const roleRaw = role === 'admin' ? 'admin' : 'owner';
    const scope = await requireAuthorizedScope(req, res, {
      roleRaw,
      tenantIdRaw: roleRaw === 'admin' ? ADMIN_PUSH_TENANT_ID : tenantId,
    });
    if (!scope) return;

    const nowMs = nowMsFn();
    if (sseTickets.size > 1000) {
      for (const [k, v] of sseTickets.entries()) {
        if (v.expiresAt <= nowMs) sseTickets.delete(k);
      }
      if (sseTickets.size > 1000) sseTickets.clear();
    }

    const ticket = crypto.randomBytes(24).toString('hex');
    sseTickets.set(ticket, {
      user: scope.user,
      role: scope.role,
      tenantId: scope.tenantId,
      tenantName: scope.tenantName,
      expiresAt: nowMs + SSE_TICKET_TTL_MS,
    });

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      ticket,
      expiresInMs: SSE_TICKET_TTL_MS,
    });
  });

  // Authenticated SSE stream for instant in-platform booking alerts & cross-device read sync (0 polling!)
  app.get('/api/notifications/stream', async (req: Request, res: Response) => {
    const roleRaw: 'owner' | 'admin' = req.query.role === 'admin' ? 'admin' : 'owner';
    const requestedTenantId =
      roleRaw === 'admin' ? ADMIN_PUSH_TENANT_ID : sanitizeFsId(req.query.tenantId, 128);
    const ticketParam = typeof req.query.ticket === 'string' ? req.query.ticket.trim() : '';

    let scope: {
      user: AuthenticatedPushUser;
      role: 'owner' | 'admin';
      tenantId: string;
      tenantName?: string;
    } | null = null;

    if (ticketParam) {
      const entry = sseTickets.get(ticketParam);
      sseTickets.delete(ticketParam);
      if (!entry || entry.expiresAt <= nowMsFn()) {
        res.status(401).json({ ok: false, error: 'تذكرة البث منتهية الصلاحية أو غير صالحة.' });
        return;
      }
      if (entry.role !== roleRaw || entry.tenantId !== requestedTenantId) {
        res.status(403).json({ ok: false, error: 'غير مصرح باستخدام تذكرة البث لهذا النطاق.' });
        return;
      }
      scope = {
        user: entry.user,
        role: entry.role,
        tenantId: entry.tenantId,
        tenantName: entry.tenantName,
      };
    } else if (String(req.headers.authorization || '').startsWith('Bearer ')) {
      scope = await requireAuthorizedScope(req, res, {
        roleRaw,
        tenantIdRaw: roleRaw === 'admin' ? ADMIN_PUSH_TENANT_ID : req.query.tenantId,
      });
      if (!scope) return;
    } else {
      res.status(401).json({ ok: false, error: 'يرجى طلب تذكرة بث صالحة أولاً.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const client: SseClient = {
      id: `${scope.user.uid}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userUid: scope.user.uid,
      isAdmin: scope.role === 'admin' && scope.user.isAdmin,
      tenantId: scope.tenantId,
      res,
    };
    sseClients.add(client);

    res.write(
      `data: ${JSON.stringify({
        type: 'connected',
        tenantId: scope.tenantId,
        webPushConfigured: isWebPushReady(),
        ts: nowMsFn(),
      })}\n\n`
    );

    const keepalive = setInterval(() => {
      try {
        res.write(':keepalive\n\n');
      } catch {
        clearInterval(keepalive);
        sseClients.delete(client);
      }
    }, 25_000);
    if (typeof keepalive.unref === 'function') keepalive.unref();

    req.on('close', () => {
      clearInterval(keepalive);
      sseClients.delete(client);
    });
  });

  return {
    notifyCommittedBooking,
    getActiveSseClientCount: () => sseClients.size,
    isWebPushConfigured: isWebPushReady,
  };
}
