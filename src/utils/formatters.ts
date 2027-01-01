import { AppLanguage, Currency } from '../types';

export const DEFAULT_USD_TO_TRY_RATE = 36;

export const ISTANBUL_TIME_ZONE = 'Europe/Istanbul';

/**
 * Strictly converts Arabic-Indic (٠-٩) and Persian (۰-۹) digits to Latin (0-9).
 */
export function toLatinDigits(value: string | number): string {
  return String(value ?? '')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/**
 * Strips invisible Unicode BiDi control characters before saving user text to Firestore.
 */
export function stripBidiControls(value: string): string {
  return String(value ?? '').replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '');
}

/**
 * Formats numbers strictly using Latin 0-9 digits with thousands separators.
 */
export function formatLatinNumber(value: number, maxDecimals = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-US-u-nu-latn', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(safe);
}

/**
 * Formats dates/times consistently in Europe/Istanbul timezone with Latin digits (0-9).
 */
export function formatIstanbulDate(
  value: string | number | Date,
  options: Intl.DateTimeFormatOptions = { year: 'numeric', month: '2-digit', day: '2-digit' },
  locale = 'en-GB'
): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return toLatinDigits(String(value ?? ''));
  const resolvedLocale = locale.includes('-u-nu-') ? locale : `${locale}-u-nu-latn`;
  return toLatinDigits(
    new Intl.DateTimeFormat(resolvedLocale, {
      timeZone: ISTANBUL_TIME_ZONE,
      ...options,
    }).format(d)
  );
}

/**
 * Converts a TRY amount into USD using the platform exchange rate.
 */
export function tryToUsd(amountTRY: number, rate = DEFAULT_USD_TO_TRY_RATE): number {
  const safeRate = rate > 0 ? rate : DEFAULT_USD_TO_TRY_RATE;
  const raw = amountTRY / safeRate;
  if (raw <= 0) return 0;
  if (raw < 10) return Math.round(raw * 10) / 10;
  return Math.round(raw);
}

/**
 * Converts a USD amount into TRY using the platform exchange rate.
 */
export function usdToTry(amountUSD: number, rate = DEFAULT_USD_TO_TRY_RATE): number {
  const safeRate = rate > 0 ? rate : DEFAULT_USD_TO_TRY_RATE;
  return Math.round(amountUSD * safeRate);
}

/**
 * Detects whether the visitor is located in Turkey (via browser timezone or Turkish locale).
 */
export function isVisitorInTurkey(): boolean {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz === 'Europe/Istanbul' || tz === 'Asia/Istanbul') return true;
    if (typeof navigator !== 'undefined') {
      const langs = [
        ...(Array.isArray(navigator.languages) ? navigator.languages : []),
        navigator.language || '',
      ].map((l) => l.toLowerCase());
      if (langs.some((l) => l === 'tr' || l.endsWith('-tr'))) return true;
    }
  } catch {
    // ignore environment errors
  }
  return false;
}

/**
 * Resolves the customer-facing display currency automatically:
 * - Inside Turkey (any language) OR Arabic/Turkish viewers -> Turkish Lira (TRY ₺)
 * - Outside Turkey in English -> US Dollar (USD $)
 * Note: Internal Master pricing is always stored in USD ($) and converted automatically.
 */
export function resolveCustomerDisplayCurrency(lang: AppLanguage = 'ar'): Currency {
  if (isVisitorInTurkey() || lang === 'tr' || lang === 'ar') {
    return 'TRY';
  }
  return 'USD';
}

/**
 * Formats a price strictly following SitePilot standards:
 * - Latin 0-9 digits exclusively
 * - Currency symbol ALWAYS placed AFTER the number (e.g., "25 $", "900 ₺")
 * - When explicitUSD is provided, TRY display is computed cleanly from USD * exchangeRate
 */
export function formatMoney(
  amountTRY: number,
  currency: Currency = 'TRY',
  rate = DEFAULT_USD_TO_TRY_RATE,
  explicitUSD?: number
): string {
  if (currency === 'USD') {
    const usd = explicitUSD && explicitUSD > 0 ? explicitUSD : tryToUsd(amountTRY, rate);
    const decimals = Number.isInteger(usd) ? 0 : 1;
    return `${formatLatinNumber(usd, decimals)} $`;
  }
  const effectiveTRY =
    explicitUSD && explicitUSD > 0 ? usdToTry(explicitUSD, rate) : Math.round(amountTRY);
  return `${formatLatinNumber(effectiveTRY, 0)} ₺`;
}

/**
 * Formats a direct TRY amount with symbol after number ("900 ₺").
 */
export function formatTry(amountTRY: number): string {
  return `${formatLatinNumber(Math.round(amountTRY), 0)} ₺`;
}

/**
 * Returns both primary and auto-converted secondary formatted prices (used inside Master Admin).
 */
export function formatMoneyPair(
  amountTRY: number,
  primaryCurrency: Currency = 'USD',
  rate = DEFAULT_USD_TO_TRY_RATE,
  explicitUSD?: number
): { primary: string; secondary: string } {
  const usdStr = formatMoney(amountTRY, 'USD', rate, explicitUSD);
  const tryStr = formatMoney(amountTRY, 'TRY', rate, explicitUSD);
  return primaryCurrency === 'USD'
    ? { primary: usdStr, secondary: tryStr }
    : { primary: tryStr, secondary: usdStr };
}

/**
 * Detects browser language immediately on first visit among the 3 core languages (AR / TR / EN).
 */
export function detectBrowserLanguage(
  allowed: AppLanguage[] = ['ar', 'tr', 'en'],
  fallback: AppLanguage = 'ar'
): AppLanguage {
  if (typeof navigator === 'undefined') return fallback;

  const candidates = [
    ...(Array.isArray(navigator.languages) ? navigator.languages : []),
    navigator.language,
  ].filter(Boolean);

  for (const raw of candidates) {
    const code = raw.toLowerCase().split('-')[0];
    if (code === 'tr' && allowed.includes('tr')) return 'tr';
    if (code === 'en' && allowed.includes('en')) return 'en';
    if (code === 'ar' && allowed.includes('ar')) return 'ar';
  }

  return allowed.includes(fallback) ? fallback : allowed[0] || 'ar';
}

/**
 * Loads user's saved language preference or performs instant browser auto-detection on first visit.
 */
export function resolveInitialLanguage(
  storageKey: string,
  allowed: AppLanguage[] = ['ar', 'tr', 'en'],
  fallback: AppLanguage = 'ar'
): AppLanguage {
  try {
    const saved = localStorage.getItem(storageKey) as AppLanguage | null;
    if (saved && allowed.includes(saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return detectBrowserLanguage(allowed, fallback);
}

export function saveLanguagePreference(storageKey: string, lang: AppLanguage): void {
  try {
    localStorage.setItem(storageKey, lang);
  } catch {
    // ignore storage errors
  }
}

export function syncDocumentLocale(lang: AppLanguage): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'tr' || lang === 'en' ? 'ltr' : 'rtl';
}
