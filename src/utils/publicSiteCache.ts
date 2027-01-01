import { Tenant } from '../types';

const SESSION_CACHE_PREFIX = 'sp_pub_site_v1:';
const SESSION_TTL_MS = 3 * 60_000; // 3 minutes client-side cache

interface PublicSiteApiResponse {
  ok: boolean;
  found: boolean;
  isActive: boolean;
  tenant: Partial<Tenant> | null;
  usdToTryRate?: number;
}

interface CachedPublicSiteRecord {
  cachedAt: number;
  tenant: Tenant | null;
  usdToTryRate?: number;
}

/**
 * Strips every private/internal/subscription/analytics field from a Tenant object
 * before it is used on a public NFC/QR bio page.
 */
export function sanitizeTenantForPublicBio(
  raw: Partial<Tenant>,
  isActiveOverride?: boolean
): Tenant {
  const isActive =
    typeof isActiveOverride === 'boolean'
      ? isActiveOverride
      : raw.subscriptionStatus === 'active';

  const rawPerms = raw.permissions || ({} as Tenant['permissions']);
  const safePermissions: Tenant['permissions'] = {
    bookingChannel: rawPerms.bookingChannel || 'none',
    allowScheduleControl: false,
    allowTurkishLang: Boolean(rawPerms.allowTurkishLang),
    allowReviews: Boolean(rawPerms.allowReviews),
    allowStaffBooking: Boolean(rawPerms.allowStaffBooking),
    allowMenuCatalog: Boolean(rawPerms.allowMenuCatalog),
    allowOffersFaq: Boolean(rawPerms.allowOffersFaq),
    allowAnalytics: false,
    allowGallery: rawPerms.allowGallery !== false,
    allowVisitTypes: Boolean(rawPerms.allowVisitTypes),
    whatsappAutoRedirect: Boolean(rawPerms.whatsappAutoRedirect),
    whatsappAutoRedirectOptIn: Boolean(rawPerms.whatsappAutoRedirectOptIn),
    allowCustomDomain: false,
  };

  return {
    id: raw.id || 'public-site',
    slug: raw.slug || '',
    ownerUid: '',
    ownerEmail: '',
    customDomain: raw.customDomain,
    name: raw.name || '',
    nameTR: raw.nameTR,
    nameEN: raw.nameEN,
    tagline: raw.tagline || '',
    taglineTR: raw.taglineTR,
    taglineEN: raw.taglineEN,
    category: raw.category || 'متجر وشركة',
    description: raw.description || '',
    descriptionTR: raw.descriptionTR,
    descriptionEN: raw.descriptionEN,
    seoTitle: raw.seoTitle,
    seoDescription: raw.seoDescription,
    seoKeywords: raw.seoKeywords,
    ga4MeasurementId: raw.ga4MeasurementId,
    metaPixelId: raw.metaPixelId,
    tiktokPixelId: raw.tiktokPixelId,
    promoBannerEnabled: raw.promoBannerEnabled,
    promoBannerText: raw.promoBannerText,
    promoBannerBg: raw.promoBannerBg,
    promoBannerLink: raw.promoBannerLink,
    promoBannerExpiresAt: raw.promoBannerExpiresAt,
    city: raw.city || '',
    address: raw.address || '',
    phone: raw.phone || '',
    whatsapp: raw.whatsapp || '',
    socialUrl: raw.socialUrl,
    socialLinks: raw.socialLinks,
    coverImage: raw.coverImage || '',
    logoInitials: raw.logoInitials || '',
    templateId: raw.templateId || 'corporate-store',
    theme: raw.theme || 'dark-luxury',
    fontFamily: raw.fontFamily,
    accentColor: raw.accentColor || '#f15a29',
    backgroundColor: raw.backgroundColor,
    defaultLanguage: raw.defaultLanguage,
    turkishEnabled: Boolean(raw.turkishEnabled),
    englishEnabled: Boolean(raw.englishEnabled),
    reviewsEnabled: Boolean(raw.reviewsEnabled),
    staffBookingEnabled: Boolean(raw.staffBookingEnabled),
    menuCatalogEnabled: Boolean(raw.menuCatalogEnabled),
    offersFaqEnabled: Boolean(raw.offersFaqEnabled),
    planId: 'starter',
    permissions: safePermissions,
    subscriptionStatus: isActive ? 'active' : 'suspended',
    subscriptionEnd: isActive ? '2099-12-31' : '2000-01-01',
    createdAt: '',
    visitCount: 0,
    visitInsights: undefined,
    services: Array.isArray(raw.services) ? raw.services : [],
    gallery: Array.isArray(raw.gallery) ? raw.gallery : [],
    reviews: Array.isArray(raw.reviews) ? raw.reviews : [],
    staffMembers: Array.isArray(raw.staffMembers) ? raw.staffMembers : [],
    catalogItems: Array.isArray(raw.catalogItems) ? raw.catalogItems : [],
    offers: Array.isArray(raw.offers) ? raw.offers : [],
    faqs: Array.isArray(raw.faqs) ? raw.faqs : [],
    schedule: raw.schedule || {
      workingDays: [1, 2, 3, 4, 5, 6],
      startTime: '09:00',
      endTime: '18:00',
      slotIntervalMinutes: 30,
      closedDates: [],
      blockedSlots: {},
      paused: false,
    },
    customHtml: raw.customHtml,
    useCustomHtml: Boolean(raw.useCustomHtml && raw.customHtml),
  };
}

