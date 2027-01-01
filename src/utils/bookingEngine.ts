import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore/lite';
import {
  Booking,
  BookingStatus,
  PublicBookingReceipt,
  SlotLockEntry,
  Tenant,
  VisitType,
} from '../types';
import { db } from '../firebase';

export type BookingCloudErrorCode =
  | 'INVALID_INPUT'
  | 'DUPLICATE_IN_FLIGHT'
  | 'SLOT_CONFLICT'
  | 'OFFLINE'
  | 'PERMISSION_DENIED'
  | 'TENANT_NOT_FOUND'
  | 'RATE_LIMITED'
  | 'BOT_REJECTED'
  | 'CAPTCHA_UNAVAILABLE'
  | 'CAPTCHA_NOT_CONFIGURED'
  | 'SCHEDULE_CLOSED'
  | 'INVALID_SERVICE'
  | 'SUBSCRIPTION_INACTIVE'
  | 'WRITE_FAILED';

export interface BookingCaptchaConfig {
  enabled: boolean;
  provider: 'turnstile' | 'recaptcha' | null;
  siteKey: string | null;
  siteKeyConfigured: boolean;
}

export async function fetchBookingCaptchaConfig(
  endpoint = '/api/bookings/captcha-config'
): Promise<BookingCaptchaConfig> {
  try {
    const resp = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!resp.ok) {
      return { enabled: false, provider: null, siteKey: null, siteKeyConfigured: false };
    }
    const data = (await resp.json()) as Partial<BookingCaptchaConfig>;
    const provider =
      data.provider === 'turnstile' || data.provider === 'recaptcha' ? data.provider : null;
    const siteKey =
      typeof data.siteKey === 'string' && data.siteKey.trim().length > 0
        ? data.siteKey.trim()
        : null;
    return {
      enabled: data.enabled === true,
      provider,
      siteKey,
      siteKeyConfigured: data.siteKeyConfigured === true && Boolean(siteKey),
    };
  } catch {
    return { enabled: false, provider: null, siteKey: null, siteKeyConfigured: false };
  }
}

export interface CloudBookingResult {
  ok: true;
  booking: Booking;
  receipt: PublicBookingReceipt;
  deduplicated: boolean;
  firestoreStats: {
    reads: number;
    writes: number;
  };
}

export interface CloudBookingFailure {
  ok: false;
  code: BookingCloudErrorCode;
  error: string;
  retryable: boolean;
}

export type CreateCloudBookingResponse = CloudBookingResult | CloudBookingFailure;

export interface CreateCloudBookingInput {
  tenant: Tenant;
  serviceId?: string;
  serviceTitle?: string;
  serviceDuration?: number;
  priceTRY?: number;
  priceUSD?: number;
  staffMemberId?: string;
  staffMemberName?: string;
  visitType?: VisitType;
  date: string;
  time: string;
  customerName: string;
  customerPhone: string;
  notes: string;
  source: 'online' | 'manual';
  status?: BookingStatus;
  idempotencyKey?: string;
}

/**
 * Pluggable transactional adapter so per-slot immutable locking, concurrent conflicts,
 * offline failures, status updates, and receipt revocation can be tested
 * deterministically on isolated stores AND with real Firestore Security Rules evaluators.
 */
export interface BookingTxContext {
  get: (path: string) => Promise<Record<string, unknown> | null>;
  set: (path: string, data: Record<string, unknown>) => void;
  update: (path: string, data: Record<string, unknown>) => void;
  delete: (path: string) => void;
}

export interface BookingTransactionAdapter {
  runTx: <T>(fn: (tx: BookingTxContext) => Promise<T>) => Promise<T>;
  getDocData: (path: string) => Promise<Record<string, unknown> | null>;
  querySlotLocksByDate: (tenantId: string, date: string) => Promise<Array<{ id: string; data: Record<string, unknown> }>>;
  updateDocData: (path: string, data: Record<string, unknown>) => Promise<void>;
  deleteDocPath: (path: string) => Promise<void>;
  isRealFirestore?: boolean;
}

export const SLOT_SLICE_MINUTES = 15;
export const MAX_SLOT_SLICES_PER_BOOKING = 16; // Up to 240 minutes (4 hours)

const inFlightIdempotencyKeys = new Set<string>();
const cloudPersistedBookingIds = new Set<string>();
// Client-memory cache ONLY (never written to public slotLocks) so same-session retries return the exact receipt
const sessionReceiptCache = new Map<string, { booking: Booking; receipt: PublicBookingReceipt }>();

export function markBookingPersistedInCloud(bookingId: string): void {
  if (bookingId) cloudPersistedBookingIds.add(bookingId);
}

export function isBookingAlreadyPersistedInCloud(bookingId: string): boolean {
  return cloudPersistedBookingIds.has(bookingId);
}

export function sanitizeFsId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
}

function trimStr(val: string | undefined, maxLen: number): string | undefined {
  if (typeof val !== 'string') return undefined;
  return val.length > maxLen ? val.slice(0, maxLen) : val;
}

