import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import express, { type Request, type Response, type NextFunction } from 'express';
import {
  assertIsolatedFirestoreDatabaseId,
  getBookingCaptchaConfig,
  processServerBookingRequest,
  registerBookingRoutes,
  type ServerBookingStore,
  type ServerBookingTx,
} from '../serverBookings';
import { submitOnlineBookingViaServer } from '../src/utils/bookingEngine';

/**
 * Phase 2 Trusted Backend Isolation Test Suite (10 Required Scenarios)
 * - Runs a REAL Express HTTP server (`POST /api/bookings`) on an ephemeral localhost port.
 * - Uses an isolated transactional in-memory store (ZERO live Firestore writes!).
 * - Exercises BOTH direct HTTP requests AND the real client helper `submitOnlineBookingViaServer`.
 */

class IsolatedTransactionalBookingStore implements ServerBookingStore {
  isRealFirestore = false;
  docs = new Map<string, Record<string, unknown>>();
  txQueue = Promise.resolve();
  simulateUnavailable = false;

  private clone<T>(v: T): T {
    return JSON.parse(JSON.stringify(v));
  }

  async runTransaction<T>(fn: (tx: ServerBookingTx) => Promise<T>): Promise<T> {
    const execute = async (): Promise<T> => {
      if (this.simulateUnavailable) {
        const err = new Error('14 UNAVAILABLE: Firestore endpoint unreachable');
        (err as unknown as { code: number }).code = 14;
        throw err;
      }
      const pendingWrites: Array<{ path: string; data: Record<string, unknown> }> = [];
      const tx: ServerBookingTx = {
        get: async (docPath: string) => {
          // Small async yield to realistically test concurrent Promise.all race conditions
          await new Promise((r) => setTimeout(r, 8));
          const found = this.docs.get(docPath);
          return found ? this.clone(found) : null;
        },
        set: (docPath: string, data: Record<string, unknown>) => {
          pendingWrites.push({ path: docPath, data: this.clone(data) });
        },
      };

      const res = await fn(tx);
      // Atomic commit ONLY after fn succeeds without throwing
      for (const w of pendingWrites) {
        this.docs.set(w.path, w.data);
      }
      return res;
    };

    const next = this.txQueue.then(execute, execute);
    this.txQueue = next.then(() => undefined, () => undefined);
    return next;
  }

  serverTimestamp(): unknown {
    return new Date().toISOString();
  }
}

function createTestRateLimiter(opts: {
  windowMs: number;
  max: number;
  keyPrefix: string;
  message: string;
}) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = String(req.headers['x-test-ip'] || req.ip || '127.0.0.1');
    const key = `${opts.keyPrefix}:${ip}`;
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + opts.windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > opts.max) {
      const retrySec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        error: opts.message,
        retryable: true,
        retryAfterSeconds: retrySec,
      });
      return;
    }
    next();
  };
}

function seedIsolatedTenants(store: IsolatedTransactionalBookingStore) {
  store.docs.set('tenants/tenant-active-1', {
    id: 'tenant-active-1',
    slug: 'istanbul-clinic',
    ownerUid: 'owner-uid-123',
    name: 'عيادة إسطنبول التخصصية',
    logoInitials: 'IC',
    city: 'إسطنبول',
    whatsapp: '+905551112233',
    accentColor: '#059669',
    planId: 'booking_pro',
    subscriptionStatus: 'active',
    subscriptionEnd: '2028-12-31',
    permissions: {
      bookingChannel: 'platform',
      allowScheduleControl: true,
    },
    services: [
      {
        id: 'srv-60',
        title: 'استشارة طبية 60 دقيقة',
        duration: 60,
        priceTRY: 1200,
        priceUSD: 35,
        active: true,
      },
      {
        id: 'srv-30',
        title: 'متابعة 30 دقيقة',
        duration: 30,
        priceTRY: 600,
        priceUSD: 18,
        active: true,
      },
      {
        id: 'srv-disabled',
        title: 'خدمة متوقفة',
        duration: 30,
        priceTRY: 400,
        priceUSD: 12,
        active: false,
      },
    ],
    staffMembers: [
      { id: 'doc-1', name: 'د. سليم', role: 'استشاري', active: true },
      { id: 'doc-off', name: 'د. موقوف', role: 'استشاري', active: false },
    ],
    schedule: {
      paused: false,
      startTime: '09:00',
      endTime: '18:00',
      slotIntervalMinutes: 30,
      workingDays: [1, 2, 3, 4, 5, 6], // Sunday (0) closed
      closedDates: ['2026-08-10'],
      blockedSlots: {
        '2026-08-11': ['12:00', '12:15'],
      },
    },
  });

  store.docs.set('tenants/tenant-suspended-1', {
    id: 'tenant-suspended-1',
    slug: 'suspended-site',
    ownerUid: 'owner-uid-999',
    name: 'موقع متوقف',
    subscriptionStatus: 'suspended',
    subscriptionEnd: '2028-12-31',
    permissions: { bookingChannel: 'platform' },
    services: [{ id: 'srv-1', title: 'خدمة', duration: 30, priceTRY: 200, priceUSD: 6, active: true }],
    schedule: { startTime: '09:00', endTime: '18:00', workingDays: [1, 2, 3, 4, 5, 6], closedDates: [] },
  });

  store.docs.set('tenants/tenant-no-owner', {
    id: 'tenant-no-owner',
    slug: 'unclaimed-site',
    ownerUid: '',
    name: 'موقع بدون مالك',
    subscriptionStatus: 'active',
    subscriptionEnd: '2028-12-31',
    permissions: { bookingChannel: 'platform' },
    services: [{ id: 'srv-1', title: 'خدمة', duration: 30, priceTRY: 200, priceUSD: 6, active: true }],
    schedule: { startTime: '09:00', endTime: '18:00', workingDays: [1, 2, 3, 4, 5, 6], closedDates: [] },
  });
}

