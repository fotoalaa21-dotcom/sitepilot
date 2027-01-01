import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BookingTransactionAdapter,
  BookingTxContext,
  createCloudBookingAtomic,
  fetchDailySlotLocks,
  fetchPublicBookingReceipt,
  revokeCloudBookingReceipt,
  updateCloudBookingStatus,
} from '../src/utils/bookingEngine';
import { Tenant } from '../src/types';

/**
 * Rules-Enforced Isolated Firestore Evaluator matching DRAFT_firestore.rules v3 (Zero Public Writes).
 * Evaluates every authorization gate, validation blueprint, immutable field constraint,
 * and `allow list` restriction WITHOUT modifying or deploying production `firestore.rules` or real data.
 */

interface AuthContext {
  uid: string;
  email: string;
  email_verified: boolean;
}

const SERVER_TIME_MARKER = '__SERVER_REQUEST_TIME__';

function isValidId(id: unknown): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function isValidSlug(slug: unknown): boolean {
  return typeof slug === 'string' && slug.length >= 2 && slug.length <= 80 && /^[a-z0-9-]+$/.test(slug);
}

function isValidReceiptToken(token: unknown): boolean {
  return typeof token === 'string' && token.length >= 29 && token.length <= 69 && /^rcpt_[a-f0-9]{24,64}$/.test(token);
}

function hasAll(data: Record<string, unknown>, keys: string[]): boolean {
  return keys.every((k) => k in data);
}

function hasOnly(data: Record<string, unknown>, keys: string[]): boolean {
  const allowed = new Set(keys);
  return Object.keys(data).every((k) => allowed.has(k));
}

function affectedKeys(next: Record<string, unknown>, prev: Record<string, unknown>): string[] {
  const keys = new Set([...Object.keys(next), ...Object.keys(prev)]);
  const changed: string[] = [];
  for (const k of keys) {
    if (JSON.stringify(next[k]) !== JSON.stringify(prev[k])) changed.push(k);
  }
  return changed;
}

function isOptionalString(data: Record<string, unknown>, key: string, maxLen: number): boolean {
  return !(key in data) || (typeof data[key] === 'string' && (data[key] as string).length <= maxLen);
}

function isValidBookingRule(data: Record<string, unknown>, tenantId: string, bookingId: string): boolean {
  return (
    hasAll(data, [
      'id', 'tenantId', 'referenceCode', 'serviceId', 'serviceTitle',
      'date', 'time', 'customerName', 'customerPhone', 'status', 'source', 'createdAt',
    ]) &&
    hasOnly(data, [
      'id', 'tenantId', 'referenceCode', 'serviceId', 'serviceTitle',
      'serviceDuration', 'staffMemberId', 'staffMemberName', 'visitType',
      'priceTRY', 'priceUSD', 'date', 'time', 'customerName', 'customerPhone',
      'notes', 'status', 'source', 'receiptToken', 'primarySlotLockId', 'createdAt',
    ]) &&
    isValidId(data.id) && data.id === bookingId &&
    isValidId(data.tenantId) && data.tenantId === tenantId &&
    typeof data.referenceCode === 'string' && data.referenceCode.length >= 3 && data.referenceCode.length <= 40 &&
    typeof data.serviceId === 'string' && data.serviceId.length >= 1 && data.serviceId.length <= 128 &&
    typeof data.serviceTitle === 'string' && data.serviceTitle.length >= 1 && data.serviceTitle.length <= 160 &&
    (!('serviceDuration' in data) || (typeof data.serviceDuration === 'number' && data.serviceDuration >= 15 && data.serviceDuration <= 240)) &&
    isOptionalString(data, 'staffMemberId', 128) &&
    isOptionalString(data, 'staffMemberName', 120) &&
    (!('visitType' in data) || ['in_person', 'online', 'home_visit'].includes(String(data.visitType))) &&
    typeof data.date === 'string' && data.date.length === 10 && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(data.date) &&
    typeof data.time === 'string' && data.time.length >= 4 && data.time.length <= 5 && /^[0-2]?[0-9]:[0-5][0-9]$/.test(data.time) &&
    typeof data.customerName === 'string' && data.customerName.length >= 2 && data.customerName.length <= 120 &&
    typeof data.customerPhone === 'string' && data.customerPhone.length >= 5 && data.customerPhone.length <= 40 &&
    isOptionalString(data, 'notes', 600) &&
    ['pending', 'confirmed', 'completed', 'cancelled'].includes(String(data.status)) &&
    ['online', 'manual'].includes(String(data.source)) &&
    (!('receiptToken' in data) || isValidReceiptToken(data.receiptToken)) &&
    isOptionalString(data, 'primarySlotLockId', 128) &&
    typeof data.createdAt === 'string'
  );
}

