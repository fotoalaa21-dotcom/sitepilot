import { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore/lite';
import {
  AuditLogEntry,
  Booking,
  InvoiceRecord,
  PlatformModule,
  PlatformSettings,
  PlatformState,
  RenewalRequest,
  SaaSPlan,
  SupportTicket,
  Tenant,
} from '../types';
import {
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
  db,
  isSuperAdminUser,
} from '../firebase';

export const BACKUP_SCHEMA_VERSION = '2.5.0';

export type BackupSource = 'firestore_cloud' | 'local_storage';

export interface BackupEnvelope {
  schemaVersion: string;
  source: BackupSource;
  sourceLabel: string;
  exportedAt: string;
  projectId: string;
  databaseId: string;
  integrityHash: string;
  counts: {
    tenants: number;
    realTenants: number;
    demoTenants: number;
    bookings: number;
    invoices: number;
    renewalRequests: number;
    supportTickets: number;
    auditLogs: number;
  };
  data: PlatformState;
}

export interface TenantConflictDetail {
  id: string;
  current: Tenant;
  incoming: Tenant;
  changedFields: string[];
}

export interface DuplicateSlugConflict {
  slug: string;
  currentTenantId: string;
  incomingTenantId: string;
}

export interface ConflictAnalysisResult {
  hasConflicts: boolean;
  localOnlyCount: number;
  newIncomingCount: number;
  identicalCount: number;
  conflictingTenants: TenantConflictDetail[];
  duplicateSlugConflicts: DuplicateSlugConflict[];
}

export interface BookingConflictItem {
  key: string;
  kind: 'id_conflict' | 'slot_overlap';
  existingBooking: Booking;
  incomingBooking: Booking;
  tenantId: string;
  date: string;
  time: string;
  reason: string;
}

export type ConflictResolutionChoice = 'keep_current' | 'use_imported';
export type BookingConflictChoice = 'keep_current' | 'use_imported' | 'skip_incoming';

export interface SafeMergeOptions {
  tenantResolutions: Record<string, ConflictResolutionChoice>;
  bookingResolutions: Record<string, BookingConflictChoice>;
  excludeDemoTenants?: boolean;
  includeBookings?: boolean;
  includeSettings?: boolean;
}

export interface SafeMergeResult {
  mergedState: PlatformState;
  addedTenants: number;
  updatedTenants: number;
  keptCurrentTenants: number;
  addedBookings: number;
  updatedBookings: number;
  skippedConflictingBookings: number;
  excludedDemoCount: number;
}

export interface CloudRestoreOptions {
  excludeDemoTenants?: boolean;
  selectedTenantIds?: string[];
  includeBookings?: boolean;
  includeSettings?: boolean;
  overwriteTenantIds?: string[];
  overwriteBookingIds?: string[];
  rollbackOnFailure?: boolean;
}

export interface CloudRestoreItemLog {
  path: string;
  action: 'created' | 'updated' | 'skipped_existing' | 'failed' | 'rolled_back';
  detail?: string;
}

export interface CloudRestoreReport {
  ok: boolean;
  createdTenants: number;
  updatedTenants: number;
  skippedTenants: number;
  createdBookings: number;
  updatedBookings: number;
  skippedBookings: number;
  excludedDemoTenants: number;
  failedCount: number;
  rolledBack: boolean;
  rollbackCount: number;
  logs: CloudRestoreItemLog[];
  error?: string;
}

/**
 * Pluggable persistence adapter so cloud restore & rollback can be tested
 * deterministically on isolated test stores without touching real production data.
 */
export interface CloudRestoreAdapter {
  getDocument: (path: string) => Promise<Record<string, unknown> | null>;
  setDocument: (path: string, data: Record<string, unknown>) => Promise<void>;
  deleteDocument: (path: string) => Promise<void>;
}

const SENSITIVE_KEYS = new Set([
  'ownerPassword',
  'password',
  'secret',
  'apiKey',
  'privateKey',
  'accessToken',
  'refreshToken',
  'idToken',
]);

function stripSensitiveDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripSensitiveDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(k) || v === undefined) continue;
      out[k] = stripSensitiveDeep(v);
    }
    return out as T;
  }
  return value;
}

/**
 * Deterministic 64-bit FNV-1a hex digest for synchronous JSON backup integrity verification.
 */
