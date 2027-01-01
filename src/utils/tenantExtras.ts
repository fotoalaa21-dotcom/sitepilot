import { ServiceItem, Tenant, TrafficSourceKey, VisitInsights } from '../types';
import { todayISO } from '../store/platformStore';

export const TRAFFIC_SOURCE_META: Record<
  TrafficSourceKey,
  { label: string; colorClass: string; barColor: string }
> = {
  instagram: { label: 'إنستغرام', colorClass: 'text-pink-400', barColor: 'bg-pink-500' },
  whatsapp: { label: 'واتساب', colorClass: 'text-emerald-400', barColor: 'bg-emerald-500' },
  google: { label: 'بحث جوجل', colorClass: 'text-sky-400', barColor: 'bg-sky-500' },
  tiktok: { label: 'تيك توك', colorClass: 'text-cyan-400', barColor: 'bg-cyan-400' },
  facebook: { label: 'فيسبوك', colorClass: 'text-blue-400', barColor: 'bg-blue-500' },
  direct: { label: 'دخول مباشر / رابط', colorClass: 'text-amber-400', barColor: 'bg-amber-500' },
  other: { label: 'مصادر أخرى', colorClass: 'text-slate-300', barColor: 'bg-slate-400' },
};

export function detectTrafficSource(): TrafficSourceKey {
  if (typeof window === 'undefined') return 'direct';
  try {
    const params = new URLSearchParams(window.location.search);
    const utm = (params.get('utm_source') || params.get('src') || params.get('ref') || '')
      .trim()
      .toLowerCase();
    const ref = (typeof document !== 'undefined' ? document.referrer : '').toLowerCase();
    const signal = `${utm} ${ref}`;

    if (/instagram|ig\b|l\.instagram/.test(signal)) return 'instagram';
    if (/whatsapp|wa\.me|api\.whatsapp/.test(signal)) return 'whatsapp';
    if (/tiktok|vt\.tiktok/.test(signal)) return 'tiktok';
    if (/facebook|fb\b|m\.facebook|fbclid/.test(signal)) return 'facebook';
    if (/google\.|gclid/.test(signal)) return 'google';
    if (!ref && !utm) return 'direct';
    if (ref && ref.includes(window.location.hostname.toLowerCase())) return 'direct';
    return 'other';
  } catch {
    return 'direct';
  }
}

export function mergeVisitInsights(
  existing: VisitInsights | undefined,
  source: TrafficSourceKey,
  now = new Date()
): VisitInsights {
  const prevDaily = existing?.daily || {};
  const prevSources = existing?.sources || {};
  const prevHours = existing?.hours || {};
  const prevWeekdays = existing?.weekdays || {};

  const dateParts = new Intl.DateTimeFormat('en-CA-u-nu-latn', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  }).formatToParts(now);

  const partMap = Object.fromEntries(dateParts.map((p) => [p.type, p.value]));
  const todayKey = `${partMap.year}-${partMap.month}-${partMap.day}`;
  const hourKey = String(Number(partMap.hour || 0));
  const weekdayIndexMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const dayKey = String(weekdayIndexMap[partMap.weekday] ?? now.getDay());

  return {
    ...existing,
    daily: {
      ...prevDaily,
      [todayKey]: Math.max(0, Number(prevDaily[todayKey]) || 0) + 1,
    },
    sources: {
      ...prevSources,
      [source]: Math.max(0, Number(prevSources[source]) || 0) + 1,
    },
    hours: {
      ...prevHours,
      [hourKey]: Math.max(0, Number(prevHours[hourKey]) || 0) + 1,
    },
    weekdays: {
      ...prevWeekdays,
      [dayKey]: Math.max(0, Number(prevWeekdays[dayKey]) || 0) + 1,
    },
  };
}

export function isPromoBannerActive(tenant: Tenant): boolean {
  if (!tenant.promoBannerEnabled) return false;
  if (!(tenant.promoBannerText || '').trim()) return false;
  const expires = (tenant.promoBannerExpiresAt || '').trim();
  if (expires && /^\d{4}-\d{2}-\d{2}$/.test(expires) && expires < todayISO()) {
    return false;
  }
  return true;
}