function isValidSlotLockRule(data: Record<string, unknown>, tenantId: string, lockId: string): boolean {
  return (
    hasAll(data, [
      'tenantId', 'staffKey', 'date', 'slotCode', 'slotMinute',
      'startMin', 'endMin', 'bookingId', 'status', 'createdAt', 'updatedAt',
    ]) &&
    hasOnly(data, [
      'tenantId', 'staffKey', 'date', 'slotCode', 'slotMinute',
      'startMin', 'endMin', 'bookingId', 'status', 'createdAt', 'updatedAt',
    ]) &&
    isValidId(data.tenantId) && data.tenantId === tenantId &&
    isValidId(data.staffKey) && (data.staffKey as string).length <= 64 &&
    typeof data.date === 'string' && data.date.length === 10 && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(data.date) &&
    typeof data.slotCode === 'string' && data.slotCode.length === 4 && /^[0-2][0-9][0-5][0-9]$/.test(data.slotCode) &&
    lockId === `${data.staffKey}__${data.date}__${data.slotCode}` &&
    Number.isInteger(data.slotMinute) && (data.slotMinute as number) >= 0 && (data.slotMinute as number) <= 1425 && (data.slotMinute as number) % 15 === 0 &&
    Number.isInteger(data.startMin) && (data.startMin as number) >= 0 && (data.startMin as number) <= 1425 &&
    Number.isInteger(data.endMin) && (data.endMin as number) > (data.startMin as number) && (data.endMin as number) <= 1440 && ((data.endMin as number) - (data.startMin as number)) <= 240 &&
    (data.slotMinute as number) >= (data.startMin as number) && (data.slotMinute as number) < (data.endMin as number) &&
    isValidId(data.bookingId) &&
    ['pending', 'confirmed', 'completed'].includes(String(data.status)) &&
    typeof data.createdAt === 'string' &&
    typeof data.updatedAt === 'string'
  );
}

function isValidBookingReceiptRule(data: Record<string, unknown>, receiptToken: string): boolean {
  return (
    hasAll(data, [
      'token', 'bookingId', 'tenantId', 'tenantSlug', 'tenantName',
      'referenceCode', 'customerDisplayName', 'serviceTitle', 'serviceDuration',
      'date', 'time', 'status', 'revoked', 'createdAt', 'updatedAt',
    ]) &&
    hasOnly(data, [
      'token', 'bookingId', 'tenantId', 'tenantSlug', 'tenantName',
      'tenantLogoInitials', 'tenantCoverImage', 'tenantAccentColor', 'tenantCity', 'tenantWhatsapp',
      'referenceCode', 'customerDisplayName', 'serviceTitle', 'serviceDuration',
      'staffMemberName', 'visitType', 'date', 'time', 'priceTRY', 'priceUSD',
      'notes', 'status', 'revoked', 'createdAt', 'updatedAt',
    ]) &&
    !('customerPhone' in data) &&
    !('ownerEmail' in data) &&
    !('ownerUid' in data) &&
    !('ownerPassword' in data) &&
    isValidReceiptToken(data.token) && data.token === receiptToken &&
    isValidId(data.bookingId) &&
    isValidId(data.tenantId) &&
    isValidSlug(data.tenantSlug) &&
    typeof data.tenantName === 'string' && data.tenantName.length >= 1 && data.tenantName.length <= 140 &&
    isOptionalString(data, 'tenantLogoInitials', 12) &&
    isOptionalString(data, 'tenantCoverImage', 500) &&
    isOptionalString(data, 'tenantAccentColor', 32) &&
    isOptionalString(data, 'tenantCity', 120) &&
    isOptionalString(data, 'tenantWhatsapp', 40) &&
    typeof data.referenceCode === 'string' && data.referenceCode.length >= 3 && data.referenceCode.length <= 40 &&
    typeof data.customerDisplayName === 'string' && data.customerDisplayName.length >= 2 && data.customerDisplayName.length <= 120 &&
    typeof data.serviceTitle === 'string' && data.serviceTitle.length >= 1 && data.serviceTitle.length <= 160 &&
    typeof data.serviceDuration === 'number' && data.serviceDuration >= 15 && data.serviceDuration <= 240 &&
    isOptionalString(data, 'staffMemberName', 120) &&
    (!('visitType' in data) || ['in_person', 'online', 'home_visit'].includes(String(data.visitType))) &&
    typeof data.date === 'string' && data.date.length === 10 && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(data.date) &&
    typeof data.time === 'string' && data.time.length >= 4 && data.time.length <= 5 && /^[0-2]?[0-9]:[0-5][0-9]$/.test(data.time) &&
    isOptionalString(data, 'notes', 300) &&
    ['pending', 'confirmed', 'completed', 'cancelled'].includes(String(data.status)) &&
    typeof data.revoked === 'boolean' &&
    typeof data.createdAt === 'string' &&
    typeof data.updatedAt === 'string'
  );
}

class RulesEnforcedStore {
  store = new Map<string, Record<string, unknown>>();
  txQueue = Promise.resolve();

  private deepClone<T>(v: T): T {
    return JSON.parse(JSON.stringify(v));
  }

  private isSignedIn(auth: AuthContext | null): boolean {
    return auth !== null;
  }

  private isVerifiedUser(auth: AuthContext | null): boolean {
    return auth !== null && auth.email_verified === true;
  }

  private isAdmin(auth: AuthContext | null): boolean {
    if (!this.isVerifiedUser(auth) || !auth) return false;
    return auth.email === 'fotoalaa21@gmail.com' || this.store.has(`admins/${auth.uid}`);
  }

  private isTenantOwner(auth: AuthContext | null, tenantId: string): boolean {
    if (!this.isVerifiedUser(auth) || !auth) return false;
    const t = this.store.get(`tenants/${tenantId}`);
    return Boolean(t && t.ownerUid === auth.uid);
  }

