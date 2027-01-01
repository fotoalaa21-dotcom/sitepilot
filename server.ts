import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import path from 'node:path';
import tls from 'node:tls';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import compression from 'compression';
import express, { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { registerPushAndNotificationRoutes } from './serverPush.js';
import { registerBookingRoutes } from './serverBookings.js';
import { registerAdminBackupRoutes } from './serverBackup.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ISOLATED_FIRESTORE_DB_ID = 'ai-studio-websaaspro-a5bfc592-f9c4-47f5-8315-103294b3ea8b';
const GEMINI_FAST_MODEL = 'gemini-3.5-flash-lite';
const SUPER_ADMIN_EMAIL = (
  process.env.SUPER_ADMIN_EMAIL ||
  process.env.VITE_SUPER_ADMIN_EMAIL ||
  'fotoalaa21@gmail.com'
)
  .trim()
  .toLowerCase();

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
  recaptchaSiteKey?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  let fileCfg: Partial<FirebaseAppletConfig> = {};
  try {
    if (fs.existsSync(cfgPath)) {
      const raw = fs.readFileSync(cfgPath, 'utf-8');
      fileCfg = JSON.parse(raw) as Partial<FirebaseAppletConfig>;
    }
  } catch {
    fileCfg = {};
  }

  return {
    projectId: (
      process.env.FIREBASE_PROJECT_ID ||
      process.env.VITE_FIREBASE_PROJECT_ID ||
      fileCfg.projectId ||
      ''
    ).trim(),
    apiKey: (
      process.env.FIREBASE_API_KEY ||
      process.env.VITE_FIREBASE_API_KEY ||
      fileCfg.apiKey ||
      ''
    ).trim(),
    firestoreDatabaseId: (
      process.env.FIREBASE_DATABASE_ID ||
      process.env.VITE_FIREBASE_DATABASE_ID ||
      fileCfg.firestoreDatabaseId ||
      '(default)'
    ).trim(),
    recaptchaSiteKey: (
      process.env.RECAPTCHA_SITE_KEY ||
      process.env.VITE_RECAPTCHA_SITE_KEY ||
      fileCfg.recaptchaSiteKey ||
      ''
    ).trim(),
  };
}

const firebaseConfig = loadFirebaseConfig();

async function getSafeMainSiteUrl(): Promise<string> {
  const raw = (process.env.MAIN_SITE_URL || '').trim();
  if (!raw) {
    throw new Error('MAIN_SITE_URL_NOT_CONFIGURED');
  }
  const parsed = new URL(raw);
  if (parsed.protocol !== 'https:') {
    throw new Error('MAIN_SITE_URL must use HTTPS.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('MAIN_SITE_URL cannot include embedded credentials.');
  }
  const host = parsed.hostname.toLowerCase();
  if (isPrivateOrLoopbackHost(host)) {
    throw new Error('MAIN_SITE_URL cannot point to private or loopback addresses.');
  }

  if (net.isIP(host) === 0) {
    try {
      const records = await dns.lookup(host, { all: true });
      if (records.length === 0 || records.some((r) => isPrivateOrReservedIp(r.address))) {
        throw new Error('MAIN_SITE_URL resolved to a private or reserved address.');
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('private or reserved')) {
        throw err;
      }
    }
  }

  return parsed.origin;
}

function isPrivateOrLoopbackHost(rawHost: string): boolean {
  const host = rawHost.trim().toLowerCase().replace(/^\[|\]$/g, '');
  const blockedHosts = new Set(['localhost', '127.0.0.1', '0.0.0.0', '169.254.169.254', '::1']);
  return (
    !host ||
    blockedHosts.has(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost') ||
    (net.isIP(host) !== 0 && isPrivateOrReservedIp(host))
  );
}

function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase();
  const ver = net.isIP(ip);
  if (ver === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a >= 224) return true;
    return false;
  }
  if (ver === 6) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.slice(7);
      if (net.isIP(mapped) === 4) return isPrivateOrReservedIp(mapped);
      return true;
    }
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true;
    if (/^fe[89ab]/.test(ip)) return true;
    if (ip.startsWith('ff')) return true;
    return false;
  }
  return true;
}

function timingSafeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const ADMIN_UID_CACHE_TTL_MS = 60_000;
const adminUidCache = new Map<string, { isAdmin: boolean; expiresAt: number }>();

function resolveIsolatedDatabaseId(): string {
  const configured = (firebaseConfig.firestoreDatabaseId || '').trim();
  if (!configured || configured.toLowerCase() === '(default)' || configured.toLowerCase() === 'default') {
    return ISOLATED_FIRESTORE_DB_ID;
  }
  return configured;
}

async function ensureAdminAppInitialized() {
  const { getApp, getApps, initializeApp } = await import('firebase-admin/app');
  if (getApps().length > 0) {
    return getApp();
  }
  const projectId = (firebaseConfig.projectId || '').trim();
  return initializeApp(projectId ? { projectId } : undefined);
}

async function getAdminFirestoreDb() {
  const adminApp = await ensureAdminAppInitialized();
  const { getFirestore } = await import('firebase-admin/firestore');
  return getFirestore(adminApp, resolveIsolatedDatabaseId());
}

async function getAdminAuthInstance() {
  const adminApp = await ensureAdminAppInitialized();
  const { getAuth } = await import('firebase-admin/auth');
  return getAuth(adminApp);
}

function hasAdminClaimRecord(claims: Record<string, unknown> | undefined | null): boolean {
  if (!claims) return false;
  return (
    claims.isMaster === true ||
    claims.admin === true ||
    (typeof claims.role === 'string' && claims.role.trim().toLowerCase() === 'super_admin')
  );
}

async function isAdminUidInFirestore(uid: string): Promise<boolean> {
  if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) return false;
  const now = Date.now();
  const cached = adminUidCache.get(uid);
  if (cached && cached.expiresAt > now) {
    return cached.isAdmin;
  }
  try {
    const db = await getAdminFirestoreDb();
    const snap = await db.collection('admins').doc(uid).get();
    const isAdmin = snap.exists;
    if (adminUidCache.size > 200) adminUidCache.clear();
    adminUidCache.set(uid, { isAdmin, expiresAt: now + ADMIN_UID_CACHE_TTL_MS });
    return isAdmin;
  } catch {
    return false;
  }
}

async function verifyFirebaseUserBearer(
  req: Request
): Promise<{ email: string; uid: string; emailVerified: boolean; isAdmin: boolean } | null> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) return null;

  try {
    const adminAuth = await getAdminAuthInstance();
    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = (decoded.email || '').trim();
    const emailVerified = decoded.email_verified === true;
    const isAdmin =
      (emailVerified && email.toLowerCase() === SUPER_ADMIN_EMAIL) ||
      hasAdminClaimRecord(decoded as unknown as Record<string, unknown>) ||
      (emailVerified && (await isAdminUidInFirestore(decoded.uid)));
    return {
      email,
      uid: decoded.uid,
      emailVerified,
      isAdmin,
    };
  } catch {
    // Fallback to Identity Toolkit REST lookup in sandbox environments without ADC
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
    if (user && user.localId && user.email) {
      let parsedClaims: Record<string, unknown> | null = null;
      if (typeof user.customAttributes === 'string' && user.customAttributes.trim()) {
        try {
          parsedClaims = JSON.parse(user.customAttributes) as Record<string, unknown>;
        } catch {
          parsedClaims = null;
        }
      }
      const emailVerified = user.emailVerified === true;
      const isAdmin =
        (emailVerified && user.email.toLowerCase() === SUPER_ADMIN_EMAIL) ||
        hasAdminClaimRecord(parsedClaims) ||
        (emailVerified && (await isAdminUidInFirestore(user.localId)));
      return {
        email: user.email,
        uid: user.localId,
        emailVerified,
        isAdmin,
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function verifySuperAdminBearer(req: Request): Promise<{ email: string; uid: string } | null> {
  const user = await verifyFirebaseUserBearer(req);
  if (user && user.isAdmin) {
    return { email: user.email, uid: user.uid };
  }
  return null;
}

const TENANT_EXISTS_CACHE_TTL_MS = 60_000;
const tenantExistsCache = new Map<string, { exists: boolean; expiresAt: number }>();

async function checkTenantExistsInFirestore(
  db: NonNullable<Awaited<ReturnType<typeof getAdminFirestoreDb>>>,
  tenantId: string
): Promise<boolean> {
  const now = Date.now();
  const cached = tenantExistsCache.get(tenantId);
  if (cached && cached.expiresAt > now) {
    return cached.exists;
  }
  const snap = await db.collection('tenants').doc(tenantId).get();
  const exists = snap.exists;
  if (tenantExistsCache.size > 500) {
    tenantExistsCache.clear();
  }
  tenantExistsCache.set(tenantId, { exists, expiresAt: now + TENANT_EXISTS_CACHE_TTL_MS });
  return exists;
}

async function verifyTenantOwnershipOrAdmin(
  user: { email: string; uid: string; emailVerified: boolean; isAdmin?: boolean },
  tenantId: string
): Promise<{ allowed: boolean; status: number; error?: string; tenantName?: string }> {
  const isAdmin =
    user.isAdmin === true ||
    (user.emailVerified &&
      (user.email.toLowerCase() === SUPER_ADMIN_EMAIL || (await isAdminUidInFirestore(user.uid))));
  if (!isAdmin && !user.emailVerified) {
    return {
      allowed: false,
      status: 403,
      error: 'يرجى توثيق بريدك الإلكتروني أولاً قبل تنفيذ هذه العملية.',
    };
  }
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(tenantId)) {
    return { allowed: false, status: 400, error: 'معرّف الموقع غير صالح.' };
  }
  try {
    const db = await getAdminFirestoreDb();
    const snap = await db.collection('tenants').doc(tenantId).get();
    if (!snap.exists) {
      return isAdmin
        ? { allowed: true, status: 200 }
        : { allowed: false, status: 404, error: 'الموقع غير موجود.' };
    }
    const data = snap.data() as { ownerUid?: unknown; name?: unknown } | undefined;
    const ownerUid = typeof data?.ownerUid === 'string' ? data.ownerUid.trim() : '';
    const tenantName = typeof data?.name === 'string' ? data.name.trim().slice(0, 140) : undefined;
    if (isAdmin || (ownerUid && ownerUid === user.uid)) {
      return { allowed: true, status: 200, tenantName };
    }
    return {
      allowed: false,
      status: 403,
      error: 'غير مصرح — هذا الموقع غير مرتبط بحسابك.',
    };
  } catch {
    return isAdmin
      ? { allowed: true, status: 200 }
      : { allowed: false, status: 503, error: 'تعذّر التحقق من ملكية الموقع حالياً.' };
  }
}

function isAllowedOgRedirectUrl(rawUrl: string, req: Request): boolean {
  if (rawUrl.startsWith('/') && !rawUrl.startsWith('//')) return true;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (host === 'res.cloudinary.com' || host.endsWith('.cloudinary.com')) return true;
    const reqHost = String(req.headers.host || '').split(':')[0].toLowerCase();
    if (reqHost && host === reqHost) return true;
    return false;
  } catch {
    return false;
  }
}

type MainSiteEndpointPath =
  | '/api/subsites/test-ping'
  | '/api/subsites/heartbeat'
  | '/api/subsites/event'
  | '/api/subsites/sync-order'
  | '/api/v1/saas/renew-subscription'
  | '/api/subsites/sso/verify'
  | '/api/payments/start';

async function forwardToMainSite(
  endpointPath: MainSiteEndpointPath,
  payload: Record<string, unknown>
): Promise<{
  ok: boolean;
  status: number;
  data: Record<string, unknown> | null;
  rawText: string;
  errorCode?: 'MAIN_SITE_URL_NOT_CONFIGURED' | 'SYNC_KEY_NOT_CONFIGURED' | 'INVALID_MAIN_SITE_URL' | 'UPSTREAM_UNREACHABLE';
  errorMessage?: string;
}> {
  const syncKey = process.env.ALAA_SYNC_API_KEY?.trim();
  if (!syncKey) {
    return {
      ok: false,
      status: 503,
      data: null,
      rawText: '',
      errorCode: 'SYNC_KEY_NOT_CONFIGURED',
      errorMessage: 'مفتاح المزامنة ALAA_SYNC_API_KEY غير مضاف بعد في إعدادات Secrets للخادم.',
    };
  }

  let mainSiteUrl: string;
  try {
    mainSiteUrl = await getSafeMainSiteUrl();
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'MAIN_SITE_URL_NOT_CONFIGURED') {
      return {
        ok: false,
        status: 503,
        data: null,
        rawText: '',
        errorCode: 'MAIN_SITE_URL_NOT_CONFIGURED',
        errorMessage: 'رابط الموقع الأساسي MAIN_SITE_URL غير مضاف بعد في إعدادات Secrets للخادم.',
      };
    }
    return {
      ok: false,
      status: 400,
      data: null,
      rawText: '',
      errorCode: 'INVALID_MAIN_SITE_URL',
      errorMessage: msg || 'رابط MAIN_SITE_URL غير صالح.',
    };
  }

  try {
    const upstream = await fetch(`${mainSiteUrl}${endpointPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sync-api-key': syncKey,
        'x-alaa-source-db': firebaseConfig.firestoreDatabaseId,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });

    const rawText = await upstream.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      const jsonVal = JSON.parse(rawText);
      if (jsonVal && typeof jsonVal === 'object' && !Array.isArray(jsonVal)) {
        parsed = jsonVal as Record<string, unknown>;
      }
    } catch {
      parsed = null;
    }

    return {
      ok: upstream.ok,
      status: upstream.status,
      data: parsed,
      rawText: rawText.slice(0, 300),
    };
  } catch {
    return {
      ok: false,
      status: 502,
      data: null,
      rawText: '',
      errorCode: 'UPSTREAM_UNREACHABLE',
      errorMessage: 'تعذّر الوصول إلى خادم المتجر الأساسي حالياً.',
    };
  }
}

async function getFromMainSite(
  endpointPathWithQuery: string
): Promise<{
  ok: boolean;
  status: number;
  data: Record<string, unknown> | null;
  errorCode?: 'MAIN_SITE_URL_NOT_CONFIGURED' | 'SYNC_KEY_NOT_CONFIGURED' | 'INVALID_MAIN_SITE_URL' | 'UPSTREAM_UNREACHABLE';
  errorMessage?: string;
}> {
  const syncKey = process.env.ALAA_SYNC_API_KEY?.trim();
  if (!syncKey) {
    return {
      ok: false,
      status: 503,
      data: null,
      errorCode: 'SYNC_KEY_NOT_CONFIGURED',
      errorMessage: 'مفتاح المزامنة ALAA_SYNC_API_KEY غير مضاف بعد في إعدادات Secrets للخادم.',
    };
  }

  let mainSiteUrl: string;
  try {
    mainSiteUrl = await getSafeMainSiteUrl();
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'MAIN_SITE_URL_NOT_CONFIGURED') {
      return {
        ok: false,
        status: 503,
        data: null,
        errorCode: 'MAIN_SITE_URL_NOT_CONFIGURED',
        errorMessage: 'رابط الموقع الأساسي MAIN_SITE_URL غير مضاف بعد في إعدادات Secrets للخادم.',
      };
    }
    return {
      ok: false,
      status: 400,
      data: null,
      errorCode: 'INVALID_MAIN_SITE_URL',
      errorMessage: msg || 'رابط MAIN_SITE_URL غير صالح.',
    };
  }

  try {
    const upstream = await fetch(`${mainSiteUrl}${endpointPathWithQuery}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'x-sync-api-key': syncKey,
        'x-alaa-source-db': firebaseConfig.firestoreDatabaseId,
      },
      signal: AbortSignal.timeout(10_000),
    });

    const rawText = await upstream.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      const jsonVal = JSON.parse(rawText);
      if (jsonVal && typeof jsonVal === 'object' && !Array.isArray(jsonVal)) {
        parsed = jsonVal as Record<string, unknown>;
      }
    } catch {
      parsed = null;
    }

    return {
      ok: upstream.ok,
      status: upstream.status,
      data: parsed,
    };
  } catch {
    return {
      ok: false,
      status: 502,
      data: null,
      errorCode: 'UPSTREAM_UNREACHABLE',
      errorMessage: 'تعذّر الوصول إلى خادم الموقع الأساسي حالياً.',
    };
  }
}

const SUBSCRIPTION_STATUS_CACHE_MS = 5 * 60_000;
const subscriptionStatusCache = new Map<
  string,
  { expiresAt: number; payload: Record<string, unknown> }
>();

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY غير مهيأ في إعدادات الخادم.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const TENANT_AI_SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    nameTR: { type: 'string' },
    nameEN: { type: 'string' },
    tagline: { type: 'string' },
    taglineTR: { type: 'string' },
    taglineEN: { type: 'string' },
    description: { type: 'string' },
    descriptionTR: { type: 'string' },
    descriptionEN: { type: 'string' },
    category: {
      type: 'string',
      enum: [
        'متجر وشركة',
        'عيادة وطب',
        'صالون وحلاقة',
        'مطعم وكافيه',
        'عقارات ومقاولات',
        'مطبعة ودعاية',
        'استشارات ومحاماة',
        'لياقة ورياضة',
        'مركز خدمات وصيانة',
      ],
    },
    city: { type: 'string' },
    address: { type: 'string' },
    phone: { type: 'string' },
    templateId: {
      type: 'string',
      enum: [
        'corporate-store',
        'medical-clinic',
        'luxury-salon',
        'hospitality-cafe',
        'real-estate-pro',
        'print-studio',
        'education-academy',
        'consulting-law',
        'executive-advisory',
        'specialty-cafe',
        'pediatric-dental',
        'classic-motors',
        'wellness-product',
        'industrial-energy',
        'architecture-studio',
      ],
    },
    theme: {
      type: 'string',
      enum: ['light-clinic', 'dark-luxury', 'emerald-modern', 'royal-warm'],
    },
    accentColor: { type: 'string' },
    backgroundColor: { type: 'string' },
    seoTitle: { type: 'string' },
    seoDescription: { type: 'string' },
    seoKeywords: { type: 'string' },
    services: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          duration: { type: 'number' },
          priceTRY: { type: 'number' },
        },
        required: ['title', 'description', 'duration', 'priceTRY'],
      },
    },
    offers: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          badge: { type: 'string' },
          details: { type: 'string' },
        },
        required: ['title', 'badge', 'details'],
      },
    },
    faqs: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          answer: { type: 'string' },
        },
        required: ['question', 'answer'],
      },
    },
  },
  required: [
    'name',
    'tagline',
    'description',
    'category',
    'templateId',
    'theme',
    'accentColor',
    'seoTitle',
    'seoDescription',
    'services',
    'offers',
    'faqs',
  ],
};

interface InteractionLike {
  output_text?: string;
  outputs?: Array<{ type?: string; text?: string }>;
  steps?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }> | string;
    text?: string;
  }>;
}

function extractTextFromInteraction(interaction: InteractionLike | null | undefined): string {
  if (!interaction) return '';
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const outputs = Array.isArray(interaction.outputs) ? interaction.outputs : [];
  const outputParts = outputs
    .filter((o) => o && (o.type === 'text' || !o.type) && typeof o.text === 'string')
    .map((o) => o.text as string);
  if (outputParts.length > 0) {
    return outputParts.join('\n').trim();
  }
  const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
  const stepParts: string[] = [];
  for (const step of steps) {
    if (!step || (step.type && step.type !== 'model_output' && step.type !== 'text')) continue;
    if (typeof step.text === 'string' && step.text.trim()) {
      stepParts.push(step.text);
    } else if (typeof step.content === 'string' && step.content.trim()) {
      stepParts.push(step.content);
    } else if (Array.isArray(step.content)) {
      for (const part of step.content) {
        if (part && typeof part.text === 'string' && part.text.trim()) {
          stepParts.push(part.text);
        }
      }
    }
  }
  return stepParts.join('\n').trim();
}

function parseJsonObjectFromText(rawText: string): Record<string, unknown> {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error('تعذّر قراءة بيانات JSON المسترجعة من نموذج الذكاء الاصطناعي.');
  }
}

