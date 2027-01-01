import { LinkClickKey, VisitInsights } from '../types';

export type FunnelEventType = 'serviceViews' | 'bookingStarted' | 'whatsappClicks';

export interface TenantFunnelMetrics {
  serviceViews: number;
  bookingStarted: number;
  whatsappClicks: number;
}

export interface TenantLinkClickMetrics {
  total: number;
  byKey: Partial<Record<LinkClickKey, number>>;
}

const FUNNEL_STORAGE_KEY = 'sp_tenant_funnel_v1';
const LINK_CLICKS_STORAGE_KEY = 'sp_tenant_link_clicks_v1';
const ALLOWED_LINK_KEYS: Set<LinkClickKey> = new Set([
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

function readAllFunnelCache(): Record<string, TenantFunnelMetrics> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(FUNNEL_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, TenantFunnelMetrics>;
  } catch {
    return {};
  }
}

function readAllLinkClickCache(): Record<string, TenantLinkClickMetrics> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(LINK_CLICKS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, TenantLinkClickMetrics>;
  } catch {
    return {};
  }
}

export function getLocalFunnelMetrics(tenantId: string): TenantFunnelMetrics {
  const all = readAllFunnelCache();
  const item = all[tenantId];
  return {
    serviceViews: Math.max(0, Number(item?.serviceViews) || 0),
    bookingStarted: Math.max(0, Number(item?.bookingStarted) || 0),
    whatsappClicks: Math.max(0, Number(item?.whatsappClicks) || 0),
  };
}

export function mergeFunnelMetrics(
  tenantId: string,
  cloudInsights?: VisitInsights
): TenantFunnelMetrics {
  const local = getLocalFunnelMetrics(tenantId);
  const cloud = cloudInsights?.funnel;
  return {
    serviceViews: Math.max(local.serviceViews, Number(cloud?.serviceViews) || 0),
    bookingStarted: Math.max(local.bookingStarted, Number(cloud?.bookingStarted) || 0),
    whatsappClicks: Math.max(local.whatsappClicks, Number(cloud?.whatsappClicks) || 0),
  };
}

export function mergeLinkClickMetrics(
  tenantId: string,
  cloudInsights?: VisitInsights
): TenantLinkClickMetrics {
  const local = readAllLinkClickCache()[tenantId] || { total: 0, byKey: {} };
  const cloudMap = cloudInsights?.linkClicks || {};
  const byKey: Partial<Record<LinkClickKey, number>> = {};
  let sumMerged = 0;

  for (const key of ALLOWED_LINK_KEYS) {
    const val = Math.max(
      0,
      Number(local.byKey?.[key]) || 0,
      Number(cloudMap[key]) || 0
    );
    if (val > 0) {
      byKey[key] = val;
      sumMerged += val;
    }
  }

  return {
    total: Math.max(sumMerged, Number(local.total) || 0, Number(cloudInsights?.totalLinkClicks) || 0),
    byKey,
  };
}

export function trackFunnelEvent(
  tenantId: string,
  event: FunnelEventType,
  opts?: { sessionOnceKey?: string }
): void {
  if (typeof window === 'undefined' || !tenantId) return;

  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('audit') === '1') return;
  } catch {
    // ignore URL parsing errors
  }

  if (opts?.sessionOnceKey) {
    try {
      const guardKey = `sp_fn_once_${tenantId}_${opts.sessionOnceKey}`;
      if (sessionStorage.getItem(guardKey)) return;
      sessionStorage.setItem(guardKey, '1');
    } catch {
      // continue without session guard
    }
  }

  try {
    const all = readAllFunnelCache();
    const prev = getLocalFunnelMetrics(tenantId);
    all[tenantId] = {
      ...prev,
      [event]: prev[event] + 1,
    };
    localStorage.setItem(FUNNEL_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore storage quota errors
  }

  fetch('/api/analytics/funnel', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tenantId, event }),
    keepalive: true,
  }).catch(() => {
    // Non-fatal offline fallback
  });
}

export function trackLinkClick(tenantId: string, linkKey: LinkClickKey): void {
  if (typeof window === 'undefined' || !tenantId || !ALLOWED_LINK_KEYS.has(linkKey)) return;

  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('audit') === '1') return;
  } catch {
    // ignore URL parsing errors
  }

  try {
    const all = readAllLinkClickCache();
    const prev = all[tenantId] || { total: 0, byKey: {} };
    all[tenantId] = {
      total: Math.max(0, Number(prev.total) || 0) + 1,
      byKey: {
        ...prev.byKey,
        [linkKey]: Math.max(0, Number(prev.byKey?.[linkKey]) || 0) + 1,
      },
    };
    localStorage.setItem(LINK_CLICKS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore storage quota errors
  }

  fetch('/api/analytics/click', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tenantId, linkKey }),
    keepalive: true,
  }).catch(() => {
    // Non-fatal offline fallback
  });
}