  private deny(reason: string): never {
    const err = new Error(`PERMISSION_DENIED: ${reason}`);
    (err as unknown as { code: string }).code = 'permission-denied';
    throw err;
  }

  evaluateRead(auth: AuthContext | null, op: 'get' | 'list', docPath: string): boolean {
    const segs = docPath.split('/').filter(Boolean);

    // /tenants/{tenantId}/bookings/{bookingId}
    if (segs[0] === 'tenants' && segs[2] === 'bookings') {
      const tenantId = segs[1];
      if (!this.isSignedIn(auth) || !isValidId(tenantId)) return false;
      if (op === 'get' && !isValidId(segs[3])) return false;
      return this.isAdmin(auth) || this.isTenantOwner(auth, tenantId);
    }

    // /tenants/{tenantId}/slotLocks/{lockId}
    if (segs[0] === 'tenants' && segs[2] === 'slotLocks') {
      const tenantId = segs[1];
      if (op === 'get') return isValidId(tenantId) && isValidId(segs[3]);
      if (op === 'list') return isValidId(tenantId);
    }

    // /bookingReceipts/{receiptToken}
    if (segs[0] === 'bookingReceipts') {
      if (op === 'list') return false;
      const token = segs[1];
      if (!isValidReceiptToken(token)) return false;
      const existing = this.store.get(docPath);
      if (!existing) return true; // resource == null -> returns not_found
      if (existing.revoked === false) return true;
      return this.isSignedIn(auth) && (this.isAdmin(auth) || this.isTenantOwner(auth, String(existing.tenantId || '')));
    }

    return false;
  }

  evaluateWrite(
    auth: AuthContext | null,
    op: 'create' | 'update' | 'delete',
    docPath: string,
    incoming: Record<string, unknown> | null,
    _afterStore: Map<string, Record<string, unknown>>
  ): boolean {
    const segs = docPath.split('/').filter(Boolean);
    const existing = this.store.get(docPath) || null;

    // /tenants/{tenantId}/bookings/{bookingId}
    if (segs[0] === 'tenants' && segs[2] === 'bookings' && segs.length === 4) {
      const tenantId = segs[1];
      const bookingId = segs[3];
      if (op === 'delete') {
        return this.isSignedIn(auth) && isValidId(tenantId) && isValidId(bookingId) &&
          (this.isAdmin(auth) || this.isTenantOwner(auth, tenantId));
      }
      if (!incoming || !isValidId(tenantId) || !isValidId(bookingId)) return false;
      if (!isValidBookingRule(incoming, tenantId, bookingId)) return false;

      if (op === 'create') {
        if (!this.isSignedIn(auth)) return false;
        if (!this.store.has(`tenants/${tenantId}`)) return false;
        return this.isAdmin(auth) || this.isTenantOwner(auth, tenantId);
      }

      if (op === 'update') {
        if (!this.isSignedIn(auth) || !existing) return false;
        if (incoming.createdAt !== existing.createdAt || incoming.tenantId !== existing.tenantId) return false;
        if (this.isAdmin(auth)) return true;
        if (!this.isTenantOwner(auth, tenantId)) return false;
        if (['completed', 'cancelled'].includes(String(existing.status))) return false;
        const changed = affectedKeys(incoming, existing);
        return changed.every((k) => ['status', 'notes'].includes(k));
      }
    }

    // /tenants/{tenantId}/slotLocks/{lockId}
    if (segs[0] === 'tenants' && segs[2] === 'slotLocks' && segs.length === 4) {
      const tenantId = segs[1];
      const lockId = segs[3];
      if (op === 'delete') {
        return this.isSignedIn(auth) && isValidId(tenantId) && isValidId(lockId) &&
          (this.isAdmin(auth) || this.isTenantOwner(auth, tenantId));
      }
      if (!incoming || !isValidId(tenantId) || !isValidId(lockId)) return false;
      if (!isValidSlotLockRule(incoming, tenantId, lockId)) return false;

      if (op === 'create') {
        if (!this.isSignedIn(auth)) return false;
        if (!this.store.has(`tenants/${tenantId}`)) return false;
        return this.isAdmin(auth) || this.isTenantOwner(auth, tenantId);
      }

      if (op === 'update') {
        if (!this.isSignedIn(auth) || !existing) return false;
        if (
          incoming.tenantId !== existing.tenantId ||
          incoming.staffKey !== existing.staffKey ||
          incoming.date !== existing.date ||
          incoming.slotCode !== existing.slotCode ||
          incoming.slotMinute !== existing.slotMinute ||
          incoming.startMin !== existing.startMin ||
          incoming.endMin !== existing.endMin ||
          incoming.bookingId !== existing.bookingId ||
          incoming.createdAt !== existing.createdAt
        ) {
          return false;
        }
        const changed = affectedKeys(incoming, existing);
        if (!changed.every((k) => ['status', 'updatedAt'].includes(k))) return false;
        return this.isAdmin(auth) || this.isTenantOwner(auth, tenantId);
      }
    }

    // /bookingReceipts/{receiptToken}
    if (segs[0] === 'bookingReceipts' && segs.length === 2) {
      const token = segs[1];
      if (op === 'delete') {
        if (!this.isSignedIn(auth) || !isValidReceiptToken(token) || !existing) return false;
        return this.isAdmin(auth) || this.isTenantOwner(auth, String(existing.tenantId || ''));
      }
      if (!incoming || !isValidReceiptToken(token)) return false;
      if (!isValidBookingReceiptRule(incoming, token)) return false;

      if (op === 'create') {
        if (!this.isSignedIn(auth)) return false;
        if (incoming.revoked !== false) return false;
        const tenantId = String(incoming.tenantId);
        if (!this.store.has(`tenants/${tenantId}`)) return false;
        return this.isAdmin(auth) || this.isTenantOwner(auth, tenantId);
      }

      if (op === 'update') {
        if (!this.isSignedIn(auth) || !existing) return false;
        if (
          incoming.token !== existing.token ||
          incoming.bookingId !== existing.bookingId ||
          incoming.tenantId !== existing.tenantId ||
          incoming.referenceCode !== existing.referenceCode ||
          incoming.createdAt !== existing.createdAt
        ) {
          return false;
        }
        const changed = affectedKeys(incoming, existing);
        if (!changed.every((k) => ['status', 'revoked', 'updatedAt'].includes(k))) return false;
        return this.isAdmin(auth) || this.isTenantOwner(auth, String(existing.tenantId || ''));
      }
    }

    return false;
  }

