import { type Express, type Request, type Response } from 'express';
import { FieldPath, type CollectionReference, type DocumentReference, type Firestore } from 'firebase-admin/firestore';
import {
  getAdminBookingFirestore,
  type ServerBookingFirebaseConfig,
  type ServerBookingRateLimiterFactory,
} from './serverBookings.js';

export interface VerifiedFirebaseUser {
  email: string;
  uid: string;
  emailVerified: boolean;
  isAdmin?: boolean;
}

export interface RegisterAdminBackupRoutesOptions {
  firebaseConfig: ServerBookingFirebaseConfig;
  superAdminEmail: string;
  verifyFirebaseUserBearer: (req: Request) => Promise<VerifiedFirebaseUser | null>;
  createRateLimiter: ServerBookingRateLimiterFactory;
}

export interface ReadOnlyDocSnapshotLike {
  id: string;
  data: () => Record<string, unknown> | undefined;
  ref: ReadOnlyDocRefLike;
}

export interface ReadOnlyQuerySnapshotLike {
  docs: ReadOnlyDocSnapshotLike[];
  empty: boolean;
  size: number;
}

export interface ReadOnlyCollectionRefLike {
  id: string;
  path?: string;
  orderBy?: (field: unknown) => {
    limit: (n: number) => {
      startAfter?: (docId: string) => { get: () => Promise<ReadOnlyQuerySnapshotLike> };
      get: () => Promise<ReadOnlyQuerySnapshotLike>;
    };
  };
  limit?: (n: number) => { get: () => Promise<ReadOnlyQuerySnapshotLike> };
  get: () => Promise<ReadOnlyQuerySnapshotLike>;
}

export interface ReadOnlyDocRefLike {
  id: string;
  path?: string;
  listCollections: () => Promise<ReadOnlyCollectionRefLike[]>;
}

export interface ReadOnlyFirestoreLike {
  listCollections: () => Promise<ReadOnlyCollectionRefLike[]>;
}

export interface ExportedDocumentNode {
  data: Record<string, unknown>;
  subcollections?: Record<string, Record<string, ExportedDocumentNode>>;
}

export interface FirestoreBackupStats {
  topLevelCollections: number;
  totalSubcollections: number;
  totalDocuments: number;
  estimatedDocumentReads: number;
  estimatedReadUnits4KiB: number;
  strippedFieldsCount: number;
  excludedCollections: string[];
  truncated: boolean;
}

export interface FirestoreBackupPayload {
  schemaVersion: string;
  platform: string;
  mode: 'read_only_firestore_export';
  exportedAt: string;
  exportedBy: string;
  stats: FirestoreBackupStats;
  collections: Record<string, Record<string, ExportedDocumentNode>>;
}

export interface ExportFirestoreBackupOptions {
  exportedBy: string;
  maxDepth?: number;
  maxDocuments?: number;
  pageSize?: number;
  concurrency?: number;
}

const DEFAULT_MAX_DEPTH = 6;
const DEFAULT_MAX_DOCUMENTS = 25_000;
const DEFAULT_PAGE_SIZE = 500;
const DEFAULT_CONCURRENCY = 8;

/**
 * Collections that store private server secrets or browser Web Push encryption keys.
 * Excluded completely before reading (0 Firestore reads spent, 0 chance of leakage).
 */
const EXCLUDED_COLLECTION_NAMES = new Set([
  'systemprivate',
  'adminpushdevices',
  'pushdevices',
  'customerpush',
  'secrets',
  'serversecrets',
  'credentials',
  'tokens',
  'sessions',
  'vapid',
  'vapidconfig',
  'apikeys',
  'oauth',
  'oauthtokens',
  'passwords',
]);

/**
 * Explicitly allowed collections that contain "private" in their name but hold
 * non-secret business ownership metadata (sensitive fields inside them are still scrubbed).
 */
const ALLOWED_PRIVATE_NAMED_COLLECTIONS = new Set(['tenantprivate']);