function stripUndefined(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

/**
 * Non-reversible 64-bit FNV-1a hex hash so booking IDs and idempotency keys
 * NEVER leak customer phone digits or other PII into document IDs or public slot locks.
 */
function opaqueHashHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i * 31);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${part1}${part2}`;
}

export function parseTimeToMinutes(timeStr: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec((timeStr || '').trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

export function formatMinutesToSlotCode(totalMin: number): string {
  const clamped = Math.max(0, Math.min(1425, Math.floor(totalMin)));
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${String(hh).padStart(2, '0')}${String(mm).padStart(2, '0')}`;
}

/**
 * Generates all 15-minute slice start minutes covered by [startMin, endMin).
 * Example: 10:00 for 60 min -> [600, 615, 630, 645] -> codes ['1000', '1015', '1030', '1045'].
 */
export function computeBookingSlotSlices(startMin: number, durationMinutes: number): number[] {
  const safeDuration = Math.max(SLOT_SLICE_MINUTES, Math.min(240, Math.ceil(durationMinutes)));
  const alignedStart = Math.floor(startMin / SLOT_SLICE_MINUTES) * SLOT_SLICE_MINUTES;
  const endMin = Math.min(1440, startMin + safeDuration);
  const slices: number[] = [];
  for (let m = alignedStart; m < endMin && slices.length < MAX_SLOT_SLICES_PER_BOOKING; m += SLOT_SLICE_MINUTES) {
    if (m >= 0 && m <= 1425) slices.push(m);
  }
  return slices;
}

export function buildSlotSliceLockId(staffMemberId: string | undefined, date: string, slotMinute: number): string {
  const staffKey = staffMemberId && staffMemberId.trim() ? sanitizeFsId(staffMemberId.trim()).slice(0, 64) : 'any';
  const safeDate = (date || '').trim();
  const slotCode = formatMinutesToSlotCode(slotMinute);
  return `${staffKey}__${safeDate}__${slotCode}`;
}

export function hasTimeIntervalOverlap(
  slots: SlotLockEntry[],
  startMin: number,
  endMin: number,
  ignoreBookingId?: string
): SlotLockEntry | undefined {
  return slots.find((slot) => {
    if (slot.status === 'cancelled') return false;
    if (ignoreBookingId && slot.bookingId === ignoreBookingId) return false;
    return startMin < slot.endMin && slot.startMin < endMin;
  });
}

export function generateSecureReceiptToken(): string {
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `rcpt_${hex}`;
}

export function isValidReceiptTokenFormat(token: string): boolean {
  return /^rcpt_[a-f0-9]{24,64}$/.test((token || '').trim());
}

/**
 * Privacy-preserving deterministic idempotency key (opaque hash — ZERO raw phone digits).
 */
export function buildBookingIdempotencyKey(params: {
  tenantId: string;
  staffMemberId?: string;
  serviceId?: string;
  date: string;
  time: string;
  customerPhone: string;
}): string {
  const phoneDigits = (params.customerPhone || '').replace(/[^0-9]/g, '').slice(-12) || 'phone';
  const raw = [
    sanitizeFsId(params.tenantId),
    sanitizeFsId(params.staffMemberId || 'any'),
    sanitizeFsId(params.serviceId || 'general'),
    (params.date || '').trim(),
    (params.time || '').trim(),
    phoneDigits,
  ].join('|');
  return `idem_${opaqueHashHex(raw)}`;
}

export function buildDeterministicBookingId(idempotencyKey: string): string {
  return sanitizeFsId(`bk_${opaqueHashHex(idempotencyKey)}`);
}

/**
 * Masks sensitive details for public receipt links:
 * Keeps customer display name clean while NEVER including phone, email, or owner UID.
 */
export function buildPublicReceiptSnapshot(
  token: string,
  booking: Booking,
  tenant: Tenant
): PublicBookingReceipt {
  const cleanCover =
    tenant.coverImage && !tenant.coverImage.startsWith('data:')
      ? tenant.coverImage.slice(0, 500)
      : undefined;

  return {
    token,
    bookingId: booking.id,
    tenantId: tenant.id,
    tenantSlug: tenant.slug,
    tenantName: tenant.name,
    tenantLogoInitials: tenant.logoInitials || tenant.name.slice(0, 2).toUpperCase(),
    tenantCoverImage: cleanCover,
    tenantAccentColor: tenant.accentColor || '#059669',
    tenantCity: tenant.city || '',
    tenantWhatsapp: tenant.whatsapp || '',
    referenceCode: booking.referenceCode,
    customerDisplayName: booking.customerName,
    serviceTitle: booking.serviceTitle,
    serviceDuration: booking.serviceDuration,
    staffMemberName: booking.staffMemberName,
    visitType: booking.visitType,
    date: booking.date,
    time: booking.time,
    priceTRY: booking.priceTRY,
    priceUSD: booking.priceUSD,
    notes: booking.notes ? booking.notes.slice(0, 300) : '',
    status: booking.status,
    revoked: false,
    createdAt: booking.createdAt,
  };
}

