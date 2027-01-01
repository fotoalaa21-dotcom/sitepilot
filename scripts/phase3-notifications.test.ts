/**
 * Phase 3 Hardened Notifications Isolated Test Suite — All 12 Scenarios (ZERO live Firestore writes!)
 *
 *  1. Opening dashboard without writing a new device subscription (0 writes for unchanged subscription)
 *  2. Registering a brand-new device (1 write, masked listing with ZERO p256dh/auth leaked)
 *  3. Changing an existing device's push subscription keys (writes update cleanly)
 *  4. Deleting a device (explicit DELETE + direct deterministic unsubscribe + 410 Gone auto-pruning)
 *  5. Sending notification after a successful booking (and 0 notifications on failed/duplicate bookings; graceful degradation when VAPID is unconfigured)
 *  6. Transient push delivery failure & safe retry (marks 'failed', NOT 'sent', succeeds on retry without duplicates)
 *  7. Server restart resilience (deduplication + recent bookings + read state survive full restart)
 *  8. Multi-instance Cloud Run simulation (2 simultaneous Express instances racing on the same booking -> 1 push only)
 *  9. Displaying newest bookings via orderBy('createdAt', 'desc').limit(20) directly from bookings (0 duplicate collection)
 * 10. Mark all as read via server-side notificationsLastReadAt in tenantPrivate/{tenantId}
 * 11. Cross-device read state sync (SSE read_sync + persisted Firestore timestamp across containers)
 * 12. Customer PII & secret protection + strict cross-tenant isolation
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import * as webpushPkg from 'web-push';
import {
  registerBookingRoutes,
  type ServerBookingStore,
  type ServerBookingTx,
} from '../serverBookings.js';
import {
  buildDeterministicDeviceId,
  buildInAppBookingNotification,
  normalizeAndValidateVapidKeyPair,
  parseTimestampToMs,
  registerPushAndNotificationRoutes,
  type AuthenticatedPushUser,
  type PushDispatchClaimResult,
  type PushSenderFn,
  type PushStorageAdapter,
  type SafeWebPushPayload,
  type StoredCustomerPushSubscription,
  type StoredPushDevice,
} from '../serverPush.js';
import {
  buildPushSubscriptionFingerprint,
  shouldSyncPushSubscription,
  recordSyncedPushSubscription,
  clearSyncedPushSubscription,
} from '../src/utils/notifications.js';
import {
  buildDashboardBookingUrl,
  isSafeInternalDashboardUrl,
} from '../src/utils/router.js';

const webpush = (webpushPkg as unknown as { default?: typeof webpushPkg }).default || webpushPkg;
const ISOLATED_DB_ID = 'ai-studio-websaaspro-a5bfc592-f9c4-47f5-8315-103294b3ea8b';

// Minimal localStorage shim for testing client subscription fingerprint cache in Node
const fakeLocalStorageMap = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  get length() {
    return fakeLocalStorageMap.size;
  },
  clear() {
    fakeLocalStorageMap.clear();
  },
  getItem(key: string) {
    return fakeLocalStorageMap.has(key) ? fakeLocalStorageMap.get(key)! : null;
  },
  key(index: number) {
    return Array.from(fakeLocalStorageMap.keys())[index] ?? null;
  },
  removeItem(key: string) {
    fakeLocalStorageMap.delete(key);
  },
  setItem(key: string, value: string) {
    fakeLocalStorageMap.set(key, String(value));
  },
};

// ---------------------------------------------------------------------------
// Shared Isolated Firestore Mirror (simulates ONE Firestore DB shared by 1..N Cloud Run containers)
// ---------------------------------------------------------------------------
class SharedIsolatedFirestore implements ServerBookingStore, PushStorageAdapter {
  public isRealFirestore = false;
  public isPersistentFirestore = true;

  public docs = new Map<string, Record<string, unknown>>();
  public ownerDevices = new Map<string, Map<string, StoredPushDevice>>();
  public adminDevices = new Map<string, StoredPushDevice>();
  public customerPush = new Map<string, StoredCustomerPushSubscription>();
  public tenantLastReadMs = new Map<string, number>();

  public failNextBookingTx = false;
  public nowMs = Date.parse('2026-08-10T08:00:00.000Z');
  public totalReads = 0;
  public totalWrites = 0;
  private txLock: Promise<void> = Promise.resolve();

  private async withSerializedTx<T>(fn: () => Promise<T>): Promise<T> {
    let release!: () => void;
    const prev = this.txLock;
    this.txLock = new Promise<void>((res) => {
      release = res;
    });
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  // ServerBookingStore
  async runTransaction<T>(fn: (tx: ServerBookingTx) => Promise<T>): Promise<T> {
    return this.withSerializedTx(async () => {
      if (this.failNextBookingTx) {
        this.failNextBookingTx = false;
        throw new Error('Simulated Firestore outage');
      }
      const staged = new Map<string, Record<string, unknown>>();
      const ctx: ServerBookingTx = {
        get: async (docPath: string) => {
          this.totalReads += 1;
          const hit = staged.get(docPath) ?? this.docs.get(docPath);
          return hit ? (JSON.parse(JSON.stringify(hit)) as Record<string, unknown>) : null;
        },
        set: (docPath: string, data: Record<string, unknown>) => {
          const clone = JSON.parse(JSON.stringify(data)) as Record<string, unknown>;
          // Replace serverTimestamp sentinel with deterministic server clock ISO
          if (docPath.includes('/bookings/') && (typeof clone.createdAt !== 'string' || !clone.createdAt)) {
            clone.createdAt = new Date(this.nowMs).toISOString();
          }
          staged.set(docPath, clone);
        },
      };
      const res = await fn(ctx);
      for (const [k, v] of staged.entries()) {
        this.docs.set(k, v);
        this.totalWrites += 1;
      }
      return res;
    });
  }

  // PushStorageAdapter
  async verifyTenantOwner(tenantId: string, userUid: string) {
    this.totalReads += 1;
    const doc = this.docs.get(`tenants/${tenantId}`);
    if (!doc) return { allowed: false, reads: 1 };
    const allowed = String(doc.ownerUid || '') === userUid;
    return {
      allowed,
      tenantName: typeof doc.name === 'string' ? doc.name : undefined,
      reads: 1,
    };
  }

  async upsertDevice(device: StoredPushDevice) {
    this.totalReads += 1;
    const getExisting = () =>
      device.role === 'admin'
        ? this.adminDevices.get(device.id)
        : this.ownerDevices.get(device.tenantId)?.get(device.id);

    const prev = getExisting();
    if (prev) {
      const sameSub =
        prev.userUid === device.userUid &&
        prev.subscription.endpoint === device.subscription.endpoint &&
        prev.tenantId === device.tenantId &&
        prev.subscription.keys?.p256dh === device.subscription.keys?.p256dh &&
        prev.subscription.keys?.auth === device.subscription.keys?.auth &&
        prev.deviceLabel === device.deviceLabel;
      if (sameSub) {
        return { reads: 1, writes: 0, skippedUnchanged: true };
      }
    }

    let reads = 1;
    let writes = 0;
    const stored = JSON.parse(JSON.stringify(device)) as StoredPushDevice;
    if (prev?.createdAt) stored.createdAt = prev.createdAt;
    if (device.role === 'admin') {
      if (!prev && device.tenantId === 'admin') {
        const legacyId = buildDeterministicDeviceId('admin', '__admin__', device.endpointHash);
        const legacyPrev = this.adminDevices.get(legacyId);
        reads += 1;
        if (legacyPrev) {
          stored.createdAt = legacyPrev.createdAt || stored.createdAt;
          this.adminDevices.delete(legacyId);
          writes += 1;
        }
      }
      this.adminDevices.set(device.id, stored);
      writes += 1;
    } else {
      let bucket = this.ownerDevices.get(device.tenantId);
      if (!bucket) {
        bucket = new Map();
        this.ownerDevices.set(device.tenantId, bucket);
      }
      bucket.set(device.id, stored);
      writes += 1;
    }
    this.totalReads += reads - 1;
    this.totalWrites += writes;
    return { reads, writes, skippedUnchanged: false };
  }

  async listDevices(scope: { role: 'owner' | 'admin'; tenantId: string }) {
    const list =
      scope.role === 'admin'
        ? Array.from(this.adminDevices.values())
        : Array.from(this.ownerDevices.get(scope.tenantId)?.values() || []);
    const reads = Math.max(1, Math.min(20, list.length));
    this.totalReads += reads;
    return {
      devices: list.slice(0, 20).map((d) => {
        const copy = JSON.parse(JSON.stringify(d)) as StoredPushDevice;
        if (scope.role === 'admin' && (!copy.tenantId || copy.tenantId === '__admin__')) {
          copy.tenantId = 'admin';
        }
        return copy;
      }),
      reads,
    };
  }

  async deleteDevice(scope: {
    role: 'owner' | 'admin';
    tenantId: string;
    deviceId: string;
    userUid: string;
    isAdmin: boolean;
  }) {
    this.totalReads += 1;
    if (scope.role === 'admin') {
      const existed = this.adminDevices.delete(scope.deviceId);
      if (existed) this.totalWrites += 1;
      return { deleted: existed, reads: 1, writes: existed ? 1 : 0 };
    }
    const bucket = this.ownerDevices.get(scope.tenantId);
    const existing = bucket?.get(scope.deviceId);
    if (!existing) return { deleted: false, reads: 1, writes: 0 };
    if (!scope.isAdmin && existing.userUid !== scope.userUid) {
      return { deleted: false, reads: 1, writes: 0 };
    }
    bucket!.delete(scope.deviceId);
    this.totalWrites += 1;
    return { deleted: true, reads: 1, writes: 1 };
  }

  async deleteDeviceByEndpoint(scope: {
    role: 'owner' | 'admin';
    tenantId: string;
    endpointHash: string;
    userUid: string;
    isAdmin: boolean;
  }) {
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
    if (primary.deleted || scope.role !== 'admin') return primary;
    const legacyId = buildDeterministicDeviceId('admin', '__admin__', scope.endpointHash);
    if (legacyId === deterministicId) return primary;
    const fallback = await this.deleteDevice({
      role: 'admin',
      tenantId: 'admin',
      deviceId: legacyId,
      userUid: scope.userUid,
      isAdmin: scope.isAdmin,
    });
    return {
      deleted: fallback.deleted,
      reads: primary.reads + fallback.reads,
      writes: primary.writes + fallback.writes,
    };
  }

  async removeExpiredDevices(scope: {
    role: 'owner' | 'admin';
    tenantId: string;
    deviceIds: string[];
  }) {
    let removed = 0;
    if (scope.role === 'admin') {
      for (const id of scope.deviceIds) {
        if (this.adminDevices.delete(id)) removed += 1;
      }
    } else {
      const bucket = this.ownerDevices.get(scope.tenantId);
      if (bucket) {
        for (const id of scope.deviceIds) {
          if (bucket.delete(id)) removed += 1;
        }
      }
    }
    this.totalWrites += removed;
    return { removed, writes: removed };
  }

  async claimBookingPushDispatch(params: {
    tenantId: string;
    bookingId: string;
    claimId: string;
    nowMs: number;
    leaseTtlMs: number;
    maxAttempts: number;
  }): Promise<PushDispatchClaimResult> {
    return this.withSerializedTx(async () => {
      this.totalReads += 1;
      const docPath = `tenants/${params.tenantId}/bookings/${params.bookingId}`;
      const doc = this.docs.get(docPath);
      if (!doc) {
        return {
          allowed: false,
          reason: 'booking_not_found',
          attempts: 0,
          reads: 1,
          writes: 0,
        };
      }
      const prev = doc.pushDispatch as
        | { state?: string; claimId?: string; claimedAtMs?: number; attempts?: number }
        | undefined;
      const prevAttempts = prev?.attempts ?? 0;

      if (prev?.state === 'sent') {
        return { allowed: false, reason: 'already_sent', attempts: prevAttempts, reads: 1, writes: 0 };
      }
      if (prev?.state === 'sending' && prev.claimedAtMs && params.nowMs - prev.claimedAtMs < params.leaseTtlMs) {
        return { allowed: false, reason: 'in_flight', attempts: prevAttempts, reads: 1, writes: 0 };
      }
      if (prevAttempts >= params.maxAttempts) {
        return { allowed: false, reason: 'max_attempts', attempts: prevAttempts, reads: 1, writes: 0 };
      }

      const nextAttempts = prevAttempts + 1;
      doc.pushDispatch = {
        state: 'sending',
        claimId: params.claimId,
        claimedAtMs: params.nowMs,
        attempts: nextAttempts,
      };
      this.totalWrites += 1;
      return {
        allowed: true,
        reason:
          prev?.state === 'failed'
            ? 'retry_after_failure'
            : prev?.state === 'sending'
            ? 'reclaimed_expired_lease'
            : 'claimed',
        attempts: nextAttempts,
        reads: 1,
        writes: 1,
      };
    });
  }

  async finalizeBookingPushDispatch(params: {
    tenantId: string;
    bookingId: string;
    claimId: string;
    state: 'sent' | 'failed';
    nowMs: number;
    sentCount: number;
    failedCount: number;
    lastError?: string;
  }) {
    return this.withSerializedTx(async () => {
      const docPath = `tenants/${params.tenantId}/bookings/${params.bookingId}`;
      const doc = this.docs.get(docPath);
      if (!doc) return { writes: 0 };
      const prev = doc.pushDispatch as { claimId?: string; attempts?: number; claimedAtMs?: number } | undefined;
      if (prev?.claimId && prev.claimId !== params.claimId) return { writes: 0 };

      doc.pushDispatch = {
        state: params.state,
        claimId: params.claimId,
        claimedAtMs: prev?.claimedAtMs ?? params.nowMs,
        attempts: prev?.attempts ?? 1,
        sentCount: params.sentCount,
        failedCount: params.failedCount,
        ...(params.state === 'sent' ? { sentAtMs: params.nowMs } : { failedAtMs: params.nowMs }),
        ...(params.lastError ? { lastError: params.lastError } : {}),
      };
      this.totalWrites += 1;
      return { writes: 1 };
    });
  }

  async getOwnerNotificationsLastReadAt(tenantId: string) {
    this.totalReads += 1;
    const ms = this.tenantLastReadMs.get(tenantId) ?? null;
    return {
      lastReadAtIso: ms !== null ? new Date(ms).toISOString() : null,
      lastReadAtMs: ms,
      reads: 1,
    };
  }

  async markOwnerNotificationsRead(tenantId: string) {
    this.totalReads += 1;
    const privPath = `tenantPrivate/${tenantId}`;
    const existing = this.docs.get(privPath);
    if (!existing) {
      return {
        ok: false,
        reason: 'missing_doc' as const,
        error: 'تعذّر تحديث حالة القراءة لأن وثيقة إعدادات الموقع الخاصة (tenantPrivate) غير موجودة.',
        reads: 1,
        writes: 0,
      };
    }
    this.totalWrites += 1;
    const serverMs = this.nowMs;
    this.tenantLastReadMs.set(tenantId, serverMs);
    this.docs.set(privPath, {
      ...existing,
      notificationsLastReadAt: new Date(serverMs).toISOString(),
    });
    return {
      ok: true,
      lastReadAtIso: new Date(serverMs).toISOString(),
      lastReadAtMs: serverMs,
      reads: 1,
      writes: 1,
    };
  }

  async listRecentBookingSummaries(tenantId: string, tenantName: string, limitCount: number) {
    const prefix = `tenants/${tenantId}/bookings/`;
    const matched: Array<{ id: string; data: Record<string, unknown>; ms: number }> = [];
    for (const [k, v] of this.docs.entries()) {
      if (!k.startsWith(prefix)) continue;
      const id = k.slice(prefix.length);
      const ms = parseTimestampToMs(v.createdAt) ?? 0;
      matched.push({ id, data: v, ms });
    }
    // Mirrors Firestore `.orderBy('createdAt', 'desc').limit(limitCount)`
    matched.sort((a, b) => b.ms - a.ms);
    const sliced = matched.slice(0, Math.min(20, Math.max(1, limitCount)));
    const reads = Math.max(1, sliced.length);
    this.totalReads += reads;

    const items = sliced.map(({ id, data, ms }) =>
      buildInAppBookingNotification(
        {
          tenantId,
          tenantName,
          bookingId: id,
          referenceCode: String(data.referenceCode || ''),
          date: String(data.date || ''),
          time: String(data.time || ''),
          status: String(data.status || 'pending'),
          createdAt: new Date(ms).toISOString(),
        },
        'owner'
      )
    );
    return { items, reads };
  }

  async saveCustomerSubscription(entry: StoredCustomerPushSubscription) {
    this.totalWrites += 1;
    this.customerPush.set(`${entry.tenantId}::${entry.bookingId}`, entry);
    return { writes: 1 };
  }

  async getCustomerSubscription(tenantId: string, bookingId: string) {
    this.totalReads += 1;
    return { sub: this.customerPush.get(`${tenantId}::${bookingId}`) || null, reads: 1 };
  }

  async deleteCustomerSubscription(tenantId: string, bookingId: string) {
    this.totalWrites += 1;
    this.customerPush.delete(`${tenantId}::${bookingId}`);
    return { writes: 1 };
  }
}

// ---------------------------------------------------------------------------
// SSE Helper + Container Spawner
// ---------------------------------------------------------------------------
interface OpenedSseStream {
  events: Array<{ type: string; notification?: Record<string, unknown>; lastReadAt?: string }>;
  close: () => void;
}

function openSseStream(url: string): Promise<OpenedSseStream> {
  return new Promise((resolve, reject) => {
    const events: OpenedSseStream['events'] = [];
    const req = http.get(url, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error(`SSE failed with HTTP ${res.statusCode}`));
        return;
      }
      let buffer = '';
      let settled = false;
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => {
        buffer += chunk;
        const frames = buffer.split('\n\n');
        buffer = frames.pop() || '';
        for (const frame of frames) {
          const line = frame.split('\n').find((l) => l.startsWith('data: '));
          if (!line) continue;
          try {
            const parsed = JSON.parse(line.slice(6));
            events.push(parsed);
            if (!settled && parsed.type === 'connected') {
              settled = true;
              resolve({ events, close: () => req.destroy() });
            }
          } catch {
            // ignore keepalive
          }
        }
      });
      res.on('error', (err) => {
        if (!settled) reject(err);
      });
    });
    req.on('error', reject);
  });
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const USERS: Record<string, AuthenticatedPushUser> = {
  'token-owner-a': {
    uid: 'uid_owner_a',
    email: 'owner.a@example.test',
    emailVerified: true,
    isAdmin: false,
  },
  'token-owner-b': {
    uid: 'uid_owner_b',
    email: 'owner.b@example.test',
    emailVerified: true,
    isAdmin: false,
  },
  'token-admin': {
    uid: 'uid_super_admin',
    email: 'fotoalaa21@gmail.com',
    emailVerified: true,
    isAdmin: true,
  },
};

interface RunningContainer {
  baseUrl: string;
  controller: ReturnType<typeof registerPushAndNotificationRoutes>;
  apiFetch: (
    route: string,
    init?: RequestInit & { token?: string }
  ) => Promise<{ status: number; json: Record<string, unknown> }>;
  close: () => Promise<void>;
}

async function spawnContainer(params: {
  sharedDb: SharedIsolatedFirestore;
  vapidKeys: { publicKey: string; privateKey: string } | null;
  pushSender: PushSenderFn;
}): Promise<RunningContainer> {
  const app = express();
  app.use(express.json({ limit: '256kb' }));
  const noopLimiter = () => (_req: express.Request, _res: express.Response, next: () => void) =>
    next();

  const controller = registerPushAndNotificationRoutes(app, {
    firebaseConfig: {
      projectId: 'alaa-reklam',
      apiKey: 'isolated-key',
      firestoreDatabaseId: ISOLATED_DB_ID,
    },
    createRateLimiter: noopLimiter,
    customStorage: params.sharedDb,
    customUserVerifier: async (t) => USERS[t] || null,
    customPushSender: params.pushSender,
    customVapidKeys: params.vapidKeys,
    nowProvider: () => params.sharedDb.nowMs,
  });

  registerBookingRoutes(app, {
    firebaseConfig: {
      projectId: 'alaa-reklam',
      apiKey: 'isolated-key',
      firestoreDatabaseId: ISOLATED_DB_ID,
    },
    createRateLimiter: noopLimiter,
    customStore: params.sharedDb,
    nowProvider: () => new Date(params.sharedDb.nowMs),
    onBookingCommitted: async (event) => {
      await controller.notifyCommittedBooking({
        ...event,
        createdAt: new Date(params.sharedDb.nowMs).toISOString(),
      });
    },
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const apiFetch: RunningContainer['apiFetch'] = async (route, init) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(init?.headers as Record<string, string> | undefined),
    };
    if (init?.token) headers.Authorization = `Bearer ${init.token}`;
    const res = await fetch(`${baseUrl}${route}`, { ...init, headers });
    const text = await res.text();
    let json: Record<string, unknown> = {};
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
    return { status: res.status, json };
  };

  return {
    baseUrl,
    controller,
    apiFetch,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        if (typeof server.closeAllConnections === 'function') {
          server.closeAllConnections();
        }
      }),
  };
}

// ---------------------------------------------------------------------------
// Run All 12 Scenarios
// ---------------------------------------------------------------------------
async function main() {
  const sharedDb = new SharedIsolatedFirestore();
  const validVapid = webpush.generateVAPIDKeys();
  assert.ok(normalizeAndValidateVapidKeyPair(validVapid.publicKey, validVapid.privateKey));
  assert.equal(normalizeAndValidateVapidKeyPair('short16byteskey1234567', 'bad'), null);

  // Seed two isolated tenants
  sharedDb.docs.set('tenants/tenant_alpha', {
    id: 'tenant_alpha',
    slug: 'alpha-clinic',
    name: 'عيادة ألفا النموذجية',
    ownerUid: 'uid_owner_a',
    planId: 'booking_pro',
    subscriptionStatus: 'active',
    subscriptionEnd: '2099-12-31',
    permissions: { bookingChannel: 'platform', allowScheduleControl: true },
    services: [{ id: 'srv_checkup', title: 'فحص شامل', duration: 30, priceTRY: 600, active: true }],
    staffMembers: [],
    schedule: {
      paused: false,
      workingDays: [0, 1, 2, 3, 4, 5, 6],
      openTime: '09:00',
      closeTime: '20:00',
      slotInterval: 30,
      closedDates: [],
    },
  });
  sharedDb.docs.set('tenants/tenant_beta', {
    id: 'tenant_beta',
    slug: 'beta-salon',
    name: 'صالون بيتا النموذجي',
    ownerUid: 'uid_owner_b',
    planId: 'booking_pro',
    subscriptionStatus: 'active',
    subscriptionEnd: '2099-12-31',
    permissions: { bookingChannel: 'platform', allowScheduleControl: true },
    services: [{ id: 'srv_hair', title: 'قص وتصفيف', duration: 30, priceTRY: 400, active: true }],
    staffMembers: [],
    schedule: {
      paused: false,
      workingDays: [0, 1, 2, 3, 4, 5, 6],
      openTime: '09:00',
      closeTime: '20:00',
      slotInterval: 30,
      closedDates: [],
    },
  });
  sharedDb.docs.set('tenantPrivate/tenant_alpha', {
    tenantId: 'tenant_alpha',
    ownerUid: 'uid_owner_a',
    ownerEmail: 'owner.a@example.test',
    updatedAt: '2026-08-01T00:00:00.000Z',
  });
  // NOTE: tenantPrivate/tenant_beta is deliberately NOT seeded to verify missing-doc rejection & zero partial doc creation!

  const sentPushes: Array<{ endpoint: string; payload: SafeWebPushPayload; rawJson: string }> = [];
  const expiredEndpoints = new Set<string>();
  let failPushTransiently = false;
  let pushDelayMs = 0;

  const mockPushSender: PushSenderFn = async (sub, payloadJson) => {
    if (pushDelayMs > 0) await wait(pushDelayMs);
    if (expiredEndpoints.has(sub.endpoint)) {
      return { ok: false, statusCode: 410, error: 'Gone' };
    }
    if (failPushTransiently) {
      return { ok: false, statusCode: 503, error: 'Push gateway temporary 503' };
    }
    sentPushes.push({
      endpoint: sub.endpoint,
      payload: JSON.parse(payloadJson) as SafeWebPushPayload,
      rawJson: payloadJson,
    });
    return { ok: true };
  };

  console.log('=== Phase 3 Hardened Notifications Test Suite (12 Isolated Scenarios) ===');

  // -------------------------------------------------------------------------
  // Bonus Check: VAPID Unconfigured Mode (graceful degradation — bookings & SSE still work!)
  // -------------------------------------------------------------------------
  const unconfContainer = await spawnContainer({
    sharedDb,
    vapidKeys: null,
    pushSender: mockPushSender,
  });
  try {
    const vapidOff = await unconfContainer.apiFetch('/api/push/vapid-public-key');
    assert.equal(vapidOff.status, 200);
    assert.equal(vapidOff.json.configured, false);
    assert.equal(vapidOff.json.publicKey, null);
    assert.ok(!JSON.stringify(vapidOff.json).includes('privateKey'));

    const rawTokenReject = await unconfContainer.apiFetch(
      '/api/notifications/stream?role=owner&tenantId=tenant_alpha&token=token-owner-a'
    );
    assert.equal(rawTokenReject.status, 401, 'Raw ?token= query auth MUST be rejected with 401');

    const tOffRes = await unconfContainer.apiFetch('/api/notifications/stream-ticket', {
      method: 'POST',
      token: 'token-owner-a',
      body: JSON.stringify({ role: 'owner', tenantId: 'tenant_alpha' }),
    });
    assert.equal(tOffRes.status, 200);
    const sseOff = await openSseStream(
      `${unconfContainer.baseUrl}/api/notifications/stream?role=owner&tenantId=tenant_alpha&ticket=${encodeURIComponent(String(tOffRes.json.ticket))}`
    );
    const bkOff = await unconfContainer.apiFetch('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({
        tenantId: 'tenant_alpha',
        serviceId: 'srv_checkup',
        date: '2026-08-12',
        time: '09:00',
        customerName: 'عميل بدون VAPID',
        customerPhone: '+905550001111',
      }),
    });
    assert.equal(bkOff.status, 201);
    await wait(40);
    assert.equal(sseOff.events.filter((e) => e.type === 'notification').length, 1);
    assert.equal(sentPushes.length, 0);
    sseOff.close();
  } finally {
    await unconfContainer.close();
  }

  // Spawn Container #1 (with valid env VAPID keys)
  let container1 = await spawnContainer({
    sharedDb,
    vapidKeys: validVapid,
    pushSender: mockPushSender,
  });

  const subA1 = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/owner-a-dev-1',
    keys: {
      p256dh: 'BOr7SecretKeyOwnerA1111111111111111111111111',
      auth: 'AuthSecretOwnerA1',
    },
  };
  const subA1ChangedKeys = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/owner-a-dev-1',
    keys: {
      p256dh: 'BOr7RotatedNewKeyOwnerA222222222222222222222',
      auth: 'AuthSecretRotated2',
    },
  };
  const subAExpired = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/owner-a-expired',
    keys: {
      p256dh: 'BOr7SecretKeyOwnerAExpired111111111111111111',
      auth: 'AuthSecretExpired1',
    },
  };

  try {
    // -----------------------------------------------------------------------
    // [2/12] Register a brand-new device (1 write, masked listing)
    // -----------------------------------------------------------------------
    const vapidOn = await container1.apiFetch('/api/push/vapid-public-key');
    assert.equal(vapidOn.status, 200);
    assert.equal(vapidOn.json.configured, true);
    assert.equal(vapidOn.json.publicKey, validVapid.publicKey);
    assert.ok(!JSON.stringify(vapidOn.json).includes(validVapid.privateKey));

    const writesBeforeNew = sharedDb.totalWrites;
    const regNew = await container1.apiFetch('/api/push/subscribe-owner', {
      method: 'POST',
      token: 'token-owner-a',
      headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4) Safari/604.1' },
      body: JSON.stringify({ tenantId: 'tenant_alpha', role: 'owner', subscription: subA1 }),
    });
    assert.equal(regNew.status, 200);
    assert.equal(regNew.json.skippedUnchanged, false);
    assert.equal(regNew.json.writes, 1);
    assert.equal(sharedDb.totalWrites - writesBeforeNew, 1);
    const deviceA1Id = String(regNew.json.id);

    const listA = await container1.apiFetch(
      `/api/push/devices?role=owner&tenantId=tenant_alpha&currentEndpoint=${encodeURIComponent(subA1.endpoint)}`,
      { token: 'token-owner-a' }
    );
    assert.equal(listA.status, 200);
    assert.ok(!JSON.stringify(listA.json).includes('p256dh'));
    assert.ok(!JSON.stringify(listA.json).includes('AuthSecret'));
    console.log('✅ [2/12] New device registered (1 write) & masked listing passed.');

    // -----------------------------------------------------------------------
    // [1/12] Opening/reloading dashboard WITHOUT writing unchanged subscription
    // -----------------------------------------------------------------------
    const scopeKey = 'owner:tenant_alpha';
    clearSyncedPushSubscription(scopeKey);
    assert.equal(shouldSyncPushSubscription(scopeKey, subA1, sharedDb.nowMs), true);
    recordSyncedPushSubscription(scopeKey, subA1, sharedDb.nowMs);
    // Dashboard reload 5 minutes later -> client skips network call completely!
    assert.equal(shouldSyncPushSubscription(scopeKey, subA1, sharedDb.nowMs + 5 * 60_000), false);
    assert.ok(buildPushSubscriptionFingerprint(subA1).includes(subA1.endpoint));

    // Even if server endpoint IS called again with identical keys -> server ALSO skips Firestore write (0 writes!)
    const writesBeforeReload = sharedDb.totalWrites;
    const reloadSub = await container1.apiFetch('/api/push/subscribe-owner', {
      method: 'POST',
      token: 'token-owner-a',
      headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4) Safari/604.1' },
      body: JSON.stringify({ tenantId: 'tenant_alpha', role: 'owner', subscription: subA1 }),
    });
    assert.equal(reloadSub.status, 200);
    assert.equal(reloadSub.json.skippedUnchanged, true);
    assert.equal(reloadSub.json.writes, 0);
    assert.equal(sharedDb.totalWrites, writesBeforeReload);
    console.log('✅ [1/12] Dashboard reload performs 0 subscription writes (client & server guarded).');

    // -----------------------------------------------------------------------
    // [3/12] Changing push subscription keys updates Firestore (1 write)
    // -----------------------------------------------------------------------
    assert.equal(shouldSyncPushSubscription(scopeKey, subA1ChangedKeys, sharedDb.nowMs + 60_000), true);
    const writesBeforeRotate = sharedDb.totalWrites;
    const regChanged = await container1.apiFetch('/api/push/subscribe-owner', {
      method: 'POST',
      token: 'token-owner-a',
      headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4) Safari/604.1' },
      body: JSON.stringify({ tenantId: 'tenant_alpha', role: 'owner', subscription: subA1ChangedKeys }),
    });
    assert.equal(regChanged.status, 200);
    assert.equal(regChanged.json.skippedUnchanged, false);
    assert.equal(regChanged.json.writes, 1);
    assert.equal(sharedDb.totalWrites - writesBeforeRotate, 1);
    console.log('✅ [3/12] Changed push subscription keys detected & updated cleanly.');

    // Register a second (soon-to-expire) device to verify delete + 410 pruning
    const regExp = await container1.apiFetch('/api/push/subscribe-owner', {
      method: 'POST',
      token: 'token-owner-a',
      body: JSON.stringify({ tenantId: 'tenant_alpha', role: 'owner', subscription: subAExpired }),
    });
    assert.equal(regExp.status, 200);
    expiredEndpoints.add(subAExpired.endpoint);

    // -----------------------------------------------------------------------
    // [5/12] Send notification after successful booking (+ 410 auto-prune + 0 on failure/duplicate)
    // -----------------------------------------------------------------------
    const secretPhone = '+905559998877';
    const secretNotes = 'ملاحظة طبية سرية للعميل ممنوع تسريبها';
    const tA1Res = await container1.apiFetch('/api/notifications/stream-ticket', {
      method: 'POST',
      token: 'token-owner-a',
      body: JSON.stringify({ role: 'owner', tenantId: 'tenant_alpha' }),
    });
    assert.equal(tA1Res.status, 200);
    const sseOwnerA1 = await openSseStream(
      `${container1.baseUrl}/api/notifications/stream?role=owner&tenantId=tenant_alpha&ticket=${encodeURIComponent(String(tA1Res.json.ticket))}`
    );

    sentPushes.length = 0;
    sharedDb.nowMs += 60_000;
    const bookingReq = {
      tenantId: 'tenant_alpha',
      serviceId: 'srv_checkup',
      date: '2026-08-15',
      time: '10:00',
      customerName: 'أحمد العلي',
      customerPhone: secretPhone,
      notes: secretNotes,
    };
    const bkRes = await container1.apiFetch('/api/bookings', {
      method: 'POST',
      body: JSON.stringify(bookingReq),
    });
    assert.equal(bkRes.status, 201);
    const bk1 = bkRes.json.booking as { id: string; referenceCode: string };
    await wait(50);

    assert.equal(sentPushes.length, 1);
    assert.equal(sentPushes[0].payload.url, buildDashboardBookingUrl(bk1.id));
    assert.equal(isSafeInternalDashboardUrl(sentPushes[0].payload.url), true);
    assert.equal(sseOwnerA1.events.filter((e) => e.type === 'notification').length, 1);
    // Expired 410 device auto-pruned
    assert.equal(sharedDb.ownerDevices.get('tenant_alpha')?.size, 1);
    // Booking doc now holds pushDispatch.state === 'sent'
    const storedBk1 = sharedDb.docs.get(`tenants/tenant_alpha/bookings/${bk1.id}`) as {
      pushDispatch?: { state?: string };
    };
    assert.equal(storedBk1.pushDispatch?.state, 'sent');

    // Duplicate booking retry -> 0 notifications!
    sentPushes.length = 0;
    const dupRes = await container1.apiFetch('/api/bookings', {
      method: 'POST',
      body: JSON.stringify(bookingReq),
    });
    assert.equal(dupRes.status, 200);
    assert.equal(dupRes.json.deduplicated, true);
    assert.equal(sentPushes.length, 0);

    // Failed bookings (conflict 409 + DB outage 503) -> 0 notifications!
    const conflictRes = await container1.apiFetch('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({ ...bookingReq, customerName: 'عميل متعارض', customerPhone: '+905553334455' }),
    });
    assert.equal(conflictRes.status, 409);
    sharedDb.failNextBookingTx = true;
    const outageRes = await container1.apiFetch('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({ ...bookingReq, time: '11:00', customerPhone: '+905556667788' }),
    });
    assert.ok(outageRes.status >= 500 && outageRes.status < 600);
    assert.equal(sentPushes.length, 0);
    console.log('✅ [5/12] Push + SSE dispatched after committed booking (0 on failure/duplicate + VAPID off safe).');

    // -----------------------------------------------------------------------
    // [12/12] Customer PII & secret protection + strict cross-tenant isolation
    // -----------------------------------------------------------------------
    const pushDump = JSON.stringify(sentPushes);
    const sseDump = JSON.stringify(sseOwnerA1.events);
    assert.ok(!pushDump.includes(secretPhone) && !pushDump.includes('5559998877'));
    assert.ok(!pushDump.includes(secretNotes) && !pushDump.includes('owner.a@example.test'));
    assert.ok(!sseDump.includes(secretPhone) && !sseDump.includes(secretNotes));

    const recentCheck = await container1.apiFetch('/api/notifications/recent?role=owner&tenantId=tenant_alpha', {
      token: 'token-owner-a',
    });
    assert.ok(!JSON.stringify(recentCheck.json).includes(secretPhone));
    assert.ok(!JSON.stringify(recentCheck.json).includes(secretNotes));

    // Cross-tenant 403 checks
    assert.equal(
      (await container1.apiFetch('/api/push/devices?role=owner&tenantId=tenant_alpha', { token: 'token-owner-b' })).status,
      403
    );
    assert.equal(
      (await container1.apiFetch('/api/notifications/recent?role=owner&tenantId=tenant_alpha', { token: 'token-owner-b' })).status,
      403
    );
    assert.equal(
      (await container1.apiFetch('/api/notifications/mark-read', {
        method: 'POST',
        token: 'token-owner-b',
        body: JSON.stringify({ role: 'owner', tenantId: 'tenant_alpha' }),
      })).status,
      403
    );
    assert.equal(
      (await container1.apiFetch('/api/push/notify-booking', {
        method: 'POST',
        body: JSON.stringify({ tenantId: 'tenant_alpha', bookingId: bk1.id, date: '2026-08-15', time: '10:00' }),
      })).status,
      401
    );
    console.log('✅ [12/12] Customer PII, VAPID secret & cross-tenant isolation verified.');

    // -----------------------------------------------------------------------
    // [6/12] Transient push failure -> marks 'failed' (NOT 'sent') -> retry succeeds ONCE
    // -----------------------------------------------------------------------
    failPushTransiently = true;
    sentPushes.length = 0;
    sharedDb.nowMs += 60_000;
    const bkFailPushRes = await container1.apiFetch('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({
        tenantId: 'tenant_alpha',
        serviceId: 'srv_checkup',
        date: '2026-08-15',
        time: '12:00',
        customerName: 'منى خالد',
        customerPhone: '+905552223344',
      }),
    });
    assert.equal(bkFailPushRes.status, 201);
    const bkFailId = String((bkFailPushRes.json.booking as { id: string }).id);
    assert.equal(sentPushes.length, 0);

    const failedDoc = sharedDb.docs.get(`tenants/tenant_alpha/bookings/${bkFailId}`) as {
      pushDispatch?: { state?: string; attempts?: number };
    };
    assert.equal(failedDoc.pushDispatch?.state, 'failed', 'Failed delivery MUST NOT be marked sent!');
    assert.equal(failedDoc.pushDispatch?.attempts, 1);

    // Push provider recovers -> retry succeeds cleanly!
    failPushTransiently = false;
    const retryPush = await container1.controller.notifyCommittedBooking({
      tenantId: 'tenant_alpha',
      tenantName: 'عيادة ألفا النموذجية',
      bookingId: bkFailId,
      referenceCode: 'RETRY-OK',
      date: '2026-08-15',
      time: '12:00',
      status: 'pending',
    });
    assert.equal(retryPush.pushState, 'sent');
    assert.equal(retryPush.ownerPushSent, 1);
    assert.equal(sentPushes.length, 1);

    // Second retry after success -> blocked as deduplicated_sent!
    const afterSuccessRetry = await container1.controller.notifyCommittedBooking({
      tenantId: 'tenant_alpha',
      tenantName: 'عيادة ألفا النموذجية',
      bookingId: bkFailId,
      referenceCode: 'RETRY-OK',
      date: '2026-08-15',
      time: '12:00',
      status: 'pending',
    });
    assert.equal(afterSuccessRetry.deduplicated, true);
    assert.equal(afterSuccessRetry.pushState, 'deduplicated_sent');
    assert.equal(sentPushes.length, 1);
    console.log('✅ [6/12] Transient push failure -> failed state -> safe retry -> deduplicated passed.');

    // -----------------------------------------------------------------------
    // [7/12] Server Restart Resilience (shut down Container 1, start fresh Container 2)
    // -----------------------------------------------------------------------
    sseOwnerA1.close();
    await container1.close();

    // Brand-new Express instance (completely empty RAM!) sharing the same Firestore DB
    container1 = await spawnContainer({
      sharedDb,
      vapidKeys: validVapid,
      pushSender: mockPushSender,
    });
    sentPushes.length = 0;

    // Attempting to notify already-sent booking bk1 after restart -> blocked by Firestore pushDispatch!
    const postRestartDup = await container1.controller.notifyCommittedBooking({
      tenantId: 'tenant_alpha',
      tenantName: 'عيادة ألفا النموذجية',
      bookingId: bk1.id,
      referenceCode: bk1.referenceCode,
      date: '2026-08-15',
      time: '10:00',
      status: 'pending',
    });
    assert.equal(postRestartDup.deduplicated, true);
    assert.equal(postRestartDup.pushState, 'deduplicated_sent');
    assert.equal(sentPushes.length, 0);

    // Owner STILL sees recent bookings after server restart directly from `bookings`!
    const postRestartRecent = await container1.apiFetch(
      '/api/notifications/recent?role=owner&tenantId=tenant_alpha',
      { token: 'token-owner-a' }
    );
    assert.equal(postRestartRecent.status, 200);
    assert.ok((postRestartRecent.json.items as unknown[]).length >= 2);
    console.log('✅ [7/12] Server restart resilience (dedup + bookings-based history) passed.');

    // -----------------------------------------------------------------------
    // [8/12] Multi-Instance Cloud Run Simulation (2 concurrent containers racing)
    // -----------------------------------------------------------------------
    const container2 = await spawnContainer({
      sharedDb,
      vapidKeys: validVapid,
      pushSender: mockPushSender,
    });
    try {
      const raceBookingId = 'bk_cloudrun_race_1';
      sharedDb.nowMs += 60_000;
      sharedDb.docs.set(`tenants/tenant_alpha/bookings/${raceBookingId}`, {
        id: raceBookingId,
        tenantId: 'tenant_alpha',
        referenceCode: 'RACE-01',
        date: '2026-08-16',
        time: '14:00',
        status: 'pending',
        source: 'online',
        createdAt: new Date(sharedDb.nowMs).toISOString(),
      });

      sentPushes.length = 0;
      pushDelayMs = 40; // Keep lease in 'sending' briefly while second container races
      const [r1, r2] = await Promise.all([
        container1.controller.notifyCommittedBooking({
          tenantId: 'tenant_alpha',
          tenantName: 'عيادة ألفا النموذجية',
          bookingId: raceBookingId,
          referenceCode: 'RACE-01',
          date: '2026-08-16',
          time: '14:00',
          status: 'pending',
        }),
        container2.controller.notifyCommittedBooking({
          tenantId: 'tenant_alpha',
          tenantName: 'عيادة ألفا النموذجية',
          bookingId: raceBookingId,
          referenceCode: 'RACE-01',
          date: '2026-08-16',
          time: '14:00',
          status: 'pending',
        }),
      ]);
      pushDelayMs = 0;

      const sentTotal = r1.ownerPushSent + r2.ownerPushSent;
      assert.equal(sentTotal, 1, 'Exactly ONE Cloud Run container may send Web Push!');
      assert.equal(sentPushes.length, 1);
      assert.ok(
        (r1.pushState === 'sent' && r2.deduplicated) ||
          (r2.pushState === 'sent' && r1.deduplicated)
      );
      console.log('✅ [8/12] Multi-instance Cloud Run race simulation passed (1 push only).');

      // ---------------------------------------------------------------------
      // [9/12] Display newest 20 bookings ordered by createdAt desc (out of 25 total)
      // ---------------------------------------------------------------------
      for (let i = 1; i <= 25; i++) {
        sharedDb.nowMs += 1000;
        const id = `bk_order_${String(i).padStart(2, '0')}`;
        sharedDb.docs.set(`tenants/tenant_alpha/bookings/${id}`, {
          id,
          tenantId: 'tenant_alpha',
          referenceCode: `ORD-${i}`,
          date: '2026-08-18',
          time: '10:00',
          status: 'pending',
          source: 'online',
          createdAt: new Date(sharedDb.nowMs).toISOString(),
        });
      }

      const orderedRes = await container1.apiFetch(
        '/api/notifications/recent?role=owner&tenantId=tenant_alpha',
        { token: 'token-owner-a' }
      );
      const orderedItems = orderedRes.json.items as Array<{
        bookingId: string;
        createdAt: string;
        read: boolean;
      }>;
      assert.equal(orderedItems.length, 20, 'Must cap recent bookings at limit(20)');
      assert.equal(orderedItems[0].bookingId, 'bk_order_25', 'Newest booking must appear first!');
      assert.equal(orderedItems[19].bookingId, 'bk_order_06', '20th newest must be #06!');
      assert.equal(orderedRes.json.unreadCount, 20);
      console.log('✅ [9/12] Newest 20 bookings ordered by createdAt desc from bookings collection passed.');

      // ---------------------------------------------------------------------
      // [10/12] Mark all as read (server timestamp in tenantPrivate) +
      // [11/12] Sync read state across two devices (SSE read_sync + Container 2 query)
      // ---------------------------------------------------------------------
      const tD2Res = await container1.apiFetch('/api/notifications/stream-ticket', {
        method: 'POST',
        token: 'token-owner-a',
        body: JSON.stringify({ role: 'owner', tenantId: 'tenant_alpha' }),
      });
      assert.equal(tD2Res.status, 200);
      const device2Sse = await openSseStream(
        `${container1.baseUrl}/api/notifications/stream?role=owner&tenantId=tenant_alpha&ticket=${encodeURIComponent(String(tD2Res.json.ticket))}`
      );

      sharedDb.nowMs += 5000;
      const markRes = await container1.apiFetch('/api/notifications/mark-read', {
        method: 'POST',
        token: 'token-owner-a',
        body: JSON.stringify({
          role: 'owner',
          tenantId: 'tenant_alpha',
          // Malicious/skewed client clock MUST be ignored by server!
          clientTime: '2099-01-01T00:00:00.000Z',
        }),
      });
      assert.equal(markRes.status, 200);
      assert.equal(markRes.json.lastReadAt, new Date(sharedDb.nowMs).toISOString());
      await wait(40);

      // Device 2 received real-time read_sync over SSE
      const readSyncEvents = device2Sse.events.filter((e) => e.type === 'read_sync');
      assert.equal(readSyncEvents.length, 1);
      assert.equal(readSyncEvents[0].lastReadAt, new Date(sharedDb.nowMs).toISOString());
      device2Sse.close();

      // Device 2 querying a DIFFERENT Cloud Run container sees unreadCount === 0!
      const device2Recent = await container2.apiFetch(
        '/api/notifications/recent?role=owner&tenantId=tenant_alpha',
        { token: 'token-owner-a' }
      );
      assert.equal(device2Recent.json.unreadCount, 0);
      assert.ok((device2Recent.json.items as Array<{ read: boolean }>).every((i) => i.read === true));

      // A brand-new booking arrives AFTER mark-read -> unreadCount becomes strictly 1!
      sharedDb.nowMs += 5000;
      sharedDb.docs.set('tenants/tenant_alpha/bookings/bk_after_read', {
        id: 'bk_after_read',
        tenantId: 'tenant_alpha',
        referenceCode: 'AFTER-1',
        date: '2026-08-19',
        time: '15:00',
        status: 'pending',
        source: 'online',
        createdAt: new Date(sharedDb.nowMs).toISOString(),
      });
      const afterNewRes = await container2.apiFetch(
        '/api/notifications/recent?role=owner&tenantId=tenant_alpha',
        { token: 'token-owner-a' }
      );
      assert.equal(afterNewRes.json.unreadCount, 1);
      const afterItems = afterNewRes.json.items as Array<{ bookingId: string; read: boolean }>;
      assert.equal(afterItems[0].bookingId, 'bk_after_read');
      assert.equal(afterItems[0].read, false);
      assert.equal(afterItems[1].read, true);
      console.log('✅ [10/12] Mark all as read via server-time notificationsLastReadAt passed.');
      console.log('✅ [11/12] Cross-device read state sync (SSE read_sync + Container 2) passed.');
    } finally {
      await container2.close();
    }

    // -----------------------------------------------------------------------
    // [4/12] Delete device (explicit DELETE + direct deterministic unsubscribe)
    // -----------------------------------------------------------------------
    const delRes = await container1.apiFetch(
      `/api/push/devices/${deviceA1Id}?role=owner&tenantId=tenant_alpha`,
      { method: 'DELETE', token: 'token-owner-a' }
    );
    assert.equal(delRes.status, 200);
    assert.equal(delRes.json.deletedId, deviceA1Id);
    assert.equal(sharedDb.ownerDevices.get('tenant_alpha')?.size, 0);

    // Re-register & test direct deterministic POST /api/push/unsubscribe-owner (1 read + 1 write, no collection scan)
    await container1.apiFetch('/api/push/subscribe-owner', {
      method: 'POST',
      token: 'token-owner-a',
      body: JSON.stringify({ tenantId: 'tenant_alpha', role: 'owner', subscription: subA1 }),
    });
    const readsBeforeUnsub = sharedDb.totalReads;
    const unsubRes = await container1.apiFetch('/api/push/unsubscribe-owner', {
      method: 'POST',
      token: 'token-owner-a',
      body: JSON.stringify({ tenantId: 'tenant_alpha', role: 'owner', endpoint: subA1.endpoint }),
    });
    assert.equal(unsubRes.status, 200);
    // verifyTenantOwner (1 read) + direct doc get (1 read) = 2 reads total (zero listDevices scan!)
    assert.equal(sharedDb.totalReads - readsBeforeUnsub, 2);
    assert.equal(sharedDb.ownerDevices.get('tenant_alpha')?.size, 0);
    console.log('✅ [4/12] Explicit device delete & direct deterministic unsubscribe passed.');

    // -----------------------------------------------------------------------
    // [Extra Fix Checks] adminPushDevices ('admin' + legacy '__admin__') &
    // tenantPrivate safe transactional mark-read (no partial doc creation)
    // -----------------------------------------------------------------------
    // 1. Register admin device -> strictly stores tenantId='admin' & canonical ID admin_admin_<hash>
    const subAdminCanonical = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/admin-canonical-device',
      keys: {
        p256dh: 'BAdminCanonicalKey1234567890123456789012345678901234567890123456789012345',
        auth: 'AdminAuthKey1234',
      },
    };
    const subAdminLegacy = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/admin-legacy-device',
      keys: {
        p256dh: 'BAdminLegacyKey1234567890123456789012345678901234567890123456789012345678',
        auth: 'AdminLegacyAuth1',
      },
    };
    const adminRegRes = await container1.apiFetch('/api/push/subscribe-owner', {
      method: 'POST',
      token: 'token-admin',
      body: JSON.stringify({
        role: 'admin',
        tenantId: 'admin',
        subscription: subAdminCanonical,
        deviceLabel: 'Mac · Chrome Admin',
      }),
    });
    assert.equal(adminRegRes.status, 200);
    assert.equal(adminRegRes.json.tenantId, 'admin');
    const canonicalAdminId = String(adminRegRes.json.id);
    assert.ok(canonicalAdminId.startsWith('admin_admin_'), `Expected canonical ID admin_admin_*, got ${canonicalAdminId}`);
    assert.equal(sharedDb.adminDevices.get(canonicalAdminId)?.tenantId, 'admin');

    // Re-sync unchanged admin device -> 0 extra writes
    const writesBeforeAdminResync = sharedDb.totalWrites;
    const adminResync = await container1.apiFetch('/api/push/subscribe-owner', {
      method: 'POST',
      token: 'token-admin',
      body: JSON.stringify({
        role: 'admin',
        tenantId: 'admin',
        subscription: subAdminCanonical,
        deviceLabel: 'Mac · Chrome Admin',
      }),
    });
    assert.equal(adminResync.status, 200);
    assert.equal(adminResync.json.skippedUnchanged, true);
    assert.equal(sharedDb.totalWrites - writesBeforeAdminResync, 0);

    // Seed a legacy admin device doc with old tenantId='__admin__' & legacy ID
    const legacyHash = crypto.createHash('sha256').update(subAdminLegacy.endpoint).digest('hex').slice(0, 24);
    const legacyAdminDocId = buildDeterministicDeviceId('admin', '__admin__', legacyHash);
    sharedDb.adminDevices.set(legacyAdminDocId, {
      id: legacyAdminDocId,
      tenantId: '__admin__',
      role: 'admin',
      userUid: 'uid_admin',
      subscription: subAdminLegacy,
      deviceLabel: 'iPhone · Legacy Admin',
      platform: 'iPhone',
      browser: 'Safari',
      endpointHash: legacyHash,
      userAgent: 'iPhone Safari',
      createdAt: '2026-07-01T00:00:00.000Z',
      updatedAt: '2026-07-01T00:00:00.000Z',
    });

    // 2. List admin devices -> returns BOTH canonical & legacy normalized to tenantId='admin'
    const adminListRes = await container1.apiFetch('/api/push/devices?role=admin&tenantId=admin', {
      token: 'token-admin',
    });
    assert.equal(adminListRes.status, 200);
    const adminDevicesList = adminListRes.json.devices as Array<{ id: string; tenantId: string }>;
    assert.equal(adminDevicesList.length, 2);
    assert.ok(adminDevicesList.every((d) => d.tenantId === 'admin'), 'All admin devices must report tenantId=admin');

    // 3. Unauthorized non-admin access to admin devices -> 403 with 0 Firestore reads!
    const readsBeforeUnauthAdmin = sharedDb.totalReads;
    const unauthList = await container1.apiFetch('/api/push/devices?role=admin&tenantId=admin', {
      token: 'token-owner-a',
    });
    assert.equal(unauthList.status, 403);
    const unauthReg = await container1.apiFetch('/api/push/subscribe-owner', {
      method: 'POST',
      token: 'token-owner-a',
      body: JSON.stringify({ role: 'admin', tenantId: 'admin', subscription: subAdminCanonical }),
    });
    assert.equal(unauthReg.status, 403);
    const unauthDel = await container1.apiFetch(
      `/api/push/devices/${canonicalAdminId}?role=admin&tenantId=admin`,
      { method: 'DELETE', token: 'token-owner-a' }
    );
    assert.equal(unauthDel.status, 403);
    assert.equal(sharedDb.totalReads - readsBeforeUnauthAdmin, 0, 'Non-admin role=admin requests must fail closed with 0 reads');

    // 4. Delete canonical admin device & unsubscribe legacy admin device by endpoint
    const delCanonAdmin = await container1.apiFetch(
      `/api/push/devices/${canonicalAdminId}?role=admin&tenantId=admin`,
      { method: 'DELETE', token: 'token-admin' }
    );
    assert.equal(delCanonAdmin.status, 200);
    assert.equal(sharedDb.adminDevices.has(canonicalAdminId), false);

    const unsubLegacyAdmin = await container1.apiFetch('/api/push/unsubscribe-owner', {
      method: 'POST',
      token: 'token-admin',
      body: JSON.stringify({ role: 'admin', tenantId: 'admin', endpoint: subAdminLegacy.endpoint }),
    });
    assert.equal(unsubLegacyAdmin.status, 200);
    assert.equal(sharedDb.adminDevices.has(legacyAdminDocId), false, 'Legacy __admin__ device must be cleanly removed on unsubscribe');

    // Verify re-subscribing a legacy admin device migrates it to canonical admin_admin_<hash> (0 duplicates)
    sharedDb.adminDevices.set(legacyAdminDocId, {
      id: legacyAdminDocId,
      tenantId: '__admin__',
      role: 'admin',
      userUid: 'uid_admin',
      subscription: subAdminLegacy,
      deviceLabel: 'iPhone · Legacy Admin',
      platform: 'iPhone',
      browser: 'Safari',
      endpointHash: legacyHash,
      userAgent: 'iPhone Safari',
      createdAt: '2026-07-01T00:00:00.000Z',
      updatedAt: '2026-07-01T00:00:00.000Z',
    });
    const migratedRes = await container1.apiFetch('/api/push/subscribe-owner', {
      method: 'POST',
      token: 'token-admin',
      body: JSON.stringify({ role: 'admin', tenantId: 'admin', subscription: subAdminLegacy }),
    });
    assert.equal(migratedRes.status, 200);
    assert.equal(sharedDb.adminDevices.has(legacyAdminDocId), false, 'Legacy doc must be removed after migration');
    assert.equal(sharedDb.adminDevices.has(String(migratedRes.json.id)), true, 'Canonical doc must exist after migration');
    assert.equal(sharedDb.adminDevices.get(String(migratedRes.json.id))?.tenantId, 'admin');

    // 5. Verify tenantPrivate/tenant_alpha preserved ownerUid & ownerEmail, only updated notificationsLastReadAt
    const alphaPriv = sharedDb.docs.get('tenantPrivate/tenant_alpha');
    assert.ok(alphaPriv, 'tenantPrivate/tenant_alpha must exist');
    assert.equal(alphaPriv.ownerUid, 'uid_owner_a');
    assert.equal(alphaPriv.ownerEmail, 'owner.a@example.test');
    assert.equal(alphaPriv.updatedAt, '2026-08-01T00:00:00.000Z');
    assert.equal(typeof alphaPriv.notificationsLastReadAt, 'string');

    const tBetaRes = await container1.apiFetch('/api/notifications/stream-ticket', {
      method: 'POST',
      token: 'token-owner-b',
      body: JSON.stringify({ role: 'owner', tenantId: 'tenant_beta' }),
    });
    assert.equal(tBetaRes.status, 200);
    const betaSse = await openSseStream(
      `${container1.baseUrl}/api/notifications/stream?role=owner&tenantId=tenant_beta&ticket=${encodeURIComponent(String(tBetaRes.json.ticket))}`
    );
    const writesBeforeMissingPriv = sharedDb.totalWrites;
    const missingPrivRes = await container1.apiFetch('/api/notifications/mark-read', {
      method: 'POST',
      token: 'token-owner-b',
      body: JSON.stringify({ role: 'owner', tenantId: 'tenant_beta' }),
    });
    await wait(30);
    assert.equal(missingPrivRes.status, 404);
    assert.equal(missingPrivRes.json.code, 'TENANT_PRIVATE_NOT_FOUND');
    assert.equal(sharedDb.docs.has('tenantPrivate/tenant_beta'), false, 'MUST NOT create a partial tenantPrivate doc!');
    assert.equal(sharedDb.totalWrites - writesBeforeMissingPriv, 0, 'Missing tenantPrivate MUST cause 0 writes');
    assert.equal(betaSse.events.filter((e) => e.type === 'read_sync').length, 0, 'MUST NOT broadcast SSE read_sync on failed write');
    betaSse.close();

    console.log('✅ [FIX 1/2] adminPushDevices unified to "admin", legacy "__admin__" migrated/supported, non-admin blocked (0 reads).');
    console.log('✅ [FIX 2/2] tenantPrivate mark-read preserves ownerUid/ownerEmail, rejects missing doc (404, 0 writes, no partial doc, no SSE sync).');

    // Static checks on SW & hardened firestore.rules
    const swText = fs.readFileSync(path.resolve('src/sw.ts'), 'utf8');
    assert.ok(swText.includes('renotify: false'), 'Service Worker must use renotify: false');
    const prodRules = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
    assert.ok(!prodRules.includes('match /systemPrivate'), 'systemPrivate fallback must not exist in firestore.rules');
    assert.ok(prodRules.includes('notificationsLastReadAt'), 'firestore.rules must allow server notificationsLastReadAt');
    assert.ok(prodRules.includes('pushDispatch'), 'firestore.rules must allow server pushDispatch on bookings');
    assert.ok(
      prodRules.includes("isValidPushDevice(incoming(), 'admin', deviceId, 'admin')"),
      'firestore.rules must match unified tenantId="admin"'
    );

    console.log('\n🎉 ALL 12 PHASE 3 HARDENED NOTIFICATION SCENARIOS + 2 FIX SUITES PASSED (0 LIVE FIRESTORE WRITES)!');
  } finally {
    await container1.close();
  }
}

main().catch((err) => {
  console.error('❌ Phase 3 Hardened Notifications Test Failed:', err);
  process.exit(1);
});