const EXCLUDED_COLLECTION_PATTERN =
  /(secret|credential|token|session|vapid|keystore|pushdevice|customerpush|password|apikey|privatekey|oauth)/i;

/**
 * Field names (normalized lowercase without underscores/hyphens) that must NEVER
 * appear in a backup JSON.
 */
const SENSITIVE_FIELD_EXACT = new Set([
  'password',
  'passwd',
  'passcode',
  'pwd',
  'pass',
  'secret',
  'secrets',
  'token',
  'tokens',
  'auth',
  'keys',
  'secretkey',
  'pin',
  'otp',
  'salt',
  'hash',
  'passwordhash',
  'passhash',
  'p256dh',
  'vapid',
  'jwt',
  'cookie',
  'cookies',
  'csrf',
  'csrftoken',
  'authorization',
  'credential',
  'credentials',
  'subscriptionkeys',
]);

const SENSITIVE_FIELD_SUBSTRING_PATTERN =
  /(password|passwd|passcode|secret|apikey|privatekey|signingkey|vapid|p256dh|authkey|credential|accesstoken|refreshtoken|idtoken|customtoken|sessiontoken|authtoken|bearertoken|fcmtoken|pushtoken|resettoken|verifytoken|verificationtoken|oauthtoken|csrf|cookie|sessionid|jwt|encryptionkey|masterkey|webhookkey)/i;

/**
 * Defense-in-depth value detection so raw private keys, JWTs, or secret API keys
 * are omitted even if stored under an unexpected field name.
 */
const SECRET_VALUE_PATTERNS: RegExp[] = [
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/i,
  /^eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}$/,
  /\bAIza[0-9A-Za-z_-]{30,}\b/,
  /\bsk-[A-Za-z0-9_-]{20,}\b/,
  /\bghp_[A-Za-z0-9]{20,}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,
  /^Bearer\s+[A-Za-z0-9._-]{20,}$/i,
];

export function isExcludedBackupCollection(collectionId: string): boolean {
  const normalized = String(collectionId || '').trim().toLowerCase();
  if (!normalized) return true;
  if (ALLOWED_PRIVATE_NAMED_COLLECTIONS.has(normalized)) return false;
  if (EXCLUDED_COLLECTION_NAMES.has(normalized)) return true;
  return EXCLUDED_COLLECTION_PATTERN.test(normalized);
}

export function isSensitiveFieldName(fieldName: string): boolean {
  const normalized = String(fieldName || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
  if (!normalized) return false;
  if (SENSITIVE_FIELD_EXACT.has(normalized)) return true;
  return SENSITIVE_FIELD_SUBSTRING_PATTERN.test(normalized);
}

export function looksLikeSecretValue(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 16) return false;
  return SECRET_VALUE_PATTERNS.some((pattern) => pattern.test(trimmed));
}

function isFirestoreTimestampLike(
  val: unknown
): val is { toDate: () => Date; seconds?: number; nanoseconds?: number } {
  return (
    val !== null &&
    typeof val === 'object' &&
    typeof (val as { toDate?: unknown }).toDate === 'function'
  );
}

function isFirestoreGeoPointLike(
  val: unknown
): val is { latitude: number; longitude: number } {
  return (
    val !== null &&
    typeof val === 'object' &&
    typeof (val as { latitude?: unknown }).latitude === 'number' &&
    typeof (val as { longitude?: unknown }).longitude === 'number' &&
    Object.keys(val as Record<string, unknown>).length <= 3
  );
}

function isFirestoreDocRefLike(val: unknown): val is { path: string; firestore: unknown } {
  return (
    val !== null &&
    typeof val === 'object' &&
    typeof (val as { path?: unknown }).path === 'string' &&
    'firestore' in (val as Record<string, unknown>)
  );
}