/**
 * Loads a single public bio/storefront site using:
 * 1) 3-minute client sessionStorage TTL cache (0 network / 0 Firestore reads),
 * 2) 5-minute server-cached sanitized endpoint GET /api/public/site (1 doc read shared across all visitors).
 */
export async function loadCachedPublicSite(lookup: {
  slug?: string;
  domain?: string;
}): Promise<{ tenant: Tenant | null; usdToTryRate?: number }> {
  const keyPart = lookup.slug
    ? `slug:${lookup.slug.trim().toLowerCase()}`
    : lookup.domain
    ? `domain:${lookup.domain.trim().toLowerCase().replace(/^www\./, '')}`
    : '';
  if (!keyPart) return { tenant: null };

  const storageKey = `${SESSION_CACHE_PREFIX}${keyPart}`;
  try {
    const rawCached = sessionStorage.getItem(storageKey);
    if (rawCached) {
      const parsed = JSON.parse(rawCached) as CachedPublicSiteRecord;
      if (parsed && Date.now() - parsed.cachedAt < SESSION_TTL_MS && parsed.tenant) {
        return { tenant: parsed.tenant, usdToTryRate: parsed.usdToTryRate };
      }
    }
  } catch {
    // Ignore storage errors in private/restricted browsers
  }

  const query = lookup.slug
    ? `slug=${encodeURIComponent(lookup.slug.trim().toLowerCase())}`
    : `domain=${encodeURIComponent((lookup.domain || '').trim().toLowerCase().replace(/^www\./, ''))}`;

  try {
    const resp = await fetch(`/api/public/site?${query}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!resp.ok) return { tenant: null };
    const data = (await resp.json()) as PublicSiteApiResponse;
    if (!data?.ok || !data.found || !data.tenant) {
      return { tenant: null, usdToTryRate: data?.usdToTryRate };
    }

    const sanitized = sanitizeTenantForPublicBio(data.tenant, data.isActive);
    try {
      const record: CachedPublicSiteRecord = {
        cachedAt: Date.now(),
        tenant: sanitized,
        usdToTryRate: data.usdToTryRate,
      };
      // Skip caching huge customHtml blobs if they exceed sessionStorage budget
      const serialized = JSON.stringify(record);
      if (serialized.length < 450_000) {
        sessionStorage.setItem(storageKey, serialized);
      }
    } catch {
      // Ignore quota errors
    }

    return { tenant: sanitized, usdToTryRate: data.usdToTryRate };
  } catch {
    return { tenant: null };
  }
}

const VISIT_SESSION_WINDOW_MS = 30 * 60_000;

export function shouldRecordVisitInSession(tenantId: string, nowMs = Date.now()): boolean {
  if (typeof window === 'undefined' || !tenantId) return false;
  try {
    const key = `sp_visit_ts_v1:${tenantId}`;
    const lastTs = Number(localStorage.getItem(key) || '0');
    if (lastTs > 0 && nowMs - lastTs < VISIT_SESSION_WINDOW_MS) {
      return false;
    }
    localStorage.setItem(key, String(nowMs));
    return true;
  } catch {
    return true;
  }
}

export function reportPublicVisitToServer(tenantId: string, source: string): void {
  if (!tenantId) return;
  try {
    const payload = JSON.stringify({ tenantId, source });
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' });
      navigator.sendBeacon('/api/analytics/visit', blob);
      return;
    }
    fetch('/api/analytics/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      credentials: 'same-origin',
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Non-fatal
  }
}
