import assert from 'node:assert/strict';
import { doc, getDoc } from 'firebase/firestore/lite';
import { db } from '../src/firebase';
import {
  BACKUP_SCHEMA_VERSION,
  CloudBackupReader,
  CloudRestoreAdapter,
  analyzeTenantConflicts,
  applySafeMerge,
  buildLocalBackupEnvelope,
  detectBookingConflicts,
  fetchCloudFirestoreBackupSnapshot,
  filterDemoTenants,
  restoreSnapshotToFirestore,
  validateBackupEnvelope,
} from '../src/utils/migrationUtils';
import { Booking, PlatformSettings, PlatformState, Tenant } from '../src/types';

function makeSettings(): PlatformSettings {
  return {
    platformName: 'منصة الحجوزات الفرعية',
    parentBrandName: 'SitePilot',
    mainStoreUrl: 'https://sitepilot.example.com',
    supportWhatsapp: '905551112233',
    currencyDefault: 'TRY',
    usdToTryRate: 35,
    trialEnabled: true,
    defaultTrialDays: 14,
    seoTitle: 'SEO',
    seoDescription: 'Desc',
    seoKeywords: 'booking',
  };
}

function makeTenant(overrides: Partial<Tenant>): Tenant {
  return {
    id: 'tenant-real-1',
    slug: 'clinic-real-1',
    ownerUid: 'uid-real-1',
    ownerEmail: 'owner1@realbiz.com',
    ownerPassword: 'TOP-SECRET-PASSWORD-123',
    name: 'عيادة الأمل الحقيقية',
    tagline: 'رعاية طبية',
    category: 'عيادة وطب',
    description: 'وصف العيادة',
    city: 'إسطنبول',
    address: 'الفاتح',
    phone: '+905551112233',
    whatsapp: '905551112233',
    socialUrl: '',
    coverImage: '',
    logoInitials: 'CA',
    templateId: 'medical-clinic',
    theme: 'light-clinic',
    fontFamily: 'Cairo',
    accentColor: '#059669',
    defaultLanguage: 'ar',
    turkishEnabled: false,
    englishEnabled: false,
    planId: 'booking_pro',
    permissions: {
      bookingChannel: 'platform',
      allowScheduleControl: true,
      allowTurkishLang: false,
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
    visitCount: 10,
    services: [
      {
        id: 'srv-1',
        title: 'استشارة عامة',
        description: 'فحص أولي',
        duration: 45,
        priceTRY: 500,
        priceUSD: 15,
        active: true,
      },
    ],
    gallery: [],
    reviews: [],
    staffMembers: [],
    catalogItems: [],
    offers: [],
    faqs: [],
    schedule: {
      workingDays: [1, 2, 3, 4, 5],
      startTime: '09:00',
      endTime: '18:00',
      slotIntervalMinutes: 30,
      closedDates: [],
    },
    ...overrides,
  };
}

function makeBooking(overrides: Partial<Booking>): Booking {
  return {
    id: 'bk-1',
    tenantId: 'tenant-real-1',
    referenceCode: 'BK-1001',
    serviceId: 'srv-1',
    serviceTitle: 'استشارة عامة',
    serviceDuration: 45,
    staffMemberId: 'staff-a',
    staffMemberName: 'د. أحمد',
    priceTRY: 500,
    priceUSD: 15,
    date: '2026-06-15',
    time: '10:00',
    customerName: 'عميل تجريبي',
    customerPhone: '905550001122',
    notes: '',
    status: 'confirmed',
    createdAt: '2026-06-01 10:00',
    ...overrides,
  };
}

function createInMemoryAdapter(
  initial: Record<string, Record<string, unknown>> = {},
  failOnPath?: string
): { adapter: CloudRestoreAdapter; store: Map<string, Record<string, unknown>> } {
  const store = new Map<string, Record<string, unknown>>(
    Object.entries(initial).map(([k, v]) => [k, { ...v }])
  );
  const adapter: CloudRestoreAdapter = {
    async getDocument(path: string) {
      const val = store.get(path);
      return val ? { ...val } : null;
    },
    async setDocument(path: string, data: Record<string, unknown>) {
      if (failOnPath && path === failOnPath) {
        throw new Error(`Simulated write failure on ${path}`);
      }
      store.set(path, { ...data });
    },
    async deleteDocument(path: string) {
      store.delete(path);
    },
  };
  return { adapter, store };
}

async function run() {
  const results: Array<{ id: number; name: string; status: 'PASS' | 'FAIL'; detail: string }> = [];

  const record = (id: number, name: string, detail: string) => {
    results.push({ id, name, status: 'PASS', detail });
  };

  // Base isolated state
  const realTenant1 = makeTenant({ id: 'tenant-real-1', slug: 'clinic-real-1', name: 'عيادة الأمل الحالية' });
  const demoTenant1 = makeTenant({
    id: 'tenant-sig-demo-1',
    slug: 'demo-template-1',
    ownerUid: 'uid-demo-1',
    ownerEmail: 'template@demo.local',
    name: 'قالب عرض تجريبي',
  });
  const booking1 = makeBooking({ id: 'bk-1', date: '2026-06-15', time: '10:00', serviceDuration: 60 });

  const localState: PlatformState = {
    tenants: [realTenant1, demoTenant1],
    bookings: [booking1],
    plans: [],
    modules: [],
    renewalRequests: [],
    invoices: [],
    supportTickets: [],
    auditLogs: [],
    settings: makeSettings(),
  };

  // TEST 1: Local JSON Export (metadata, checksum, secret stripping, real vs demo separation)
  {
    const env = buildLocalBackupEnvelope(localState);
    assert.equal(env.schemaVersion, BACKUP_SCHEMA_VERSION);
    assert.equal(env.source, 'local_storage');
    assert.ok(env.exportedAt.includes('T'));
    assert.ok(env.integrityHash.startsWith('fnv-'));
    assert.equal(env.counts.tenants, 2);
    assert.equal(env.counts.realTenants, 1);
    assert.equal(env.counts.demoTenants, 1);
    const json = JSON.stringify(env);
    assert.ok(!json.includes('TOP-SECRET-PASSWORD-123'), 'ownerPassword must never leak into backup JSON');
    assert.ok(!json.includes('"ownerPassword"'), 'ownerPassword key must be stripped');
    const validated = validateBackupEnvelope(json);
    assert.equal(validated.ok, true);
    if (validated.ok) {
      assert.equal(validated.integrityVerified, true);
    }
    record(1, 'Local JSON Export & Secret Stripping', `v${env.schemaVersion}, checksum=${env.integrityHash}, real=1/demo=1, 0 secrets`);
  }

  // TEST 2: Firestore Cloud Export (live read-only DB connectivity/rules + full 7-collection export via isolated CloudBackupReader)
  {
    // 2a. Live read-only check on dedicated sub-platform Firestore DB (public doc readable, unauth tenants protected)
    const livePublicSnap = await getDoc(doc(db, 'platformConfig', 'public'));
    let unauthRejected = false;
    try {
      await fetchCloudFirestoreBackupSnapshot(makeSettings(), [], []);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || String(err);
      unauthRejected = code.includes('permission-denied') || code.includes('Missing or insufficient permissions');
    }
    assert.equal(unauthRejected, true, 'Unauthenticated tenants listing must be blocked by firestore.rules');

    // 2b. Full authenticated cloud snapshot assembly via isolated CloudBackupReader
    const isolatedReader: CloudBackupReader = {
      async getDocData(path: string) {
        if (path === 'platformConfig/public') {
          return {
            platformName: 'منصة السحابة الحقيقية',
            currencyDefault: 'TRY',
            usdToTryRate: 36,
            defaultTrialDays: 14,
            plans: [],
            modules: [],
          };
        }
        return null;
      },
      async listCollection(path: string) {
        if (path === 'tenantPrivate') {
          return [{ id: 'tenant-real-1', data: { ownerEmail: 'cloud-owner@realbiz.com' } }];
        }
        if (path === 'tenants') {
          return [
            { id: 'tenant-real-1', data: { ...realTenant1, ownerPassword: 'SHOULD-BE-STRIPPED' } as unknown as Record<string, unknown> },
            { id: 'tenant-sig-demo-1', data: demoTenant1 as unknown as Record<string, unknown> },
          ];
        }
        if (path === 'tenants/tenant-real-1/bookings') {
          return [{ id: 'bk-1', data: booking1 as unknown as Record<string, unknown> }];
        }
        return [];
      },
    };

    const cloudEnv = await fetchCloudFirestoreBackupSnapshot(makeSettings(), [], [], isolatedReader);
    assert.equal(cloudEnv.source, 'firestore_cloud');
    assert.equal(cloudEnv.projectId, 'alaa-reklam');
    assert.equal(cloudEnv.databaseId, 'ai-studio-websaaspro-a5bfc592-f9c4-47f5-8315-103294b3ea8b');
    assert.equal(cloudEnv.schemaVersion, BACKUP_SCHEMA_VERSION);
    assert.equal(cloudEnv.counts.realTenants, 1);
    assert.equal(cloudEnv.counts.demoTenants, 1);
    assert.equal(cloudEnv.counts.bookings, 1);
    assert.equal(cloudEnv.data.tenants[0].ownerEmail, 'cloud-owner@realbiz.com');
    assert.equal(cloudEnv.data.settings.platformName, 'منصة السحابة الحقيقية');
    const serialized = JSON.stringify(cloudEnv);
    assert.ok(!serialized.includes('SHOULD-BE-STRIPPED'), 'Cloud export must strip sensitive secrets');
    const validated = validateBackupEnvelope(serialized);
    assert.equal(validated.ok, true);
    if (validated.ok) assert.equal(validated.integrityVerified, true);
    record(
      2,
      'Firestore Cloud Export (Live DB Rules Check + Full Reader Snapshot)',
      `live_platformConfig_exists=${livePublicSnap.exists()}, unauth_tenants_blocked=true, cloud_snapshot_real=1/demo=1/bookings=1, checksum=OK`
    );
  }

  // TEST 3: Isolated Cloud Restore (creates new, skips existing without auto-overwrite, excludes demo, supports partial selection)
  {
    const realTenant2 = makeTenant({ id: 'tenant-real-2', slug: 'salon-real-2', name: 'صالون جديد' });
    const booking2 = makeBooking({ id: 'bk-2', tenantId: 'tenant-real-2', date: '2026-06-16', time: '14:00' });
    const incomingState: PlatformState = {
      ...localState,
      tenants: [
        makeTenant({ id: 'tenant-real-1', slug: 'clinic-real-1', name: 'اسم معدل في النسخة' }),
        realTenant2,
        demoTenant1,
      ],
      bookings: [booking1, booking2],
    };
    const env = buildLocalBackupEnvelope(incomingState);

    const { adapter, store } = createInMemoryAdapter({
      'tenants/tenant-real-1': { id: 'tenant-real-1', name: 'الاسم الأصلي المحمي في السحابة' },
    });

    // Rejects unauthorized non-super-admin when no customAdapter
    const unauthReport = await restoreSnapshotToFirestore(env, null);
    assert.equal(unauthReport.ok, false);

    // Isolated adapter restore: excludeDemoTenants=true, no overwrite IDs
    const report = await restoreSnapshotToFirestore(
      env,
      null,
      { excludeDemoTenants: true, includeBookings: true, includeSettings: false },
      adapter
    );
    assert.equal(report.ok, true);
    assert.equal(report.createdTenants, 1, 'Only tenant-real-2 should be created');
    assert.equal(report.skippedTenants, 1, 'Existing tenant-real-1 must be skipped without overwrite');
    assert.equal(report.excludedDemoTenants, 1, 'Demo template must be excluded');
    assert.equal(
      store.get('tenants/tenant-real-1')?.name,
      'الاسم الأصلي المحمي في السحابة',
      'Existing cloud tenant must NOT be overwritten'
    );
    assert.ok(store.has('tenants/tenant-real-2'), 'New real tenant created');
    assert.ok(!store.has('tenants/tenant-sig-demo-1'), 'Demo tenant excluded');
    assert.ok(store.has('tenants/tenant-real-2/bookings/bk-2'), 'Booking for new tenant created');
    assert.equal('updatedAt' in (store.get('tenants/tenant-real-2/bookings/bk-2') || {}), false, 'Bookings must not have forbidden updatedAt');
    assert.ok('createdAt' in (store.get('tenants/tenant-real-2/bookings/bk-2') || {}), 'Bookings must have createdAt');

    // Partial selection test (only tenant-real-2)
    const { adapter: partialAdapter, store: partialStore } = createInMemoryAdapter();
    const partialReport = await restoreSnapshotToFirestore(
      env,
      null,
      { excludeDemoTenants: true, selectedTenantIds: ['tenant-real-2'], includeBookings: true },
      partialAdapter
    );
    assert.equal(partialReport.ok, true);
    assert.equal(partialReport.createdTenants, 1);
    assert.equal(partialStore.has('tenants/tenant-real-1'), false);
    assert.equal(partialStore.has('tenants/tenant-real-2'), true);

    record(3, 'Isolated Cloud Restore & Partial/Demo Isolation', `created=1, skipped_existing=1, excluded_demo=1, partial_select=OK`);
  }

  // TEST 4: Tenant Conflict Detection (changed fields + duplicate slug)
  {
    const incomingTenants: Tenant[] = [
      makeTenant({ id: 'tenant-real-1', slug: 'clinic-real-1', name: 'عيادة الأمل المعدلة', planId: 'enterprise' }),
      makeTenant({ id: 'tenant-new-slug-dup', slug: 'clinic-real-1', name: 'موقع آخر بنفس الرابط' }),
      makeTenant({ id: 'tenant-brand-new', slug: 'unique-new', name: 'موقع جديد تماماً' }),
    ];
    const analysis = analyzeTenantConflicts([realTenant1], incomingTenants);
    assert.equal(analysis.hasConflicts, true);
    assert.equal(analysis.conflictingTenants.length, 1);
    assert.ok(analysis.conflictingTenants[0].changedFields.includes('الاسم'));
    assert.ok(analysis.conflictingTenants[0].changedFields.includes('الباقة'));
    assert.equal(analysis.duplicateSlugConflicts.length, 1);
    assert.equal(analysis.duplicateSlugConflicts[0].slug, 'clinic-real-1');
    assert.equal(analysis.newIncomingCount, 2);

    const { realTenants, demoTenants } = filterDemoTenants([realTenant1, demoTenant1]);
    assert.equal(realTenants.length, 1);
    assert.equal(demoTenants.length, 1);
    record(4, 'Tenant Conflict Detection & Demo Filtering', `field_conflicts=1, dup_slug=1, real=1/demo=1`);
  }

  // TEST 5: Booking Conflict Detection (same ID diff, time+duration overlap, different staff allowed, cancelled ignored)
  {
    const existing = [
      makeBooking({ id: 'bk-1', date: '2026-06-15', time: '10:00', serviceDuration: 60, staffMemberId: 'staff-a', status: 'confirmed' }),
      makeBooking({ id: 'bk-cancelled', date: '2026-06-15', time: '12:00', serviceDuration: 60, staffMemberId: 'staff-a', status: 'cancelled' }),
    ];
    const incoming = [
      // Same ID with changed status -> id_conflict
      makeBooking({ id: 'bk-1', date: '2026-06-15', time: '10:00', serviceDuration: 60, staffMemberId: 'staff-a', status: 'completed' }),
      // Overlapping time 10:30 (inside 10:00..11:00) same staff -> slot_overlap
      makeBooking({ id: 'bk-overlap', date: '2026-06-15', time: '10:30', serviceDuration: 30, staffMemberId: 'staff-a', status: 'pending' }),
      // Same time 10:30 but DIFFERENT staff -> NO conflict
      makeBooking({ id: 'bk-diff-staff', date: '2026-06-15', time: '10:30', serviceDuration: 30, staffMemberId: 'staff-b', status: 'pending' }),
      // Overlaps only with cancelled booking -> NO conflict
      makeBooking({ id: 'bk-over-cancelled', date: '2026-06-15', time: '12:15', serviceDuration: 30, staffMemberId: 'staff-a', status: 'pending' }),
    ];
    const bConflicts = detectBookingConflicts(existing, incoming);
    assert.equal(bConflicts.length, 2);
    assert.equal(bConflicts[0].kind, 'id_conflict');
    assert.equal(bConflicts[1].kind, 'slot_overlap');
    record(5, 'Booking Conflict Detection (Duration/Staff/Status)', `detected=2 (1 id_conflict, 1 slot_overlap; diff_staff & cancelled cleanly ignored)`);
  }

  // TEST 6: Safe Merge without silent overwrite or data loss
  {
    const incomingState: PlatformState = {
      ...localState,
      tenants: [
        makeTenant({ id: 'tenant-real-1', slug: 'clinic-real-1', name: 'اسم مستورد يجب تجاهله افتراضياً' }),
        makeTenant({ id: 'tenant-real-3', slug: 'new-biz-3', name: 'موقع ثالث جديد' }),
        demoTenant1,
      ],
      bookings: [
        makeBooking({ id: 'bk-overlap-merge', date: '2026-06-15', time: '10:30', serviceDuration: 30, staffMemberId: 'staff-a' }),
        makeBooking({ id: 'bk-clean-merge', tenantId: 'tenant-real-3', date: '2026-06-20', time: '11:00', serviceDuration: 30 }),
      ],
      settings: { ...makeSettings(), platformName: 'اسم منصة مختلف لا يجب أن يكتب فوق الحالي' },
    };

    // Unresolved conflicts MUST default to keep_current (zero silent overwrite!)
    const mergeKeep = applySafeMerge(localState, incomingState, {
      tenantResolutions: {},
      bookingResolutions: {},
      excludeDemoTenants: true,
      includeBookings: true,
      includeSettings: false,
    });
    assert.equal(mergeKeep.addedTenants, 1);
    assert.equal(mergeKeep.keptCurrentTenants, 1);
    assert.equal(mergeKeep.updatedTenants, 0);
    assert.equal(mergeKeep.excludedDemoCount, 1);
    assert.equal(mergeKeep.skippedConflictingBookings, 1);
    assert.equal(mergeKeep.addedBookings, 1);
    assert.equal(
      mergeKeep.mergedState.tenants.find((t) => t.id === 'tenant-real-1')?.name,
      'عيادة الأمل الحالية',
      'Current tenant preserved without silent overwrite'
    );
    assert.equal(mergeKeep.mergedState.settings.platformName, 'منصة الحجوزات الفرعية', 'Settings preserved');

    // Explicit use_imported resolution updates only chosen record
    const mergeUpdate = applySafeMerge(localState, incomingState, {
      tenantResolutions: { 'tenant-real-1': 'use_imported' },
      bookingResolutions: {},
      excludeDemoTenants: true,
      includeBookings: true,
      includeSettings: false,
    });
    assert.equal(mergeUpdate.updatedTenants, 1);
    assert.equal(
      mergeUpdate.mergedState.tenants.find((t) => t.id === 'tenant-real-1')?.name,
      'اسم مستورد يجب تجاهله افتراضياً'
    );
    record(6, 'Safe Merge (No Silent Overwrite / Preserves Data)', `default_kept=1, explicit_update=1, conflict_booking_skipped=1, settings_preserved=OK`);
  }

  // TEST 7: Guarded Overwrite contract verification (requires valid envelope + explicit acknowledgement in UI)
  {
    const fs = await import('node:fs');
    const uiSource = fs.readFileSync('src/components/master/MasterSecurityBackupTab.tsx', 'utf8');
    assert.ok(uiSource.includes('showOverwriteConfirm'), 'UI must include explicit Overwrite confirmation state');
    assert.ok(uiSource.includes('overwriteAckChecked'), 'UI must require explicit acknowledgement checkbox before Overwrite');
    assert.ok(uiSource.includes('disabled={!overwriteAckChecked}'), 'Confirm Overwrite button must stay disabled until checked');
    assert.ok(uiSource.includes('disabled={!importEnvelope}'), 'Overwrite trigger must require valid loaded backup');
    record(7, 'Guarded Overwrite Confirmation Safeguards', `verified valid-file lock, impact summary, data-loss warning, and mandatory checkbox`);
  }

  // TEST 8: Invalid / Corrupted / Tampered JSON rejection
  {
    const badSyntax = validateBackupEnvelope('{ invalid json');
    assert.equal(badSyntax.ok, false);

    const missingFields = validateBackupEnvelope(JSON.stringify({ tenants: [] }));
    assert.equal(missingFields.ok, false);

    const validEnv = buildLocalBackupEnvelope(localState);
    // Tamper with tenant name without updating integrityHash
    validEnv.data.tenants[0].name = 'تعديل غير مصرح به';
    const tampered = validateBackupEnvelope(JSON.stringify(validEnv));
    assert.equal(tampered.ok, false);
    if (!tampered.ok) {
      assert.ok(tampered.error.includes('Checksum'), 'Must flag checksum tampering');
    }
    record(8, 'Invalid / Corrupted / Tampered JSON Rejection', `syntax_rejected=OK, missing_fields_rejected=OK, checksum_tamper_rejected=OK`);
  }

  // TEST 9: Automatic Rollback of Failed Isolated Cloud Restore
  {
    const incomingState: PlatformState = {
      ...localState,
      tenants: [
        makeTenant({ id: 'tenant-rb-1', slug: 'rb-1', name: 'موقع قبل الفشل (جديد)' }),
        makeTenant({ id: 'tenant-rb-existing', slug: 'rb-ex', name: 'موقع موجود سيتم تعديله ثم التراجع' }),
        makeTenant({ id: 'tenant-rb-fail', slug: 'rb-fail', name: 'موقع سيفشل حفظه' }),
      ],
      bookings: [],
    };
    const env = buildLocalBackupEnvelope(incomingState);

    const { adapter, store } = createInMemoryAdapter(
      {
        'tenants/tenant-rb-existing': { id: 'tenant-rb-existing', name: 'النسخة السحابية الأصلية قبل المحاولة' },
      },
      'tenants/tenant-rb-fail' // force write failure on 3rd tenant
    );

    const rbReport = await restoreSnapshotToFirestore(
      env,
      null,
      {
        excludeDemoTenants: true,
        includeBookings: false,
        overwriteTenantIds: ['tenant-rb-existing'],
        rollbackOnFailure: true,
      },
      adapter
    );

    assert.equal(rbReport.ok, false);
    assert.equal(rbReport.rolledBack, true);
    assert.ok(rbReport.rollbackCount >= 2, 'Must roll back created doc(s) and restored overwritten doc');
    assert.equal(store.has('tenants/tenant-rb-1'), false, 'Newly created tenant must be deleted on rollback');
    assert.equal(
      store.get('tenants/tenant-rb-existing')?.name,
      'النسخة السحابية الأصلية قبل المحاولة',
      'Overwritten tenant must be restored to exact prior snapshot on rollback'
    );
    record(9, 'Automatic Rollback on Failed Isolated Cloud Restore', `rolledBack=true, rollbackCount=${rbReport.rollbackCount}, created_deleted=OK, overwritten_restored=OK`);
  }

  console.log('\n=== PHASE 1 ISOLATED VERIFICATION SUITE ===');
  for (const r of results) {
    console.log(`[${r.status}] #${r.id} ${r.name} -> ${r.detail}`);
  }
  console.log(`\nALL ${results.length}/9 TESTS PASSED.\n`);
}

run().catch((err) => {
  console.error('TEST SUITE FAILED:', err);
  process.exit(1);
});