export function sanitizeFirestoreValueForBackup(
  value: unknown,
  counter: { stripped: number },
  depth = 0
): unknown {
  if (depth > 24) return undefined;
  if (value === null || value === undefined) return value;

  if (typeof value === 'string') {
    if (looksLikeSecretValue(value)) {
      counter.stripped += 1;
      return undefined;
    }
    return value;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }

  if (Buffer.isBuffer(value) || value instanceof Uint8Array) {
    // Do not export raw binary key material or blobs
    counter.stripped += 1;
    return undefined;
  }

  if (isFirestoreTimestampLike(value)) {
    try {
      return value.toDate().toISOString();
    } catch {
      return null;
    }
  }

  if (isFirestoreDocRefLike(value)) {
    return { _type: 'reference', path: value.path };
  }

  if (isFirestoreGeoPointLike(value)) {
    return { _type: 'geopoint', latitude: value.latitude, longitude: value.longitude };
  }

  if (Array.isArray(value)) {
    const out: unknown[] = [];
    for (const item of value) {
      const cleaned = sanitizeFirestoreValueForBackup(item, counter, depth + 1);
      if (cleaned !== undefined) {
        out.push(cleaned);
      }
    }
    return out;
  }

  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      if (isSensitiveFieldName(k)) {
        counter.stripped += 1;
        continue;
      }
      const cleaned = sanitizeFirestoreValueForBackup(v, counter, depth + 1);
      if (cleaned !== undefined) {
        out[k] = cleaned;
      }
    }
    return out;
  }

  return undefined;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return [];
  const results = new Array<R>(items.length);
  let nextIdx = 0;

  async function worker(): Promise<void> {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await fn(items[idx]);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

async function readCollectionDocsPaginated(
  colRef: ReadOnlyCollectionRefLike,
  pageSize: number,
  remainingBudget: number
): Promise<{ docs: ReadOnlyDocSnapshotLike[]; emptyQueries: number; truncated: boolean }> {
  if (remainingBudget <= 0) {
    return { docs: [], emptyQueries: 0, truncated: true };
  }

  const allDocs: ReadOnlyDocSnapshotLike[] = [];
  let emptyQueries = 0;
  let truncated = false;

  // Use deterministic documentId pagination when supported by the real Admin SDK
  if (typeof colRef.orderBy === 'function') {
    let lastDocId: string | null = null;
    while (true) {
      const batchLimit = Math.min(pageSize, remainingBudget - allDocs.length);
      if (batchLimit <= 0) {
        truncated = true;
        break;
      }
      const ordered = colRef.orderBy(FieldPath.documentId()).limit(batchLimit);
      const snap: ReadOnlyQuerySnapshotLike =
        lastDocId && typeof ordered.startAfter === 'function'
          ? await ordered.startAfter(lastDocId).get()
          : await ordered.get();

      if (snap.empty || snap.docs.length === 0) {
        if (allDocs.length === 0) emptyQueries += 1;
        break;
      }

      allDocs.push(...snap.docs);
      lastDocId = snap.docs[snap.docs.length - 1].id;

      if (snap.docs.length < batchLimit) {
        break;
      }

      if (allDocs.length >= remainingBudget) {
        truncated = true;
        break;
      }
    }
    return { docs: allDocs, emptyQueries, truncated };
  }

  // Fallback for minimal read-only test adapters
  const snap = await colRef.get();
  if (snap.empty || snap.docs.length === 0) {
    return { docs: [], emptyQueries: 1, truncated: false };
  }
  if (snap.docs.length > remainingBudget) {
    return { docs: snap.docs.slice(0, remainingBudget), emptyQueries: 0, truncated: true };
  }
  return { docs: snap.docs, emptyQueries: 0, truncated: false };
}

/**
 * Strictly read-only recursive Firestore backup exporter.
 * - Traverses all top-level collections and nested subcollections up to `maxDepth`.
 * - NEVER writes, updates, or deletes any Firestore document.
 * - Skips private secret/push-key collections before querying them.
 * - Strips all sensitive fields (passwords, tokens, secret keys, push keys) recursively.
 */
export async function exportFirestoreReadOnlyBackup(
  db: ReadOnlyFirestoreLike,
  opts: ExportFirestoreBackupOptions
): Promise<FirestoreBackupPayload> {
  const maxDepth = Math.max(1, Math.min(opts.maxDepth ?? DEFAULT_MAX_DEPTH, 10));
  const maxDocuments = Math.max(1, Math.min(opts.maxDocuments ?? DEFAULT_MAX_DOCUMENTS, 100_000));
  const pageSize = Math.max(50, Math.min(opts.pageSize ?? DEFAULT_PAGE_SIZE, 1000));
  const concurrency = Math.max(1, Math.min(opts.concurrency ?? DEFAULT_CONCURRENCY, 16));

  const counter = { stripped: 0 };
  const excludedSet = new Set<string>();
  let totalDocuments = 0;
  let totalSubcollections = 0;
  let estimatedDocumentReads = 0;
  let estimatedReadUnits4KiB = 0;
  let truncated = false;

  async function exportCollection(
    colRef: ReadOnlyCollectionRefLike,
    depth: number
  ): Promise<Record<string, ExportedDocumentNode>> {
    const remaining = maxDocuments - totalDocuments;
    if (remaining <= 0) {
      truncated = true;
      return {};
    }

    const { docs, emptyQueries, truncated: colTruncated } = await readCollectionDocsPaginated(
      colRef,
      pageSize,
      remaining
    );
    if (colTruncated) truncated = true;
    estimatedDocumentReads += docs.length + emptyQueries;
    if (emptyQueries > 0) {
      estimatedReadUnits4KiB += emptyQueries;
    }

    const entries = await mapWithConcurrency(docs, concurrency, async (docSnap) => {
      totalDocuments += 1;
      const rawData = docSnap.data() || {};
      const cleanedData = sanitizeFirestoreValueForBackup(rawData, counter) as Record<
        string,
        unknown
      >;
      const approxBytes = Buffer.byteLength(JSON.stringify(cleanedData || {}), 'utf8');
      estimatedReadUnits4KiB += Math.max(1, Math.ceil(approxBytes / 4096));

      const node: ExportedDocumentNode = {
        data: cleanedData || {},
      };

      if (depth < maxDepth && totalDocuments < maxDocuments) {
        const subCols = await docSnap.ref.listCollections();
        if (subCols.length > 0) {
          const subMap: Record<string, Record<string, ExportedDocumentNode>> = {};
          for (const subCol of subCols) {
            if (isExcludedBackupCollection(subCol.id)) {
              excludedSet.add(subCol.id);
              continue;
            }
            totalSubcollections += 1;
            subMap[subCol.id] = await exportCollection(subCol, depth + 1);
          }
          if (Object.keys(subMap).length > 0) {
            node.subcollections = subMap;
          }
        }
      }

      return [docSnap.id, node] as const;
    });

    const out: Record<string, ExportedDocumentNode> = {};
    for (const [docId, node] of entries) {
      out[docId] = node;
    }
    return out;
  }

  const rootCollections = await db.listCollections();
  const collectionsOut: Record<string, Record<string, ExportedDocumentNode>> = {};

  for (const colRef of rootCollections) {
    if (isExcludedBackupCollection(colRef.id)) {
      excludedSet.add(colRef.id);
      continue;
    }
    collectionsOut[colRef.id] = await exportCollection(colRef, 1);
  }

  return {
    schemaVersion: '1.0.0',
    platform: 'SitePilot',
    mode: 'read_only_firestore_export',
    exportedAt: new Date().toISOString(),
    exportedBy: opts.exportedBy,
    stats: {
      topLevelCollections: Object.keys(collectionsOut).length,
      totalSubcollections,
      totalDocuments,
      estimatedDocumentReads,
      estimatedReadUnits4KiB,
      strippedFieldsCount: counter.stripped,
      excludedCollections: Array.from(excludedSet).sort(),
      truncated,
    },
    collections: collectionsOut,
  };
}

function formatBackupFilenameDate(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Istanbul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value || '2026';
    const m = parts.find((p) => p.type === 'month')?.value || '01';
    const d = parts.find((p) => p.type === 'day')?.value || '01';
    return `${y}-${m}-${d}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function wrapAdminFirestoreReadOnly(db: Firestore): ReadOnlyFirestoreLike {
  const wrapCol = (col: CollectionReference): ReadOnlyCollectionRefLike => ({
    id: col.id,
    path: col.path,
    orderBy: (field: unknown) => {
      const q = col.orderBy(field as FieldPath);
      return {
        limit: (n: number) => {
          const limited = q.limit(n);
          return {
            startAfter: (docId: string) => ({
              get: async () => {
                const snap = await limited.startAfter(docId).get();
                return wrapSnap(snap);
              },
            }),
            get: async () => {
              const snap = await limited.get();
              return wrapSnap(snap);
            },
          };
        },
      };
    },
    get: async () => wrapSnap(await col.get()),
  });

  const wrapDocRef = (ref: DocumentReference): ReadOnlyDocRefLike => ({
    id: ref.id,
    path: ref.path,
    listCollections: async () => {
      const cols = await ref.listCollections();
      return cols.map(wrapCol);
    },
  });

  const wrapSnap = (
    snap: Awaited<ReturnType<CollectionReference['get']>>
  ): ReadOnlyQuerySnapshotLike => ({
    empty: snap.empty,
    size: snap.size,
    docs: snap.docs.map((d) => ({
      id: d.id,
      data: () => d.data() as Record<string, unknown> | undefined,
      ref: wrapDocRef(d.ref),
    })),
  });

  return {
    listCollections: async () => {
      const cols = await db.listCollections();
      return cols.map(wrapCol);
    },
  };
}

export function registerAdminBackupRoutes(
  app: Express,
  opts: RegisterAdminBackupRoutesOptions
): void {
  const backupRateLimiter = opts.createRateLimiter({
    windowMs: 10 * 60_000,
    max: 6,
    keyPrefix: 'admin-firestore-backup',
    message: 'تم تجاوز الحد المسموح لتنزيل النسخ الاحتياطية مؤقتاً. يرجى الانتظار بضع دقائق.',
  });

  const normalizedSuperAdmin = opts.superAdminEmail.trim().toLowerCase();

  app.get('/api/admin/firestore-backup', backupRateLimiter, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const user = await opts.verifyFirebaseUserBearer(req);
    if (!user) {
      res.status(401).json({ error: 'غير مصرح — يرجى تسجيل الدخول بحساب المدير العام أولاً.' });
      return;
    }

    const isAllowedAdmin =
      user.isAdmin === true ||
      (user.emailVerified && user.email.trim().toLowerCase() === normalizedSuperAdmin);
    if (!isAllowedAdmin) {
      res.status(403).json({ error: 'مرفوض — هذه العملية مخصصة لحساب المدير العام المعتمد فقط.' });
      return;
    }

    try {
      const adminDb = getAdminBookingFirestore(opts.firebaseConfig);
      const readOnlyDb = wrapAdminFirestoreReadOnly(adminDb);
      const payload = await exportFirestoreReadOnlyBackup(readOnlyDb, {
        exportedBy: user.email,
      });

      const filename = `sitepilot-firestore-backup-${formatBackupFilenameDate()}.json`;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('X-Backup-Documents', String(payload.stats.totalDocuments));
      res.setHeader('X-Backup-Subcollections', String(payload.stats.totalSubcollections));
      res.setHeader('X-Backup-Estimated-Reads', String(payload.stats.estimatedDocumentReads));
      res.setHeader('X-Backup-Read-Units', String(payload.stats.estimatedReadUnits4KiB));
      res.status(200).send(`${JSON.stringify(payload, null, 2)}\n`);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      const isPermissionDenied =
        message.includes('PERMISSION_DENIED') || message.includes('7 PERMISSION_DENIED');
      res.status(isPermissionDenied ? 503 : 500).json({
        error: isPermissionDenied
          ? 'تعذّر قراءة قاعدة البيانات من الخادم لعدم توفر صلاحية القراءة لحساب الخدمة.'
          : 'تعذّر إنشاء النسخة الاحتياطية من قاعدة البيانات حالياً.',
      });
    }
  });
}
