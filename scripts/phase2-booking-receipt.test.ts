import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BookingTransactionAdapter,
  BookingTxContext,
  createCloudBookingAtomic,
  fetchDailySlotLocks,
  fetchPublicBookingReceipt,
  isBookingAlreadyPersistedInCloud,
  revokeCloudBookingReceipt,
  updateCloudBookingStatus,
} from '../src/utils/bookingEngine';
import {
  buildBookingSummaryText,
  buildOptionalWhatsappShareUrl,
  buildSinglePagePdfFromJpeg,
  getBookingStatusPresentation,
} from '../src/utils/receiptExport';
import { Tenant } from '../src/types';

/**
 * Isolated in-memory transactional Firestore simulator for Phase 2 functional tests.
 * Serializes transactions (matching Firestore atomic commit semantics on per-slot lock docs),
 * supports injecting write failures and offline network errors, and NEVER touches live Firestore.
 */
function createIsolatedBookingAdapter(options?: {
  failMode?: 'none' | 'write_error' | 'offline';
}) {
  const store = new Map<string, Record<string, unknown>>();
  let txQueue = Promise.resolve();
  let failMode = options?.failMode || 'none';

  const deepClone = <T>(val: T): T => JSON.parse(JSON.stringify(val));

  const adapter: BookingTransactionAdapter = {
    isRealFirestore: false,
    async runTx<T>(fn: (tx: BookingTxContext) => Promise<T>): Promise<T> {
      const run = async (): Promise<T> => {
        if (failMode === 'offline') {
          const err = new Error('Could not reach Cloud Firestore backend (client is offline)');
          (err as unknown as { code: string }).code = 'unavailable';
          throw err;
        }
        const stagedSets = new Map<string, Record<string, unknown>>();
        const stagedUpdates = new Map<string, Record<string, unknown>>();
        const stagedDeletes = new Set<string>();

        const ctx: BookingTxContext = {
          async get(docPath: string) {
            await new Promise((r) => setTimeout(r, 15));
            const existing = store.get(docPath);
            return existing ? deepClone(existing) : null;
          },
          set(docPath: string, data: Record<string, unknown>) {
            stagedSets.set(docPath, deepClone(data));
          },
          update(docPath: string, data: Record<string, unknown>) {
            stagedUpdates.set(docPath, deepClone(data));
          },
          delete(docPath: string) {
            stagedDeletes.add(docPath);
          },
        };

        const result = await fn(ctx);

        if (failMode === 'write_error') {
          throw new Error('Simulated Firestore write failure (500 Internal)');
        }

        for (const [k, v] of stagedSets.entries()) {
          store.set(k, v);
        }
        for (const [k, v] of stagedUpdates.entries()) {
          const prev = store.get(k);
          if (!prev) throw new Error(`Document not found for update: ${k}`);
          store.set(k, { ...prev, ...v });
        }
        for (const k of stagedDeletes) {
          store.delete(k);
        }
        return result;
      };

      const next = txQueue.then(run, run);
      txQueue = next.then(
        () => undefined,
        () => undefined
      );
      return next;
    },
    async getDocData(docPath: string) {
      if (failMode === 'offline') {
        const err = new Error('client is offline');
        (err as unknown as { code: string }).code = 'unavailable';
        throw err;
      }
      const existing = store.get(docPath);
      return existing ? deepClone(existing) : null;
    },
    async querySlotLocksByDate(tenantId: string, date: string) {
      if (failMode === 'offline') {
        const err = new Error('client is offline');
        (err as unknown as { code: string }).code = 'unavailable';
        throw err;
      }
      const prefix = `tenants/${tenantId}/slotLocks/`;
      const out: Array<{ id: string; data: Record<string, unknown> }> = [];
      for (const [k, v] of store.entries()) {
        if (!k.startsWith(prefix)) continue;
        if (v.date === date && v.status !== 'cancelled') {
          out.push({ id: k.slice(prefix.length), data: deepClone(v) });
        }
      }
      return out;
    },
    async updateDocData(docPath: string, data: Record<string, unknown>) {
      if (failMode === 'offline') {
        const err = new Error('client is offline');
        (err as unknown as { code: string }).code = 'unavailable';
        throw err;
      }
      if (failMode === 'write_error') {
        throw new Error('Simulated Firestore update failure');
      }
      const prev = store.get(docPath);
      if (!prev) throw new Error(`Document not found: ${docPath}`);
      store.set(docPath, { ...prev, ...deepClone(data) });
    },
    async deleteDocPath(docPath: string) {
      if (failMode === 'offline') {
        const err = new Error('client is offline');
        (err as unknown as { code: string }).code = 'unavailable';
        throw err;
      }
      store.delete(docPath);
    },
  };

  return {
    adapter,
    store,
    setFailMode(mode: 'none' | 'write_error' | 'offline') {
      failMode = mode;
    },
  };
}

