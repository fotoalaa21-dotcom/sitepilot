import { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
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
  OperationType,
  SUPER_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  isSuperAdminUser,
} from '../firebase';
import { createDefaultModules, filterSellableModules } from '../store/platformStore';
import {
  isBookingAlreadyPersistedInCloud,
  markBookingPersistedInCloud,
  updateCloudBookingStatus,
} from './bookingEngine';

function isTransientOfflineError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error);
  return (
    code === 'unavailable' ||
    msg.includes('client is offline') ||
    msg.includes('Could not reach Cloud Firestore backend') ||
    msg.includes('network-request-failed')
  );
}

function trimStr(val: string | undefined, maxLen: number): string | undefined {
  if (typeof val !== 'string') return undefined;
  return val.length > maxLen ? val.slice(0, maxLen) : val;
}

function sanitizeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
}

function sanitizeSlug(slug: string): string {
  const cleaned = slug
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return cleaned.length >= 2 ? cleaned : `site-${Date.now().toString(36)}`;
}

function stripUndefinedDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item));
  }
  if (
    value !== null &&
    typeof value === 'object' &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        cleaned[k] = stripUndefinedDeep(v);
      }
    }
    return cleaned;
  }
  return value;
}

function removeUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  return stripUndefinedDeep(obj) as Record<string, unknown>;
}

function formatFirestoreDate(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString().slice(0, 10);
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString().slice(0, 10);
}

function formatFirestoreDateTime(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString().replace('T', ' ').slice(0, 16);
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString().replace('T', ' ').slice(0, 16);
}

const ALLOWED_FONT_FAMILIES = new Set([
  'Cairo',
  'Tajawal',
  'Alexandria',
  'Noto Sans Arabic',
  'Rubik',
]);

function sanitizeCompactImageUrl(
  url: string | undefined,
  maxDataLen: number,
  maxUrlLen = 1000
): string {
  if (typeof url !== 'string' || !url) return '';
  if (url.startsWith('data:image/')) {
    return url.length <= maxDataLen ? url : '';
  }
  if (url.startsWith('data:')) {
    return '';
  }
  return trimStr(url, maxUrlLen) || '';
}

function toPublicTenantDoc(tenant: Tenant, ownerUidOverride?: string): Record<string, unknown> {
  let safeCover = sanitizeCompactImageUrl(tenant.coverImage, 95000, 1000);

  let safeGallery = (tenant.gallery || [])
    .map((g) => ({
      ...g,
      url: sanitizeCompactImageUrl(g.url, 75000, 1000),
    }))
    .filter((g) => Boolean(g.url))
    .slice(0, 60);

  let safeCatalog = (tenant.catalogItems || []).slice(0, 120).map((item) => ({
    ...item,
    imageUrl: sanitizeCompactImageUrl(item.imageUrl, 75000, 1000),
  }));

  let safeCustomHtml = trimStr(tenant.customHtml, 380000);
  const safeFontFamily =
    tenant.fontFamily && ALLOWED_FONT_FAMILIES.has(tenant.fontFamily)
      ? tenant.fontFamily
      : undefined;

  const rawGa4 = trimStr(tenant.ga4MeasurementId, 32)?.toUpperCase() || '';
  const safeGa4 = /^(G|GT)-[A-Za-z0-9]{6,14}$/.test(rawGa4) ? rawGa4 : '';
  const rawMetaPixel = trimStr(tenant.metaPixelId, 32) || '';
  const safeMetaPixel = /^[0-9]{10,20}$/.test(rawMetaPixel) ? rawMetaPixel : '';
  const rawTiktokPixel = trimStr(tenant.tiktokPixelId, 40)?.toUpperCase() || '';
  const safeTiktokPixel = /^[A-Za-z0-9]{15,30}$/.test(rawTiktokPixel) ? rawTiktokPixel : '';
  const rawPromoLink = trimStr(tenant.promoBannerLink, 300) || '';
  const safePromoLink = /^(https?:\/\/|\/|#)/.test(rawPromoLink) ? rawPromoLink : '';
  const rawSocialUrl = trimStr(tenant.socialUrl, 300) || '';
  const safeSocialUrl = /^(https?:\/\/|\/)/.test(rawSocialUrl) ? rawSocialUrl : '';

  const buildPayload = () =>
    removeUndefined({
      id: sanitizeId(tenant.id),
      slug: sanitizeSlug(tenant.slug),
      ownerUid: trimStr(ownerUidOverride || tenant.ownerUid || '', 128),
      customDomain: trimStr(tenant.customDomain, 160),
      name: trimStr(tenant.name, 140) || 'Site',
      nameTR: trimStr(tenant.nameTR, 140),
      nameEN: trimStr(tenant.nameEN, 140),
      tagline: trimStr(tenant.tagline, 240),
      taglineTR: trimStr(tenant.taglineTR, 240),
      taglineEN: trimStr(tenant.taglineEN, 240),
      category: trimStr(tenant.category, 80) || 'متجر وشركة',
      description: trimStr(tenant.description, 1500) || '',
      descriptionTR: trimStr(tenant.descriptionTR, 1500),
      descriptionEN: trimStr(tenant.descriptionEN, 1500),
      seoTitle: trimStr(tenant.seoTitle, 180),
      seoDescription: trimStr(tenant.seoDescription, 400),
      seoKeywords: trimStr(tenant.seoKeywords, 300),
      ga4MeasurementId: safeGa4,
      metaPixelId: safeMetaPixel,
      tiktokPixelId: safeTiktokPixel,
      promoBannerEnabled: Boolean(tenant.promoBannerEnabled),
      promoBannerText: trimStr(tenant.promoBannerText, 180),
      promoBannerBg: trimStr(tenant.promoBannerBg, 32),
      promoBannerLink: safePromoLink,
      promoBannerExpiresAt: trimStr(tenant.promoBannerExpiresAt, 20),
      visitInsights: tenant.visitInsights,
      city: trimStr(tenant.city, 120) || '',
      address: trimStr(tenant.address, 300) || '',
      phone: trimStr(tenant.phone, 40) || '',
      whatsapp: trimStr(tenant.whatsapp, 40) || '',
      socialUrl: safeSocialUrl,
      socialLinks: tenant.socialLinks,
      coverImage: safeCover,
      logoInitials: trimStr(tenant.logoInitials, 12) || 'AR',
      templateId: tenant.templateId,
      theme: tenant.theme,
      fontFamily: safeFontFamily,
      accentColor: trimStr(tenant.accentColor, 32) || '#f59e0b',
      backgroundColor: trimStr(tenant.backgroundColor, 32) || '',
      defaultLanguage: tenant.defaultLanguage || 'ar',
      turkishEnabled: Boolean(tenant.turkishEnabled),
      englishEnabled: tenant.englishEnabled ?? true,
      reviewsEnabled: Boolean(tenant.reviewsEnabled),
      staffBookingEnabled: Boolean(tenant.staffBookingEnabled),
      menuCatalogEnabled: Boolean(tenant.menuCatalogEnabled),
      offersFaqEnabled: Boolean(tenant.offersFaqEnabled),
      planId: tenant.planId,
      permissions: tenant.permissions,
      subscriptionStatus: tenant.subscriptionStatus,
      subscriptionEnd: trimStr(tenant.subscriptionEnd, 32) || '2027-01-01',
      createdAt: trimStr(tenant.createdAt, 40) || new Date().toISOString().slice(0, 10),
      visitCount: Math.max(0, Number(tenant.visitCount) || 0),
      services: (tenant.services || []).slice(0, 100),
      gallery: safeGallery,
      reviews: (tenant.reviews || []).slice(0, 100),
      staffMembers: (tenant.staffMembers || []).slice(0, 50),
      catalogItems: safeCatalog,
      offers: (tenant.offers || []).slice(0, 40),
      faqs: (tenant.faqs || []).slice(0, 60),
      schedule: tenant.schedule,
      customHtml: safeCustomHtml,
      useCustomHtml: Boolean(tenant.useCustomHtml),
    });

  let payload = buildPayload();
  if (JSON.stringify(payload).length > 850000) {
    safeGallery = safeGallery.filter((g) => !g.url.startsWith('data:'));
    safeCatalog = safeCatalog.map((item) => ({
      ...item,
      imageUrl: item.imageUrl && !item.imageUrl.startsWith('data:') ? item.imageUrl : '',
    }));
    payload = buildPayload();
  }
  if (JSON.stringify(payload).length > 850000 && safeCover.startsWith('data:')) {
    safeCover = '';
    payload = buildPayload();
  }
  if (JSON.stringify(payload).length > 850000 && safeCustomHtml) {
    const excess = JSON.stringify(payload).length - 820000;
    safeCustomHtml = safeCustomHtml.slice(0, Math.max(0, safeCustomHtml.length - excess));
    payload = buildPayload();
  }

  return {
    ...payload,
    updatedAt: serverTimestamp(),
  };
}

/**
 * Exact subset of tenant storefront fields that a verified non-admin Tenant Owner
 * is permitted to modify under firestore.rules (avoids PERMISSION_DENIED from
 * visitCount / visitInsights / subscription / permissions drift).
 */
export const OWNER_EDITABLE_TENANT_FIELDS = [
  'name',
  'nameTR',
  'nameEN',
  'tagline',
  'taglineTR',
  'taglineEN',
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
  'accentColor',
  'backgroundColor',
  'theme',
  'fontFamily',
  'templateId',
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
] as const;

export function toOwnerEditableTenantUpdate(tenant: Tenant): Record<string, unknown> {
  const full = toPublicTenantDoc(tenant);
  const allowed: Record<string, unknown> = {};
  for (const key of OWNER_EDITABLE_TENANT_FIELDS) {
    if (key in full) {
      allowed[key] = full[key];
    }
  }
  allowed.updatedAt = serverTimestamp();
  return allowed;
}

function isValidCloudTenantDoc(raw: Record<string, unknown> | undefined): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const slug = typeof raw.slug === 'string' ? raw.slug.trim() : '';
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  return slug.length > 0 && name.length > 0;
}