export function sanitizePromoBannerUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('#') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return trimmed;
  }
  try {
    const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function buildBioCardUrl(slug: string, customDomain?: string): string {
  const cleanDomain = (customDomain || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '');
  if (cleanDomain) {
    return `https://${cleanDomain}/?view=bio`;
  }
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/booking-view/?slug=${encodeURIComponent(slug)}&view=bio`;
}

export function buildServiceWhatsAppUrl(
  tenant: Tenant,
  service?: Pick<ServiceItem, 'title' | 'priceTRY' | 'priceUSD'> | null,
  pageUrl?: string
): string {
  const digits = (tenant.whatsapp || tenant.phone || '').replace(/[^0-9]/g, '');
  const link =
    pageUrl ||
    (tenant.customDomain
      ? `https://${tenant.customDomain}`
      : typeof window !== 'undefined'
      ? `${window.location.origin}/booking-view/?slug=${encodeURIComponent(tenant.slug)}`
      : '');

  let text: string;
  if (service) {
    const priceLabel =
      service.priceUSD && service.priceUSD > 0
        ? ` ($${service.priceUSD})`
        : service.priceTRY && service.priceTRY > 0
        ? ` (${service.priceTRY} TRY)`
        : '';
    text =
      `مرحباً ${tenant.name}،\n` +
      `أرغب بالاستفسار أو طلب الخدمة التالية:\n` +
      `• ${service.title}${priceLabel}` +
      (link ? `\n• رابط الموقع: ${link}` : '');
  } else {
    text = `مرحباً ${tenant.name}، أرغب بالاستفسار عن خدماتكم.` + (link ? `\n${link}` : '');
  }

  return digits
    ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function escapeVCardValue(val: string): string {
  return (val || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function normalizeVCardPhone(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  let cleaned = trimmed.replace(/[^\d+]/g, '');
  if (cleaned.startsWith('00')) {
    cleaned = `+${cleaned.slice(2)}`;
  }
  return cleaned;
}

function safeVCardUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

/**
 * RFC 2426 UTF-8 byte-safe line folding (max 75 octets per line, never splitting multi-byte Arabic/Turkish chars).
 */
function foldVCardLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = '';
  let currentBytes = 0;
  let limit = 75;
  for (const ch of line) {
    const chBytes = encoder.encode(ch).length;
    if (currentBytes + chBytes > limit && current.length > 0) {
      parts.push(current);
      current = ch;
      currentBytes = chBytes;
      limit = 74; // Continuation lines start with a single space (1 octet)
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current.length > 0) parts.push(current);
  return parts.join('\r\n ');
}

export function buildTenantVCardContent(
  tenant: Tenant,
  websiteUrl: string,
  bioUrl: string
): string {
  const displayName = (tenant.name || tenant.slug || 'Contact').trim();
  const phone = normalizeVCardPhone(tenant.phone);
  const whatsapp = normalizeVCardPhone(tenant.whatsapp);
  const primaryPhone = phone || whatsapp;
  const waDigits = (whatsapp || phone).replace(/\D/g, '');

  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N;CHARSET=UTF-8:;${escapeVCardValue(displayName)};;;`,
    `FN;CHARSET=UTF-8:${escapeVCardValue(displayName)}`,
    `ORG;CHARSET=UTF-8:${escapeVCardValue(displayName)}`,
  ];

  if (tenant.category) {
    lines.push(`TITLE;CHARSET=UTF-8:${escapeVCardValue(tenant.category)}`);
  }

  if (primaryPhone) {
    lines.push(`TEL;TYPE=CELL,VOICE:${primaryPhone}`);
  }
  if (whatsapp && whatsapp !== primaryPhone) {
    lines.push(`TEL;TYPE=WORK,CELL:${whatsapp}`);
  }

  if (tenant.city || tenant.address) {
    lines.push(
      `ADR;TYPE=WORK;CHARSET=UTF-8:;;${escapeVCardValue(tenant.address || '')};${escapeVCardValue(
        tenant.city || ''
      )};;;`
    );
  }

  // Collect deduplicated clickable URLs with iOS/Android compatible item labels
  const seenUrls = new Set<string>();
  let itemIdx = 1;
  const pushLabeledUrl = (rawUrl: string | undefined, label: string, socialType?: string) => {
    const valid = safeVCardUrl(rawUrl);
    if (!valid || seenUrls.has(valid)) return;
    seenUrls.add(valid);
    lines.push(`item${itemIdx}.URL:${valid}`);
    lines.push(`item${itemIdx}.X-ABLabel;CHARSET=UTF-8:${escapeVCardValue(label)}`);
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
  pushLabeledUrl(tenant.socialLinks?.instagram, 'Instagram', 'instagram');
  pushLabeledUrl(tenant.socialLinks?.tiktok, 'TikTok');
  pushLabeledUrl(tenant.socialLinks?.facebook, 'Facebook', 'facebook');
  pushLabeledUrl(tenant.socialLinks?.maps, 'الموقع على الخريطة');
  pushLabeledUrl(tenant.socialLinks?.website, 'رابط إضافي');
  pushLabeledUrl(tenant.socialUrl, 'رابط التواصل');

  const noteText = (tenant.tagline || tenant.description || '').trim();
  if (noteText) {
    lines.push(`NOTE;CHARSET=UTF-8:${escapeVCardValue(noteText.slice(0, 320))}`);
  }

  lines.push('END:VCARD');

  // Prepend UTF-8 BOM so Android/iOS/Outlook always decode Arabic & Turkish text cleanly
  return '\uFEFF' + lines.map(foldVCardLine).join('\r\n') + '\r\n';
}

export function buildServerVCardUrl(tenant: Pick<Tenant, 'slug' | 'customDomain'>): string {
  const cleanSlug = (tenant.slug || '').trim().toLowerCase();
  if (cleanSlug && /^[a-z0-9-]{2,80}$/.test(cleanSlug)) {
    return `/api/public/vcard?slug=${encodeURIComponent(cleanSlug)}`;
  }
  const cleanDomain = (tenant.customDomain || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '');
  if (cleanDomain) {
    return `/api/public/vcard?domain=${encodeURIComponent(cleanDomain)}`;
  }
  return '';
}

function triggerClientVCardBlob(tenant: Tenant, websiteUrl: string, bioUrl: string): void {
  const content = buildTenantVCardContent(tenant, websiteUrl, bioUrl);
  const blob = new Blob([content], { type: 'text/vcard;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = `${(tenant.slug || 'contact').replace(/[^a-z0-9-_]/gi, '') || 'contact'}.vcf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

export function downloadTenantVCard(tenant: Tenant, websiteUrl: string, bioUrl: string): void {
  if (typeof window === 'undefined') return;
  const ua = navigator.userAgent || '';
  const isIosOrInApp =
    /iPhone|iPad|iPod/i.test(ua) ||
    /Instagram|FBAN|FBAV|WhatsApp|BytedanceWebview|TikTok|Snapchat|Line/i.test(ua);
  const serverUrl = buildServerVCardUrl(tenant);

  // On iOS Safari and mobile in-app browsers, navigating to a real text/vcard endpoint
  // opens the native "Add Contact" sheet directly instead of failing on blob downloads.
  if (isIosOrInApp && serverUrl) {
    fetch(serverUrl, { method: 'HEAD', credentials: 'same-origin' })
      .then((resp) => {
        if (resp.ok) {
          window.location.assign(serverUrl);
        } else {
          triggerClientVCardBlob(tenant, websiteUrl, bioUrl);
        }
      })
      .catch(() => {
        triggerClientVCardBlob(tenant, websiteUrl, bioUrl);
      });
    return;
  }

  triggerClientVCardBlob(tenant, websiteUrl, bioUrl);
}