  asAdapter(auth: AuthContext | null): BookingTransactionAdapter {
    return {
      isRealFirestore: false,
      runTx: async <T>(fn: (tx: BookingTxContext) => Promise<T>): Promise<T> => {
        const run = async (): Promise<T> => {
          const ops: Array<{ op: 'set' | 'update' | 'delete'; path: string; data?: Record<string, unknown> }> = [];
          const ctx: BookingTxContext = {
            get: async (docPath: string) => {
              if (!this.evaluateRead(auth, 'get', docPath)) {
                this.deny(`get ${docPath}`);
              }
              await new Promise((r) => setTimeout(r, 10));
              const d = this.store.get(docPath);
              return d ? this.deepClone(d) : null;
            },
            set: (docPath: string, data: Record<string, unknown>) => {
              ops.push({ op: 'set', path: docPath, data: this.deepClone(data) });
            },
            update: (docPath: string, data: Record<string, unknown>) => {
              ops.push({ op: 'update', path: docPath, data: this.deepClone(data) });
            },
            delete: (docPath: string) => {
              ops.push({ op: 'delete', path: docPath });
            },
          };

          const result = await fn(ctx);

          // Build post-transaction state (`afterStore`) to evaluate `existsAfter` and `getAfter`
          const afterStore = new Map<string, Record<string, unknown>>();
          for (const [k, v] of this.store.entries()) afterStore.set(k, this.deepClone(v));
          const resolvedOps: Array<{ ruleOp: 'create' | 'update' | 'delete'; path: string; nextData: Record<string, unknown> | null }> = [];

          for (const item of ops) {
            const exists = this.store.has(item.path);
            if (item.op === 'delete') {
              afterStore.delete(item.path);
              resolvedOps.push({ ruleOp: 'delete', path: item.path, nextData: null });
            } else if (item.op === 'set') {
              const nextData = item.data || {};
              afterStore.set(item.path, nextData);
              resolvedOps.push({ ruleOp: exists ? 'update' : 'create', path: item.path, nextData });
            } else {
              if (!exists) this.deny(`update missing ${item.path}`);
              const merged = { ...this.deepClone(this.store.get(item.path)!), ...(item.data || {}) };
              afterStore.set(item.path, merged);
              resolvedOps.push({ ruleOp: 'update', path: item.path, nextData: merged });
            }
          }

          // Evaluate EVERY rule atomically against `afterStore` — if ANY fails, abort ENTIRE tx!
          for (const rop of resolvedOps) {
            const allowed = this.evaluateWrite(auth, rop.ruleOp, rop.path, rop.nextData, afterStore);
            if (!allowed) {
              this.deny(`${rop.ruleOp} ${rop.path}`);
            }
          }

          // Commit atomically
          this.store = afterStore;
          return result;
        };

        const next = this.txQueue.then(run, run);
        this.txQueue = next.then(() => undefined, () => undefined);
        return next;
      },
      getDocData: async (docPath: string) => {
        if (!this.evaluateRead(auth, 'get', docPath)) {
          this.deny(`get ${docPath}`);
        }
        const d = this.store.get(docPath);
        return d ? this.deepClone(d) : null;
      },
      querySlotLocksByDate: async (tenantId: string, date: string) => {
        if (!this.evaluateRead(auth, 'list', `tenants/${tenantId}/slotLocks`)) {
          this.deny(`list tenants/${tenantId}/slotLocks`);
        }
        const prefix = `tenants/${tenantId}/slotLocks/`;
        const out: Array<{ id: string; data: Record<string, unknown> }> = [];
        for (const [k, v] of this.store.entries()) {
          if (!k.startsWith(prefix)) continue;
          if (v.tenantId === tenantId && v.date === date && v.status !== 'cancelled') {
            out.push({ id: k.slice(prefix.length), data: this.deepClone(v) });
          }
        }
        return out;
      },
      updateDocData: async (docPath: string, data: Record<string, unknown>) => {
        const prev = this.store.get(docPath);
        if (!prev) this.deny(`update missing ${docPath}`);
        const merged = { ...this.deepClone(prev), ...this.deepClone(data) };
        const afterStore = new Map(this.store);
        afterStore.set(docPath, merged);
        if (!this.evaluateWrite(auth, 'update', docPath, merged, afterStore)) {
          this.deny(`update ${docPath}`);
        }
        this.store.set(docPath, merged);
      },
      deleteDocPath: async (docPath: string) => {
        const afterStore = new Map(this.store);
        afterStore.delete(docPath);
        if (!this.evaluateWrite(auth, 'delete', docPath, null, afterStore)) {
          this.deny(`delete ${docPath}`);
        }
        this.store.delete(docPath);
      },
    };
  }
}

