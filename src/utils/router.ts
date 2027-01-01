export type AppRoute =
  | { page: 'landing' }
  | { page: 'login' }
  | { page: 'master-admin'; tenantId?: string; bookingId?: string }
  | { page: 'dashboard'; impersonateTenantId?: string; initialTab?: string; bookingId?: string }
  | { page: 'booking-view'; slug: string }
  | { page: 'receipt'; token: string }
  | { page: 'not-found'; path: string };

export const POST_LOGIN_REDIRECT_KEY = 'sitepilot_post_login_redirect_v1';

export function parseCurrentRoute(): AppRoute {
  const rawPath = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);

  if (rawPath === '/login') {
    return { page: 'login' };
  }

  if (rawPath === '/master-admin') {
    const tenantId = params.get('tenantId') || undefined;
    const bookingId = params.get('bookingId') || undefined;
    return { page: 'master-admin', tenantId, bookingId };
  }

  if (rawPath === '/dashboard') {
    const impersonateTenantId = params.get('impersonate') || undefined;
    const initialTab = params.get('tab') || undefined;
    const bookingId = params.get('bookingId') || undefined;
    return { page: 'dashboard', impersonateTenantId, initialTab, bookingId };
  }

  if (rawPath === '/booking-view') {
    const slug = params.get('slug') || '';
    return { page: 'booking-view', slug };
  }

  if (rawPath === '/receipt') {
    const token = params.get('token') || '';
    return { page: 'receipt', token };
  }

  // Fallback support for ?slug=... on root if shared directly
  const rootSlug = params.get('booking');
  if (rootSlug) {
    return { page: 'booking-view', slug: rootSlug };
  }

  if (rawPath === '/') {
    return { page: 'landing' };
  }

  return { page: 'not-found', path: rawPath };
}

export function isSafeInternalDashboardUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  return (
    trimmed.startsWith('/dashboard') ||
    trimmed.startsWith('/master-admin')
  ) && !trimmed.startsWith('//') && !trimmed.includes('://');
}

export function isSafeTenantDashboardRedirect(url: string): boolean {
  const trimmed = (url || '').trim();
  return trimmed.startsWith('/dashboard') && !trimmed.startsWith('//') && !trimmed.includes('://');
}

export function savePostLoginRedirect(url: string): void {
  if (!isSafeTenantDashboardRedirect(url)) return;
  try {
    sessionStorage.setItem(POST_LOGIN_REDIRECT_KEY, url);
  } catch {
    // Ignore storage restrictions
  }
}

export function consumePostLoginRedirect(): string | null {
  try {
    const saved = sessionStorage.getItem(POST_LOGIN_REDIRECT_KEY);
    if (saved) sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY);
    return saved && isSafeTenantDashboardRedirect(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function clearPostLoginRedirect(): void {
  try {
    sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

export function buildDashboardBookingUrl(bookingId?: string): string {
  if (!bookingId) return '/dashboard?tab=bookings';
  return `/dashboard?tab=bookings&bookingId=${encodeURIComponent(bookingId)}`;
}

export function navigateTo(url: string, options?: { replace?: boolean }) {
  if (options?.replace) {
    window.history.replaceState({}, '', url);
  } else {
    window.history.pushState({}, '', url);
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
}

export function buildBookingUrl(slug: string): string {
  return `${window.location.origin}/booking-view/?slug=${encodeURIComponent(slug)}`;
}

export function buildReceiptUrl(token: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/receipt/?token=${encodeURIComponent(token)}`;
}

export function buildImpersonateUrl(tenantId: string): string {
  return `${window.location.origin}/dashboard/?impersonate=${encodeURIComponent(tenantId)}`;
}
