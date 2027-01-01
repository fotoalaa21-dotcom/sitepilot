/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore/lite';
import { AppLanguage, AuthSession, PlatformState, TrafficSourceKey } from './types';
import {
  AUTH_KEY,
  STORAGE_KEY,
  createCleanGuestState,
  loadAuthSession,
  loadPlatformState,
  saveAuthSession,
  savePlatformState,
} from './store/platformStore';
import {
  SUPER_ADMIN_EMAIL,
  auth,
  clearRememberedMasterEmail,
  db,
  isSuperAdminUser,
  markVerifiedAdminUid,
  saveRememberedMasterEmail,
  signInWithCustomTokenUnified,
  signOutUnified,
} from './firebase';
import {
  autoSyncLocalAndUpgradedTenantsToFirestore,
  loadAuthorizedFirestoreData,
  loadPublicFirestoreData,
  persistPlatformStateDiff,
} from './utils/firestoreSync';
import { mergeVisitInsights } from './utils/tenantExtras';
import { clearBiometricProfile } from './utils/biometricAuth';
import { clearAllPushSyncCache, disableOwnerMobilePush } from './utils/notifications';
import { syncDocumentLocale } from './utils/formatters';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MobileKeyboardBar } from './components/MobileKeyboardBar';
import {
  loadCachedPublicSite,
  reportPublicVisitToServer,
  sanitizeTenantForPublicBio,
  shouldRecordVisitInSession,
} from './utils/publicSiteCache';
import { verifyMainSiteSsoServerSide } from './utils/mainSiteBridge';
import {
  AppRoute,
  clearPostLoginRedirect,
  isSafeInternalDashboardUrl,
  navigateTo,
  parseCurrentRoute,
} from './utils/router';
import { forceHardReload, lazyWithRetry } from './utils/lazyWithRetry';
const LandingPage = lazyWithRetry(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const LoginPage = lazyWithRetry(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const MasterAdminPage = lazyWithRetry(() =>
  import('./pages/MasterAdminPage').then((m) => ({ default: m.MasterAdminPage }))
);
const TenantDashboardPage = lazyWithRetry(() =>
  import('./pages/TenantDashboardPage').then((m) => ({ default: m.TenantDashboardPage }))
);
const CustomerBookingPage = lazyWithRetry(() =>
  import('./pages/CustomerBookingPage').then((m) => ({ default: m.CustomerBookingPage }))
);
const PublicReceiptPage = lazyWithRetry(() =>
  import('./pages/PublicReceiptPage').then((m) => ({ default: m.PublicReceiptPage }))
);
import { AlertTriangle, CheckCircle2, RefreshCw, X } from 'lucide-react';

const PageRouteFallback = () => {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsSlow(true), 7000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div
      dir="rtl"
      className="min-h-screen w-full flex items-center justify-center bg-[#f8f9fc] p-6"
      aria-label="جاري التحميل"
    >
      <div className="flex flex-col items-center gap-3 text-center max-w-xs">
        <div className="w-9 h-9 rounded-full border-[3px] border-[#e6ecf5] border-t-[#f15a29] animate-spin" />
        <span className="text-xs font-bold text-[#1e2268]/70">جاري التحميل...</span>
        {isSlow && (
          <div className="mt-2 flex flex-col items-center gap-2.5">
            <p className="text-[11px] font-medium text-slate-500">
              يستغرق تحميل الصفحة وقتاً أطول من المعتاد.
            </p>
            <button
              type="button"
              onClick={() => forceHardReload()}
              className="px-4 py-2 rounded-lg bg-[#1e2268] hover:bg-[#2a2f82] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إعادة تحميل الصفحة</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

const IMPORTANT_TOAST_RE = /تعذّر|تعذر|خطأ|لا يمكن|يرجى|فشل|انتهت|يجب/;

const NotFoundView = () => {
  const savedLang = ((): AppLanguage => {
    try {
      const l = localStorage.getItem('sp_platform_lang');
      return l === 'tr' || l === 'en' ? l : 'ar';
    } catch {
      return 'ar';
    }
  })();

  const copy =
    savedLang === 'en'
      ? {
          code: '404',
          title: 'Page Not Found',
          desc: 'The link you followed may be broken or the page may have been removed.',
          home: 'Back to Home',
        }
      : savedLang === 'tr'
        ? {
            code: '404',
            title: 'Sayfa Bulunamadı',
            desc: 'Açtığınız bağlantı geçersiz olabilir veya sayfa kaldırılmış olabilir.',
            home: 'Ana Sayfaya Dön',
          }
        : {
            code: '404',
            title: 'الصفحة غير موجودة',
            desc: 'الرابط الذي فتحته غير صحيح أو ربما تم نقل الصفحة أو حذفها.',
            home: 'العودة للرئيسية',
          };

  return (
    <main
      id="main-content"
      dir={savedLang === 'ar' ? 'rtl' : 'ltr'}
      className="min-h-[100dvh] w-full flex items-center justify-center bg-[#f8f9fc] text-[#1e2268] p-6"
    >
      <div className="max-w-md w-full rounded-2xl bg-white border border-slate-200/80 shadow-lg p-8 text-center space-y-4">
        <div className="inline-flex items-center justify-center px-3 py-1 rounded-lg bg-[#f15a29]/10 text-[#f15a29] font-extrabold text-sm font-mono-num">
          {copy.code}
        </div>
        <h1 className="text-xl font-extrabold text-[#1e2268]">{copy.title}</h1>
        <p className="text-sm text-slate-500 leading-relaxed">{copy.desc}</p>
        <button
          type="button"
          onClick={() => navigateTo('/', { replace: true })}
          className="px-5 py-2.5 rounded-xl bg-[#1e2268] hover:bg-[#2a2f82] text-white text-sm font-bold cursor-pointer transition-colors"
        >
          {copy.home}
        </button>
      </div>
    </main>
  );
};

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseCurrentRoute());
  const [session, setSession] = useState<AuthSession | null>(() => loadAuthSession());
  const [state, setState] = useState<PlatformState>(() => {
    const initialRoute = parseCurrentRoute();
    const initialSession = loadAuthSession();
    const isAnonPublicBio = initialRoute.page === 'booking-view' && !initialSession;
    const loaded = loadPlatformState({ persistIfEmpty: !isAnonPublicBio });
    if (!isAnonPublicBio) return loaded;
    return {
      ...loaded,
      tenants: loaded.tenants.map((t) => sanitizeTenantForPublicBio(t)),
      bookings: [],
      invoices: [],
      renewalRequests: [],
      supportTickets: [],
      auditLogs: [],
    };
  });
  const [authReady, setAuthReady] = useState(false);
  const [publicSiteLoading, setPublicSiteLoading] = useState(false);
  const [toast, setToast] = useState<{ id: number; msg: string } | null>(null);

  const stateRef = useRef<PlatformState>(state);
  const sessionRef = useRef<AuthSession | null>(session);
  const lastSyncedRef = useRef<PlatformState>(state);
  const syncTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('sp_platform_lang');
      const lang: AppLanguage = saved === 'tr' || saved === 'en' ? saved : 'ar';
      syncDocumentLocale(lang);
    } catch {
      syncDocumentLocale('ar');
    }
  }, []);

  const handleNotify = useCallback((msg: string) => {
    const id = Date.now();
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast({ id, msg });
    const isImportantError = IMPORTANT_TOAST_RE.test(msg);
    if (!isImportantError) {
      toastTimerRef.current = window.setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current));
      }, 3200);
    }
  }, []);

  // Global modal accessibility: lock background scroll while a dialog is open and allow Escape to close top dialog
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    let prevOverflow = '';
    let locked = false;

    const syncScrollLock = () => {
      const hasOpenDialog = Boolean(
        document.querySelector(
          '[role="dialog"][aria-modal="true"], .fixed.inset-0.z-50, .fixed.inset-0[class*="z-["]'
        )
      );
      if (hasOpenDialog && !locked) {
        prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        locked = true;
      } else if (!hasOpenDialog && locked) {
        document.body.style.overflow = prevOverflow;
        locked = false;
      }
    };

    const observer = new MutationObserver(syncScrollLock);
    observer.observe(document.body, { childList: true, subtree: true });
    syncScrollLock();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const dialogs = Array.from(
        document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]')
      );
      const topDialog = dialogs[dialogs.length - 1];
      if (!topDialog) return;
      const closeBtn = topDialog.querySelector<HTMLButtonElement>(
        'button[data-modal-close], button[aria-label*="إغلاق"], button[aria-label*="Close"], button[aria-label*="Kapat"]'
      );
      if (closeBtn) {
        e.preventDefault();
        closeBtn.click();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      observer.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      if (locked) {
        document.body.style.overflow = prevOverflow;
      }
    };
  }, []);

  // Listen to browser navigation (back/forward & pushState) + Service Worker notification clicks
  useEffect(() => {
    // Defer heavy stock asset preloading off the critical initial render / LCP path
    const idleTimer = window.setTimeout(() => {
      const schedule = (
        window as Window & {
          requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        }
      ).requestIdleCallback;
      const runPreload = () => {
        import('./utils/htmlDesignUtils')
          .then((m) => m.preloadStockPhotoDataUris())
          .catch(() => {});
      };
      if (typeof schedule === 'function') {
        schedule(runPreload, { timeout: 4000 });
      } else {
        runPreload();
      }
    }, 2200);
    const onPopState = () => setRoute(parseCurrentRoute());
    window.addEventListener('popstate', onPopState);

    const onSwMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; url?: string } | null;
      if (data?.type === 'NOTIFICATION_OPEN_BOOKING' && typeof data.url === 'string') {
        if (isSafeInternalDashboardUrl(data.url)) {
          if (data.url.startsWith('/master-admin') && !isSuperAdminUser(auth.currentUser)) {
            return;
          }
          navigateTo(data.url);
        }
      }
    };

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }

    return () => {
      window.clearTimeout(idleTimer);
      window.removeEventListener('popstate', onPopState);
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
    };
  }, []);

  // Wipe any legacy client-only biometric profile stored in localStorage
  useEffect(() => {
    clearBiometricProfile();
  }, []);

  // Verify Main Store SSO authorization code if present in URL query parameters (sso_token removed for security)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const ssoFlag = params.get('sso');
    const isLoginPath = window.location.pathname.startsWith('/login');
    const rawCode = params.get('code') || '';
    const ssoCode =
      params.get('sso_code') ||
      params.get('ssoCode') ||
      ((ssoFlag === '1' || ssoFlag === 'true' || isLoginPath) && rawCode ? rawCode : '');
    const ssoSlug = (params.get('slug') || '').trim().slice(0, 80);

    if (!ssoCode) return;

    const cleanParams = new URLSearchParams(window.location.search);
    cleanParams.delete('sso_code');
    cleanParams.delete('ssoCode');
    cleanParams.delete('sso');
    if (ssoCode === rawCode) {
      cleanParams.delete('code');
    }
    const nextSearch = cleanParams.toString();
    const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);

    let active = true;
    verifyMainSiteSsoServerSide({
      code: ssoCode,
      ...(ssoSlug ? { slug: ssoSlug } : {}),
    })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok || !res.verified) {
          handleNotify(res.error || 'تعذّر التحقق من رمز الدخول الموحّد من المتجر الرئيسي.');
          return;
        }

        const ssoIsMaster =
          res.isMaster === true ||
          (res.user && typeof res.user === 'object' ? res.user.isMaster === true : false);

        if (res.customToken) {
          try {
            const fbUser = await signInWithCustomTokenUnified(res.customToken);
            if (!active) return;
            if (ssoIsMaster) {
              markVerifiedAdminUid(fbUser.uid);
            }
            handleNotify('تم تسجيل الدخول الموحّد بنجاح عبر المتجر الرئيسي.');
            if (isLoginPath || window.location.pathname === '/') {
              const targetBase = ssoIsMaster || isSuperAdminUser(fbUser) ? '/master-admin' : '/dashboard';
              const targetUrl = nextSearch ? `${targetBase}?${nextSearch}` : targetBase;
              navigateTo(isSafeInternalDashboardUrl(targetUrl) ? targetUrl : targetBase);
            }
            return;
          } catch {
            if (!active) return;
            handleNotify('تعذّر إكمال جلسة الدخول الموحّد تلقائياً. يرجى تسجيل الدخول للمتابعة.');
          }
        }

        const verifiedEmail =
          res.user && typeof res.user.email === 'string' ? res.user.email.trim() : '';
        if (verifiedEmail) {
          try {
            sessionStorage.setItem('sp_sso_prefill_email_v1', verifiedEmail);
          } catch {
            // Ignore storage errors
          }
        }

        if (auth.currentUser) {
          handleNotify('تم تأكيد ربط حسابك مع المتجر الرئيسي بنجاح.');
          return;
        }

        handleNotify(
          verifiedEmail
            ? `تم التحقق من هويتك (${verifiedEmail}) — أكمل الدخول للمتابعة.`
            : 'تم التحقق من رمز المتجر الرئيسي — أكمل تسجيل الدخول للمتابعة.'
        );
        if (!isLoginPath) {
          navigateTo(nextSearch ? `/login?${nextSearch}` : '/login');
        }
      })
      .catch(() => {
        if (active) {
          handleNotify('تعذّر الاتصال بخادم التحقق للدخول الموحّد حالياً.');
        }
      });

    return () => {
      active = false;
    };
  }, [handleNotify]);

  // Cross-tab live sync: bookings, suspensions, extensions, and themes sync instantly across open tabs
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const fresh = loadPlatformState();
        setState(fresh);
        stateRef.current = fresh;
        lastSyncedRef.current = fresh;
      }
      if (e.key === AUTH_KEY) {
        setSession(loadAuthSession());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Load Firestore data efficiently:
  // - Public NFC/QR bio pages load ONLY 1 sanitized tenant via 5-min server cache + 3-min client cache (no 100-doc scan, no localStorage dump).
  // - Landing / Dashboard routes use a 3-min session TTL cache for anonymous visitors to conserve Firestore quota.
  useEffect(() => {
    let cancelled = false;
    const activeHost =
      typeof window !== 'undefined'
        ? window.location.hostname.toLowerCase().replace(/^www\./, '')
        : '';
    const isAuthLogin =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('auth') === 'login';
    const isCustomDomainBio =
      route.page === 'landing' &&
      !isAuthLogin &&
      Boolean(
        activeHost &&
          stateRef.current.tenants.some(
            (t) =>
              t.customDomain &&
              t.customDomain.toLowerCase().replace(/^www\./, '') === activeHost
          )
      );
    const isPublicSingleBio = route.page === 'booking-view' || isCustomDomainBio;

    if (isPublicSingleBio) {
      const lookup =
        route.page === 'booking-view' ? { slug: route.slug } : { domain: activeHost };

      // Ensure no private fields remain in memory for anonymous bio visitors
      if (!auth.currentUser) {
        setState((prev) => {
          const sanitizedTenants = prev.tenants.map((t) => sanitizeTenantForPublicBio(t));
          const next: PlatformState = {
            ...prev,
            tenants: sanitizedTenants,
            bookings: [],
            invoices: [],
            renewalRequests: [],
            supportTickets: [],
            auditLogs: [],
          };
          stateRef.current = next;
          lastSyncedRef.current = next;
          return next;
        });
      }

      setPublicSiteLoading(true);
      loadCachedPublicSite(lookup)
        .then(({ tenant, usdToTryRate }) => {
          if (cancelled) return;
          if (!tenant && !usdToTryRate) return;
          setState((prev) => {
            const nextTenants = tenant
              ? [
                  tenant,
                  ...prev.tenants.filter((t) => t.id !== tenant.id && t.slug !== tenant.slug),
                ]
              : prev.tenants;
            const nextSettings =
              usdToTryRate && usdToTryRate >= 1
                ? { ...prev.settings, usdToTryRate }
                : prev.settings;
            const merged: PlatformState = {
              ...prev,
              tenants: nextTenants,
              settings: nextSettings,
            };
            // Never write anonymous visitor state back to localStorage
            stateRef.current = merged;
            lastSyncedRef.current = merged;
            return merged;
          });
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) {
            setPublicSiteLoading(false);
          }
        });

      return () => {
        cancelled = true;
        setPublicSiteLoading(false);
      };
    }

    setPublicSiteLoading(false);

    // Non-bio routes (Landing / Login / Dashboards): respect 3-min anonymous session TTL cache
    const PUBLIC_LIST_CACHE_KEY = 'sp_pub_list_fetched_at_v1';
    let skipPublicScan = false;
    if (!auth.currentUser && route.page === 'landing') {
      try {
        const lastFetched = Number(sessionStorage.getItem(PUBLIC_LIST_CACHE_KEY) || '0');
        if (lastFetched > 0 && Date.now() - lastFetched < 3 * 60_000) {
          skipPublicScan = true;
        }
      } catch {
        // ignore storage errors
      }
    }

    if (!skipPublicScan) {
      loadPublicFirestoreData(stateRef.current)
        .then((updates) => {
          if (cancelled || Object.keys(updates).length === 0) return;
          try {
            sessionStorage.setItem(PUBLIC_LIST_CACHE_KEY, String(Date.now()));
          } catch {
            // ignore storage errors
          }
          const isAnonymous = !auth.currentUser;
          const safeUpdates: Partial<PlatformState> =
            isAnonymous && Array.isArray(updates.tenants)
              ? {
                  ...updates,
                  tenants: updates.tenants.map((t) => sanitizeTenantForPublicBio(t)),
                }
              : updates;
          setState((prev) => {
            const merged: PlatformState = { ...prev, ...safeUpdates };
            if (!isAnonymous) {
              savePlatformState(merged);
            }
            stateRef.current = merged;
            lastSyncedRef.current = merged;
            return merged;
          });
        })
        .catch(() => {
          // Offline or unseeded database safely falls back to local cache
        });
    }

    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((health: { mainSiteOrigin?: string | null } | null) => {
        if (cancelled || !health?.mainSiteOrigin || typeof health.mainSiteOrigin !== 'string') {
          return;
        }
        const origin = health.mainSiteOrigin.trim();
        if (!origin.startsWith('https://')) return;
        setState((prev) => {
          if (prev.settings.mainStoreUrl === origin) return prev;
          const merged: PlatformState = {
            ...prev,
            settings: { ...prev.settings, mainStoreUrl: origin },
          };
          savePlatformState(merged);
          stateRef.current = merged;
          lastSyncedRef.current = merged;
          return merged;
        });
      })
      .catch(() => {
        // Ignore transient network errors
      });

    return () => {
      cancelled = true;
    };
  }, [route]);

  // Lazily hydrate built-in demo replica HTML only when needed (0 KB loaded for real client NFC/QR pages)
  useEffect(() => {
    let cancelled = false;
    const isPublicSingleSite = route.page === 'booking-view';
    const targetSlug = isPublicSingleSite ? route.slug : undefined;
    const shouldHydrateAll =
      route.page === 'landing' || route.page === 'master-admin' || route.page === 'dashboard';

    if (!targetSlug && !shouldHydrateAll) return;

    const delayMs = shouldHydrateAll && route.page === 'landing' ? 350 : 0;
    const timer = window.setTimeout(() => {
      import('./utils/replicaHtmlHydrator')
        .then(({ hydrateShowcaseHtmlInState }) =>
          hydrateShowcaseHtmlInState(stateRef.current, {
            targetSlug,
            all: shouldHydrateAll,
          })
        )
        .then((hydrated) => {
          if (cancelled || !hydrated) return;
          setState((prev) => {
            const hydratedMap = new Map(hydrated.tenants.map((t) => [t.id, t]));
            const mergedTenants = prev.tenants.map((t) => {
              const updated = hydratedMap.get(t.id);
              if (updated && updated.customHtml && (!t.customHtml || t.customHtml !== updated.customHtml)) {
                return { ...t, useCustomHtml: true, customHtml: updated.customHtml };
              }
              return t;
            });
            const merged: PlatformState = { ...prev, tenants: mergedTenants };
            if (!isPublicSingleSite || auth.currentUser) {
              savePlatformState(merged);
            }
            stateRef.current = merged;
            lastSyncedRef.current = merged;
            return merged;
          });
        })
        .catch(() => {});
    }, delayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [route]);

  // Unified Firebase Auth listener
  useEffect(() => {
    let hydrated = false;
    let active = true;

    auth
      .authStateReady()
      .catch(() => {})
      .finally(() => {
        if (!active) return;
        hydrated = true;
        if (!auth.currentUser) {
          setSession(null);
          saveAuthSession(null);
          setAuthReady(true);
        }
      });

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;

      if (!fbUser) {
        if (hydrated) {
          setSession(null);
          saveAuthSession(null);
          setAuthReady(true);
        }
        return;
      }

      let resolvedIsMaster = isSuperAdminUser(fbUser);
      if (!resolvedIsMaster) {
        try {
          const tokenRes = await fbUser.getIdTokenResult();
          const claims = tokenRes?.claims as Record<string, unknown> | undefined;
          if (
            claims?.isMaster === true ||
            claims?.admin === true ||
            (typeof claims?.role === 'string' && claims.role.toLowerCase() === 'super_admin')
          ) {
            resolvedIsMaster = true;
          } else if (fbUser.emailVerified) {
            const adminDocSnap = await getDoc(doc(db, 'admins', fbUser.uid));
            if (adminDocSnap.exists()) {
              resolvedIsMaster = true;
            }
          }
        } catch {
          // Non-fatal fallback
        }
        if (resolvedIsMaster) {
          markVerifiedAdminUid(fbUser.uid);
        }
      }

      if (resolvedIsMaster) {
        const masterEmail = fbUser.email || SUPER_ADMIN_EMAIL;
        saveRememberedMasterEmail(masterEmail);
        const masterSession: AuthSession = {
          role: 'master',
          uid: fbUser.uid,
          email: masterEmail,
          name: fbUser.displayName || 'مدير المنصة',
        };
        setSession(masterSession);
        saveAuthSession(masterSession);
        setAuthReady(true);

        try {
          const authUpdates = await loadAuthorizedFirestoreData(fbUser, stateRef.current);
          if (!active) return;
          let nextMerged = stateRef.current;
          if (Object.keys(authUpdates).length > 0) {
            nextMerged = { ...stateRef.current, ...authUpdates };
            setState((prev) => {
              const merged: PlatformState = { ...prev, ...authUpdates };
              savePlatformState(merged);
              stateRef.current = merged;
              lastSyncedRef.current = merged;
              return merged;
            });
          }
          const autoRes = await autoSyncLocalAndUpgradedTenantsToFirestore(nextMerged, fbUser);
          if (active && autoRes.uploaded > 0) {
            handleNotify(
              `تمت مزامنة ورفع ${autoRes.uploaded} تصميم إلى السحابة تلقائياً.`
            );
          }
        } catch {
          // Non-fatal if database has not been seeded yet
        }
        return;
      }

      const resolveNonAdminSession = (tenantsList: PlatformState['tenants']): AuthSession => {
        const emailLower = (fbUser.email || '').toLowerCase();
        const matchedTenant = tenantsList.find(
          (t) =>
            t.ownerUid === fbUser.uid ||
            (emailLower && t.ownerEmail.toLowerCase() === emailLower)
        );
        if (matchedTenant) {
          return {
            role: 'tenant',
            uid: fbUser.uid,
            email: fbUser.email || matchedTenant.ownerEmail,
            name: matchedTenant.name,
            tenantId: matchedTenant.id,
          };
        }
        return {
          role: 'user',
          uid: fbUser.uid,
          email: fbUser.email || '',
          name: fbUser.displayName || fbUser.email?.split('@')[0] || 'مستخدم',
        };
      };

      const initialResolved = resolveNonAdminSession(stateRef.current.tenants);
      setSession(initialResolved);
      saveAuthSession(initialResolved);

      if (fbUser.emailVerified) {
        try {
          const authUpdates = await loadAuthorizedFirestoreData(fbUser, stateRef.current);
          if (!active) return;
          if (Object.keys(authUpdates).length > 0) {
            setState((prev) => {
              const merged: PlatformState = { ...prev, ...authUpdates };
              savePlatformState(merged);
              stateRef.current = merged;
              lastSyncedRef.current = merged;
              return merged;
            });
          }
        } catch {
          // Non-fatal if database has not been seeded yet
        }
      }

      if (!active) return;
      const finalResolved = resolveNonAdminSession(stateRef.current.tenants);
      setSession(finalResolved);
      saveAuthSession(finalResolved);
      setAuthReady(true);
    });

    return () => {
      active = false;
      unsubscribe();
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
      }
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const resolveMasterStatus = useCallback(async (fbUser: User): Promise<boolean> => {
    if (isSuperAdminUser(fbUser)) {
      markVerifiedAdminUid(fbUser.uid);
      return true;
    }
    let resolvedIsMaster = false;
    try {
      const tokenRes = await fbUser.getIdTokenResult();
      const claims = tokenRes?.claims as Record<string, unknown> | undefined;
      if (
        claims?.isMaster === true ||
        claims?.admin === true ||
        (typeof claims?.role === 'string' && claims.role.toLowerCase() === 'super_admin')
      ) {
        resolvedIsMaster = true;
      } else if (fbUser.emailVerified) {
        const adminDocSnap = await getDoc(doc(db, 'admins', fbUser.uid));
        if (adminDocSnap.exists()) {
          resolvedIsMaster = true;
        }
      }
    } catch {
      // Non-fatal fallback
    }
    if (resolvedIsMaster) {
      markVerifiedAdminUid(fbUser.uid);
    }
    return resolvedIsMaster;
  }, []);

  const ensureAuthorizedData = useCallback(
    async (
      fbUser: User
    ): Promise<{ isMaster: boolean; tenants: PlatformState['tenants'] }> => {
      const isMaster = await resolveMasterStatus(fbUser);
      if (isMaster || fbUser.emailVerified) {
        try {
          const authUpdates = await loadAuthorizedFirestoreData(fbUser, stateRef.current);
          if (Object.keys(authUpdates).length > 0) {
            const nextMerged: PlatformState = { ...stateRef.current, ...authUpdates };
            stateRef.current = nextMerged;
            lastSyncedRef.current = nextMerged;
            savePlatformState(nextMerged);
            setState((prev) => {
              const merged: PlatformState = { ...prev, ...authUpdates };
              stateRef.current = merged;
              lastSyncedRef.current = merged;
              return merged;
            });
            return { isMaster, tenants: nextMerged.tenants };
          }
        } catch {
          // Non-fatal fallback to current state
        }
      }
      return { isMaster, tenants: stateRef.current.tenants };
    },
    [resolveMasterStatus]
  );

  const handleRefreshVerifiedSession = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    const isMaster = await resolveMasterStatus(user);
    const localSnapshotBeforeLoad = stateRef.current;
    try {
      const authUpdates = await loadAuthorizedFirestoreData(user, localSnapshotBeforeLoad);
      let merged: PlatformState = localSnapshotBeforeLoad;
      if (Object.keys(authUpdates).length > 0) {
        const localOwnedNewTenants = localSnapshotBeforeLoad.tenants.filter(
          (t) =>
            (t.ownerUid === user.uid ||
              (user.email && t.ownerEmail.toLowerCase() === user.email.toLowerCase())) &&
            !(authUpdates.tenants || []).some((remote) => remote.id === t.id)
        );
        merged = {
          ...localSnapshotBeforeLoad,
          ...authUpdates,
          tenants: authUpdates.tenants
            ? [...authUpdates.tenants, ...localOwnedNewTenants]
            : localSnapshotBeforeLoad.tenants,
        };
        setState(merged);
        savePlatformState(merged);
        stateRef.current = merged;
        lastSyncedRef.current = {
          ...merged,
          tenants: authUpdates.tenants || merged.tenants,
        };
        if (localOwnedNewTenants.length > 0) {
          await persistPlatformStateDiff(lastSyncedRef.current, merged, user).catch(() => {});
          lastSyncedRef.current = merged;
        }
      } else {
        await persistPlatformStateDiff(
          { ...localSnapshotBeforeLoad, tenants: [] },
          localSnapshotBeforeLoad,
          user
        ).catch(() => {});
        lastSyncedRef.current = localSnapshotBeforeLoad;
      }

      if (isMaster) {
        const masterSession: AuthSession = {
          role: 'master',
          uid: user.uid,
          email: user.email || SUPER_ADMIN_EMAIL,
          name: user.displayName || 'مدير المنصة',
        };
        setSession(masterSession);
        saveAuthSession(masterSession);
        return;
      }

      const emailLower = (user.email || '').toLowerCase();
      const matched = merged.tenants.find(
        (t) =>
          t.ownerUid === user.uid ||
          (emailLower && t.ownerEmail.toLowerCase() === emailLower)
      );
      if (matched) {
        const tenantSession: AuthSession = {
          role: 'tenant',
          uid: user.uid,
          email: user.email || matched.ownerEmail,
          name: matched.name,
          tenantId: matched.id,
        };
        setSession(tenantSession);
        saveAuthSession(tenantSession);
      }
    } catch {
      // Caller notifies user if needed
    }
  }, [resolveMasterStatus]);

  const handleUpdateState = useCallback((next: PlatformState) => {
    const prevSnapshot = stateRef.current;
    setState(next);
    stateRef.current = next;
    savePlatformState(next);

    // Flush immediately whenever sites, bookings, invoices, renewal requests, or support tickets change
    const bookingsChanged = next.bookings !== prevSnapshot.bookings;
    const tenantsChanged = next.tenants !== prevSnapshot.tenants;
    const invoicesChanged = next.invoices !== prevSnapshot.invoices;
    const renewalsChanged = next.renewalRequests !== prevSnapshot.renewalRequests;
    const ticketsChanged = next.supportTickets !== prevSnapshot.supportTickets;
    const deletedChanged =
      (next.settings.deletedTenantIds?.length || 0) !==
      (prevSnapshot.settings.deletedTenantIds?.length || 0);

    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }

    const runSync = () => {
      const baseline = lastSyncedRef.current;
      const latest = stateRef.current;
      lastSyncedRef.current = latest;
      persistPlatformStateDiff(baseline, latest, auth.currentUser).catch(() => {
        // Keep local changes intact; explicit master handlers notify on hard errors
      });
    };

    if (
      bookingsChanged ||
      tenantsChanged ||
      invoicesChanged ||
      renewalsChanged ||
      ticketsChanged ||
      deletedChanged
    ) {
      runSync();
    } else {
      syncTimerRef.current = window.setTimeout(runSync, 1000);
    }
  }, []);

  const handleLogin = useCallback((nextSession: AuthSession) => {
    setSession(nextSession);
    saveAuthSession(nextSession);
  }, []);

  const handleLogout = useCallback(async () => {
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }

    const activeSession = sessionRef.current;
    if (activeSession?.role === 'master') {
      await disableOwnerMobilePush('platform', 'admin').catch(() => false);
    } else if (activeSession?.role === 'tenant' && activeSession.tenantId) {
      await disableOwnerMobilePush(activeSession.tenantId, 'owner').catch(() => false);
    }
    clearAllPushSyncCache();

    try {
      await signOutUnified();
    } catch {
      // Ignore if session was local-only
    }

    try {
      const exactLocalKeys = [
        STORAGE_KEY,
        AUTH_KEY,
        'sp_push_sync_fp_v1',
        'sp_push_sync_cache_v1',
        'sp_sent_expiry_reminders_v1',
        'sp_tenant_funnel_v1',
        'sp_tenant_link_clicks_v1',
      ];
      for (const k of exactLocalKeys) {
        localStorage.removeItem(k);
      }
      const dynamicLocalKeys: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && key.startsWith('site_snapshots_v1_')) {
          dynamicLocalKeys.push(key);
        }
      }
      for (const k of dynamicLocalKeys) {
        localStorage.removeItem(k);
      }
    } catch {
      // Ignore storage errors
    }

    try {
      sessionStorage.removeItem('sp_pub_list_fetched_at_v1');
      sessionStorage.removeItem('sp_sso_prefill_email_v1');
      const dynamicSessionKeys: string[] = [];
      for (let i = 0; i < sessionStorage.length; i += 1) {
        const key = sessionStorage.key(i);
        if (key && (key.startsWith('sp_draft_') || key.startsWith('sp_pub_site_'))) {
          dynamicSessionKeys.push(key);
        }
      }
      for (const k of dynamicSessionKeys) {
        sessionStorage.removeItem(k);
      }
    } catch {
      // Ignore storage errors
    }

    clearPostLoginRedirect();
    clearRememberedMasterEmail();

    const cleanState = createCleanGuestState();
    sessionRef.current = null;
    setSession(null);
    saveAuthSession(null);
    stateRef.current = cleanState;
    lastSyncedRef.current = cleanState;
    setState(cleanState);

    navigateTo('/', { replace: true });
  }, []);

  const handleRecordVisit = useCallback((tenantId: string, source: TrafficSourceKey = 'direct') => {
    if (!shouldRecordVisitInSession(tenantId)) return;
    setState((prev) => {
      const target = prev.tenants.find((t) => t.id === tenantId);
      const nextInsights = mergeVisitInsights(target?.visitInsights, source);
      const next: PlatformState = {
        ...prev,
        tenants: prev.tenants.map((t) =>
          t.id === tenantId
            ? { ...t, visitCount: t.visitCount + 1, visitInsights: nextInsights }
            : t
        ),
      };
      if (auth.currentUser) {
        savePlatformState(next);
      }
      // Always record visits via the protected server route (Admin SDK + bot filtering + cookie dedup)
      reportPublicVisitToServer(tenantId, source || 'direct');
      stateRef.current = next;
      lastSyncedRef.current = next;
      return next;
    });
  }, []);

  const currentHost =
    typeof window !== 'undefined'
      ? window.location.hostname.toLowerCase().replace(/^www\./, '')
      : '';
  const hostMatchedTenant = currentHost
    ? state.tenants.find(
        (t) =>
          t.customDomain &&
          t.customDomain.toLowerCase().replace(/^www\./, '') === currentHost
      )
    : undefined;

  const isAuthLoginQuery =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('auth') === 'login';

  return (
    <>
      <a href="#main-content" className="sp-skip-link">
        تخطي إلى المحتوى الرئيسي
      </a>
      <ErrorBoundary resetKey={route.page}>
        <Suspense fallback={<PageRouteFallback />}>
          {/* Strictly Isolated Route Layouts: Zero Shared Navigation Bar */}
          {route.page === 'landing' && hostMatchedTenant && !isAuthLoginQuery && (
            <CustomerBookingPage
              slug={hostMatchedTenant.slug}
              state={state}
              loadingSite={publicSiteLoading}
              onUpdateState={handleUpdateState}
              onRecordVisit={handleRecordVisit}
            />
          )}

          {route.page === 'landing' && (!hostMatchedTenant || isAuthLoginQuery) && (
            <LandingPage
              state={state}
              session={session}
              onUpdateState={handleUpdateState}
              onLogin={handleLogin}
              onLogout={handleLogout}
              onEnsureAuthorizedData={ensureAuthorizedData}
            />
          )}

          {route.page === 'login' && (
            <LoginPage
              state={state}
              session={session}
              authReady={authReady}
              onLogin={handleLogin}
              onEnsureAuthorizedData={ensureAuthorizedData}
            />
          )}

          {route.page === 'master-admin' && (
            <MasterAdminPage
              state={state}
              session={session}
              authReady={authReady}
              onUpdateState={handleUpdateState}
              onLogin={handleLogin}
              onLogout={handleLogout}
              onNotify={handleNotify}
            />
          )}

          {route.page === 'dashboard' && (
            <TenantDashboardPage
              state={state}
              session={session}
              authReady={authReady}
              impersonateTenantId={route.impersonateTenantId}
              initialTab={route.initialTab}
              initialBookingId={route.bookingId}
              onUpdateState={handleUpdateState}
              onLogout={handleLogout}
              onNotify={handleNotify}
              onRefreshVerifiedSession={handleRefreshVerifiedSession}
            />
          )}

          {route.page === 'booking-view' && (
            <CustomerBookingPage
              slug={route.slug}
              state={state}
              loadingSite={publicSiteLoading}
              onUpdateState={handleUpdateState}
              onRecordVisit={handleRecordVisit}
            />
          )}

          {route.page === 'receipt' && <PublicReceiptPage token={route.token} />}

          {route.page === 'not-found' && <NotFoundView />}
        </Suspense>
      </ErrorBoundary>

      {/* Sleek Centered Auto-Dismiss Action Badge across Master & Client Dashboards */}
      {toast &&
        createPortal(
          (() => {
            const isWarning = IMPORTANT_TOAST_RE.test(toast.msg);
            return (
              <div
                dir="rtl"
                style={{ zIndex: 10000 }}
                className="no-print editor-isolated fixed inset-0 pointer-events-none flex items-center justify-center p-4"
              >
                <div
                  key={toast.id}
                  className={`pointer-events-auto animate-toast-pop relative overflow-hidden w-full max-w-sm rounded-2xl bg-slate-900/95 backdrop-blur-md text-white border shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85)] px-6 py-5 text-center space-y-2.5 ${
                    isWarning ? 'border-rose-500/50' : 'border-emerald-500/50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setToast(null)}
                    aria-label="إغلاق التنبيه"
                    className="absolute top-3 end-3 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>

                  <div
                    className={`w-12 h-12 mx-auto rounded-full flex items-center justify-center border ${
                      isWarning
                        ? 'bg-rose-500/15 border-rose-500/40 text-rose-400'
                        : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                    }`}
                  >
                    {isWarning ? (
                      <AlertTriangle className="w-6 h-6" />
                    ) : (
                      <CheckCircle2 className="w-6 h-6" />
                    )}
                  </div>

                  <div className="space-y-1">
                    <p
                      className={`text-[11px] font-extrabold ${
                        isWarning ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {isWarning ? 'تنبيه' : 'تم تنفيذ الأمر بنجاح'}
                    </p>
                    <p
                      role={isWarning ? 'alert' : 'status'}
                      className="text-xs sm:text-sm font-bold text-white leading-relaxed"
                    >
                      {toast.msg}
                    </p>
                  </div>

                  {!isWarning && (
                    <div className="h-1 w-full rounded-full bg-slate-800 overflow-hidden mt-1">
                      <div
                        className="h-full rounded-full animate-toast-countdown bg-emerald-400"
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })(),
          document.body
        )}
      <MobileKeyboardBar />
    </>
  );
}