function createDefaultFirestoreBookingAdapter(): BookingTransactionAdapter {
  const toRef = (path: string) => {
    const segments = path.split('/').filter(Boolean);
    return doc(db, segments[0], ...segments.slice(1));
  };

  return {
    isRealFirestore: true,
    async runTx<T>(fn: (tx: BookingTxContext) => Promise<T>): Promise<T> {
      return runTransaction(db, async (fsTx) => {
        const ctx: BookingTxContext = {
          async get(path: string) {
            const snap = await fsTx.get(toRef(path));
            return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
          },
          set(path: string, data: Record<string, unknown>) {
            fsTx.set(toRef(path), data);
          },
          update(path: string, data: Record<string, unknown>) {
            fsTx.update(toRef(path), data);
          },
          delete(path: string) {
            fsTx.delete(toRef(path));
          },
        };
        return fn(ctx);
      });
    },
    async getDocData(path: string) {
      const snap = await getDoc(toRef(path));
      return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
    },
    async querySlotLocksByDate(tenantId: string, date: string) {
      const safeTenantId = sanitizeFsId(tenantId);
      const q = query(
        collection(db, 'tenants', safeTenantId, 'slotLocks'),
        where('tenantId', '==', safeTenantId),
        where('date', '==', date),
        where('status', '!=', 'cancelled'),
        limit(120)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
    },
    async updateDocData(path: string, data: Record<string, unknown>) {
      await updateDoc(toRef(path), data);
    },
    async deleteDocPath(path: string) {
      await deleteDoc(toRef(path));
    },
  };
}

function classifyCloudBookingError(err: unknown): CloudBookingFailure {
  const errObj = err as { code?: string; message?: string } | null;
  const code = String(errObj?.code || '');
  const msg = err instanceof Error ? err.message : String(err || '');

  if (code === 'SLOT_CONFLICT' || msg.includes('SLOT_CONFLICT') || code === 'already-exists') {
    return {
      ok: false,
      code: 'SLOT_CONFLICT',
      error: 'عذراً، هذا الموعد أو جزء من مدته تم حجزه للتو. يرجى اختيار ساعة أخرى متاحة.',
      retryable: false,
    };
  }

  if (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    msg.includes('offline') ||
    msg.includes('Failed to fetch') ||
    msg.includes('network') ||
    msg.includes('Could not reach Cloud Firestore')
  ) {
    return {
      ok: false,
      code: 'OFFLINE',
      error: 'تعذّر الاتصال بالسحابة لحفظ الحجز. يرجى التحقق من اتصال الإنترنت والمحاولة مجدداً (لم يتم تأكيد الحجز).',
      retryable: true,
    };
  }

  if (code === 'permission-denied' || msg.includes('Missing or insufficient permissions') || msg.includes('PERMISSION_DENIED')) {
    return {
      ok: false,
      code: 'PERMISSION_DENIED',
      error: 'تعذّر حفظ الحجز سحابياً بسبب صلاحيات قاعدة البيانات أو عدم مزامنة الموقع بعد. لم يتم تأكيد الموعد.',
      retryable: false,
    };
  }

  return {
    ok: false,
    code: 'WRITE_FAILED',
    error: `فشل حفظ الحجز في قاعدة البيانات السحابية (${msg || 'خطأ غير متوقع'}). لم يتم تأكيد الموعد.`,
    retryable: true,
  };
}

/**
 * Hardened Atomic Cloud Booking Creation (Per-Slot Immutable Create-Only Locks):
 * - Prevents double-submissions via opaque hashed deterministic bookingId + in-flight mutex (ZERO PII in locks).
 * - Prevents concurrent double-bookings across full service duration via per-15-min create-only lock docs inside `runTransaction`.
 * - Bidirectionally couples booking <-> primarySlotLockId <-> receipt atomically in 1 transaction.
 * - NEVER stores `receiptTokens` or `customerPhone` in public `slotLocks`.
 * - NEVER returns success if Firestore write fails.
 */
export async function createCloudBookingAtomic(
  input: CreateCloudBookingInput,
  customAdapter?: BookingTransactionAdapter
): Promise<CreateCloudBookingResponse> {
  const { tenant, source } = input;
  const trimmedName = (input.customerName || '').trim();
  const trimmedPhone = (input.customerPhone || '').trim();
  const trimmedNotes = (input.notes || '').trim();
  const dateStr = (input.date || '').trim();
  const timeStr = (input.time || '').trim();

  if (!tenant?.id || trimmedName.length < 2 || trimmedPhone.length < 5 || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !timeStr) {
    return {
      ok: false,
      code: 'INVALID_INPUT',
      error: 'بيانات الحجز غير مكتملة (تأكد من الاسم، رقم الجوال، التاريخ، والساعة).',
      retryable: false,
    };
  }

  const startMin = parseTimeToMinutes(timeStr);
  if (startMin === null) {
    return {
      ok: false,
      code: 'INVALID_INPUT',
      error: 'صيغة الساعة المختارة غير صالحة.',
      retryable: false,
    };
  }

  // Enforce honest status rules: online public bookings MUST start as 'pending'
  const enforcedStatus: BookingStatus =
    source === 'online' ? 'pending' : input.status || 'confirmed';

  const matchedService = input.serviceId
    ? tenant.services.find((s) => s.id === input.serviceId)
    : undefined;
  const serviceId = matchedService?.id || input.serviceId || 'general';
  const serviceTitle = matchedService?.title || input.serviceTitle || 'حجز موعد';
  const serviceDuration = Math.max(
    15,
    Math.min(
      240,
      Math.round(Number(matchedService?.duration ?? input.serviceDuration ?? tenant.schedule?.slotIntervalMinutes ?? 30))
    )
  );
  const priceTRY = Math.max(0, Number(matchedService?.priceTRY ?? input.priceTRY ?? 0));
  const priceUSD = Math.max(0, Number(matchedService?.priceUSD ?? input.priceUSD ?? 0));
  const endMin = Math.min(1440, startMin + serviceDuration);

  const slices = computeBookingSlotSlices(startMin, serviceDuration);
  if (slices.length === 0) {
    return {
      ok: false,
      code: 'INVALID_INPUT',
      error: 'مدة الموعد المختار خارج نطاق اليوم الصالح.',
      retryable: false,
    };
  }

  const idempotencyKey =
    input.idempotencyKey ||
    buildBookingIdempotencyKey({
      tenantId: tenant.id,
      staffMemberId: input.staffMemberId,
      serviceId,
      date: dateStr,
      time: timeStr,
      customerPhone: trimmedPhone,
    });

  if (inFlightIdempotencyKeys.has(idempotencyKey)) {
    return {
      ok: false,
      code: 'DUPLICATE_IN_FLIGHT',
      error: 'جاري حفظ هذا الحجز بالفعل، يرجى الانتظار لحظة دون إعادة الضغط.',
      retryable: false,
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false && !customAdapter) {
    return {
      ok: false,
      code: 'OFFLINE',
      error: 'أنت غير متصل بالإنترنت حالياً. يرجى الاتصال لإتمام حفظ الحجز سحابياً.',
      retryable: true,
    };
  }

  const adapter = customAdapter || createDefaultFirestoreBookingAdapter();
  const makeTs = () => (adapter.isRealFirestore ? serverTimestamp() : new Date().toISOString());

  const safeTenantId = sanitizeFsId(tenant.id);
  const staffKey = input.staffMemberId && input.staffMemberId.trim() ? sanitizeFsId(input.staffMemberId.trim()).slice(0, 64) : 'any';
  const hasSpecificStaff = staffKey !== 'any';

  const bookingId = buildDeterministicBookingId(idempotencyKey);
  const refSuffix = bookingId.slice(-4).toUpperCase();
  const referenceCode = `BK-${refSuffix}`;
  const receiptToken = generateSecureReceiptToken();
  const createdDateStr = new Date().toISOString().slice(0, 10);
  const primarySlotLockId = buildSlotSliceLockId(input.staffMemberId, dateStr, slices[0]);

  inFlightIdempotencyKeys.add(idempotencyKey);
  try {
    let reads = 0;
    let writes = 0;
    let deduplicated = false;
    let finalBooking: Booking | null = null;
    let finalReceipt: PublicBookingReceipt | null = null;

    await adapter.runTx(async (tx) => {
      reads = 0;
      writes = 0;
      deduplicated = false;

      // 1. Read every 15-min slice lock covered by this booking (for target staff + 'any' if specific staff)
      for (const sliceMin of slices) {
        const staffLockId = buildSlotSliceLockId(input.staffMemberId, dateStr, sliceMin);
        const existingStaffLock = await tx.get(`tenants/${safeTenantId}/slotLocks/${staffLockId}`);
        reads += 1;

        if (existingStaffLock && existingStaffLock.status !== 'cancelled') {
          // Idempotency check: if identical deterministic bookingId already owns this slice, return cleanly with 0 writes
          if (existingStaffLock.bookingId === bookingId) {
            deduplicated = true;
            const cached = sessionReceiptCache.get(bookingId);
            if (cached) {
              finalBooking = cached.booking;
              finalReceipt = cached.receipt;
              return;
            }
            const existingBooking: Booking = {
              id: bookingId,
              referenceCode,
              tenantId: safeTenantId,
              serviceId,
              serviceTitle,
              serviceDuration,
              staffMemberId: input.staffMemberId,
              staffMemberName: input.staffMemberName,
              visitType: input.visitType,
              priceTRY,
              priceUSD,
              date: dateStr,
              time: timeStr,
              customerName: trimmedName,
              customerPhone: trimmedPhone,
              notes: trimmedNotes,
              status: (existingStaffLock.status as BookingStatus) || enforcedStatus,
              source,
              idempotencyKey,
              createdAt: createdDateStr,
            };
            finalBooking = existingBooking;
            finalReceipt = buildPublicReceiptSnapshot(receiptToken, existingBooking, tenant);
            return;
          }

          const err = new Error('SLOT_CONFLICT');
          (err as unknown as { code: string }).code = 'SLOT_CONFLICT';
          throw err;
        }

        if (hasSpecificStaff) {
          const anyLockId = buildSlotSliceLockId(undefined, dateStr, sliceMin);
          const existingAnyLock = await tx.get(`tenants/${safeTenantId}/slotLocks/${anyLockId}`);
          reads += 1;
          if (existingAnyLock && existingAnyLock.status !== 'cancelled') {
            const err = new Error('SLOT_CONFLICT');
            (err as unknown as { code: string }).code = 'SLOT_CONFLICT';
            throw err;
          }
        }
      }

      // 2. Construct final booking & sanitized public receipt
      const booking: Booking = {
        id: bookingId,
        referenceCode,
        tenantId: safeTenantId,
        serviceId,
        serviceTitle,
        serviceDuration,
        staffMemberId: input.staffMemberId,
        staffMemberName: input.staffMemberName,
        visitType: input.visitType,
        priceTRY,
        priceUSD,
        date: dateStr,
        time: timeStr,
        customerName: trimmedName,
        customerPhone: trimmedPhone,
        notes: trimmedNotes,
        status: enforcedStatus,
        source,
        receiptToken,
        receiptRevoked: false,
        idempotencyKey,
        createdAt: createdDateStr,
      };

      const receipt = buildPublicReceiptSnapshot(receiptToken, booking, tenant);

      // Write 1: Private booking document (stores receiptToken & primarySlotLockId privately — Owner/Admin read ONLY)
      const bookingPayload = stripUndefined({
        id: bookingId,
        tenantId: safeTenantId,
        referenceCode: trimStr(referenceCode, 40) || bookingId,
        serviceId: trimStr(serviceId, 128) || 'general',
        serviceTitle: trimStr(serviceTitle, 160) || 'Service',
        serviceDuration,
        staffMemberId: trimStr(input.staffMemberId, 128),
        staffMemberName: trimStr(input.staffMemberName, 120),
        visitType: input.visitType,
        priceTRY,
        priceUSD,
        date: dateStr,
        time: timeStr,
        customerName: trimStr(trimmedName, 120) || 'Customer',
        customerPhone: trimStr(trimmedPhone, 40) || '00000',
        notes: trimStr(trimmedNotes, 600) || '',
        status: enforcedStatus,
        source,
        receiptToken,
        primarySlotLockId,
        createdAt: makeTs(),
      });
      tx.set(`tenants/${safeTenantId}/bookings/${bookingId}`, bookingPayload);
      writes += 1;

      // Write 2..N: Per-slice immutable create-only lock documents (ZERO PII, NO receiptTokens!)
      for (const sliceMin of slices) {
        const sliceLockId = buildSlotSliceLockId(input.staffMemberId, dateStr, sliceMin);
        tx.set(`tenants/${safeTenantId}/slotLocks/${sliceLockId}`, {
          tenantId: safeTenantId,
          staffKey,
          date: dateStr,
          slotCode: formatMinutesToSlotCode(sliceMin),
          slotMinute: sliceMin,
          startMin,
          endMin,
          bookingId,
          status: enforcedStatus,
          createdAt: makeTs(),
          updatedAt: makeTs(),
        });
        writes += 1;
      }

      // Final Write: Public non-sensitive receipt document (single creation, unguessable token)
      tx.set(
        `bookingReceipts/${receiptToken}`,
        stripUndefined({
          ...receipt,
          createdAt: makeTs(),
          updatedAt: makeTs(),
        })
      );
      writes += 1;

      finalBooking = booking;
      finalReceipt = receipt;
    });

    if (!finalBooking || !finalReceipt) {
      return {
        ok: false,
        code: 'WRITE_FAILED',
        error: 'تعذّر إتمام معاملة حفظ الحجز.',
        retryable: true,
      };
    }

    markBookingPersistedInCloud((finalBooking as Booking).id);
    if (!deduplicated) {
      sessionReceiptCache.set((finalBooking as Booking).id, {
        booking: finalBooking,
        receipt: finalReceipt,
      });
    }

    return {
      ok: true,
      booking: finalBooking,
      receipt: finalReceipt,
      deduplicated,
      firestoreStats: { reads, writes },
    };
  } catch (err) {
    return classifyCloudBookingError(err);
  } finally {
    inFlightIdempotencyKeys.delete(idempotencyKey);
  }
}

export interface SubmitServerBookingInput {
  mode?: 'standard' | 'custom_event' | 'custom_contact';
  tenantId: string;
  serviceId?: string;
  customTitle?: string;
  staffMemberId?: string;
  visitType?: VisitType;
  date: string;
  time: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  notes: string;
  honeypot?: string;
  formLoadedAt?: number;
  captchaToken?: string;
  idempotencyKey?: string;
  endpoint?: string;
}

function mapServerErrorCode(rawCode: string, httpStatus: number): BookingCloudErrorCode {
  if (rawCode === 'SLOT_CONFLICT' || httpStatus === 409) return 'SLOT_CONFLICT';
  if (rawCode === 'RATE_LIMITED' || httpStatus === 429) return 'RATE_LIMITED';
  if (rawCode === 'BOT_REJECTED') return 'BOT_REJECTED';
  if (rawCode === 'CAPTCHA_UNAVAILABLE') return 'CAPTCHA_UNAVAILABLE';
  if (rawCode === 'CAPTCHA_NOT_CONFIGURED') return 'CAPTCHA_NOT_CONFIGURED';
  if (rawCode === 'DUPLICATE_IN_FLIGHT') return 'DUPLICATE_IN_FLIGHT';
  if (rawCode === 'TENANT_NOT_FOUND' || httpStatus === 404) return 'TENANT_NOT_FOUND';
  if (
    rawCode === 'SCHEDULE_CLOSED' ||
    rawCode === 'OUTSIDE_WORKING_HOURS' ||
    rawCode === 'SLOT_BLOCKED' ||
    rawCode === 'SCHEDULE_PAUSED'
  ) {
    return 'SCHEDULE_CLOSED';
  }
  if (rawCode === 'INVALID_SERVICE' || rawCode === 'INVALID_STAFF') return 'INVALID_SERVICE';
  if (
    rawCode === 'SUBSCRIPTION_INACTIVE' ||
    rawCode === 'BOOKING_DISABLED' ||
    rawCode === 'TENANT_OWNER_MISSING'
  ) {
    return 'SUBSCRIPTION_INACTIVE';
  }
  if (rawCode === 'CLOUD_UNAVAILABLE' || httpStatus === 503 || httpStatus === 504) return 'OFFLINE';
  if (rawCode === 'INVALID_INPUT' || httpStatus === 400 || httpStatus === 413 || httpStatus === 415) {
    return 'INVALID_INPUT';
  }
  return 'WRITE_FAILED';
}

/**
 * Trusted Backend Booking Submission (`POST /api/bookings`):
 * - Sends ONLY minimal booking intent (ZERO client-trusted prices, durations, or confirmed statuses).
 * - Server validates tenant, owner, active subscription, service/price/duration, working hours,
 *   atomic per-15-min slotLocks, and commits to Firestore via Firebase Admin SDK BEFORE returning 201/200.
 * - NEVER returns ok:true if network fails, times out, or server rejects the transaction.
 */
export async function submitOnlineBookingViaServer(
  input: SubmitServerBookingInput
): Promise<CreateCloudBookingResponse> {
  const mode = input.mode || 'standard';
  const isCustomContact = mode === 'custom_contact';
  const trimmedName = (input.customerName || '').trim();
  const trimmedPhone = (input.customerPhone || '').trim();
  const trimmedEmail = (input.customerEmail || '').trim();
  const trimmedNotes = (input.notes || '').trim();
  const dateStr = (input.date || '').trim();
  const timeStr = (input.time || '').trim();
  const tenantId = (input.tenantId || '').trim();

  if (isCustomContact) {
    if (!tenantId || trimmedName.length < 2 || trimmedEmail.length < 5 || trimmedNotes.length < 3 || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !timeStr) {
      return {
        ok: false,
        code: 'INVALID_INPUT',
        error: 'يرجى تعبئة جميع الحقول المطلوبة بشكل صحيح.',
        retryable: false,
      };
    }
  } else if (!tenantId || trimmedName.length < 2 || trimmedPhone.length < 5 || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !timeStr) {
    return {
      ok: false,
      code: 'INVALID_INPUT',
      error: 'بيانات الحجز غير مكتملة (تأكد من الاسم، رقم الجوال، التاريخ، والساعة).',
      retryable: false,
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      code: 'OFFLINE',
      error: 'أنت غير متصل بالإنترنت حالياً. يرجى الاتصال لإتمام حفظ الحجز سحابياً.',
      retryable: true,
    };
  }

  const clientIdemKey =
    input.idempotencyKey ||
    buildBookingIdempotencyKey({
      tenantId,
      staffMemberId: input.staffMemberId,
      serviceId: input.serviceId || 'general',
      date: dateStr,
      time: timeStr,
      customerPhone: isCustomContact ? trimmedEmail : trimmedPhone,
    });

  if (inFlightIdempotencyKeys.has(clientIdemKey)) {
    return {
      ok: false,
      code: 'DUPLICATE_IN_FLIGHT',
      error: 'جاري حفظ هذا الحجز بالفعل، يرجى الانتظار لحظة دون إعادة الضغط.',
      retryable: false,
    };
  }

  inFlightIdempotencyKeys.add(clientIdemKey);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15_000);

  try {
    const endpoint = input.endpoint || '/api/bookings';
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        mode: mode !== 'standard' ? mode : undefined,
        tenantId,
        serviceId: input.serviceId || 'general',
        customTitle: input.customTitle || undefined,
        staffMemberId: input.staffMemberId || undefined,
        visitType: input.visitType || undefined,
        date: dateStr,
        time: timeStr,
        customerName: trimmedName,
        customerPhone: isCustomContact ? '' : trimmedPhone,
        customerEmail: isCustomContact ? trimmedEmail : undefined,
        notes: trimmedNotes,
        honeypot: input.honeypot ?? '',
        formLoadedAt: input.formLoadedAt,
        captchaToken: input.captchaToken,
        idempotencyKey: clientIdemKey,
      }),
      signal: controller.signal,
    });

    let data: Record<string, unknown> | null = null;
    try {
      data = (await response.json()) as Record<string, unknown>;
    } catch {
      data = null;
    }

    if (!response.ok || !data || data.ok !== true || !data.booking || !data.receipt) {
      const rawCode = typeof data?.code === 'string' ? data.code : '';
      const mappedCode = mapServerErrorCode(rawCode, response.status);
      const serverMsg =
        typeof data?.error === 'string' && data.error.trim()
          ? data.error.trim()
          : response.status === 429
          ? 'تم تجاوز الحد المسموح من طلبات الحجز حالياً. يرجى الانتظار دقيقة والمحاولة مجدداً.'
          : response.status === 503
          ? 'تعذّر الاتصال بالسحابة لحفظ الحجز حالياً. لم يتم تأكيد الموعد.'
          : 'فشل حفظ الحجز عبر الخادم. لم يتم تأكيد الموعد.';

      return {
        ok: false,
        code: mappedCode,
        error: serverMsg,
        retryable: typeof data?.retryable === 'boolean' ? data.retryable : response.status >= 500 || response.status === 429,
      };
    }

    const booking = data.booking as Booking;
    const receipt = data.receipt as PublicBookingReceipt;
    const deduplicated = data.deduplicated === true;
    const statsObj = (data.firestoreStats && typeof data.firestoreStats === 'object'
      ? data.firestoreStats
      : { reads: 0, writes: 0 }) as { reads?: number; writes?: number };

    markBookingPersistedInCloud(booking.id);

    return {
      ok: true,
      booking,
      receipt,
      deduplicated,
      firestoreStats: {
        reads: Number(statsObj.reads) || 0,
        writes: Number(statsObj.writes) || 0,
      },
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      code: 'OFFLINE',
      error: isAbort
        ? 'انتهت مهلة الاتصال بالخادم قبل تأكيد حفظ الحجز. يرجى المحاولة مجدداً (لم يتم تأكيد الموعد).'
        : 'تعذّر الاتصال بالخادم لحفظ الحجز سحابياً. تحقق من الإنترنت وحاول مجدداً (لم يتم تأكيد الموعد).',
      retryable: true,
    };
  } finally {
    clearTimeout(timeoutId);
    inFlightIdempotencyKeys.delete(clientIdemKey);
  }
}

