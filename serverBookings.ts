import crypto from 'node:crypto';
import express, { type Express, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, type Firestore, getFirestore } from 'firebase-admin/firestore';

export interface ServerBookingFirebaseConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
  recaptchaSiteKey?: string;
}

export interface ServerBookingRateLimiterFactory {
  (opts: {
    windowMs: number;
    max: number;
    keyPrefix: string;
    message: string;
  }): (req: Request, res: Response, next: () => void) => void;
}

export type ServerBookingErrorCode =
  | 'INVALID_INPUT'
  | 'BOT_REJECTED'
  | 'CAPTCHA_UNAVAILABLE'
  | 'CAPTCHA_NOT_CONFIGURED'
  | 'RATE_LIMITED'
  | 'TENANT_NOT_FOUND'
  | 'TENANT_OWNER_MISSING'
  | 'SUBSCRIPTION_INACTIVE'
  | 'BOOKING_DISABLED'
  | 'SCHEDULE_PAUSED'
  | 'INVALID_SERVICE'
  | 'INVALID_STAFF'
  | 'SCHEDULE_CLOSED'
  | 'OUTSIDE_WORKING_HOURS'
  | 'SLOT_BLOCKED'
  | 'DUPLICATE_IN_FLIGHT'
  | 'SLOT_CONFLICT'
  | 'CLOUD_UNAVAILABLE'
  | 'WRITE_FAILED';

export type BookingCaptchaProvider = 'turnstile' | 'recaptcha';

export interface PublicBookingCaptchaConfig {
  enabled: boolean;
  provider: BookingCaptchaProvider | null;
  siteKey: string | null;
  siteKeyConfigured: boolean;
}

export interface ServerBookingTx {
  get: (docPath: string) => Promise<Record<string, unknown> | null>;
  set: (docPath: string, data: Record<string, unknown>) => void;
}

export interface ServerBookingStore {
  runTransaction: <T>(fn: (tx: ServerBookingTx) => Promise<T>) => Promise<T>;
  isRealFirestore: boolean;
}

export interface ServerBookingRequestBody {
  mode?: unknown;
  tenantId?: unknown;
  serviceId?: unknown;
  customTitle?: unknown;
  staffMemberId?: unknown;
  visitType?: unknown;
  date?: unknown;
  time?: unknown;
  customerName?: unknown;
  customerPhone?: unknown;
  customerEmail?: unknown;
  notes?: unknown;
  idempotencyKey?: unknown;
  honeypot?: unknown;
  website?: unknown;
  formLoadedAt?: unknown;
  captchaToken?: unknown;
  // Deliberately ignored even if maliciously sent by client:
  priceTRY?: unknown;
  priceUSD?: unknown;
  serviceDuration?: unknown;
  status?: unknown;
  source?: unknown;
}

export interface ServerBookingSuccessResult {
  ok: true;
  httpStatus: 200 | 201;
  deduplicated: boolean;
  booking: Record<string, unknown>;
  receipt: Record<string, unknown>;
  firestoreStats: {
    reads: number;
    writes: number;
  };
}

export interface ServerBookingFailureResult {
  ok: false;
  httpStatus: number;
  code: ServerBookingErrorCode;
  error: string;
  retryable: boolean;
}

export type ServerBookingResult = ServerBookingSuccessResult | ServerBookingFailureResult;

export interface CommittedBookingNotificationPayload {
  tenantId: string;
  tenantName: string;
  bookingId: string;
  referenceCode: string;
  date: string;
  time: string;
  status: string;
}

export interface RegisterBookingRoutesOptions {
  firebaseConfig: ServerBookingFirebaseConfig;
  createRateLimiter: ServerBookingRateLimiterFactory;
  /** Invoked ONLY after a new (non-duplicate) booking transaction commits to Firestore. */
  onBookingCommitted?: (event: CommittedBookingNotificationPayload) => Promise<unknown> | unknown;
  /** Optional isolated store override for automated tests (never used in production). */
  customStore?: ServerBookingStore;
  /** Optional clock override for deterministic date/working-day tests. */
  nowProvider?: () => Date;
  /** Optional fetch override for isolated CAPTCHA unit tests (never used in production). */
  fetchImpl?: typeof fetch;
  /** Optional rate limit overrides for deterministic rate-limit tests. */
  rateLimitOverrides?: {
    burstMax?: number;
    burstWindowMs?: number;
    sustainedMax?: number;
    sustainedWindowMs?: number;
    phoneMaxPerHour?: number;
  };
}

export const SLOT_SLICE_MINUTES = 15;
export const MAX_SLOT_SLICES = 16; // Up to 240 min (4 hours)
const MAX_BODY_BYTES = '16kb';

const inFlightBookingKeys = new Set<string>();
// In-memory cache of recently committed receipts by bookingId (never stored in public slotLocks)
const serverReceiptCache = new Map<
  string,
  { booking: Record<string, unknown>; receipt: Record<string, unknown>; expiresAt: number }
>();

export function assertIsolatedFirestoreDatabaseId(databaseId: string): string {
  const clean = (databaseId || '').trim();
  const lower = clean.toLowerCase();
  if (!clean || lower === '(default)' || lower === 'default') {
    throw new Error(
      'Forbidden Firestore database ID: serverBookings MUST target the dedicated sub-platform database and NEVER (default).'
    );
  }
  return clean;
}

/**
 * Initializes Firebase Admin SDK using Application Default Credentials (ADC) ONLY.
 * Never reads static JSON service account keys and strictly targets `firestoreDatabaseId`.
 */
export function getAdminBookingFirestore(firebaseConfig: ServerBookingFirebaseConfig): Firestore {
  const dbId = assertIsolatedFirestoreDatabaseId(firebaseConfig.firestoreDatabaseId);
  const projectId = (firebaseConfig.projectId || '').trim();
  if (!projectId) {
    throw new Error('Missing Firebase projectId in firebase-applet-config.json.');
  }
  const app = getApps().length > 0 ? getApp() : initializeApp({ projectId });
  return getFirestore(app, dbId);
}

export function createAdminFirestoreBookingStore(adminDb: Firestore): ServerBookingStore {
  return {
    isRealFirestore: true,
    async runTransaction<T>(fn: (tx: ServerBookingTx) => Promise<T>): Promise<T> {
      return adminDb.runTransaction(async (fsTx) => {
        const ctx: ServerBookingTx = {
          async get(docPath: string) {
            const snap = await fsTx.get(adminDb.doc(docPath));
            return snap.exists ? (snap.data() as Record<string, unknown>) : null;
          },
          set(docPath: string, data: Record<string, unknown>) {
            fsTx.set(adminDb.doc(docPath), data);
          },
        };
        return fn(ctx);
      });
    },
  };
}