function hydrateTenantFromDoc(
  raw: Record<string, unknown>,
  fallbackList: Tenant[],
  docId?: string
): Tenant {
  const resolvedId =
    (typeof raw.id === 'string' && raw.id.trim()) ||
    (typeof docId === 'string' && docId.trim()) ||
    '';
  const existing = fallbackList.find((t) => t.id === resolvedId);
  const rawHtml = typeof raw.customHtml === 'string' && raw.customHtml.trim().length > 0 ? raw.customHtml : undefined;
  const isSigShowcase = resolvedId.startsWith('tenant-sig-');
  const isStaleSigHtml =
    (raw.id === 'tenant-sig-dental' && (!rawHtml || !rawHtml.includes('minik-exact-v6'))) ||
    (raw.id === 'tenant-sig-advisory' && (!rawHtml || !rawHtml.includes('amiris-exact-v6'))) ||
    (raw.id === 'tenant-sig-cafe' && (!rawHtml || !rawHtml.includes('milecafe-exact-v6'))) ||
    (raw.id === 'tenant-sig-milecafe' && (!rawHtml || !rawHtml.includes('milecafe-replica-v1'))) ||
    (raw.id === 'tenant-sig-velvet' && (!rawHtml || !rawHtml.includes('velvet-salon-replica-v1'))) ||
    (raw.id === 'tenant-sig-lumiere' && (!rawHtml || !rawHtml.includes('lumiere-beauty-replica-v1'))) ||
    (raw.id === 'tenant-sig-dentocare' && (!rawHtml || !rawHtml.includes('dentocare-riyadh-replica-v1'))) ||
    (raw.id === 'tenant-sig-syal' && (!rawHtml || !rawHtml.includes('syal-express-replica-v1'))) ||
    (raw.id === 'tenant-showroom' && (!rawHtml || !rawHtml.includes('darnokhba-design-v6'))) ||
    (raw.id === 'tenant-sig-motors' && (!rawHtml || !rawHtml.includes('neoclassic-exact-v7'))) ||
    (raw.id === 'tenant-sig-wellness' && (!rawHtml || !rawHtml.includes('kreta-exact-v8'))) ||
    (raw.id === 'tenant-sig-energy' && (!rawHtml || !rawHtml.includes('wenile-exact-v7'))) ||
    (raw.id === 'tenant-sig-arch' && (!rawHtml || !rawHtml.includes('osama-exact-v7'))) ||
    (raw.id === 'tenant-sig-cyberpunk' && (!rawHtml || !rawHtml.includes('retro-cyberpunk-v3'))) ||
    (isSigShowcase && (!rawHtml || !rawHtml.includes('SitePilot')));
  const shouldUseExistingSigHtml =
    (isSigShowcase && !rawHtml && Boolean(existing?.useCustomHtml && existing?.customHtml)) ||
    (isStaleSigHtml && Boolean(existing?.useCustomHtml && existing?.customHtml));
  const rawCover = (raw.coverImage as string) || '';
  const resolvedCover =
    (isSigShowcase && rawCover.includes('/src/assets/images/tpl_') && existing?.coverImage) ||
    (isStaleSigHtml && existing?.coverImage)
      ? existing!.coverImage
      : rawCover || existing?.coverImage || '';

  return {
    ...(existing || {}),
    ...(raw as unknown as Tenant),
    id: resolvedId || existing?.id || '',
    slug: (typeof raw.slug === 'string' && raw.slug.trim()) || existing?.slug || '',
    name: (typeof raw.name === 'string' && raw.name.trim()) || existing?.name || '',
    ownerEmail: existing?.ownerEmail || '',
    coverImage: resolvedCover,
    services: (raw.services as Tenant['services']) || existing?.services || [],
    gallery: (raw.gallery as Tenant['gallery']) || existing?.gallery || [],
    reviews: (raw.reviews as Tenant['reviews']) || existing?.reviews || [],
    staffMembers: (raw.staffMembers as Tenant['staffMembers']) || existing?.staffMembers || [],
    catalogItems: (raw.catalogItems as Tenant['catalogItems']) || existing?.catalogItems || [],
    offers: (raw.offers as Tenant['offers']) || existing?.offers || [],
    faqs: (raw.faqs as Tenant['faqs']) || existing?.faqs || [],
    schedule: (raw.schedule as Tenant['schedule']) || existing?.schedule,
    customHtml: shouldUseExistingSigHtml ? existing?.customHtml : (rawHtml ?? existing?.customHtml),
    useCustomHtml: shouldUseExistingSigHtml
      ? true
      : typeof raw.useCustomHtml === 'boolean'
      ? raw.useCustomHtml
      : Boolean(existing?.useCustomHtml),
  };
}