/**
 * Loads booked intervals for a single date & optional staff member with 1 bounded query (ZERO polling).
 */
export async function fetchDailySlotLocks(
  tenantId: string,
  date: string,
  staffMemberId?: string,
  customAdapter?: BookingTransactionAdapter
): Promise<SlotLockEntry[]> {
  if (!tenantId || !date) return [];
  const adapter = customAdapter || createDefaultFirestoreBookingAdapter();
  const safeTenantId = sanitizeFsId(tenantId);
  const targetStaffKey = staffMemberId && staffMemberId.trim() ? sanitizeFsId(staffMemberId.trim()).slice(0, 64) : 'any';

  try {
    const docs = await adapter.querySlotLocksByDate(safeTenantId, date);
    const seenBookingIds = new Set<string>();
    const result: SlotLockEntry[] = [];

    for (const item of docs) {
      const d = item.data;
      const docStaffKey = String(d.staffKey || 'any');
      const matchesStaff =
        targetStaffKey === 'any'
          ? docStaffKey === 'any'
          : docStaffKey === targetStaffKey || docStaffKey === 'any';
      if (!matchesStaff) continue;
      if (d.status === 'cancelled') continue;

      const bId = String(d.bookingId || '');
      const startMin = Number(d.startMin);
      const endMin = Number(d.endMin);
      if (!bId || !Number.isFinite(startMin) || !Number.isFinite(endMin) || endMin <= startMin) continue;
      if (seenBookingIds.has(bId)) continue;
      seenBookingIds.add(bId);

      result.push({
        bookingId: bId,
        startMin,
        endMin,
        status: (d.status as BookingStatus) || 'pending',
      });
    }
    return result;
  } catch {
    return [];
  }
}