const mockTenant: Tenant = {
  id: 'tenant-phase2-isolated',
  ownerUid: 'owner-uid-isolated-secret',
  slug: 'clinic-phase2-test',
  name: 'عيادة النور التجريبية',
  logoInitials: 'NR',
  tagline: 'رعاية طبية دقيقة',
  category: 'عيادة وطب',
  description: 'عيادة تجريبية معزولة لاختبارات المرحلة الثانية',
  city: 'إسطنبول',
  address: 'شيشلي، إسطنبول',
  whatsapp: '+905551112233',
  phone: '+905551112233',
  ownerEmail: 'owner-secret@example.com',
  ownerPassword: 'secret-never-expose',
  coverImage: '',
  templateId: 'medical-clinic',
  theme: 'light-clinic',
  accentColor: '#059669',
  planId: 'booking_pro',
  permissions: {
    bookingChannel: 'platform',
    allowScheduleControl: true,
    allowTurkishLang: true,
    allowReviews: true,
    allowStaffBooking: true,
    allowMenuCatalog: false,
    allowOffersFaq: false,
    allowAnalytics: true,
    allowGallery: true,
    allowVisitTypes: true,
    whatsappAutoRedirect: false,
    allowCustomDomain: false,
  },
  subscriptionStatus: 'active',
  subscriptionEnd: '2027-01-01',
  createdAt: '2026-01-01',
  visitCount: 0,
  services: [
    {
      id: 'srv-60',
      title: 'استشارة شاملة',
      duration: 60,
      priceTRY: 1200,
      priceUSD: 35,
      description: 'فحص واستشارة كاملة',
      active: true,
    },
    {
      id: 'srv-30',
      title: 'متابعة سريعة',
      duration: 30,
      priceTRY: 600,
      priceUSD: 18,
      description: 'جلسة متابعة',
      active: true,
    },
  ],
  gallery: [],
  reviews: [],
  staffMembers: [
    { id: 'staff-1', name: 'د. أحمد السالم', role: 'استشاري', active: true },
    { id: 'staff-2', name: 'د. سارة العلي', role: 'أخصائية', active: true },
  ],
  catalogItems: [],
  offers: [],
  faqs: [],
  schedule: {
    startTime: '09:00',
    endTime: '18:00',
    slotIntervalMinutes: 30,
    workingDays: [1, 2, 3, 4, 5, 6],
    closedDates: [],
  },
};