export function sanitizeId(raw: string, maxLen = 128): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, maxLen);
}

export function isValidFsId(raw: string): boolean {
  return raw.length >= 1 && raw.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(raw);
}

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

export function generateServerReceiptToken(): string {
  return `rcpt_${crypto.randomBytes(16).toString('hex')}`;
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

export function formatMinutesToHHMM(totalMin: number): string {
  const clamped = Math.max(0, Math.min(1439, Math.floor(totalMin)));
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function computeSlotSlices(startMin: number, durationMinutes: number): number[] {
  const safeDuration = Math.max(SLOT_SLICE_MINUTES, Math.min(240, Math.ceil(durationMinutes)));
  const alignedStart = Math.floor(startMin / SLOT_SLICE_MINUTES) * SLOT_SLICE_MINUTES;
  const endMin = Math.min(1440, startMin + safeDuration);
  const slices: number[] = [];
  for (let m = alignedStart; m < endMin && slices.length < MAX_SLOT_SLICES; m += SLOT_SLICE_MINUTES) {
    if (m >= 0 && m <= 1425) slices.push(m);
  }
  return slices;
}

export function buildSlotSliceLockId(staffKey: string, date: string, slotMinute: number): string {
  return `${staffKey}__${date}__${formatMinutesToSlotCode(slotMinute)}`;
}

function getDayOfWeekFromIsoDate(dateStr: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return null;
  }
  return d.getUTCDay();
}

function stripUndefined(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

class BookingDomainError extends Error {
  httpStatus: number;
  code: ServerBookingErrorCode;
  retryable: boolean;

  constructor(httpStatus: number, code: ServerBookingErrorCode, message: string, retryable = false) {
    super(message);
    this.httpStatus = httpStatus;
    this.code = code;
    this.retryable = retryable;
  }
}

/**
 * Returns non-secret CAPTCHA configuration derived from runtime Secrets and public config.
 * Never exposes or logs TURNSTILE_SECRET_KEY or RECAPTCHA_SECRET_KEY.
 */
export function getBookingCaptchaConfig(
  firebaseConfig?: Pick<ServerBookingFirebaseConfig, 'recaptchaSiteKey'>
): PublicBookingCaptchaConfig {
  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY?.trim() || '';
  const recaptchaSecret = process.env.RECAPTCHA_SECRET_KEY?.trim() || '';

  if (turnstileSecret) {
    const turnstileSiteKey = (
      process.env.TURNSTILE_SITE_KEY ||
      process.env.VITE_TURNSTILE_SITE_KEY ||
      ''
    ).trim();
    return {
      enabled: true,
      provider: 'turnstile',
      siteKey: turnstileSiteKey || null,
      siteKeyConfigured: turnstileSiteKey.length > 0,
    };
  }

  if (recaptchaSecret) {
    const recaptchaSiteKey = (
      process.env.RECAPTCHA_SITE_KEY ||
      process.env.VITE_RECAPTCHA_SITE_KEY ||
      firebaseConfig?.recaptchaSiteKey ||
      ''
    ).trim();
    return {
      enabled: true,
      provider: 'recaptcha',
      siteKey: recaptchaSiteKey || null,
      siteKeyConfigured: recaptchaSiteKey.length > 0,
    };
  }

  return {
    enabled: false,
    provider: null,
    siteKey: null,
    siteKeyConfigured: false,
  };
}

export type CaptchaVerificationOutcome =
  | { ok: true; status: 'disabled' | 'verified'; provider: BookingCaptchaProvider | null }
  | {
      ok: false;
      reason: 'site_key_missing' | 'missing_token' | 'invalid_token' | 'provider_error' | 'provider_unreachable';
      provider: BookingCaptchaProvider;
    };

async function verifyOptionalCaptchaToken(
  token: string,
  remoteIp: string,
  opts?: {
    firebaseConfig?: Pick<ServerBookingFirebaseConfig, 'recaptchaSiteKey'>;
    fetchImpl?: typeof fetch;
  }
): Promise<CaptchaVerificationOutcome> {
  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY?.trim() || '';
  const recaptchaSecret = process.env.RECAPTCHA_SECRET_KEY?.trim() || '';
  if (!turnstileSecret && !recaptchaSecret) {
    return { ok: true, status: 'disabled', provider: null };
  }

  const config = getBookingCaptchaConfig(opts?.firebaseConfig);
  const provider: BookingCaptchaProvider = turnstileSecret ? 'turnstile' : 'recaptcha';

  // Fail-closed if no token is provided
  if (!token) {
    if (!config.siteKeyConfigured) {
      return { ok: false, reason: 'site_key_missing', provider };
    }
    return { ok: false, reason: 'missing_token', provider };
  }

  if (token.length < 10 || token.length > 4096) {
    return { ok: false, reason: 'invalid_token', provider };
  }

  const fetchFn = opts?.fetchImpl ?? fetch;

  try {
    if (turnstileSecret) {
      const resp = await fetchFn('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          secret: turnstileSecret,
          response: token,
          remoteip: remoteIp,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (!resp.ok) {
        return { ok: false, reason: 'provider_error', provider: 'turnstile' };
      }
      const data = (await resp.json()) as { success?: boolean };
      return data.success === true
        ? { ok: true, status: 'verified', provider: 'turnstile' }
        : { ok: false, reason: 'invalid_token', provider: 'turnstile' };
    }

    const resp = await fetchFn('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        secret: recaptchaSecret,
        response: token,
        remoteip: remoteIp,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!resp.ok) {
      return { ok: false, reason: 'provider_error', provider: 'recaptcha' };
    }
    const data = (await resp.json()) as { success?: boolean; score?: number };
    const passed = data.success === true && (typeof data.score !== 'number' || data.score >= 0.4);
    return passed
      ? { ok: true, status: 'verified', provider: 'recaptcha' }
      : { ok: false, reason: 'invalid_token', provider: 'recaptcha' };
  } catch {
    return { ok: false, reason: 'provider_unreachable', provider };
  }
}

function classifyServerBookingError(err: unknown): ServerBookingFailureResult {
  if (err instanceof BookingDomainError) {
    return {
      ok: false,
      httpStatus: err.httpStatus,
      code: err.code,
      error: err.message,
      retryable: err.retryable,
    };
  }

  const errObj = err as { code?: string | number; message?: string } | null;
  const codeStr = String(errObj?.code || '');
  const msg = err instanceof Error ? err.message : String(err || '');

  if (
    codeStr === '14' ||
    codeStr === 'unavailable' ||
    codeStr === 'deadline-exceeded' ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('offline') ||
    msg.includes('ECONNREFUSED') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('network')
  ) {
    return {
      ok: false,
      httpStatus: 503,
      code: 'CLOUD_UNAVAILABLE',
      error: 'تعذّر الاتصال بقاعدة البيانات السحابية حالياً. يرجى المحاولة مجدداً (لم يتم تأكيد الحجز).',
      retryable: true,
    };
  }

  return {
    ok: false,
    httpStatus: 500,
    code: 'WRITE_FAILED',
    error: 'تعذّر إتمام حفظ الحجز سحابياً حالياً. لم يتم تأكيد الموعد.',
    retryable: true,
  };
}

/**
 * Core server-authoritative atomic booking processor.
 * - Ignores client-supplied prices, durations, titles, and statuses.
 * - Reads tenant, subscription, services, staff, and schedule from Firestore inside the transaction.
 * - Commits booking + per-15-min slotLocks + sanitized receipt atomically in 1 transaction.
 */
export async function processServerBookingRequest(
  rawBody: ServerBookingRequestBody,
  meta: {
    clientIp: string;
    now: Date;
    store: ServerBookingStore;
    firebaseConfig?: Pick<ServerBookingFirebaseConfig, 'recaptchaSiteKey'>;
    fetchImpl?: typeof fetch;
  }
): Promise<ServerBookingResult> {
  // 1. Honeypot & bot heuristics (layered on top of rate limits & optional CAPTCHA)
  const hp1 = typeof rawBody.honeypot === 'string' ? rawBody.honeypot.trim() : '';
  const hp2 = typeof rawBody.website === 'string' ? rawBody.website.trim() : '';
  if (hp1.length > 0 || hp2.length > 0) {
    return {
      ok: false,
      httpStatus: 400,
      code: 'BOT_REJECTED',
      error: 'تعذّر قبول الطلب.',
      retryable: false,
    };
  }

  if (rawBody.formLoadedAt !== undefined) {
    const loadedAt = Number(rawBody.formLoadedAt);
    const elapsedMs = meta.now.getTime() - loadedAt;
    if (!Number.isFinite(loadedAt) || elapsedMs < 1200 || elapsedMs > 86_400_000) {
      return {
        ok: false,
        httpStatus: 400,
        code: 'BOT_REJECTED',
        error: 'تم إرسال الطلب بسرعة غير طبيعية أو انتهت صلاحية الجلسة. يرجى المحاولة مجدداً.',
        retryable: true,
      };
    }
  }

  // 2. Strict input parsing & validation (reject malformed payloads before outbound CAPTCHA calls)
  const rawMode = rawBody.mode === undefined || rawBody.mode === null || rawBody.mode === ''
    ? 'standard'
    : typeof rawBody.mode === 'string'
    ? rawBody.mode.trim()
    : '__invalid__';
  if (rawMode !== 'standard' && rawMode !== 'custom_event' && rawMode !== 'custom_contact') {
    return {
      ok: false,
      httpStatus: 400,
      code: 'INVALID_INPUT',
      error: 'نوع الطلب غير صالح.',
      retryable: false,
    };
  }
  const isCustomEvent = rawMode === 'custom_event';
  const isCustomContact = rawMode === 'custom_contact';
  const isCustomMode = isCustomEvent || isCustomContact;

  const tenantId = typeof rawBody.tenantId === 'string' ? rawBody.tenantId.trim() : '';
  const serviceId = typeof rawBody.serviceId === 'string' ? rawBody.serviceId.trim().slice(0, 128) : '';
  const customTitle = typeof rawBody.customTitle === 'string' ? rawBody.customTitle.trim().slice(0, 140) : '';
  const staffMemberId =
    !isCustomMode && typeof rawBody.staffMemberId === 'string' && rawBody.staffMemberId.trim()
      ? rawBody.staffMemberId.trim().slice(0, 128)
      : undefined;
  const rawVisitType = typeof rawBody.visitType === 'string' ? rawBody.visitType.trim() : undefined;
  const dateStr = typeof rawBody.date === 'string' ? rawBody.date.trim() : '';
  const timeStr = typeof rawBody.time === 'string' ? rawBody.time.trim() : '';
  const customerName = typeof rawBody.customerName === 'string' ? rawBody.customerName.trim() : '';
  const customerPhone = typeof rawBody.customerPhone === 'string' ? rawBody.customerPhone.trim() : '';
  const customerEmail = typeof rawBody.customerEmail === 'string'
    ? rawBody.customerEmail.trim().replace(/[\r\n]/g, '').slice(0, 120)
    : '';
  const rawNotes = typeof rawBody.notes === 'string' ? rawBody.notes.trim().slice(0, 600) : '';

  if (!isValidFsId(tenantId)) {
    return {
      ok: false,
      httpStatus: 400,
      code: 'INVALID_INPUT',
      error: 'معرّف الموقع غير صالح.',
      retryable: false,
    };
  }

  if (customerName.length < 2 || customerName.length > 120) {
    return {
      ok: false,
      httpStatus: 400,
      code: 'INVALID_INPUT',
      error: 'يرجى إدخال اسم عميل صالح (من حرفين إلى 120 حرفاً).',
      retryable: false,
    };
  }

  const phoneDigits = customerPhone.replace(/[^0-9]/g, '');
  if (isCustomContact) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (customerEmail.length < 5 || customerEmail.length > 120 || !emailRegex.test(customerEmail)) {
      return {
        ok: false,
        httpStatus: 400,
        code: 'INVALID_INPUT',
        error: 'يرجى إدخال بريد إلكتروني صالح.',
        retryable: false,
      };
    }
    if (rawNotes.length < 3) {
      return {
        ok: false,
        httpStatus: 400,
        code: 'INVALID_INPUT',
        error: 'يرجى كتابة نص الرسالة بشكل صحيح.',
        retryable: false,
      };
    }
  } else if (customerPhone.length < 5 || customerPhone.length > 40 || phoneDigits.length < 7 || phoneDigits.length > 15) {
    return {
      ok: false,
      httpStatus: 400,
      code: 'INVALID_INPUT',
      error: 'يرجى إدخال رقم جوال صالح.',
      retryable: false,
    };
  }

  const storedCustomerPhone = isCustomContact ? customerEmail.slice(0, 40) : customerPhone;
  const notes = isCustomContact
    ? `البريد: ${customerEmail} | الرسالة: ${rawNotes.slice(0, 450)}`.slice(0, 600)
    : rawNotes;

  const dayOfWeek = getDayOfWeekFromIsoDate(dateStr);
  if (dayOfWeek === null) {
    return {
      ok: false,
      httpStatus: 400,
      code: 'INVALID_INPUT',
      error: 'صيغة التاريخ غير صالحة (YYYY-MM-DD).',
      retryable: false,
    };
  }

  const todayIso = meta.now.toISOString().slice(0, 10);
  if (dateStr < todayIso) {
    return {
      ok: false,
      httpStatus: 400,
      code: 'SCHEDULE_CLOSED',
      error: 'لا يمكن حجز موعد في تاريخ سابق.',
      retryable: false,
    };
  }

  const startMin = parseTimeToMinutes(timeStr);
  if (startMin === null) {
    return {
      ok: false,
      httpStatus: 400,
      code: 'INVALID_INPUT',
      error: 'صيغة الساعة المختارة غير صالحة (HH:mm).',
      retryable: false,
    };
  }
  const normalizedTime = formatMinutesToHHMM(startMin);

  const validVisitTypes = new Set(['in_person', 'online', 'home_visit']);
  if (!isCustomMode && rawVisitType && !validVisitTypes.has(rawVisitType)) {
    return {
      ok: false,
      httpStatus: 400,
      code: 'INVALID_INPUT',
      error: 'نوع الزيارة المختار غير صالح.',
      retryable: false,
    };
  }

  // 3. Fail-closed CAPTCHA verification (only when a secret key is configured)
  const captchaRes = await verifyOptionalCaptchaToken(
    typeof rawBody.captchaToken === 'string' ? rawBody.captchaToken.trim() : '',
    meta.clientIp,
    {
      firebaseConfig: meta.firebaseConfig,
      fetchImpl: meta.fetchImpl,
    }
  );
  if (!captchaRes.ok) {
    if (captchaRes.reason === 'site_key_missing') {
      return {
        ok: false,
        httpStatus: 503,
        code: 'CAPTCHA_NOT_CONFIGURED',
        error: 'التحقق الأمني للحجز غير مكتمل الإعداد على الخادم حالياً. يرجى التواصل مع إدارة المنصة.',
        retryable: false,
      };
    }
    if (captchaRes.reason === 'provider_error' || captchaRes.reason === 'provider_unreachable') {
      return {
        ok: false,
        httpStatus: 503,
        code: 'CAPTCHA_UNAVAILABLE',
        error: 'تعذّر الوصول إلى خدمة التحقق الأمني حالياً. يرجى إعادة المحاولة بعد قليل.',
        retryable: true,
      };
    }
    return {
      ok: false,
      httpStatus: 400,
      code: 'BOT_REJECTED',
      error:
        captchaRes.reason === 'missing_token'
          ? 'يرجى إكمال التحقق الأمني قبل إرسال طلب الحجز.'
          : 'فشل التحقق الأمني من الطلب. يرجى إعادة المحاولة.',
      retryable: true,
    };
  }

  const staffKey = staffMemberId ? sanitizeId(staffMemberId, 64) : 'any';
  const hasSpecificStaff = staffKey !== 'any';

  // Deterministic server-authoritative opaque bookingId (zero phone/email exposed, consistent across reloads/retries)
  const idemBasis = isCustomContact
    ? [
        'custom_contact',
        tenantId,
        customerEmail.toLowerCase(),
        dateStr,
        normalizedTime,
        rawNotes.slice(0, 120),
      ].join('|')
    : isCustomEvent
    ? [
        'custom_event',
        tenantId,
        serviceId.replace(/^event-/, '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || '1',
        dateStr,
        normalizedTime,
        phoneDigits.slice(-12),
      ].join('|')
    : [
        tenantId,
        staffKey,
        serviceId || 'general',
        dateStr,
        normalizedTime,
        phoneDigits.slice(-12),
      ].join('|');
  const opaqueIdemKey = `idem_${sha256Hex(idemBasis).slice(0, 24)}`;
  const bookingId = `bk_${sha256Hex(opaqueIdemKey).slice(0, 16)}`;
  const referenceCode = isCustomContact
    ? `MSG-${bookingId.slice(-6).toUpperCase()}`
    : isCustomEvent
    ? `DN-${bookingId.slice(-6).toUpperCase()}`
    : `BK-${bookingId.slice(-4).toUpperCase()}`;
  const receiptToken = generateServerReceiptToken();

  if (inFlightBookingKeys.has(opaqueIdemKey)) {
    return {
      ok: false,
      httpStatus: 409,
      code: 'DUPLICATE_IN_FLIGHT',
      error: 'جاري حفظ هذا الحجز بالفعل، يرجى الانتظار لحظة دون إعادة الإرسال.',
      retryable: false,
    };
  }

  const makeTs = () =>
    meta.store.isRealFirestore ? FieldValue.serverTimestamp() : meta.now.toISOString();

  inFlightBookingKeys.add(opaqueIdemKey);
  try {
    let reads = 0;
    let writes = 0;
    let deduplicated = false;
    let committedBooking: Record<string, unknown> | null = null;
    let committedReceipt: Record<string, unknown> | null = null;

    await meta.store.runTransaction(async (tx) => {
      reads = 0;
      writes = 0;
      deduplicated = false;

      // Step A: Authoritative tenant read from Firestore (NEVER trust client payload)
      const tenantDoc = await tx.get(`tenants/${tenantId}`);
      reads += 1;

      if (!tenantDoc) {
        throw new BookingDomainError(404, 'TENANT_NOT_FOUND', 'الموقع المطلوب غير موجود في قاعدة البيانات.');
      }

      // Check owner presence
      const ownerUid = typeof tenantDoc.ownerUid === 'string' ? tenantDoc.ownerUid.trim() : '';
      if (!ownerUid) {
        throw new BookingDomainError(
          403,
          'TENANT_OWNER_MISSING',
          'هذا الموقع غير مرتبط بصاحب حساب مفعّل بعد ولا يقبل الحجوزات حالياً.'
        );
      }

      // Check subscription active & not expired
      const subStatus = String(tenantDoc.subscriptionStatus || '');
      const subEnd = typeof tenantDoc.subscriptionEnd === 'string' ? tenantDoc.subscriptionEnd.trim().slice(0, 10) : '';
      if (subStatus !== 'active' || (subEnd && /^\d{4}-\d{2}-\d{2}$/.test(subEnd) && subEnd < todayIso)) {
        throw new BookingDomainError(
          403,
          'SUBSCRIPTION_INACTIVE',
          'اشتراك هذا الموقع متوقف أو منتهٍ حالياً ولا يمكن استقبال حجوزات جديدة.'
        );
      }

      // Check booking channel / customHtml mode authorization
      if (isCustomMode) {
        if (tenantDoc.useCustomHtml !== true) {
          throw new BookingDomainError(
            403,
            'BOOKING_DISABLED',
            'هذا المسار مخصص للقوالب المخصصة المفعّلة فقط.'
          );
        }
      } else {
        const permissions =
          tenantDoc.permissions && typeof tenantDoc.permissions === 'object'
            ? (tenantDoc.permissions as Record<string, unknown>)
            : {};
        if (permissions.bookingChannel !== 'platform') {
          throw new BookingDomainError(
            403,
            'BOOKING_DISABLED',
            'خدمة الحجز الإلكتروني عبر المنصة غير مفعّلة لهذا الموقع.'
          );
        }
      }

      // Check schedule not paused
      const schedule =
        tenantDoc.schedule && typeof tenantDoc.schedule === 'object'
          ? (tenantDoc.schedule as Record<string, unknown>)
          : {};
      if (schedule.paused === true) {
        throw new BookingDomainError(
          403,
          'SCHEDULE_PAUSED',
          'الحجوزات متوقفة مؤقتاً من قِبل صاحب الموقع حالياً.'
        );
      }

      // Handle customHtml event reservations & contact inquiries without slotLocks or working-hours rejection
      if (isCustomMode) {
        const existingCustomBk = await tx.get(`tenants/${tenantId}/bookings/${bookingId}`);
        reads += 1;

        if (existingCustomBk) {
          deduplicated = true;
          const cached = serverReceiptCache.get(bookingId);
          if (cached && cached.expiresAt > meta.now.getTime()) {
            committedBooking = cached.booking;
            committedReceipt = cached.receipt;
            return;
          }
          const existingToken =
            typeof existingCustomBk.receiptToken === 'string'
              ? existingCustomBk.receiptToken
              : '';
          const existingReceiptDoc = existingToken
            ? await tx.get(`bookingReceipts/${existingToken}`)
            : null;
          if (existingToken) reads += 1;

          committedBooking = {
            ...existingCustomBk,
            createdAt:
              typeof existingCustomBk.createdAt === 'string'
                ? existingCustomBk.createdAt
                : todayIso,
          };
          committedReceipt = existingReceiptDoc
            ? {
                ...existingReceiptDoc,
                createdAt:
                  typeof existingReceiptDoc.createdAt === 'string'
                    ? existingReceiptDoc.createdAt
                    : todayIso,
              }
            : buildPublicReceiptFromTenant(
                existingToken || receiptToken,
                committedBooking,
                tenantDoc,
                todayIso,
                isCustomContact ? 'تم استلام رسالة التواصل بنجاح.' : undefined
              );
          return;
        }

        const customServiceId = isCustomContact
          ? 'contact-inquiry'
          : `event-${serviceId.replace(/^event-/, '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || '1'}`;
        const customServiceTitle = isCustomContact
          ? `رسالة تواصل — ${customerName}`.slice(0, 160)
          : `حجز مقعد: ${customTitle || String(tenantDoc.name || 'فعالية').slice(0, 140)}`.slice(0, 160);
        const customDuration = isCustomContact ? 15 : 90;
        const customVisitType = isCustomContact ? 'online' : 'in_person';
        const enforcedStatus = 'pending';
        const enforcedSource = 'online';

        const bookingClientView = stripUndefined({
          id: bookingId,
          referenceCode,
          tenantId,
          serviceId: customServiceId,
          serviceTitle: customServiceTitle,
          serviceDuration: customDuration,
          visitType: customVisitType,
          priceTRY: 0,
          priceUSD: 0,
          date: dateStr,
          time: normalizedTime,
          customerName,
          customerPhone: storedCustomerPhone,
          notes,
          status: enforcedStatus,
          source: enforcedSource,
          receiptToken,
          receiptRevoked: false,
          idempotencyKey: opaqueIdemKey,
          createdAt: todayIso,
        });

        const bookingFirestorePayload = stripUndefined({
          id: bookingId,
          tenantId,
          referenceCode,
          serviceId: customServiceId,
          serviceTitle: customServiceTitle,
          serviceDuration: customDuration,
          visitType: customVisitType,
          priceTRY: 0,
          priceUSD: 0,
          date: dateStr,
          time: normalizedTime,
          customerName,
          customerPhone: storedCustomerPhone,
          notes,
          status: enforcedStatus,
          source: enforcedSource,
          receiptToken,
          customMode: rawMode,
          createdAt: makeTs(),
        });

        // Write 1: Private Booking / Inquiry Document
        tx.set(`tenants/${tenantId}/bookings/${bookingId}`, bookingFirestorePayload);
        writes += 1;

        // Write 2: Public Non-Sensitive Receipt Document (ZERO customerPhone/email/ownerUid!)
        const receiptClientView = buildPublicReceiptFromTenant(
          receiptToken,
          bookingClientView,
          tenantDoc,
          todayIso,
          isCustomContact ? 'تم استلام رسالة التواصل بنجاح.' : undefined
        );
        tx.set(
          `bookingReceipts/${receiptToken}`,
          stripUndefined({
            ...receiptClientView,
            createdAt: makeTs(),
            updatedAt: makeTs(),
          })
        );
        writes += 1;

        committedBooking = bookingClientView;
        committedReceipt = receiptClientView;
        return;
      }

      // Authoritative Service, Duration, and Price resolution from DB
      const rawServices = Array.isArray(tenantDoc.services)
        ? (tenantDoc.services as Array<Record<string, unknown>>)
        : [];
      const activeServices = rawServices.filter((s) => s && typeof s === 'object' && s.active !== false);

      let resolvedServiceId = 'general';
      let resolvedServiceTitle = 'حجز موعد';
      let resolvedDuration = Number(schedule.slotIntervalMinutes) || 30;
      let resolvedPriceTRY = 0;
      let resolvedPriceUSD = 0;

      if (activeServices.length > 0) {
        const matched = activeServices.find((s) => String(s.id || '') === serviceId);
        if (!matched) {
          throw new BookingDomainError(
            400,
            'INVALID_SERVICE',
            'الخدمة المطلوبة غير موجودة أو غير مفعّلة حالياً لدى هذا الموقع.'
          );
        }
        resolvedServiceId = String(matched.id);
        resolvedServiceTitle = String(matched.title || 'خدمة').slice(0, 160);
        resolvedDuration = Math.max(15, Math.min(240, Math.round(Number(matched.duration) || 30)));
        resolvedPriceTRY = Math.max(0, Number(matched.priceTRY) || 0);
        resolvedPriceUSD = Math.max(0, Number(matched.priceUSD) || 0);
      } else {
        if (serviceId && serviceId !== 'general') {
          throw new BookingDomainError(
            400,
            'INVALID_SERVICE',
            'الخدمة المطلوبة غير موجودة لدى هذا الموقع.'
          );
        }
        resolvedDuration = Math.max(15, Math.min(240, Math.round(resolvedDuration)));
      }

      // Authoritative Specialist check
      let resolvedStaffName: string | undefined;
      if (hasSpecificStaff) {
        const rawStaff = Array.isArray(tenantDoc.staffMembers)
          ? (tenantDoc.staffMembers as Array<Record<string, unknown>>)
          : [];
        const matchedStaff = rawStaff.find(
          (st) => st && typeof st === 'object' && st.active !== false && String(st.id || '') === staffMemberId
        );
        if (!matchedStaff) {
          throw new BookingDomainError(
            400,
            'INVALID_STAFF',
            'المختص المختار غير متاح حالياً لدى هذا الموقع.'
          );
        }
        resolvedStaffName = String(matchedStaff.name || '').slice(0, 120) || undefined;
      }

      // Authoritative Working Days, Closed Dates, Working Hours & Blocked Slots
      const workingDays = Array.isArray(schedule.workingDays)
        ? (schedule.workingDays as unknown[]).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
        : [1, 2, 3, 4, 5, 6];
      if (!workingDays.includes(dayOfWeek)) {
        throw new BookingDomainError(
          400,
          'SCHEDULE_CLOSED',
          'اليوم المختار خارج أيام العمل الرسمية لهذا الموقع.'
        );
      }

      const closedDates = Array.isArray(schedule.closedDates)
        ? (schedule.closedDates as unknown[]).map((d) => String(d || '').trim())
        : [];
      if (closedDates.includes(dateStr)) {
        throw new BookingDomainError(
          400,
          'SCHEDULE_CLOSED',
          'التاريخ المختار يوم إجازة/مغلق لدى هذا الموقع.'
        );
      }

      const workStartMin = parseTimeToMinutes(String(schedule.startTime || '09:00')) ?? 540;
      const workEndMin = parseTimeToMinutes(String(schedule.endTime || '18:00')) ?? 1080;
      const endMin = startMin + resolvedDuration;
      if (startMin < workStartMin || endMin > workEndMin || endMin > 1440) {
        throw new BookingDomainError(
          400,
          'OUTSIDE_WORKING_HOURS',
          'الموعد المختار أو مدة الخدمة تتجاوز ساعات العمل الرسمية للموقع.'
        );
      }

      const slices = computeSlotSlices(startMin, resolvedDuration);
      if (slices.length === 0) {
        throw new BookingDomainError(400, 'OUTSIDE_WORKING_HOURS', 'مدة الموعد غير صالحة.');
      }

      const blockedSlotsMap =
        schedule.blockedSlots && typeof schedule.blockedSlots === 'object'
          ? (schedule.blockedSlots as Record<string, unknown>)
          : {};
      const blockedForDate = Array.isArray(blockedSlotsMap[dateStr])
        ? new Set((blockedSlotsMap[dateStr] as unknown[]).map((t) => String(t || '').trim()))
        : new Set<string>();
      for (const sliceMin of slices) {
        if (blockedForDate.has(formatMinutesToHHMM(sliceMin))) {
          throw new BookingDomainError(
            400,
            'SLOT_BLOCKED',
            'هذه الساعة موقفة مؤقتاً من قِبل صاحب الموقع.'
          );
        }
      }

      // Step B: Atomic Idempotency & Overlap Check across ALL 15-min slices
      for (const sliceMin of slices) {
        const staffLockId = buildSlotSliceLockId(staffKey, dateStr, sliceMin);
        const existingStaffLock = await tx.get(`tenants/${tenantId}/slotLocks/${staffLockId}`);
        reads += 1;

        if (existingStaffLock && existingStaffLock.status !== 'cancelled') {
          if (existingStaffLock.bookingId === bookingId) {
            deduplicated = true;
            const cached = serverReceiptCache.get(bookingId);
            if (cached && cached.expiresAt > meta.now.getTime()) {
              committedBooking = cached.booking;
              committedReceipt = cached.receipt;
              return;
            }
            // Fetch existing booking doc privately inside server (1 read, 0 writes!)
            const existingBk = await tx.get(`tenants/${tenantId}/bookings/${bookingId}`);
            reads += 1;
            const existingToken =
              existingBk && typeof existingBk.receiptToken === 'string'
                ? existingBk.receiptToken
                : '';
            const existingReceiptDoc = existingToken
              ? await tx.get(`bookingReceipts/${existingToken}`)
              : null;
            if (existingToken) reads += 1;

            committedBooking = existingBk
              ? {
                  ...existingBk,
                  createdAt:
                    typeof existingBk.createdAt === 'string'
                      ? existingBk.createdAt
                      : todayIso,
                }
              : {
                  id: bookingId,
                  referenceCode,
                  tenantId,
                  serviceId: resolvedServiceId,
                  serviceTitle: resolvedServiceTitle,
                  serviceDuration: resolvedDuration,
                  staffMemberId,
                  staffMemberName: resolvedStaffName,
                  visitType: rawVisitType,
                  priceTRY: resolvedPriceTRY,
                  priceUSD: resolvedPriceUSD,
                  date: dateStr,
                  time: normalizedTime,
                  customerName,
                  customerPhone,
                  notes,
                  status: String(existingStaffLock.status || 'pending'),
                  source: 'online',
                  receiptToken: existingToken || undefined,
                  createdAt: todayIso,
                };
            committedReceipt = existingReceiptDoc
              ? {
                  ...existingReceiptDoc,
                  createdAt:
                    typeof existingReceiptDoc.createdAt === 'string'
                      ? existingReceiptDoc.createdAt
                      : todayIso,
                }
              : buildPublicReceiptFromTenant(existingToken || receiptToken, committedBooking, tenantDoc, todayIso);
            return;
          }

          throw new BookingDomainError(
            409,
            'SLOT_CONFLICT',
            'عذراً، هذا الموعد أو جزء من مدته تم حجزه للتو. يرجى اختيار ساعة أخرى متاحة.'
          );
        }

        if (hasSpecificStaff) {
          const anyLockId = buildSlotSliceLockId('any', dateStr, sliceMin);
          const existingAnyLock = await tx.get(`tenants/${tenantId}/slotLocks/${anyLockId}`);
          reads += 1;
          if (existingAnyLock && existingAnyLock.status !== 'cancelled') {
            throw new BookingDomainError(
              409,
              'SLOT_CONFLICT',
              'عذراً، هذا الموعد محجوز بالفعل. يرجى اختيار ساعة أخرى متاحة.'
            );
          }
        }
      }

      // Step C: Atomic Commit — Booking + Per-Slice SlotLocks + Sanitized Public Receipt
      const primarySlotLockId = buildSlotSliceLockId(staffKey, dateStr, slices[0]);
      const enforcedStatus = 'pending';
      const enforcedSource = 'online';

      const bookingClientView = stripUndefined({
        id: bookingId,
        referenceCode,
        tenantId,
        serviceId: resolvedServiceId,
        serviceTitle: resolvedServiceTitle,
        serviceDuration: resolvedDuration,
        staffMemberId,
        staffMemberName: resolvedStaffName,
        visitType: rawVisitType,
        priceTRY: resolvedPriceTRY,
        priceUSD: resolvedPriceUSD,
        date: dateStr,
        time: normalizedTime,
        customerName,
        customerPhone,
        notes,
        status: enforcedStatus,
        source: enforcedSource,
        receiptToken,
        receiptRevoked: false,
        idempotencyKey: opaqueIdemKey,
        createdAt: todayIso,
      });

      const bookingFirestorePayload = stripUndefined({
        id: bookingId,
        tenantId,
        referenceCode,
        serviceId: resolvedServiceId,
        serviceTitle: resolvedServiceTitle,
        serviceDuration: resolvedDuration,
        staffMemberId,
        staffMemberName: resolvedStaffName,
        visitType: rawVisitType,
        priceTRY: resolvedPriceTRY,
        priceUSD: resolvedPriceUSD,
        date: dateStr,
        time: normalizedTime,
        customerName,
        customerPhone,
        notes,
        status: enforcedStatus,
        source: enforcedSource,
        receiptToken,
        primarySlotLockId,
        createdAt: makeTs(),
      });

      // Write 1: Private Booking Document
      tx.set(`tenants/${tenantId}/bookings/${bookingId}`, bookingFirestorePayload);
      writes += 1;

      // Write 2..N: Per-15-min Immutable Slot Lock Documents (ZERO PII, ZERO receiptToken!)
      for (const sliceMin of slices) {
        const sliceLockId = buildSlotSliceLockId(staffKey, dateStr, sliceMin);
        tx.set(`tenants/${tenantId}/slotLocks/${sliceLockId}`, {
          tenantId,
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

      // Final Write: Public Non-Sensitive Receipt Document (ZERO customerPhone/ownerEmail/ownerUid!)
      const receiptClientView = buildPublicReceiptFromTenant(
        receiptToken,
        bookingClientView,
        tenantDoc,
        todayIso
      );
      tx.set(
        `bookingReceipts/${receiptToken}`,
        stripUndefined({
          ...receiptClientView,
          createdAt: makeTs(),
          updatedAt: makeTs(),
        })
      );
      writes += 1;

      committedBooking = bookingClientView;
      committedReceipt = receiptClientView;
    });

    if (!committedBooking || !committedReceipt) {
      return {
        ok: false,
        httpStatus: 500,
        code: 'WRITE_FAILED',
        error: 'تعذّر إتمام معاملة حفظ الحجز.',
        retryable: true,
      };
    }

    if (!deduplicated) {
      // Prune expired cache entries to bound memory
      if (serverReceiptCache.size > 500) {
        const nowMs = meta.now.getTime();
        for (const [k, v] of serverReceiptCache.entries()) {
          if (v.expiresAt <= nowMs) serverReceiptCache.delete(k);
        }
      }
      serverReceiptCache.set(bookingId, {
        booking: committedBooking,
        receipt: committedReceipt,
        expiresAt: meta.now.getTime() + 15 * 60_000,
      });
    }

    return {
      ok: true,
      httpStatus: deduplicated ? 200 : 201,
      deduplicated,
      booking: committedBooking,
      receipt: committedReceipt,
      firestoreStats: { reads, writes },
    };
  } catch (err) {
    return classifyServerBookingError(err);
  } finally {
    inFlightBookingKeys.delete(opaqueIdemKey);
  }
}

function buildPublicReceiptFromTenant(
  token: string,
  booking: Record<string, unknown>,
  tenantDoc: Record<string, unknown>,
  todayIso: string,
  receiptNotesOverride?: string
): Record<string, unknown> {
  const tenantName = String(tenantDoc.name || '').slice(0, 140) || 'الموقع';
  const rawCover = typeof tenantDoc.coverImage === 'string' ? tenantDoc.coverImage : '';
  const cleanCover = rawCover && !rawCover.startsWith('data:') ? rawCover.slice(0, 500) : undefined;
  const safeNotes =
    receiptNotesOverride !== undefined
      ? receiptNotesOverride.slice(0, 300)
      : typeof booking.notes === 'string'
      ? booking.notes.slice(0, 300)
      : '';

  return stripUndefined({
    token,
    bookingId: String(booking.id || ''),
    tenantId: String(booking.tenantId || ''),
    tenantSlug: String(tenantDoc.slug || ''),
    tenantName,
    tenantLogoInitials: String(tenantDoc.logoInitials || tenantName.slice(0, 2).toUpperCase()).slice(0, 12),
    tenantCoverImage: cleanCover,
    tenantAccentColor: String(tenantDoc.accentColor || '#059669').slice(0, 32),
    tenantCity: String(tenantDoc.city || '').slice(0, 120),
    tenantWhatsapp: String(tenantDoc.whatsapp || '').slice(0, 40),
    referenceCode: String(booking.referenceCode || ''),
    customerDisplayName: String(booking.customerName || ''),
    serviceTitle: String(booking.serviceTitle || ''),
    serviceDuration: Number(booking.serviceDuration) || 30,
    staffMemberName: typeof booking.staffMemberName === 'string' ? booking.staffMemberName : undefined,
    visitType: typeof booking.visitType === 'string' ? booking.visitType : undefined,
    date: String(booking.date || ''),
    time: String(booking.time || ''),
    priceTRY: Number(booking.priceTRY) || 0,
    priceUSD: Number(booking.priceUSD) || 0,
    notes: safeNotes,
    status: String(booking.status || 'pending'),
    revoked: false,
    createdAt: todayIso,
  });
}

/**
 * Registers the trusted `POST /api/bookings` route with:
 * - Dedicated 16KB body size cap
 * - Strict Content-Type validation
 * - 3-layer Rate Limiting (burst IP, sustained IP, tenant + hashed phone)
 * - Firebase Admin SDK atomic transaction targeting the isolated sub-platform database ONLY
 */
export function registerBookingRoutes(app: Express, opts: RegisterBookingRoutesOptions): void {
  // Enforce isolated database guard at startup
  assertIsolatedFirestoreDatabaseId(opts.firebaseConfig.firestoreDatabaseId);

  let lazyStore: ServerBookingStore | null = opts.customStore || null;
  const resolveStore = (): ServerBookingStore => {
    if (lazyStore) return lazyStore;
    const adminDb = getAdminBookingFirestore(opts.firebaseConfig);
    lazyStore = createAdminFirestoreBookingStore(adminDb);
    return lazyStore;
  };

  const burstIpLimiter = opts.createRateLimiter({
    windowMs: opts.rateLimitOverrides?.burstWindowMs ?? 60_000,
    max: opts.rateLimitOverrides?.burstMax ?? 5,
    keyPrefix: 'booking-burst-ip',
    message: 'طلبات حجز كثيرة خلال دقيقة واحدة. يرجى الانتظار قليلاً والمحاولة مجدداً.',
  });

  const sustainedIpLimiter = opts.createRateLimiter({
    windowMs: opts.rateLimitOverrides?.sustainedWindowMs ?? 15 * 60_000,
    max: opts.rateLimitOverrides?.sustainedMax ?? 15,
    keyPrefix: 'booking-sustained-ip',
    message: 'تم تجاوز الحد المسموح من طلبات الحجز. يرجى المحاولة لاحقاً.',
  });

  // Secondary layer: per (tenantId + hashed phone) limiter to block distributed multi-IP calendar flooding
  const phoneBuckets = new Map<string, { count: number; resetAt: number }>();
  const phoneMaxPerHour = opts.rateLimitOverrides?.phoneMaxPerHour ?? 3;
  const phoneWindowMs = 60 * 60_000;
  const phoneSweep = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of phoneBuckets.entries()) {
      if (v.resetAt <= now) phoneBuckets.delete(k);
    }
  }, 5 * 60_000);
  if (typeof phoneSweep.unref === 'function') phoneSweep.unref();

  const tenantPhoneLimiter = (req: Request, res: Response, next: () => void) => {
    const body = (req.body || {}) as ServerBookingRequestBody;
    const tenantId = typeof body.tenantId === 'string' ? body.tenantId.trim() : '';
    const isContact = body.mode === 'custom_contact';
    const identityRaw = isContact
      ? typeof body.customerEmail === 'string'
        ? body.customerEmail.trim().toLowerCase()
        : ''
      : typeof body.customerPhone === 'string'
      ? body.customerPhone.replace(/[^0-9]/g, '').slice(-12)
      : '';
    if (!tenantId || (isContact ? identityRaw.length < 5 : identityRaw.length < 7)) {
      next();
      return;
    }

    const now = (opts.nowProvider ? opts.nowProvider() : new Date()).getTime();
    const key = `${tenantId}:${sha256Hex(identityRaw).slice(0, 16)}`;
    let bucket = phoneBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + phoneWindowMs };
      phoneBuckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > phoneMaxPerHour) {
      const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        error: 'تم إرسال عدة طلبات حجز لهذا الرقم مؤخراً. يرجى الانتظار قبل إرسال طلب جديد.',
        retryable: true,
        retryAfterSeconds: retryAfterSec,
      });
      return;
    }
    next();
  };

  // Dedicated 16KB JSON body parser with clean 413 handling
  const strictBookingJson = express.json({ limit: MAX_BODY_BYTES });

  // Safe non-secret public CAPTCHA metadata endpoint for the booking form
  app.get('/api/bookings/captcha-config', (_req: Request, res: Response) => {
    const config = getBookingCaptchaConfig(opts.firebaseConfig);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      ok: true,
      ...config,
    });
  });

  app.post(
    '/api/bookings',
    burstIpLimiter,
    sustainedIpLimiter,
    (req: Request, res: Response, next) => {
      const ct = String(req.headers['content-type'] || '').toLowerCase();
      if (!ct.includes('application/json')) {
        res.status(415).json({
          ok: false,
          code: 'INVALID_INPUT',
          error: 'يجب إرسال طلب الحجز بصيغة application/json.',
          retryable: false,
        });
        return;
      }
      const contentLen = Number(req.headers['content-length'] || 0);
      if (Number.isFinite(contentLen) && contentLen > 16 * 1024) {
        res.status(413).json({
          ok: false,
          code: 'INVALID_INPUT',
          error: 'حجم بيانات الطلب يتجاوز الحد المسموح (16KB).',
          retryable: false,
        });
        return;
      }
      strictBookingJson(req, res, (err) => {
        if (err) {
          const status = (err as { status?: number }).status === 413 ? 413 : 400;
          res.status(status).json({
            ok: false,
            code: 'INVALID_INPUT',
            error:
              status === 413
                ? 'حجم بيانات الطلب يتجاوز الحد المسموح (16KB).'
                : 'بيانات JSON المرسلة غير صالحة.',
            retryable: false,
          });
          return;
        }
        next();
      });
    },
    tenantPhoneLimiter,
    async (req: Request, res: Response) => {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as ServerBookingRequestBody;
      const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').trim();
      const now = opts.nowProvider ? opts.nowProvider() : new Date();

      let store: ServerBookingStore;
      try {
        store = resolveStore();
      } catch (err) {
        res.status(503).json({
          ok: false,
          code: 'CLOUD_UNAVAILABLE',
          error: err instanceof Error ? err.message : 'تعذّر تهيئة الاتصال بقاعدة البيانات.',
          retryable: true,
        });
        return;
      }

      const result = await processServerBookingRequest(body, {
        clientIp,
        now,
        store,
        firebaseConfig: opts.firebaseConfig,
        fetchImpl: opts.fetchImpl,
      });

      if (!result.ok) {
        res.status(result.httpStatus).json({
          ok: false,
          code: result.code,
          error: result.error,
          retryable: result.retryable,
        });
        return;
      }

      if (!result.deduplicated && opts.onBookingCommitted) {
        try {
          await opts.onBookingCommitted({
            tenantId: String(result.booking.tenantId || ''),
            tenantName: String(result.receipt.tenantName || 'موقعك'),
            bookingId: String(result.booking.id || ''),
            referenceCode: String(result.booking.referenceCode || ''),
            date: String(result.booking.date || ''),
            time: String(result.booking.time || ''),
            status: String(result.booking.status || 'pending'),
          });
        } catch (notifyErr) {
          console.error('[ServerBookings] Non-fatal notification dispatch error:', notifyErr);
        }
      }

      res.status(result.httpStatus).json({
        ok: true,
        deduplicated: result.deduplicated,
        booking: result.booking,
        receipt: result.receipt,
        firestoreStats: result.firestoreStats,
      });
    }
  );
}