/**
 * Updates booking status in Firestore AND keeps both per-slot locks and public receipt synchronized.
 * Cancelling a booking DELETES its slot lock docs (authorized Owner/Admin only) so the slot opens immediately.
 */
export async function updateCloudBookingStatus(
  params: {
    tenantId: string;
    bookingId: string;
    nextStatus: BookingStatus;
    receiptToken?: string;
    staffMemberId?: string;
    date?: string;
  },
  customAdapter?: BookingTransactionAdapter
): Promise<{ ok: boolean; error?: string }> {
  const adapter = customAdapter || createDefaultFirestoreBookingAdapter();
  const makeTs = () => (adapter.isRealFirestore ? serverTimestamp() : new Date().toISOString());
  const safeTenantId = sanitizeFsId(params.tenantId);
  const safeBookingId = sanitizeFsId(params.bookingId);

  try {
    // 1. Update booking document status
    await adapter.updateDocData(`tenants/${safeTenantId}/bookings/${safeBookingId}`, {
      status: params.nextStatus,
    });

    // 2. Resolve private receiptToken from booking doc if not supplied
    let resolvedReceiptToken = params.receiptToken;
    if (!resolvedReceiptToken) {
      try {
        const bkDoc = await adapter.getDocData(`tenants/${safeTenantId}/bookings/${safeBookingId}`);
        if (bkDoc && typeof bkDoc.receiptToken === 'string') {
          resolvedReceiptToken = bkDoc.receiptToken;
        }
      } catch {
        // Non-fatal fallback
      }
    }

    // 3. Synchronize or delete per-slot lock docs (delete on cancel to release slots cleanly!)
    if (params.date) {
      try {
        const dayLocks = await adapter.querySlotLocksByDate(safeTenantId, params.date);
        const matchingLocks = dayLocks.filter((l) => l.data.bookingId === safeBookingId);
        for (const lock of matchingLocks) {
          const lockPath = `tenants/${safeTenantId}/slotLocks/${lock.id}`;
          if (params.nextStatus === 'cancelled') {
            await adapter.deleteDocPath(lockPath);
          } else {
            await adapter.updateDocData(lockPath, {
              status: params.nextStatus,
              updatedAt: makeTs(),
            });
          }
        }
      } catch {
        // Non-fatal if lock docs don't exist for legacy bookings
      }
    }

    // 4. Synchronize public confirmation receipt status
    if (resolvedReceiptToken && isValidReceiptTokenFormat(resolvedReceiptToken)) {
      try {
        await adapter.updateDocData(`bookingReceipts/${resolvedReceiptToken}`, {
          status: params.nextStatus,
          updatedAt: makeTs(),
        });
      } catch {
        // Non-fatal if receipt doc not created for legacy booking
      }
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذّر تحديث حالة الحجز سحابياً.',
    };
  }
}