async function runTests() {
  const results: Array<{ num: number; name: string; status: 'PASS' | 'FAIL'; details: string }> = [];

  const runCase = async (num: number, name: string, fn: () => Promise<string>) => {
    try {
      const details = await fn();
      results.push({ num, name, status: 'PASS', details });
      console.log(`✅ [Test ${num}] ${name}: ${details}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      results.push({ num, name, status: 'FAIL', details: msg });
      console.error(`❌ [Test ${num}] ${name}: ${msg}`);
    }
  };

  // TEST 1: Successful Cloud Booking (Per-slot immutable locks, zero PII in slotLocks)
  await runCase(1, 'حجز ناجح سحابياً وحالة pending حقيقية وأقفال شرائح غير قابلة للتعديل', async () => {
    const iso = createIsolatedBookingAdapter();
    const res = await createCloudBookingAtomic(
      {
        tenant: mockTenant,
        serviceId: 'srv-60',
        staffMemberId: 'staff-1',
        staffMemberName: 'د. أحمد السالم',
        visitType: 'in_person',
        date: '2026-06-15',
        time: '10:00',
        customerName: 'خالد محمود',
        customerPhone: '+905310001122',
        notes: 'أفضل الموعد الصباحي',
        source: 'online',
        status: 'confirmed', // Engine MUST enforce 'pending' for online bookings
      },
      iso.adapter
    );

    assert.equal(res.ok, true, 'Expected cloud booking to succeed');
    if (!res.ok) throw new Error('Unreachable');

    assert.equal(res.booking.status, 'pending', 'Online booking MUST be saved as pending');
    assert.equal(res.deduplicated, false);
    assert.equal(res.firestoreStats.reads, 8, '60-min specific-staff booking reads 4 staff slices + 4 any slices');
    assert.equal(res.firestoreStats.writes, 6, '1 booking + 4 immutable 15-min slice locks + 1 receipt = 6 writes');
    assert.equal(isBookingAlreadyPersistedInCloud(res.booking.id), true);

    // Confirm booking + all 4 per-slot locks + receipt exist
    assert.ok(iso.store.has(`tenants/${mockTenant.id}/bookings/${res.booking.id}`));
    for (const code of ['1000', '1015', '1030', '1045']) {
      const lockPath = `tenants/${mockTenant.id}/slotLocks/staff-1__2026-06-15__${code}`;
      const lockDoc = iso.store.get(lockPath);
      assert.ok(lockDoc, `Missing lock doc ${lockPath}`);
      // Security assertion: ZERO PII and ZERO receiptTokens in public slotLocks!
      const rawJson = JSON.stringify(lockDoc);
      assert.equal('receiptTokens' in lockDoc, false, 'slotLock must NEVER contain receiptTokens');
      assert.equal('receiptToken' in lockDoc, false, 'slotLock must NEVER contain receiptToken');
      assert.equal(rawJson.includes('905310001122'), false, 'slotLock must NEVER contain customer phone');
      assert.equal(rawJson.includes(res.receipt.token), false, 'slotLock must NEVER leak receipt token');
    }
    assert.ok(iso.store.has(`bookingReceipts/${res.receipt.token}`));

    const pendingMeta = getBookingStatusPresentation(res.booking.status, 'ar');
    assert.equal(pendingMeta.title, 'تم استلام طلب الحجز');

    return `bookingId=${res.booking.id}, status=${res.booking.status}, slices=4, writes=${res.firestoreStats.writes}, zeroPiiInLocks=true`;
  });

  // TEST 2: Write failure -> NO confirmation returned, ZERO orphaned documents
  await runCase(2, 'فشل الكتابة في Firestore (منع عرض أي تأكيد وهمي)', async () => {
    const iso = createIsolatedBookingAdapter({ failMode: 'write_error' });
    const res = await createCloudBookingAtomic(
      {
        tenant: mockTenant,
        serviceId: 'srv-30',
        staffMemberId: 'staff-1',
        staffMemberName: 'د. أحمد السالم',
        date: '2026-06-16',
        time: '11:00',
        customerName: 'طارق حسن',
        customerPhone: '+905310003344',
        notes: '',
        source: 'online',
      },
      iso.adapter
    );

    assert.equal(res.ok, false);
    if (res.ok) throw new Error('Unreachable');
    assert.equal(res.code, 'WRITE_FAILED');
    assert.equal(iso.store.size, 0, 'Store must have 0 orphaned docs when transaction fails');

    return `code=${res.code}, committedDocs=${iso.store.size}`;
  });

  // TEST 3: Offline / connection failure
  await runCase(3, 'انقطاع الاتصال (Offline / Unavailable)', async () => {
    const iso = createIsolatedBookingAdapter({ failMode: 'offline' });
    const res = await createCloudBookingAtomic(
      {
        tenant: mockTenant,
        serviceId: 'srv-30',
        staffMemberId: 'staff-1',
        date: '2026-06-16',
        time: '12:00',
        customerName: 'منى علي',
        customerPhone: '+905310005566',
        notes: '',
        source: 'online',
      },
      iso.adapter
    );

    assert.equal(res.ok, false);
    if (res.ok) throw new Error('Unreachable');
    assert.equal(res.code, 'OFFLINE');
    assert.equal(res.retryable, true);
    assert.equal(iso.store.size, 0);

    return `code=${res.code}, retryable=${res.retryable}`;
  });

  // TEST 4: Duplicate submission (both simultaneous double-click AND sequential retry)
  await runCase(4, 'تكرار الإرسال (منع تكرار الحجز والإيصال عبر Idempotency)', async () => {
    const iso = createIsolatedBookingAdapter();
    const payload = {
      tenant: mockTenant,
      serviceId: 'srv-60',
      staffMemberId: 'staff-1',
      staffMemberName: 'د. أحمد السالم',
      date: '2026-06-17',
      time: '14:00',
      customerName: 'سامي يوسف',
      customerPhone: '+905310007788',
      notes: 'طلب أول',
      source: 'online' as const,
    };

    const [r1, r2] = await Promise.all([
      createCloudBookingAtomic(payload, iso.adapter),
      createCloudBookingAtomic(payload, iso.adapter),
    ]);
    assert.equal(r1.ok, true);
    assert.equal(r2.ok, false);
    if (!r2.ok) assert.equal(r2.code, 'DUPLICATE_IN_FLIGHT');

    const r3 = await createCloudBookingAtomic(payload, iso.adapter);
    assert.equal(r3.ok, true);
    if (!r1.ok || !r3.ok) throw new Error('Unreachable');
    assert.equal(r3.deduplicated, true);
    assert.equal(r3.booking.id, r1.booking.id);
    assert.equal(r3.receipt.token, r1.receipt.token, 'Same-session retry returns original receipt token');
    assert.equal(r3.firestoreStats.writes, 0);

    const bookingDocs = Array.from(iso.store.keys()).filter((k) => k.includes('/bookings/'));
    const receiptDocs = Array.from(iso.store.keys()).filter((k) => k.startsWith('bookingReceipts/'));
    assert.equal(bookingDocs.length, 1);
    assert.equal(receiptDocs.length, 1);

    return `doubleClickBlocked=DUPLICATE_IN_FLIGHT, retryDeduplicated=true, retryWrites=0, totalBookings=1`;
  });

  // TEST 5: Two concurrent bookings for same/overlapping slot (full duration check + different staff allowed)
  await runCase(5, 'حجزان متزامنان لنفس الوقت/المدة المتداخلة + سماح مختص آخر', async () => {
    const iso = createIsolatedBookingAdapter();

    const [resA, resB] = await Promise.all([
      createCloudBookingAtomic(
        {
          tenant: mockTenant,
          serviceId: 'srv-60',
          staffMemberId: 'staff-1',
          staffMemberName: 'د. أحمد السالم',
          date: '2026-06-18',
          time: '10:00',
          customerName: 'عميل أول',
          customerPhone: '+905310008801',
          notes: '',
          source: 'online',
        },
        iso.adapter
      ),
      createCloudBookingAtomic(
        {
          tenant: mockTenant,
          serviceId: 'srv-30',
          staffMemberId: 'staff-1',
          staffMemberName: 'د. أحمد السالم',
          date: '2026-06-18',
          time: '10:30',
          customerName: 'عميل ثانٍ',
          customerPhone: '+905310008802',
          notes: '',
          source: 'online',
        },
        iso.adapter
      ),
    ]);

    const successes = [resA, resB].filter((r) => r.ok);
    const conflicts = [resA, resB].filter((r) => !r.ok && r.code === 'SLOT_CONFLICT');
    assert.equal(successes.length, 1);
    assert.equal(conflicts.length, 1);

    const locks = await fetchDailySlotLocks(mockTenant.id, '2026-06-18', 'staff-1', iso.adapter);
    assert.equal(locks.length, 1);

    const resDifferentStaff = await createCloudBookingAtomic(
      {
        tenant: mockTenant,
        serviceId: 'srv-60',
        staffMemberId: 'staff-2',
        staffMemberName: 'د. سارة العلي',
        date: '2026-06-18',
        time: '10:00',
        customerName: 'عميل ثالث',
        customerPhone: '+905310008803',
        notes: '',
        source: 'online',
      },
      iso.adapter
    );
    assert.equal(resDifferentStaff.ok, true);

    return `concurrentWinner=1, overlapRejected=SLOT_CONFLICT, differentStaffAllowed=true`;
  });

  // TEST 6: Status change pending -> confirmed (and cancelled deleting slot locks to release slot!)
  await runCase(6, 'تغيير الحالة من pending إلى confirmed + حذف الأقفال عند الإلغاء', async () => {
    const iso = createIsolatedBookingAdapter();
    const created = await createCloudBookingAtomic(
      {
        tenant: mockTenant,
        serviceId: 'srv-60',
        staffMemberId: 'staff-1',
        staffMemberName: 'د. أحمد السالم',
        date: '2026-06-19',
        time: '15:00',
        customerName: 'عمر الفاروق',
        customerPhone: '+905310009900',
        notes: '',
        source: 'online',
      },
      iso.adapter
    );
    assert.equal(created.ok, true);
    if (!created.ok) throw new Error('Unreachable');

    const confirmRes = await updateCloudBookingStatus(
      {
        tenantId: mockTenant.id,
        bookingId: created.booking.id,
        nextStatus: 'confirmed',
        receiptToken: created.receipt.token,
        staffMemberId: 'staff-1',
        date: '2026-06-19',
      },
      iso.adapter
    );
    assert.equal(confirmRes.ok, true);

    const receiptAfterConfirm = await fetchPublicBookingReceipt(created.receipt.token, iso.adapter);
    assert.equal(receiptAfterConfirm.ok, true);
    if (!receiptAfterConfirm.ok) throw new Error('Unreachable');
    assert.equal(receiptAfterConfirm.receipt.status, 'confirmed');
    assert.equal(
      getBookingStatusPresentation(receiptAfterConfirm.receipt.status, 'ar').title,
      'تم تأكيد الحجز ✅'
    );

    const cancelRes = await updateCloudBookingStatus(
      {
        tenantId: mockTenant.id,
        bookingId: created.booking.id,
        nextStatus: 'cancelled',
        receiptToken: created.receipt.token,
        staffMemberId: 'staff-1',
        date: '2026-06-19',
      },
      iso.adapter
    );
    assert.equal(cancelRes.ok, true);

    const remainingLocks = await fetchDailySlotLocks(mockTenant.id, '2026-06-19', 'staff-1', iso.adapter);
    assert.equal(remainingLocks.length, 0, 'Cancelled booking slices MUST be deleted');

    const rebook = await createCloudBookingAtomic(
      {
        tenant: mockTenant,
        serviceId: 'srv-60',
        staffMemberId: 'staff-1',
        staffMemberName: 'د. أحمد السالم',
        date: '2026-06-19',
        time: '15:00',
        customerName: 'عميل بديل',
        customerPhone: '+905310009999',
        notes: '',
        source: 'online',
      },
      iso.adapter
    );
    assert.equal(rebook.ok, true);

    return `receiptUpdatedTo="تم تأكيد الحجز ✅", cancelledSlicesDeleted=true, rebookSucceeded=true`;
  });

  // TEST 7: PDF Generation
  await runCase(7, 'تحميل PDF (بنية ملف PDF 1.4 صالحة وزر التحميل مربوط)', async () => {
    const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]);
    const pdfBytes = buildSinglePagePdfFromJpeg(fakeJpeg, 1000, 1420);
    const pdfText = new TextDecoder('latin1').decode(pdfBytes);

    assert.ok(pdfText.startsWith('%PDF-1.4\n'));
    assert.ok(pdfText.includes('/Subtype /Image'));
    assert.ok(pdfText.includes('/Filter /DCTDecode'));
    assert.ok(pdfText.includes('xref\n0 6\n'));
    assert.ok(pdfText.trimEnd().endsWith('%%EOF'));

    const invoiceSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/BookingReceiptInvoice.tsx'),
      'utf8'
    );
    assert.ok(invoiceSrc.includes('exportReceiptAsPdf'));

    return `pdfBytes=${pdfBytes.length}, header=%PDF-1.4, trailer=%%EOF, uiWired=true`;
  });

  // TEST 8: PNG Export
  await runCase(8, 'حفظ PNG (مولّد Canvas RTL وتصدير image/png مربوط بالواجهة)', async () => {
    const exportSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/utils/receiptExport.ts'),
      'utf8'
    );
    const invoiceSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/BookingReceiptInvoice.tsx'),
      'utf8'
    );
    assert.ok(exportSrc.includes('canvas.toBlob(') && exportSrc.includes("'image/png'"));
    assert.ok(exportSrc.includes("ctx.direction = isLTR ? 'ltr' : 'rtl'"));
    assert.ok(invoiceSrc.includes('exportReceiptAsPng'));

    return `canvasRtlRenderer=true, pngMime='image/png', uiWired=true`;
  });

  // TEST 9: Optional WhatsApp Share
  await runCase(9, 'مشاركة واتساب اختيارية (بدون إرسال تلقائي نهائياً)', async () => {
    const iso = createIsolatedBookingAdapter();
    const created = await createCloudBookingAtomic(
      {
        tenant: mockTenant,
        serviceId: 'srv-30',
        staffMemberId: 'staff-2',
        staffMemberName: 'د. سارة العلي',
        visitType: 'online',
        date: '2026-06-20',
        time: '16:00',
        customerName: 'ليلى مراد',
        customerPhone: '+905310004455',
        notes: 'استشارة فيديو',
        source: 'online',
      },
      iso.adapter
    );
    assert.equal(created.ok, true);
    if (!created.ok) throw new Error('Unreachable');

    const receiptUrl = `https://example.com/receipt/?token=${created.receipt.token}`;
    const waUrl = buildOptionalWhatsappShareUrl(mockTenant.whatsapp, created.receipt, receiptUrl, 'ar');
    assert.ok(waUrl.startsWith('https://wa.me/905551112233?text='));
    const decoded = decodeURIComponent(waUrl.split('?text=')[1]);
    assert.ok(decoded.includes(created.receipt.referenceCode));
    assert.ok(decoded.includes(receiptUrl));
    assert.ok(!decoded.includes('+905310004455'));

    const summaryText = buildBookingSummaryText(created.receipt, receiptUrl, 'ar');
    assert.ok(summaryText.includes('تم استلام طلب الحجز'));

    const customerPageSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/pages/CustomerBookingPage.tsx'),
      'utf8'
    );
    const submitIdx = customerPageSrc.indexOf('const handleBookingSubmit');
    assert.ok(submitIdx > -1);
    const submitSnippet = customerPageSrc.slice(submitIdx, submitIdx + 3200);
    assert.equal(submitSnippet.includes('openExternalSafely'), false);
    assert.equal(submitSnippet.includes('wa.me'), false);

    return `optionalWaUrlValid=true, autoSendRemovedFromSubmit=true`;
  });

  // TEST 10: Receipt Link Protection
  await runCase(10, 'حماية رابط التأكيد (بدون PII، منع التخمين، إلغاء الرابط، ومنع الاستعراض)', async () => {
    const iso = createIsolatedBookingAdapter();
    const created = await createCloudBookingAtomic(
      {
        tenant: mockTenant,
        serviceId: 'srv-60',
        staffMemberId: 'staff-1',
        staffMemberName: 'د. أحمد السالم',
        date: '2026-06-21',
        time: '09:30',
        customerName: 'يوسف كمال',
        customerPhone: '+905319998877',
        notes: 'حساسية دوائية',
        source: 'online',
      },
      iso.adapter
    );
    assert.equal(created.ok, true);
    if (!created.ok) throw new Error('Unreachable');

    const badTokenRes = await fetchPublicBookingReceipt('12345', iso.adapter);
    assert.equal(badTokenRes.ok, false);
    if (!badTokenRes.ok) assert.equal(badTokenRes.reason, 'invalid_token');

    const rawDoc = iso.store.get(`bookingReceipts/${created.receipt.token}`) || {};
    assert.equal('customerPhone' in rawDoc, false);
    assert.equal('ownerEmail' in rawDoc, false);
    assert.equal('ownerPassword' in rawDoc, false);
    assert.equal('ownerUid' in rawDoc, false);

    const validRes = await fetchPublicBookingReceipt(created.receipt.token, iso.adapter);
    assert.equal(validRes.ok, true);
    if (validRes.ok) {
      const jsonStr = JSON.stringify(validRes.receipt);
      assert.equal(jsonStr.includes('905319998877'), false);
      assert.equal(jsonStr.includes('owner-secret@example.com'), false);
    }

    const revokeRes = await revokeCloudBookingReceipt(created.receipt.token, iso.adapter);
    assert.equal(revokeRes.ok, true);
    const afterRevoke = await fetchPublicBookingReceipt(created.receipt.token, iso.adapter);
    assert.equal(afterRevoke.ok, false);
    if (!afterRevoke.ok) assert.equal(afterRevoke.reason, 'revoked');

    const prodRules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    assert.ok(prodRules.includes('allow list: if isSignedIn() && isAdmin();'));
    assert.ok(prodRules.includes("!('customerPhone' in data)"));
    assert.ok(prodRules.includes("!('ownerEmail' in data)"));
    assert.ok(prodRules.includes("!('ownerUid' in data)"));

    return `invalidTokenRejected=true, zeroPIIVerified=true, revokedBlocked=true, listRestrictedToAdmin=true`;
  });

  const passed = results.filter((r) => r.status === 'PASS').length;
  console.log(`\n========================================`);
  console.log(`Phase 2 Isolated Test Summary: ${passed}/${results.length} PASSED`);
  console.log(`========================================`);
  if (passed !== results.length) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