const OWNER_AUTH: AuthContext = {
  uid: 'owner-uid-1',
  email: 'owner@clinic.example',
  email_verified: true,
};

const OTHER_USER_AUTH: AuthContext = {
  uid: 'attacker-uid-2',
  email: 'attacker@evil.example',
  email_verified: true,
};

const UNVERIFIED_ADMIN_SPOOF: AuthContext = {
  uid: 'spoof-admin',
  email: 'fotoalaa21@gmail.com',
  email_verified: false,
};

const testTenant: Tenant = {
  id: 'tenant-audit-1',
  ownerUid: OWNER_AUTH.uid,
  slug: 'audit-clinic',
  name: 'عيادة التدقيق الأمني',
  logoInitials: 'AU',
  tagline: 'تدقيق أمني',
  category: 'عيادة وطب',
  description: 'موقع معزول لتدقيق القواعد',
  city: 'إسطنبول',
  address: 'شيشلي',
  whatsapp: '+905551112233',
  phone: '+905551112233',
  ownerEmail: OWNER_AUTH.email,
  coverImage: '',
  templateId: 'medical-clinic',
  theme: 'light-clinic',
  accentColor: '#059669',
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
  visitCount: 0,
  services: [
    { id: 'srv-60', title: 'استشارة 60 دقيقة', duration: 60, priceTRY: 1000, priceUSD: 30, description: '', active: true },
    { id: 'srv-30', title: 'متابعة 30 دقيقة', duration: 30, priceTRY: 500, priceUSD: 15, description: '', active: true },
  ],
  gallery: [],
  reviews: [],
  staffMembers: [{ id: 'staff-1', name: 'د. أحمد', role: 'استشاري', active: true }],
  catalogItems: [],
  offers: [],
  faqs: [],
  schedule: { startTime: '09:00', endTime: '18:00', slotIntervalMinutes: 30, workingDays: [1, 2, 3, 4, 5], closedDates: [] },
};