/**
 * Revokes a customer's public confirmation receipt link (1 write).
 */
export async function revokeCloudBookingReceipt(
  receiptToken: string,
  customAdapter?: BookingTransactionAdapter
): Promise<{ ok: boolean; error?: string }> {
  if (!isValidReceiptTokenFormat(receiptToken)) {
    return { ok: false, error: 'رمز رابط الإيصال غير صالح.' };
  }
  const adapter = customAdapter || createDefaultFirestoreBookingAdapter();
  const makeTs = () => (adapter.isRealFirestore ? serverTimestamp() : new Date().toISOString());
  try {
    await adapter.updateDocData(`bookingReceipts/${receiptToken}`, {
      revoked: true,
      updatedAt: makeTs(),
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذّر إلغاء رابط الإيصال.',
    };
  }
}

function formatReceiptDate(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString().slice(0, 10);
  if (typeof val === 'string') return val;
  return new Date().toISOString().slice(0, 10);
}

/**
 * Fetches a single public booking receipt by unguessable token (1 single `getDoc`, NEVER lists other bookings,
 * NEVER returns sensitive phone/email/UID fields, enforces revocation both in rules and client).
 */
export async function fetchPublicBookingReceipt(
  receiptToken: string,
  customAdapter?: BookingTransactionAdapter
): Promise<
  | { ok: true; receipt: PublicBookingReceipt }
  | { ok: false; reason: 'invalid_token' | 'not_found' | 'revoked' | 'error'; error: string }
> {
  const cleanToken = (receiptToken || '').trim();
  if (!isValidReceiptTokenFormat(cleanToken)) {
    return {
      ok: false,
      reason: 'invalid_token',
      error: 'رابط التأكيد غير صالح أو ناقص.',
    };
  }

  const adapter = customAdapter || createDefaultFirestoreBookingAdapter();
  try {
    const raw = await adapter.getDocData(`bookingReceipts/${cleanToken}`);
    if (!raw) {
      return {
        ok: false,
        reason: 'not_found',
        error: 'لم يتم العثور على إيصال الحجز المطلوب.',
      };
    }

    if (raw.revoked === true) {
      return {
        ok: false,
        reason: 'revoked',
        error: 'تم إلغاء رابط هذا الإيصال من قِبل صاحب الموقع ولم يعد متاحاً للعرض.',
      };
    }

    // Explicitly pick ONLY non-sensitive public fields (defense-in-depth against PII exposure)
    const receipt: PublicBookingReceipt = {
      token: cleanToken,
      bookingId: String(raw.bookingId || ''),
      tenantId: String(raw.tenantId || ''),
      tenantSlug: String(raw.tenantSlug || ''),
      tenantName: String(raw.tenantName || ''),
      tenantLogoInitials: String(raw.tenantLogoInitials || 'AR'),
      tenantCoverImage: typeof raw.tenantCoverImage === 'string' ? raw.tenantCoverImage : undefined,
      tenantAccentColor: String(raw.tenantAccentColor || '#059669'),
      tenantCity: typeof raw.tenantCity === 'string' ? raw.tenantCity : '',
      tenantWhatsapp: typeof raw.tenantWhatsapp === 'string' ? raw.tenantWhatsapp : '',
      referenceCode: String(raw.referenceCode || ''),
      customerDisplayName: String(raw.customerDisplayName || ''),
      serviceTitle: String(raw.serviceTitle || ''),
      serviceDuration: Number(raw.serviceDuration) || 30,
      staffMemberName: typeof raw.staffMemberName === 'string' ? raw.staffMemberName : undefined,
      visitType: raw.visitType as VisitType | undefined,
      date: String(raw.date || ''),
      time: String(raw.time || ''),
      priceTRY: Number(raw.priceTRY) || 0,
      priceUSD: Number(raw.priceUSD) || 0,
      notes: typeof raw.notes === 'string' ? raw.notes : '',
      status: (raw.status as BookingStatus) || 'pending',
      revoked: false,
      createdAt: formatReceiptDate(raw.createdAt),
    };

    return { ok: true, receipt };
  } catch (err) {
    const errObj = err as { code?: string; message?: string } | null;
    const code = String(errObj?.code || '');
    const msg = err instanceof Error ? err.message : String(err || '');
    if (code === 'permission-denied' || msg.includes('PERMISSION_DENIED') || msg.includes('Missing or insufficient permissions')) {
      return {
        ok: false,
        reason: 'revoked',
        error: 'تم إلغاء رابط هذا الإيصال أو أنه غير متاح للعرض.',
      };
    }
    return {
      ok: false,
      reason: 'error',
      error: 'تعذّر تحميل بيانات الإيصال حالياً. تأكد من الاتصال بالإنترنت.',
    };
  }
}