export function computeBackupChecksum(data: unknown): string {
  const str = JSON.stringify(data);
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < str.length; i += 1) {
    const c = str.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= c ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `fnv-${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export function sanitizeStateForBackup(state: PlatformState): PlatformState {
  const sanitized = stripSensitiveDeep(state);
  return {
    tenants: Array.isArray(sanitized.tenants) ? sanitized.tenants : [],
    bookings: Array.isArray(sanitized.bookings) ? sanitized.bookings : [],
    plans: Array.isArray(sanitized.plans) ? sanitized.plans : [],
    modules: Array.isArray(sanitized.modules) ? sanitized.modules : [],
    renewalRequests: Array.isArray(sanitized.renewalRequests) ? sanitized.renewalRequests : [],
    invoices: Array.isArray(sanitized.invoices) ? sanitized.invoices : [],
    supportTickets: Array.isArray(sanitized.supportTickets) ? sanitized.supportTickets : [],
    auditLogs: Array.isArray(sanitized.auditLogs) ? sanitized.auditLogs : [],
    settings: sanitized.settings,
  };
}

export function isDemoTenantRecord(tenant: { id: string; ownerUid?: string; ownerEmail?: string }): boolean {
  const id = tenant.id || '';
  const uid = tenant.ownerUid || '';
  const email = (tenant.ownerEmail || '').toLowerCase();
  return (
    id.startsWith('tenant-sig-') ||
    id.startsWith('demo-') ||
    id.startsWith('tenant-preset-') ||
    uid.startsWith('uid-demo-') ||
    uid.startsWith('uid-sig-') ||
    email.endsWith('@demo.local')
  );
}

export function filterDemoTenants<
  T extends { id: string; ownerUid?: string; ownerEmail?: string; category?: string }
>(tenants: T[]): {
  realTenants: T[];
  demoTenants: T[];
} {
  const realTenants: T[] = [];
  const demoTenants: T[] = [];

  for (const t of tenants) {
    if (isDemoTenantRecord(t)) {
      demoTenants.push(t);
    } else {
      realTenants.push(t);
    }
  }
  return { realTenants, demoTenants };
}

export function buildLocalBackupEnvelope(state: PlatformState): BackupEnvelope {
  const cleanData = sanitizeStateForBackup(state);
  const { realTenants, demoTenants } = filterDemoTenants(cleanData.tenants);
  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    source: 'local_storage',
    sourceLabel: 'نسخة محلية (المتصفح — Local Cache)',
    exportedAt: new Date().toISOString(),
    projectId: FIREBASE_PROJECT_ID,
    databaseId: FIRESTORE_DATABASE_ID,
    integrityHash: computeBackupChecksum(cleanData),
    counts: {
      tenants: cleanData.tenants.length,
      realTenants: realTenants.length,
      demoTenants: demoTenants.length,
      bookings: cleanData.bookings.length,
      invoices: cleanData.invoices.length,
      renewalRequests: cleanData.renewalRequests.length,
      supportTickets: cleanData.supportTickets.length,
      auditLogs: cleanData.auditLogs.length,
    },
    data: cleanData,
  };
}

function formatTsDate(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString().slice(0, 10);
  if (typeof val === 'string') return val;
  return new Date().toISOString().slice(0, 10);
}

function formatTsDateTime(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString().replace('T', ' ').slice(0, 16);
  if (typeof val === 'string') return val;
  return new Date().toISOString().replace('T', ' ').slice(0, 16);
}

export interface CloudBackupReader {
  getDocData: (path: string) => Promise<Record<string, unknown> | null>;
  listCollection: (path: string) => Promise<Array<{ id: string; data: Record<string, unknown> }>>;
}

function createDefaultFirestoreReader(): CloudBackupReader {
  return {
    async getDocData(path: string) {
      const segments = path.split('/').filter(Boolean);
      const snap = await getDoc(doc(db, segments[0], ...segments.slice(1)));
      return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
    },
    async listCollection(path: string) {
      const segments = path.split('/').filter(Boolean);
      const snap = await getDocs(collection(db, segments[0], ...segments.slice(1)));
      return snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
    },
  };
}

/**
 * Fetches a REAL cloud backup directly from Firestore database
 * `ai-studio-websaaspro-a5bfc592-f9c4-47f5-8315-103294b3ea8b` (never localStorage, never `(default)`).
 */
export async function fetchCloudFirestoreBackupSnapshot(
  fallbackSettings: PlatformSettings,
  fallbackPlans: SaaSPlan[] = [],
  fallbackModules: PlatformModule[] = [],
  customReader?: CloudBackupReader
): Promise<BackupEnvelope> {
  const reader = customReader || createDefaultFirestoreReader();
  const tenants: Tenant[] = [];
  const bookings: Booking[] = [];
  const invoices: InvoiceRecord[] = [];
  const renewalRequests: RenewalRequest[] = [];
  const supportTickets: SupportTicket[] = [];
  const auditLogs: AuditLogEntry[] = [];
  let settings: PlatformSettings = { ...fallbackSettings };
  let plans: SaaSPlan[] = [...fallbackPlans];
  let modules: PlatformModule[] = [...fallbackModules];

  // 1. Platform Config
  const rawConfig = await reader.getDocData('platformConfig/public');
  if (rawConfig) {
    settings = {
      ...settings,
      platformName: String(rawConfig.platformName || settings.platformName),
      parentBrandName:
        typeof rawConfig.parentBrandName === 'string'
          ? rawConfig.parentBrandName
          : settings.parentBrandName,
      mainStoreUrl:
        typeof rawConfig.mainStoreUrl === 'string' ? rawConfig.mainStoreUrl : settings.mainStoreUrl,
      supportWhatsapp:
        typeof rawConfig.supportWhatsapp === 'string'
          ? rawConfig.supportWhatsapp
          : settings.supportWhatsapp,
      currencyDefault: rawConfig.currencyDefault === 'USD' ? 'USD' : 'TRY',
      usdToTryRate: Number(rawConfig.usdToTryRate) || settings.usdToTryRate,
      trialEnabled:
        typeof rawConfig.trialEnabled === 'boolean' ? rawConfig.trialEnabled : settings.trialEnabled,
      defaultTrialDays: Number(rawConfig.defaultTrialDays) || settings.defaultTrialDays,
      seoTitle: typeof rawConfig.seoTitle === 'string' ? rawConfig.seoTitle : settings.seoTitle,
      seoDescription:
        typeof rawConfig.seoDescription === 'string'
          ? rawConfig.seoDescription
          : settings.seoDescription,
      seoKeywords:
        typeof rawConfig.seoKeywords === 'string' ? rawConfig.seoKeywords : settings.seoKeywords,
    };
    if (Array.isArray(rawConfig.plans)) plans = rawConfig.plans as SaaSPlan[];
    if (Array.isArray(rawConfig.modules)) modules = rawConfig.modules as PlatformModule[];
  }

  // 2. Private tenant email map (Super Admin / Owner authorized only)
  const emailByTenantId = new Map<string, string>();
  try {
    const privDocs = await reader.listCollection('tenantPrivate');
    for (const pDoc of privDocs) {
      const ownerEmail = pDoc.data.ownerEmail;
      if (typeof ownerEmail === 'string' && ownerEmail) emailByTenantId.set(pDoc.id, ownerEmail);
    }
  } catch {
    // Non-fatal if tenantPrivate is empty or caller lacks list access
  }

  // 3. Tenants & per-tenant Bookings subcollection
  const tenantDocs = await reader.listCollection('tenants');
  for (const tDoc of tenantDocs) {
    const tenantObj = stripSensitiveDeep({
      ...tDoc.data,
      id: tDoc.id,
      ownerEmail: emailByTenantId.get(tDoc.id) || '',
    }) as unknown as Tenant;
    tenants.push(tenantObj);

    try {
      const bDocs = await reader.listCollection(`tenants/${tDoc.id}/bookings`);
      for (const bDoc of bDocs) {
        bookings.push({
          ...(bDoc.data as unknown as Booking),
          id: bDoc.id,
          tenantId: tDoc.id,
          createdAt: formatTsDateTime(bDoc.data.createdAt),
        });
      }
    } catch {
      // Skip if subcollection inaccessible
    }
  }

  // 4. Invoices
  try {
    const invDocs = await reader.listCollection('invoices');
    for (const d of invDocs) {
      invoices.push({
        ...(d.data as unknown as InvoiceRecord),
        id: d.id,
        issuedAt: formatTsDate(d.data.issuedAt),
      });
    }
  } catch {
    // Optional if not yet created
  }

  // 5. Renewal Requests
  try {
    const renDocs = await reader.listCollection('renewalRequests');
    for (const d of renDocs) {
      renewalRequests.push({
        ...(d.data as unknown as RenewalRequest),
        id: d.id,
        createdAt: formatTsDateTime(d.data.createdAt),
      });
    }
  } catch {
    // Optional
  }

  // 6. Support Tickets
  try {
    const ticketDocs = await reader.listCollection('supportTickets');
    for (const d of ticketDocs) {
      supportTickets.push({
        ...(d.data as unknown as SupportTicket),
        id: d.id,
        createdAt: formatTsDateTime(d.data.createdAt),
      });
    }
  } catch {
    // Optional
  }

  // 7. Audit Logs
  try {
    const auditDocs = await reader.listCollection('auditLogs');
    for (const d of auditDocs) {
      auditLogs.push({
        id: d.id,
        timestamp: formatTsDateTime(d.data.createdAt),
        actor: String(d.data.actor || 'Master'),
        action: String(d.data.action || ''),
        target: String(d.data.target || ''),
        details: String(d.data.details || ''),
        severity:
          d.data.severity === 'success' || d.data.severity === 'warning' ? d.data.severity : 'info',
      });
    }
  } catch {
    // Optional
  }

  const cleanData = sanitizeStateForBackup({
    tenants,
    bookings,
    plans,
    modules,
    renewalRequests,
    invoices,
    supportTickets,
    auditLogs,
    settings,
  });
  const { realTenants, demoTenants } = filterDemoTenants(cleanData.tenants);

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    source: 'firestore_cloud',
    sourceLabel: 'نسخة سحابية مباشرة (Firestore Cloud)',
    exportedAt: new Date().toISOString(),
    projectId: FIREBASE_PROJECT_ID,
    databaseId: FIRESTORE_DATABASE_ID,
    integrityHash: computeBackupChecksum(cleanData),
    counts: {
      tenants: cleanData.tenants.length,
      realTenants: realTenants.length,
      demoTenants: demoTenants.length,
      bookings: cleanData.bookings.length,
      invoices: cleanData.invoices.length,
      renewalRequests: cleanData.renewalRequests.length,
      supportTickets: cleanData.supportTickets.length,
      auditLogs: cleanData.auditLogs.length,
    },
    data: cleanData,
  };
}

export function validateBackupEnvelope(
  rawJsonText: string
): { ok: true; envelope: BackupEnvelope; integrityVerified: boolean } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch {
    return {
      ok: false,
      error: 'ملف JSON تالف أو غير صالح — تعذّر قراءة البنية.',
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'محتوى الملف ليس كائن JSON صالحاً.' };
  }

  const obj = parsed as Record<string, unknown>;

  // Support both new BackupEnvelope format (`{ schemaVersion, data: PlatformState }`)
  // and legacy flat PlatformState JSON exports
  const isWrapped = Boolean(obj.data && typeof obj.data === 'object');
  const rawState = (isWrapped ? obj.data : obj) as Partial<PlatformState>;

  if (
    !Array.isArray(rawState.tenants) ||
    !Array.isArray(rawState.plans) ||
    !rawState.settings ||
    typeof rawState.settings !== 'object'
  ) {
    return {
      ok: false,
      error: 'ملف النسخة الاحتياطية ناقص — يجب أن يحتوي على tenants و plans و settings صالحة.',
    };
  }

  // Validate tenant & booking minimal integrity
  for (const t of rawState.tenants) {
    if (!t || typeof t.id !== 'string' || !t.id.trim() || typeof t.name !== 'string') {
      return {
        ok: false,
        error: 'أحد سجلات المواقع داخل الملف يفتقد المعرّف (id) أو الاسم (name).',
      };
    }
  }

  const rawBookings = Array.isArray(rawState.bookings) ? rawState.bookings : [];
  for (const b of rawBookings) {
    if (!b || typeof b.id !== 'string' || typeof b.tenantId !== 'string' || typeof b.date !== 'string') {
      return {
        ok: false,
        error: 'أحد سجلات الحجوزات داخل الملف غير مكتمل (ينقصه id أو tenantId أو date).',
      };
    }
  }

  // Check integrity hash if wrapped
  let integrityVerified = false;
  if (isWrapped && typeof obj.integrityHash === 'string' && obj.integrityHash.startsWith('fnv-')) {
    const recomputed = computeBackupChecksum(rawState);
    if (recomputed !== obj.integrityHash) {
      return {
        ok: false,
        error: 'فشل فحص سلامة الملف (Integrity Checksum Mismatch) — تم تعديل الملف يدوياً أو تعرض للتلف.',
      };
    }
    integrityVerified = true;
  }

  const cleanData = sanitizeStateForBackup({
    tenants: rawState.tenants,
    bookings: rawBookings,
    plans: rawState.plans,
    modules: Array.isArray(rawState.modules) ? rawState.modules : [],
    renewalRequests: Array.isArray(rawState.renewalRequests) ? rawState.renewalRequests : [],
    invoices: Array.isArray(rawState.invoices) ? rawState.invoices : [],
    supportTickets: Array.isArray(rawState.supportTickets) ? rawState.supportTickets : [],
    auditLogs: Array.isArray(rawState.auditLogs) ? rawState.auditLogs : [],
    settings: rawState.settings,
  });

  const { realTenants, demoTenants } = filterDemoTenants(cleanData.tenants);
  const source: BackupSource = obj.source === 'firestore_cloud' ? 'firestore_cloud' : 'local_storage';

  return {
    ok: true,
    integrityVerified,
    envelope: {
      schemaVersion: typeof obj.schemaVersion === 'string' ? obj.schemaVersion : '1.0.0-legacy',
      source,
      sourceLabel:
        source === 'firestore_cloud'
          ? 'نسخة سحابية مباشرة (Firestore Cloud)'
          : 'نسخة محلية (Local State)',
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : 'غير محدد (إصدار قديم)',
      projectId: typeof obj.projectId === 'string' ? obj.projectId : FIREBASE_PROJECT_ID,
      databaseId: typeof obj.databaseId === 'string' ? obj.databaseId : FIRESTORE_DATABASE_ID,
      integrityHash:
        typeof obj.integrityHash === 'string' ? obj.integrityHash : computeBackupChecksum(cleanData),
      counts: {
        tenants: cleanData.tenants.length,
        realTenants: realTenants.length,
        demoTenants: demoTenants.length,
        bookings: cleanData.bookings.length,
        invoices: cleanData.invoices.length,
        renewalRequests: cleanData.renewalRequests.length,
        supportTickets: cleanData.supportTickets.length,
        auditLogs: cleanData.auditLogs.length,
      },
      data: cleanData,
    },
  };
}

export function analyzeTenantConflicts(
  currentTenants: Tenant[],
  incomingTenants: Tenant[]
): ConflictAnalysisResult {
  const currentMap = new Map(currentTenants.map((t) => [t.id, t]));
  const currentSlugMap = new Map(currentTenants.map((t) => [t.slug.toLowerCase(), t]));
  const incomingMap = new Map(incomingTenants.map((t) => [t.id, t]));

  let localOnlyCount = 0;
  let newIncomingCount = 0;
  let identicalCount = 0;
  const conflictingTenants: TenantConflictDetail[] = [];
  const duplicateSlugConflicts: DuplicateSlugConflict[] = [];

  for (const id of currentMap.keys()) {
    if (!incomingMap.has(id)) {
      localOnlyCount += 1;
    }
  }

  for (const [id, inc] of incomingMap.entries()) {
    const cur = currentMap.get(id);
    if (!cur) {
      newIncomingCount += 1;
      const slugMatch = currentSlugMap.get((inc.slug || '').toLowerCase());
      if (slugMatch && slugMatch.id !== inc.id) {
        duplicateSlugConflicts.push({
          slug: inc.slug,
          currentTenantId: slugMatch.id,
          incomingTenantId: inc.id,
        });
      }
      continue;
    }

    const changedFields: string[] = [];
    if (cur.name !== inc.name) changedFields.push('الاسم');
    if (cur.slug !== inc.slug) changedFields.push('الرابط (slug)');
    if (cur.planId !== inc.planId) changedFields.push('الباقة');
    if (cur.subscriptionStatus !== inc.subscriptionStatus) changedFields.push('حالة الاشتراك');
    if (cur.subscriptionEnd !== inc.subscriptionEnd) changedFields.push('تاريخ الانتهاء');
    if ((cur.services?.length || 0) !== (inc.services?.length || 0)) changedFields.push('عدد الخدمات');
    if ((cur.ownerEmail || '').toLowerCase() !== (inc.ownerEmail || '').toLowerCase()) {
      changedFields.push('بريد المالك');
    }
    if (cur.whatsapp !== inc.whatsapp || cur.phone !== inc.phone) changedFields.push('الهاتف/واتساب');

    if (changedFields.length > 0) {
      conflictingTenants.push({
        id,
        current: cur,
        incoming: inc,
        changedFields,
      });
    } else {
      identicalCount += 1;
    }
  }

  return {
    hasConflicts: conflictingTenants.length > 0 || duplicateSlugConflicts.length > 0,
    localOnlyCount,
    newIncomingCount,
    identicalCount,
    conflictingTenants,
    duplicateSlugConflicts,
  };
}

function parseTimeToMinutes(timeStr: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec((timeStr || '').trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

function rangesOverlap(startA: number, durA: number, startB: number, durB: number): boolean {
  const endA = startA + Math.max(15, durA || 30);
  const endB = startB + Math.max(15, durB || 30);
  return startA < endB && startB < endA;
}

/**
 * Full booking conflict detector:
 * Checks tenantId, serviceId, staffMemberId, date, time, serviceDuration overlap, and status.
 */
export function detectBookingConflicts(
  existingBookings: Booking[],
  incomingBookings: Booking[]
): BookingConflictItem[] {
  const conflicts: BookingConflictItem[] = [];
  const existingById = new Map(existingBookings.map((b) => [b.id, b]));

  for (const inc of incomingBookings) {
    // 1. Same booking ID conflict check
    const sameId = existingById.get(inc.id);
    if (sameId) {
      const differs =
        sameId.tenantId !== inc.tenantId ||
        sameId.serviceId !== inc.serviceId ||
        sameId.staffMemberId !== inc.staffMemberId ||
        sameId.date !== inc.date ||
        sameId.time !== inc.time ||
        sameId.serviceDuration !== inc.serviceDuration ||
        sameId.status !== inc.status ||
        sameId.customerName !== inc.customerName;

      if (differs) {
        conflicts.push({
          key: `id:${inc.id}`,
          kind: 'id_conflict',
          existingBooking: sameId,
          incomingBooking: inc,
          tenantId: inc.tenantId,
          date: inc.date,
          time: inc.time,
          reason: `تعارض في نفس معرّف الحجز (${inc.referenceCode || inc.id}): الحالة/الوقت/الخدمة مختلفة بين الحالي والمستورد.`,
        });
      }
      continue;
    }

    // 2. Active time-slot & duration overlap check (ignoring cancelled bookings)
    if (inc.status === 'cancelled') continue;
    const incStart = parseTimeToMinutes(inc.time);
    if (incStart === null) continue;

    for (const ex of existingBookings) {
      if (ex.id === inc.id) continue;
      if (ex.status === 'cancelled') continue;
      if (ex.tenantId !== inc.tenantId) continue;
      if (ex.date !== inc.date) continue;

      // If both specify DIFFERENT staff members, they can run in parallel safely
      if (
        ex.staffMemberId &&
        inc.staffMemberId &&
        ex.staffMemberId !== inc.staffMemberId
      ) {
        continue;
      }

      const exStart = parseTimeToMinutes(ex.time);
      if (exStart === null) continue;

      if (rangesOverlap(exStart, ex.serviceDuration, incStart, inc.serviceDuration)) {
        const staffNote =
          ex.staffMemberName || inc.staffMemberName
            ? ` · المختص: ${inc.staffMemberName || ex.staffMemberName}`
            : '';
        conflicts.push({
          key: `slot:${inc.id}:${ex.id}`,
          kind: 'slot_overlap',
          existingBooking: ex,
          incomingBooking: inc,
          tenantId: inc.tenantId,
          date: inc.date,
          time: inc.time,
          reason: `تداخل وقت/مدة بتاريخ ${inc.date}: الحالي (${ex.time} لمدة ${ex.serviceDuration || 30}د — ${ex.serviceTitle}) يتعارض مع المستورد (${inc.time} لمدة ${inc.serviceDuration || 30}د — ${inc.serviceTitle})${staffNote}`,
        });
        break;
      }
    }
  }

  return conflicts;
}

/**
 * Safe Merge: NEVER auto-overwrites same-ID records or conflicting bookings.
 * Unresolved conflicts default strictly to `keep_current` / `skip_incoming`.
 */
export function applySafeMerge(
  currentState: PlatformState,
  incomingState: PlatformState,
  options: SafeMergeOptions
): SafeMergeResult {
  const {
    tenantResolutions,
    bookingResolutions,
    excludeDemoTenants = false,
    includeBookings = true,
    includeSettings = false,
  } = options;

  const { realTenants, demoTenants } = filterDemoTenants(incomingState.tenants);
  const candidateTenants = excludeDemoTenants ? realTenants : incomingState.tenants;
  const excludedDemoCount = excludeDemoTenants ? demoTenants.length : 0;

  const mergedTenantsMap = new Map(currentState.tenants.map((t) => [t.id, t]));
  let addedTenants = 0;
  let updatedTenants = 0;
  let keptCurrentTenants = 0;

  for (const incTenant of candidateTenants) {
    const existing = mergedTenantsMap.get(incTenant.id);
    if (!existing) {
      mergedTenantsMap.set(incTenant.id, incTenant);
      addedTenants += 1;
    } else {
      const choice = tenantResolutions[incTenant.id] || 'keep_current';
      if (choice === 'use_imported') {
        mergedTenantsMap.set(incTenant.id, incTenant);
        updatedTenants += 1;
      } else {
        keptCurrentTenants += 1;
      }
    }
  }

  const mergedBookingsMap = new Map(currentState.bookings.map((b) => [b.id, b]));
  let addedBookings = 0;
  let updatedBookings = 0;
  let skippedConflictingBookings = 0;

  if (includeBookings) {
    const allowedTenantIds = new Set(mergedTenantsMap.keys());
    const incomingBookings = (incomingState.bookings || []).filter(
      (b) => !excludeDemoTenants || allowedTenantIds.has(b.tenantId)
    );
    const conflicts = detectBookingConflicts(currentState.bookings, incomingBookings);
    const conflictByIncomingId = new Map(conflicts.map((c) => [c.incomingBooking.id, c]));

    for (const incBooking of incomingBookings) {
      const conflict = conflictByIncomingId.get(incBooking.id);
      if (conflict) {
        const choice =
          bookingResolutions[conflict.key] ||
          bookingResolutions[incBooking.id] ||
          'keep_current';
        if (choice === 'use_imported') {
          mergedBookingsMap.set(incBooking.id, incBooking);
          updatedBookings += 1;
        } else {
          skippedConflictingBookings += 1;
        }
        continue;
      }

      if (!mergedBookingsMap.has(incBooking.id)) {
        mergedBookingsMap.set(incBooking.id, incBooking);
        addedBookings += 1;
      }
    }
  }

  // Merge non-destructive auxiliary arrays by ID (never deleting existing entries)
  const mergeById = <T extends { id: string }>(cur: T[] = [], inc: T[] = []): T[] => {
    const map = new Map(cur.map((item) => [item.id, item]));
    for (const item of inc) {
      if (!map.has(item.id)) map.set(item.id, item);
    }
    return Array.from(map.values());
  };

  return {
    mergedState: {
      ...currentState,
      tenants: Array.from(mergedTenantsMap.values()),
      bookings: Array.from(mergedBookingsMap.values()),
      invoices: mergeById(currentState.invoices, incomingState.invoices),
      renewalRequests: mergeById(currentState.renewalRequests, incomingState.renewalRequests),
      supportTickets: mergeById(currentState.supportTickets, incomingState.supportTickets),
      auditLogs: mergeById(currentState.auditLogs, incomingState.auditLogs),
      settings: includeSettings ? incomingState.settings : currentState.settings,
      plans: includeSettings && incomingState.plans.length > 0 ? incomingState.plans : currentState.plans,
      modules:
        includeSettings && incomingState.modules.length > 0
          ? incomingState.modules
          : currentState.modules,
    },
    addedTenants,
    updatedTenants,
    keptCurrentTenants,
    addedBookings,
    updatedBookings,
    skippedConflictingBookings,
    excludedDemoCount,
  };
}

const PLATFORM_CONFIG_ALLOWED_KEYS = new Set([
  'platformName', 'parentBrandName', 'mainStoreUrl', 'supportWhatsapp',
  'currencyDefault', 'usdToTryRate', 'trialEnabled', 'defaultTrialDays',
  'cloudinaryCloudName', 'cloudinaryUploadPreset', 'cloudinaryRootFolder',
  'seoTitle', 'seoDescription', 'seoKeywords',
  'hiddenPresetIds', 'featuredTenantIds', 'plans', 'modules',
]);

const TENANT_ALLOWED_KEYS = new Set([
  'id', 'slug', 'ownerUid', 'customDomain',
  'name', 'nameTR', 'nameEN',
  'tagline', 'taglineTR', 'taglineEN',
  'category', 'description', 'descriptionTR', 'descriptionEN',
  'seoTitle', 'seoDescription', 'seoKeywords',
  'ga4MeasurementId', 'metaPixelId', 'tiktokPixelId',
  'promoBannerEnabled', 'promoBannerText', 'promoBannerBg', 'promoBannerLink', 'promoBannerExpiresAt',
  'visitInsights',
  'city', 'address', 'phone', 'whatsapp',
  'socialUrl', 'socialLinks', 'coverImage', 'logoInitials',
  'templateId', 'theme', 'fontFamily', 'accentColor', 'backgroundColor',
  'defaultLanguage', 'turkishEnabled', 'englishEnabled',
  'reviewsEnabled', 'staffBookingEnabled', 'menuCatalogEnabled', 'offersFaqEnabled',
  'planId', 'permissions', 'subscriptionStatus', 'subscriptionEnd',
  'createdAt', 'visitCount',
  'services', 'gallery', 'reviews', 'staffMembers',
  'catalogItems', 'offers', 'faqs', 'schedule',
  'customHtml', 'useCustomHtml',
]);

const BOOKING_ALLOWED_KEYS = new Set([
  'id', 'tenantId', 'referenceCode', 'serviceId', 'serviceTitle',
  'serviceDuration', 'staffMemberId', 'staffMemberName', 'visitType',
  'priceTRY', 'priceUSD', 'date', 'time', 'customerName', 'customerPhone',
  'notes', 'status', 'source',
]);

function pickAllowedKeys(
  raw: Record<string, unknown>,
  allowed: Set<string>
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (allowed.has(k) && v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

function createDefaultFirestoreAdapter(): CloudRestoreAdapter {
  return {
    async getDocument(path: string) {
      const segments = path.split('/').filter(Boolean);
      const ref = doc(db, segments[0], ...segments.slice(1));
      const snap = await getDoc(ref);
      return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
    },
    async setDocument(path: string, data: Record<string, unknown>) {
      const segments = path.split('/').filter(Boolean);
      const ref = doc(db, segments[0], ...segments.slice(1));
      await setDoc(ref, data);
    },
    async deleteDocument(path: string) {
      const segments = path.split('/').filter(Boolean);
      const ref = doc(db, segments[0], ...segments.slice(1));
      await deleteDoc(ref);
    },
  };
}

/**
 * Safe Cloud Restore directly to Firestore (`ai-studio-websaaspro-a5bfc592-f9c4-47f5-8315-103294b3ea8b`):
 * - Checks document existence before writing (`getDocument`) — NEVER overwrites existing docs automatically.
 * - Strictly whitelists document fields to match `firestore.rules` without modifying rules.
 * - Supports partial restore (`selectedTenantIds`, `excludeDemoTenants`, `includeBookings`, `includeSettings`).
 * - Tracks every created/modified doc so if any write fails, automatic rollback restores previous cloud state.
 */
export async function restoreSnapshotToFirestore(
  envelope: BackupEnvelope,
  user: User | null,
  options: CloudRestoreOptions = {},
  customAdapter?: CloudRestoreAdapter
): Promise<CloudRestoreReport> {
  if (!customAdapter && !isSuperAdminUser(user)) {
    return {
      ok: false,
      createdTenants: 0,
      updatedTenants: 0,
      skippedTenants: 0,
      createdBookings: 0,
      updatedBookings: 0,
      skippedBookings: 0,
      excludedDemoTenants: 0,
      failedCount: 1,
      rolledBack: false,
      rollbackCount: 0,
      logs: [],
      error: 'الاستعادة السحابية متاحة لحساب المدير العام (Super Admin) الموثّق فقط.',
    };
  }

  const adapter = customAdapter || createDefaultFirestoreAdapter();
  const makeTimestamp = () => (customAdapter ? new Date().toISOString() : serverTimestamp());
  const {
    excludeDemoTenants = true,
    selectedTenantIds,
    includeBookings = true,
    includeSettings = false,
    overwriteTenantIds = [],
    overwriteBookingIds = [],
    rollbackOnFailure = true,
  } = options;

  const overwriteTenantSet = new Set(overwriteTenantIds);
  const overwriteBookingSet = new Set(overwriteBookingIds);
  const selectedSet = selectedTenantIds ? new Set(selectedTenantIds) : null;

  const { realTenants, demoTenants } = filterDemoTenants(envelope.data.tenants);
  let targetTenants = excludeDemoTenants ? realTenants : envelope.data.tenants;
  const excludedDemoTenants = excludeDemoTenants ? demoTenants.length : 0;

  if (selectedSet) {
    targetTenants = targetTenants.filter((t) => selectedSet.has(t.id));
  }

  const logs: CloudRestoreItemLog[] = [];
  const createdPaths: string[] = [];
  const overwrittenSnapshots: Array<{ path: string; previousData: Record<string, unknown> }> = [];

  let createdTenants = 0;
  let updatedTenants = 0;
  let skippedTenants = 0;
  let createdBookings = 0;
  let updatedBookings = 0;
  let skippedBookings = 0;
  let failedCount = 0;

  const performRollback = async (): Promise<number> => {
    let count = 0;
    for (const p of [...createdPaths].reverse()) {
      try {
        await adapter.deleteDocument(p);
        logs.push({ path: p, action: 'rolled_back', detail: 'حذف وثيقة أُنشئت قبل الفشل' });
        count += 1;
      } catch {
        // Continue rolling back remaining entries
      }
    }
    for (const prev of [...overwrittenSnapshots].reverse()) {
      try {
        const restoreData = { ...prev.previousData };
        if ('updatedAt' in restoreData) {
          restoreData.updatedAt = makeTimestamp();
        }
        await adapter.setDocument(prev.path, restoreData);
        logs.push({ path: prev.path, action: 'rolled_back', detail: 'استعادة النسخة السابقة قبل التعديل' });
        count += 1;
      } catch {
        // Continue rolling back remaining entries
      }
    }
    return count;
  };

  try {
    // 1. Optional platform settings restore (strictly opt-in)
    if (includeSettings && envelope.data.settings) {
      const cfgPath = 'platformConfig/public';
      const existingCfg = await adapter.getDocument(cfgPath);
      if (existingCfg && !overwriteTenantSet.has('__platformConfig__')) {
        logs.push({ path: cfgPath, action: 'skipped_existing', detail: 'موجود مسبقاً — لم يُستبدل تلقائياً' });
      } else {
        if (existingCfg) overwrittenSnapshots.push({ path: cfgPath, previousData: existingCfg });
        else createdPaths.push(cfgPath);

        const cfgPayload = pickAllowedKeys(
          stripSensitiveDeep({
            ...envelope.data.settings,
            plans: envelope.data.plans,
            modules: envelope.data.modules,
          }) as unknown as Record<string, unknown>,
          PLATFORM_CONFIG_ALLOWED_KEYS
        );
        cfgPayload.updatedAt = makeTimestamp();

        await adapter.setDocument(cfgPath, cfgPayload);
        logs.push({ path: cfgPath, action: existingCfg ? 'updated' : 'created' });
      }
    }

    // 2. Restore selected tenants safely (no silent overwrite)
    const restoredTenantIds = new Set<string>();
    for (const tenant of targetTenants) {
      const safeId = tenant.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
      const tPath = `tenants/${safeId}`;
      const existingDoc = await adapter.getDocument(tPath);

      if (existingDoc && !overwriteTenantSet.has(tenant.id)) {
        skippedTenants += 1;
        restoredTenantIds.add(tenant.id);
        logs.push({
          path: tPath,
          action: 'skipped_existing',
          detail: 'الموقع موجود في Firestore — تم تخطيه منعاً للاستبدال التلقائي',
        });
        continue;
      }

      const rawClean = stripSensitiveDeep({
        ...tenant,
        id: safeId,
      }) as unknown as Record<string, unknown>;
      const payload = pickAllowedKeys(rawClean, TENANT_ALLOWED_KEYS);
      payload.updatedAt = makeTimestamp();

      if (existingDoc) {
        overwrittenSnapshots.push({ path: tPath, previousData: existingDoc });
      } else {
        createdPaths.push(tPath);
      }

      await adapter.setDocument(tPath, payload);
      restoredTenantIds.add(tenant.id);
      if (existingDoc) {
        updatedTenants += 1;
        logs.push({ path: tPath, action: 'updated', detail: 'تحديث بموافقة صريحة' });
      } else {
        createdTenants += 1;
        logs.push({ path: tPath, action: 'created' });
      }

      // Restore isolated tenantPrivate doc if ownerEmail is present (strictly respecting no silent overwrite)
      if (tenant.ownerEmail && tenant.ownerEmail.trim().length >= 3) {
        const privPath = `tenantPrivate/${safeId}`;
        const existingPriv = await adapter.getDocument(privPath);
        if (!existingPriv || overwriteTenantSet.has(tenant.id)) {
          if (existingPriv) {
            overwrittenSnapshots.push({ path: privPath, previousData: existingPriv });
          } else {
            createdPaths.push(privPath);
          }
          const privPayload: Record<string, unknown> = {
            tenantId: safeId,
            ownerEmail: tenant.ownerEmail.trim(),
            updatedAt: makeTimestamp(),
          };
          if (tenant.ownerUid) {
            privPayload.ownerUid = tenant.ownerUid;
          }
          await adapter.setDocument(privPath, privPayload);
        }
      }
    }

    // 3. Restore bookings belonging to target tenants (no silent overwrite)
    if (includeBookings) {
      const targetBookings = (envelope.data.bookings || []).filter((b) =>
        restoredTenantIds.has(b.tenantId)
      );
      for (const booking of targetBookings) {
        const safeTenantId = booking.tenantId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
        const safeBookingId = booking.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
        const bPath = `tenants/${safeTenantId}/bookings/${safeBookingId}`;
        const existingDoc = await adapter.getDocument(bPath);

        if (existingDoc && !overwriteBookingSet.has(booking.id)) {
          skippedBookings += 1;
          logs.push({
            path: bPath,
            action: 'skipped_existing',
            detail: 'الحجز موجود مسبقاً في Firestore — تم تخطيه بأمان',
          });
          continue;
        }

        if (existingDoc) {
          overwrittenSnapshots.push({ path: bPath, previousData: existingDoc });
        } else {
          createdPaths.push(bPath);
        }

        const rawSource = (booking as unknown as { source?: string }).source;
        const rawBookingClean = stripSensitiveDeep({
          ...booking,
          id: safeBookingId,
          tenantId: safeTenantId,
          source: rawSource === 'online' ? 'online' : 'manual',
        }) as unknown as Record<string, unknown>;
        const bookingPayload = pickAllowedKeys(rawBookingClean, BOOKING_ALLOWED_KEYS);
        bookingPayload.createdAt = existingDoc?.createdAt ?? makeTimestamp();

        await adapter.setDocument(bPath, bookingPayload);

        if (existingDoc) {
          updatedBookings += 1;
          logs.push({ path: bPath, action: 'updated', detail: 'تحديث بموافقة صريحة' });
        } else {
          createdBookings += 1;
          logs.push({ path: bPath, action: 'created' });
        }
      }
    }

    return {
      ok: true,
      createdTenants,
      updatedTenants,
      skippedTenants,
      createdBookings,
      updatedBookings,
      skippedBookings,
      excludedDemoTenants,
      failedCount,
      rolledBack: false,
      rollbackCount: 0,
      logs,
    };
  } catch (err) {
    failedCount += 1;
    const errMsg = err instanceof Error ? err.message : String(err);
    logs.push({ path: 'restore', action: 'failed', detail: errMsg });

    let rolledBack = false;
    let rollbackCount = 0;
    if (rollbackOnFailure && (createdPaths.length > 0 || overwrittenSnapshots.length > 0)) {
      rollbackCount = await performRollback();
      rolledBack = true;
    }

    return {
      ok: false,
      createdTenants,
      updatedTenants,
      skippedTenants,
      createdBookings,
      updatedBookings,
      skippedBookings,
      excludedDemoTenants,
      failedCount,
      rolledBack,
      rollbackCount,
      logs,
      error: errMsg,
    };
  }
}