function normalizeAiTenantPayload(raw: Record<string, unknown>, fallbackName = ''): Record<string, unknown> {
  const arr = (val: unknown) => (Array.isArray(val) ? val : []);
  return {
    ...raw,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : fallbackName || 'نشاط تجاري جديد',
    tagline: typeof raw.tagline === 'string' ? raw.tagline.trim() : '',
    description: typeof raw.description === 'string' ? raw.description.trim() : '',
    accentColor:
      typeof raw.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.accentColor.trim())
        ? raw.accentColor.trim()
        : '#f59e0b',
    backgroundColor:
      typeof raw.backgroundColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.backgroundColor.trim())
        ? raw.backgroundColor.trim()
        : '',
    services: arr(raw.services),
    offers: arr(raw.offers),
    faqs: arr(raw.faqs),
  };
}

interface PublicSeoTenantMeta {
  slug: string;
  customDomain: string;
  title: string;
  description: string;
  keywords: string;
  coverImage: string;
  updatedAt: string;
}

interface PublicSeoCache {
  fetchedAt: number;
  platformTitle: string;
  platformDescription: string;
  platformKeywords: string;
  usdToTryRate: number;
  tenants: PublicSeoTenantMeta[];
}

let seoCache: PublicSeoCache | null = null;
const SEO_CACHE_TTL_MS = 5 * 60_000;

interface PublicSiteCacheEntry {
  fetchedAt: number;
  found: boolean;
  isActive: boolean;
  tenant: Record<string, unknown> | null;
}

const publicSiteCache = new Map<string, PublicSiteCacheEntry>();
const publicSiteInFlight = new Map<string, Promise<PublicSiteCacheEntry>>();
const PUBLIC_SITE_CACHE_TTL_MS = 5 * 60_000;
const MAX_PUBLIC_SITE_CACHE_ENTRIES = 500;

function readFsStr(field: unknown): string {
  if (!field || typeof field !== 'object') return '';
  const f = field as { stringValue?: unknown; timestampValue?: unknown };
  if (typeof f.stringValue === 'string') return f.stringValue;
  if (typeof f.timestampValue === 'string') return f.timestampValue;
  return '';
}

function readFsNum(field: unknown): number {
  if (!field || typeof field !== 'object') return 0;
  const f = field as { integerValue?: unknown; doubleValue?: unknown };
  if (typeof f.doubleValue === 'number' && Number.isFinite(f.doubleValue)) return f.doubleValue;
  if (typeof f.integerValue === 'string' || typeof f.integerValue === 'number') {
    const n = Number(f.integerValue);
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

function decodeFirestoreRestValue(val: unknown): unknown {
  if (!val || typeof val !== 'object') return undefined;
  const v = val as Record<string, unknown>;
  if ('nullValue' in v) return null;
  if (typeof v.stringValue === 'string') return v.stringValue;
  if (typeof v.booleanValue === 'boolean') return v.booleanValue;
  if (typeof v.doubleValue === 'number') return v.doubleValue;
  if (typeof v.integerValue === 'string' || typeof v.integerValue === 'number') {
    return Number(v.integerValue);
  }
  if (typeof v.timestampValue === 'string') return v.timestampValue;
  if (v.arrayValue && typeof v.arrayValue === 'object') {
    const arr = (v.arrayValue as { values?: unknown[] }).values;
    return Array.isArray(arr) ? arr.map(decodeFirestoreRestValue) : [];
  }
  if (v.mapValue && typeof v.mapValue === 'object') {
    const fields = (v.mapValue as { fields?: Record<string, unknown> }).fields || {};
    const out: Record<string, unknown> = {};
    for (const [k, fv] of Object.entries(fields)) {
      const decoded = decodeFirestoreRestValue(fv);
      if (decoded !== undefined) out[k] = decoded;
    }
    return out;
  }
  return undefined;
}

/**
 * Strictly allowlists ONLY public storefront fields for NFC/QR bio visitors.
 * Strips ownerEmail, ownerUid, planId, subscriptionEnd, visitCount, visitInsights,
 * createdAt, updatedAt, and admin-only permissions.
 */
function sanitizePublicTenantForVisitor(rawDocFields: Record<string, unknown>): {
  tenant: Record<string, unknown>;
  isActive: boolean;
} {
  const decoded: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rawDocFields)) {
    const val = decodeFirestoreRestValue(v);
    if (val !== undefined) decoded[k] = val;
  }

  const subStatus = typeof decoded.subscriptionStatus === 'string' ? decoded.subscriptionStatus : 'suspended';
  const subEnd = typeof decoded.subscriptionEnd === 'string' ? decoded.subscriptionEnd : '';
  const daysLeft = subEnd ? computeDaysRemainingUtc(subEnd) : 1;
  const isActive = subStatus === 'active' && (daysLeft === null || daysLeft >= 0);

  const rawPerms =
    decoded.permissions && typeof decoded.permissions === 'object'
      ? (decoded.permissions as Record<string, unknown>)
      : {};

  // Public display feature flags ONLY (omits allowScheduleControl, allowAnalytics, allowCustomDomain)
  const publicPermissions = {
    bookingChannel: typeof rawPerms.bookingChannel === 'string' ? rawPerms.bookingChannel : 'none',
    allowTurkishLang: Boolean(rawPerms.allowTurkishLang),
    allowReviews: Boolean(rawPerms.allowReviews),
    allowStaffBooking: Boolean(rawPerms.allowStaffBooking),
    allowMenuCatalog: Boolean(rawPerms.allowMenuCatalog),
    allowOffersFaq: Boolean(rawPerms.allowOffersFaq),
    allowGallery: rawPerms.allowGallery !== false,
    allowVisitTypes: Boolean(rawPerms.allowVisitTypes),
    whatsappAutoRedirect: Boolean(rawPerms.whatsappAutoRedirect),
    whatsappAutoRedirectOptIn: Boolean(rawPerms.whatsappAutoRedirectOptIn),
  };

  const PUBLIC_ALLOWLIST_KEYS = [
    'id',
    'slug',
    'customDomain',
    'name',
    'nameTR',
    'nameEN',
    'tagline',
    'taglineTR',
    'taglineEN',
    'category',
    'description',
    'descriptionTR',
    'descriptionEN',
    'seoTitle',
    'seoDescription',
    'seoKeywords',
    'ga4MeasurementId',
    'metaPixelId',
    'tiktokPixelId',
    'promoBannerEnabled',
    'promoBannerText',
    'promoBannerBg',
    'promoBannerLink',
    'promoBannerExpiresAt',
    'city',
    'address',
    'phone',
    'whatsapp',
    'socialUrl',
    'socialLinks',
    'coverImage',
    'logoInitials',
    'templateId',
    'theme',
    'fontFamily',
    'accentColor',
    'backgroundColor',
    'defaultLanguage',
    'turkishEnabled',
    'englishEnabled',
    'reviewsEnabled',
    'staffBookingEnabled',
    'menuCatalogEnabled',
    'offersFaqEnabled',
    'services',
    'gallery',
    'reviews',
    'staffMembers',
    'catalogItems',
    'offers',
    'faqs',
    'schedule',
    'customHtml',
    'useCustomHtml',
  ] as const;

  const sanitized: Record<string, unknown> = {
    permissions: publicPermissions,
  };
  for (const key of PUBLIC_ALLOWLIST_KEYS) {
    if (decoded[key] !== undefined) {
      sanitized[key] = decoded[key];
    }
  }

  return { tenant: sanitized, isActive };
}

async function fetchCachedPublicSite(lookup: {
  slug?: string;
  domain?: string;
}): Promise<PublicSiteCacheEntry> {
  const key = lookup.slug ? `slug:${lookup.slug}` : `domain:${lookup.domain}`;
  const now = Date.now();
  const cached = publicSiteCache.get(key);
  if (cached && now - cached.fetchedAt < PUBLIC_SITE_CACHE_TTL_MS) {
    return cached;
  }

  const inflight = publicSiteInFlight.get(key);
  if (inflight) return inflight;

  const promise = (async (): Promise<PublicSiteCacheEntry> => {
    const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId
    )}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents`;

    const fieldName = lookup.slug ? 'slug' : 'customDomain';
    const fieldValue = (lookup.slug || lookup.domain || '').trim().toLowerCase();

    try {
      const resp = await fetch(`${base}:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'tenants' }],
            where: {
              compositeFilter: {
                op: 'AND',
                filters: [
                  {
                    fieldFilter: {
                      field: { fieldPath: 'subscriptionStatus' },
                      op: 'EQUAL',
                      value: { stringValue: 'active' },
                    },
                  },
                  {
                    fieldFilter: {
                      field: { fieldPath: fieldName },
                      op: 'EQUAL',
                      value: { stringValue: fieldValue },
                    },
                  },
                ],
              },
            },
            limit: 1,
          },
        }),
      });

      if (resp.ok) {
        const rows = (await resp.json()) as Array<{
          document?: { fields?: Record<string, unknown> };
        }>;
        const firstFields = Array.isArray(rows) ? rows.find((r) => r.document?.fields)?.document?.fields : undefined;
        if (firstFields) {
          const { tenant, isActive } = sanitizePublicTenantForVisitor(firstFields);
          const entry: PublicSiteCacheEntry = {
            fetchedAt: Date.now(),
            found: true,
            isActive,
            tenant,
          };
          if (publicSiteCache.size >= MAX_PUBLIC_SITE_CACHE_ENTRIES) {
            const oldestKey = publicSiteCache.keys().next().value;
            if (oldestKey) publicSiteCache.delete(oldestKey);
          }
          publicSiteCache.set(key, entry);
          return entry;
        }
      }
    } catch {
      // Non-fatal: fall through to not-found entry or prior stale cache
      if (cached) return cached;
    }

    const emptyEntry: PublicSiteCacheEntry = {
      fetchedAt: Date.now(),
      found: false,
      isActive: false,
      tenant: null,
    };
    if (publicSiteCache.size >= MAX_PUBLIC_SITE_CACHE_ENTRIES) {
      const oldestKey = publicSiteCache.keys().next().value;
      if (oldestKey) publicSiteCache.delete(oldestKey);
    }
    publicSiteCache.set(key, emptyEntry);
    return emptyEntry;
  })().finally(() => {
    publicSiteInFlight.delete(key);
  });

  publicSiteInFlight.set(key, promise);
  return promise;
}

const PUBLIC_USD_RATE_TTL_MS = 10 * 60_000;
let cachedPublicUsdRate: { value: number; fetchedAt: number } | null = null;
let cachedPublicUsdRateInFlight: Promise<number> | null = null;

async function getCachedPublicUsdRate(): Promise<number> {
  const now = Date.now();
  if (cachedPublicUsdRate && now - cachedPublicUsdRate.fetchedAt < PUBLIC_USD_RATE_TTL_MS) {
    return cachedPublicUsdRate.value;
  }
  if (seoCache && now - seoCache.fetchedAt < SEO_CACHE_TTL_MS && seoCache.usdToTryRate >= 1) {
    cachedPublicUsdRate = { value: seoCache.usdToTryRate, fetchedAt: now };
    return seoCache.usdToTryRate;
  }
  if (cachedPublicUsdRateInFlight) return cachedPublicUsdRateInFlight;

  const promise = (async () => {
    const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId
    )}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents`;
    let rate = cachedPublicUsdRate?.value || seoCache?.usdToTryRate || 36;
    try {
      const resp = await fetch(
        `${base}/platformConfig/public?key=${encodeURIComponent(firebaseConfig.apiKey)}`
      );
      if (resp.ok) {
        const cfgJson = (await resp.json()) as { fields?: Record<string, unknown> };
        const parsed = readFsNum(cfgJson.fields?.usdToTryRate);
        if (parsed >= 1 && parsed <= 10000) rate = parsed;
      }
    } catch {
      // Keep fallback rate
    }
    cachedPublicUsdRate = { value: rate, fetchedAt: Date.now() };
    return rate;
  })().finally(() => {
    cachedPublicUsdRateInFlight = null;
  });

  cachedPublicUsdRateInFlight = promise;
  return promise;
}

function toIsoDateOnly(raw: string): string {
  const m = raw.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : new Date().toISOString().slice(0, 10);
}

function escapeXml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function resolveRequestOrigin(req: Request): { host: string; proto: string; origin: string } {
  const rawHostCandidate = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .split(':')[0]
    .trim()
    .toLowerCase()
    .replace(/^www\./, '');
  const host = /^[a-z0-9.-]+$/.test(rawHostCandidate) ? rawHostCandidate : '';
  const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const proto = rawProto === 'http' ? 'http' : 'https';
  return { host, proto, origin: host ? `${proto}://${host}` : '' };
}

function computeDaysRemainingUtc(isoDate: string): number | null {
  const match = isoDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const target = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((target - today) / 86_400_000);
}

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

function createRateLimiter(opts: { windowMs: number; max: number; keyPrefix: string; message: string }) {
  const buckets = new Map<string, RateLimitBucket>();

  const sweepTimer = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of buckets.entries()) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }, Math.max(opts.windowMs, 60_000));
  if (typeof sweepTimer.unref === 'function') sweepTimer.unref();

  return (req: Request, res: Response, next: () => void) => {
    const now = Date.now();
    const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').trim();
    const key = `${opts.keyPrefix}:${clientIp}`;

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      if (buckets.size > 5000) {
        for (const [k, v] of buckets.entries()) {
          if (v.resetAt <= now) buckets.delete(k);
        }
      }
      bucket = { count: 0, resetAt: now + opts.windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, opts.max - bucket.count);
    const resetEpochSec = Math.ceil(bucket.resetAt / 1000);

    res.setHeader('X-RateLimit-Limit', String(opts.max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(resetEpochSec));

    if (bucket.count > opts.max) {
      const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: opts.message,
        retryAfterSeconds: retryAfterSec,
      });
      return;
    }

    next();
  };
}

async function getPublicSeoCache(): Promise<PublicSeoCache> {
  const now = Date.now();
  if (seoCache && now - seoCache.fetchedAt < SEO_CACHE_TTL_MS) {
    return seoCache;
  }

  const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents`;

  const nextCache: PublicSeoCache = {
    fetchedAt: now,
    platformTitle: '',
    platformDescription: '',
    platformKeywords: '',
    usdToTryRate: seoCache?.usdToTryRate || 36,
    tenants: [],
  };

  try {
    const [cfgResp, tenantsResp] = await Promise.all([
      fetch(`${base}/platformConfig/public?key=${encodeURIComponent(firebaseConfig.apiKey)}`),
      fetch(`${base}:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            select: {
              fields: [
                { fieldPath: 'slug' },
                { fieldPath: 'customDomain' },
                { fieldPath: 'name' },
                { fieldPath: 'city' },
                { fieldPath: 'category' },
                { fieldPath: 'seoTitle' },
                { fieldPath: 'seoDescription' },
                { fieldPath: 'seoKeywords' },
                { fieldPath: 'description' },
                { fieldPath: 'tagline' },
                { fieldPath: 'coverImage' },
                { fieldPath: 'updatedAt' },
                { fieldPath: 'createdAt' },
              ],
            },
            from: [{ collectionId: 'tenants' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'subscriptionStatus' },
                op: 'EQUAL',
                value: { stringValue: 'active' },
              },
            },
            limit: 100,
          },
        }),
      }),
    ]);

    if (cfgResp.ok) {
      const cfgJson = (await cfgResp.json()) as { fields?: Record<string, unknown> };
      const f = cfgJson.fields || {};
      const rate = readFsNum(f.usdToTryRate);
      if (rate >= 1 && rate <= 10000) {
        nextCache.usdToTryRate = rate;
      }
      const rawSeoTitle = readFsStr(f.seoTitle);
      const rawPlatformName = readFsStr(f.platformName);
      nextCache.platformTitle =
        rawSeoTitle && !rawSeoTitle.includes('مواعيد برو')
          ? rawSeoTitle
          : rawPlatformName && !rawPlatformName.includes('مواعيد برو')
          ? `${rawPlatformName} — منصة بيع وتصميم المواقع التعريفية والتجارية`
          : 'SitePilot — منصة بيع وتصميم المواقع التعريفية والتجارية';
      const rawSeoDesc = readFsStr(f.seoDescription);
      nextCache.platformDescription =
        rawSeoDesc && !rawSeoDesc.includes('الحجوزات والمواعيد')
          ? rawSeoDesc
          : 'منصة متكاملة لاقتناء موقع تعريفي جاهز لعملك فوراً أو طلب تصميم موقع كامل مخصص بهويتك التجارية بـ 3 لغات ودومين خاص.';
      nextCache.platformKeywords = readFsStr(f.seoKeywords);
    }

    if (tenantsResp.ok) {
      const rows = (await tenantsResp.json()) as Array<{
        document?: { fields?: Record<string, unknown> };
      }>;
      const docs = Array.isArray(rows) ? rows : [];
      nextCache.tenants = docs
        .map((row) => {
          const f = row.document?.fields;
          if (!f) return null;
          const slug = readFsStr(f.slug).trim().toLowerCase();
          if (!slug) return null;
          const name = readFsStr(f.name);
          const city = readFsStr(f.city);
          const category = readFsStr(f.category);
          return {
            slug,
            customDomain: readFsStr(f.customDomain).trim().toLowerCase().replace(/^www\./, ''),
            title: readFsStr(f.seoTitle) || (name ? `${name}${city ? ` — ${city}` : ''}` : slug),
            description:
              readFsStr(f.seoDescription) || readFsStr(f.description) || readFsStr(f.tagline),
            keywords:
              readFsStr(f.seoKeywords) || [name, category, city].filter(Boolean).join(', '),
            coverImage: readFsStr(f.coverImage),
            updatedAt: toIsoDateOnly(readFsStr(f.updatedAt) || readFsStr(f.createdAt)),
          };
        })
        .filter((x): x is PublicSeoTenantMeta => x !== null);
    }
  } catch {
    // Non-fatal: keep empty or prior fallback if Firestore REST unreachable
  }

  seoCache = nextCache;
  return nextCache;
}

function escapeHtmlAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeVCardServerValue(val: string): string {
  return (val || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function normalizeServerVCardPhone(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let cleaned = raw.trim().replace(/[^\d+]/g, '');
  if (cleaned.startsWith('00')) cleaned = `+${cleaned.slice(2)}`;
  return cleaned;
}

function safeServerVCardUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const u = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
  } catch {
    return '';
  }
}