async function runSuite() {
  const store = new IsolatedTransactionalBookingStore();
  seedIsolatedTenants(store);

  // Fixed deterministic "now" well before August 2026 test dates
  const fixedNow = new Date('2026-08-01T08:00:00Z');
  const validFormLoadedAt = fixedNow.getTime() - 10_000;

  const firebaseConfig = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8')
  );

  const app = express();
  app.set('trust proxy', 1);

  registerBookingRoutes(app, {
    firebaseConfig,
    createRateLimiter: createTestRateLimiter,
    customStore: store,
    nowProvider: () => fixedNow,
    rateLimitOverrides: {
      burstWindowMs: 60_000,
      burstMax: 5,
      sustainedWindowMs: 15 * 60_000,
      sustainedMax: 20,
      phoneMaxPerHour: 3,
    },
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const port = (server.address() as AddressInfo).port;
  const endpoint = `http://127.0.0.1:${port}/api/bookings`;

  let passed = 0;
  let total = 0;
  let ipSeq = 1;
  const nextIp = () => `198.51.100.${(ipSeq += 1)}`;

  const postBooking = async (
    body: unknown,
    opts?: { ip?: string; contentType?: string; rawBody?: string }
  ) => {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': opts?.contentType ?? 'application/json',
        'X-Test-IP': opts?.ip ?? nextIp(),
      },
      body: opts?.rawBody !== undefined ? opts.rawBody : JSON.stringify(body),
    });
    const text = await res.text();
    let json: Record<string, unknown> | null = null;
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = null;
    }
    return { status: res.status, headers: res.headers, json, text };
  };

  const check = async (name: string, fn: () => Promise<void>) => {
    total += 1;
    try {
      await fn();
      passed += 1;
      console.log(`✅ [BACKEND TEST ${total}/10] ${name}`);
    } catch (err) {
      console.error(`❌ [BACKEND TEST ${total}/10] ${name}:`, err instanceof Error ? err.message : err);
      throw err;
    }
  };

  try {
    let firstBookingId = '';
    let firstReceiptToken = '';
    const firstBookingPayload = {
      tenantId: 'tenant-active-1',
      serviceId: 'srv-60',
      staffMemberId: 'doc-1',
      visitType: 'in_person' as const,
      date: '2026-08-11', // Tuesday (working day)
      time: '10:00',
      customerName: 'أحمد العلي',
      customerPhone: '+905310001001',
      notes: 'موعد فحص أولي',
      honeypot: '',
      formLoadedAt: validFormLoadedAt,
    };

    // TEST 1: Successful Booking (via real client helper `submitOnlineBookingViaServer` -> Express HTTP)
    await check('حجز ناجح عبر POST /api/bookings و submitOnlineBookingViaServer (pending + 4 شرائح + إيصال)', async () => {
      const res = await submitOnlineBookingViaServer({
        ...firstBookingPayload,
        endpoint,
      });
      assert.equal(res.ok, true, 'Valid booking must succeed');
      if (!res.ok) throw new Error('unreachable');

      assert.equal(res.deduplicated, false);
      assert.equal(res.booking.status, 'pending');
      assert.equal(res.booking.source, 'online');
      assert.equal(res.booking.priceTRY, 1200);
      assert.equal(res.booking.priceUSD, 35);
      assert.equal(res.booking.serviceDuration, 60);
      assert.equal(res.booking.staffMemberName, 'د. سليم');
      assert.equal(res.firestoreStats.writes, 6, '1 booking + 4 slotLocks + 1 receipt = 6 writes');
      assert.ok(res.receipt.token.startsWith('rcpt_'));

      firstBookingId = res.booking.id;
      firstReceiptToken = res.receipt.token;

      assert.ok(store.docs.has(`tenants/tenant-active-1/bookings/${firstBookingId}`));
      assert.ok(store.docs.has('tenants/tenant-active-1/slotLocks/doc-1__2026-08-11__1000'));
      assert.ok(store.docs.has('tenants/tenant-active-1/slotLocks/doc-1__2026-08-11__1015'));
      assert.ok(store.docs.has('tenants/tenant-active-1/slotLocks/doc-1__2026-08-11__1030'));
      assert.ok(store.docs.has('tenants/tenant-active-1/slotLocks/doc-1__2026-08-11__1045'));
      assert.ok(store.docs.has(`bookingReceipts/${firstReceiptToken}`));
    });

    // TEST 2: Conflicting / Overlapping Booking + Concurrent Race Condition
    await check('منع تضارب المواعيد (تداخل 10:30 مع 10:00-11:00 + سباق متزامن Promise.all)', async () => {
      const docsBefore = store.docs.size;
      const overlap = await postBooking({
        tenantId: 'tenant-active-1',
        serviceId: 'srv-30',
        staffMemberId: 'doc-1',
        date: '2026-08-11',
        time: '10:30',
        customerName: 'عميل متداخل',
        customerPhone: '+905310002002',
        notes: '',
        honeypot: '',
        formLoadedAt: validFormLoadedAt,
      });
      assert.equal(overlap.status, 409);
      assert.equal(overlap.json?.code, 'SLOT_CONFLICT');
      assert.equal(store.docs.size, docsBefore, 'No partial docs may be written on conflict');

      // Concurrent Promise.all race on identical free slot 14:00
      const [r1, r2] = await Promise.all([
        postBooking({
          tenantId: 'tenant-active-1',
          serviceId: 'srv-30',
          staffMemberId: 'doc-1',
          date: '2026-08-11',
          time: '14:00',
          customerName: 'عميل سباق أ',
          customerPhone: '+905310003001',
          honeypot: '',
          formLoadedAt: validFormLoadedAt,
        }),
        postBooking({
          tenantId: 'tenant-active-1',
          serviceId: 'srv-30',
          staffMemberId: 'doc-1',
          date: '2026-08-11',
          time: '14:00',
          customerName: 'عميل سباق ب',
          customerPhone: '+905310003002',
          honeypot: '',
          formLoadedAt: validFormLoadedAt,
        }),
      ]);
      const statuses = [r1.status, r2.status].sort((a, b) => a - b);
      assert.deepEqual(statuses, [201, 409], 'Exactly one concurrent booking must win and the other get 409');
    });

    // TEST 3: Invalid / Inactive Service & Staff Rejected
    await check('رفض الخدمة غير الصالحة أو غير المفعّلة والمختص غير المتاح (400)', async () => {
      const docsBefore = store.docs.size;
      const badService = await postBooking({
        tenantId: 'tenant-active-1',
        serviceId: 'srv-nonexistent',
        date: '2026-08-11',
        time: '15:00',
        customerName: 'زائر',
        customerPhone: '+905310004001',
        honeypot: '',
        formLoadedAt: validFormLoadedAt,
      });
      assert.equal(badService.status, 400);
      assert.equal(badService.json?.code, 'INVALID_SERVICE');

      const disabledService = await postBooking({
        tenantId: 'tenant-active-1',
        serviceId: 'srv-disabled',
        date: '2026-08-11',
        time: '15:00',
        customerName: 'زائر',
        customerPhone: '+905310004002',
        honeypot: '',
        formLoadedAt: validFormLoadedAt,
      });
      assert.equal(disabledService.status, 400);
      assert.equal(disabledService.json?.code, 'INVALID_SERVICE');

      const disabledStaff = await postBooking({
        tenantId: 'tenant-active-1',
        serviceId: 'srv-30',
        staffMemberId: 'doc-off',
        date: '2026-08-11',
        time: '15:00',
        customerName: 'زائر',
        customerPhone: '+905310004003',
        honeypot: '',
        formLoadedAt: validFormLoadedAt,
      });
      assert.equal(disabledStaff.status, 400);
      assert.equal(disabledStaff.json?.code, 'INVALID_STAFF');
      assert.equal(store.docs.size, docsBefore);
    });

    // TEST 4: Closed Date, Non-working Day, Outside Working Hours, Blocked Slot, Inactive Subscription
    await check('رفض الأيام المغلقة وخارج الدوام والساعات الموقفة والاشتراك المتوقف والموقع بلا مالك', async () => {
      const docsBefore = store.docs.size;

      // Closed date (2026-08-10)
      const closedDate = await postBooking({
        tenantId: 'tenant-active-1',
        serviceId: 'srv-30',
        date: '2026-08-10',
        time: '10:00',
        customerName: 'زائر',
        customerPhone: '+905310005001',
        honeypot: '',
        formLoadedAt: validFormLoadedAt,
      });
      assert.equal(closedDate.status, 400);
      assert.equal(closedDate.json?.code, 'SCHEDULE_CLOSED');

      // Sunday non-working day (2026-08-09 is Sunday)
      const nonWorkingDay = await postBooking({
        tenantId: 'tenant-active-1',
        serviceId: 'srv-30',
        date: '2026-08-09',
        time: '10:00',
        customerName: 'زائر',
        customerPhone: '+905310005002',
        honeypot: '',
        formLoadedAt: validFormLoadedAt,
      });
      assert.equal(nonWorkingDay.status, 400);
      assert.equal(nonWorkingDay.json?.code, 'SCHEDULE_CLOSED');

      // Outside working hours (17:30 + 60m = 18:30 > 18:00)
      const outsideHours = await postBooking({
        tenantId: 'tenant-active-1',
        serviceId: 'srv-60',
        date: '2026-08-11',
        time: '17:30',
        customerName: 'زائر',
        customerPhone: '+905310005003',
        honeypot: '',
        formLoadedAt: validFormLoadedAt,
      });
      assert.equal(outsideHours.status, 400);
      assert.equal(outsideHours.json?.code, 'OUTSIDE_WORKING_HOURS');

      // Blocked slot (12:00 on 2026-08-11)
      const blockedSlot = await postBooking({
        tenantId: 'tenant-active-1',
        serviceId: 'srv-30',
        date: '2026-08-11',
        time: '12:00',
        customerName: 'زائر',
        customerPhone: '+905310005004',
        honeypot: '',
        formLoadedAt: validFormLoadedAt,
      });
      assert.equal(blockedSlot.status, 400);
      assert.equal(blockedSlot.json?.code, 'SLOT_BLOCKED');

      // Suspended tenant subscription
      const suspended = await postBooking({
        tenantId: 'tenant-suspended-1',
        serviceId: 'srv-1',
        date: '2026-08-11',
        time: '10:00',
        customerName: 'زائر',
        customerPhone: '+905310005005',
        honeypot: '',
        formLoadedAt: validFormLoadedAt,
      });
      assert.equal(suspended.status, 403);
      assert.equal(suspended.json?.code, 'SUBSCRIPTION_INACTIVE');

      // Unclaimed tenant missing ownerUid
      const noOwner = await postBooking({
        tenantId: 'tenant-no-owner',
        serviceId: 'srv-1',
        date: '2026-08-11',
        time: '10:00',
        customerName: 'زائر',
        customerPhone: '+905310005006',
        honeypot: '',
        formLoadedAt: validFormLoadedAt,
      });
      assert.equal(noOwner.status, 403);
      assert.equal(noOwner.json?.code, 'TENANT_OWNER_MISSING');
      assert.equal(store.docs.size, docsBefore);
    });

    // TEST 5: Price, Duration & Status Tampering Blocked (Server Authoritative Truth)
    await check('إحباط التلاعب بالسعر والمدة والحالة (السيرفر يعتمد بيانات قاعدة البيانات فقط ويجبر pending)', async () => {
      const tampered = await postBooking({
        tenantId: 'tenant-active-1',
        serviceId: 'srv-60',
        staffMemberId: 'doc-1',
        date: '2026-08-12',
        time: '09:00',
        customerName: 'مهاجم تلاعب',
        customerPhone: '+905310006001',
        // Malicious spoofed fields that server MUST completely ignore!
        priceTRY: 1,
        priceUSD: 0,
        serviceDuration: 15,
        serviceTitle: 'خدمة مجانية مزيفة',
        status: 'confirmed',
        source: 'manual',
        honeypot: '',
        formLoadedAt: validFormLoadedAt,
      });

      assert.equal(tampered.status, 201);
      const bk = tampered.json?.booking as Record<string, unknown>;
      assert.equal(bk.priceTRY, 1200, 'Server must use DB priceTRY');
      assert.equal(bk.priceUSD, 35, 'Server must use DB priceUSD');
      assert.equal(bk.serviceDuration, 60, 'Server must use DB serviceDuration');
      assert.equal(bk.serviceTitle, 'استشارة طبية 60 دقيقة', 'Server must use DB serviceTitle');
      assert.equal(bk.status, 'pending', 'Server must force pending status');
      assert.equal(bk.source, 'online', 'Server must force online source');

      // Verify full 4 slices (60 min) were locked, NOT 1 slice (15 min)
      assert.ok(store.docs.has('tenants/tenant-active-1/slotLocks/doc-1__2026-08-12__0945'));
    });

    // TEST 6: Duplicate Request Idempotency (200 OK, deduplicated: true, 0 writes)
    await check('إعادة الإرسال المكرر (Idempotency) تعيد نفس الحجز بـ 0 كتابات دون تكرار', async () => {
      const docsBefore = store.docs.size;
      const dup = await postBooking(firstBookingPayload);
      assert.equal(dup.status, 200);
      assert.equal(dup.json?.ok, true);
      assert.equal(dup.json?.deduplicated, true);
      const stats = dup.json?.firestoreStats as { writes: number };
      assert.equal(stats.writes, 0, 'Duplicate idempotent request must execute 0 Firestore writes');
      const bk = dup.json?.booking as Record<string, unknown>;
      const rcpt = dup.json?.receipt as Record<string, unknown>;
      assert.equal(bk.id, firstBookingId);
      assert.equal(rcpt.token, firstReceiptToken);
      assert.equal(store.docs.size, docsBefore, 'No extra documents created on duplicate submission');
    });

    // TEST 7: Rate Limit (IP + Tenant/Phone) + Honeypot + Fast-Submit + 16KB Cap + Content-Type
    await check('حماية ضد السبام: Rate Limit (IP ورقم الهاتف) + Honeypot + سرعة البوت + حد 16KB + Content-Type', async () => {
      // 7a. Honeypot filled -> 400 BOT_REJECTED
      const honey = await postBooking({
        ...firstBookingPayload,
        date: '2026-08-13',
        customerPhone: '+905310007001',
        website: 'https://spam-bot.example',
      });
      assert.equal(honey.status, 400);
      assert.equal(honey.json?.code, 'BOT_REJECTED');

      // 7b. Fast bot submit (< 1200ms dwell time) -> 400 BOT_REJECTED
      const fastBot = await postBooking({
        ...firstBookingPayload,
        date: '2026-08-13',
        customerPhone: '+905310007002',
        formLoadedAt: fixedNow.getTime() - 200,
      });
      assert.equal(fastBot.status, 400);
      assert.equal(fastBot.json?.code, 'BOT_REJECTED');

      // 7c. Wrong Content-Type -> 415
      const badCt = await postBooking(firstBookingPayload, {
        contentType: 'text/plain',
        rawBody: 'hello',
      });
      assert.equal(badCt.status, 415);

      // 7d. Oversized payload > 16KB -> 413
      const hugePayload = JSON.stringify({
        ...firstBookingPayload,
        notes: 'A'.repeat(20_000),
      });
      const tooBig = await postBooking(null, { rawBody: hugePayload });
      assert.equal(tooBig.status, 413);

      // 7e. Burst IP rate limit (max 5/min -> 6th returns 429 + Retry-After)
      const spamIp = '203.0.113.77';
      let got429 = false;
      let retryAfterHeader = '';
      for (let i = 0; i < 6; i += 1) {
        const resp = await postBooking(
          {
            tenantId: 'tenant-active-1',
            serviceId: 'srv-30',
            date: '2026-08-13',
            time: '12:00',
            customerName: 'زائر',
            customerPhone: `+9053100071${i}${i}`,
            honeypot: 'bot', // rejected quickly without touching store
          },
          { ip: spamIp }
        );
        if (resp.status === 429) {
          got429 = true;
          retryAfterHeader = resp.headers.get('retry-after') || '';
        }
      }
      assert.equal(got429, true, 'Burst IP limiter must trigger 429 on 6th request');
      assert.ok(Number(retryAfterHeader) >= 1, '429 response must include Retry-After header');

      // 7f. Tenant + Phone rate limit across DIFFERENT IPs (max 3/hour -> 4th returns 429)
      const floodPhone = '+905310007999';
      let phoneLimited = false;
      for (let i = 0; i < 4; i += 1) {
        const resp = await postBooking(
          {
            tenantId: 'tenant-active-1',
            serviceId: 'srv-nonexistent', // fails validation after passing phone limiter
            date: '2026-08-13',
            time: '15:00',
            customerName: 'عميل مكرر',
            customerPhone: floodPhone,
            honeypot: '',
            formLoadedAt: validFormLoadedAt,
          },
          { ip: `198.51.100.${200 + i}` }
        );
        if (resp.status === 429) phoneLimited = true;
      }
      assert.equal(phoneLimited, true, 'Per-(tenant+phone) limiter must block distributed multi-IP flooding');
    });

    // TEST 8: Cloud Connection Failure (503 CLOUD_UNAVAILABLE -> No Confirmation)
    await check('فشل الاتصال بقاعدة البيانات يعيد 503 CLOUD_UNAVAILABLE ولا يؤكد الحجز', async () => {
      const docsBefore = store.docs.size;
      store.simulateUnavailable = true;
      try {
        const clientRes = await submitOnlineBookingViaServer({
          tenantId: 'tenant-active-1',
          serviceId: 'srv-30',
          date: '2026-08-14',
          time: '10:00',
          customerName: 'عميل انقطاع',
          customerPhone: '+905310008001',
          notes: '',
          honeypot: '',
          formLoadedAt: validFormLoadedAt,
          endpoint,
        });
        assert.equal(clientRes.ok, false, 'Must NEVER report success when cloud DB is unavailable');
        if (!clientRes.ok) {
          assert.equal(clientRes.code, 'OFFLINE');
          assert.equal(clientRes.retryable, true);
        }
        assert.equal(store.docs.size, docsBefore, 'Zero docs may be written on 503 failure');
      } finally {
        store.simulateUnavailable = false;
      }
    });

    // TEST 9: Customer Data Protection & Zero Public Writes Check
    await check('حماية بيانات العملاء (لا PII في slotLocks/bookingReceipts) وتأكيد Zero Public Writes في المسودة', async () => {
      const lockDoc = store.docs.get('tenants/tenant-active-1/slotLocks/doc-1__2026-08-11__1000');
      assert.ok(lockDoc, 'Expected slotLock doc to exist');
      for (const forbidden of ['customerPhone', 'customerName', 'ownerEmail', 'ownerUid', 'receiptToken']) {
        assert.equal(forbidden in lockDoc, false, `slotLock must NEVER contain ${forbidden}`);
      }

      const receiptDoc = store.docs.get(`bookingReceipts/${firstReceiptToken}`);
      assert.ok(receiptDoc, 'Expected bookingReceipt doc to exist');
      for (const forbidden of ['customerPhone', 'ownerEmail', 'ownerUid', 'ownerPassword']) {
        assert.equal(forbidden in receiptDoc, false, `bookingReceipt must NEVER contain ${forbidden}`);
      }

      const draftRules = fs.readFileSync(path.resolve(process.cwd(), 'DRAFT_firestore.rules'), 'utf8');
      const prodRules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
      assert.ok(draftRules.includes('Zero Public Writes v3'));
      assert.equal(prodRules.includes('slotLocks'), false, 'Production firestore.rules must remain untouched');
    });

    // TEST 10: Main Site & Database Isolation Guard
    await check('عزل قاعدة البيانات الفرعية والموقع الرئيسي (منع (default) ومنع مفاتيح JSON الثابتة)', async () => {
      assert.throws(() => assertIsolatedFirestoreDatabaseId('(default)'), /Forbidden Firestore database ID/);
      assert.throws(() => assertIsolatedFirestoreDatabaseId(''), /Forbidden Firestore database ID/);
      assert.throws(() => assertIsolatedFirestoreDatabaseId('default'), /Forbidden Firestore database ID/);

      assert.equal(firebaseConfig.projectId, 'alaa-reklam');
      assert.equal(
        firebaseConfig.firestoreDatabaseId,
        'ai-studio-websaaspro-a5bfc592-f9c4-47f5-8315-103294b3ea8b'
      );
      assert.equal(
        assertIsolatedFirestoreDatabaseId(firebaseConfig.firestoreDatabaseId),
        'ai-studio-websaaspro-a5bfc592-f9c4-47f5-8315-103294b3ea8b'
      );

      // Ensure no static service account key files exist in workspace root
      const rootFiles = fs.readdirSync(process.cwd());
      const suspiciousKeys = rootFiles.filter(
        (f) => f.endsWith('.json') && /service[-_]?account|firebase-adminsdk|private[-_]?key/i.test(f)
      );
      assert.deepEqual(suspiciousKeys, [], 'Static JSON service account key files are strictly forbidden');
    });

    // TEST 11: Incomplete Booking Request returns 400 INVALID_INPUT
    await check('رفض طلب الحجز الناقص بـ 400 INVALID_INPUT دون استدعاء خارجي', async () => {
      const docsBefore = store.docs.size;
      const incomplete = await postBooking({});
      assert.equal(incomplete.status, 400);
      assert.equal(incomplete.json?.code, 'INVALID_INPUT');
      assert.equal(store.docs.size, docsBefore);
    });

    // TEST 12: CAPTCHA Verification Matrix (mocked Turnstile & reCAPTCHA, zero network/Firestore writes)
    await check('مصفوفة CAPTCHA المعزولة (config, صحيح, خاطئ, مفقود, siteKey ناقص, عطل المزود 500/شبكة)', async () => {
      const savedTurnstileSecret = process.env.TURNSTILE_SECRET_KEY;
      const savedTurnstileSiteKey = process.env.TURNSTILE_SITE_KEY;
      const savedRecaptchaSecret = process.env.RECAPTCHA_SECRET_KEY;
      const savedRecaptchaSiteKey = process.env.RECAPTCHA_SITE_KEY;

      const basePayload = {
        tenantId: 'tenant-active-1',
        serviceId: 'srv-30',
        staffMemberId: 'doc-1',
        date: '2026-08-18',
        time: '11:00',
        customerName: 'عميل اختبار كابتشا',
        customerPhone: '+905310009100',
        notes: '',
        honeypot: '',
        formLoadedAt: validFormLoadedAt,
      };

      try {
        // 12a. Turnstile secret set WITHOUT public siteKey
        process.env.TURNSTILE_SECRET_KEY = 'dummy-secret-for-unit-test-only';
        delete process.env.TURNSTILE_SITE_KEY;
        delete process.env.RECAPTCHA_SECRET_KEY;
        delete process.env.RECAPTCHA_SITE_KEY;

        const cfgNoSite = getBookingCaptchaConfig(firebaseConfig);
        assert.equal(cfgNoSite.enabled, true);
        assert.equal(cfgNoSite.provider, 'turnstile');
        assert.equal(cfgNoSite.siteKey, null);
        assert.equal(cfgNoSite.siteKeyConfigured, false);

        const httpCfgResp = await fetch(`http://127.0.0.1:${port}/api/bookings/captcha-config`);
        assert.equal(httpCfgResp.status, 200);
        const httpCfgJson = (await httpCfgResp.json()) as Record<string, unknown>;
        assert.equal(httpCfgJson.enabled, true);
        assert.equal(httpCfgJson.provider, 'turnstile');
        assert.equal(httpCfgJson.siteKeyConfigured, false);
        assert.equal(
          JSON.stringify(httpCfgJson).includes('dummy-secret-for-unit-test-only'),
          false,
          'Secret key must NEVER appear in public config endpoint'
        );

        const missingSiteKeyRes = await processServerBookingRequest(
          { ...basePayload },
          { clientIp: '198.51.100.10', now: fixedNow, store, firebaseConfig }
        );
        assert.equal(missingSiteKeyRes.ok, false);
        if (!missingSiteKeyRes.ok) {
          assert.equal(missingSiteKeyRes.httpStatus, 503);
          assert.equal(missingSiteKeyRes.code, 'CAPTCHA_NOT_CONFIGURED');
        }

        // 12b. Turnstile secret + public siteKey set, token MISSING -> 400 BOT_REJECTED
        process.env.TURNSTILE_SITE_KEY = '0x4AAAAAA_PUBLIC_TEST_KEY';
        const missingTokenRes = await processServerBookingRequest(
          { ...basePayload },
          { clientIp: '198.51.100.11', now: fixedNow, store, firebaseConfig }
        );
        assert.equal(missingTokenRes.ok, false);
        if (!missingTokenRes.ok) {
          assert.equal(missingTokenRes.httpStatus, 400);
          assert.equal(missingTokenRes.code, 'BOT_REJECTED');
        }

        // 12c. Turnstile INVALID token -> siteverify { success: false } -> 400 BOT_REJECTED
        const invalidTokenRes = await processServerBookingRequest(
          { ...basePayload, captchaToken: 'bad-token-1234567890' },
          {
            clientIp: '198.51.100.12',
            now: fixedNow,
            store,
            firebaseConfig,
            fetchImpl: (async () =>
              new Response(JSON.stringify({ success: false }), { status: 200 })) as typeof fetch,
          }
        );
        assert.equal(invalidTokenRes.ok, false);
        if (!invalidTokenRes.ok) {
          assert.equal(invalidTokenRes.httpStatus, 400);
          assert.equal(invalidTokenRes.code, 'BOT_REJECTED');
        }

        // 12d. Turnstile PROVIDER HTTP 500 -> 503 CAPTCHA_UNAVAILABLE (retryable)
        const http500Res = await processServerBookingRequest(
          { ...basePayload, captchaToken: 'valid-format-token-12345' },
          {
            clientIp: '198.51.100.13',
            now: fixedNow,
            store,
            firebaseConfig,
            fetchImpl: (async () => new Response('upstream error', { status: 500 })) as typeof fetch,
          }
        );
        assert.equal(http500Res.ok, false);
        if (!http500Res.ok) {
          assert.equal(http500Res.httpStatus, 503);
          assert.equal(http500Res.code, 'CAPTCHA_UNAVAILABLE');
          assert.equal(http500Res.retryable, true);
        }

        // 12e. Turnstile PROVIDER network failure -> 503 CAPTCHA_UNAVAILABLE (retryable)
        const networkFailRes = await processServerBookingRequest(
          { ...basePayload, captchaToken: 'valid-format-token-12345' },
          {
            clientIp: '198.51.100.14',
            now: fixedNow,
            store,
            firebaseConfig,
            fetchImpl: (async () => {
              throw new Error('ECONNRESET');
            }) as typeof fetch,
          }
        );
        assert.equal(networkFailRes.ok, false);
        if (!networkFailRes.ok) {
          assert.equal(networkFailRes.httpStatus, 503);
          assert.equal(networkFailRes.code, 'CAPTCHA_UNAVAILABLE');
          assert.equal(networkFailRes.retryable, true);
        }

        // 12f. Turnstile VALID token -> siteverify { success: true } -> 201 booking committed
        const validTurnstileRes = await processServerBookingRequest(
          { ...basePayload, captchaToken: 'good-turnstile-token-99999' },
          {
            clientIp: '198.51.100.15',
            now: fixedNow,
            store,
            firebaseConfig,
            fetchImpl: (async (url) => {
              assert.equal(String(url), 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
              return new Response(JSON.stringify({ success: true }), { status: 200 });
            }) as typeof fetch,
          }
        );
        assert.equal(validTurnstileRes.ok, true);
        if (validTurnstileRes.ok) {
          assert.equal(validTurnstileRes.httpStatus, 201);
        }

        // 12g. reCAPTCHA VALID token (score >= 0.4) -> 201; low score (< 0.4) -> 400 BOT_REJECTED
        delete process.env.TURNSTILE_SECRET_KEY;
        delete process.env.TURNSTILE_SITE_KEY;
        process.env.RECAPTCHA_SECRET_KEY = 'dummy-recaptcha-secret-test';
        process.env.RECAPTCHA_SITE_KEY = '6Le_PUBLIC_TEST_SITE_KEY';

        const lowScoreRes = await processServerBookingRequest(
          { ...basePayload, time: '11:30', customerPhone: '+905310009101', captchaToken: 'rc-low-score-token-123' },
          {
            clientIp: '198.51.100.16',
            now: fixedNow,
            store,
            firebaseConfig,
            fetchImpl: (async (url) => {
              assert.equal(String(url), 'https://www.google.com/recaptcha/api/siteverify');
              return new Response(JSON.stringify({ success: true, score: 0.1 }), { status: 200 });
            }) as typeof fetch,
          }
        );
        assert.equal(lowScoreRes.ok, false);
        if (!lowScoreRes.ok) {
          assert.equal(lowScoreRes.httpStatus, 400);
          assert.equal(lowScoreRes.code, 'BOT_REJECTED');
        }

        const goodScoreRes = await processServerBookingRequest(
          { ...basePayload, time: '11:30', customerPhone: '+905310009102', captchaToken: 'rc-good-score-token-123' },
          {
            clientIp: '198.51.100.17',
            now: fixedNow,
            store,
            firebaseConfig,
            fetchImpl: (async () =>
              new Response(JSON.stringify({ success: true, score: 0.9 }), { status: 200 })) as typeof fetch,
          }
        );
        assert.equal(goodScoreRes.ok, true);
        if (goodScoreRes.ok) {
          assert.equal(goodScoreRes.httpStatus, 201);
        }
      } finally {
        if (savedTurnstileSecret === undefined) delete process.env.TURNSTILE_SECRET_KEY;
        else process.env.TURNSTILE_SECRET_KEY = savedTurnstileSecret;
        if (savedTurnstileSiteKey === undefined) delete process.env.TURNSTILE_SITE_KEY;
        else process.env.TURNSTILE_SITE_KEY = savedTurnstileSiteKey;
        if (savedRecaptchaSecret === undefined) delete process.env.RECAPTCHA_SECRET_KEY;
        else process.env.RECAPTCHA_SECRET_KEY = savedRecaptchaSecret;
        if (savedRecaptchaSiteKey === undefined) delete process.env.RECAPTCHA_SITE_KEY;
        else process.env.RECAPTCHA_SITE_KEY = savedRecaptchaSiteKey;
      }
    });

    console.log(`\n=============================================================`);
    console.log(`Phase 2 Trusted Booking Backend Suite: ${passed}/${total} PASSED`);
    console.log(`=============================================================`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

runSuite().catch((err) => {
  console.error(err);
  process.exit(1);
});