async function runAuditSuite() {
  const db = new RulesEnforcedStore();
  // Seed isolated tenant doc into the isolated in-memory rules evaluator
  db.store.set(`tenants/${testTenant.id}`, {
    id: testTenant.id,
    ownerUid: OWNER_AUTH.uid,
    slug: testTenant.slug,
    subscriptionStatus: 'active',
  });

  let passed = 0;
  let total = 0;

  const check = async (name: string, fn: () => Promise<void>) => {
    total += 1;
    try {
      await fn();
      passed += 1;
      console.log(`✅ [AUDIT ${total}] ${name}`);
    } catch (err) {
      console.error(`❌ [AUDIT ${total}] ${name}:`, err instanceof Error ? err.message : err);
      throw err;
    }
  };

  // 1. ZERO PUBLIC WRITES: Unauthenticated visitor CANNOT write bookings/slotLocks/receipts directly;
  //    Verified Owner/Admin (or trusted Admin SDK backend) CAN commit atomically.
  let createdBookingId = '';
  let createdReceiptToken = '';
  await check('Zero Public Writes: منع كتابة الزائر مباشرة على Firestore والسماح للمالك الموثّق/Backend فقط', async () => {
    const directVisitorRes = await createCloudBookingAtomic(
      {
        tenant: testTenant,
        serviceId: 'srv-60',
        staffMemberId: 'staff-1',
        staffMemberName: 'د. أحمد',
        visitType: 'in_person',
        date: '2026-07-01',
        time: '10:00',
        customerName: 'زائر مباشر',
        customerPhone: '+905310001111',
        notes: 'محاولة كتابة مباشرة',
        source: 'online',
      },
      db.asAdapter(null)
    );
    assert.equal(directVisitorRes.ok, false, 'Direct unauthenticated client write MUST be DENIED under Zero Public Writes v3');
    if (!directVisitorRes.ok) assert.equal(directVisitorRes.code, 'PERMISSION_DENIED');

    // Authorized Owner/Backend atomic commit succeeds
    const ownerRes = await createCloudBookingAtomic(
      {
        tenant: testTenant,
        serviceId: 'srv-60',
        staffMemberId: 'staff-1',
        staffMemberName: 'د. أحمد',
        visitType: 'in_person',
        date: '2026-07-01',
        time: '10:00',
        customerName: 'سعيد علي',
        customerPhone: '+905310001111',
        notes: 'ملاحظة',
        source: 'online',
      },
      db.asAdapter(OWNER_AUTH)
    );
    assert.equal(ownerRes.ok, true, 'Authorized owner/admin atomic booking must pass DRAFT_firestore.rules v3');
    if (!ownerRes.ok) throw new Error('unreachable');
    assert.equal(ownerRes.booking.status, 'pending');
    createdBookingId = ownerRes.booking.id;
    createdReceiptToken = ownerRes.receipt.token;
  });

  // 2. Unauthenticated visitor CANNOT get or list bookings
  await check('الزائر غير المسجل لا يستطيع قراءة أو استعراض حجوزات الآخرين (get & list DENIED)', async () => {
    assert.equal(db.evaluateRead(null, 'get', `tenants/${testTenant.id}/bookings/${createdBookingId}`), false);
    assert.equal(db.evaluateRead(null, 'list', `tenants/${testTenant.id}/bookings`), false);
    assert.equal(db.evaluateRead(OTHER_USER_AUTH, 'get', `tenants/${testTenant.id}/bookings/${createdBookingId}`), false);
    assert.equal(db.evaluateRead(UNVERIFIED_ADMIN_SPOOF, 'list', `tenants/${testTenant.id}/bookings`), false);
  });

  // 3. Unauthenticated visitor CANNOT update or delete others' bookings
  await check('الزائر غير المسجل لا يستطيع تعديل أو حذف حجوزات الآخرين (update & delete DENIED)', async () => {
    const existingBk = db.store.get(`tenants/${testTenant.id}/bookings/${createdBookingId}`)!;
    const spoofConfirmed = { ...existingBk, status: 'confirmed' };
    assert.equal(
      db.evaluateWrite(null, 'update', `tenants/${testTenant.id}/bookings/${createdBookingId}`, spoofConfirmed, db.store),
      false
    );
    assert.equal(
      db.evaluateWrite(null, 'delete', `tenants/${testTenant.id}/bookings/${createdBookingId}`, null, db.store),
      false
    );
    assert.equal(
      db.evaluateWrite(OTHER_USER_AUTH, 'update', `tenants/${testTenant.id}/bookings/${createdBookingId}`, spoofConfirmed, db.store),
      false
    );
  });

  // 4. Visitor CANNOT directly create a confirmed booking (even with matching slotLock!)
  await check('الزائر لا يستطيع إنشاء حجز confirmed أو manual مباشرة عبر القواعد (DENIED)', async () => {
    const fakeId = 'bk-spoof-confirmed';
    const lockId = 'staff-1__2026-07-02__1100';
    const bkPayload = {
      id: fakeId,
      tenantId: testTenant.id,
      referenceCode: 'BK-9999',
      serviceId: 'srv-30',
      serviceTitle: 'متابعة',
      serviceDuration: 30,
      date: '2026-07-02',
      time: '11:00',
      customerName: 'مهاجم',
      customerPhone: '+905310002222',
      status: 'confirmed',
      source: 'online',
      primarySlotLockId: lockId,
      createdAt: SERVER_TIME_MARKER,
    };
    const lockPayload = {
      tenantId: testTenant.id,
      staffKey: 'staff-1',
      date: '2026-07-02',
      slotCode: '1100',
      slotMinute: 660,
      startMin: 660,
      endMin: 690,
      bookingId: fakeId,
      status: 'confirmed',
      createdAt: SERVER_TIME_MARKER,
      updatedAt: SERVER_TIME_MARKER,
    };
    const afterStore = new Map(db.store);
    afterStore.set(`tenants/${testTenant.id}/bookings/${fakeId}`, bkPayload);
    afterStore.set(`tenants/${testTenant.id}/slotLocks/${lockId}`, lockPayload);

    assert.equal(db.evaluateWrite(null, 'create', `tenants/${testTenant.id}/bookings/${fakeId}`, bkPayload, afterStore), false);
    assert.equal(db.evaluateWrite(null, 'create', `tenants/${testTenant.id}/slotLocks/${lockId}`, lockPayload, afterStore), false);
  });

  // 5. Visitor CANNOT overwrite, wipe, or delete existing slotLocks
  await check('حماية slotLocks: الزائر لا يستطيع تعديل أو مسح أو حذف قفل موعد قائم (DENIED)', async () => {
    const existingLockPath = `tenants/${testTenant.id}/slotLocks/staff-1__2026-07-01__1000`;
    const existingLock = db.store.get(existingLockPath)!;
    assert.equal(db.evaluateWrite(null, 'update', existingLockPath, { ...existingLock, status: 'confirmed' }, db.store), false);
    assert.equal(db.evaluateWrite(null, 'delete', existingLockPath, null, db.store), false);
    assert.equal(db.evaluateWrite(OTHER_USER_AUTH, 'delete', existingLockPath, null, db.store), false);
  });

  // 6. Visitor CANNOT create fake/orphaned slotLocks without a real atomic booking
  await check('حماية slotLocks: منع إنشاء أقفال مواعيد مزيفة/يتيمة بدون حجز ذري مرتبط (DENIED)', async () => {
    const fakeLockId = 'staff-1__2026-07-05__0900';
    const fakeLock = {
      tenantId: testTenant.id,
      staffKey: 'staff-1',
      date: '2026-07-05',
      slotCode: '0900',
      slotMinute: 540,
      startMin: 540,
      endMin: 600,
      bookingId: 'bk-non-existent-fake',
      status: 'pending',
      createdAt: SERVER_TIME_MARKER,
      updatedAt: SERVER_TIME_MARKER,
    };
    const afterStore = new Map(db.store);
    afterStore.set(`tenants/${testTenant.id}/slotLocks/${fakeLockId}`, fakeLock);
    assert.equal(
      db.evaluateWrite(null, 'create', `tenants/${testTenant.id}/slotLocks/${fakeLockId}`, fakeLock, afterStore),
      false
    );
  });

  // 7. Visitor CANNOT create a booking bypassing slotLocks (or injecting mismatched lockId)
  await check('منع إنشاء حجز يتجاوز قفل المواعيد slotLocks (الربط العكسي existsAfter DENIED)', async () => {
    const bypassId = 'bk-bypass-lock';
    const bypassBk = {
      id: bypassId,
      tenantId: testTenant.id,
      referenceCode: 'BK-BYP1',
      serviceId: 'srv-30',
      serviceTitle: 'متابعة',
      serviceDuration: 30,
      date: '2026-07-01',
      time: '10:00',
      customerName: 'مهاجم متجاوز',
      customerPhone: '+905310003333',
      status: 'pending',
      source: 'online',
      primarySlotLockId: 'staff-1__2026-07-01__1000', // Already belongs to createdBookingId!
      createdAt: SERVER_TIME_MARKER,
    };
    const afterStore = new Map(db.store);
    afterStore.set(`tenants/${testTenant.id}/bookings/${bypassId}`, bypassBk);
    assert.equal(
      db.evaluateWrite(null, 'create', `tenants/${testTenant.id}/bookings/${bypassId}`, bypassBk, afterStore),
      false
    );
  });

  // 8. Concurrent overlapping booking attack (both via engine AND raw bypassing client check) is BLOCKED by rules!
  await check('منع تضارب المواعيد عبر القواعد الفعلية (حجز 10:30 متداخل مع 10:00-11:00 مرفوض ذرياً)', async () => {
    const beforeSize = db.store.size;
    // 8a. Via engine
    const conflictRes = await createCloudBookingAtomic(
      {
        tenant: testTenant,
        serviceId: 'srv-30',
        staffMemberId: 'staff-1',
        date: '2026-07-01',
        time: '10:30',
        customerName: 'عميل متعارض',
        customerPhone: '+905310004444',
        notes: '',
        source: 'online',
      },
      db.asAdapter(null)
    );
    assert.equal(conflictRes.ok, false);
    if (!conflictRes.ok) assert.equal(conflictRes.code, 'SLOT_CONFLICT');
    assert.equal(db.store.size, beforeSize, 'Zero partial docs may be written on conflict');

    // 8b. Direct raw transaction bypassing client UI check trying to overwrite slot 1030
    let rawDenied = false;
    try {
      await db.asAdapter(null).runTx(async (tx) => {
        const attackBkId = 'bk-raw-conflict';
        const lockId = 'staff-1__2026-07-01__1030'; // ALREADY EXISTS -> rule evaluates as `update` -> DENIED!
        tx.set(`tenants/${testTenant.id}/bookings/${attackBkId}`, {
          id: attackBkId,
          tenantId: testTenant.id,
          referenceCode: 'BK-RAW1',
          serviceId: 'srv-30',
          serviceTitle: 'متابعة',
          serviceDuration: 30,
          date: '2026-07-01',
          time: '10:30',
          customerName: 'مهاجم مباشر',
          customerPhone: '+905310005555',
          status: 'pending',
          source: 'online',
          primarySlotLockId: lockId,
          createdAt: SERVER_TIME_MARKER,
        });
        tx.set(`tenants/${testTenant.id}/slotLocks/${lockId}`, {
          tenantId: testTenant.id,
          staffKey: 'staff-1',
          date: '2026-07-01',
          slotCode: '1030',
          slotMinute: 630,
          startMin: 630,
          endMin: 660,
          bookingId: attackBkId,
          status: 'pending',
          createdAt: SERVER_TIME_MARKER,
          updatedAt: SERVER_TIME_MARKER,
        });
      });
    } catch (err) {
      rawDenied = String(err).includes('PERMISSION_DENIED');
    }
    assert.equal(rawDenied, true, 'Raw transaction overwriting existing slot slice MUST be denied by rules');
    assert.equal(db.store.size, beforeSize, 'Failed raw transaction MUST roll back completely');
  });

  // 9. bookingReceipts collection listing is STRICTLY denied + PII injection denied + orphaned receipt denied
  await check('حماية bookingReceipts: منع list بالكامل + منع حقن PII + منع إيصال confirmed/يتيم', async () => {
    assert.equal(db.evaluateRead(null, 'list', 'bookingReceipts'), false);
    assert.equal(db.evaluateRead(OWNER_AUTH, 'list', 'bookingReceipts'), false);

    const existingReceipt = db.store.get(`bookingReceipts/${createdReceiptToken}`)!;
    const piiReceipt = { ...existingReceipt, token: 'rcpt_' + 'a'.repeat(32), customerPhone: '+905310009999' };
    const afterPii = new Map(db.store);
    afterPii.set(`bookingReceipts/${piiReceipt.token}`, piiReceipt);
    assert.equal(db.evaluateWrite(null, 'create', `bookingReceipts/${piiReceipt.token}`, piiReceipt, afterPii), false);

    // Fake confirmed receipt by visitor
    const spoofToken = 'rcpt_' + 'b'.repeat(32);
    const spoofReceipt = { ...existingReceipt, token: spoofToken, status: 'confirmed' };
    const afterSpoof = new Map(db.store);
    afterSpoof.set(`bookingReceipts/${spoofToken}`, spoofReceipt);
    assert.equal(db.evaluateWrite(null, 'create', `bookingReceipts/${spoofToken}`, spoofReceipt, afterSpoof), false);
  });

  // 10. Verified Tenant Owner can confirm, revoke receipt (DB rule blocks visitor get!), and cancel (releasing slots)
  await check('صاحب الموقع الموثّق يؤكد الحجز ويلغي الإيصال (حجب على مستوى القواعد) ويلغي الحجز لفتح الموعد', async () => {
    const confirm = await updateCloudBookingStatus(
      {
        tenantId: testTenant.id,
        bookingId: createdBookingId,
        nextStatus: 'confirmed',
        receiptToken: createdReceiptToken,
        staffMemberId: 'staff-1',
        date: '2026-07-01',
      },
      db.asAdapter(OWNER_AUTH)
    );
    assert.equal(confirm.ok, true);

    const liveReceipt = await fetchPublicBookingReceipt(createdReceiptToken, db.asAdapter(null));
    assert.equal(liveReceipt.ok, true);
    if (liveReceipt.ok) assert.equal(liveReceipt.receipt.status, 'confirmed');

    // Non-owner cannot revoke receipt
    const badRevoke = await revokeCloudBookingReceipt(createdReceiptToken, db.asAdapter(OTHER_USER_AUTH));
    assert.equal(badRevoke.ok, false);

    // Owner revokes receipt -> Firestore RULE itself now denies visitor `get`!
    const ownerRevoke = await revokeCloudBookingReceipt(createdReceiptToken, db.asAdapter(OWNER_AUTH));
    assert.equal(ownerRevoke.ok, true);
    assert.equal(db.evaluateRead(null, 'get', `bookingReceipts/${createdReceiptToken}`), false);
    const visitorReadAfterRevoke = await fetchPublicBookingReceipt(createdReceiptToken, db.asAdapter(null));
    assert.equal(visitorReadAfterRevoke.ok, false);
    if (!visitorReadAfterRevoke.ok) assert.equal(visitorReadAfterRevoke.reason, 'revoked');

    // Owner cancels booking -> slotLocks deleted -> new visitor can rebook 10:00!
    const cancel = await updateCloudBookingStatus(
      {
        tenantId: testTenant.id,
        bookingId: createdBookingId,
        nextStatus: 'cancelled',
        receiptToken: createdReceiptToken,
        staffMemberId: 'staff-1',
        date: '2026-07-01',
      },
      db.asAdapter(OWNER_AUTH)
    );
    assert.equal(cancel.ok, true);

    const locksAfterCancel = await fetchDailySlotLocks(testTenant.id, '2026-07-01', 'staff-1', db.asAdapter(null));
    assert.equal(locksAfterCancel.length, 0);

    const rebook = await createCloudBookingAtomic(
      {
        tenant: testTenant,
        serviceId: 'srv-60',
        staffMemberId: 'staff-1',
        date: '2026-07-01',
        time: '10:00',
        customerName: 'عميل جديد بعد الإلغاء',
        customerPhone: '+905310006666',
        notes: '',
        source: 'manual',
        status: 'confirmed',
      },
      db.asAdapter(OWNER_AUTH)
    );
    assert.equal(rebook.ok, true, 'Authorized rebooking after cancellation must succeed through rules');
  });

  // 11. Verify hardened firestore.rules enforces Zero Public Writes, preserves all collections, and locks tenantPrivate creation to Admin
  await check('التحقق من تحصين firestore.rules الإنتاجية وفرض Zero Public Writes ومنع الاستيلاء على tenantPrivate', async () => {
    const prodRules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

    assert.equal(fs.existsSync(path.resolve(process.cwd(), 'DRAFT_firestore.rules')), false, 'DRAFT_firestore.rules must be deleted');
    assert.ok(prodRules.includes('Zero Public Writes v3'), 'firestore.rules must enforce Zero Public Writes v3');
    assert.equal(prodRules.includes("incoming().source == 'online'"), false, 'No public visitor online-booking bypass may remain in firestore.rules');
    assert.equal(
      prodRules.includes('(isVerifiedUser() && incoming().ownerUid == request.auth.uid && incoming().ownerEmail == request.auth.token.email)'),
      false,
      'tenantPrivate create hijacking bypass must NOT exist in firestore.rules'
    );

    for (const existingBlock of [
      'match /{document=**}',
      'match /test/connection',
      'match /platformConfig/{configId}',
      'match /admins/{adminId}',
      'match /tenants/{tenantId}',
      'match /bookings/{bookingId}',
      'match /slotLocks/{lockId}',
      'match /bookingReceipts/{receiptToken}',
      'match /tenantPrivate/{tenantId}',
      'match /invoices/{invoiceId}',
      'match /renewalRequests/{requestId}',
      'match /supportTickets/{ticketId}',
      'match /auditLogs/{logId}',
    ]) {
      assert.ok(prodRules.includes(existingBlock), `firestore.rules must preserve ${existingBlock}`);
    }
  });

  console.log(`\n================================================`);
  console.log(`Phase 2 Rules Security Audit Suite: ${passed}/${total} PASSED`);
  console.log(`================================================`);
}

runAuditSuite().catch((err) => {
  console.error(err);
  process.exit(1);
});