export async function loadPublicFirestoreData(
  fallback: PlatformState
): Promise<Partial<PlatformState>> {
  const updates: Partial<PlatformState> = {};

  // 1. Load public platformConfig/public
  const configPath = 'platformConfig/public';
  try {
    const snap = await getDoc(doc(db, 'platformConfig', 'public'));
    if (snap.exists()) {
      const data = snap.data();
      updates.settings = {
        ...fallback.settings,
        platformName:
          data.platformName === 'مواعيد برو' ||
          data.platformName === 'واجهة برو'
            ? 'SitePilot'
            : (data.platformName as string) || fallback.settings.platformName,
        parentBrandName: (data.parentBrandName as string) || fallback.settings.parentBrandName,
        mainStoreUrl: (data.mainStoreUrl as string) || fallback.settings.mainStoreUrl,
        supportWhatsapp: (data.supportWhatsapp as string) || fallback.settings.supportWhatsapp,
        currencyDefault: (data.currencyDefault as PlatformSettings['currencyDefault']) || 'USD',
        usdToTryRate: Number(data.usdToTryRate) || fallback.settings.usdToTryRate,
        trialEnabled:
          typeof data.trialEnabled === 'boolean'
            ? data.trialEnabled
            : Boolean(fallback.settings.trialEnabled),
        defaultTrialDays: Number(data.defaultTrialDays) || fallback.settings.defaultTrialDays,
        cloudinaryCloudName: (data.cloudinaryCloudName as string) ?? fallback.settings.cloudinaryCloudName,
        cloudinaryUploadPreset: (data.cloudinaryUploadPreset as string) ?? fallback.settings.cloudinaryUploadPreset,
        cloudinaryRootFolder: (data.cloudinaryRootFolder as string) || fallback.settings.cloudinaryRootFolder,
        seoTitle:
          typeof data.seoTitle === 'string' &&
          (data.seoTitle.includes('مواعيد برو') || data.seoTitle.includes('واجهة برو'))
            ? fallback.settings.seoTitle
            : (data.seoTitle as string) ?? fallback.settings.seoTitle,
        seoDescription: (data.seoDescription as string) ?? fallback.settings.seoDescription,
        seoKeywords: (data.seoKeywords as string) ?? fallback.settings.seoKeywords,
        hiddenPresetIds: Array.isArray(data.hiddenPresetIds)
          ? (data.hiddenPresetIds as unknown[])
              .filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 128)
              .slice(0, 50)
          : fallback.settings.hiddenPresetIds || [],
        featuredTenantIds: Array.isArray(data.featuredTenantIds)
          ? (data.featuredTenantIds as unknown[])
              .filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 128)
              .slice(0, 50)
          : fallback.settings.featuredTenantIds || [],
        deletedTenantIds: Array.isArray(data.deletedTenantIds)
          ? (data.deletedTenantIds as unknown[])
              .filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 128)
              .slice(0, 100)
          : fallback.settings.deletedTenantIds || [],
      };
      if (Array.isArray(data.plans) && data.plans.length > 0) {
        updates.plans = data.plans as SaaSPlan[];
      }
      if (Array.isArray(data.modules) && data.modules.length > 0) {
        const cleaned = filterSellableModules(data.modules as PlatformModule[]);
        updates.modules = cleaned.length > 0 ? cleaned : createDefaultModules();
      }
    }
  } catch (error) {
    if (!isTransientOfflineError(error)) {
      handleFirestoreError(error, OperationType.GET, configPath);
    }
  }

  const deletedSet = new Set([
    ...(fallback.settings.deletedTenantIds || []),
    ...(updates.settings?.deletedTenantIds || []),
  ]);

  // 2. Load active public storefronts (strictly matching allow list rule)
  const tenantsPath = 'tenants';
  try {
    const q = query(
      collection(db, tenantsPath),
      where('subscriptionStatus', '==', 'active'),
      limit(100)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const cloudTenants = snap.docs
        .filter((d) => isValidCloudTenantDoc(d.data()))
        .map((d) => hydrateTenantFromDoc(d.data(), fallback.tenants, d.id))
        .filter((t) => Boolean(t.id && t.slug) && !deletedSet.has(t.id));
      const cloudIds = new Set(cloudTenants.map((t) => t.id));
      const remainingLocal = fallback.tenants.filter(
        (t) => !cloudIds.has(t.id) && !deletedSet.has(t.id)
      );
      updates.tenants = [...cloudTenants, ...remainingLocal];
    } else if (deletedSet.size > 0) {
      updates.tenants = fallback.tenants.filter((t) => !deletedSet.has(t.id));
    }
  } catch (error) {
    if (!isTransientOfflineError(error)) {
      handleFirestoreError(error, OperationType.LIST, tenantsPath);
    }
  }

  return updates;
}