function foldServerVCardLine(line: string): string {
  if (Buffer.byteLength(line, 'utf8') <= 75) return line;
  const parts: string[] = [];
  let current = '';
  let currentBytes = 0;
  let limit = 75;
  for (const ch of line) {
    const chBytes = Buffer.byteLength(ch, 'utf8');
    if (currentBytes + chBytes > limit && current.length > 0) {
      parts.push(current);
      current = ch;
      currentBytes = chBytes;
      limit = 74;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current.length > 0) parts.push(current);
  return parts.join('\r\n ');
}

function buildServerVCardContent(
  tenant: Record<string, unknown>,
  websiteUrl: string,
  bioUrl: string
): string {
  const displayName = String(tenant.name || tenant.slug || 'Contact').trim();
  const category = typeof tenant.category === 'string' ? tenant.category.trim() : '';
  const city = typeof tenant.city === 'string' ? tenant.city.trim() : '';
  const address = typeof tenant.address === 'string' ? tenant.address.trim() : '';
  const tagline = typeof tenant.tagline === 'string' ? tenant.tagline.trim() : '';
  const description = typeof tenant.description === 'string' ? tenant.description.trim() : '';
  const phone = normalizeServerVCardPhone(tenant.phone);
  const whatsapp = normalizeServerVCardPhone(tenant.whatsapp);
  const primaryPhone = phone || whatsapp;
  const waDigits = (whatsapp || phone).replace(/\D/g, '');
  const socialLinks =
    tenant.socialLinks && typeof tenant.socialLinks === 'object'
      ? (tenant.socialLinks as Record<string, unknown>)
      : {};

  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N;CHARSET=UTF-8:;${escapeVCardServerValue(displayName)};;;`,
    `FN;CHARSET=UTF-8:${escapeVCardServerValue(displayName)}`,
    `ORG;CHARSET=UTF-8:${escapeVCardServerValue(displayName)}`,
  ];

  if (category) {
    lines.push(`TITLE;CHARSET=UTF-8:${escapeVCardServerValue(category)}`);
  }
  if (primaryPhone) {
    lines.push(`TEL;TYPE=CELL,VOICE:${primaryPhone}`);
  }
  if (whatsapp && whatsapp !== primaryPhone) {
    lines.push(`TEL;TYPE=WORK,CELL:${whatsapp}`);
  }
  if (city || address) {
    lines.push(
      `ADR;TYPE=WORK;CHARSET=UTF-8:;;${escapeVCardServerValue(address)};${escapeVCardServerValue(
        city
      )};;;`
    );
  }

  const seenUrls = new Set<string>();
  let itemIdx = 1;
  const pushLabeledUrl = (rawUrl: unknown, label: string, socialType?: string) => {
    const valid = safeServerVCardUrl(rawUrl);
    if (!valid || seenUrls.has(valid)) return;
    seenUrls.add(valid);
    lines.push(`item${itemIdx}.URL:${valid}`);
    lines.push(`item${itemIdx}.X-ABLabel;CHARSET=UTF-8:${escapeVCardServerValue(label)}`);
    itemIdx += 1;
    if (socialType) {
      lines.push(`X-SOCIALPROFILE;type=${socialType}:${valid}`);
    }
  };

  pushLabeledUrl(websiteUrl, 'الموقع الإلكتروني');
  pushLabeledUrl(bioUrl, 'بطاقة التواصل');
  if (waDigits.length >= 7) {
    pushLabeledUrl(`https://wa.me/${waDigits}`, 'WhatsApp');
  }
  pushLabeledUrl(socialLinks.instagram, 'Instagram', 'instagram');
  pushLabeledUrl(socialLinks.tiktok, 'TikTok');
  pushLabeledUrl(socialLinks.facebook, 'Facebook', 'facebook');
  pushLabeledUrl(socialLinks.maps, 'الموقع على الخريطة');
  pushLabeledUrl(socialLinks.website, 'رابط إضافي');
  pushLabeledUrl(tenant.socialUrl, 'رابط التواصل');

  const noteText = tagline || description;
  if (noteText) {
    lines.push(`NOTE;CHARSET=UTF-8:${escapeVCardServerValue(noteText.slice(0, 320))}`);
  }
  lines.push('END:VCARD');

  return '\uFEFF' + lines.map(foldServerVCardLine).join('\r\n') + '\r\n';
}

function inferImageMimeType(urlOrPath: string): string {
  const clean = urlOrPath.split('?')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

function decodeBase64DataImage(dataUri: string): { mime: string; buffer: Buffer } | null {
  const match = dataUri.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const rawMime = match[1].toLowerCase();
  const mime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  try {
    const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) return null;
    return { mime, buffer };
  } catch {
    return null;
  }
}

function getEffectivePublicOrigin(req: Request): { host: string; proto: string; origin: string } {
  const resolved = resolveRequestOrigin(req);
  const envAppUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if ((!resolved.origin || resolved.host === '127.0.0.1' || resolved.host === 'localhost') && /^https?:\/\//i.test(envAppUrl)) {
    try {
      const u = new URL(envAppUrl);
      return {
        host: u.hostname.toLowerCase().replace(/^www\./, ''),
        proto: u.protocol.replace(':', ''),
        origin: u.origin,
      };
    } catch {
      // ignore invalid APP_URL
    }
  }
  return resolved;
}

const PLATFORM_SEO_CACHE_TTL_MS = 10 * 60_000;
let cachedPlatformSeo: {
  fetchedAt: number;
  siteName: string;
  title: string;
  description: string;
  keywords: string;
} | null = null;

