import { stripBidiControls } from './formatters';

const SENSITIVE_KEY_PATTERN =
  /(pass(word|code)?|secret|token|card|cvv|iban|pin|otp|email|phone|whatsapp|mobile|tel|identity|national|tcno|ssn)/i;

const DRAFT_PREFIX = 'sp_form_draft_v1:';

/**
 * Strips sensitive keys (passwords, tokens, payment/card info, phone/email/IDs)
 * and invisible BiDi controls before persisting a temporary form draft in sessionStorage.
 */
function sanitizeDraftObject<T extends Record<string, unknown>>(raw: T): Partial<T> {
  const safe: Partial<T> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) continue;
    if (typeof value === 'string') {
      (safe as Record<string, unknown>)[key] = stripBidiControls(value);
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      (safe as Record<string, unknown>)[key] = value;
    }
  }
  return safe;
}

export function saveFormDraft<T extends Record<string, unknown>>(draftId: string, data: T): void {
  if (typeof window === 'undefined' || !draftId) return;
  try {
    const clean = sanitizeDraftObject(data);
    if (Object.keys(clean).length === 0) return;
    sessionStorage.setItem(`${DRAFT_PREFIX}${draftId}`, JSON.stringify(clean));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function loadFormDraft<T extends Record<string, unknown>>(draftId: string): Partial<T> | null {
  if (typeof window === 'undefined' || !draftId) return null;
  try {
    const raw = sessionStorage.getItem(`${DRAFT_PREFIX}${draftId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return sanitizeDraftObject(parsed as T);
  } catch {
    return null;
  }
}

export function clearFormDraft(draftId: string): void {
  if (typeof window === 'undefined' || !draftId) return;
  try {
    sessionStorage.removeItem(`${DRAFT_PREFIX}${draftId}`);
  } catch {
    // Ignore storage errors
  }
}