export async function loadAuthorizedFirestoreData(
  user: User,
  fallback: PlatformState
): Promise<Partial<PlatformState>> {
  if (!user.emailVerified) return {};
  const isAdmin = isSuperAdminUser(user);
  const updates: Partial<PlatformState> = {};

  const deletedSet = new Set(fallback.settings.deletedTenantIds || []);

  // 1. Load tenants scoped by role
  const tenantsPath = 'tenants';
  let loadedTenants: Tenant[] = fallback.tenants.filter((t) => !deletedSet.has(t.id));
  try {
    const tQuery = isAdmin
      ? query(collection(db, tenantsPath), limit(100))
      : query(collection(db, tenantsPath), where('ownerUid', '==', user.uid), limit(50));
    const snap = await getDocs(tQuery);
    if (!snap.empty) {
      const cloudTenants = snap.docs
        .filter((d) => isValidCloudTenantDoc(d.data()))
        .map((d) => hydrateTenantFromDoc(d.data(), fallback.tenants, d.id))
        .filter((t) => Boolean(t.id && t.slug) && !deletedSet.has(t.id));
      const cloudIds = new Set(cloudTenants.map((t) => t.id));
      loadedTenants = [
        ...cloudTenants,
        ...fallback.tenants.filter((t) => !cloudIds.has(t.id) && !deletedSet.has(t.id)),
      ];
      updates.tenants = loadedTenants;
    }
  } catch (error) {
    if (!isTransientOfflineError(error)) {
      handleFirestoreError(error, OperationType.LIST, tenantsPath);
    }
  }

  // 2. Load tenantPrivate owner emails (and auto-claim tenants assigned by Master to user's verified email)
  const privPath = 'tenantPrivate';
  const emailLower = (user.email || '').trim().toLowerCase();
  try {
    const emailMap = new Map<string, string>();
    const claimedTenantIds: string[] = [];

    const pQuery = isAdmin
      ? query(collection(db, privPath), limit(100))
      : query(collection(db, privPath), where('ownerUid', '==', user.uid), limit(50));
    const snap = await getDocs(pQuery);
    snap.docs.forEach((d) => {
      const data = d.data();
      if (typeof data.ownerEmail === 'string') {
        emailMap.set(d.id, data.ownerEmail.trim().toLowerCase());
      }
    });

    // For verified non-admin clients, also search tenantPrivate by verified email to handle email recovery / Master-created sites
    if (!isAdmin && emailLower) {
      try {
        const byEmailSnap = await getDocs(
          query(collection(db, privPath), where('ownerEmail', '==', emailLower), limit(20))
        );
        for (const d of byEmailSnap.docs) {
          const data = d.data();
          if (typeof data.ownerEmail === 'string') {
            emailMap.set(d.id, data.ownerEmail.trim().toLowerCase());
          }
          if (data.ownerUid !== user.uid) {
            claimedTenantIds.push(d.id);
            try {
              await updateDoc(doc(db, privPath, d.id), {
                ownerUid: user.uid,
                updatedAt: serverTimestamp(),
              });
            } catch {
              // Ignore if claim already completed
            }
            try {
              await updateDoc(doc(db, tenantsPath, d.id), {
                ownerUid: user.uid,
                updatedAt: serverTimestamp(),
              });
            } catch {
              // Ignore if tenant doc doesn't exist yet
            }
          }
          // Ensure the claimed tenant doc is loaded even if suspended or not yet in loadedTenants
          if (!loadedTenants.some((t) => t.id === d.id)) {
            try {
              const tSnap = await getDoc(doc(db, tenantsPath, d.id));
              if (tSnap.exists() && isValidCloudTenantDoc(tSnap.data())) {
                const hydrated = hydrateTenantFromDoc(tSnap.data(), fallback.tenants, tSnap.id);
                loadedTenants = [{ ...hydrated, ownerUid: user.uid, ownerEmail: emailLower }, ...loadedTenants];
              }
            } catch {
              // Skip if unreachable
            }
          }
        }
      } catch {
        // Non-fatal fallback
      }
    }

    if (emailMap.size > 0 || claimedTenantIds.length > 0) {
      const claimedSet = new Set(claimedTenantIds);
      loadedTenants = loadedTenants.map((t) => {
        const nextEmail = emailMap.has(t.id) ? emailMap.get(t.id)! : t.ownerEmail;
        const nextUid = claimedSet.has(t.id) ? user.uid : t.ownerUid;
        if (nextEmail !== t.ownerEmail || nextUid !== t.ownerUid) {
          return { ...t, ownerEmail: nextEmail, ownerUid: nextUid };
        }
        return t;
      });
      updates.tenants = loadedTenants;
    }
  } catch (error) {
    if (!isTransientOfflineError(error)) {
      handleFirestoreError(error, OperationType.LIST, privPath);
    }
  }

  // 3. Load bookings for accessible tenants (Master Gate subcollections — prioritize real tenants first)
  const prioritizedForAdmin = [...loadedTenants].sort((a, b) => {
    const aDemo = a.id.startsWith('tenant-sig-') || a.id.startsWith('demo-') ? 1 : 0;
    const bDemo = b.id.startsWith('tenant-sig-') || b.id.startsWith('demo-') ? 1 : 0;
    return aDemo - bDemo;
  });
  const ownedTenants = isAdmin
    ? prioritizedForAdmin.slice(0, 50)
    : loadedTenants.filter((t) => t.ownerUid === user.uid);

  const tenantBookingBatches = await Promise.all(
    ownedTenants.map(async (t) => {
      try {
        const bSnap = await getDocs(query(collection(db, 'tenants', t.id, 'bookings'), limit(100)));
        return bSnap.docs.map((d) => {
          const raw = d.data();
          return {
            id: (raw.id as string) || d.id,
            referenceCode: (raw.referenceCode as string) || d.id,
            tenantId: t.id,
            serviceId: (raw.serviceId as string) || '',
            serviceTitle: (raw.serviceTitle as string) || '',
            serviceDuration: Number(raw.serviceDuration) || 30,
            staffMemberId: raw.staffMemberId as string | undefined,
            staffMemberName: raw.staffMemberName as string | undefined,
            visitType: raw.visitType as Booking['visitType'],
            priceTRY: Number(raw.priceTRY) || 0,
            priceUSD: Number(raw.priceUSD) || 0,
            date: (raw.date as string) || '',
            time: (raw.time as string) || '',
            customerName: (raw.customerName as string) || '',
            customerPhone: (raw.customerPhone as string) || '',
            notes: (raw.notes as string) || '',
            status: (raw.status as Booking['status']) || 'pending',
            createdAt: formatFirestoreDate(raw.createdAt),
          } as Booking;
        });
      } catch {
        // Tenant doc may exist locally only until seeded to Firestore; skip silently
        return [];
      }
    })
  );
  const cloudBookings = tenantBookingBatches.flat();
  if (cloudBookings.length > 0) {
    const cloudBookingIds = new Set(cloudBookings.map((b) => b.id));
    updates.bookings = [
      ...cloudBookings,
      ...fallback.bookings.filter((b) => !cloudBookingIds.has(b.id)),
    ];
  }

  // 4. Load invoices, renewalRequests, supportTickets
  try {
    const invQ = isAdmin
      ? query(collection(db, 'invoices'), limit(100))
      : query(collection(db, 'invoices'), where('ownerUid', '==', user.uid), limit(50));
    const invSnap = await getDocs(invQ);
    if (!invSnap.empty) {
      updates.invoices = invSnap.docs.map((d) => {
        const raw = d.data();
        return {
          ...(raw as unknown as InvoiceRecord),
          id: (raw.id as string) || d.id,
          issuedAt:
            typeof raw.issuedAt === 'string' && raw.issuedAt
              ? raw.issuedAt
              : formatFirestoreDate(raw.createdAt),
        };
      });
    }
  } catch (error) {
    if (!isTransientOfflineError(error)) {
      handleFirestoreError(error, OperationType.LIST, 'invoices');
    }
  }

  try {
    const renQ = isAdmin
      ? query(collection(db, 'renewalRequests'), limit(100))
      : query(collection(db, 'renewalRequests'), where('ownerUid', '==', user.uid), limit(50));
    const renSnap = await getDocs(renQ);
    if (!renSnap.empty) {
      updates.renewalRequests = renSnap.docs.map((d) => {
        const raw = d.data();
        return {
          ...(raw as unknown as RenewalRequest),
          createdAt: formatFirestoreDate(raw.createdAt),
        };
      });
    }
  } catch (error) {
    if (!isTransientOfflineError(error)) {
      handleFirestoreError(error, OperationType.LIST, 'renewalRequests');
    }
  }

  try {
    const tktQ = isAdmin
      ? query(collection(db, 'supportTickets'), limit(100))
      : query(collection(db, 'supportTickets'), where('ownerUid', '==', user.uid), limit(50));
    const tktSnap = await getDocs(tktQ);
    if (!tktSnap.empty) {
      updates.supportTickets = tktSnap.docs.map((d) => {
        const raw = d.data();
        return {
          ...(raw as unknown as SupportTicket),
          createdAt: formatFirestoreDate(raw.createdAt),
        };
      });
    }
  } catch (error) {
    if (!isTransientOfflineError(error)) {
      handleFirestoreError(error, OperationType.LIST, 'supportTickets');
    }
  }

  // 5. Super Admin auditLogs
  if (isAdmin) {
    try {
      const logSnap = await getDocs(query(collection(db, 'auditLogs'), limit(100)));
      if (!logSnap.empty) {
        updates.auditLogs = logSnap.docs.map((d) => {
          const raw = d.data();
          return {
            id: (raw.id as string) || d.id,
            timestamp: formatFirestoreDateTime(raw.createdAt),
            actor: (raw.actor as string) || 'Master',
            action: (raw.action as string) || '',
            target: (raw.target as string) || '',
            details: (raw.details as string) || '',
            severity: (raw.severity as AuditLogEntry['severity']) || 'info',
          };
        });
      }
    } catch (error) {
      if (!isTransientOfflineError(error)) {
        handleFirestoreError(error, OperationType.LIST, 'auditLogs');
      }
    }
  }

  return updates;
}