async function getCachedPlatformSeoMeta() {
  const now = Date.now();
  if (cachedPlatformSeo && now - cachedPlatformSeo.fetchedAt < PLATFORM_SEO_CACHE_TTL_MS) {
    return cachedPlatformSeo;
  }
  if (seoCache && now - seoCache.fetchedAt < SEO_CACHE_TTL_MS && seoCache.platformTitle) {
    cachedPlatformSeo = {
      fetchedAt: now,
      siteName: 'SitePilot',
      title: seoCache.platformTitle,
      description: seoCache.platformDescription,
      keywords: seoCache.platformKeywords,
    };
    return cachedPlatformSeo;
  }
  const fallback = {
    fetchedAt: now,
    siteName: 'SitePilot',
    title: 'SitePilot — منصة بيع وتصميم المواقع التعريفية والتجارية',
    description:
      'منصة متكاملة لاقتناء موقع تعريفي جاهز لعملك فوراً أو طلب تصميم موقع كامل مخصص بهويتك التجارية بـ 3 لغات ودومين خاص.',
    keywords: '',
  };
  try {
    const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId
    )}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents`;
    const cfgResp = await fetch(
      `${base}/platformConfig/public?key=${encodeURIComponent(firebaseConfig.apiKey)}`
    );
    if (cfgResp.ok) {
      const cfgJson = (await cfgResp.json()) as { fields?: Record<string, unknown> };
      const f = cfgJson.fields || {};
      const rawPlatformName = readFsStr(f.platformName);
      const safeBrand =
        rawPlatformName && !rawPlatformName.includes('مواعيد برو') && !rawPlatformName.includes('واجهة برو')
          ? rawPlatformName
          : 'SitePilot';
      const rawSeoTitle = readFsStr(f.seoTitle);
      const rawSeoDesc = readFsStr(f.seoDescription);
      fallback.siteName = safeBrand;
      fallback.title =
        rawSeoTitle && !rawSeoTitle.includes('مواعيد برو') && !rawSeoTitle.includes('واجهة برو')
          ? rawSeoTitle
          : `${safeBrand} — منصة بيع وتصميم المواقع التعريفية والتجارية`;
      if (rawSeoDesc && !rawSeoDesc.includes('الحجوزات والمواعيد')) {
        fallback.description = rawSeoDesc;
      }
      fallback.keywords = readFsStr(f.seoKeywords);
    }
  } catch {
    // Non-fatal fallback
  }
  cachedPlatformSeo = fallback;
  return fallback;
}

async function applyDynamicSeoToHtml(req: Request, rawHtml: string): Promise<string> {
  try {
    const { host: rawHost, origin } = getEffectivePublicOrigin(req);
    const slugQuery = String(req.query.slug || req.query.booking || '')
      .trim()
      .toLowerCase();
    const isBioQuery = String(req.query.view || '').trim().toLowerCase() === 'bio';
    const validSlug = /^[a-z0-9-]{2,80}$/.test(slugQuery) ? slugQuery : '';

    // Check if request host might be a client custom domain (skip platform & local hosts)
    let appUrlHost = '';
    try {
      const rawAppUrl = (process.env.APP_URL || '').trim();
      if (rawAppUrl) {
        appUrlHost = new URL(rawAppUrl).hostname.toLowerCase().replace(/^www\./, '');
      }
    } catch {
      appUrlHost = '';
    }
    const normalizedHost = rawHost.toLowerCase().replace(/^www\./, '');
    const isLikelyCustomDomain =
      Boolean(normalizedHost) &&
      !validSlug &&
      normalizedHost !== 'localhost' &&
      normalizedHost !== '127.0.0.1' &&
      normalizedHost !== 'sitepilot.alaareklam.com' &&
      normalizedHost !== 'alaareklam.com' &&
      !normalizedHost.endsWith('.alaareklam.com') &&
      (!appUrlHost || normalizedHost !== appUrlHost) &&
      !normalizedHost.endsWith('.run.app') &&
      !normalizedHost.endsWith('.web.app') &&
      !normalizedHost.endsWith('.firebaseapp.com');

    let matchedTenant: Record<string, unknown> | null = null;
    if (validSlug) {
      const entry = await fetchCachedPublicSite({ slug: validSlug });
      if (entry.found && entry.tenant) matchedTenant = entry.tenant;
    } else if (isLikelyCustomDomain) {
      const entry = await fetchCachedPublicSite({ domain: rawHost });
      if (entry.found && entry.tenant) matchedTenant = entry.tenant;
    }

    const platformSeo = await getCachedPlatformSeoMeta();

    const tenantName = typeof matchedTenant?.name === 'string' ? matchedTenant.name.trim() : '';
    const tenantCity = typeof matchedTenant?.city === 'string' ? matchedTenant.city.trim() : '';
    const tenantCat = typeof matchedTenant?.category === 'string' ? matchedTenant.category.trim() : '';
    const tenantSlug = typeof matchedTenant?.slug === 'string' ? matchedTenant.slug.trim().toLowerCase() : validSlug;
    const tenantDomain =
      typeof matchedTenant?.customDomain === 'string'
        ? matchedTenant.customDomain.trim().toLowerCase().replace(/^www\./, '')
        : '';

    const title = matchedTenant
      ? (typeof matchedTenant.seoTitle === 'string' && matchedTenant.seoTitle.trim()) ||
        (tenantName ? `${tenantName}${tenantCity ? ` — ${tenantCity}` : ''}` : tenantSlug)
      : platformSeo.title;

    const description = matchedTenant
      ? (typeof matchedTenant.seoDescription === 'string' && matchedTenant.seoDescription.trim()) ||
        (typeof matchedTenant.tagline === 'string' && matchedTenant.tagline.trim()) ||
        (typeof matchedTenant.description === 'string' && matchedTenant.description.trim().slice(0, 180)) ||
        platformSeo.description
      : platformSeo.description;

    const keywords = matchedTenant
      ? (typeof matchedTenant.seoKeywords === 'string' && matchedTenant.seoKeywords.trim()) ||
        [tenantName, tenantCat, tenantCity].filter(Boolean).join(', ')
      : platformSeo.keywords;

    const siteName = tenantName || platformSeo.siteName;

    // Build unique canonical / og:url so WhatsApp never mixes cache between clients & homepage
    const canonicalUrl = matchedTenant
      ? tenantDomain
        ? `https://${tenantDomain}${isBioQuery ? '/?view=bio' : '/'}`
        : origin
        ? `${origin}/booking-view/?slug=${encodeURIComponent(tenantSlug)}${isBioQuery ? '&view=bio' : ''}`
        : ''
      : origin
      ? `${origin}/`
      : '';

    // Resolve WhatsApp-compatible absolute og:image (including proxy for Base64 data URI covers)
    const rawCover = typeof matchedTenant?.coverImage === 'string' ? matchedTenant.coverImage.trim() : '';
    let cover = '';
    let coverMime = 'image/jpeg';

    if (rawCover && /^https?:\/\//i.test(rawCover)) {
      cover = rawCover;
      coverMime = inferImageMimeType(rawCover);
    } else if (rawCover && rawCover.startsWith('/') && !rawCover.startsWith('//') && origin) {
      cover = `${origin}${rawCover}`;
      coverMime = inferImageMimeType(rawCover);
    } else if (rawCover && rawCover.startsWith('data:image/') && origin && matchedTenant) {
      const lookupParam = tenantSlug
        ? `slug=${encodeURIComponent(tenantSlug)}`
        : tenantDomain
        ? `domain=${encodeURIComponent(tenantDomain)}`
        : '';
      if (lookupParam) {
        cover = `${origin}/api/public/og-image?${lookupParam}`;
        coverMime = decodeBase64DataImage(rawCover)?.mime || 'image/jpeg';
      }
    }

    // Fallback to a real platform WebP image so social cards always resolve
    if (!cover && origin) {
      cover = `${origin}/stock/agency-hero.webp`;
      coverMime = 'image/webp';
    }

    let out = rawHtml;
    if (title) {
      const safeTitle = escapeHtmlAttr(title);
      out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
    }
    if (description) {
      const safeDesc = escapeHtmlAttr(description);
      out = out.replace(
        /<meta\s+name=["']description["']\s+content=["'][^"']*["']\s*\/?>/i,
        `<meta name="description" content="${safeDesc}" />`
      );
    }

    // Remove existing OpenGraph, Twitter, keywords, and canonical tags (works on both formatted & minified HTML)
    out = out
      .replace(/<meta\s+[^>]*?(?:property|name)=["'](?:og:|twitter:|keywords)[^"']*["'][^>]*>\s*/gi, '')
      .replace(/<link\s+[^>]*?rel=["']canonical["'][^>]*>\s*/gi, '');

    const extraTags: string[] = [];
    if (keywords) {
      extraTags.push(`<meta name="keywords" content="${escapeHtmlAttr(keywords)}" />`);
    }
    if (canonicalUrl) {
      extraTags.push(`<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`);
      extraTags.push(`<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`);
    }
    extraTags.push('<meta property="og:type" content="website" />');
    if (siteName) {
      extraTags.push(`<meta property="og:site_name" content="${escapeHtmlAttr(siteName)}" />`);
    }
    if (title) {
      const safeTitle = escapeHtmlAttr(title);
      extraTags.push(`<meta property="og:title" content="${safeTitle}" />`);
      extraTags.push(`<meta name="twitter:title" content="${safeTitle}" />`);
    }
    if (description) {
      const safeDesc = escapeHtmlAttr(description);
      extraTags.push(`<meta property="og:description" content="${safeDesc}" />`);
      extraTags.push(`<meta name="twitter:description" content="${safeDesc}" />`);
    }
    extraTags.push('<meta name="twitter:card" content="summary_large_image" />');
    if (cover) {
      const safeImg = escapeHtmlAttr(cover);
      extraTags.push(`<meta property="og:image" content="${safeImg}" />`);
      if (cover.startsWith('https://')) {
        extraTags.push(`<meta property="og:image:secure_url" content="${safeImg}" />`);
      }
      extraTags.push(`<meta property="og:image:type" content="${coverMime}" />`);
      extraTags.push('<meta property="og:image:width" content="1200" />');
      extraTags.push('<meta property="og:image:height" content="630" />');
      if (title) {
        extraTags.push(`<meta property="og:image:alt" content="${escapeHtmlAttr(title)}" />`);
      }
      extraTags.push(`<meta name="twitter:image" content="${safeImg}" />`);
    }

    if (extraTags.length > 0) {
      out = out.replace('</head>', `    ${extraTags.join('\n    ')}\n  </head>`);
    }
    return out;
  } catch {
    return rawHtml;
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(
    compression({
      threshold: 1024,
      level: 6,
      brotli: {
        params: {
          [zlib.constants.BROTLI_PARAM_QUALITY]: 4,
        },
      },
    } as compression.CompressionOptions & { brotli?: { params?: Record<number, number> } })
  );
  const explicitCorsOrigins = new Set<string>([
    'https://sitepilot.alaareklam.com',
    'https://alaareklam.com',
  ]);
  const envAppOriginRaw = (process.env.APP_URL || '').trim();
  if (envAppOriginRaw) {
    try {
      explicitCorsOrigins.add(new URL(envAppOriginRaw).origin);
    } catch {
      // ignore invalid APP_URL
    }
  }
  if (process.env.NODE_ENV !== 'production') {
    explicitCorsOrigins.add(`http://localhost:${PORT}`);
    explicitCorsOrigins.add(`http://127.0.0.1:${PORT}`);
  }

  const cspHeaderValue = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "worker-src 'self'",
    "script-src 'self' 'unsafe-inline' https://apis.google.com https://cdn.tailwindcss.com https://www.googletagmanager.com https://connect.facebook.net https://analytics.tiktok.com https://www.google.com https://www.gstatic.com https://challenges.cloudflare.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://*.googleapis.com https://*.firebaseapp.com https://*.firebaseio.com https://*.cloudfunctions.net https://api.cloudinary.com https://res.cloudinary.com https://www.google-analytics.com https://region1.google-analytics.com https://analytics.tiktok.com https://www.facebook.com https://sitepilot.alaareklam.com https://alaareklam.com",
    "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com https://www.google.com https://challenges.cloudflare.com",
    "form-action 'self' https://alaareklam.com https://sitepilot.alaareklam.com",
  ].join('; ');

  app.use((req, res, next) => {
    res.setHeader('Content-Security-Policy', cspHeaderValue);
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    // Smart Cache-Control for immutable local fonts and stock imagery across dev & prod
    if (req.method === 'GET' || req.method === 'HEAD') {
      if (req.path.startsWith('/fonts/') && req.path.endsWith('.woff2')) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (req.path === '/fonts/local-fonts.css') {
        res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
      } else if (req.path.startsWith('/stock/')) {
        res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
      }
    }
    next();
  });

  app.use('/api', (req, res, next) => {
    const reqOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    if (reqOrigin) {
      res.setHeader('Vary', 'Origin');
      const { origin: currentReqOrigin } = getEffectivePublicOrigin(req);
      const isAllowedOrigin =
        explicitCorsOrigins.has(reqOrigin) ||
        (Boolean(currentReqOrigin) && reqOrigin === currentReqOrigin);
      if (!isAllowedOrigin) {
        res.status(403).json({ error: 'CORS origin not allowed.' });
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', reqOrigin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Sync-Api-Key');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Automatic WebP content negotiation for /stock/*.jpg|jpeg|png (serves ~80% smaller .webp sibling transparently)
  const stockBaseDir = path.resolve(
    __dirname,
    process.env.NODE_ENV === 'production' ? 'dist/stock' : 'public/stock'
  );
  const stockFallbackDir = path.resolve(__dirname, 'public/stock');
  app.use('/stock', (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    if (!/\.(?:jpe?g|png)$/i.test(req.path)) {
      next();
      return;
    }
    const cleanRel = req.path.replace(/^\/+/, '').replace(/\.(?:jpe?g|png)$/i, '.webp');
    for (const rootDir of [stockBaseDir, stockFallbackDir]) {
      const candidate = path.resolve(rootDir, cleanRel);
      if (!candidate.startsWith(rootDir + path.sep)) continue;
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        res.setHeader('Content-Type', 'image/webp');
        res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
        res.sendFile(candidate);
        return;
      }
    }
    next();
  });
  const globalJsonParser = express.json({ limit: '5mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/bookings') {
      next();
      return;
    }
    globalJsonParser(req, res, next);
  });

  // Tiered rate limiters to protect AI quotas, DNS probes, and API stability
  const aiRateLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 20,
    keyPrefix: 'ai',
    message: 'تم تجاوز الحد المسموح من طلبات الذكاء الاصطناعي حالياً. يرجى الانتظار دقيقة والمحاولة مجدداً.',
  });
  const domainRateLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 15,
    keyPrefix: 'domain',
    message: 'تم تجاوز الحد المسموح من عمليات فحص الدومين. يرجى الانتظار قليلاً والمحاولة مجدداً.',
  });
  const syncRateLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 30,
    keyPrefix: 'sync',
    message: 'تم تجاوز الحد المسموح من طلبات المزامنة حالياً. يرجى المحاولة بعد قليل.',
  });
  const reminderRateLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 20,
    keyPrefix: 'reminders',
    message: 'تم تجاوز الحد المسموح من طلبات التذكيرات حالياً. يرجى المحاولة بعد قليل.',
  });
  const apiFallbackLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 120,
    keyPrefix: 'api',
    message: 'طلبات كثيرة جداً في وقت قصير. يرجى الانتظار لحظات والمحاولة مجدداً.',
  });

  app.use('/api/ai', aiRateLimiter);
  app.use('/api/domains', domainRateLimiter);
  app.use('/api/sync', syncRateLimiter);
  app.use('/api/sso', syncRateLimiter);
  app.use('/api/reminders', reminderRateLimiter);
  app.use('/api', apiFallbackLimiter);

  // Health & public site metadata endpoint (no secrets or privileged emails exposed)
  app.get('/api/health', async (_req: Request, res: Response) => {
    let mainSiteOrigin: string | null = null;
    try {
      mainSiteOrigin = await getSafeMainSiteUrl();
    } catch {
      mainSiteOrigin = null;
    }
    res.json({
      ok: true,
      mainSiteOrigin,
    });
  });

  // Free built-in visitor conversion funnel counter (no external PostHog key required)
  const funnelRateLimit = createRateLimiter({
    windowMs: 60_000,
    max: 60,
    keyPrefix: 'funnel',
    message: 'طلبات تحليل متكررة — حاول بعد لحظات.',
  });
  const BOT_UA_RE =
    /(bot|crawler|spider|slurp|bingpreview|mediapartners|headlesschrome|lighthouse|pingdom|uptime|curl\/|wget\/|python-requests|go-http-client|facebookexternalhit|whatsapp|telegrambot|twitterbot|linkedinbot|discordbot|preview)/i;
  const VISIT_COOKIE_NAME = 'sp_vts';
  const VISIT_DEDUP_WINDOW_MS = 30 * 60_000;

  function isLikelyBotRequest(req: Request): boolean {
    const ua = String(req.headers['user-agent'] || '').trim();
    if (!ua || ua.length < 10) return true;
    return BOT_UA_RE.test(ua);
  }

  function extractVisitorCountryCode(req: Request): string {
    const candidates = [
      req.headers['cf-ipcountry'],
      req.headers['x-vercel-ip-country'],
      req.headers['x-appengine-country'],
      req.headers['x-country-code'],
    ];
    for (const raw of candidates) {
      const val = String(Array.isArray(raw) ? raw[0] : raw || '')
        .trim()
        .toUpperCase();
      if (/^[A-Z]{2}$/.test(val) && val !== 'XX' && val !== 'T1') {
        return val;
      }
    }
    return '';
  }

  function parseVisitDedupCookie(rawCookieHeader: string | undefined): Record<string, number> {
    if (!rawCookieHeader) return {};
    const pair = rawCookieHeader
      .split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith(`${VISIT_COOKIE_NAME}=`));
    if (!pair) return {};
    const rawVal = decodeURIComponent(pair.slice(VISIT_COOKIE_NAME.length + 1));
    const map: Record<string, number> = {};
    const now = Date.now();
    for (const entry of rawVal.split(',').slice(0, 12)) {
      const [id, tsRaw] = entry.split(':');
      const ts = Number(tsRaw);
      if (id && /^[a-zA-Z0-9_-]{3,80}$/.test(id) && Number.isFinite(ts) && now - ts < VISIT_DEDUP_WINDOW_MS) {
        map[id] = ts;
      }
    }
    return map;
  }

  function getIstanbulDateParts(now = new Date()): { todayKey: string; hourKey: string; dayKey: string } {
    const parts = new Intl.DateTimeFormat('en-CA-u-nu-latn', {
      timeZone: 'Europe/Istanbul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
      weekday: 'short',
    }).formatToParts(now);
    const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
    const dayMap: Record<string, string> = {
      Sun: '0',
      Mon: '1',
      Tue: '2',
      Wed: '3',
      Thu: '4',
      Fri: '5',
      Sat: '6',
    };
    return {
      todayKey: `${p.year}-${p.month}-${p.day}`,
      hourKey: String(Number(p.hour || 0)),
      dayKey: dayMap[p.weekday] ?? String(now.getUTCDay()),
    };
  }

  app.post('/api/analytics/funnel', funnelRateLimit, async (req: Request, res: Response) => {
    if (isLikelyBotRequest(req)) {
      res.json({ ok: true, skipped: 'bot' });
      return;
    }
    const body = (req.body || {}) as { tenantId?: string; event?: string };
    const tenantId = typeof body.tenantId === 'string' ? body.tenantId.trim() : '';
    const event = typeof body.event === 'string' ? body.event.trim() : '';
    const allowedEvents = new Set(['serviceViews', 'bookingStarted', 'whatsappClicks']);
    if (!tenantId || !/^[a-zA-Z0-9_-]{3,80}$/.test(tenantId) || !allowedEvents.has(event)) {
      res.status(400).json({ ok: false });
      return;
    }
    try {
      const { FieldValue } = await import('firebase-admin/firestore');
      const db = await getAdminFirestoreDb();
      if (db && (await checkTenantExistsInFirestore(db, tenantId))) {
        await db
          .collection('tenantStats')
          .doc(tenantId)
          .set(
            {
              visitInsights: {
                funnel: {
                  [event]: FieldValue.increment(1),
                },
              },
              updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        db.collection('tenants')
          .doc(tenantId)
          .update({ [`visitInsights.funnel.${event}`]: FieldValue.increment(1) })
          .catch(() => {});
      }
    } catch {
      // Non-fatal in local sandbox without service account credentials
    }
    res.json({ ok: true });
  });

  app.post('/api/analytics/click', funnelRateLimit, async (req: Request, res: Response) => {
    if (isLikelyBotRequest(req)) {
      res.json({ ok: true, skipped: 'bot' });
      return;
    }
    const body = (req.body || {}) as { tenantId?: string; linkKey?: string };
    const tenantId = typeof body.tenantId === 'string' ? body.tenantId.trim() : '';
    const linkKey = typeof body.linkKey === 'string' ? body.linkKey.trim().toLowerCase() : '';
    const allowedLinks = new Set([
      'whatsapp',
      'phone',
      'instagram',
      'facebook',
      'tiktok',
      'maps',
      'website',
      'booking',
      'share',
      'vcard',
    ]);
    if (!tenantId || !/^[a-zA-Z0-9_-]{3,80}$/.test(tenantId) || !allowedLinks.has(linkKey)) {
      res.status(400).json({ ok: false });
      return;
    }
    try {
      const { FieldValue } = await import('firebase-admin/firestore');
      const db = await getAdminFirestoreDb();
      if (db && (await checkTenantExistsInFirestore(db, tenantId))) {
        await db
          .collection('tenantStats')
          .doc(tenantId)
          .set(
            {
              visitInsights: {
                totalLinkClicks: FieldValue.increment(1),
                linkClicks: {
                  [linkKey]: FieldValue.increment(1),
                },
              },
              updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        db.collection('tenants')
          .doc(tenantId)
          .update({
            'visitInsights.totalLinkClicks': FieldValue.increment(1),
            [`visitInsights.linkClicks.${linkKey}`]: FieldValue.increment(1),
          })
          .catch(() => {});
      }
    } catch {
      // Non-fatal in local sandbox without service account credentials
    }
    res.json({ ok: true });
  });

  // Cached, strictly sanitized single-site endpoint for public NFC/QR bio pages
  // Cuts Firestore reads by >95% (1 doc / 5 min per slug instead of 100 docs / visitor)
  // and strips all private owner/subscription/admin/analytics fields.
  const publicSiteRateLimit = createRateLimiter({
    windowMs: 60_000,
    max: 120,
    keyPrefix: 'public-site',
    message: 'طلبات متكررة — يرجى المحاولة بعد لحظات.',
  });


  // Cached server-side public active tenants list endpoint (5-min cache, strict isolation, no PII/owner emails leaked)
  app.get('/api/public/tenants', publicSiteRateLimit, async (_req: Request, res: Response) => {
    try {
      const { getCachedPublicTenants } = await import('./src/utils/serverPublicCache.js');
      const data = await getCachedPublicTenants(async () => {
        const seoCacheData = await getPublicSeoCache();
        const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          firebaseConfig.projectId
        )}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents`;

        const [cfgResp, tenantsResp] = await Promise.all([
          fetch(`${base}/platformConfig/public?key=${encodeURIComponent(firebaseConfig.apiKey)}`),
          fetch(`${base}:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              structuredQuery: {
                from: [{ collectionId: 'tenants' }],
                where: {
                  fieldFilter: {
                    field: { fieldPath: 'subscriptionStatus' },
                    op: 'EQUAL',
                    value: { stringValue: 'active' },
                  },
                },
                limit: 100,
              },
            }),
          }),
        ]);

        let platformSettings: Record<string, unknown> = {};
        let plans: unknown[] = [];
        let modules: unknown[] = [];
        let usdToTryRate = seoCacheData.usdToTryRate || 36;

        if (cfgResp.ok) {
          const cfgJson = (await cfgResp.json()) as { fields?: Record<string, unknown> };
          const f = cfgJson.fields || {};
          const rate = readFsNum(f.usdToTryRate);
          if (rate >= 1 && rate <= 10000) usdToTryRate = rate;
          const readStringList = (field: unknown, maxItems: number): string[] => {
            const decoded = decodeFirestoreRestValue(field);
            if (!Array.isArray(decoded)) return [];
            return decoded
              .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
              .map((item) => item.trim())
              .slice(0, maxItems);
          };

          platformSettings = {
            platformName: readFsStr(f.platformName) || 'SitePilot',
            parentBrandName: readFsStr(f.parentBrandName),
            mainStoreUrl: readFsStr(f.mainStoreUrl),
            supportWhatsapp: readFsStr(f.supportWhatsapp),
            currencyDefault: readFsStr(f.currencyDefault) || 'USD',
            usdToTryRate,
            trialEnabled: (f.trialEnabled as Record<string, any>)?.booleanValue ?? true,
            defaultTrialDays: readFsNum(f.defaultTrialDays) || 7,
            cloudinaryCloudName: readFsStr(f.cloudinaryCloudName),
            cloudinaryUploadPreset: readFsStr(f.cloudinaryUploadPreset),
            cloudinaryRootFolder: readFsStr(f.cloudinaryRootFolder) || 'sitepilot/sites',
            seoTitle: readFsStr(f.seoTitle),
            seoDescription: readFsStr(f.seoDescription),
            seoKeywords: readFsStr(f.seoKeywords),
            hiddenPresetIds: readStringList(f.hiddenPresetIds, 50),
            featuredTenantIds: readStringList(f.featuredTenantIds, 50),
            deletedTenantIds: readStringList(f.deletedTenantIds, 100),
          };
          const decodedPlans = decodeFirestoreRestValue(f.plans);
          if (Array.isArray(decodedPlans)) {
            plans = decodedPlans.filter((v) => v && typeof v === 'object');
          }
          const decodedModules = decodeFirestoreRestValue(f.modules);
          if (Array.isArray(decodedModules)) {
            modules = decodedModules.filter((v) => v && typeof v === 'object');
          }
        }

        let tenants: any[] = [];
        if (tenantsResp.ok) {
          const rows = (await tenantsResp.json()) as Array<{
            document?: { fields?: Record<string, unknown> };
          }>;
          const docs = Array.isArray(rows) ? rows : [];
          tenants = docs
            .map((row) => {
              const f = row.document?.fields;
              if (!f) return null;
              const { tenant, isActive } = sanitizePublicTenantForVisitor(f);
              if (!isActive) return null;
              // Strip all private ownerUid/ownerEmail/credentials before sending to landing page
              return {
                id: tenant.id,
                slug: tenant.slug,
                name: tenant.name,
                nameTR: tenant.nameTR,
                nameEN: tenant.nameEN,
                tagline: tenant.tagline,
                category: tenant.category,
                city: tenant.city,
                coverImage: tenant.coverImage,
                templateId: tenant.templateId,
                theme: tenant.theme,
                accentColor: tenant.accentColor,
                subscriptionStatus: 'active',
                visitCount: 0,
              };
            })
            .filter((t): t is any => t !== null);
        }

        return {
          fetchedAt: Date.now(),
          tenants,
          usdToTryRate,
          platformSettings,
          plans,
          modules,
        };
      });

      res
        .status(200)
        .set({
          'Cache-Control': 'public, max-age=180, stale-while-revalidate=300',
        })
        .json({
          ok: true,
          tenants: data.tenants,
          settings: data.platformSettings,
          plans: data.plans,
          modules: data.modules,
          usdToTryRate: data.usdToTryRate,
        });
    } catch {
      res.status(200).json({ ok: true, tenants: [], settings: {}, plans: [], modules: [], usdToTryRate: 36 });
    }
  });

  app.get('/api/public/site', publicSiteRateLimit, async (req: Request, res: Response) => {
    const rawSlug = typeof req.query.slug === 'string' ? req.query.slug.trim().toLowerCase() : '';
    const rawDomain =
      typeof req.query.domain === 'string'
        ? req.query.domain.trim().toLowerCase().replace(/^www\./, '')
        : '';

    const validSlug = /^[a-z0-9-]{2,80}$/.test(rawSlug) ? rawSlug : '';
    const validDomain = /^[a-z0-9.-]{3,160}$/.test(rawDomain) ? rawDomain : '';

    if (!validSlug && !validDomain) {
      res.status(400).json({ ok: false, error: 'invalid_lookup' });
      return;
    }

    const [entry, usdToTryRate] = await Promise.all([
      fetchCachedPublicSite(validSlug ? { slug: validSlug } : { domain: validDomain }),
      getCachedPublicUsdRate(),
    ]);

    res
      .status(200)
      .set({
        'Cache-Control': entry.found
          ? 'public, max-age=180, stale-while-revalidate=300'
          : 'public, max-age=30',
      })
      .json({
        ok: true,
        found: entry.found,
        isActive: entry.isActive,
        tenant: entry.tenant,
        usdToTryRate: usdToTryRate || 36,
      });
  });

  // Direct UTF-8 vCard (.vcf) endpoint for 1-tap native Contacts import on iPhone Safari & Android
  app.get('/api/public/vcard', publicSiteRateLimit, async (req: Request, res: Response) => {
    const rawSlug = typeof req.query.slug === 'string' ? req.query.slug.trim().toLowerCase() : '';
    const rawDomain =
      typeof req.query.domain === 'string'
        ? req.query.domain.trim().toLowerCase().replace(/^www\./, '')
        : '';

    const validSlug = /^[a-z0-9-]{2,80}$/.test(rawSlug) ? rawSlug : '';
    const validDomain = /^[a-z0-9.-]{3,160}$/.test(rawDomain) ? rawDomain : '';

    if (!validSlug && !validDomain) {
      res.status(400).send('Invalid contact lookup');
      return;
    }

    const entry = await fetchCachedPublicSite(validSlug ? { slug: validSlug } : { domain: validDomain });
    if (!entry.found || !entry.tenant) {
      res.status(404).send('Contact not found');
      return;
    }

    const { origin } = getEffectivePublicOrigin(req);
    const tenant = entry.tenant;
    const slug = typeof tenant.slug === 'string' ? tenant.slug.trim().toLowerCase() : validSlug || 'contact';
    const customDomain =
      typeof tenant.customDomain === 'string'
        ? tenant.customDomain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '')
        : '';
    const websiteUrl = customDomain
      ? `https://${customDomain}`
      : origin
      ? `${origin}/booking-view/?slug=${encodeURIComponent(slug)}`
      : '';
    const bioUrl = customDomain
      ? `https://${customDomain}/?view=bio`
      : origin
      ? `${origin}/booking-view/?slug=${encodeURIComponent(slug)}&view=bio`
      : '';

    const vcf = buildServerVCardContent(tenant, websiteUrl, bioUrl);
    const safeFilename = (slug.replace(/[^a-z0-9-_]/gi, '') || 'contact') + '.vcf';

    res
      .status(200)
      .set({
        'Content-Type': 'text/vcard; charset=utf-8',
        'Content-Disposition': `inline; filename="${safeFilename}"; filename*=UTF-8''${encodeURIComponent(safeFilename)}`,
        'Cache-Control': 'public, max-age=180, stale-while-revalidate=300',
      })
      .send(vcf);
  });

  // WhatsApp-compatible OpenGraph image endpoint (decodes Base64 tenant cover images into real HTTP images)
  app.get('/api/public/og-image', publicSiteRateLimit, async (req: Request, res: Response) => {
    const rawSlug = typeof req.query.slug === 'string' ? req.query.slug.trim().toLowerCase() : '';
    const rawDomain =
      typeof req.query.domain === 'string'
        ? req.query.domain.trim().toLowerCase().replace(/^www\./, '')
        : '';

    const validSlug = /^[a-z0-9-]{2,80}$/.test(rawSlug) ? rawSlug : '';
    const validDomain = /^[a-z0-9.-]{3,160}$/.test(rawDomain) ? rawDomain : '';

    if (validSlug || validDomain) {
      const entry = await fetchCachedPublicSite(validSlug ? { slug: validSlug } : { domain: validDomain });
      const rawCover = typeof entry.tenant?.coverImage === 'string' ? entry.tenant.coverImage.trim() : '';
      if (rawCover.startsWith('data:image/')) {
        const decoded = decodeBase64DataImage(rawCover);
        if (decoded) {
          res
            .status(200)
            .set({
              'Content-Type': decoded.mime,
              'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
            })
            .send(decoded.buffer);
          return;
        }
      } else if (isAllowedOgRedirectUrl(rawCover, req)) {
        res.redirect(302, rawCover);
        return;
      }
    }

    res.redirect(302, '/stock/agency-hero.webp');
  });

  // Privacy-safe server-side visit recorder targeting lightweight tenantStats/{tenantId}
  // Enforces bot filtering + 30-minute session cookie deduplication + Europe/Istanbul buckets + country code
  app.post('/api/analytics/visit', funnelRateLimit, async (req: Request, res: Response) => {
    if (isLikelyBotRequest(req)) {
      res.json({ ok: true, skipped: 'bot' });
      return;
    }
    const body = (req.body || {}) as { tenantId?: string; source?: string };
    const tenantId = typeof body.tenantId === 'string' ? body.tenantId.trim() : '';
    const source = typeof body.source === 'string' ? body.source.trim().toLowerCase() : 'direct';
    const allowedSources = new Set(['direct', 'qr', 'whatsapp', 'instagram', 'google', 'tiktok', 'facebook', 'other']);
    if (!tenantId || !/^[a-zA-Z0-9_-]{3,80}$/.test(tenantId)) {
      res.status(400).json({ ok: false });
      return;
    }

    const dedupMap = parseVisitDedupCookie(req.headers.cookie);
    if (dedupMap[tenantId]) {
      res.json({ ok: true, deduped: true });
      return;
    }

    dedupMap[tenantId] = Date.now();
    const serializedCookie = Object.entries(dedupMap)
      .slice(-10)
      .map(([k, v]) => `${k}:${v}`)
      .join(',');
    res.cookie(VISIT_COOKIE_NAME, serializedCookie, {
      httpOnly: true,
      sameSite: 'none',
      secure: true,
      partitioned: true,
      maxAge: VISIT_DEDUP_WINDOW_MS,
      path: '/',
    });

    const safeSource = allowedSources.has(source) ? source : 'direct';
    const { todayKey, hourKey, dayKey } = getIstanbulDateParts();
    const countryCode = extractVisitorCountryCode(req);
    try {
      const { FieldValue } = await import('firebase-admin/firestore');
      const db = await getAdminFirestoreDb();
      if (db && (await checkTenantExistsInFirestore(db, tenantId))) {
        const insightsPatch: Record<string, unknown> = {
          daily: { [todayKey]: FieldValue.increment(1) },
          sources: { [safeSource]: FieldValue.increment(1) },
          hours: { [hourKey]: FieldValue.increment(1) },
          weekdays: { [dayKey]: FieldValue.increment(1) },
        };
        if (countryCode) {
          insightsPatch.countries = { [countryCode]: FieldValue.increment(1) };
        }

        const statsRef = db.collection('tenantStats').doc(tenantId);
        await statsRef.set(
          {
            visitCount: FieldValue.increment(1),
            visitInsights: insightsPatch,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );

        // Also update legacy visitCount on existing tenants doc non-blocking (update avoids creating ghost tenant docs)
        const legacyUpdate: Record<string, unknown> = {
          visitCount: FieldValue.increment(1),
          [`visitInsights.daily.${todayKey}`]: FieldValue.increment(1),
          [`visitInsights.sources.${safeSource}`]: FieldValue.increment(1),
          [`visitInsights.hours.${hourKey}`]: FieldValue.increment(1),
          [`visitInsights.weekdays.${dayKey}`]: FieldValue.increment(1),
          updatedAt: FieldValue.serverTimestamp(),
        };
        if (countryCode) {
          legacyUpdate[`visitInsights.countries.${countryCode}`] = FieldValue.increment(1);
        }
        db.collection('tenants')
          .doc(tenantId)
          .update(legacyUpdate)
          .catch(() => {});
      }
    } catch {
      // Non-fatal in sandbox without Admin SDK service account
    }
    res.json({ ok: true });
  });

  // Real-time Web Push & in-platform SSE booking notifications (Firestore-backed devices)
  const pushController = registerPushAndNotificationRoutes(app, {
    firebaseConfig,
    createRateLimiter,
  });

  // Trusted Server-Authoritative Booking API (POST /api/bookings) -> triggers notifications ONLY on commit
  registerBookingRoutes(app, {
    firebaseConfig,
    createRateLimiter,
    onBookingCommitted: (event) => {
      pushController.notifyCommittedBooking(event);
      if (process.env.MAIN_SITE_URL?.trim() && process.env.ALAA_SYNC_API_KEY?.trim()) {
        forwardToMainSite('/api/subsites/event', {
          eventType: 'booking.created',
          sourceProjectId: firebaseConfig.projectId,
          sourceDatabaseId: firebaseConfig.firestoreDatabaseId,
          occurredAt: new Date().toISOString(),
          data: {
            tenantId: event.tenantId,
            tenantName: event.tenantName,
            bookingId: event.bookingId,
            referenceCode: event.referenceCode,
            date: event.date,
            time: event.time,
            status: event.status,
          },
        }).catch(() => {
          // Non-blocking telemetry event to main site
        });
      }
    },
  });

  // Super Admin only: read-only recursive Firestore backup export (JSON, with subcollections, secrets stripped)
  registerAdminBackupRoutes(app, {
    firebaseConfig,
    superAdminEmail: SUPER_ADMIN_EMAIL,
    verifyFirebaseUserBearer,
    createRateLimiter,
  });

  // Master Admin: check Sync API bridge status (reads Secrets only on server, never exposes key)
  app.get('/api/sync/status', async (req: Request, res: Response) => {
    const admin = await verifySuperAdminBearer(req);
    if (!admin) {
      res.status(401).json({ error: 'غير مصرح — يرجى تسجيل الدخول بحساب الماستر الموحّد.' });
      return;
    }

    let mainSiteConfigured = false;
    let mainSiteHost: string | null = null;
    let mainSiteValid = false;
    const rawMainSite = (process.env.MAIN_SITE_URL || '').trim();
    if (rawMainSite) {
      mainSiteConfigured = true;
      try {
        const safeOrigin = await getSafeMainSiteUrl();
        mainSiteHost = new URL(safeOrigin).hostname;
        mainSiteValid = true;
      } catch {
        mainSiteValid = false;
      }
    }

    res.json({
      projectId: firebaseConfig.projectId,
      firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
      mainSiteConfigured,
      mainSiteValid,
      mainSiteHost,
      syncKeyConfigured: Boolean(process.env.ALAA_SYNC_API_KEY?.trim()),
      superAdminEmail: SUPER_ADMIN_EMAIL,
    });
  });

  // Master Admin: Test Ping -> POST /api/subsites/test-ping
  app.post('/api/sync/test-ping', async (req: Request, res: Response) => {
    const admin = await verifySuperAdminBearer(req);
    if (!admin) {
      res.status(401).json({ error: 'غير مصرح — تتطلب العملية حساب الماستر الموثّق.' });
      return;
    }

    const result = await forwardToMainSite('/api/subsites/test-ping', {
      sourceProjectId: firebaseConfig.projectId,
      sourceDatabaseId: firebaseConfig.firestoreDatabaseId,
      requestedBy: admin.email,
      pingedAt: new Date().toISOString(),
    });

    if (result.errorCode) {
      res.status(result.status).json({
        ok: false,
        code: result.errorCode,
        error: result.errorMessage,
      });
      return;
    }

    res.status(result.ok ? 200 : 502).json({
      ok: result.ok,
      upstreamStatus: result.status,
      message: result.ok
        ? 'تم فحص الاتصال مع المتجر الأساسي بنجاح.'
        : 'استجاب الموقع الأساسي بحالة غير مكتملة لفحص الاتصال.',
      data: result.data,
    });
  });

  // Master Admin: Heartbeat -> POST /api/subsites/heartbeat
  app.post('/api/sync/heartbeat', async (req: Request, res: Response) => {
    const admin = await verifySuperAdminBearer(req);
    if (!admin) {
      res.status(401).json({ error: 'غير مصرح — تتطلب العملية حساب الماستر الموثّق.' });
      return;
    }

    const { tenantsCount, activeTenantsCount, catalogSummary } = (req.body || {}) as {
      tenantsCount?: number;
      activeTenantsCount?: number;
      catalogSummary?: Array<{ id?: unknown; name?: unknown; slug?: unknown; category?: unknown }>;
    };

    const cleanSummary = Array.isArray(catalogSummary)
      ? catalogSummary.slice(0, 100).map((item) => ({
          id: String(item?.id || '').slice(0, 80),
          name: String(item?.name || '').slice(0, 120),
          slug: String(item?.slug || '').slice(0, 80),
          category: String(item?.category || '').slice(0, 80),
        }))
      : [];

    const result = await forwardToMainSite('/api/subsites/heartbeat', {
      sourceProjectId: firebaseConfig.projectId,
      sourceDatabaseId: firebaseConfig.firestoreDatabaseId,
      sentBy: admin.email,
      timestamp: new Date().toISOString(),
      tenantsCount: Math.max(0, Number(tenantsCount) || 0),
      activeTenantsCount: Math.max(0, Number(activeTenantsCount) || 0),
      catalogSummary: cleanSummary,
    });

    if (result.errorCode) {
      res.status(result.status).json({
        ok: false,
        code: result.errorCode,
        error: result.errorMessage,
      });
      return;
    }

    res.status(result.ok ? 200 : 502).json({
      ok: result.ok,
      upstreamStatus: result.status,
      message: result.ok
        ? 'تم إرسال نبض الحالة والمزامنة إلى الموقع الأساسي بنجاح.'
        : 'تم إرسال نبض الحالة لكن لم يؤكد الموقع الأساسي الاستقبال.',
      data: result.data,
    });
  });

  // Authenticated User (Master or Tenant): Event -> POST /api/subsites/event
  app.post('/api/sync/event', async (req: Request, res: Response) => {
    const user = await verifyFirebaseUserBearer(req);
    if (!user) {
      res.status(401).json({ error: 'غير مصرح — يرجى تسجيل الدخول أولاً.' });
      return;
    }
    if (!user.emailVerified) {
      res.status(403).json({ error: 'يرجى توثيق بريدك الإلكتروني أولاً قبل إرسال الأحداث.' });
      return;
    }

    const { eventType, data } = (req.body || {}) as {
      eventType?: unknown;
      data?: unknown;
    };

    const cleanEventType = String(eventType || '').trim();
    if (!/^[a-z0-9][a-z0-9._-]{1,63}$/i.test(cleanEventType)) {
      res.status(400).json({ error: 'نوع الحدث (eventType) غير صالح.' });
      return;
    }

    let safeData: Record<string, unknown> = {};
    if (data !== undefined && data !== null) {
      if (typeof data !== 'object' || Array.isArray(data)) {
        res.status(400).json({ error: 'بيانات الحدث (data) يجب أن تكون كائناً صالحاً.' });
        return;
      }
      try {
        const serialized = JSON.stringify(data);
        if (serialized.length > 8000) {
          res.status(400).json({ error: 'حجم بيانات الحدث يتجاوز الحد الأقصى المسموح (8000 حرف).' });
          return;
        }
        safeData = JSON.parse(serialized) as Record<string, unknown>;
      } catch {
        res.status(400).json({ error: 'تعذّر قراءة بيانات الحدث (JSON غير صالح).' });
        return;
      }
    }

    const result = await forwardToMainSite('/api/subsites/event', {
      eventType: cleanEventType,
      sourceProjectId: firebaseConfig.projectId,
      sourceDatabaseId: firebaseConfig.firestoreDatabaseId,
      actorEmail: user.email,
      actorUid: user.uid,
      occurredAt: new Date().toISOString(),
      data: safeData,
    });

    if (result.errorCode) {
      res.status(result.status).json({
        ok: false,
        code: result.errorCode,
        error: result.errorMessage,
      });
      return;
    }

    res.status(result.ok ? 200 : 502).json({
      ok: result.ok,
      upstreamStatus: result.status,
      data: result.data,
    });
  });

  // Authenticated User (Master or Tenant): Sync Order -> POST /api/subsites/sync-order
  app.post('/api/sync/order', async (req: Request, res: Response) => {
    const user = await verifyFirebaseUserBearer(req);
    if (!user) {
      res.status(401).json({ error: 'غير مصرح — يرجى تسجيل الدخول أولاً.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const orderNumber = String(body.invoiceNumber || body.orderNumber || '').trim().slice(0, 80);
    const tenantId = String(body.tenantId || '').trim().slice(0, 80);
    const tenantName = String(body.tenantName || '').trim().slice(0, 140);
    const planId = String(body.planId || '').trim().slice(0, 60);
    const planName = String(body.planName || '').trim().slice(0, 120);
    const months = Math.max(1, Math.min(36, Math.round(Number(body.months) || 1)));
    const rawAmountTRY = Number(body.amountTRY);
    const rawAmountUSD = Number(body.amountUSD);
    const amountTRY = Number.isFinite(rawAmountTRY) ? Math.min(500_000, Math.max(0, rawAmountTRY)) : 0;
    const amountUSD = Number.isFinite(rawAmountUSD) ? Math.min(50_000, Math.max(0, rawAmountUSD)) : 0;
    const addons = Array.isArray(body.addons)
      ? body.addons.slice(0, 20).map((a) => String(a || '').trim().slice(0, 100)).filter(Boolean)
      : [];
    const notes = String(body.notes || '').trim().slice(0, 500);

    if (!orderNumber || !tenantId || !planId) {
      res.status(400).json({ error: 'بيانات الطلب غير مكتملة للمزامنة.' });
      return;
    }

    const ownership = await verifyTenantOwnershipOrAdmin(user, tenantId);
    if (!ownership.allowed) {
      res.status(ownership.status).json({ error: ownership.error || 'غير مصرح.' });
      return;
    }

    const result = await forwardToMainSite('/api/subsites/sync-order', {
      sourceProjectId: firebaseConfig.projectId,
      sourceDatabaseId: firebaseConfig.firestoreDatabaseId,
      orderNumber,
      tenantId,
      tenantName: ownership.tenantName || tenantName,
      customerEmail: user.email,
      customerUid: user.uid,
      planId,
      planName,
      months,
      amountTRY,
      amountUSD,
      addons,
      notes,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });

    if (result.errorCode) {
      res.status(result.status).json({
        ok: false,
        code: result.errorCode,
        error: result.errorMessage,
      });
      return;
    }

    res.status(result.ok ? 200 : 502).json({
      ok: result.ok,
      upstreamStatus: result.status,
      data: result.data,
    });
  });

  // Authenticated User (Master or Tenant): Renew Subscription Request -> POST /api/v1/saas/renew-subscription
  // Strictly returns HTTP 202 (Pending Admin Approval) and NEVER auto-activates subscriptions.
  app.post('/api/sync/renew-subscription', async (req: Request, res: Response) => {
    const user = await verifyFirebaseUserBearer(req);
    if (!user) {
      res.status(401).json({ error: 'غير مصرح — يرجى تسجيل الدخول أولاً.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const requestId = String(body.requestId || `ren-${Date.now()}`).trim().slice(0, 80);
    const tenantId = String(body.tenantId || '').trim().slice(0, 80);
    const requestedPlanId = String(body.requestedPlanId || body.planId || '').trim().slice(0, 60);
    const months = Math.max(1, Math.min(36, Math.round(Number(body.months) || 1)));
    const plan: 'monthly' | 'yearly' =
      body.plan === 'yearly' || months >= 12 ? 'yearly' : 'monthly';
    const addons = Array.isArray(body.addons)
      ? body.addons.slice(0, 20).map((a) => String(a || '').trim().slice(0, 100)).filter(Boolean)
      : [];
    const note = String(body.note || body.notes || '').trim().slice(0, 500);
    const rawAmount = Number(body.amount ?? body.amountTRY ?? body.amountUSD ?? 0);
    const amount = Number.isFinite(rawAmount) ? Math.min(500_000, Math.max(0, rawAmount)) : 0;
    const transactionId = String(
      body.transactionId || body.paymentReference || body.invoiceNumber || requestId
    )
      .trim()
      .slice(0, 120);

    if (!tenantId) {
      res.status(400).json({ error: 'بيانات طلب التجديد غير مكتملة.' });
      return;
    }

    const ownership = await verifyTenantOwnershipOrAdmin(user, tenantId);
    if (!ownership.allowed) {
      res.status(ownership.status).json({ autoActivated: false, error: ownership.error || 'غير مصرح.' });
      return;
    }

    const restaurantId = (process.env.ALAA_SUBSITE_RESTAURANT_ID || '').trim();
    if (!restaurantId) {
      res.status(503).json({
        ok: false,
        autoActivated: false,
        code: 'RESTAURANT_ID_NOT_CONFIGURED',
        error:
          'متغير البيئة الإلزامي ALAA_SUBSITE_RESTAURANT_ID غير مهيأ على الخادم. يرجى ضبطه في Secrets أو .env وفقاً لدليل DEPLOYMENT.md لإرسال طلبات التجديد إلى alaareklam.com.',
      });
      return;
    }

    const renewalMetadata = {
      requestId,
      tenantId,
      requestedPlanId: requestedPlanId || plan,
      months,
      addons,
      note,
      submittedAt: new Date().toISOString(),
    };
    console.info('[RenewSubscription] Pending renewal request:', JSON.stringify(renewalMetadata));

    const result = await forwardToMainSite('/api/v1/saas/renew-subscription', {
      restaurantId,
      tenantId,
      ownerUid: user.uid,
      email: user.email,
      plan,
      requestedPlanId: requestedPlanId || plan,
      months,
      addons,
      note,
      amount,
      transactionId,
      paymentReference: transactionId,
      metadata: renewalMetadata,
    });

    if (result.errorCode) {
      res.status(result.status).json({
        ok: false,
        autoActivated: false,
        code: result.errorCode,
        error: result.errorMessage,
      });
      return;
    }

    if (!result.ok && result.status !== 202) {
      res.status(502).json({
        ok: false,
        autoActivated: false,
        upstreamStatus: result.status,
        error: 'تعذّر تسجيل طلب التجديد لدى الموقع الأساسي حالياً.',
      });
      return;
    }

    res.status(202).json({
      ok: true,
      status: 'pending_approval',
      autoActivated: false,
      upstreamStatus: result.status,
      message: 'تم إرسال طلب تجديد الاشتراك بنجاح وهو بانتظار موافقة المدير العام (لا يتم التفعيل تلقائياً).',
      renewalMetadata,
      data: result.data,
    });
  });

  // Authenticated User (Master or Tenant): Fetch Subscription Activation Status -> GET /api/subsites/subscription-status
  // Cached for 5 minutes per tenantId (bypassed when ?force=1); updates Firestore via firebase-admin ONLY when upstream returns approved with a valid future expiresAt.
  // Never overwrites tenant planId with upstream billing cycle ("monthly" | "yearly").
  app.get('/api/sync/subscription-status', funnelRateLimit, async (req: Request, res: Response) => {
    const user = await verifyFirebaseUserBearer(req);
    if (!user) {
      res.status(401).json({ ok: false, error: 'غير مصرح — يرجى تسجيل الدخول أولاً.' });
      return;
    }

    const tenantId = String(req.query.tenantId || '').trim().slice(0, 80);
    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(tenantId)) {
      res.status(400).json({ ok: false, error: 'معرّف الموقع غير صالح.' });
      return;
    }

    const ownership = await verifyTenantOwnershipOrAdmin(user, tenantId);
    if (!ownership.allowed) {
      res.status(ownership.status).json({ ok: false, error: ownership.error || 'غير مصرح.' });
      return;
    }

    const forceRefresh = req.query.force === '1' || req.query.force === 'true';
    const nowMs = Date.now();
    const cached = subscriptionStatusCache.get(tenantId);
    if (!forceRefresh && cached && cached.expiresAt > nowMs) {
      res.json({ ...cached.payload, cached: true });
      return;
    }

    const result = await getFromMainSite(
      `/api/subsites/subscription-status?tenantId=${encodeURIComponent(tenantId)}`
    );

    if (result.errorCode) {
      res.status(result.status).json({
        ok: false,
        code: result.errorCode,
        error: result.errorMessage,
      });
      return;
    }

    if (!result.ok || !result.data) {
      res.status(502).json({
        ok: false,
        upstreamStatus: result.status,
        error: 'تعذّر التحقق من حالة الاشتراك لدى المتجر الأساسي حالياً.',
      });
      return;
    }

    const d = result.data;
    const nested =
      d.data && typeof d.data === 'object' && !Array.isArray(d.data)
        ? (d.data as Record<string, unknown>)
        : null;
    const rawStatus = String(d.status ?? nested?.status ?? '').trim().toLowerCase();
    const isUpstreamApproved = rawStatus === 'approved' || d.approved === true || nested?.approved === true;

    const rawExpiryInput =
      d.expiresAt ?? nested?.expiresAt ?? d.subscriptionEnd ?? nested?.subscriptionEnd ?? '';
    let expiryMs = Number.NaN;
    let safeSubEnd: string | undefined;
    let safeExpiresAtIso: string | undefined;
    if (typeof rawExpiryInput === 'string' && rawExpiryInput.trim()) {
      const trimmed = rawExpiryInput.trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        expiryMs = Date.parse(`${trimmed}T23:59:59Z`);
        if (Number.isFinite(expiryMs) && expiryMs > nowMs) {
          safeSubEnd = trimmed;
          safeExpiresAtIso = new Date(expiryMs).toISOString();
        }
      } else {
        expiryMs = Date.parse(trimmed);
        if (Number.isFinite(expiryMs) && expiryMs > nowMs) {
          const dt = new Date(expiryMs);
          safeSubEnd = dt.toISOString().slice(0, 10);
          safeExpiresAtIso = dt.toISOString();
        }
      }
    } else if (typeof rawExpiryInput === 'number' && Number.isFinite(rawExpiryInput) && rawExpiryInput > nowMs) {
      expiryMs = rawExpiryInput;
      const dt = new Date(expiryMs);
      safeSubEnd = dt.toISOString().slice(0, 10);
      safeExpiresAtIso = dt.toISOString();
    }

    const canActivate = isUpstreamApproved && Boolean(safeSubEnd);
    const rawSubStatus = String(d.subscriptionStatus ?? nested?.subscriptionStatus ?? '').trim().toLowerCase();
    const nextSubStatus: 'active' | 'suspended' | undefined = canActivate
      ? 'active'
      : rawSubStatus === 'active' || rawSubStatus === 'suspended'
      ? rawSubStatus
      : undefined;

    let updatedInCloud = false;
    if (canActivate && safeSubEnd) {
      try {
        const db = await getAdminFirestoreDb();
        if (db) {
          const { FieldValue } = await import('firebase-admin/firestore');
          // Deliberately preserve tenant.planId (tier: starter/booking_pro/enterprise) — never overwrite with upstream billing cycle ("monthly" | "yearly")
          await db.collection('tenants').doc(tenantId).update({
            subscriptionStatus: 'active',
            subscriptionEnd: safeSubEnd,
            updatedAt: FieldValue.serverTimestamp(),
          });
          updatedInCloud = true;
        }
      } catch (err) {
        console.error('[SubscriptionStatus] Failed to update tenant in Firestore:', err);
      }
    }

    const payload: Record<string, unknown> = {
      ok: true,
      cached: false,
      status: rawStatus || (canActivate ? 'approved' : 'pending'),
      approved: canActivate,
      ...(nextSubStatus ? { subscriptionStatus: nextSubStatus } : {}),
      ...(safeSubEnd ? { subscriptionEnd: safeSubEnd } : {}),
      ...(safeExpiresAtIso ? { expiresAt: safeExpiresAtIso } : {}),
      updatedInCloud,
      checkedAt: new Date(nowMs).toISOString(),
    };

    if (subscriptionStatusCache.size > 500) {
      for (const [k, v] of subscriptionStatusCache.entries()) {
        if (v.expiresAt <= nowMs) subscriptionStatusCache.delete(k);
      }
    }
    subscriptionStatusCache.set(tenantId, {
      expiresAt: nowMs + SUBSCRIPTION_STATUS_CACHE_MS,
      payload,
    });

    res.json(payload);
  });

  // Server-side Only SSO Verification -> POST /api/subsites/sso/verify
  // Sends { code, slug, targetOrigin } and mints a Firebase custom token via adminAuth when upstream verifies uid.
  app.post('/api/sso/verify', funnelRateLimit, async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      code?: unknown;
      slug?: unknown;
    };

    const code = typeof body.code === 'string' ? body.code.trim().slice(0, 1024) : '';
    const slug = typeof body.slug === 'string' ? body.slug.trim().slice(0, 80) : '';

    if (!code) {
      res.status(400).json({ ok: false, verified: false, error: 'رمز التحقق للدخول الموحّد مفقود.' });
      return;
    }

    const envAppUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    const { origin } = getEffectivePublicOrigin(req);
    const targetOrigin = envAppUrl && /^https?:\/\//i.test(envAppUrl) ? envAppUrl : origin;

    const result = await forwardToMainSite('/api/subsites/sso/verify', {
      code,
      ...(slug ? { slug } : {}),
      targetOrigin,
    });

    if (result.errorCode) {
      res.status(result.status).json({
        ok: false,
        verified: false,
        code: result.errorCode,
        error: result.errorMessage,
      });
      return;
    }

    if (!result.ok) {
      const upstreamErr =
        typeof result.data?.error === 'string'
          ? result.data.error
          : typeof result.data?.message === 'string'
          ? result.data.message
          : 'تعذّر التحقق من جلسة الدخول الموحّد عبر الموقع الأساسي.';
      res.status(result.status === 401 || result.status === 403 ? 401 : 502).json({
        ok: false,
        verified: false,
        error: upstreamErr,
      });
      return;
    }

    if (!result.data) {
      res.status(502).json({
        ok: false,
        verified: false,
        error: 'استجابة خادم المتجر الرئيسي للتحقق من الدخول الموحّد غير صالحة.',
      });
      return;
    }

    const upstreamData = result.data;
    const isVerified =
      upstreamData.verified === true ||
      upstreamData.valid === true ||
      upstreamData.ok === true ||
      upstreamData.success === true;

    if (!isVerified) {
      const upstreamErr =
        typeof upstreamData.error === 'string'
          ? upstreamData.error
          : typeof upstreamData.message === 'string'
          ? upstreamData.message
          : 'رمز الدخول الموحّد غير صالح أو منتهي الصلاحية.';
      res.status(401).json({
        ok: false,
        verified: false,
        error: upstreamErr,
      });
      return;
    }

    const nestedData =
      upstreamData.data && typeof upstreamData.data === 'object' && !Array.isArray(upstreamData.data)
        ? (upstreamData.data as Record<string, unknown>)
        : null;

    const resolvedIsMaster =
      upstreamData.isMaster === true ||
      nestedData?.isMaster === true ||
      (upstreamData.user &&
      typeof upstreamData.user === 'object' &&
      !Array.isArray(upstreamData.user)
        ? (upstreamData.user as Record<string, unknown>).isMaster === true
        : false) ||
      (nestedData?.user &&
      typeof nestedData.user === 'object' &&
      !Array.isArray(nestedData.user)
        ? (nestedData.user as Record<string, unknown>).isMaster === true
        : false);

    const baseUpstreamUser: Record<string, unknown> | null =
      upstreamData.user && typeof upstreamData.user === 'object' && !Array.isArray(upstreamData.user)
        ? (upstreamData.user as Record<string, unknown>)
        : nestedData?.user && typeof nestedData.user === 'object' && !Array.isArray(nestedData.user)
        ? (nestedData.user as Record<string, unknown>)
        : typeof upstreamData.email === 'string'
        ? {
            email: upstreamData.email,
            ...(typeof upstreamData.uid === 'string' ? { uid: upstreamData.uid } : {}),
            ...(typeof upstreamData.name === 'string' ? { name: upstreamData.name } : {}),
          }
        : null;

    const upstreamUser: Record<string, unknown> | null = baseUpstreamUser
      ? { ...baseUpstreamUser, isMaster: resolvedIsMaster }
      : resolvedIsMaster
      ? { isMaster: true }
      : null;

    let customToken: string | undefined;
    const upstreamUid =
      upstreamUser && typeof upstreamUser.uid === 'string' ? upstreamUser.uid.trim() : '';
    if (upstreamUid && upstreamUid.length <= 128) {
      try {
        const adminAuth = await getAdminAuthInstance();
        customToken = await adminAuth.createCustomToken(
          upstreamUid,
          resolvedIsMaster ? { isMaster: true, role: 'super_admin' } : undefined
        );
      } catch (err) {
        console.error('[SSO] Failed to create Firebase custom token:', err);
      }
    }

    res.json({
      ok: true,
      verified: true,
      isMaster: resolvedIsMaster,
      user: upstreamUser,
      ...(customToken ? { customToken } : {}),
    });
  });

  // Authenticated User (Master or Tenant): Unified Main Store Card Payment -> POST /api/payments/start
  app.post('/api/payments/start', funnelRateLimit, async (req: Request, res: Response) => {
    const user = await verifyFirebaseUserBearer(req);
    if (!user) {
      res.status(401).json({ ok: false, error: 'غير مصرح — يرجى تسجيل الدخول أولاً.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const orderNumber = String(body.invoiceNumber || body.orderNumber || '').trim().slice(0, 80);
    const tenantId = String(body.tenantId || '').trim().slice(0, 80);
    const tenantName = String(body.tenantName || '').trim().slice(0, 140);
    const planId = String(body.planId || '').trim().slice(0, 60);
    const planName = String(body.planName || '').trim().slice(0, 120);
    const months = Math.max(1, Math.min(36, Math.round(Number(body.months) || 1)));
    const rawAmountTRY = Number(body.amountTRY);
    const rawAmountUSD = Number(body.amountUSD);
    const amountTRY = Number.isFinite(rawAmountTRY) ? Math.min(500_000, Math.max(0, rawAmountTRY)) : 0;
    const amountUSD = Number.isFinite(rawAmountUSD) ? Math.min(50_000, Math.max(0, rawAmountUSD)) : 0;
    const currency = body.currency === 'TRY' ? 'TRY' : 'USD';
    const addons = Array.isArray(body.addons)
      ? body.addons.slice(0, 20).map((a) => String(a || '').trim().slice(0, 100)).filter(Boolean)
      : [];

    if (!orderNumber || !tenantId || (amountTRY <= 0 && amountUSD <= 0)) {
      res.status(400).json({ ok: false, error: 'بيانات الفاتورة أو المبلغ غير مكتملة لبدء الدفع.' });
      return;
    }

    const ownership = await verifyTenantOwnershipOrAdmin(user, tenantId);
    if (!ownership.allowed) {
      res.status(ownership.status).json({ ok: false, error: ownership.error || 'غير مصرح.' });
      return;
    }

    const { origin } = getEffectivePublicOrigin(req);
    const safeReturnUrl = origin
      ? `${origin}/dashboard?tab=subscription&paymentOrder=${encodeURIComponent(orderNumber)}`
      : undefined;

    const result = await forwardToMainSite('/api/payments/start', {
      sourceProjectId: firebaseConfig.projectId,
      sourceDatabaseId: firebaseConfig.firestoreDatabaseId,
      orderNumber,
      invoiceNumber: orderNumber,
      tenantId,
      tenantName: ownership.tenantName || tenantName,
      customerEmail: user.email,
      customerUid: user.uid,
      planId: planId || 'starter',
      planName,
      months,
      amountTRY,
      amountUSD,
      currency,
      addons,
      ...(safeReturnUrl ? { returnUrl: safeReturnUrl, cancelUrl: safeReturnUrl } : {}),
      requestedAt: new Date().toISOString(),
    });

    if (result.errorCode) {
      res.status(result.status).json({
        ok: false,
        code: result.errorCode,
        error: result.errorMessage,
      });
      return;
    }

    if (!result.ok) {
      const upstreamErr =
        typeof result.data?.error === 'string'
          ? result.data.error
          : typeof result.data?.message === 'string'
          ? result.data.message
          : 'تعذّر بدء جلسة الدفع بالبطاقة لدى المتجر الرئيسي حالياً.';
      res.status(result.status >= 400 && result.status < 500 ? result.status : 502).json({
        ok: false,
        upstreamStatus: result.status,
        error: upstreamErr,
      });
      return;
    }

    const upstreamData = result.data || {};
    const rawPayUrl = [
      upstreamData.paymentUrl,
      upstreamData.checkoutUrl,
      upstreamData.redirectUrl,
      upstreamData.url,
    ].find((u): u is string => typeof u === 'string' && u.trim().length > 0);

    let safePaymentUrl = '';
    if (rawPayUrl) {
      try {
        const parsed = new URL(rawPayUrl.trim());
        if (parsed.protocol === 'https:' && !isPrivateOrLoopbackHost(parsed.hostname)) {
          safePaymentUrl = parsed.toString();
        }
      } catch {
        safePaymentUrl = '';
      }
    }

    if (!safePaymentUrl) {
      res.status(502).json({
        ok: false,
        error: 'لم يُرجِع خادم المتجر الرئيسي رابط دفع صالحاً (HTTPS).',
      });
      return;
    }

    res.json({
      ok: true,
      paymentUrl: safePaymentUrl,
      sessionId: typeof upstreamData.sessionId === 'string' ? upstreamData.sessionId : undefined,
      data: upstreamData,
    });
  });

  // Inbound Sync Webhook from Main Store (verified exclusively via x-sync-api-key)
  app.post('/api/sync/inbound', (req: Request, res: Response) => {
    const expectedKey = process.env.ALAA_SYNC_API_KEY?.trim();
    const providedKey = String(req.headers['x-sync-api-key'] || '').trim();
    if (!expectedKey || !providedKey || !timingSafeCompare(providedKey, expectedKey)) {
      res.status(401).json({ error: 'Invalid or missing sync API key.' });
      return;
    }
    res.json({
      ok: true,
      receivedAt: new Date().toISOString(),
      projectId: firebaseConfig.projectId,
      firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
    });
  });

  // Master Admin AI: Auto-generate a complete multi-language tenant website from raw business info
  app.post('/api/ai/generate-tenant', async (req: Request, res: Response) => {
    const admin = await verifySuperAdminBearer(req);
    if (!admin) {
      res.status(401).json({ error: 'غير مصرح — تتطلب العملية تسجيل الدخول بحساب الماستر.' });
      return;
    }

    const { companyName, category, city, phone, notes } = req.body as {
      companyName?: string;
      category?: string;
      city?: string;
      phone?: string;
      notes?: string;
    };

    const cleanName = String(companyName || '').trim().slice(0, 140);
    const cleanNotes = String(notes || '').trim().slice(0, 6000);
    if (!cleanName && !cleanNotes) {
      res.status(400).json({ error: 'يرجى إدخال اسم الشركة أو وصف الخدمات والمعلومات.' });
      return;
    }

    try {
      const ai = getGeminiClient();
      const prompt = `أنت مصمم وخبير محتوى لمواقع الأعمال في تركيا والعالم العربي.
قم بتحويل معلومات المشترك التالية إلى بيانات موقع إلكتروني احترافي جاهز للنشر بثلاث لغات (العربية، التركية، الإنجليزية).

اسم النشاط/الشركة: ${cleanName || 'استخرجه من الوصف'}
التصنيف المقترح: ${String(category || '').trim() || 'اختر الأنسب'}
المدينة: ${String(city || '').trim() || 'إسطنبول'}
الهاتف: ${String(phone || '').trim() || ''}
تفاصيل الخدمات والمعلومات المرسلة من العميل:
${cleanNotes || 'لا توجد تفاصيل إضافية — ابتكر خدمات واقعية واحترافية تناسب اسم النشاط وتصنيفه.'}

التعليمات الصارمة:
- أنشئ 4 إلى 6 خدمات واقعية ومحددة بأسعار تقديرية بالليرة التركية (priceTRY) إذا لم تُذكر أسعار، أو استخدم الأسعار المذكورة.
- أنشئ عرضاً ترويجياً واحداً أو عرضين (offers) و 3 أسئلة شائعة (faqs) واقعية للنشاط.
- اختر templateId و theme و accentColor (بصيغة hex مثل #f59e0b أو #0f766e) متناسقة مع هوية النشاط.
- املأ الحقول بالعربية والتركية والإنجليزية بدقة واحترافية بدون رموز تعبيرية مفرطة.
- أرجع JSON فقط مطابقاً للـ schema المطلوب.`;

      let timer: ReturnType<typeof setTimeout> | undefined;
      const interaction = await Promise.race([
        ai.interactions.create({
          model: GEMINI_FAST_MODEL,
          store: false,
          input: prompt,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: TENANT_AI_SCHEMA,
          },
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error('استغرق الطلب وقتاً أطول من اللازم. حاول مرة أخرى.')),
            30000
          );
        }),
      ]).finally(() => {
        if (timer) clearTimeout(timer);
      });

      const rawText = extractTextFromInteraction(interaction as unknown as InteractionLike);
      if (!rawText) {
        console.error('[AI generate-tenant] Empty model response keys:', Object.keys(interaction || {}));
        res.status(502).json({ error: 'لم يُرجع نموذج الذكاء الاصطناعي محتوى قابلاً للقراءة. حاول مرة أخرى.' });
        return;
      }

      const generated = normalizeAiTenantPayload(parseJsonObjectFromText(rawText), cleanName);
      res.json({ ok: true, generated });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'تعذّر توليد الموقع بالذكاء الاصطناعي حالياً.';
      const isTimeout = /وقتاً أطول|timeout/i.test(message);
      if (!isTimeout) {
        console.error('[AI generate-tenant] Error:', err);
      }
      res.status(isTimeout ? 504 : 500).json({ error: message });
    }
  });

  // Master Admin AI: Ultra-fast parse & TR/EN translation from compact HTML text summary
  app.post('/api/ai/parse-html', async (req: Request, res: Response) => {
    const admin = await verifySuperAdminBearer(req);
    if (!admin) {
      res.status(401).json({ error: 'غير مصرح — تتطلب العملية تسجيل الدخول بحساب الماستر.' });
      return;
    }

    const { html, compactText, companyNameHint } = req.body as {
      html?: string;
      compactText?: string;
      companyNameHint?: string;
    };

    const leanInput =
      typeof compactText === 'string' && compactText.trim().length >= 15
        ? compactText.trim().slice(0, 3500)
        : String(html || '')
            .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
            .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
            .replace(/<!--[\s\S]*?-->/g, '')
            .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, '')
            .replace(/data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+/gi, '')
            .replace(/<[^>]+>/g, '\n')
            .replace(/[ \t]{2,}/g, ' ')
            .replace(/\n{2,}/g, '\n')
            .trim()
            .slice(0, 3500);

    if (leanInput.length < 10) {
      res.status(400).json({ error: 'لا توجد نصوص كافية داخل التصميم للترجمة.' });
      return;
    }

    try {
      const ai = getGeminiClient();
      const prompt = `ترجم ولخّص بيانات موقع العميل التالية وأرجع JSON فقط مطابقاً للـ schema:
- name, nameTR, nameEN, tagline, taglineTR, taglineEN, description, descriptionTR, descriptionEN
- category, templateId, theme, accentColor (hex), city, address, phone, seoTitle, seoDescription
- حتى 4 خدمات مختصرة (services)، عرض واحد (offers)، و2 أسئلة شائعة قصيرة (faqs).
${companyNameHint ? `الاسم: ${String(companyNameHint).slice(0, 100)}` : ''}

النص:
${leanInput}`;

      let timer: ReturnType<typeof setTimeout> | undefined;
      const interaction = await Promise.race([
        ai.interactions.create({
          model: GEMINI_FAST_MODEL,
          store: false,
          input: prompt,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: TENANT_AI_SCHEMA,
          },
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('PARSE_HTML_TIMEOUT')), 28000);
        }),
      ]).finally(() => {
        if (timer) clearTimeout(timer);
      });

      const rawText = extractTextFromInteraction(interaction as unknown as InteractionLike);
      if (!rawText) {
        console.error('[AI parse-html] Empty model response keys:', Object.keys(interaction || {}));
        res.status(502).json({ error: 'تعذّر استخراج الإعدادات من النص.' });
        return;
      }

      const extracted = normalizeAiTenantPayload(
        parseJsonObjectFromText(rawText),
        String(companyNameHint || '').trim()
      );
      res.json({ ok: true, extracted });
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : '';
      if (rawMessage === 'PARSE_HTML_TIMEOUT') {
        res.json({
          ok: false,
          timedOut: true,
          error: 'البيانات المحلية معبّأة وجاهزة — يمكنك المحاولة لاحقاً لإكمال الترجمة التلقائية.',
        });
        return;
      }
      console.error('[AI parse-html] Error:', err);
      const message = rawMessage || 'تعذّر تحليل كود HTML بالذكاء الاصطناعي.';
      res.status(500).json({ error: message });
    }
  });

  // Helper: Resolve a relative asset URL safely against a base HTTP(S) URL
  function resolveCloneUrl(rawRef: string, baseUrl: string): string {
    const trimmed = (rawRef || '').trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('#')) return trimmed;
    const compact = trimmed.replace(/[\u0000-\u0020\u007f]+/g, '');
    if (/^(javascript|vbscript|file):/i.test(compact)) return '';
    if (/^data:/i.test(compact)) {
      return /^data:image\/(?:png|jpeg|jpg|webp|gif|avif)(?:;charset=[^;,]+)?;base64,[a-z0-9+/=]+$/i.test(
        compact
      )
        ? trimmed
        : '';
    }
    if (/^(mailto|tel):/i.test(compact)) {
      return trimmed;
    }
    try {
      const resolved = new URL(trimmed, baseUrl);
      if (resolved.protocol === 'https:' || resolved.protocol === 'http:') {
        return resolved.toString();
      }
      return '';
    } catch {
      return '';
    }
  }

  function rewriteCssUrlsForClone(cssText: string, baseUrl: string): string {
    return cssText.replace(
      /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi,
      (full, quote: string, rawTarget: string) => {
        const clean = rawTarget.trim();
        if (!clean || clean.startsWith('#')) return full;
        const compact = clean.replace(/[\u0000-\u0020\u007f]+/g, '');
        if (
          /^(javascript|vbscript|file):/i.test(compact) ||
          /^data:(?:text\/html|image\/svg\+xml)/i.test(compact)
        ) {
          return 'url("")';
        }
        if (/^data:(?:image\/(?:png|jpeg|jpg|webp|gif|avif)|font\/|application\/(?:font-|x-font-))/i.test(compact)) {
          return full;
        }
        const abs = resolveCloneUrl(clean, baseUrl);
        if (!abs) return 'url("")';
        return `url(${quote || '"'}${abs}${quote || '"'})`;
      }
    );
  }

  // Secure pinned-IP HTTP(S) fetcher with manual redirect validation & strict byte/time caps
  async function safeFetchExternalText(
    rawUrl: string,
    opts: { maxBytes: number; timeoutMs: number; accept: string; maxRedirects?: number }
  ): Promise<{ text: string; finalUrl: string; contentType: string }> {
    const maxRedirects = opts.maxRedirects ?? 3;
    let currentUrl = rawUrl.trim();

    for (let hop = 0; hop <= maxRedirects; hop += 1) {
      let parsed: URL;
      try {
        parsed = new URL(currentUrl);
      } catch {
        throw new Error('رابط الموقع غير صالح. تأكد من البدء بـ https:// أو http://');
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('يُسمح فقط بروابط http:// أو https://');
      }
      if (parsed.username || parsed.password) {
        throw new Error('لا يُسمح بروابط تحتوي على بيانات دخول مدمجة.');
      }
      const hostname = parsed.hostname.toLowerCase();
      if (!hostname || hostname === 'localhost' || hostname.endsWith('.local')) {
        throw new Error('غير مسموح بالوصول إلى العناوين المحلية أو الداخلية.');
      }

      const literalVer = net.isIP(hostname);
      let pinnedIp = '';
      let pinnedFamily: 4 | 6 = 4;

      if (literalVer !== 0) {
        if (isPrivateOrReservedIp(hostname)) {
          throw new Error('غير مسموح بالوصول إلى عناوين الشبكة الداخلية أو المحجوزة.');
        }
        pinnedIp = hostname;
        pinnedFamily = literalVer === 6 ? 6 : 4;
      } else {
        const records = await dns.lookup(hostname, { all: true }).catch(() => []);
        if (!records.length) {
          throw new Error(`تعذّر العثور على النطاق «${hostname}». تأكد من صحة الرابط.`);
        }
        if (records.some((r) => isPrivateOrReservedIp(r.address))) {
          throw new Error('النطاق يشير إلى عنوان محلي أو محجوز ولا يمكن نسخه.');
        }
        pinnedIp = records[0].address;
        pinnedFamily = records[0].family === 6 ? 6 : 4;
      }

      const fetchRes = await new Promise<{
        statusCode: number;
        headers: http.IncomingHttpHeaders;
        body: string;
      }>((resolve, reject) => {
        const isHttps = parsed.protocol === 'https:';
        const client = isHttps ? https : http;
        const reqOptions: https.RequestOptions = {
          protocol: parsed.protocol,
          hostname: parsed.hostname,
          port: parsed.port || (isHttps ? 443 : 80),
          path: `${parsed.pathname}${parsed.search}`,
          method: 'GET',
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            Accept: opts.accept,
            'Accept-Language': 'ar,tr,en;q=0.8',
            'Accept-Encoding': 'identity',
          },
          timeout: opts.timeoutMs,
          lookup: (
            _h: string,
            _o: unknown,
            cb: (err: NodeJS.ErrnoException | null, address: string, family: number) => void
          ) => {
            cb(null, pinnedIp, pinnedFamily);
          },
        };

        const outReq = client.request(reqOptions, (inRes) => {
          const statusCode = inRes.statusCode || 0;
          if ([301, 302, 303, 307, 308].includes(statusCode)) {
            inRes.resume();
            resolve({ statusCode, headers: inRes.headers, body: '' });
            return;
          }

          let total = 0;
          const chunks: Buffer[] = [];
          inRes.on('data', (chunk: Buffer) => {
            total += chunk.length;
            if (total > opts.maxBytes) {
              outReq.destroy();
              reject(new Error('حجم الصفحة أكبر من الحد المسموح به للنسخ (2.5 ميجابايت).'));
              return;
            }
            chunks.push(chunk);
          });
          inRes.on('end', () => {
            resolve({
              statusCode,
              headers: inRes.headers,
              body: Buffer.concat(chunks).toString('utf-8'),
            });
          });
          inRes.on('error', reject);
        });

        outReq.on('timeout', () => {
          outReq.destroy();
          reject(new Error('انتهت مهلة الاتصال بالموقع المستهدف. حاول مرة أخرى.'));
        });
        outReq.on('error', (err) => reject(err));
        outReq.end();
      });

      if ([301, 302, 303, 307, 308].includes(fetchRes.statusCode)) {
        const location = String(fetchRes.headers.location || '').trim();
        if (!location || hop === maxRedirects) {
          throw new Error('الموقع يقوم بعدد كبير من عمليات إعادة التوجيه.');
        }
        currentUrl = new URL(location, parsed.toString()).toString();
        continue;
      }

      if (fetchRes.statusCode < 200 || fetchRes.statusCode >= 300) {
        throw new Error(`رفض الموقع الطلب (رمز الاستجابة ${fetchRes.statusCode}).`);
      }

      return {
        text: fetchRes.body,
        finalUrl: parsed.toString(),
        contentType: String(fetchRes.headers['content-type'] || '').toLowerCase(),
      };
    }

    throw new Error('تعذّر إتمام جلب الرابط.');
  }

  function decodeHtmlEntitiesQuick(raw: string): string {
    return (raw || '')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&nbsp;/gi, ' ');
  }

  function extractCloneMeta(html: string, finalUrl: string) {
    const pickMeta = (pattern: RegExp) => {
      const m = html.match(pattern);
      return m ? decodeHtmlEntitiesQuick(m[1]).replace(/\s+/g, ' ').trim() : '';
    };
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch
      ? decodeHtmlEntitiesQuick(titleMatch[1]).replace(/\s+/g, ' ').trim().slice(0, 120)
      : '';
    const description =
      pickMeta(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
      pickMeta(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i) ||
      '';
    const rawOgImage =
      pickMeta(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      pickMeta(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);
    const ogImage = rawOgImage ? resolveCloneUrl(rawOgImage, finalUrl) : '';

    const rawFavicon = pickMeta(
      /<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']+)["']/i
    );
    const favicon = rawFavicon ? resolveCloneUrl(rawFavicon, finalUrl) : '';

    const waMatch = html.match(/https?:\/\/(?:wa\.me|api\.whatsapp\.com\/send\?[^"']*phone=)(\d{8,15})/i);
    const telMatch = html.match(/href=["']tel:([+\d\s()-]{7,22})["']/i);
    const phone = telMatch ? telMatch[1].trim() : waMatch ? `+${waMatch[1]}` : '';

    const images = new Set<string>();
    if (ogImage && /^https?:\/\//i.test(ogImage)) images.add(ogImage);
    const imgMatches = html.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi);
    for (const m of imgMatches) {
      const abs = resolveCloneUrl(m[1], finalUrl);
      if (abs && /^https?:\/\//i.test(abs) && !/pixel|tracker|spacer|1x1/i.test(abs)) {
        images.add(abs);
      }
      if (images.size >= 14) break;
    }

    const hexColors = Array.from(
      html.matchAll(/#([0-9a-fA-F]{6})\b/g),
      (m) => `#${m[1].toLowerCase()}`
    ).filter((h) => !['#ffffff', '#000000', '#f8fafc', '#f1f5f9', '#e2e8f0', '#cbd5e1'].includes(h));
    const colorFreq = new Map<string, number>();
    for (const h of hexColors) colorFreq.set(h, (colorFreq.get(h) || 0) + 1);
    const dominantColor =
      Array.from(colorFreq.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || '#ff6c4c';

    const visibleText = decodeHtmlEntitiesQuick(
      html
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
        .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, '')
        .replace(/<[^>]+>/g, ' ')
    )
      .replace(/\s+/g, ' ')
      .trim();

    return {
      title,
      description,
      ogImage,
      favicon,
      phone,
      whatsapp: waMatch ? waMatch[1] : phone.replace(/[^0-9]/g, ''),
      dominantColor,
      images: Array.from(images),
      visibleText,
    };
  }

  function sanitizeAndAbsolutizeClonedHtml(
    rawHtml: string,
    finalUrl: string,
    inlinedCssBlocks: string[]
  ): string {
    let out = rawHtml
      // Strip scripts, active embedded objects, base tags, CSP / refresh meta tags, and inline handlers
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, '')
      .replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, '')
      .replace(/<applet\b[^>]*>[\s\S]*?<\/applet>/gi, '')
      .replace(/<embed\b[^>]*>/gi, '')
      .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, '')
      .replace(/<base\b[^>]*>/gi, '')
      .replace(/<meta[^>]+http-equiv=["'](?:content-security-policy|refresh)["'][^>]*>/gi, '')
      .replace(/\s(on[a-z]+|srcdoc)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

    // Rewrite relative URLs in src, poster, and dangerous formaction/xlink:href attributes
    out = out.replace(
      /\b(src|poster)\s*=\s*(["'])([^"']+)\2/gi,
      (_full, attr: string, quote: string, val: string) => {
        const abs = resolveCloneUrl(val, finalUrl);
        return abs ? `${attr}=${quote}${abs}${quote}` : `${attr}=${quote}${quote}`;
      }
    );

    out = out.replace(
      /\b(href|formaction|xlink:href)\s*=\s*(["'])([^"']+)\2/gi,
      (_full, attr: string, quote: string, val: string) => {
        const abs = resolveCloneUrl(val, finalUrl);
        const fallback = attr.toLowerCase() === 'href' ? '#' : '';
        return abs ? `${attr}=${quote}${abs}${quote}` : `${attr}=${quote}${fallback}${quote}`;
      }
    );

    // Rewrite srcset entries
    out = out.replace(/\bsrcset\s*=\s*(["'])([^"']+)\1/gi, (_full, quote: string, val: string) => {
      const updated = val
        .split(',')
        .map((entry) => {
          const parts = entry.trim().split(/\s+/);
          if (!parts[0]) return '';
          const abs = resolveCloneUrl(parts[0], finalUrl);
          return abs ? [abs, ...parts.slice(1)].join(' ') : '';
        })
        .filter(Boolean)
        .join(', ');
      return `srcset=${quote}${updated}${quote}`;
    });

    // Rewrite inline style url(...) and <style> url(...)
    out = out.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (_full, attrs: string, css: string) => {
      return `<style${attrs}>${rewriteCssUrlsForClone(css, finalUrl)}</style>`;
    });
    out = out.replace(/\bstyle\s*=\s*(["'])([^"']+)\1/gi, (_full, quote: string, css: string) => {
      return `style=${quote}${rewriteCssUrlsForClone(css, finalUrl)}${quote}`;
    });

    // Remove external stylesheet <link> tags that we already inlined, or keep unresolved ones safe
    if (inlinedCssBlocks.length > 0) {
      const combinedStyle = `\n<style data-cloned-styles="true">\n${inlinedCssBlocks.join('\n\n')}\n</style>\n`;
      if (/<\/head>/i.test(out)) {
        out = out.replace(/<\/head>/i, `${combinedStyle}</head>`);
      } else {
        out = `${combinedStyle}${out}`;
      }
    }

    return out;
  }

  // Master Admin AI: Clone an external website URL in full detail (exact HTML/CSS/assets or AI clean rebuild)
  app.post('/api/ai/clone-url', async (req: Request, res: Response) => {
    const admin = await verifySuperAdminBearer(req);
    if (!admin) {
      res.status(401).json({ error: 'غير مصرح — تتطلب العملية تسجيل الدخول بحساب الماستر.' });
      return;
    }

    const { url, mode, brandNameOverride, phoneOverride } = req.body as {
      url?: string;
      mode?: 'exact' | 'ai_rebuild';
      brandNameOverride?: string;
      phoneOverride?: string;
    };

    const rawUrl = String(url || '').trim();
    if (!rawUrl) {
      res.status(400).json({ error: 'يرجى إدخال رابط الموقع المراد نسخه.' });
      return;
    }
    const normalizedInput = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const cloneMode = mode === 'ai_rebuild' ? 'ai_rebuild' : 'exact';

    try {
      const page = await safeFetchExternalText(normalizedInput, {
        maxBytes: 2_500_000,
        timeoutMs: 12000,
        accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      });

      const looksLikeHtml =
        page.contentType.includes('text/html') ||
        page.contentType.includes('xhtml') ||
        /<!doctype\s+html|<html\b|<body\b/i.test(page.text.slice(0, 1200));
      if (!looksLikeHtml) {
        res.status(400).json({ error: 'الرابط لا يُرجع صفحة ويب HTML صالحة للنسخ.' });
        return;
      }

      const meta = extractCloneMeta(page.text, page.finalUrl);
      const warnings: string[] = [];

      if (meta.visibleText.length < 180) {
        warnings.push(
          'يبدو أن هذا الموقع يعتمد بكثافة على JavaScript لعرض المحتوى؛ إذا ظهرت المعاينة ناقصة جرّب وضع «إعادة بناء ذكية (AI)» أو ارفع HTML محفوظاً من المتصفح.'
        );
      }

      // Inline up to 3 external CSS stylesheets for faithful visual fidelity
      const cssHrefs: string[] = [];
      const linkMatches = page.text.matchAll(
        /<link\b[^>]*rel=["'][^"']*stylesheet[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>/gi
      );
      for (const m of linkMatches) {
        const absCss = resolveCloneUrl(m[1], page.finalUrl);
        if (absCss && !cssHrefs.includes(absCss) && !/fonts\.googleapis\.com/i.test(absCss)) {
          cssHrefs.push(absCss);
        }
        if (cssHrefs.length >= 3) break;
      }
      // Also catch reversed attribute order (href before rel)
      if (cssHrefs.length < 3) {
        const revMatches = page.text.matchAll(
          /<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["'][^"']*stylesheet[^"']*["'][^>]*>/gi
        );
        for (const m of revMatches) {
          const absCss = resolveCloneUrl(m[1], page.finalUrl);
          if (absCss && !cssHrefs.includes(absCss) && !/fonts\.googleapis\.com/i.test(absCss)) {
            cssHrefs.push(absCss);
          }
          if (cssHrefs.length >= 3) break;
        }
      }

      const inlinedCssBlocks: string[] = [];
      let inlinedStylesCount = 0;
      if (cloneMode === 'exact' && cssHrefs.length > 0) {
        await Promise.all(
          cssHrefs.map(async (cssUrl) => {
            try {
              const cssRes = await safeFetchExternalText(cssUrl, {
                maxBytes: 260_000,
                timeoutMs: 6000,
                accept: 'text/css,*/*;q=0.5',
                maxRedirects: 2,
              });
              if (cssRes.text && cssRes.text.trim().length > 0) {
                inlinedCssBlocks.push(rewriteCssUrlsForClone(cssRes.text, cssRes.finalUrl));
                inlinedStylesCount += 1;
              }
            } catch {
              // Non-fatal: keep original <link> tag intact
            }
          })
        );
      }

      let finalHtml = '';
      if (cloneMode === 'ai_rebuild') {
        const ai = getGeminiClient();
        const targetBrand = String(brandNameOverride || '').trim() || meta.title || new URL(page.finalUrl).hostname;
        const targetPhone = String(phoneOverride || '').trim() || meta.phone;
        const imageList = meta.images.slice(0, 8).join('\n');
        const prompt = `أنت مصمم واجهات محترف. أنشئ صفحة هبوط HTML كاملة ومستقلة (<!DOCTYPE html> مع Tailwind CDN <script src="https://cdn.tailwindcss.com"></script> وخط Cairo من Google Fonts) باللغة العربية واتجاه RTL تعيد بناء الموقع الموصوف أدناه بتصميم عصري فاخر ومتجاوب مع الهاتف.

الاسم / العلامة التجارية: ${targetBrand}
اللون الرئيسي المستوحى من الموقع: ${meta.dominantColor}
الهاتف / الواتساب: ${targetPhone || 'غير محدد'}
الرابط المرجعي: ${page.finalUrl}
الوصف: ${meta.description || '—'}
الصور المستخرجة من الموقع (استخدمها في <img> حيثما يناسب):
${imageList || 'استخدم تصميماً نظيفاً بأيقونات أو صور placeholder عالية الجودة'}

مقتطف المحتوى الأصلي للموقع:
${meta.visibleText.slice(0, 4500)}

التعليمات الصارمة:
- أرجع كود HTML الكامل فقط بدون أي شرح أو markdown fences (\`\`\`).
- أنشئ أقساماً متكاملة: شريط تنقل علوي، قسم Hero بارز، من نحن، الخدمات/المنتجات في بطاقات، معرض صور (إن توفرت)، لماذا نحن، وتواصل/تذييل واضح مع زر واتساب.
- احترم اللون الرئيسي واجعل التباين واضحاً وممتازاً على الهاتف والحاسوب.`;

        let timer: ReturnType<typeof setTimeout> | undefined;
        const interaction = await Promise.race([
          ai.interactions.create({
            model: GEMINI_FAST_MODEL,
            store: false,
            input: prompt,
          }),
          new Promise<never>((_, reject) => {
            timer = setTimeout(
              () => reject(new Error('استغرقت إعادة البناء وقتاً أطول من اللازم. حاول مرة أخرى.')),
              35000
            );
          }),
        ]).finally(() => {
          if (timer) clearTimeout(timer);
        });

        const rawAiHtml = extractTextFromInteraction(interaction as unknown as InteractionLike)
          .replace(/^```(?:html)?\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();

        if (!rawAiHtml || rawAiHtml.length < 150) {
          res.status(502).json({ error: 'لم يُرجع الذكاء الاصطناعي تصميماً كاملاً. حاول مرة أخرى.' });
          return;
        }
        finalHtml = sanitizeAndAbsolutizeClonedHtml(rawAiHtml, page.finalUrl, []);
      } else {
        finalHtml = sanitizeAndAbsolutizeClonedHtml(page.text, page.finalUrl, inlinedCssBlocks);

        // Optional brand/phone quick-replace requested by the admin
        const cleanBrandOverride = String(brandNameOverride || '').trim();
        if (cleanBrandOverride && meta.title && meta.title.length >= 2 && meta.title.length <= 80) {
          const shortOrig = meta.title.split(/[|\-–—]/)[0].trim();
          if (shortOrig.length >= 3) {
            const escaped = shortOrig.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const safeBrand = cleanBrandOverride
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;')
              .replace(/"/g, '&quot;')
              .replace(/'/g, '&#39;');
            finalHtml = finalHtml.replace(new RegExp(escaped, 'g'), () => safeBrand);
          }
        }
        const cleanPhoneOverride = String(phoneOverride || '').trim();
        if (cleanPhoneOverride && meta.whatsapp && meta.whatsapp.length >= 8) {
          const newDigits = cleanPhoneOverride.replace(/[^0-9]/g, '');
          if (newDigits.length >= 8) {
            finalHtml = finalHtml.replaceAll(`wa.me/${meta.whatsapp}`, `wa.me/${newDigits}`);
          }
        }
      }

      res.json({
        ok: true,
        cloned: {
          html: finalHtml,
          finalUrl: page.finalUrl,
          mode: cloneMode,
          title: String(brandNameOverride || '').trim() || meta.title || new URL(page.finalUrl).hostname,
          description: meta.description,
          coverImage: meta.ogImage || meta.images[0] || '',
          favicon: meta.favicon,
          phone: String(phoneOverride || '').trim() || meta.phone,
          dominantColor: meta.dominantColor,
          inlinedStylesCount,
          extractedImagesCount: meta.images.length,
          visibleTextLength: meta.visibleText.length,
          warnings,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذّر جلب ونسخ الموقع المطلوب.';
      res.status(400).json({ error: msg });
    }
  });

  // Master Admin AI: Interactive visual HTML editor ("يحرر") using fast indexed DOM operations
  app.post('/api/ai/edit-html', async (req: Request, res: Response) => {
    const admin = await verifySuperAdminBearer(req);
    if (!admin) {
      res.status(401).json({ error: 'غير مصرح — تتطلب العملية تسجيل الدخول بحساب الماستر.' });
      return;
    }

    const {
      instruction,
      domOutline,
      hasHtml,
      selectedElement,
      attachedImageDataUrl,
      uploadedAssetUrl,
      tenantSummary,
    } = req.body as {
      instruction?: string;
      domOutline?: string;
      hasHtml?: boolean;
      selectedElement?: {
        targetId?: number | null;
        tag?: string;
        label?: string;
        humanTitle?: string;
        locationLabel?: string;
        text?: string;
        src?: string;
        href?: string;
        icon?: string;
        clickAttr?: string;
        className?: string;
        outerHtmlSnippet?: string;
        parentContext?: string;
      } | null;
      attachedImageDataUrl?: string;
      uploadedAssetUrl?: string;
      tenantSummary?: {
        name?: string;
        category?: string;
        whatsapp?: string;
        city?: string;
      };
    };

    const cleanInstruction = String(instruction || '').trim().slice(0, 1500);
    const cleanOutline = String(domOutline || '').trim().slice(0, 7500);
    if (!cleanInstruction) {
      res.status(400).json({ error: 'يرجى كتابة الأمر أو التعديل المطلوب.' });
      return;
    }

    try {
      const ai = getGeminiClient();
      const assetNote = uploadedAssetUrl
        ? `\nرابط الصورة المرفوعة الجاهز للاستخدام داخل التصميم:\n${String(uploadedAssetUrl).slice(0, 65000)}`
        : '';

      const selectedNote =
        selectedElement && typeof selectedElement === 'object'
          ? `\nالعنصر الذي حدده المستخدم مباشرةً بالنقر على الشاشة الحية الآن:
- الوصف الدقيق: ${String(selectedElement.humanTitle || selectedElement.label || selectedElement.tag || '').slice(0, 100)}
${selectedElement.locationLabel ? `- الموقع في الصفحة: ${String(selectedElement.locationLabel).slice(0, 80)}\n` : ''}- targetId الدقيق: ${typeof selectedElement.targetId === 'number' ? selectedElement.targetId : 'غير مرقّم'}
- الوسم: <${String(selectedElement.tag || '').slice(0, 20)}>
- النص الظاهر: "${String(selectedElement.text || '').slice(0, 180)}"
${selectedElement.icon ? `- الأيقونة: ${String(selectedElement.icon).slice(0, 80)}\n` : ''}${selectedElement.clickAttr ? `- حدث النقر: ${String(selectedElement.clickAttr).slice(0, 120)}\n` : ''}${selectedElement.href ? `- الرابط href: ${String(selectedElement.href).slice(0, 120)}\n` : ''}${selectedElement.src ? `- رابط الصورة src: ${String(selectedElement.src).slice(0, 180)}\n` : ''}- السياق المحيط: "${String(selectedElement.parentContext || '').slice(0, 140)}"
- مقتطف HTML: ${String(selectedElement.outerHtmlSnippet || '').slice(0, 420)}`
          : '';

      const systemPrompt = `أنت محرر واجهات ويب سريع ودقيق داخل منصة مواقع عربية.
بدلاً من إعادة كتابة الصفحة كاملة، أرجع قائمة عمليات تعديل محددة (operations) لتنفيذها فوراً على الصفحة.
أنواع العمليات المتاحة:
- remove: حذف عنصر أو قسم محدد عبر targetId (رقم العنصر مثل 12 من القائمة) أو selector.
- set_text: تعديل نص عنصر عبر targetId و value.
- set_image: تغيير أو إضافة صورة لعنصر <img> أو قسم عبر targetId و value (رابط الصورة).
- set_attr: تعديل خاصية مثل href أو class عبر targetId و attrName و value.
- set_style: تعديل أو إضافة تنسيقات CSS مباشرة للعنصر مثل اللون أو الحجم أو الخلفية عبر targetId و value (مثال: "background-color: #10b981; color: #fff; font-size: 20px;").
- insert_html: إضافة كود HTML قصير وأنيق (بطاقة/قسم/زر واتساب) قبل/بعد/داخل targetId عبر position ("beforebegin"|"afterbegin"|"beforeend"|"afterend") و html.
- replace_html: استبدال عنصر معين عبر targetId و html.
- replace_full_html: فقط إذا لم يكن هناك كود HTML مرفق حالياً (hasHtml=false).

قواعد مهمة:
1. إذا كان هناك عنصر محدد من الشاشة الحية (targetId الدقيق)، استخدم targetId الخاص به مباشرة لتنفيذ التعديل (حذف، تعديل نص، تغيير لون/حجم بـ set_style، وضع صورة بـ set_image، إلخ) إلا إذا طلب المستخدم صراحة عنصراً مختلفاً.
2. إذا أرفق المستخدم صورة/لقطة شاشة وأشار لعنصر بجانب زر معين، حدد رقمه بدقة من قائمة العناصر ونفّذ العملية المناسبة.
3. التواصل بالواتساب فقط (https://wa.me/...) — لا تضع أرقام هاتف تقليدية منفصلة أو tel: أو تسجيل دخول/كلمة سر.
4. أرجع JSON فقط مطابقاً للـ schema.`;

      const textPrompt = `بيانات النشاط:
- الاسم: ${String(tenantSummary?.name || '').slice(0, 100)}
- التصنيف: ${String(tenantSummary?.category || '').slice(0, 60)}
- المدينة: ${String(tenantSummary?.city || '').slice(0, 60)}
- الواتساب: ${String(tenantSummary?.whatsapp || '').slice(0, 30)}
${selectedNote}
${assetNote}

طلب المستخدم:
${cleanInstruction}

${
  hasHtml && cleanOutline
    ? `قائمة عناصر الصفحة المرقّمة ([#targetId]):\n${cleanOutline}`
    : 'الصفحة لا تحتوي على كود HTML مخصص بعد — أنشئ قسماً/تصميماً عربياً RTL باستخدام replace_full_html.'
}`;

      const multimodalInput: Array<
        { type: 'image'; mime_type: string; data: string } | { type: 'text'; text: string }
      > = [];

      const imgMatch =
        typeof attachedImageDataUrl === 'string'
          ? attachedImageDataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i)
          : null;
      if (imgMatch) {
        multimodalInput.push({
          type: 'image',
          mime_type: imgMatch[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : imgMatch[1].toLowerCase(),
          data: imgMatch[2],
        });
      }
      multimodalInput.push({ type: 'text', text: textPrompt });

      const editSchema = {
        type: 'object',
        properties: {
          reply: { type: 'string' },
          operations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                action: {
                  type: 'string',
                  enum: [
                    'remove',
                    'set_text',
                    'set_image',
                    'set_attr',
                    'set_style',
                    'insert_html',
                    'replace_html',
                    'replace_full_html',
                  ],
                },
                targetId: { type: 'number' },
                selector: { type: 'string' },
                position: {
                  type: 'string',
                  enum: ['beforebegin', 'afterbegin', 'beforeend', 'afterend'],
                },
                attrName: { type: 'string' },
                value: { type: 'string' },
                html: { type: 'string' },
              },
              required: ['action'],
            },
          },
        },
        required: ['reply', 'operations'],
      };

      let timer: ReturnType<typeof setTimeout> | undefined;
      const interaction = await Promise.race([
        ai.interactions.create({
          model: GEMINI_FAST_MODEL,
          system_instruction: systemPrompt,
          input: multimodalInput.length === 1 ? textPrompt : multimodalInput,
          store: false,
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: editSchema,
          },
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error('استغرق تنفيذ التعديل وقتاً أطول من اللازم. حاول مرة أخرى.')),
            28000
          );
        }),
      ]).finally(() => {
        if (timer) clearTimeout(timer);
      });

      const rawText = extractTextFromInteraction(interaction as unknown as InteractionLike);
      if (!rawText) {
        res.status(502).json({ error: 'لم يُرجع المحرر الذكي خطوات تعديل واضحة. حاول مرة أخرى.' });
        return;
      }

      const parsed = parseJsonObjectFromText(rawText);
      const reply =
        typeof parsed.reply === 'string' && parsed.reply.trim()
          ? parsed.reply.trim()
          : 'تم تطبيق التعديل على التصميم بنجاح.';
      const operations = Array.isArray(parsed.operations) ? parsed.operations : [];

      res.json({ ok: true, reply, operations });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذّر تنفيذ التعديل الذكي حالياً.';
      const isTimeout = /وقتاً أطول|timeout/i.test(msg);
      if (!isTimeout) console.error('[AI edit-html] Error:', err);
      res.status(isTimeout ? 504 : 500).json({ error: msg });
    }
  });

  // Live Custom Domain DNS + SSL Inspector + Optional Cloudflare for SaaS Provisioner
  app.post('/api/domains/verify', async (req: Request, res: Response) => {
    const admin = await verifySuperAdminBearer(req);
    if (!admin) {
      res.status(401).json({ error: 'غير مصرح — يتطلب حساب المدير العام المعتمد.' });
      return;
    }

    const { domain: rawDomain, provisionCloudflare } = (req.body || {}) as {
      domain?: unknown;
      provisionCloudflare?: boolean;
    };

    const domain = String(rawDomain || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '')
      .replace(/\.$/, '');

    const fqdnRegex = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/;
    if (
      !domain ||
      domain.length > 160 ||
      !fqdnRegex.test(domain) ||
      domain.endsWith('.local') ||
      domain.endsWith('.internal') ||
      domain.endsWith('.localhost') ||
      /^\d+\.\d+\.\d+\.\d+$/.test(domain)
    ) {
      res.status(400).json({ error: 'يرجى إدخال اسم دومين صحيح (مثال: mybrand.com).' });
      return;
    }

    const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .split(':')[0]
      .trim()
      .toLowerCase();

    const withTimeout = <T,>(promise: Promise<T>, ms: number, fallback: T): Promise<T> =>
      Promise.race([
        promise,
        new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
      ]);

    let cnameRecords: string[] = [];
    let aRecords: string[] = [];
    let aaaaRecords: string[] = [];

    try {
      cnameRecords = await withTimeout(
        dns.resolveCname(domain).catch(() => []),
        3500,
        [] as string[]
      );
      if (cnameRecords.length === 0 && !domain.startsWith('www.')) {
        cnameRecords = await withTimeout(
          dns.resolveCname(`www.${domain}`).catch(() => []),
          3500,
          [] as string[]
        );
      }
      aRecords = await withTimeout(
        dns.resolve4(domain).catch(() => []),
        3500,
        [] as string[]
      );
      aaaaRecords = await withTimeout(
        dns.resolve6(domain).catch(() => []),
        3500,
        [] as string[]
      );
    } catch {
      // Ignore transient DNS lookup failures
    }

    const allResolvedIps = [...aRecords, ...aaaaRecords];
    if (allResolvedIps.some((ip) => isPrivateOrReservedIp(ip))) {
      res.status(400).json({ error: 'لا يُسمح بفحص نطاقات تشير إلى عناوين شبكة داخلية أو محجوزة.' });
      return;
    }

    const cleanedCnames = cnameRecords.map((c) => c.toLowerCase().replace(/\.$/, ''));
    const pointsToPlatform =
      Boolean(expectedHost) && cleanedCnames.some((c) => c === expectedHost || c.endsWith(`.${expectedHost}`));
    const dnsResolved = cleanedCnames.length > 0 || allResolvedIps.length > 0;
    const pinnedPublicIp = aRecords[0] || aaaaRecords[0] || '';

    let ssl: {
      reachable: boolean;
      valid: boolean;
      issuer?: string;
      validTo?: string;
      error?: string;
    } = {
      reachable: false,
      valid: false,
    };

    if (dnsResolved && pinnedPublicIp && !isPrivateOrReservedIp(pinnedPublicIp)) {
      ssl = await new Promise((resolve) => {
        const socket = tls.connect(
          {
            host: pinnedPublicIp,
            port: 443,
            servername: domain,
            rejectUnauthorized: false,
          },
          () => {
            try {
              const cert = socket.getPeerCertificate();
              const authorized = socket.authorized;
              const issuer =
                typeof cert?.issuer?.O === 'string'
                  ? cert.issuer.O
                  : typeof cert?.issuer?.CN === 'string'
                  ? cert.issuer.CN
                  : undefined;
              const validTo = typeof cert?.valid_to === 'string' ? cert.valid_to : undefined;
              socket.end();
              resolve({
                reachable: true,
                valid: authorized,
                issuer,
                validTo,
                error: authorized ? undefined : String(socket.authorizationError || 'UNTRUSTED_CERT'),
              });
            } catch {
              socket.destroy();
              resolve({ reachable: true, valid: false, error: 'CERT_PARSE_ERROR' });
            }
          }
        );

        socket.setTimeout(3800, () => {
          socket.destroy();
          resolve({ reachable: false, valid: false, error: 'TLS_TIMEOUT' });
        });
        socket.on('error', () => {
          socket.destroy();
          resolve({ reachable: false, valid: false, error: 'TLS_CONNECT_FAILED' });
        });
      });
    }

    let cloudflare: {
      configured: boolean;
      attempted: boolean;
      status?: string;
      sslStatus?: string;
      hostnameId?: string;
      message?: string;
    } = {
      configured: Boolean(process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ZONE_ID),
      attempted: false,
    };

    if (provisionCloudflare) {
      const cfToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
      const cfZone = process.env.CLOUDFLARE_ZONE_ID?.trim();
      if (!cfToken || !cfZone || !/^[a-f0-9]{32}$/i.test(cfZone)) {
        cloudflare = {
          configured: false,
          attempted: false,
          message:
            'التفعيل الآلي عبر Cloudflare يتطلب ضبط CLOUDFLARE_API_TOKEN و CLOUDFLARE_ZONE_ID بشكل صحيح في إعدادات الخادم.',
        };
      } else {
        cloudflare.attempted = true;
        try {
          const cfResp = await fetch(
            `https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(cfZone)}/custom_hostnames`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${cfToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                hostname: domain,
                ssl: {
                  method: 'http',
                  type: 'dv',
                  settings: { min_tls_version: '1.2' },
                },
              }),
              signal: AbortSignal.timeout(10_000),
            }
          );
          const cfJson = (await cfResp.json()) as {
            success?: boolean;
            result?: { id?: string; status?: string; ssl?: { status?: string } };
            errors?: Array<{ code?: number; message?: string }>;
          };

          if (cfJson.success && cfJson.result) {
            cloudflare = {
              configured: true,
              attempted: true,
              hostnameId: cfJson.result.id,
              status: cfJson.result.status,
              sslStatus: cfJson.result.ssl?.status,
              message: 'تم تسجيل الدومين في Cloudflare وبدء إصدار شهادة SSL تلقائياً.',
            };
          } else {
            // Check if already exists -> fetch status
            const lookupResp = await fetch(
              `https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(
                cfZone
              )}/custom_hostnames?hostname=${encodeURIComponent(domain)}`,
              {
                headers: { Authorization: `Bearer ${cfToken}` },
                signal: AbortSignal.timeout(10_000),
              }
            );
            const lookupJson = (await lookupResp.json()) as {
              success?: boolean;
              result?: Array<{ id?: string; status?: string; ssl?: { status?: string } }>;
            };
            const existing = lookupJson.success ? lookupJson.result?.[0] : undefined;
            if (existing) {
              cloudflare = {
                configured: true,
                attempted: true,
                hostnameId: existing.id,
                status: existing.status,
                sslStatus: existing.ssl?.status,
                message: 'الدومين مسجل مسبقاً في Cloudflare — تم تحديث حالة شهادة SSL.',
              };
            } else {
              cloudflare = {
                configured: true,
                attempted: true,
                message: 'تعذر تسجيل الدومين عبر Cloudflare API.',
              };
            }
          }
        } catch {
          cloudflare = {
            configured: true,
            attempted: true,
            message: 'فشل الاتصال بخادم Cloudflare.',
          };
        }
      }
    }

    res.json({
      domain,
      expectedHost,
      dnsResolved,
      pointsToPlatform,
      cnameRecords: cleanedCnames,
      aRecords,
      ssl,
      cloudflare,
      checkedAt: new Date().toISOString(),
    });
  });

  // Super Admin: live expiring subscriptions check (ready for cron/automation integration)
  app.get('/api/reminders/expiring', async (req: Request, res: Response) => {
    const admin = await verifySuperAdminBearer(req);
    if (!admin) {
      res.status(401).json({ error: 'غير مصرح — تتطلب العملية حساب المدير العام المعتمد.' });
      return;
    }

    const withinDaysRaw = Number(req.query.withinDays ?? 7);
    const withinDays =
      Number.isFinite(withinDaysRaw) && withinDaysRaw >= 1 && withinDaysRaw <= 90
        ? Math.round(withinDaysRaw)
        : 7;

    const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId
    )}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents`;

    try {
      const resp = await fetch(`${base}:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'tenants' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'subscriptionStatus' },
                op: 'EQUAL',
                value: { stringValue: 'active' },
              },
            },
            limit: 300,
          },
        }),
        signal: AbortSignal.timeout(10_000),
      });

      if (!resp.ok) {
        res.status(502).json({ error: 'تعذّر قراءة الاشتراكات من قاعدة البيانات.' });
        return;
      }

      const rows = (await resp.json()) as Array<{
        document?: { name?: string; fields?: Record<string, unknown> };
      }>;
      const items = (Array.isArray(rows) ? rows : [])
        .map((row) => {
          const f = row.document?.fields;
          if (!f) return null;
          const subscriptionEnd = readFsStr(f.subscriptionEnd);
          const daysLeft = computeDaysRemainingUtc(subscriptionEnd);
          if (daysLeft === null || daysLeft > withinDays) return null;
          const id = readFsStr(f.id) || (row.document?.name || '').split('/').pop() || '';
          const tier: 'expired' | 'urgent_3d' | 'upcoming_7d' | 'upcoming' =
            daysLeft < 0 ? 'expired' : daysLeft <= 3 ? 'urgent_3d' : daysLeft <= 7 ? 'upcoming_7d' : 'upcoming';
          return {
            id,
            name: readFsStr(f.name) || readFsStr(f.slug),
            slug: readFsStr(f.slug),
            customDomain: readFsStr(f.customDomain),
            planId: readFsStr(f.planId),
            whatsapp: readFsStr(f.whatsapp) || readFsStr(f.phone),
            subscriptionEnd,
            daysLeft,
            tier,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .sort((a, b) => a.daysLeft - b.daysLeft);

      res.json({
        ok: true,
        withinDays,
        checkedAt: new Date().toISOString(),
        counts: {
          total: items.length,
          expired: items.filter((i) => i.tier === 'expired').length,
          urgent3d: items.filter((i) => i.tier === 'urgent_3d').length,
          upcoming7d: items.filter((i) => i.tier === 'upcoming_7d').length,
        },
        items,
      });
    } catch {
      res.status(502).json({ error: 'تعذّر التحقق من الاشتراكات المنتهية حالياً.' });
    }
  });

  // Dynamic robots.txt for search engines
  app.get('/robots.txt', (req: Request, res: Response) => {
    const { origin } = resolveRequestOrigin(req);
    const lines = [
      'User-agent: *',
      'Allow: /',
      'Allow: /booking-view',
      'Disallow: /api/',
      'Disallow: /master',
      'Disallow: /dashboard',
      'Disallow: /receipt',
      ...(origin ? [`Sitemap: ${origin}/sitemap.xml`] : []),
    ];
    res
      .status(200)
      .set({
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      })
      .send(`${lines.join('\n')}\n`);
  });

  // Dynamic sitemap.xml covering the platform homepage and all active tenant sites
  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    const { host, origin } = resolveRequestOrigin(req);
    const cache = await getPublicSeoCache();
    const today = new Date().toISOString().slice(0, 10);
    const fallbackOrigin = origin || 'https://localhost';

    const matchedCustomTenant = host
      ? cache.tenants.find((t) => t.customDomain && t.customDomain === host)
      : undefined;

    const urls: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [];

    if (matchedCustomTenant) {
      urls.push({
        loc: `${fallbackOrigin}/`,
        lastmod: matchedCustomTenant.updatedAt || today,
        changefreq: 'weekly',
        priority: '1.0',
      });
    } else {
      urls.push({
        loc: `${fallbackOrigin}/`,
        lastmod: today,
        changefreq: 'weekly',
        priority: '1.0',
      });
      for (const tenant of cache.tenants) {
        urls.push({
          loc: `${fallbackOrigin}/booking-view/?slug=${encodeURIComponent(tenant.slug)}`,
          lastmod: tenant.updatedAt || today,
          changefreq: 'weekly',
          priority: '0.8',
        });
      }
    }

    const xmlEntries = urls
      .map(
        (u) =>
          `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
      )
      .join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xmlEntries}\n</urlset>\n`;

    res
      .status(200)
      .set({
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      })
      .send(xml);
  });

  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (path.basename(__filename) === 'server.js' &&
      fs.existsSync(path.resolve(__dirname, 'dist', 'index.html')));

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    app.get(['/', '/booking-view', '/booking-view/'], async (req: Request, res: Response, next) => {
      const accept = String(req.headers.accept || '');
      if (accept && !accept.includes('text/html') && !accept.includes('*/*')) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const template = fs.readFileSync(indexPath, 'utf-8');
        const withSeo = await applyDynamicSeoToHtml(req, template);
        const html = await vite.transformIndexHtml(req.originalUrl, withSeo);
        res
          .status(200)
          .set({
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
          })
          .end(html);
      } catch (e) {
        next(e);
      }
    });

    // Serve a WebSocket-free /@vite/client shim when HMR is disabled in Express middleware mode
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res
        .status(200)
        .set({
          'Content-Type': 'application/javascript; charset=utf-8',
          'Cache-Control': 'no-cache',
        })
        .send(`
const sheetsMap = new Map();
let lastInsertedStyle;

export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}

export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}

export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}

export class ErrorOverlay {}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        index: false,
        etag: true,
        lastModified: true,
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, '/');
          if (normalized.includes('/assets/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (normalized.endsWith('.woff2') || normalized.endsWith('.woff')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (/\.(?:webp|avif|png|jpe?g|svg|ico)$/i.test(normalized)) {
            res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
          } else if (
            normalized.endsWith('/sw.js') ||
            normalized.endsWith('/manifest.webmanifest') ||
            normalized.endsWith('.html')
          ) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', async (req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      try {
        const template = fs.readFileSync(indexPath, 'utf-8');
        const html = await applyDynamicSeoToHtml(req, template);
        res
          .status(200)
          .set({
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-cache',
          })
          .end(html);
      } catch {
        res.sendFile(indexPath);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[SitePilot] Server running on http://0.0.0.0:${PORT} (Firebase: ${firebaseConfig.projectId} / DB: ${firebaseConfig.firestoreDatabaseId})`
    );
  });
}

startServer();