export async function syncPlatformConfigToFirestore(state: PlatformState): Promise<void> {
  const path = 'platformConfig/public';
  try {
    const payload = removeUndefined({
      platformName: trimStr(state.settings.platformName, 120) || 'SitePilot',
      parentBrandName: trimStr(state.settings.parentBrandName, 160),
      mainStoreUrl: trimStr(state.settings.mainStoreUrl, 300),
      supportWhatsapp: trimStr(state.settings.supportWhatsapp, 32),
      currencyDefault: state.settings.currencyDefault || 'USD',
      usdToTryRate: Math.max(1, Number(state.settings.usdToTryRate) || 36),
      trialEnabled: Boolean(state.settings.trialEnabled),
      defaultTrialDays: Math.max(1, Number(state.settings.defaultTrialDays) || 7),
      cloudinaryCloudName: trimStr(state.settings.cloudinaryCloudName, 120) || '',
      cloudinaryUploadPreset: trimStr(state.settings.cloudinaryUploadPreset, 120) || '',
      cloudinaryRootFolder: trimStr(state.settings.cloudinaryRootFolder, 160) || 'sitepilot/sites',
      seoTitle: trimStr(state.settings.seoTitle, 180),
      seoDescription: trimStr(state.settings.seoDescription, 400),
      seoKeywords: trimStr(state.settings.seoKeywords, 300),
      hiddenPresetIds: (state.settings.hiddenPresetIds || [])
        .filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 128)
        .slice(0, 50),
      featuredTenantIds: (state.settings.featuredTenantIds || [])
        .filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 128)
        .slice(0, 50),
      deletedTenantIds: (state.settings.deletedTenantIds || [])
        .filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 128)
        .slice(0, 100),
      plans: (state.plans || []).slice(0, 20),
      modules: (state.modules || []).slice(0, 50),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'platformConfig', 'public'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncTenantToFirestore(
  tenant: Tenant,
  ownerUidOverride?: string
): Promise<void> {
  const id = sanitizeId(tenant.id);
  const path = `tenants/${id}`;
  try {
    await setDoc(doc(db, 'tenants', id), toPublicTenantDoc(tenant, ownerUidOverride));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  const normalizedEmail = (tenant.ownerEmail || '').trim().toLowerCase();
  if (normalizedEmail && normalizedEmail.includes('@')) {
    const privPath = `tenantPrivate/${id}`;
    try {
      await setDoc(
        doc(db, 'tenantPrivate', id),
        removeUndefined({
          tenantId: id,
          ownerUid: trimStr(ownerUidOverride || tenant.ownerUid || '', 128),
          ownerEmail: trimStr(normalizedEmail, 160),
          updatedAt: serverTimestamp(),
        })
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privPath);
    }
  }
}

export async function syncTenantOwnerChangesToFirestore(tenant: Tenant): Promise<void> {
  const id = sanitizeId(tenant.id);
  const path = `tenants/${id}`;
  try {
    await updateDoc(doc(db, 'tenants', id), toOwnerEditableTenantUpdate(tenant));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function buildInvoiceCreatePayload(
  inv: InvoiceRecord,
  ownerUid?: string
): Record<string, unknown> {
  const id = sanitizeId(inv.id);
  const safePlan =
    inv.planId === 'starter' || inv.planId === 'booking_pro' || inv.planId === 'enterprise'
      ? inv.planId
      : 'starter';
  const safeStatus =
    inv.status === 'paid' || inv.status === 'pending' || inv.status === 'overdue'
      ? inv.status
      : 'pending';
  return removeUndefined({
    id,
    invoiceNumber: trimStr(inv.invoiceNumber, 40) || id,
    tenantId: sanitizeId(inv.tenantId),
    ownerUid: trimStr(ownerUid, 128),
    tenantName: trimStr(inv.tenantName, 140) || 'Site',
    planId: safePlan,
    planName: trimStr(inv.planName, 120) || safePlan,
    amountTRY: Math.max(0, Math.min(100_000_000, Number(inv.amountTRY) || 0)),
    paymentMethod: trimStr(inv.paymentMethod, 60) || 'تحويل بنكي',
    status: safeStatus,
    periodLabel: trimStr(inv.periodLabel, 120) || '',
    issuedAt: trimStr(inv.issuedAt, 32) || new Date().toISOString().slice(0, 10),
    notes: trimStr(inv.notes, 400),
    createdAt: serverTimestamp(),
  });
}

export function buildInvoiceUpdatePayload(inv: InvoiceRecord): Record<string, unknown> {
  const safeStatus =
    inv.status === 'paid' || inv.status === 'pending' || inv.status === 'overdue'
      ? inv.status
      : 'pending';
  return removeUndefined({
    status: safeStatus,
    paymentMethod: trimStr(inv.paymentMethod, 60) || 'تحويل بنكي',
    notes: trimStr(inv.notes, 400) || '',
  });
}

export async function syncInvoiceCreateToFirestore(
  inv: InvoiceRecord,
  ownerUid?: string
): Promise<void> {
  const id = sanitizeId(inv.id);
  try {
    await setDoc(doc(db, 'invoices', id), buildInvoiceCreatePayload(inv, ownerUid));
  } catch (error) {
    if (!isTransientOfflineError(error)) {
      handleFirestoreError(error, OperationType.CREATE, `invoices/${id}`);
    }
  }
}

export async function syncInvoiceUpdateToFirestore(inv: InvoiceRecord): Promise<void> {
  const id = sanitizeId(inv.id);
  try {
    await updateDoc(doc(db, 'invoices', id), buildInvoiceUpdatePayload(inv));
  } catch (error) {
    if (!isTransientOfflineError(error)) {
      handleFirestoreError(error, OperationType.UPDATE, `invoices/${id}`);
    }
  }
}

export async function deleteInvoiceFromFirestore(invoiceId: string): Promise<void> {
  const id = sanitizeId(invoiceId);
  try {
    await deleteDoc(doc(db, 'invoices', id));
  } catch (error) {
    if (!isTransientOfflineError(error)) {
      handleFirestoreError(error, OperationType.DELETE, `invoices/${id}`);
    }
  }
}

export function buildRenewalRequestCreatePayload(
  reqItem: RenewalRequest,
  ownerUid: string
): Record<string, unknown> {
  const id = sanitizeId(reqItem.id);
  const safePlan =
    reqItem.requestedPlanId === 'starter' ||
    reqItem.requestedPlanId === 'booking_pro' ||
    reqItem.requestedPlanId === 'enterprise'
      ? reqItem.requestedPlanId
      : 'starter';
  const months = Math.max(1, Math.min(36, Math.round(Number(reqItem.months) || 1)));
  return removeUndefined({
    id,
    tenantId: sanitizeId(reqItem.tenantId),
    ownerUid: sanitizeId(ownerUid),
    tenantName: trimStr(reqItem.tenantName, 140) || 'Site',
    requestedPlanId: safePlan,
    months,
    note: trimStr(reqItem.note, 500) || '',
    status: 'pending',
    createdAt: serverTimestamp(),
  });
}

export function buildRenewalRequestUpdatePayload(reqItem: RenewalRequest): Record<string, unknown> {
  const safeStatus =
    reqItem.status === 'pending' ||
    reqItem.status === 'approved' ||
    reqItem.status === 'rejected'
      ? reqItem.status
      : 'pending';
  return removeUndefined({
    status: safeStatus,
    note: trimStr(reqItem.note, 500) || '',
  });
}

export async function syncRenewalRequestCreateToFirestore(
  reqItem: RenewalRequest,
  ownerUid: string
): Promise<void> {
  const id = sanitizeId(reqItem.id);
  try {
    await setDoc(doc(db, 'renewalRequests', id), buildRenewalRequestCreatePayload(reqItem, ownerUid));
  } catch (error) {
    if (!isTransientOfflineError(error)) {
      handleFirestoreError(error, OperationType.CREATE, `renewalRequests/${id}`);
    }
  }
}

export async function syncRenewalRequestUpdateToFirestore(
  reqItem: RenewalRequest
): Promise<void> {
  const id = sanitizeId(reqItem.id);
  try {
    await updateDoc(doc(db, 'renewalRequests', id), buildRenewalRequestUpdatePayload(reqItem));
  } catch (error) {
    if (!isTransientOfflineError(error)) {
      handleFirestoreError(error, OperationType.UPDATE, `renewalRequests/${id}`);
    }
  }
}

export async function deleteRenewalRequestFromFirestore(requestId: string): Promise<void> {
  const id = sanitizeId(requestId);
  try {
    await deleteDoc(doc(db, 'renewalRequests', id));
  } catch (error) {
    if (!isTransientOfflineError(error)) {
      handleFirestoreError(error, OperationType.DELETE, `renewalRequests/${id}`);
    }
  }
}

export function buildSupportTicketCreatePayload(
  ticket: SupportTicket,
  ownerUid: string
): Record<string, unknown> {
  const id = sanitizeId(ticket.id);
  const rawSubject = trimStr(ticket.subject, 180) || 'طلب دعم';
  const safeSubject = rawSubject.length >= 2 ? rawSubject : `${rawSubject}..`;
  const rawMessage = trimStr(ticket.message, 2000) || 'رسالة دعم';
  const safeMessage = rawMessage.length >= 2 ? rawMessage : `${rawMessage}..`;
  const safePriority = ticket.priority === 'urgent' ? 'urgent' : 'normal';
  return removeUndefined({
    id,
    tenantId: sanitizeId(ticket.tenantId),
    ownerUid: sanitizeId(ownerUid),
    tenantName: trimStr(ticket.tenantName, 140) || 'Site',
    subject: safeSubject,
    message: safeMessage,
    status: 'open',
    priority: safePriority,
    createdAt: serverTimestamp(),
  });
}

export function buildSupportTicketUpdatePayload(
  ticket: SupportTicket,
  isAdmin: boolean
): Record<string, unknown> {
  const safeStatus =
    ticket.status === 'open' || ticket.status === 'replied' || ticket.status === 'closed'
      ? ticket.status
      : 'open';
  if (!isAdmin) {
    return { status: 'closed' };
  }
  const safePriority = ticket.priority === 'urgent' ? 'urgent' : 'normal';
  return removeUndefined({
    status: safeStatus,
    reply: trimStr(ticket.reply, 2000) || '',
    repliedAt: trimStr(ticket.repliedAt, 40) || '',
    priority: safePriority,
  });
}

export async function syncSupportTicketCreateToFirestore(
  ticket: SupportTicket,
  ownerUid: string
): Promise<void> {
  const id = sanitizeId(ticket.id);
  try {
    await setDoc(doc(db, 'supportTickets', id), buildSupportTicketCreatePayload(ticket, ownerUid));
  } catch (error) {
    if (!isTransientOfflineError(error)) {
      handleFirestoreError(error, OperationType.CREATE, `supportTickets/${id}`);
    }
  }
}

export async function syncSupportTicketUpdateToFirestore(
  ticket: SupportTicket,
  isAdmin: boolean
): Promise<void> {
  const id = sanitizeId(ticket.id);
  try {
    await updateDoc(doc(db, 'supportTickets', id), buildSupportTicketUpdatePayload(ticket, isAdmin));
  } catch (error) {
    if (!isTransientOfflineError(error)) {
      handleFirestoreError(error, OperationType.UPDATE, `supportTickets/${id}`);
    }
  }
}

export async function deleteSupportTicketFromFirestore(ticketId: string): Promise<void> {
  const id = sanitizeId(ticketId);
  try {
    await deleteDoc(doc(db, 'supportTickets', id));
  } catch (error) {
    if (!isTransientOfflineError(error)) {
      handleFirestoreError(error, OperationType.DELETE, `supportTickets/${id}`);
    }
  }
}

export async function deleteTenantFromFirestore(tenantId: string): Promise<void> {
  const id = sanitizeId(tenantId);
  // 1. Clean up bookings subcollection first so no orphaned records remain in Firestore
  try {
    const bookingsSnap = await getDocs(query(collection(db, 'tenants', id, 'bookings'), limit(100)));
    for (const bDoc of bookingsSnap.docs) {
      await deleteDoc(doc(db, 'tenants', id, 'bookings', bDoc.id)).catch(() => {});
    }
  } catch {
    // Subcollection may not exist or tenant not yet created remotely
  }
  try {
    await deleteDoc(doc(db, 'tenants', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tenants/${id}`);
  }
  try {
    await deleteDoc(doc(db, 'tenantPrivate', id));
  } catch {
    // Private doc may not exist for draft tenants
  }
}

/**
 * Automatically uploads any local-only or freshly upgraded designs (such as darnokhba-design-v6),
 * missing invoices, and admin registry to Cloud Firestore when the Super Admin is authenticated,
 * and cleans up any cloud docs whose IDs are marked in deletedTenantIds.
 */
export async function autoSyncLocalAndUpgradedTenantsToFirestore(
  state: PlatformState,
  user: User
): Promise<{ uploaded: number; deleted: number }> {
  if (!isSuperAdminUser(user) || !user.emailVerified) {
    return { uploaded: 0, deleted: 0 };
  }

  let uploaded = 0;
  let deleted = 0;
  const deletedSet = new Set(state.settings.deletedTenantIds || []);

  try {
    // Ensure Super Admin registry doc exists (immutable create)
    await setDoc(doc(db, 'admins', user.uid), {
      uid: user.uid,
      email: user.email || SUPER_ADMIN_EMAIL,
      role: 'super_admin',
      createdAt: serverTimestamp(),
    }).catch(() => {});

    const cloudSnap = await getDocs(query(collection(db, 'tenants'), limit(100)));
    const cloudById = new Map<string, Record<string, unknown>>();
    cloudSnap.docs.forEach((d) => cloudById.set(d.id, d.data()));

    // 1. Delete any stale remote docs that were deleted locally
    for (const cloudId of cloudById.keys()) {
      if (deletedSet.has(cloudId)) {
        await deleteTenantFromFirestore(cloudId).catch(() => {});
        deleted += 1;
      }
    }

    // 2. Upload any local tenant missing from cloud OR whose cloud HTML is outdated (resilient per-item)
    for (const tenant of state.tenants) {
      if (deletedSet.has(tenant.id)) continue;
      const remote = cloudById.get(sanitizeId(tenant.id));
      const remoteHtml = typeof remote?.customHtml === 'string' ? remote.customHtml : '';
      const localHtml = typeof tenant.customHtml === 'string' ? tenant.customHtml : '';
      const needsShowroomUpgrade =
        tenant.id === 'tenant-showroom' &&
        localHtml.includes('darnokhba-design-v6') &&
        !remoteHtml.includes('darnokhba-design-v6');
      const needsSigUpgrade =
        typeof tenant.id === 'string' &&
        tenant.id.startsWith('tenant-sig-') &&
        Boolean(tenant.useCustomHtml && localHtml) &&
        (!remoteHtml || remoteHtml.length < Math.min(2000, localHtml.length * 0.5));

      if (!remote || needsShowroomUpgrade || needsSigUpgrade) {
        try {
          await syncTenantToFirestore(tenant);
          uploaded += 1;
        } catch {
          // Continue syncing remaining tenants even if one fails
        }
      }
    }

    // 3. Ensure platformConfig/public exists and reflects latest config
    if (uploaded > 0 || deleted > 0 || cloudById.size === 0) {
      await syncPlatformConfigToFirestore(state).catch(() => {});
    }

    // 4. Sync any local-only invoices whose parent tenant exists
    if ((state.invoices || []).length > 0) {
      try {
        const invSnap = await getDocs(query(collection(db, 'invoices'), limit(100)));
        const existingInvIds = new Set(invSnap.docs.map((d) => d.id));
        const tenantById = new Map(state.tenants.map((t) => [t.id, t]));
        for (const inv of state.invoices) {
          const safeInvId = sanitizeId(inv.id);
          if (existingInvIds.has(safeInvId)) continue;
          const parentTenant = tenantById.get(inv.tenantId);
          if (!parentTenant || deletedSet.has(parentTenant.id)) continue;
          await syncInvoiceCreateToFirestore(inv, parentTenant.ownerUid).catch(() => {});
        }
      } catch {
        // Non-fatal
      }
    }
  } catch {
    // Non-fatal on offline startup
  }

  return { uploaded, deleted };
}

export async function createBookingInFirestore(
  booking: Booking,
  source: 'online' | 'manual' = 'online'
): Promise<void> {
  const tenantId = sanitizeId(booking.tenantId);
  const bookingId = sanitizeId(booking.id);
  if (isBookingAlreadyPersistedInCloud(bookingId)) {
    return;
  }
  const path = `tenants/${tenantId}/bookings/${bookingId}`;
  const enforcedStatus = source === 'online' ? 'pending' : booking.status || 'confirmed';
  try {
    const payload = removeUndefined({
      id: bookingId,
      tenantId,
      referenceCode: trimStr(booking.referenceCode, 40) || bookingId,
      serviceId: trimStr(booking.serviceId, 128) || 'service',
      serviceTitle: trimStr(booking.serviceTitle, 160) || 'Service',
      serviceDuration: Math.max(0, Number(booking.serviceDuration) || 0),
      staffMemberId: trimStr(booking.staffMemberId, 128),
      staffMemberName: trimStr(booking.staffMemberName, 120),
      visitType: booking.visitType,
      priceTRY: Math.max(0, Number(booking.priceTRY) || 0),
      priceUSD: Math.max(0, Number(booking.priceUSD) || 0),
      date: trimStr(booking.date, 20) || new Date().toISOString().slice(0, 10),
      time: trimStr(booking.time, 10) || '12:00',
      customerName: trimStr(booking.customerName, 120) || 'Customer',
      customerPhone: trimStr(booking.customerPhone, 40) || '00000',
      notes: trimStr(booking.notes, 600) || '',
      status: enforcedStatus,
      source,
      createdAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'tenants', tenantId, 'bookings', bookingId), payload);
    markBookingPersistedInCloud(bookingId);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function incrementVisitCountInFirestore(
  tenantId: string,
  currentVisitCount: number,
  nextVisitInsights?: Tenant['visitInsights']
): Promise<void> {
  const id = sanitizeId(tenantId);
  try {
    await updateDoc(doc(db, 'tenants', id), {
      visitCount: Math.max(0, Number(currentVisitCount) || 0) + 1,
      ...(nextVisitInsights ? { visitInsights: nextVisitInsights } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal if tenant hasn't been synced to cloud yet
  }
}

export async function seedInitialStateToFirestore(
  state: PlatformState,
  user: User
): Promise<{
  tenantsSynced: number;
  bookingsSynced: number;
  invoicesSynced: number;
  auditLogsSynced: number;
}> {
  if (!isSuperAdminUser(user)) {
    throw new Error('عملية التهيئة السحابية متاحة لحساب الماستر (Super Admin) فقط.');
  }

  const deletedSet = new Set(state.settings.deletedTenantIds || []);

  // 1. Register Super Admin doc
  try {
    await setDoc(doc(db, 'admins', user.uid), {
      uid: user.uid,
      email: user.email || SUPER_ADMIN_EMAIL,
      role: 'super_admin',
      createdAt: serverTimestamp(),
    });
  } catch {
    // Ignore if already exists (update is forbidden by immutable rule)
  }

  // 2. Sync Platform Config (Plans, Modules, Exchange Rate, Cloudinary)
  await syncPlatformConfigToFirestore(state);

  // 3. Sync all non-deleted Tenants cleanly
  let tenantsSynced = 0;
  const activeTenants = state.tenants.filter((t) => !deletedSet.has(t.id));
  const activeTenantMap = new Map(activeTenants.map((t) => [t.id, t]));
  for (const tenant of activeTenants) {
    try {
      await syncTenantToFirestore(tenant);
      tenantsSynced += 1;
    } catch {
      // Continue syncing remaining tenants
    }
  }

  // 4. Sync Bookings for synced tenants
  let bookingsSynced = 0;
  for (const b of state.bookings || []) {
    if (!activeTenantMap.has(b.tenantId)) continue;
    try {
      await createBookingInFirestore(b, 'manual');
      bookingsSynced += 1;
    } catch {
      // Skip existing/conflicting booking docs
    }
  }

  // 5. Sync existing Invoices
  let invoicesSynced = 0;
  for (const inv of state.invoices || []) {
    const parentTenant = activeTenantMap.get(inv.tenantId);
    if (!parentTenant) continue;
    try {
      const id = sanitizeId(inv.id);
      await setDoc(doc(db, 'invoices', id), buildInvoiceCreatePayload(inv, parentTenant.ownerUid));
      invoicesSynced += 1;
    } catch {
      // Skip if already seeded
    }
  }

  // 6. Sync recent Audit Logs (immutable creates)
  let auditLogsSynced = 0;
  for (const entry of (state.auditLogs || []).slice(0, 50)) {
    const id = sanitizeId(entry.id);
    try {
      await setDoc(doc(db, 'auditLogs', id), {
        id,
        actor: trimStr(entry.actor, 120) || 'Master',
        action: trimStr(entry.action, 140) || 'update',
        target: trimStr(entry.target, 160) || 'platform',
        details: trimStr(entry.details, 500) || '',
        severity: entry.severity || 'info',
        createdAt: serverTimestamp(),
      });
      auditLogsSynced += 1;
    } catch {
      // Ignore duplicate immutable audit log IDs
    }
  }

  return { tenantsSynced, bookingsSynced, invoicesSynced, auditLogsSynced };
}

/**
 * Targeted, diff-only cloud persistence triggered after state updates.
 * Syncs ALL collections (`platformConfig`, `tenants`, `tenantPrivate`, `bookings`,
 * `invoices`, `renewalRequests`, `supportTickets`, `auditLogs`), skips no-op writes,
 * and strictly enforces RBAC & firestore.rules field allowlists.
 */
export async function persistPlatformStateDiff(
  prev: PlatformState,
  next: PlatformState,
  user: User | null
): Promise<void> {
  const isAdmin = isSuperAdminUser(user);
  const isVerified = Boolean(user?.emailVerified);

  // 1. Platform Config / Plans / Modules (Super Admin only)
  if (
    isAdmin &&
    (prev.settings !== next.settings ||
      prev.plans !== next.plans ||
      prev.modules !== next.modules)
  ) {
    await syncPlatformConfigToFirestore(next);
  }

  // 2. Changed, newly created, or deleted Tenants (Super Admin or verified owner)
  if (isVerified && user) {
    const prevMap = new Map(prev.tenants.map((t) => [t.id, t]));
    const nextIds = new Set(next.tenants.map((t) => t.id));
    for (const t of next.tenants) {
      const old = prevMap.get(t.id);
      if (old !== t) {
        if (isAdmin) {
          await syncTenantToFirestore(t).catch(() => {});
        } else if (t.ownerUid === user.uid) {
          await syncTenantOwnerChangesToFirestore(t).catch(() => {});
        }
      }
    }
    if (isAdmin) {
      for (const old of prev.tenants) {
        if (!nextIds.has(old.id)) {
          await deleteTenantFromFirestore(old.id).catch(() => {});
        }
      }
    }
  }

  // 3. Bookings: create, status/notes update, and delete
  if (prev.bookings !== next.bookings) {
    const prevBookingMap = new Map(prev.bookings.map((b) => [b.id, b]));
    const nextBookingIds = new Set(next.bookings.map((b) => b.id));
    for (const b of next.bookings) {
      const old = prevBookingMap.get(b.id);
      if (!old) {
        if (isBookingAlreadyPersistedInCloud(b.id)) {
          continue;
        }
        const isManual = Boolean(
          isVerified &&
            user &&
            (isAdmin || next.tenants.some((t) => t.id === b.tenantId && t.ownerUid === user.uid))
        );
        try {
          await createBookingInFirestore(b, isManual ? 'manual' : 'online');
        } catch {
          // Propagated on direct createCloudBookingAtomic calls; background diff stays resilient
        }
      } else if (isVerified && user) {
        const canUpdate =
          isAdmin || next.tenants.some((t) => t.id === b.tenantId && t.ownerUid === user.uid);
        if (canUpdate) {
          if (old.status !== b.status) {
            await updateCloudBookingStatus({
              tenantId: b.tenantId,
              bookingId: b.id,
              nextStatus: b.status,
              receiptToken: b.receiptToken,
              staffMemberId: b.staffMemberId,
              date: b.date,
            }).catch(() => {});
          }
          if ((old.notes || '') !== (b.notes || '')) {
            const tenantId = sanitizeId(b.tenantId);
            const bookingId = sanitizeId(b.id);
            await updateDoc(doc(db, 'tenants', tenantId, 'bookings', bookingId), {
              notes: trimStr(b.notes, 600) || '',
            }).catch(() => {});
          }
        }
      }
    }
    if (isVerified && user) {
      for (const old of prev.bookings) {
        if (!nextBookingIds.has(old.id)) {
          const canDelete =
            isAdmin ||
            prev.tenants.some((t) => t.id === old.tenantId && t.ownerUid === user.uid) ||
            next.tenants.some((t) => t.id === old.tenantId && t.ownerUid === user.uid);
          if (canDelete) {
            await deleteDoc(
              doc(db, 'tenants', sanitizeId(old.tenantId), 'bookings', sanitizeId(old.id))
            ).catch(() => {});
          }
        }
      }
    }
  }

  // 4. Invoices (Super Admin create / update / delete)
  if (isAdmin && prev.invoices !== next.invoices) {
    const prevInvMap = new Map((prev.invoices || []).map((i) => [i.id, i]));
    const nextInvIds = new Set((next.invoices || []).map((i) => i.id));
    const tenantById = new Map(next.tenants.map((t) => [t.id, t]));
    for (const inv of next.invoices || []) {
      const old = prevInvMap.get(inv.id);
      if (!old) {
        const parentTenant = tenantById.get(inv.tenantId);
        await syncInvoiceCreateToFirestore(inv, parentTenant?.ownerUid).catch(() => {});
      } else if (
        old.status !== inv.status ||
        old.paymentMethod !== inv.paymentMethod ||
        (old.notes || '') !== (inv.notes || '')
      ) {
        await syncInvoiceUpdateToFirestore(inv).catch(() => {});
      }
    }
    for (const old of prev.invoices || []) {
      if (!nextInvIds.has(old.id)) {
        await deleteInvoiceFromFirestore(old.id).catch(() => {});
      }
    }
  }

  // 5. Renewal Requests (Owner create; Super Admin update / delete)
  if (isVerified && user && prev.renewalRequests !== next.renewalRequests) {
    const prevReqMap = new Map((prev.renewalRequests || []).map((r) => [r.id, r]));
    const nextReqIds = new Set((next.renewalRequests || []).map((r) => r.id));
    for (const reqItem of next.renewalRequests || []) {
      const old = prevReqMap.get(reqItem.id);
      if (!old) {
        const isOwner = next.tenants.some(
          (t) => t.id === reqItem.tenantId && t.ownerUid === user.uid
        );
        if (isOwner) {
          await syncRenewalRequestCreateToFirestore(reqItem, user.uid).catch(() => {});
        }
      } else if (
        isAdmin &&
        (old.status !== reqItem.status || (old.note || '') !== (reqItem.note || ''))
      ) {
        await syncRenewalRequestUpdateToFirestore(reqItem).catch(() => {});
      }
    }
    if (isAdmin) {
      for (const old of prev.renewalRequests || []) {
        if (!nextReqIds.has(old.id)) {
          await deleteRenewalRequestFromFirestore(old.id).catch(() => {});
        }
      }
    }
  }

  // 6. Support Tickets (Owner create / close; Super Admin reply / update / delete)
  if (isVerified && user && prev.supportTickets !== next.supportTickets) {
    const prevTktMap = new Map((prev.supportTickets || []).map((t) => [t.id, t]));
    const nextTktIds = new Set((next.supportTickets || []).map((t) => t.id));
    for (const ticket of next.supportTickets || []) {
      const old = prevTktMap.get(ticket.id);
      if (!old) {
        const isOwner = next.tenants.some(
          (t) => t.id === ticket.tenantId && t.ownerUid === user.uid
        );
        if (isOwner) {
          await syncSupportTicketCreateToFirestore(ticket, user.uid).catch(() => {});
        }
      } else if (
        old.status !== ticket.status ||
        (old.reply || '') !== (ticket.reply || '') ||
        (old.repliedAt || '') !== (ticket.repliedAt || '') ||
        old.priority !== ticket.priority
      ) {
        if (isAdmin) {
          await syncSupportTicketUpdateToFirestore(ticket, true).catch(() => {});
        } else if (
          old.status !== 'closed' &&
          ticket.status === 'closed' &&
          next.tenants.some((t) => t.id === ticket.tenantId && t.ownerUid === user.uid)
        ) {
          await syncSupportTicketUpdateToFirestore(ticket, false).catch(() => {});
        }
      }
    }
    if (isAdmin) {
      for (const old of prev.supportTickets || []) {
        if (!nextTktIds.has(old.id)) {
          await deleteSupportTicketFromFirestore(old.id).catch(() => {});
        }
      }
    }
  }

  // 7. Super Admin new Audit Log entries
  if (isAdmin && prev.auditLogs !== next.auditLogs) {
    const prevLogIds = new Set((prev.auditLogs || []).map((l) => l.id));
    for (const entry of (next.auditLogs || []).slice(0, 20)) {
      if (!prevLogIds.has(entry.id)) {
        const id = sanitizeId(entry.id);
        try {
          await setDoc(doc(db, 'auditLogs', id), {
            id,
            actor: trimStr(entry.actor, 120) || 'Master',
            action: trimStr(entry.action, 140) || 'update',
            target: trimStr(entry.target, 160) || 'platform',
            details: trimStr(entry.details, 500) || '',
            severity: entry.severity || 'info',
            createdAt: serverTimestamp(),
          });
        } catch {
          // Ignore duplicate audit log IDs
        }
      }
    }
  }
}
