import React, { useEffect, useRef, useState } from 'react';
import {
  AppLanguage,
  AuthSession,
  BookingChannel,
  PlatformState,
  TenantCategory,
  WebsiteTemplate,
} from '../types';
import {
  ALL_WEBSITE_TEMPLATES,
  BOOKING_CHANNEL_META,
  MASTER_ADMIN_EMAIL,
  WEBSITE_TEMPLATE_META,
  createNewTenantRecord,
} from '../store/platformStore';
import {
  buildBookingUrl,
  buildDashboardBookingUrl,
  consumePostLoginRedirect,
  navigateTo,
} from '../utils/router';
import { LiveSiteThumbnail } from '../components/LiveSiteThumbnail';
import { getLandingShowcaseItems } from '../utils/showcaseItems';
import {
  DEFAULT_USD_TO_TRY_RATE,
  formatMoney,
  resolveCustomerDisplayCurrency,
  resolveInitialLanguage,
  saveLanguagePreference,
  syncDocumentLocale,
  tryToUsd,
  usdToTry,
} from '../utils/formatters';
import {
  auth,
  consumePendingGoogleRedirect,
  isSuperAdminUser,
  registerWithEmailUnified,
  signInWithGoogleUnified,
  translateFirebaseAuthError,
} from '../firebase';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  CreditCard,
  ExternalLink,
  Globe,
  Loader2,
  LogOut,
  MessageCircle,
  Palette,
  PenTool,
  QrCode,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { LanguageDropdown } from '../components/LanguageDropdown';
import { BrandEmblem } from '../components/BrandEmblem';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { AuthLoginPortal } from '../components/AuthLoginPortal';
import {
  startMainSiteCardPayment,
  syncOrderWithMainSite,
} from '../utils/mainSiteBridge';
import {
  AnimatedCounter,
  AnimatedProgressBar,
  ScrollReveal,
} from '../components/ScrollReveal';
import heroInfographicImg from '../assets/images/hero_infographic_dashboard_1798129934796.webp';
import whyGrowthInfographicImg from '../assets/images/why_growth_infographic_1798129934109.webp';
import readySitesShowcaseImg from '../assets/images/ready_sites_showcase_1798030962975.webp';
import customStudioInfographicImg from '../assets/images/custom_studio_infographic_1798129937436.webp';

interface LandingPageProps {
  state: PlatformState;
  session: AuthSession | null;
  onUpdateState: (next: PlatformState) => void;
  onLogin: (session: AuthSession) => void;
  onLogout?: () => void | Promise<void>;
  onEnsureAuthorizedData: (
    fbUser: import('firebase/auth').User
  ) => Promise<{ isMaster: boolean; tenants: PlatformState['tenants'] }>;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  state,
  session,
  onUpdateState,
  onLogin,
  onLogout,
  onEnsureAuthorizedData,
}) => {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [projectFilter, setProjectFilter] = useState<
    'all' | 'medical' | 'beauty' | 'food' | 'business' | 'logistics' | 'realestate'
  >('all');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [activeTestimonialIdx, setActiveTestimonialIdx] = useState(0);
  const testimonialsScrollRef = useRef<HTMLDivElement | null>(null);
  const testimonialPausedRef = useRef(false);
  const [lang, setLang] = useState<AppLanguage>(() =>
    resolveInitialLanguage('sp_platform_lang', ['ar', 'tr', 'en'], 'ar')
  );
  const [ssoInitialEmail] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return sessionStorage.getItem('sp_sso_prefill_email_v1') || '';
    } catch {
      return '';
    }
  });
  const currency = resolveCustomerDisplayCurrency(lang);
  const exchangeRate = state.settings.usdToTryRate || DEFAULT_USD_TO_TRY_RATE;
  const isLTR = lang === 'tr' || lang === 'en';
  const tr = (ar: string, trText: string, enText: string) =>
    lang === 'tr' ? trText : lang === 'en' ? enText : ar;
  const ForwardArrow = isLTR ? ArrowRight : ArrowLeft;

  useEffect(() => {
    syncDocumentLocale(lang);
  }, [lang]);

  const handleLangChange = (nextLang: AppLanguage) => {
    setLang(nextLang);
    saveLanguagePreference('sp_platform_lang', nextLang);
    syncDocumentLocale(nextLang);
  };

  const [isScrolled, setIsScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Gentle auto-scroll carousel for client testimonials on mobile (pauses on touch/hover)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      if (testimonialPausedRef.current) return;
      const container = testimonialsScrollRef.current;
      if (!container || window.innerWidth >= 768) return;
      const slides = Array.from(container.children) as HTMLElement[];
      if (slides.length < 2) return;

      setActiveTestimonialIdx((prev) => {
        const next = (prev + 1) % slides.length;
        const target = slides[next];
        if (target) {
          const cRect = container.getBoundingClientRect();
          const tRect = target.getBoundingClientRect();
          const delta = isLTR ? tRect.left - cRect.left : tRect.right - cRect.right;
          container.scrollBy({ left: delta, behavior: 'smooth' });
        }
        return next;
      });
    }, 3600);

    return () => window.clearInterval(timer);
  }, [isLTR]);

  useEffect(() => {
    const title = state.settings.seoTitle || state.settings.platformName;
    if (title) document.title = title;
    const upsertMeta = (attr: 'name' | 'property', key: string, content?: string) => {
      if (!content) return;
      let el = document.querySelector(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };
    upsertMeta('name', 'description', state.settings.seoDescription);
    upsertMeta('name', 'keywords', state.settings.seoKeywords);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', state.settings.seoDescription);
  }, [
    state.settings.seoTitle,
    state.settings.seoDescription,
    state.settings.seoKeywords,
    state.settings.platformName,
  ]);

  const [authModal, setAuthModal] = useState<'login' | 'register' | null>(() => {
    if (typeof window === 'undefined') return null;
    const p = new URLSearchParams(window.location.search).get('auth');
    if (p === 'login') return 'login';
    if (p === 'register') return 'register';
    return null;
  });

  const closeAuthModal = () => {
    setCheckoutOrder(null);
    setAuthModal(null);
    if (typeof window !== 'undefined' && window.location.search.includes('auth=')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('auth');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  };

  useEffect(() => {
    if (!authModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCheckoutOrder(null);
        setAuthModal(null);
        if (window.location.search.includes('auth=')) {
          const url = new URL(window.location.href);
          url.searchParams.delete('auth');
          window.history.replaceState({}, '', url.pathname + url.search + url.hash);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [authModal]);

  const [authError, setAuthError] = useState('');
  const [googleBusy, setGoogleBusy] = useState(false);

  const [regName, setRegName] = useState('');
  const [regCategory, setRegCategory] = useState<TenantCategory>('متجر وشركة');
  const [regTemplateId, setRegTemplateId] = useState<WebsiteTemplate>('corporate-store');
  const [regBookingChannel, setRegBookingChannel] = useState<BookingChannel>('none');
  const [regCity, setRegCity] = useState('إسطنبول');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPlanId, setRegPlanId] = useState<'starter' | 'booking_pro' | 'enterprise'>('starter');
  const [regSelectedModules, setRegSelectedModules] = useState<string[]>([]);
  const trialEnabled = Boolean(state.settings.trialEnabled);
  const trialDays = Math.max(1, Number(state.settings.defaultTrialDays) || 7);
  const [regMode, setRegMode] = useState<'free_trial' | 'paid'>(
    trialEnabled ? 'free_trial' : 'paid'
  );
  useEffect(() => {
    if (!trialEnabled && regMode === 'free_trial') {
      setRegMode('paid');
      if (regPlanId === 'starter') {
        setRegPlanId('booking_pro');
        setRegBookingChannel('platform');
      }
    }
  }, [trialEnabled, regMode, regPlanId]);
  const [googleVerifiedHint, setGoogleVerifiedHint] = useState('');
  const [checkoutOrder, setCheckoutOrder] = useState<{
    invoiceNumber: string;
    tenantId: string;
    businessName: string;
    email: string;
    planId: string;
    planName: string;
    months: number;
    cycleLabel: string;
    addons: string[];
    totalDisplay: string;
    amountTRY: number;
    totalUSD: number;
  } | null>(null);
  const [cardPayBusy, setCardPayBusy] = useState(false);
  const [cardPayError, setCardPayError] = useState('');

  // Custom Full Website Design Request State
  const [customBizName, setCustomBizName] = useState('');
  const [customSiteType, setCustomSiteType] = useState('موقع تعريفي متكامل لشركة أو مكتب');
  const [customPhone, setCustomPhone] = useState('');
  const [customNotes, setCustomNotes] = useState('');
  const [customError, setCustomError] = useState('');
  const [customReadyUrl, setCustomReadyUrl] = useState('');

  const handlePrepareCustomDesign = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError('');
    if (!customBizName.trim() || !customPhone.trim()) {
      setCustomError(
        tr(
          'يرجى كتابة اسم المشروع أو النشاط ورقم الواتساب للتواصل معك.',
          'Lütfen işletme adını ve WhatsApp numaranızı yazın.',
          'Please enter your business name and WhatsApp number.'
        )
      );
      return;
    }
    const msg =
      `مرحباً ${state.settings.platformName}، أرغب بطلب تصميم موقع كامل مخصص:\n` +
      `• اسم النشاط / المشروع: ${customBizName.trim()}\n` +
      `• نوع الموقع المطلوب: ${customSiteType}\n` +
      `• رقم التواصل / واتساب: ${customPhone.trim()}\n` +
      (customNotes.trim() ? `• تفاصيل إضافية: ${customNotes.trim()}` : '');
    setCustomReadyUrl(
      `https://wa.me/${state.settings.supportWhatsapp}?text=${encodeURIComponent(msg)}`
    );
  };

  const handleContinueToRole = () => {
    if (!session) {
      setAuthError('');
      setAuthModal('login');
      return;
    }
    if (session.role === 'master') {
      if (isSuperAdminUser(auth.currentUser)) {
        navigateTo('/master-admin');
      } else {
        setAuthError('');
        setAuthModal('login');
      }
      return;
    }
    if (session.role === 'tenant') {
      navigateTo('/dashboard');
      return;
    }
    setCheckoutOrder(null);
    setRegEmail(session.email || '');
    setAuthError('');
    setAuthModal('register');
  };

  const routeAuthenticatedUser = async (
    fbUser: import('firebase/auth').User,
    isAdminHint: boolean
  ) => {
    const { isMaster, tenants } = await onEnsureAuthorizedData(fbUser);
    if (isAdminHint || isMaster) {
      onLogin({
        role: 'master',
        uid: fbUser.uid,
        email: fbUser.email || MASTER_ADMIN_EMAIL,
        name: fbUser.displayName || 'مدير المنصة',
      });
      setAuthModal(null);
      navigateTo('/master-admin');
      return;
    }

    const emailLower = (fbUser.email || '').toLowerCase();
    const searchPool = tenants.length > 0 ? tenants : state.tenants;
    const matchedTenant = searchPool.find(
      (t) =>
        t.ownerUid === fbUser.uid ||
        (emailLower && t.ownerEmail.toLowerCase() === emailLower)
    );
    if (matchedTenant) {
      onLogin({
        role: 'tenant',
        uid: fbUser.uid,
        email: fbUser.email || matchedTenant.ownerEmail,
        name: matchedTenant.name,
        tenantId: matchedTenant.id,
      });
      setAuthModal(null);
      const savedRedirect = consumePostLoginRedirect();
      if (savedRedirect && savedRedirect.startsWith('/dashboard')) {
        navigateTo(savedRedirect);
        return;
      }
      const searchParams =
        typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const targetTab = searchParams?.get('tab');
      const targetBookingId = searchParams?.get('bookingId') || undefined;
      if (targetBookingId || targetTab === 'bookings') {
        navigateTo(buildDashboardBookingUrl(targetBookingId));
        return;
      }
      navigateTo(targetTab === 'subscription' ? '/dashboard?tab=subscription' : '/dashboard');
      return;
    }

    onLogin({
      role: 'user',
      uid: fbUser.uid,
      email: fbUser.email || '',
      name: fbUser.displayName || fbUser.email?.split('@')[0] || 'مستخدم',
    });
    setRegEmail(fbUser.email || '');
    if (!regName.trim() && fbUser.displayName) {
      setRegName(fbUser.displayName);
    }
    setGoogleVerifiedHint(
      tr(
        `تم الربط بحساب Google بنجاح (${fbUser.email || ''}) — أكمل بيانات نشاطك الآن.`,
        `Google hesabı bağlandı (${fbUser.email || ''}) — işletme bilgilerinizi tamamlayın.`,
        `Connected with Google (${fbUser.email || ''}) — complete your business details below.`
      )
    );
    setAuthError('');
    setAuthModal('register');
  };

  useEffect(() => {
    let active = true;
    consumePendingGoogleRedirect()
      .then((res) => {
        if (!active) return;
        if (res.user) {
          void routeAuthenticatedUser(res.user, isSuperAdminUser(res.user));
        } else if (res.error) {
          const msg = translateFirebaseAuthError(res.error);
          if (msg) setAuthError(msg);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleGoogleLogin = async () => {
    setAuthError('');
    setGoogleBusy(true);
    try {
      const fbUser = await signInWithGoogleUnified();
      await routeAuthenticatedUser(fbUser, isSuperAdminUser(fbUser));
    } catch (err) {
      const msg = translateFirebaseAuthError(err);
      if (msg) setAuthError(msg);
    } finally {
      setGoogleBusy(false);
    }
  };

  const selectedPlanObj = state.plans.find((p) => p.id === regPlanId) || state.plans[0];
  const selectedPlanUsd = selectedPlanObj
    ? billingCycle === 'yearly'
      ? selectedPlanObj.priceYearlyUSD
      : selectedPlanObj.priceMonthlyUSD
    : 0;
  const selectedAddonsObjs = (state.modules || []).filter((m) =>
    regSelectedModules.includes(m.id)
  );
  const selectedAddonsUsd = selectedAddonsObjs.reduce((sum, m) => {
    const usd =
      billingCycle === 'yearly'
        ? m.priceYearlyUSD ?? tryToUsd(m.priceYearlyTRY, exchangeRate)
        : m.priceMonthlyUSD ?? tryToUsd(m.priceMonthlyTRY, exchangeRate);
    return sum + usd;
  }, 0);
  const paidOrderTotalUSD = regMode === 'paid' ? selectedPlanUsd + selectedAddonsUsd : 0;
  const paidOrderTotalTRY = usdToTry(paidOrderTotalUSD, exchangeRate);
  const paidOrderTotalDisplay = formatMoney(
    paidOrderTotalTRY,
    currency,
    exchangeRate,
    paidOrderTotalUSD
  );

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!regName.trim() || !regEmail.trim() || !regPhone.trim()) {
      setAuthError('يرجى تعبئة جميع الحقول المطلوبة.');
      return;
    }

    const signedInEmail = auth.currentUser?.email?.toLowerCase();
    const wantsSameGoogleAccount =
      Boolean(auth.currentUser) && signedInEmail === regEmail.trim().toLowerCase();

    if (!wantsSameGoogleAccount && regPassword.length < 6) {
      setAuthError('يرجى إدخال كلمة مرور من 6 أحرف على الأقل.');
      return;
    }

    setGoogleBusy(true);
    try {
      let firebaseUid = auth.currentUser?.uid;
      if (!wantsSameGoogleAccount) {
        const createdUser = await registerWithEmailUnified(regEmail, regPassword);
        firebaseUid = createdUser.uid;
      }

      const isPaidSignup = !trialEnabled || regMode === 'paid';
      const selectedAddonLabels = isPaidSignup ? selectedAddonsObjs.map((m) => m.name) : [];

      const res = createNewTenantRecord(state, {
        name: regName,
        category: regCategory,
        templateId: regTemplateId,
        bookingChannel: isPaidSignup ? regBookingChannel : 'none',
        city: regCity,
        phone: regPhone,
        email: regEmail,
        password: '',
        planId: isPaidSignup ? regPlanId : 'starter',
        ownerUid: firebaseUid,
        billingCycle,
        selectedAddonLabels,
        isSelfSignup: true,
        requiresPayment: isPaidSignup,
        requestedOrderTotalTRY: isPaidSignup ? paidOrderTotalTRY : 0,
      });

      if (!res.ok) {
        setAuthError(res.error);
        return;
      }

      onUpdateState(res.state);
      const tenantSession: AuthSession = {
        role: 'tenant',
        uid: res.tenant.ownerUid,
        email: res.tenant.ownerEmail,
        name: res.tenant.name,
        tenantId: res.tenant.id,
      };
      onLogin(tenantSession);

      if (isPaidSignup) {
        const orderInvoiceNumber =
          res.invoiceNumber || `ORD-${Date.now().toString().slice(-5)}`;
        const orderMonths = billingCycle === 'yearly' ? 12 : 1;
        const orderAddons = [
          ...(regBookingChannel !== 'none'
            ? [BOOKING_CHANNEL_META[regBookingChannel].short]
            : []),
          ...selectedAddonLabels,
        ];
        const planTitle = selectedPlanObj?.name || regPlanId;

        setCardPayError('');
        setCheckoutOrder({
          invoiceNumber: orderInvoiceNumber,
          tenantId: res.tenant.id,
          businessName: res.tenant.name,
          email: res.tenant.ownerEmail,
          planId: regPlanId,
          planName: planTitle,
          months: orderMonths,
          cycleLabel: billingCycle === 'yearly' ? 'سنوي' : 'شهري',
          addons: orderAddons,
          totalDisplay: paidOrderTotalDisplay,
          amountTRY: paidOrderTotalTRY,
          totalUSD: paidOrderTotalUSD,
        });

        syncOrderWithMainSite({
          invoiceNumber: orderInvoiceNumber,
          tenantId: res.tenant.id,
          tenantName: res.tenant.name,
          planId: regPlanId,
          planName: planTitle,
          months: orderMonths,
          amountTRY: paidOrderTotalTRY,
          amountUSD: paidOrderTotalUSD,
          addons: orderAddons,
          notes: `طلب تسجيل جديد من الموقع الفرعي (${billingCycle === 'yearly' ? 'سنوي' : 'شهري'})`,
        }).catch(() => {});
      } else {
        setAuthModal(null);
        navigateTo('/dashboard');
      }
    } catch (err) {
      const msg = translateFirebaseAuthError(err);
      if (msg) setAuthError(msg);
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleStartCheckoutCardPayment = async () => {
    if (!checkoutOrder || cardPayBusy) return;
    setCardPayError('');
    setCardPayBusy(true);
    try {
      const res = await startMainSiteCardPayment({
        invoiceNumber: checkoutOrder.invoiceNumber,
        tenantId: checkoutOrder.tenantId,
        tenantName: checkoutOrder.businessName,
        planId: checkoutOrder.planId,
        planName: checkoutOrder.planName,
        months: checkoutOrder.months,
        amountTRY: checkoutOrder.amountTRY,
        amountUSD: checkoutOrder.totalUSD,
        currency,
        addons: checkoutOrder.addons,
      });
      if (res.ok && res.paymentUrl) {
        const parsed = new URL(res.paymentUrl);
        if (parsed.protocol === 'https:') {
          window.location.assign(parsed.toString());
          return;
        }
      }
      setCardPayError(
        res.error || 'تعذّر بدء الدفع بالبطاقة عبر المتجر الرئيسي حالياً. يمكنك المتابعة عبر واتساب.'
      );
    } catch {
      setCardPayError('تعذّر الاتصال ببوابة الدفع بالبطاقة حالياً. يمكنك المتابعة عبر واتساب.');
    } finally {
      setCardPayBusy(false);
    }
  };

  return (
    <div dir={isLTR ? 'ltr' : 'rtl'} className="min-h-screen bg-white text-[#15193d] flex flex-col overflow-x-clip">
      {/* Seamless Transparent-to-White Top Bar Contract */}
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-all duration-200 ${
          isScrolled
            ? 'bg-white/95 backdrop-blur-md shadow-xs border-b border-slate-200/80'
            : 'bg-transparent border-b border-transparent'
        }`}
      >
        <div className="max-w-6xl mx-auto px-6 h-[72px] flex items-center justify-between gap-8">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('/');
            }}
            className="flex items-center gap-2 shrink-0 group"
          >
            <BrandEmblem inverted={!isScrolled} />
            <span
              className={`text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0 transition-colors ${
                isScrolled ? 'text-[#1e2268]' : 'text-white'
              }`}
            >
              {state.settings.platformName}
            </span>
          </a>

          <nav
            className={`hidden lg:flex items-center gap-7 text-sm font-bold transition-colors ${
              isScrolled ? 'text-slate-600' : 'text-white/95'
            }`}
          >
            <a
              href="#features"
              className={`transition-colors whitespace-nowrap shrink-0 ${
                isScrolled ? 'hover:text-[#f15a29]' : 'hover:text-[#ffe8cc]'
              }`}
            >
              {tr('المزايا', 'Özellikler', 'Features')}
            </a>
            <a
              href="#preview"
              className={`transition-colors whitespace-nowrap shrink-0 ${
                isScrolled ? 'hover:text-[#f15a29]' : 'hover:text-[#ffe8cc]'
              }`}
            >
              {tr('مشاريعنا', 'Projelerimiz', 'Projects')}
            </a>
            <a
              href="#custom-design"
              className={`transition-colors whitespace-nowrap shrink-0 ${
                isScrolled ? 'hover:text-[#f15a29]' : 'hover:text-[#ffe8cc]'
              }`}
            >
              {tr('تصميم خاص', 'Özel Tasarım', 'Custom Design')}
            </a>
            <a
              href="#pricing"
              className={`transition-colors whitespace-nowrap shrink-0 ${
                isScrolled ? 'hover:text-[#f15a29]' : 'hover:text-[#ffe8cc]'
              }`}
            >
              {tr('الباقات', 'Paketler', 'Pricing')}
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <LanguageDropdown
              value={lang}
              onChange={handleLangChange}
              variant={isScrolled ? 'light' : 'glass'}
              ariaLabel={tr('اللغة', 'Dil', 'Language')}
            />

            {session ? (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleContinueToRole}
                  className={`px-4 sm:px-5 py-2 text-xs sm:text-sm font-bold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isScrolled
                      ? 'text-white bg-[#f15a29] hover:bg-[#d94819]'
                      : 'text-white border-2 border-white/90 hover:bg-white hover:text-[#d94819]'
                  }`}
                >
                  {tr('لوحة التحكم', 'Paneli Aç', 'Dashboard')}
                </button>
                {onLogout && (
                  <button
                    type="button"
                    onClick={() => void onLogout()}
                    title={tr('تسجيل الخروج', 'Çıkış Yap', 'Sign Out')}
                    aria-label={tr('تسجيل الخروج', 'Çıkış Yap', 'Sign Out')}
                    className={`px-3 py-2 text-xs sm:text-sm font-bold rounded-full transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
                      isScrolled
                        ? 'text-slate-600 bg-slate-100 hover:bg-rose-50 hover:text-rose-600'
                        : 'text-white bg-white/15 hover:bg-white/25 border border-white/30'
                    }`}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{tr('خروج', 'Çıkış', 'Sign Out')}</span>
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthError('');
                  setAuthModal('login');
                }}
                className={`px-5 py-2 text-xs sm:text-sm font-bold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isScrolled
                    ? 'text-white bg-[#f15a29] hover:bg-[#d94819]'
                    : 'text-white border-2 border-white/90 hover:bg-white hover:text-[#d94819]'
                }`}
              >
                {tr('تسجيل الدخول', 'Giriş Yap', 'Sign In')}
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        {/* Seamless Warm Coral-Orange Hero Section with Vector Infographic */}
        <section
          className="relative overflow-hidden text-white pt-[72px]"
          style={{
            background: 'linear-gradient(135deg, #e8522d 0%, #f16734 54%, #f7863d 100%)',
          }}
        >
          {/* Subtle Drifting Translucent Geometric Shapes */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -end-20 w-[440px] h-[440px] rounded-full bg-white/10 sp-shape-drift"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-10 -start-24 w-[340px] h-[340px] rounded-full bg-[#ff512f]/20 sp-shape-drift-slow"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/3 start-[42%] w-24 h-24 rounded-full border-4 border-white/15 sp-shape-drift"
          />

          <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-16 sm:pt-12 sm:pb-24 lg:pt-16 lg:pb-28 grid lg:grid-cols-12 gap-7 sm:gap-10 lg:gap-8 items-center relative z-10">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-4 sm:space-y-6 tpl-fade-up">
              <p className="text-[11px] sm:text-sm font-bold text-white/95">
                {tr(
                  'مصمّم للشركات والعيادات والمتاجر العربية والتركية',
                  'Arap ve Türk Hizmet İşletmeleri İçin Tasarlandı',
                  'Built for Service Businesses Across MENA & Turkey'
                )}
              </p>

              <h1
                className="font-extrabold text-white leading-[1.16] tracking-tight"
                style={{ fontSize: 'clamp(1.95rem, 4.1vw, 3.6rem)', textWrap: 'balance' }}
              >
                {tr(
                  'مواقع يحجز منها عملاؤك فعلاً',
                  'Müşterilerinizin gerçekten randevu aldığı siteler',
                  'Websites your customers actually book on'
                )}
              </h1>

              <p className="text-sm sm:text-[17px] text-white/92 leading-relaxed max-w-xl">
                {tr(
                  '99% من عملائك متصلون بالإنترنت ويبحثون من هواتفهم قبل أن يخطوا بابك. نحوّل هذه الزيارات إلى عملاء وحجوزات حقيقية بموقع سريع بـ 3 لغات ولوحة تحكم كاملة أو تصميم خاص من الصفر.',
                  'Müşterilerinizin %99’u internette ve karar vermeden önce telefonundan arıyor. Bu trafiği 3 dilli hızlı siteniz, kolay yönetim paneliniz veya özel tasarımınızla gerçek müşterilere dönüştürüyoruz.',
                  '99% of your customers are online checking their phones before visiting. Turn that traffic into real bookings with a fast 3-language site, live dashboard, or bespoke custom build.'
                )}
              </p>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3.5 pt-1 sm:pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setCheckoutOrder(null);
                    setRegMode(trialEnabled ? 'free_trial' : 'paid');
                    setAuthError('');
                    setAuthModal('register');
                  }}
                  className="px-3 py-3 sm:px-7 sm:py-3.5 text-xs sm:text-sm font-extrabold text-[#d94318] bg-white hover:bg-[#fff6ef] rounded-full transition-all hover:-translate-y-0.5 inline-flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap shadow-lg shadow-[#8f290e]/20 cursor-pointer"
                >
                  <span className="sm:hidden">
                    {tr('ابدأ موقعك الآن', 'Hemen Başla', 'Start Your Site')}
                  </span>
                  <span className="hidden sm:inline">
                    {trialEnabled
                      ? tr(
                          `ابدأ موقعك الآن (${trialDays} أيام مجاناً)`,
                          `Sitenizi Başlatın (${trialDays} Gün Ücretsiz)`,
                          `Start Your Site (${trialDays} Days Free)`
                        )
                      : tr(
                          'ابدأ موقعك الآن',
                          'Sitenizi Şimdi Başlatın',
                          'Start Your Site Now'
                        )}
                  </span>
                  <ForwardArrow aria-hidden="true" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                </button>

                <a
                  href="#preview"
                  className="px-3 py-3 sm:px-6 sm:py-3.5 text-xs sm:text-sm font-bold text-white bg-white/10 hover:bg-white/20 border-2 border-white/75 rounded-full transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <span className="sm:hidden">{tr('شاهد مشاريعنا', 'Projelerimiz', 'Live Projects')}</span>
                  <span className="hidden sm:inline">{tr('شاهد مشاريعنا الحية', 'Canlı Projeleri İncele', 'See Live Projects')}</span>
                </a>
              </div>

              <div className="pt-1 sm:pt-3 flex flex-wrap items-center gap-x-3 sm:gap-x-4 gap-y-1 text-[11px] sm:text-xs font-semibold text-white/90">
                <span>{tr('متجاوب مع الجوال أولاً', 'Önce Mobil Deneyim', 'Mobile-First RTL & LTR')}</span>
                <span aria-hidden="true">·</span>
                <span>{tr('لوحة تحكم وتعديل ذاتي', 'Canlı Yönetim Paneli', 'Self-Managed Dashboard')}</span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="hidden sm:inline">{tr('دومين خاص وكود QR بـ 3 لغات', 'Özel Domain, QR & 3 Dil', 'Custom Domain, QR & 3 Languages')}</span>
              </div>
            </div>

            <div className="lg:col-span-6 relative tpl-fade-up-1">
              <div className="sp-hero-float relative mx-auto max-w-[560px]">
                <img
                  src={heroInfographicImg}
                  alt={tr('رسم توضيحي للوحة تحكم ومواقع تفاعلية متجاوبة', 'İnteraktif web sitesi ve yönetim paneli illüstrasyonu', 'Interactive website analytics and booking illustration')}
                  width={1200}
                  height={896}
                  fetchPriority="high"
                  decoding="sync"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="w-full h-auto object-contain sp-hero-mask select-none pointer-events-none"
                />
              </div>
            </div>
          </div>

          {/* Soft Curved White Wave Transition */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 -bottom-px h-14 bg-white"
            style={{ clipPath: 'ellipse(62% 100% at 50% 100%)' }}
          />
        </section>

        {/* 5-Step Workflow Strip — Cohesive Brand Palette & Balanced Grid */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
          <div className="grid grid-cols-2 sm:grid-cols-6 lg:grid-cols-5 gap-3 sm:gap-4">
            {[
              {
                num: '01',
                title: tr('نكتشف نشاطك', 'Keşfederiz', 'Discover'),
                desc: tr(
                  'نفهم خدماتك وموقعك وأسلوب تواصلك مع عملائك لنبني موقعاً يشبه عملك الحقيقي.',
                  'Hizmetlerinizi ve müşteri akışınızı anlayarak işletmenize uygun yapıyı kurarız.',
                  'We shape the site around your real services, location, and how customers reach you.'
                ),
                accent: false,
                icon: <Globe aria-hidden="true" className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />,
              },
              {
                num: '02',
                title: tr('نخصّص الهوية', 'Kişiselleştiririz', 'Personalize'),
                desc: tr(
                  'صورك الحقيقية، ألوان علامتك التجارية، خدماتك وأسعارك — بدون تكرار ممل.',
                  'Gerçek fotoğraflarınız, marka renkleriniz, hizmet ve fiyatlarınızla özgün vitrin.',
                  'Real photos, your colors, your services, and your prices — tailored to your brand.'
                ),
                accent: true,
                icon: <Palette aria-hidden="true" className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />,
              },
              {
                num: '03',
                title: tr('3 لغات أصلية', 'Çoklu Dil', 'Multilingual'),
                desc: tr(
                  'العربية أولاً مع تبديل فوري للتركية والإنجليزية واتجاه RTL/LTR متقن تماماً.',
                  'Arapça, Türkçe ve İngilizce arasında RTL/LTR uyumlu kusursuz geçiş.',
                  'Arabic-first with instant Turkish and English toggle — fonts and spacing flip cleanly.'
                ),
                accent: false,
                icon: <ShieldCheck aria-hidden="true" className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />,
              },
              {
                num: '04',
                title: tr('لوحة تحكم كاملة', 'Yönetim Paneli', 'Full Control'),
                desc: tr(
                  'عدّل نصوصك وصورك وخدماتك واستقبل الحجوزات بنفسك في ثوانٍ بدون انتظار مطوّر.',
                  'Metin, görsel, hizmet ve randevuları yazılımcı beklemeden panelden anında güncelleyin.',
                  'Update copy, photos, services, and incoming bookings yourself from one clean dashboard.'
                ),
                accent: true,
                icon: <Calendar aria-hidden="true" className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />,
              },
              {
                num: '05',
                title: tr('إطلاق ومشاركة', 'Hızlı Yayın', 'Ship & Share'),
                desc: tr(
                  'رابط مباشر وكود QR جاهز للطباعة أو ربط دومينك الرسمي .com خلال دقائق.',
                  'Baskıya hazır QR kod, özel link veya kendi .com alan adınızla anında yayında.',
                  'A fast link, print-ready QR code, or your own .com domain live in minutes.'
                ),
                accent: false,
                icon: <QrCode aria-hidden="true" className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />,
              },
            ].map((step, i) => (
              <ScrollReveal
                key={step.num}
                direction="up"
                delay={i * 50}
                className={
                  i < 3
                    ? 'sm:col-span-2 lg:col-span-1'
                    : i === 3
                    ? 'sm:col-span-3 lg:col-span-1'
                    : 'col-span-2 sm:col-span-3 lg:col-span-1'
                }
              >
                <div className="h-full bg-white border border-slate-200/80 hover:border-[#f15a29]/45 rounded-2xl p-4 sm:p-5 space-y-2.5 sm:space-y-3 transition-colors duration-200">
                  <div className="flex items-center justify-between">
                    <span
                      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center ${
                        step.accent
                          ? 'bg-[#fff2eb] text-[#e0481e]'
                          : 'bg-[#f1f3fa] text-[#1e2268]'
                      }`}
                    >
                      {step.icon}
                    </span>
                    <span className="text-[11px] sm:text-xs font-mono-num font-bold text-slate-400 tabular-nums">
                      {step.num}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-[15px] font-extrabold text-[#1e2268]">{step.title}</h3>
                  <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed line-clamp-2 sm:line-clamp-none">{step.desc}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </section>

        {/* Live Projects Showcase — Master-managed «بعض أعمالنا» synced 1-to-1 with unique templates */}
        <section id="preview" className="bg-[#fff9f5] border-y border-orange-100/80 py-12 sm:py-20">
          {(() => {
            const allShowcaseItems = getLandingShowcaseItems(state);
            const filteredItems =
              projectFilter === 'all'
                ? allShowcaseItems
                : allShowcaseItems.filter((item) => item.bucket === projectFilter);

            const countByBucket = (bucket: typeof projectFilter) =>
              bucket === 'all'
                ? allShowcaseItems.length
                : allShowcaseItems.filter((item) => item.bucket === bucket).length;

            const visibleTotal = filteredItems.length;

            const filterItems: Array<{ id: typeof projectFilter; label: string }> = [
              { id: 'all', label: tr('الكل', 'Tümü', 'All') },
              { id: 'medical', label: tr('عيادات وطب', 'Klinikler & Tıp', 'Clinics & Medical') },
              { id: 'beauty', label: tr('تجميل وصالونات', 'Güzellik & Salon', 'Beauty & Salons') },
              { id: 'food', label: tr('مطاعم وكافيهات', 'Restoran & Kafe', 'Dining & Cafes') },
              { id: 'business', label: tr('شركات ومتاجر', 'Kurumsal & Mağaza', 'Business & Stores') },
              { id: 'logistics', label: tr('شحن وخدمات', 'Lojistik & Hizmet', 'Logistics & Services') },
              { id: 'realestate', label: tr('عقارات ومعمار', 'Emlak & Mimarlık', 'Real Estate & Arch') },
            ];

            return (
              <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-5 sm:space-y-8">
                <ScrollReveal direction="up">
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-2 sm:gap-4">
                    <div className="space-y-1.5 sm:space-y-2 max-w-2xl">
                      <h2
                        className="text-xl sm:text-3xl font-extrabold text-[#1e2268]"
                        style={{ textWrap: 'balance' }}
                      >
                        {tr(
                          'استعرض بعض أعمالنا ومشاريعنا مباشرة',
                          'Bazı Çalışmalarımızı ve Projelerimizi Canlı İnceleyin',
                          'Explore Our Projects & Work Live'
                        )}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600">
                        {tr(
                          'اضغط على أي مشروع لفتحه ومعاينته مباشرة في نافذة جديدة.',
                          'Herhangi bir projeye dokunarak yeni sekmede canlı inceleyin.',
                          'Tap any project to open and explore it live in a new tab.'
                        )}
                      </p>
                    </div>

                    <div className="text-xs font-bold text-[#f15a29] whitespace-nowrap shrink-0 tabular-nums">
                      {projectFilter === 'all'
                        ? tr(
                            `مشاريعنا وأعمالنا · ${visibleTotal} مشروعاً`,
                            `Projelerimiz · ${visibleTotal} Proje`,
                            `Our Projects · ${visibleTotal} Live`
                          )
                        : tr(
                            `عرض ${visibleTotal} من ${allShowcaseItems.length} مشروعاً`,
                            `${allShowcaseItems.length} projeden ${visibleTotal} tanesi`,
                            `Showing ${visibleTotal} of ${allShowcaseItems.length} projects`
                          )}
                    </div>
                  </div>
                </ScrollReveal>

                {/* Interactive Specialty Category Filter Bar */}
                <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-1 border-b border-orange-100/90">
                  {filterItems.map((item) => {
                    const active = projectFilter === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setProjectFilter(item.id)}
                        className={`px-3 py-2 sm:px-4 sm:py-2.5 text-[11px] sm:text-xs font-bold whitespace-nowrap border-b-2 transition-all cursor-pointer flex items-center gap-1 sm:gap-1.5 ${
                          active
                            ? 'border-[#f15a29] text-[#1e2268] bg-white rounded-t-xl shadow-xs'
                            : 'border-transparent text-slate-500 hover:text-[#1e2268] hover:bg-orange-50/60 rounded-t-xl'
                        }`}
                      >
                        <span>{item.label}</span>
                        <span
                          className={`font-mono-num tabular-nums text-[10px] sm:text-[11px] ${
                            active ? 'text-[#f15a29]' : 'text-slate-400'
                          }`}
                        >
                          ({countByBucket(item.id)})
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div key={projectFilter} className="sp-tab-enter grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
                  {filteredItems.map((item, idx) => {
                    const cardName =
                      lang === 'tr' ? item.nameTR : lang === 'en' ? item.nameEN : item.nameAR;
                    const cardDesc =
                      lang === 'tr' ? item.descTR : lang === 'en' ? item.descEN : item.descAR;
                    const cleanCategoryLabel =
                      lang === 'tr'
                        ? item.categoryLabelTR
                        : lang === 'en'
                        ? item.categoryLabelEN
                        : item.categoryLabelAR;

                    return (
                      <div
                        key={item.key}
                        className="h-full tpl-card-lift border border-slate-200/80 hover:border-[#f15a29]/55 rounded-2xl overflow-hidden bg-white flex flex-col justify-between hover:shadow-lg hover:shadow-slate-900/5"
                      >
                        <a
                          href={buildBookingUrl(item.slug)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block group"
                        >
                          <LiveSiteThumbnail
                            tenant={item.previewTenant}
                            state={state}
                            aspectClass="aspect-[16/10]"
                            eager={idx < 6}
                            className="border-b border-slate-200/70"
                          />
                          <div className="p-2.5 sm:p-5 space-y-1 sm:space-y-2">
                            <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px]">
                              <span className="text-[#e0481e] font-bold truncate">
                                {cleanCategoryLabel}
                              </span>
                              <span className="hidden sm:inline text-slate-500 font-mono-num shrink-0">
                                <bdi dir="ltr">{item.langBadge}</bdi>
                              </span>
                            </div>
                            <h3 className="text-xs sm:text-base font-extrabold text-[#1e2268] group-hover:text-[#f15a29] transition-colors leading-snug line-clamp-1 sm:line-clamp-2">
                              {cardName}
                            </h3>
                            <p className="hidden sm:block text-xs text-slate-600 line-clamp-2 leading-relaxed">
                              {cardDesc}
                            </p>
                          </div>
                        </a>

                        <div className="px-2.5 py-2 sm:px-5 sm:py-3.5 border-t border-slate-100 bg-[#fcfcfd] flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setRegTemplateId(item.templateId);
                              setRegCategory(item.category);
                              setCheckoutOrder(null);
                              setRegMode(trialEnabled ? 'free_trial' : 'paid');
                              setAuthError('');
                              setAuthModal('register');
                            }}
                            className="text-[10px] sm:text-xs font-bold text-slate-700 hover:text-[#f15a29] transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <span className="sm:hidden">{tr('ابدأ به', 'Başla', 'Use')}</span>
                            <span className="hidden sm:inline">{tr('ابدأ بهذا التصميم', 'Bu Tasarımla Başla', 'Use This Design')}</span>
                          </button>
                          <a
                            href={buildBookingUrl(item.slug)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] sm:text-xs font-extrabold text-[#1e2268] hover:text-[#f15a29] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                          >
                            <span className="sm:hidden">{tr('معاينة', 'Aç', 'View')}</span>
                            <span className="hidden sm:inline">{tr('معاينة حية', 'Canlı Önizleme', 'Live Preview')}</span>
                            <ExternalLink aria-hidden="true" className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </section>

        {/* Market Proof + Animated Counters & Vector Growth Infographic (#why-us) */}
        <section id="why-us" className="bg-white py-12 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8 sm:space-y-14">
            <div className="grid lg:grid-cols-12 gap-12 items-center">
              <ScrollReveal direction={isLTR ? 'left' : 'right'} className="lg:col-span-6">
                <div className="sp-hero-float max-w-[500px] mx-auto">
                  <img
                    src={whyGrowthInfographicImg}
                    alt={tr('رسم توضيحي لنمو العملاء والبحث المحلي عبر الهاتف', 'Mobil trafik ve büyüme infografiği', 'Mobile traffic and local search growth infographic')}
                    width={1200}
                    height={896}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className="w-full h-auto object-contain select-none"
                  />
                </div>
              </ScrollReveal>

              <ScrollReveal direction={isLTR ? 'right' : 'left'} className="lg:col-span-6 space-y-5">
                <p className="text-xs font-bold text-[#f15a29]">
                  {tr('السوق بالأرقام ولماذا تختارنا', 'Rakamlarla Pazar', 'The Market, In Numbers')}
                </p>
                <h2
                  className="text-2xl sm:text-3xl font-extrabold text-[#1e2268] leading-tight"
                  style={{ textWrap: 'balance' }}
                >
                  {tr(
                    'عملاؤك على الإنترنت اليوم — لا تدع مشروعك يكتفي بصفحة تواصل عابرة',
                    'Müşterileriniz Zaten Çevrimiçi — İşletmeniz de Öyle Olmalı',
                    'If Your Customers Are Already Online, Your Business Should Be Too'
                  )}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  {tr(
                    '76% من العملاء يبحثون على جوجل قبل زيارة أي متجر أو عيادة. نحوّل بروشورك وعنوانك إلى موقع سريع ومتكامل يفتخر بمشاركته، مع لوحة تحكم سهلة تعدّل منها كل شيء وتستقبل عملاءك مباشرة.',
                    'Yerel müşterilerin %76’sı bir işletmeyi ziyaret etmeden önce Google’da arama yapıyor. İşletmenizi; kolayca yönetebildiğiniz, hızlı açılan ve güven veren bir web sitesine dönüştürüyoruz.',
                    '76% of locals search Google before stepping into a shop. We turn your business into a fast, trustworthy website you can actually be proud to share—and update anytime from your own dashboard.'
                  )}
                </p>
                <ul className="grid sm:grid-cols-2 gap-3 pt-1 text-sm text-slate-700">
                  {[
                    tr('العربية أولاً مع التركية والإنجليزية', 'Arapça, Türkçe ve İngilizce hazır', 'Arabic-first with TR & EN built in'),
                    tr('موقع حي جاهز للمشاركة، لا مجرد ملفات عرض', 'Sadece tasarım değil, çalışan canlı site', 'Shipped live, never just a slideshow'),
                    tr('مصمّم للهاتف وسرعة التصفح باليد', 'Önce mobil deneyim için optimize', 'Built for thumbs & fast 4G loading'),
                    tr('لوحة تحكم كاملة دون الحاجة لمطوّر', 'Yazılımcısız tam kontrol paneli', 'Self-managed dashboard, zero coding'),
                  ].map((point, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#f15a29] shrink-0 mt-1" />
                      <span className="leading-snug">{point}</span>
                    </li>
                  ))}
                </ul>
              </ScrollReveal>
            </div>

            {/* Animated KPI Bars Row */}
            <ScrollReveal direction="up">
              <div className="bg-[#fffaf6] border border-slate-200/80 rounded-2xl p-5 sm:p-8 grid md:grid-cols-2 gap-x-10 gap-y-5 sm:gap-y-6">
                {[
                  {
                    label: tr('انتشار الإنترنت في السوق الخليجي (DataReportal 2026)', 'İnternet penetrasyon oranı (DataReportal 2026)', 'Internet penetration (DataReportal 2026)'),
                    value: 99,
                    bar: 'from-[#f15a29] to-[#ff8547]',
                  },
                  {
                    label: tr('نسبة زيارات الويب من الهواتف المحمولة في المنطقة', 'Mobil cihazlardan gelen web trafiği payı', 'Share of MENA web traffic from mobile'),
                    value: 85,
                    bar: 'from-[#1e2268] to-[#3940a8]',
                  },
                  {
                    label: tr('عمليات البحث المحلي التي تنتهي بزيارة خلال 24 ساعة', '24 saat içinde ziyarete dönüşen yerel aramalar', 'Local searches turning into a visit within 24h'),
                    value: 78,
                    bar: 'from-[#1e2268] to-[#3940a8]',
                  },
                  {
                    label: tr('بحث المستخدمين على جوجل قبل زيارة أي نشاط تجاري', 'Ziyaret öncesi Google’da arama yapan müşteriler', 'Shoppers checking Google before visiting a shop'),
                    value: 76,
                    bar: 'from-[#f15a29] to-[#ff8547]',
                  },
                ].map((metric, idx) => (
                  <div key={idx} className="space-y-2.5">
                    <div className="flex items-center justify-between gap-4 text-xs sm:text-sm font-bold">
                      <span className="text-[#1e2268]">{metric.label}</span>
                      <AnimatedCounter
                        target={metric.value}
                        suffix="%"
                        className="text-[#e0481e] text-base font-extrabold font-mono-num tabular-nums shrink-0"
                      />
                    </div>
                    <AnimatedProgressBar
                      percent={metric.value}
                      gradientClass={metric.bar}
                      isLTR={isLTR}
                      delay={idx * 80}
                    />
                  </div>
                ))}
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* Core Capabilities Bento (4 concise services — no bloat) */}
        <section id="features" className="bg-[#f8f9fc] border-y border-slate-200/70 py-12 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-7 sm:space-y-12">
            <ScrollReveal direction="up">
              <div className="grid lg:grid-cols-12 gap-6 items-end">
                <div className="lg:col-span-7 space-y-2">
                  <p className="text-xs font-bold text-[#f15a29]">
                    {tr('ما الذي نبنيه لك فعلاً', 'Gerçek Hizmetlerimiz', 'What We Actually Build')}
                  </p>
                  <h2
                    className="text-2xl sm:text-3xl font-extrabold text-[#1e2268] leading-tight"
                    style={{ textWrap: 'balance' }}
                  >
                    {tr(
                      'أربع قدرات أساسية دون تعقيد أو حشو',
                      'Dört Temel Hizmet. Karmaşa Yok.',
                      'Four Core Capabilities. No Bloat.'
                    )}
                  </h2>
                </div>
                <div className="lg:col-span-5">
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {tr(
                      'كل ما تحتاجه لتقديم مشروعك بأعلى مستوى وتحويل الزائر إلى عميل متواصل — في منصة واحدة سهلة وواضحة.',
                      'İşletmenizi en iyi şekilde sunmak ve ziyaretçiyi müşteriye dönüştürmek için ihtiyacınız olan her şey tek platformda.',
                      'Everything needed to present your business cleanly and turn visitors into booked clients — in one platform.'
                    )}
                  </p>
                </div>
              </div>
            </ScrollReveal>

            <div className="grid md:grid-cols-12 gap-6 items-stretch">
              <ScrollReveal direction="up" delay={0} className="md:col-span-7">
                <div className="h-full bg-white border border-slate-200/80 rounded-2xl overflow-hidden flex flex-col justify-between transition-colors hover:border-[#f15a29]/45">
                  <div className="p-6 sm:p-8 space-y-3">
                    <div className="flex items-center justify-between text-xs font-bold text-[#e0481e]">
                      <span>01. {tr('مواقع جاهزة بلوحة تحكم متكاملة', 'Yönetim Panelli Hazır Siteler', 'Ready Sites With Full Dashboard')}</span>
                      <Palette aria-hidden="true" className="w-4 h-4 text-[#e0481e]" />
                    </div>
                    <h3 className="text-xl font-extrabold text-[#1e2268]">
                      {tr(
                        'صور أعمالك، قائمة خدماتك، وأزرار التواصل المباشر في واجهة سريعة',
                        'Çalışmalarınız, Hizmet Listeniz ve İletişim Kanallarınız Tek Arayüzde',
                        'Your Gallery, Services & Direct Contact in a Fast Interface'
                      )}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {tr(
                        'مشاريع وتصاميم مخصصة للشركات، المتاجر، العيادات، الصالونات، المطاعم، والمكاتب الهندسية — جاهزة باللغات العربية والتركية والإنجليزية مع محرر مرئي مباشر.',
                        'Şirketler, mağazalar, klinikler, salonlar ve restoranlar için 3 dilli ve canlı görsel editörlü tasarımlar.',
                        'Tailored designs for companies, stores, clinics, salons, cafes, and offices with a live 3-language visual editor.'
                      )}
                    </p>
                  </div>
                  <div className="aspect-[16/9] w-full bg-slate-50 border-t border-slate-100 overflow-hidden group">
                    <img
                      src={readySitesShowcaseImg}
                      alt={tr('نماذج واجهات مشاريعنا وأعمالنا لمجالات متعددة', 'Farklı sektörler için projelerimiz', 'Multi-industry projects showcase')}
                      width={1200}
                      height={896}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                </div>
              </ScrollReveal>

              <div className="md:col-span-5 flex flex-col gap-5">
                <ScrollReveal direction="up" delay={60} className="flex-1">
                  <div className="h-full bg-white border border-slate-200/80 hover:border-[#f15a29]/45 rounded-2xl p-6 space-y-2.5 transition-colors">
                    <div className="flex items-center justify-between text-xs font-bold text-[#1e2268]">
                      <span>02. {tr('تقييمات العملاء بالنجوم', 'Yıldızlı Yorumlar', 'Star Reviews & Trust')}</span>
                      <Star aria-hidden="true" className="w-4 h-4 text-[#e0481e]" />
                    </div>
                    <h3 className="text-lg font-extrabold text-[#1e2268]">
                      {tr('آراء حقيقية تحسم قرار الزائر', 'Güven Veren Gerçek Yorumlar', 'Authentic Proof That Converts')}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {tr(
                        'اعرض تقييمات وشهادات عملائك بالنجوم داخل موقعك لتختصر مرحلة التردد وتزيد الثقة فوراً.',
                        'Memnun müşterilerinizin yorumlarını sitenizde sergileyerek güveni ve dönüşümü artırın.',
                        'Showcase real client testimonials and star ratings directly on your site to build immediate confidence.'
                      )}
                    </p>
                  </div>
                </ScrollReveal>

                <ScrollReveal direction="up" delay={120} className="flex-1">
                  <div className="h-full bg-white border border-slate-200/80 hover:border-[#f15a29]/45 rounded-2xl p-6 space-y-2.5 transition-colors">
                    <div className="flex items-center justify-between text-xs font-bold text-[#1e2268]">
                      <span>03. {tr('دومين خاص وكود QR', 'Özel Domain & QR Kod', 'Custom Domain & QR')}</span>
                      <QrCode aria-hidden="true" className="w-4 h-4 text-[#1e2268]" />
                    </div>
                    <h3 className="text-lg font-extrabold text-[#1e2268]">
                      {tr('مشاركة فورية وظهور في جوجل SEO', 'Kartvizitte, Sosyal Medyada & Google’da', 'Ready for Cards, Bio & Google')}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {tr(
                        'رابط مباشر وكود QR جاهز للطباعة مع إمكانية ربط نطاقك الرسمي .com وتهيئة الظهور في البحث المحلي.',
                        'Baskıya hazır QR kod, hızlı link ve Google yerel arama uyumlu özel alan adı kurulumu.',
                        'Instant link and printable QR plus custom .com domain setup tuned for local Google visibility.'
                      )}
                    </p>
                  </div>
                </ScrollReveal>

                <ScrollReveal direction="up" delay={180} className="flex-1">
                  <div className="h-full bg-white border border-slate-200/80 hover:border-[#f15a29]/45 rounded-2xl p-6 space-y-2.5 transition-colors">
                    <div className="flex items-center justify-between text-xs font-bold text-[#1e2268]">
                      <span>04. {tr('حجوزات وطلبات مرنة', 'Esnek Randevu Sistemi', 'Flexible Booking Flow')}</span>
                      <Calendar aria-hidden="true" className="w-4 h-4 text-[#e0481e]" />
                    </div>
                    <h3 className="text-lg font-extrabold text-[#1e2268]">
                      {tr('فعّل نظام المواعيد أو واتساب وقتما تحتاج', 'İstediğiniz An Randevu veya WhatsApp Ekleyin', 'Turn On Booking Anytime')}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {tr(
                        'ابدأ بموقع تعريفي نظيف، وأضف جدول مواعيد منظماً أو استقبال طلبات واتساب بنقرة واحدة من باقتك.',
                        'Sade bir tanıtım sitesiyle başlayın, gerektiğinde randevu veya WhatsApp modülünü tek tıkla açın.',
                        'Start clean and enable structured appointment scheduling or WhatsApp requests whenever you grow.'
                      )}
                    </p>
                  </div>
                </ScrollReveal>
              </div>
            </div>
          </div>
        </section>

        {/* Dedicated Custom Full Website Design Section (#custom-design) */}
        <section id="custom-design" className="bg-[#fff7f2] py-12 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-7 sm:gap-10 items-start">
            <ScrollReveal direction={isLTR ? 'left' : 'right'} className="lg:col-span-6 space-y-6">
              <div className="space-y-3">
                <p className="text-xs font-bold text-[#f15a29]">
                  {tr('خدمة التصميم الخاص الكامل · حسب الطلب', 'Özel Web Tasarım Hizmeti', 'Bespoke Studio Service')}
                </p>
                <h2
                  className="text-2xl sm:text-3xl font-extrabold text-[#1e2268] leading-tight"
                  style={{ textWrap: 'balance' }}
                >
                  {tr(
                    'موقع مبني لك فعلاً، وليس مجرد تصميم مكرّر',
                    'Size Özel Sıfırdan İnşa Edilen Tam Bir Web Sitesi',
                    'Shipped Around Your Brand, Not a Generic Layout'
                  )}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  {tr(
                    'إلى جانب مشاريعنا الجاهزة على المنصة، نصمّم ونبرمج لك موقعاً كاملاً مخصصاً لهوية شركتك وأقسامها الخاصة — صفحات متعددة، تهيئة SEO كاملة، ولوحة إدارة سهلة لتحدّث المحتوى بنفسك.',
                    'Hazır projelerimize ek olarak; markanıza özel çok sayfalı, SEO uyumlu ve kolay yönetilen özgün web sitesi geliştiriyoruz.',
                    'Alongside our ready platform sites, we design and build full custom multi-page websites tailored strictly to your brand, SEO goals, and workflow.'
                  )}
                </p>
              </div>

              <div className="w-full max-w-[520px] mx-auto sp-hero-float">
                <img
                  src={customStudioInfographicImg}
                  alt={tr('رسم توضيحي لاستوديو تصميم المواقع المخصصة', 'Özel web tasarım stüdyosu illüstrasyonu', 'Custom web design studio illustration')}
                  width={1200}
                  height={896}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="w-full h-auto object-contain sp-hero-mask select-none"
                />
              </div>

              <ul className="grid sm:grid-cols-2 gap-3 text-xs sm:text-sm text-slate-700 pt-1">
                {[
                  tr('تصميم واجهات فريد يعكس هوية علامتك', 'Markanıza özel UI/UX tasarım', 'Unique UI/UX built around your brand'),
                  tr('صفحات متعددة حسب طبيعة مشروعك', 'İhtiyacınıza özel çoklu sayfa', 'Multi-page structure tailored to you'),
                  tr('تهيئة كاملة لمحركات البحث والدومين الرسمي', 'Tam SEO & resmi domain kurulumu', 'Full SEO & custom domain launch'),
                  tr('لوحة إدارة سهلة للتعديل المستقبلي', 'Kolay içerik güncelleme paneli', 'Easy dashboard for ongoing updates'),
                ].map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 bg-white/80 border border-slate-200/80 rounded-xl p-3.5">
                    <Check aria-hidden="true" className="w-4 h-4 text-[#e0481e] shrink-0 mt-0.5" />
                    <span className="leading-snug">{item}</span>
                  </li>
                ))}
              </ul>
            </ScrollReveal>

            <ScrollReveal direction={isLTR ? 'right' : 'left'} delay={100} className="lg:col-span-6">
              <div className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 shadow-lg shadow-slate-900/5 space-y-5">
                <div className="space-y-1.5 border-b border-slate-100 pb-4">
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-[#e0481e]">
                    <PenTool aria-hidden="true" className="w-4 h-4" />
                    <span>{tr('اطلب استشارة وعرض سعر لموقع خاص', 'Özel Tasarım İçin Teklif Alın', 'Request a Custom Quote')}</span>
                  </div>
                  <h3 className="text-xl font-extrabold text-[#1e2268]">
                    {tr('أخبرنا عن مشروعك لنتواصل معك فوراً', 'Proje Detaylarınızı Paylaşın', 'Tell Us About Your Project')}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {tr(
                      'اكتب تفاصيل نشاطك وسيقوم فريق التصميم بمراجعتها وإرسال خطة التنفيذ والتكلفة المبدئية مباشرة عبر واتساب.',
                      'İşletme bilgilerinizi paylaşın; ekibimiz size özel plan ve teklifi WhatsApp üzerinden hızlıca iletsin.',
                      'Share your project details and our team will prepare a tailored plan and quote on WhatsApp.'
                    )}
                  </p>
                </div>

                {customReadyUrl ? (
                  <div className="space-y-4 py-2">
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                      <p className="text-sm font-extrabold text-emerald-800 flex items-center gap-2">
                        <Check className="w-4 h-4 shrink-0" />
                        <span>{tr('تم تجهيز تفاصيل طلب التصميم الخاص بنجاح', 'Özel tasarım talebiniz hazırlandı', 'Your custom design brief is ready')}</span>
                      </p>
                      <p className="text-xs text-emerald-900/80 leading-relaxed">
                        {tr(
                          `مشروع «${customBizName}» (${customSiteType}) جاهز للإرسال إلى فريق التصميم على واتساب.`,
                          `«${customBizName}» projesi tasarım ekibimize WhatsApp üzerinden gönderilmeye hazır.`,
                          `Your brief for «${customBizName}» is ready to send to our design team on WhatsApp.`
                        )}
                      </p>
                    </div>

                    <a
                      href={customReadyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{tr('إرسال الطلب الآن عبر واتساب', 'Talebi WhatsApp ile Gönder', 'Send Brief via WhatsApp Now')}</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>

                    <button
                      type="button"
                      onClick={() => setCustomReadyUrl('')}
                      className="w-full py-2.5 px-4 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold"
                    >
                      {tr('تعديل تفاصيل الطلب', 'Bilgileri Düzenle', 'Edit Request Details')}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handlePrepareCustomDesign} className="space-y-4">
                    {customError && (
                      <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                        {customError}
                      </div>
                    )}

                    <div>
                      <label htmlFor="custom-biz-name" className="block text-xs font-bold text-[#1e2268] mb-1.5">
                        {tr('اسم الشركة أو المشروع *', 'Şirket veya Proje Adı *', 'Company or Project Name *')}
                      </label>
                      <input
                        id="custom-biz-name"
                        type="text"
                        required
                        value={customBizName}
                        onChange={(e) => setCustomBizName(e.target.value)}
                        placeholder={tr('مثال: شركة آفاق للاستثمار العقاري', 'Örn: Afak Gayrimenkul Yatırım', 'e.g. Horizon Architecture Studio')}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200/90 text-[#1e2268] rounded-xl focus:outline-none focus:border-[#f15a29] focus:ring-2 focus:ring-[#f15a29]/15"
                      />
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3.5">
                      <div>
                        <label htmlFor="custom-site-type" className="block text-xs font-bold text-[#1e2268] mb-1.5">
                          {tr('نوع الموقع المطلوب', 'İstenen Site Türü', 'Website Type')}
                        </label>
                        <select
                          id="custom-site-type"
                          value={customSiteType}
                          onChange={(e) => setCustomSiteType(e.target.value)}
                          className="w-full px-3 py-2.5 text-xs sm:text-sm bg-white border border-slate-200/90 text-[#1e2268] rounded-xl focus:outline-none focus:border-[#f15a29] focus:ring-2 focus:ring-[#f15a29]/15"
                        >
                          <option value="موقع تعريفي متكامل لشركة أو مكتب">
                            {tr('موقع تعريفي متكامل لشركة أو مكتب', 'Kurumsal Şirket / Ofis Sitesi', 'Corporate / Agency Showcase')}
                          </option>
                          <option value="متجر أو كتالوج منتجات احترافي">
                            {tr('متجر أو كتالوج منتجات احترافي', 'Mağaza veya Ürün Kataloğu', 'Storefront / Product Catalog')}
                          </option>
                          <option value="موقع عيادة أو مركز طبي متكامل">
                            {tr('موقع عيادة أو مركز طبي متكامل', 'Klinik / Sağlık Merkezi Sitesi', 'Medical Clinic / Center')}
                          </option>
                          <option value="موقع مطعم أو شركة سياحة وضيافة">
                            {tr('موقع مطعم أو شركة سياحة وضيافة', 'Restoran / Turizm Sitesi', 'Hospitality / Restaurant')}
                          </option>
                          <option value="بورتفوليو أو موقع شخصي مخصص">
                            {tr('بورتفوليو أو موقع شخصي مخصص', 'Kişisel Portfolyo Sitesi', 'Personal Portfolio')}
                          </option>
                        </select>
                      </div>

                      <div>
                        <label htmlFor="custom-phone" className="block text-xs font-bold text-[#1e2268] mb-1.5">
                          {tr('رقم الواتساب للتواصل *', 'WhatsApp İletişim Numarası *', 'WhatsApp Number *')}
                        </label>
                        <input
                          id="custom-phone"
                          type="tel"
                          required
                          dir="ltr"
                          value={customPhone}
                          onChange={(e) => setCustomPhone(e.target.value)}
                          placeholder="+90 5XX XXX XX XX"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200/90 text-[#1e2268] rounded-xl focus:outline-none focus:border-[#f15a29] focus:ring-2 focus:ring-[#f15a29]/15 text-start font-mono-num"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="custom-notes" className="block text-xs font-bold text-[#1e2268] mb-1.5">
                        {tr('وصف مختصر للأقسام أو المزايا المطلوبة', 'İstediğiniz Bölümler ve Notlar', 'Required Sections or Notes')}
                      </label>
                      <textarea
                        id="custom-notes"
                        rows={3}
                        value={customNotes}
                        onChange={(e) => setCustomNotes(e.target.value)}
                        placeholder={tr(
                          'مثال: أريد موقعاً بصفحة رئيسية ومعرض مشاريع وصفحة تواصل بـ 3 لغات مع دومين .com...',
                          'Örn: 3 dilli kurumsal site, proje galerisi ve .com alan adı kurulumu istiyorum...',
                          'e.g. Multi-language corporate site with project gallery, contact form & .com domain...'
                        )}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200/90 text-[#1e2268] rounded-xl focus:outline-none focus:border-[#f15a29] focus:ring-2 focus:ring-[#f15a29]/15 resize-none"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3.5 px-5 bg-[#f15a29] hover:bg-[#d94819] text-white font-extrabold text-sm rounded-full transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <MessageCircle aria-hidden="true" className="w-4 h-4" />
                      <span>{tr('تجهيز طلب التصميم الخاص عبر واتساب', 'Özel Tasarım Talebi Oluştur', 'Prepare Custom Design Request')}</span>
                    </button>
                  </form>
                )}
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-t border-slate-200/70 bg-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-7 sm:space-y-10">
            <ScrollReveal direction="up">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-bold text-[#f15a29]">
                  {tr('خطوات الانطلاق', 'Nasıl Başlarsınız?', 'How It Works')}
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1e2268]">
                  {tr('كيف تمتلك موقعك خلال دقائق؟', 'Sitenizi Dakikalar İçinde Nasıl Açarsınız?', 'Launch Your Website in 3 Simple Steps')}
                </h2>
              </div>
            </ScrollReveal>

            <div className="grid md:grid-cols-3 gap-8 border-t border-slate-100 pt-8">
              {[
                {
                  num: '01',
                  title: tr('اختر تصميماً جاهزاً أو اطلب موقعاً خاصاً', 'Hazır Tasarım Seçin veya Özel Site İsteyin', 'Pick a Design or Request Custom Build'),
                  desc: trialEnabled
                    ? tr(
                        `أنشئ حساب نشاطك واختر التصميم المناسب لتخصصك بتجربة مجانية ${trialDays} أيام، أو أرسل طلب تصميم خاص لفريقنا.`,
                        `${trialDays} günlük ücretsiz denemeyle sektörünüze uygun tasarımı seçin veya ekibimizden özel tasarım talep edin.`,
                        `Start a ${trialDays}-day free trial with a tailored design, or request a full bespoke design.`
                      )
                    : tr(
                        'أنشئ حساب نشاطك واختر التصميم والباقة المناسبة لتخصصك، أو أرسل طلب تصميم خاص لفريقنا.',
                        'Hesabınızı oluşturup sektörünüze uygun tasarım ve paketi seçin veya ekibimizden özel tasarım talep edin.',
                        'Create your account and pick the design and plan for your business, or request a custom design.'
                      ),
                },
                {
                  num: '02',
                  title: tr('خصّص صورك وخدماتك وألوان هويتك', 'Fotoğraflarınızı, Hizmetlerinizi ve Renklerinizi Ekleyin', 'Add Your Photos, Services & Brand Colors'),
                  desc: tr(
                    'من المحرر المرئي الحي أضف شعارك وصور أعمالك وأسعار خدماتك وأرقام التواصل وروابط خرائط جوجل بـ 3 لغات.',
                    'Canlı görsel editörden logonuzu, çalışma görsellerinizi, hizmet listenizi ve iletişim linklerinizi 3 dilde düzenleyin.',
                    'Use the live visual editor to configure your logo, gallery, services list, contact channels, and 3 languages.'
                  ),
                },
                {
                  num: '03',
                  title: tr('انشر رابطك المستقل أو اربط دومينك الخاص', 'Özel Linkinizi veya Domaininizi Yayınlayın', 'Publish Your URL or Connect a Custom Domain'),
                  desc: tr(
                    'احصل على رابط مباشر وكود QR جاهز للطباعة على كروت عملك، أو اربط نطاقك الرسمي واستقبل عملاءك فوراً.',
                    'Kartvizitlere basmaya hazır QR kod ve özel linkinizi paylaşın ya da kendi alan adınızı bağlayıp hemen müşterilerinize ulaşın.',
                    'Share your instant URL and printable QR on cards and bios, or connect your own .com domain anytime.'
                  ),
                },
              ].map((item, i) => (
                <ScrollReveal key={item.num} direction="up" delay={i * 90}>
                  <div className="space-y-2.5">
                    <p className="text-sm font-mono-num font-extrabold text-[#f15a29]">{item.num}</p>
                    <h3 className="text-base font-extrabold text-[#1e2268]">{item.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="bg-[#f8f9fc] border-t border-slate-200/70 py-12 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-7 sm:space-y-12">
            <ScrollReveal direction="up">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="space-y-2 max-w-xl">
                  <p className="text-xs font-bold text-[#f15a29]">
                    {tr('باقات شفافة وواضحة', 'Şeffaf Fiyatlandırma', 'Clear Plans')}
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1e2268]">
                    {tr('باقات واضحة لامتلاك موقعك التعريفي', 'Web Siteniz İçin Şeffaf Paketler', 'Transparent Website Plans')}
                  </h2>
                  <p className="text-sm text-slate-600">
                    {trialEnabled
                      ? tr(
                          `ابدأ بتجربة مجانية للموقع التعريفي لمدة ${trialDays} أيام، أو اختر الباقة التي تناسب طبيعة عملك مباشرة.`,
                          `${trialDays} günlük ücretsiz denemeyle başlayın veya işletmenize uygun paketi seçin.`,
                          `Start with a ${trialDays}-day free showcase trial, or pick the plan that fits your business.`
                        )
                      : tr(
                          'اختر الباقة التي تناسب طبيعة عملك وابدأ بتجهيز موقعك مباشرة.',
                          'İşletmenize uygun paketi seçin ve sitenizi hemen yayına alın.',
                          'Choose the plan that fits your business and launch your website directly.'
                        )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div
                    role="group"
                    aria-label={tr('دورة الفوترة', 'Fatura Dönemi', 'Billing Cycle')}
                    className="inline-flex items-center p-1 bg-white border border-slate-200/90 rounded-full text-xs font-semibold"
                  >
                    <button
                      type="button"
                      aria-pressed={billingCycle === 'monthly'}
                      onClick={() => setBillingCycle('monthly')}
                      className={`px-4 py-1.5 rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                        billingCycle === 'monthly'
                          ? 'bg-[#1e2268] text-white font-bold'
                          : 'text-slate-600 hover:text-[#1e2268]'
                      }`}
                    >
                      {tr('شهري', 'Aylık', 'Monthly')}
                    </button>
                    <button
                      type="button"
                      aria-pressed={billingCycle === 'yearly'}
                      onClick={() => setBillingCycle('yearly')}
                      className={`px-4 py-1.5 rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                        billingCycle === 'yearly'
                          ? 'bg-[#1e2268] text-white font-bold'
                          : 'text-slate-600 hover:text-[#1e2268]'
                      }`}
                    >
                      {tr('سنوي (توفير شهرين)', 'Yıllık (2 Ay Hediye)', 'Yearly (2 Months Free)')}
                    </button>
                  </div>
                </div>
              </div>
            </ScrollReveal>

            <div className="grid md:grid-cols-3 gap-6 items-stretch">
              {state.plans.map((plan, idx) => {
                const displayPrice =
                  billingCycle === 'yearly'
                    ? formatMoney(plan.priceYearlyTRY, currency, exchangeRate, plan.priceYearlyUSD)
                    : formatMoney(plan.priceMonthlyTRY, currency, exchangeRate, plan.priceMonthlyUSD);

                return (
                  <ScrollReveal key={plan.id} direction="up" delay={idx * 90}>
                    <div
                      className={`h-full rounded-2xl p-6 sm:p-7 flex flex-col justify-between border transition-all duration-200 hover:-translate-y-1 ${
                        plan.highlighted
                          ? 'bg-gradient-to-b from-[#1b1f5e] to-[#262b7a] text-white border-[#1b1f5e] shadow-xl shadow-indigo-950/20'
                          : 'bg-white text-[#1e2268] border-slate-200/80 hover:border-slate-300'
                      }`}
                    >
                      <div className="space-y-5">
                        <div className="space-y-1">
                          <p className={`text-xs font-bold ${plan.highlighted ? 'text-[#ffb884]' : 'text-[#e0481e]'}`}>
                            {plan.audience}
                          </p>
                          <h3 className={`text-xl font-extrabold ${plan.highlighted ? 'text-white' : 'text-[#1e2268]'}`}>
                            {plan.name}
                          </h3>
                        </div>

                        <div className={`pb-5 border-b ${plan.highlighted ? 'border-white/15' : 'border-slate-100'}`}>
                          <div className="flex items-baseline gap-2">
                            <span
                              className={`text-3xl font-extrabold font-mono-num tabular-nums ${
                                plan.highlighted ? 'text-white' : 'text-[#1e2268]'
                              }`}
                            >
                              <bdi dir="ltr">{displayPrice}</bdi>
                            </span>
                            <span className={`text-xs ${plan.highlighted ? 'text-indigo-200' : 'text-slate-500'}`}>
                              / {billingCycle === 'yearly' ? tr('سنوياً', 'yıllık', 'yearly') : tr('شهرياً', 'aylık', 'monthly')}
                            </span>
                          </div>
                        </div>

                        <ul className="space-y-3 text-sm">
                          {plan.features.map((feat, i) => (
                            <li key={i} className="flex items-start gap-2.5">
                              <Check aria-hidden="true" className={`w-4 h-4 shrink-0 mt-0.5 ${plan.highlighted ? 'text-[#ffb884]' : 'text-[#e0481e]'}`} />
                              <span className={plan.highlighted ? 'text-indigo-50' : 'text-slate-700'}>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="pt-8">
                        <button
                          type="button"
                          onClick={() => {
                            setCheckoutOrder(null);
                            setRegMode('paid');
                            setRegPlanId(plan.id);
                            setRegBookingChannel(
                              plan.id === 'starter'
                                ? 'none'
                                : plan.id === 'booking_pro'
                                ? 'whatsapp'
                                : 'platform'
                            );
                            setAuthError('');
                            setAuthModal('register');
                          }}
                          className={`w-full py-3 px-4 rounded-full text-sm font-extrabold transition-colors cursor-pointer ${
                            plan.highlighted
                              ? 'bg-[#f15a29] hover:bg-[#d94819] text-white'
                              : 'bg-[#fff2eb] hover:bg-[#1e2268] text-[#1e2268] hover:text-white border border-orange-200/70 hover:border-[#1e2268]'
                          }`}
                        >
                          {tr('اشترك في هذه الباقة', 'Bu Pakete Abone Ol', 'Subscribe to Plan')}
                        </button>
                      </div>
                    </div>
                  </ScrollReveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* Client Testimonials Section — Compact Auto-Sliding Swipe Carousel on Mobile */}
        <section id="testimonials" className="bg-[#fff9f5] border-t border-orange-100/80 py-12 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6 sm:space-y-10">
            <ScrollReveal direction="up">
              <div className="text-center max-w-2xl mx-auto space-y-1.5 sm:space-y-2.5">
                <p className="text-xs font-bold text-[#f15a29]">
                  {tr('آراء عملائنا', 'Müşteri Yorumları', 'Client Stories')}
                </p>
                <h2
                  className="text-xl sm:text-3xl font-extrabold text-[#1e2268]"
                  style={{ textWrap: 'balance' }}
                >
                  {tr(
                    'ماذا يقول أصحاب الأعمال بعد إطلاق مواقعهم معنا؟',
                    'Sitelerini Bizimle Açan İşletmeler Ne Diyor?',
                    'What Business Owners Say After Launching With Us'
                  )}
                </h2>
              </div>
            </ScrollReveal>

            <div
              ref={testimonialsScrollRef}
              onTouchStart={() => {
                testimonialPausedRef.current = true;
              }}
              onTouchEnd={() => {
                window.setTimeout(() => {
                  testimonialPausedRef.current = false;
                }, 4000);
              }}
              onMouseEnter={() => {
                testimonialPausedRef.current = true;
              }}
              onMouseLeave={() => {
                testimonialPausedRef.current = false;
              }}
              onScroll={(e) => {
                const container = e.currentTarget;
                if (window.innerWidth >= 768) return;
                const cRect = container.getBoundingClientRect();
                const slides = Array.from(container.children) as HTMLElement[];
                let bestIdx = 0;
                let bestDist = Infinity;
                slides.forEach((el, i) => {
                  const tRect = el.getBoundingClientRect();
                  const dist = Math.abs(
                    isLTR ? tRect.left - cRect.left : tRect.right - cRect.right
                  );
                  if (dist < bestDist) {
                    bestDist = dist;
                    bestIdx = i;
                  }
                });
                setActiveTestimonialIdx(bestIdx);
              }}
              className="flex md:grid md:grid-cols-3 gap-3 sm:gap-6 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 pb-1"
            >
              {[
                {
                  name: tr('د. طارق السالم', 'Dr. Tarık Salem', 'Dr. Tariq Salem'),
                  role: tr('عيادة دنتوكير — الرياض', 'DentoCare — Riyad', 'DentoCare — Riyadh'),
                  initials: 'طس',
                  quote: tr(
                    'أطلقنا موقع العيادة بلغتين مع نظام حجز واضح، وصار المرضى يحجزون مواعيدهم مباشرة من الهاتف خلال أقل من دقيقة.',
                    'İki dilli sitemizi hızlıca açtık. Hastalar telefondan bir dakikadan kısa sürede randevu alıyor.',
                    'We launched our bilingual dental site quickly. Patients now book from their phone in under a minute.'
                  ),
                },
                {
                  name: tr('رنا الخطيب', 'Rana Hatip', 'Rana Khatib'),
                  role: tr('لوميير بيوتي — إسطنبول', 'Lumière Beauty — İstanbul', 'Lumière Beauty — Istanbul'),
                  initials: 'رخ',
                  quote: tr(
                    'أعدّل الأسعار والصور والعروض بنفسي من لوحة التحكم دون انتظار أي مبرمج، والتصميم رفع ثقة العميلات فوراً.',
                    'Fiyat, fotoğraf ve kampanyaları yazılımcı beklemeden panelden kendim güncelliyorum.',
                    'I update prices, photos, and offers straight from the dashboard without waiting on developers.'
                  ),
                },
                {
                  name: tr('م. عمر الدباغ', 'Ömer Dabbagh', 'Omar Dabbagh'),
                  role: tr('سيال إكسبرس للشحن', 'Syal Express Kargo', 'Syal Express Logistics'),
                  initials: 'عد',
                  quote: tr(
                    'الموقع بثلاث لغات فتح لنا سوقاً أوسع مع التجار، وأصبحت رسائل طلبات الشحن منظمة وواضحة منذ اليوم الأول.',
                    'Üç dilli web sitemiz bize daha geniş bir pazar açtı; kargo talepleri ilk günden düzenli.',
                    'Our trilingual site opened broader markets and organized shipping requests from day one.'
                  ),
                },
              ].map((item) => (
                <figure
                  key={item.initials}
                  className="w-[78%] shrink-0 sm:w-[58%] md:w-auto snap-start h-auto bg-white border border-slate-200/80 hover:border-[#f15a29]/45 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 transition-colors"
                >
                  <div className="space-y-3 sm:space-y-4">
                    <div className="flex items-center gap-0.5 text-[#e0481e]" aria-label={tr('تقييم 5 من 5', '5 üzerinden 5 yıldız', '5 out of 5 stars')}>
                      {[0, 1, 2, 3, 4].map((starIdx) => (
                        <Star key={starIdx} aria-hidden="true" className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" />
                      ))}
                    </div>
                    <blockquote className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                      «{item.quote}»
                    </blockquote>
                  </div>
                  <figcaption className="flex items-center gap-3 pt-4 border-t border-slate-100">
                    <div className="w-9 h-9 rounded-full bg-[#1e2268] text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">
                      {item.initials}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-extrabold text-[#1e2268] truncate">{item.name}</p>
                      <p className="text-[11px] sm:text-xs text-slate-500 truncate">{item.role}</p>
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>

            {/* Interactive Slide Dots (Mobile Only) */}
            <div className="flex md:hidden items-center justify-center gap-2 pt-1">
              {[0, 1, 2].map((dotIdx) => (
                <button
                  key={dotIdx}
                  type="button"
                  aria-label={tr(`شهادة العميل ${dotIdx + 1}`, `Müşteri yorumu ${dotIdx + 1}`, `Testimonial ${dotIdx + 1}`)}
                  onClick={() => {
                    const container = testimonialsScrollRef.current;
                    const target = container?.children[dotIdx] as HTMLElement | undefined;
                    if (container && target) {
                      const cRect = container.getBoundingClientRect();
                      const tRect = target.getBoundingClientRect();
                      const delta = isLTR ? tRect.left - cRect.left : tRect.right - cRect.right;
                      container.scrollBy({ left: delta, behavior: 'smooth' });
                    }
                    setActiveTestimonialIdx(dotIdx);
                  }}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    activeTestimonialIdx === dotIdx
                      ? 'w-6 bg-[#f15a29]'
                      : 'w-1.5 bg-slate-300'
                  }`}
                />
              ))}
            </div>
          </div>
        </section>

        {/* Compact Interactive FAQ Accordion */}
        <section id="faq" className="bg-white border-t border-slate-200/70 py-12 sm:py-20">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6 sm:space-y-10">
            <ScrollReveal direction="up">
              <div className="text-center space-y-1.5 sm:space-y-2.5">
                <p className="text-xs font-bold text-[#f15a29]">
                  {tr('أسئلة شائعة', 'Sıkça Sorulan Sorular', 'FAQ')}
                </p>
                <h2
                  className="text-xl sm:text-3xl font-extrabold text-[#1e2268]"
                  style={{ textWrap: 'balance' }}
                >
                  {tr(
                    'إجابات سريعة قبل أن تبدأ',
                    'Başlamadan Önce Kısa Yanıtlar',
                    'Quick Answers Before You Start'
                  )}
                </h2>
              </div>
            </ScrollReveal>

            <div className="divide-y divide-slate-200/80 border border-slate-200/80 rounded-2xl bg-[#f8f9fc]/60 overflow-hidden">
              {[
                {
                  q: tr(
                    'هل أستطيع تعديل النصوص والصور والأسعار بنفسي بعد إطلاق الموقع؟',
                    'Site açıldıktan sonra metin, fotoğraf ve fiyatları kendim değiştirebilir miyim?',
                    'Can I edit text, images, and prices myself after launch?'
                  ),
                  a: tr(
                    'نعم بكل سهولة. تحصل على لوحة تحكم خاصة ومبسطة بالعربية تعدّل منها خدماتك، صورك، أسعارك، أوقات الدوام، وروابط التواصل مباشرة وتظهر التعديلات فوراً.',
                    'Evet. Size özel sade yönetim panelinden hizmetlerinizi, görsellerinizi, fiyatlarınızı ve çalışma saatlerinizi anında güncelleyebilirsiniz.',
                    'Yes. You get a clean private dashboard to update services, photos, prices, hours, and links with changes going live immediately.'
                  ),
                },
                {
                  q: tr(
                    'كم لغة يدعم الموقع وهل يناسب العملاء العرب والأتراك؟',
                    'Web sitesi kaç dil destekliyor?',
                    'Which languages does the website support?'
                  ),
                  a: tr(
                    'المنصة تدعم 3 لغات (العربية RTL، التركية، والإنجليزية) مع مبدّل لغة مدمج في كل صفحة لعرض مشروعك باللغة الأنسب لعملائك.',
                    'Platform Arapça (RTL), Türkçe ve İngilizce olmak üzere 3 dili dahili dil değiştiriciyle destekler.',
                    'Sites support up to 3 languages (Arabic RTL, Turkish, and English) with a built-in language switcher.'
                  ),
                },
                {
                  q: tr(
                    'هل يمكن ربط دومين خاص باسم شركتي مثل mycompany.com؟',
                    'Kendi alan adımı (mycompany.com) bağlayabilir miyim?',
                    'Can I connect my own custom domain like mycompany.com?'
                  ),
                  a: tr(
                    'بالتأكيد. تحصل فوراً على رابط جاهز عند التسجيل، ويمكنك في أي وقت ربط دومينك الخاص باسم مشروعك مع شهادة أمان SSL.',
                    'Kesinlikle. Kayıt anında hazır bağlantınız açılır ve dilediğiniz zaman kendi alan adınızı SSL ile bağlayabilirsiniz.',
                    'Absolutely. You get an instant live link on signup and can connect your custom domain with SSL anytime.'
                  ),
                },
                {
                  q: tr(
                    'كيف تعمل التجربة والباقات والتجديد؟',
                    'Deneme süresi, paketler ve yenileme nasıl çalışır?',
                    'How do trials, plans, and renewals work?'
                  ),
                  a: tr(
                    'تختار الباقة الشهرية أو السنوية المناسبة (مع توفير أكبر في السنوي) وتدير حالة اشتراكك وتجديدك مباشرة من داخل لوحة التحكم الخاصة بك.',
                    'Aylık veya indirimli yıllık paketinizi seçebilir, abonelik ve yenileme işlemlerini doğrudan panelinizden takip edebilirsiniz.',
                    'Choose monthly or discounted yearly billing and track your subscription and renewals straight from your dashboard.'
                  ),
                },
                {
                  q: tr(
                    'هل تصممون مواقع خاصة تماماً خارج التصاميم الجاهزة؟',
                    'Hazır tasarımlar dışında tamamen özel site yapıyor musunuz?',
                    'Do you build completely custom websites from scratch?'
                  ),
                  a: tr(
                    'نعم، عبر قسم «تصميم موقع خاص» يمكنك إرسال فكرة مشروعك ومجاله ليتواصل معك فريقنا مباشرة بتصور مخصص وهوية بصرية فريدة.',
                    'Evet, Özel Tasarım bölümünden projenizi paylaşarak ekibimizle doğrudan özel bir tasarım süreci başlatabilirsiniz.',
                    'Yes. Use the Custom Design brief section to share your idea and our team will design a bespoke website tailored to your brand.'
                  ),
                },
              ].map((faq, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={idx} className={isOpen ? 'bg-white transition-colors' : 'transition-colors'}>
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full px-4 py-3.5 sm:px-6 sm:py-5 flex items-center justify-between gap-3 sm:gap-4 text-start hover:bg-[#fff9f5] transition-colors cursor-pointer"
                    >
                      <span className="text-xs sm:text-base font-extrabold text-[#1e2268]">
                        {faq.q}
                      </span>
                      <ChevronDown
                        aria-hidden="true"
                        className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 text-[#e0481e] transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-3.5 sm:px-6 sm:pb-5 text-xs sm:text-sm text-slate-600 leading-relaxed sp-tab-enter">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Deep Indigo & Warm Coral Footer */}
      <footer
        className="relative overflow-hidden text-white"
        style={{
          background: 'linear-gradient(125deg, #1e2268 0%, #2a2f82 65%, #e85d2e 165%)',
        }}
      >
        <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs relative z-10">
          <div className="flex flex-wrap items-center gap-2.5">
            <BrandEmblem inverted />
            <span className="font-extrabold text-white text-sm">{state.settings.platformName}</span>
            <span aria-hidden="true" className="opacity-45">·</span>
            <span className="text-indigo-100/90">
              {tr('مواقع جاهزة بلوحة تحكم وتصميم مواقع مخصصة', 'Yönetim Panelli Siteler & Özel Web Tasarım', 'Ready Managed Websites & Custom Design')}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <a href="#preview" className="hover:text-[#ffb884] transition-colors whitespace-nowrap">
              {tr('مشاريعنا', 'Projelerimiz', 'Projects')}
            </a>
            <a href="#custom-design" className="hover:text-[#ffb884] transition-colors whitespace-nowrap">
              {tr('تصميم موقع خاص', 'Özel Tasarım', 'Custom Design')}
            </a>
            <a
              href={`https://wa.me/${state.settings.supportWhatsapp}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#ffb884] transition-colors whitespace-nowrap"
            >
              {tr('تواصل واتساب', 'WhatsApp İletişim', 'WhatsApp Support')}
            </a>
            <PWAInstallButton
              lang={lang}
              compact
              className="bg-white/15 hover:bg-white/25 text-white border border-white/25"
            />
            <span className="text-indigo-200/80 whitespace-nowrap">
              © <span className="font-mono-num tabular-nums">{new Date().getFullYear()}</span> {state.settings.platformName}
            </span>
          </div>
        </div>
      </footer>

      {/* Responsive Wavy Login Experience (Mobile Portrait & Desktop Centered Split-Card) */}
      {authModal === 'login' && !checkoutOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={tr('تسجيل الدخول', 'Giriş Yap', 'Sign In')}
          className="fixed inset-0 z-50 overflow-y-auto bg-white lg:bg-[#1e2268]/45 lg:backdrop-blur-md lg:flex lg:flex-col lg:py-8 lg:px-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              closeAuthModal();
            }
          }}
        >
          <AuthLoginPortal
            platformName={state.settings.platformName}
            lang={lang}
            onChangeLang={handleLangChange}
            onAuthenticated={(fbUser) => routeAuthenticatedUser(fbUser, isSuperAdminUser(fbUser))}
            onSwitchToRegister={() => {
              setAuthError('');
              setAuthModal('register');
            }}
            onClose={closeAuthModal}
            initialEmail={ssoInitialEmail}
          />
        </div>
      )}

      {/* Coral-Orange & Deep Indigo Branded Registration & Checkout Modal */}
      {(authModal === 'register' || checkoutOrder) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#1e2268]/45 backdrop-blur-md flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              closeAuthModal();
            }
          }}
        >
          <div className="bg-white rounded-3xl max-w-md w-full border border-orange-100 shadow-2xl shadow-[#1e2268]/25 relative max-h-[92vh] overflow-y-auto text-[#15193d] animate-toast-pop">
            {/* Coral-Orange Gradient Modal Header */}
            <div
              className="relative px-6 pt-6 pb-5 text-white overflow-hidden"
              style={{
                background: 'linear-gradient(135deg, #ff6c4c 0%, #ff8d4a 55%, #ffa75b 100%)',
              }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-12 -end-10 w-36 h-36 rounded-full bg-white/15"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-10 -start-10 w-28 h-28 rounded-full bg-[#ff512f]/25"
              />

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  closeAuthModal();
                }}
                aria-label={tr('إغلاق', 'Kapat', 'Close')}
                className="absolute top-4 end-4 z-30 w-9 h-9 rounded-full bg-white/25 hover:bg-white/40 text-white flex items-center justify-center transition-colors backdrop-blur-sm cursor-pointer pointer-events-auto"
              >
                <X className="w-4 h-4 pointer-events-none" />
              </button>

              <div className="relative z-10 space-y-2.5 pe-12">
                <div className="flex items-center gap-2">
                  <BrandEmblem inverted />
                  <span className="text-sm font-extrabold tracking-tight text-white">
                    {state.settings.platformName}
                  </span>
                </div>

                {checkoutOrder ? (
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-white/95">
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>
                        {tr(
                          'الانتقال للدفع وتفعيل الخدمات',
                          'Ödeme ve Hizmet Aktivasyonu',
                          'Checkout & Service Activation'
                        )}
                      </span>
                    </div>
                    <h2 className="text-lg sm:text-xl font-extrabold text-white leading-snug">
                      {tr(
                        'تم إنشاء حسابك بنجاح — أكمل الدفع للتفعيل',
                        'Hesabınız oluşturuldu — aktivasyon için ödemeyi tamamlayın',
                        'Account created — complete payment to activate'
                      )}
                    </h2>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <h2 className="text-xl font-extrabold text-white leading-snug">
                      {authModal === 'login'
                        ? tr('تسجيل الدخول إلى حسابك', 'Hesabınıza Giriş Yapın', 'Sign In to Your Account')
                        : tr('إنشاء حساب عميل جديد', 'Yeni Hesap Oluşturun', 'Create Your Account')}
                    </h2>
                    <p className="text-xs text-white/90 leading-relaxed">
                      {authModal === 'login'
                        ? tr(
                            'سيتم توجيهك تلقائياً إلى لوحة التحكم الخاصة بنشاطك.',
                            'Yönetim panelinize otomatik olarak yönlendirileceksiniz.',
                            'You will be directed straight to your dashboard.'
                          )
                        : trialEnabled
                        ? tr(
                            `التجربة المجانية لمدة ${trialDays} أيام (موقع عرض فقط بدون خدمات إضافية) — ولأي خدمة إضافية يتم الانتقال للدفع.`,
                            `Ücretsiz deneme ${trialDays} gün (yalnızca tanıtım sitesi) — ek hizmetler için ödemeye geçilir.`,
                            `Free trial lasts ${trialDays} days (showcase site only) — add-ons require checkout.`
                          )
                        : tr(
                            'اختر الباقة والخدمات المناسبة لنشاطك، ثم أكمل الدفع للتفعيل الفوري.',
                            'İşletmenize uygun paket ve hizmetleri seçin, ardından ödemeyi tamamlayarak hemen aktif edin.',
                            'Choose the plan and services for your business, then complete checkout to activate.'
                          )}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="p-6 sm:p-7">
              {checkoutOrder ? (
                <div className="space-y-5 text-sm">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {trialEnabled
                      ? tr(
                          `موقعك «${checkoutOrder.businessName}» جاهز حالياً بوضع العرض التجريبي (${trialDays} أيام بدون إضافات)، وفور تأكيد الدفع يتم تفعيل باقتك وجميع الخدمات المطلوبة فوراً.`,
                          `«${checkoutOrder.businessName}» siteniz ${trialDays} günlük deneme modunda hazır; ödeme onaylanınca tüm hizmetler anında aktif edilir.`,
                          `Your site "${checkoutOrder.businessName}" is ready in ${trialDays}-day trial mode; all selected services activate immediately after payment.`
                        )
                      : tr(
                          `تم تسجيل طلب موقعك «${checkoutOrder.businessName}» بنجاح، وفور تأكيد الدفع يتم تفعيل باقتك وجميع الخدمات المطلوبة فوراً.`,
                          `«${checkoutOrder.businessName}» siparişiniz kaydedildi; ödeme onaylanınca paketiniz ve hizmetleriniz anında aktif edilir.`,
                          `Your order for "${checkoutOrder.businessName}" has been recorded; your plan and services activate once payment is confirmed.`
                        )}
                  </p>

                  <div className="p-4 rounded-2xl bg-[#fff9f5] border border-orange-100 space-y-2.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">
                        {tr('رقم الطلب / الفاتورة', 'Sipariş / Fatura No', 'Order / Invoice No')}
                      </span>
                      <span className="font-mono-num font-bold text-[#f15a29]" dir="ltr">
                        {checkoutOrder.invoiceNumber}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">
                        {tr('الباقة المطلوبة', 'Seçilen Paket', 'Selected Plan')}
                      </span>
                      <span className="font-bold text-[#1e2268]">
                        {checkoutOrder.planName} ({checkoutOrder.cycleLabel})
                      </span>
                    </div>
                    {checkoutOrder.addons.length > 0 && (
                      <div className="pt-2 border-t border-orange-100 space-y-1.5">
                        <span className="text-slate-500 block">
                          {tr('الخدمات المطلوبة:', 'Seçilen Ek Hizmetler:', 'Selected Add-ons:')}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {checkoutOrder.addons.map((a) => (
                            <span
                              key={a}
                              className="px-2.5 py-0.5 rounded-full bg-white border border-orange-200/80 text-[11px] font-semibold text-[#1e2268]"
                            >
                              {a}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="pt-2.5 border-t border-orange-100 flex items-center justify-between text-sm">
                      <span className="font-bold text-[#1e2268]">
                        {tr('المبلغ المطلوب للدفع', 'Ödenecek Tutar', 'Amount Due')}
                      </span>
                      <span className="font-mono-num font-extrabold text-[#f15a29] text-lg" dir="ltr">
                        {checkoutOrder.totalDisplay}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={handleStartCheckoutCardPayment}
                      disabled={cardPayBusy}
                      className="w-full py-3 px-4 rounded-full bg-gradient-to-r from-[#ff723f] to-[#f15a29] hover:from-[#ff8555] hover:to-[#e0481e] disabled:opacity-60 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 transition-all"
                    >
                      {cardPayBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <CreditCard className="w-4 h-4" />
                      )}
                      <span>
                        {cardPayBusy
                          ? tr('جاري تجهيز بوابة الدفع بالبطاقة...', 'Kart ödeme sayfası hazırlanıyor...', 'Preparing card checkout...')
                          : tr('الدفع بالبطاقة أونلاين', 'Kart ile Online Öde', 'Pay Online by Card')}
                      </span>
                      {!cardPayBusy && <ExternalLink className="w-3.5 h-3.5" />}
                    </button>

                    {cardPayError && (
                      <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold space-y-2 text-center">
                        <p>{cardPayError}</p>
                        {state.settings.mainStoreUrl && (
                          <a
                            href={`${state.settings.mainStoreUrl}${
                              state.settings.mainStoreUrl.includes('?') ? '&' : '?'
                            }order=${encodeURIComponent(checkoutOrder.invoiceNumber)}&plan=${encodeURIComponent(
                              checkoutOrder.planName
                            )}&email=${encodeURIComponent(checkoutOrder.email)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 text-[#1e2268] underline font-bold"
                          >
                            <span>
                              {tr('فتح رابط المتجر الرئيسي للدفع يدوياً', 'Ana mağaza ödeme bağlantısını aç', 'Open main store payment link')}
                            </span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    )}

                    <a
                      href={`https://wa.me/${state.settings.supportWhatsapp}?text=${encodeURIComponent(
                        `مرحباً ${state.settings.platformName}، أرغب بإتمام الدفع وتفعيل اشتراكي:\n` +
                          `• رقم الطلب: ${checkoutOrder.invoiceNumber}\n` +
                          `• النشاط: ${checkoutOrder.businessName}\n` +
                          `• البريد: ${checkoutOrder.email}\n` +
                          `• الباقة: ${checkoutOrder.planName} (${checkoutOrder.cycleLabel})\n` +
                          (checkoutOrder.addons.length > 0
                            ? `• الخدمات الإضافية: ${checkoutOrder.addons.join('، ')}\n`
                            : '') +
                          `• الإجمالي: ${checkoutOrder.totalDisplay}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>
                        {tr('تأكيد الدفع والتفعيل السريع عبر واتساب', 'WhatsApp ile Ödeme ve Hızlı Aktivasyon', 'Confirm Payment via WhatsApp')}
                      </span>
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        setCheckoutOrder(null);
                        setAuthModal(null);
                        navigateTo('/dashboard');
                      }}
                      className="w-full py-2.5 px-4 rounded-full bg-[#f8f9fc] hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 text-[#1e2268] font-semibold text-xs transition-colors"
                    >
                      {trialEnabled
                        ? tr(
                            `الدخول للوحة التحكم (نسخة العرض ${trialDays} أيام لحين تأكيد الدفع)`,
                            `Panele Git (ödeme onaylanana kadar ${trialDays} günlük deneme)`,
                            `Go to Dashboard (${trialDays}-day trial until payment)`
                          )
                        : tr(
                            'الدخول للوحة التحكم لحين تأكيد الدفع والتفعيل',
                            'Ödeme ve aktivasyon onaylanana kadar panele git',
                            'Go to Dashboard while awaiting payment'
                          )}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 p-1 bg-[#fff5ef] border border-orange-100 rounded-full text-xs font-bold mb-5">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthError('');
                        setAuthModal('login');
                      }}
                      className={`py-2.5 rounded-full transition-all ${
                        authModal === 'login'
                          ? 'bg-[#1e2268] text-white shadow-sm'
                          : 'text-slate-600 hover:text-[#1e2268]'
                      }`}
                    >
                      {tr('تسجيل الدخول', 'Giriş Yap', 'Sign In')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthError('');
                        setAuthModal('register');
                      }}
                      className={`py-2.5 rounded-full transition-all ${
                        authModal === 'register'
                          ? 'bg-[#1e2268] text-white shadow-sm'
                          : 'text-slate-600 hover:text-[#1e2268]'
                      }`}
                    >
                      {trialEnabled
                        ? tr(`حساب جديد (${trialDays} أيام مجاناً)`, `Yeni Hesap (${trialDays} Gün)`, `Sign Up (${trialDays}d Free)`)
                        : tr('حساب جديد', 'Yeni Hesap', 'Create Account')}
                    </button>
                  </div>

                  {authError && (
                    <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                      {authError}
                    </div>
                  )}

                  <div className="space-y-4">
                      {/* Quick Google Signup Button -> Then complete business details */}
                      {auth.currentUser?.email &&
                      auth.currentUser.email.toLowerCase() === regEmail.trim().toLowerCase() ? (
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
                          <Check className="w-4 h-4 shrink-0 text-emerald-600" />
                          <span>
                            {googleVerifiedHint ||
                              `تم الربط بحساب Google (${auth.currentUser.email}) — أكمل بيانات نشاطك أدناه.`}
                          </span>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={googleBusy}
                            onClick={handleGoogleLogin}
                            className="w-full py-3 px-4 bg-white hover:bg-[#fff9f5] disabled:opacity-60 border border-slate-200 hover:border-orange-300 text-[#1e2268] text-sm font-bold rounded-full transition-all flex items-center justify-center gap-2.5 shadow-sm"
                          >
                            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                              <path
                                fill="#4285F4"
                                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                              />
                              <path
                                fill="#34A853"
                                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                              />
                              <path
                                fill="#FBBC05"
                                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                              />
                              <path
                                fill="#EA4335"
                                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                              />
                            </svg>
                            <span>
                              {googleBusy
                                ? tr('جارٍ الاتصال بـ Google...', 'Google ile bağlanılıyor...', 'Connecting to Google...')
                                : tr('التسجيل السريع بحساب Google', 'Google ile Hızlı Kayıt', 'Sign Up with Google')}
                            </span>
                          </button>

                          <div className="relative flex items-center">
                            <div className="flex-grow border-t border-slate-200" />
                            <span className="shrink mx-3 text-[11px] font-medium text-slate-400">
                              {tr('أو أكمل التسجيل بالبريد الإلكتروني', 'veya e-posta ile devam edin', 'or continue with email')}
                            </span>
                            <div className="flex-grow border-t border-slate-200" />
                          </div>
                        </>
                      )}

                      <form onSubmit={handleRegisterSubmit} className="space-y-3.5 text-sm">
                        {/* Step Choice: Optional Free Trial vs Paid Services */}
                        {trialEnabled && (
                          <div className="space-y-2">
                            <label className="block text-xs font-bold text-[#1e2268]">
                              {tr('نوع التفعيل المطلوب', 'Aktivasyon Türü', 'Activation Type')}
                            </label>
                            <div className="grid grid-cols-2 gap-2 text-[11px]">
                              <button
                                type="button"
                                onClick={() => {
                                  setRegMode('free_trial');
                                  setRegPlanId('starter');
                                  setRegBookingChannel('none');
                                  setRegSelectedModules([]);
                                }}
                                className={`p-2.5 rounded-xl border text-start transition-all ${
                                  regMode === 'free_trial'
                                    ? 'bg-[#fff5ef] border-[#f15a29] text-[#1e2268] font-extrabold shadow-sm'
                                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-orange-200 font-bold'
                                }`}
                              >
                                <span className="block text-[#f15a29]">
                                  {tr(`تجربة مجانية (${trialDays} أيام)`, `Ücretsiz Deneme (${trialDays} Gün)`, `Free Trial (${trialDays}d)`)}
                                </span>
                                <span className="block text-[10px] font-normal text-slate-500 mt-0.5">
                                  {tr('عرض تعريفي فقط بدون إضافات', 'Eklentisiz tanıtım sitesi', 'Showcase only, no add-ons')}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setRegMode('paid');
                                  if (regPlanId === 'starter') {
                                    setRegPlanId('booking_pro');
                                    setRegBookingChannel('platform');
                                  }
                                }}
                                className={`p-2.5 rounded-xl border text-start transition-all ${
                                  regMode === 'paid'
                                    ? 'bg-[#fff5ef] border-[#f15a29] text-[#1e2268] font-extrabold shadow-sm'
                                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-orange-200 font-bold'
                                }`}
                              >
                                <span className="block text-emerald-700">
                                  {tr('باقة أو خدمات إضافية', 'Paket veya Ek Hizmetler', 'Plan or Add-ons')}
                                </span>
                                <span className="block text-[10px] font-normal text-slate-500 mt-0.5">
                                  {tr('يتطلب الانتقال للدفع للتفعيل', 'Aktivasyon için ödeme gerekir', 'Checkout required')}
                                </span>
                              </button>
                            </div>

                            {regMode === 'free_trial' && (
                              <p className="text-[11px] text-slate-600 bg-[#fff9f5] border border-orange-100 rounded-xl px-3 py-2 leading-relaxed">
                                {tr(
                                  `النسخة المجانية صالحة لمدة ${trialDays} أيام فقط من تاريخ التفعيل وهي عبارة عن موقع عرض تعريفي فقط بدون أي خدمات إضافية. لإضافة الحجز أو أي خدمة أخرى اختر «باقة أو خدمات إضافية».`,
                                  `Ücretsiz sürüm aktivasyondan itibaren ${trialDays} gün geçerlidir ve yalnızca tanıtım sitesidir. Randevu veya ek özellik için «Paket veya Ek Hizmetler» seçeneğini seçin.`,
                                  `The free trial lasts ${trialDays} days as a showcase-only site without add-ons. Choose "Plan or Add-ons" for booking or extra features.`
                                )}
                              </p>
                            )}
                          </div>
                        )}

                        <div>
                          <label className="block text-xs font-bold text-[#1e2268] mb-1">
                            {tr('اسم النشاط التجاري', 'İşletme Adı', 'Business Name')}
                          </label>
                          <input
                            type="text"
                            required
                            value={regName}
                            onChange={(e) => setRegName(e.target.value)}
                            placeholder={tr('مثال: عيادة الشفاء لطب الأسنان', 'Örnek: Şifa Diş Kliniği', 'e.g. Horizon Dental Clinic')}
                            className="w-full px-3.5 py-2.5 bg-[#fff9f5] border border-orange-200/80 text-[#1e2268] rounded-xl focus:outline-none focus:border-[#f15a29] focus:bg-white focus:ring-2 focus:ring-orange-200/60 text-sm transition-all"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#1e2268] mb-1">
                              {tr('التخصص', 'Sektör', 'Category')}
                            </label>
                            <select
                              value={regCategory}
                              onChange={(e) => setRegCategory(e.target.value as TenantCategory)}
                              className="w-full px-3 py-2.5 bg-[#fff9f5] border border-orange-200/80 text-[#1e2268] rounded-xl text-xs font-semibold focus:outline-none focus:border-[#f15a29] focus:bg-white"
                            >
                              <option value="متجر وشركة">{tr('متجر وشركة', 'Mağaza & Şirket', 'Store & Company')}</option>
                              <option value="صالون وحلاقة">{tr('صالون وحلاقة', 'Kuaför & Salon', 'Salon & Barber')}</option>
                              <option value="عيادة وطب">{tr('عيادة وطب', 'Klinik & Sağlık', 'Clinic & Medical')}</option>
                              <option value="مطعم وكافيه">{tr('مطعم وكافيه', 'Restoran & Kafe', 'Restaurant & Cafe')}</option>
                              <option value="عقارات ومقاولات">{tr('عقارات ومقاولات', 'Emlak & İnşaat', 'Real Estate')}</option>
                              <option value="مطبعة ودعاية">{tr('مطبعة ودعاية', 'Matbaa & Reklam', 'Print & Media')}</option>
                              <option value="استشارات ومحاماة">{tr('استشارات ومحاماة', 'Danışmanlık & Hukuk', 'Consulting & Law')}</option>
                              <option value="لياقة ورياضة">{tr('لياقة ورياضة', 'Spor & Fitness', 'Fitness & Sports')}</option>
                              <option value="مركز خدمات وصيانة">{tr('مركز خدمات وصيانة', 'Servis & Bakım', 'Service Center')}</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-[#1e2268] mb-1">
                              {tr('المدينة', 'Şehir', 'City')}
                            </label>
                            <input
                              type="text"
                              required
                              value={regCity}
                              onChange={(e) => setRegCity(e.target.value)}
                              className="w-full px-3 py-2.5 bg-[#fff9f5] border border-orange-200/80 text-[#1e2268] rounded-xl text-xs focus:outline-none focus:border-[#f15a29] focus:bg-white"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#1e2268] mb-1">
                            {tr(
                              'اختر تصميم موقعك (يمكنك تعديل ألوانه ومحتواه لاحقاً)',
                              'Tasarımınızı seçin (renk ve içerikleri sonra düzenleyebilirsiniz)',
                              'Choose your template (customizable anytime)'
                            )}
                          </label>
                          <select
                            value={regTemplateId}
                            onChange={(e) => setRegTemplateId(e.target.value as WebsiteTemplate)}
                            className="w-full px-3 py-2.5 bg-[#fff9f5] border border-orange-200/80 text-[#f15a29] rounded-xl text-xs font-bold focus:outline-none focus:border-[#f15a29] focus:bg-white"
                          >
                            {ALL_WEBSITE_TEMPLATES.map((tpl) => (
                              <option key={tpl} value={tpl} className="text-[#1e2268]">
                                {WEBSITE_TEMPLATE_META[tpl].label} — {WEBSITE_TEMPLATE_META[tpl].badge}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Paid Plans, Booking Channel & Add-ons (Shown ONLY when regMode === 'paid') */}
                        {regMode === 'paid' && (
                          <div className="space-y-3 p-3.5 rounded-2xl bg-[#fff9f5] border border-orange-200/80">
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <label className="block text-xs font-extrabold text-[#1e2268]">
                                  {tr('اختر باقة الاشتراك المدفوعة', 'Ücretli Abonelik Paketini Seçin', 'Choose Your Paid Plan')}
                                </label>
                                <div className="inline-flex p-0.5 rounded-full bg-white border border-orange-200/80 text-[10px] font-bold">
                                  <button
                                    type="button"
                                    onClick={() => setBillingCycle('monthly')}
                                    className={`px-2.5 py-0.5 rounded-full transition-colors ${
                                      billingCycle === 'monthly'
                                        ? 'bg-[#1e2268] text-white'
                                        : 'text-slate-500 hover:text-[#1e2268]'
                                    }`}
                                  >
                                    {tr('شهري', 'Aylık', 'Monthly')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setBillingCycle('yearly')}
                                    className={`px-2.5 py-0.5 rounded-full transition-colors ${
                                      billingCycle === 'yearly'
                                        ? 'bg-[#1e2268] text-white'
                                        : 'text-slate-500 hover:text-[#1e2268]'
                                    }`}
                                  >
                                    {tr('سنوي', 'Yıllık', 'Yearly')}
                                  </button>
                                </div>
                              </div>
                              <div className="grid grid-cols-1 gap-1.5">
                                {state.plans.map((p) => {
                                  const active = regPlanId === p.id;
                                  const pPrice =
                                    billingCycle === 'yearly'
                                      ? formatMoney(
                                          p.priceYearlyTRY,
                                          currency,
                                          exchangeRate,
                                          p.priceYearlyUSD
                                        )
                                      : formatMoney(
                                          p.priceMonthlyTRY,
                                          currency,
                                          exchangeRate,
                                          p.priceMonthlyUSD
                                        );
                                  return (
                                    <button
                                      key={p.id}
                                      type="button"
                                      onClick={() => {
                                        setRegPlanId(p.id);
                                        if (p.id === 'starter') setRegBookingChannel('none');
                                        else if (regBookingChannel === 'none')
                                          setRegBookingChannel('platform');
                                      }}
                                      className={`p-2.5 rounded-xl border text-start transition-all flex items-center justify-between gap-2 ${
                                        active
                                          ? 'bg-white border-[#f15a29] text-[#1e2268] shadow-sm'
                                          : 'bg-white/60 border-orange-100 text-slate-600 hover:border-orange-300'
                                      }`}
                                    >
                                      <span className="text-xs font-extrabold truncate">
                                        {p.name}
                                      </span>
                                      <span
                                        dir="ltr"
                                        className={`text-xs font-mono-num font-extrabold shrink-0 ${
                                          active ? 'text-[#f15a29]' : 'text-slate-500'
                                        }`}
                                      >
                                        {pPrice}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div>
                              <label className="block text-xs font-bold text-[#1e2268] mb-1.5">
                                {tr('نظام الحجز المطلوب تفعيله', 'Etkinleştirilecek Randevu Sistemi', 'Booking Channel')}
                              </label>
                              <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                                {(
                                  [
                                    ['none', tr('تعريفي فقط', 'Tanıtım', 'Showcase')],
                                    ['whatsapp', tr('حجز واتساب', 'WhatsApp', 'WhatsApp')],
                                    ['platform', tr('حجز بالمنصة', 'Platform', 'Platform')],
                                  ] as [BookingChannel, string][]
                                ).map(([ch, label]) => (
                                  <button
                                    key={ch}
                                    type="button"
                                    onClick={() => setRegBookingChannel(ch)}
                                    className={`py-1.5 px-2 rounded-full border font-bold transition-colors ${
                                      regBookingChannel === ch
                                        ? 'bg-[#1e2268] text-white border-[#1e2268]'
                                        : 'bg-white text-slate-600 border-orange-100 hover:border-orange-300'
                                    }`}
                                  >
                                    {label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {(state.modules || []).some((m) => m.active) && (
                              <div className="space-y-1.5">
                                <label className="block text-xs font-bold text-[#1e2268]">
                                  {tr('خدمات إضافية (تُضاف لفاتورة الدفع)', 'Ek Hizmetler (faturaya eklenir)', 'Add-on Services')}
                                </label>
                                <div className="max-h-28 overflow-y-auto space-y-1 p-2 rounded-xl bg-white border border-orange-100">
                                  {(state.modules || [])
                                    .filter((m) => m.active)
                                    .map((mod) => {
                                      const checked = regSelectedModules.includes(mod.id);
                                      const mPrice =
                                        billingCycle === 'yearly'
                                          ? formatMoney(
                                              mod.priceYearlyTRY,
                                              currency,
                                              exchangeRate,
                                              mod.priceYearlyUSD
                                            )
                                          : formatMoney(
                                              mod.priceMonthlyTRY,
                                              currency,
                                              exchangeRate,
                                              mod.priceMonthlyUSD
                                            );
                                      return (
                                        <label
                                          key={mod.id}
                                          className="flex items-center justify-between gap-2 text-[11px] cursor-pointer py-1 px-1.5 rounded-lg hover:bg-[#fff5ef]"
                                        >
                                          <span className="flex items-center gap-2 min-w-0">
                                            <input
                                              type="checkbox"
                                              checked={checked}
                                              onChange={() =>
                                                setRegSelectedModules((prev) =>
                                                  prev.includes(mod.id)
                                                    ? prev.filter((id) => id !== mod.id)
                                                    : [...prev, mod.id]
                                                )
                                              }
                                              className="accent-[#f15a29] w-3.5 h-3.5 shrink-0"
                                            />
                                            <span className="text-[#1e2268] font-medium truncate">
                                              {mod.name}
                                            </span>
                                          </span>
                                          <span
                                            dir="ltr"
                                            className="font-mono-num text-[#f15a29] font-bold shrink-0"
                                          >
                                            +{mPrice}
                                          </span>
                                        </label>
                                      );
                                    })}
                                </div>
                              </div>
                            )}

                            <div className="pt-2.5 border-t border-orange-200/70 flex items-center justify-between text-xs">
                              <span className="text-[#1e2268] font-bold">
                                {tr('الإجمالي للدفع:', 'Ödenecek Toplam:', 'Total Due:')}
                              </span>
                              <span
                                dir="ltr"
                                className="font-mono-num font-extrabold text-[#f15a29] text-sm"
                              >
                                {paidOrderTotalDisplay} /{' '}
                                {billingCycle === 'yearly'
                                  ? tr('سنوياً', 'yıl', 'yr')
                                  : tr('شهرياً', 'ay', 'mo')}
                              </span>
                            </div>
                          </div>
                        )}

                        <div>
                          <label className="block text-xs font-bold text-[#1e2268] mb-1">
                            {tr('رقم الجوال / الواتساب', 'Telefon / WhatsApp', 'Phone / WhatsApp')}
                          </label>
                          <input
                            type="tel"
                            required
                            value={regPhone}
                            onChange={(e) => setRegPhone(e.target.value)}
                            placeholder="+90 53X XXX XX XX"
                            dir="ltr"
                            className="w-full px-3.5 py-2.5 bg-[#fff9f5] border border-orange-200/80 text-[#1e2268] rounded-xl text-start font-mono-num text-xs focus:outline-none focus:border-[#f15a29] focus:bg-white focus:ring-2 focus:ring-orange-200/60"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#1e2268] mb-1">
                            {tr('البريد الإلكتروني للدخول', 'Giriş E-posta Adresi', 'Sign-In Email')}
                          </label>
                          <input
                            type="email"
                            required
                            value={regEmail}
                            onChange={(e) => setRegEmail(e.target.value)}
                            placeholder="owner@business.com"
                            dir="ltr"
                            className="w-full px-3.5 py-2.5 bg-[#fff9f5] border border-orange-200/80 text-[#1e2268] rounded-xl text-start font-mono-num text-xs focus:outline-none focus:border-[#f15a29] focus:bg-white focus:ring-2 focus:ring-orange-200/60"
                          />
                        </div>

                        {!(
                          auth.currentUser?.email &&
                          auth.currentUser.email.toLowerCase() === regEmail.trim().toLowerCase()
                        ) && (
                          <div>
                            <label className="block text-xs font-bold text-[#1e2268] mb-1">
                              {tr('كلمة المرور', 'Şifre', 'Password')}
                            </label>
                            <input
                              type="password"
                              required
                              minLength={6}
                              value={regPassword}
                              onChange={(e) => setRegPassword(e.target.value)}
                              placeholder={tr('6 أحرف أو أرقام على الأقل', 'En az 6 karakter', 'At least 6 characters')}
                              dir="ltr"
                              className="w-full px-3.5 py-2.5 bg-[#fff9f5] border border-orange-200/80 text-[#1e2268] rounded-xl text-start text-xs focus:outline-none focus:border-[#f15a29] focus:bg-white focus:ring-2 focus:ring-orange-200/60"
                            />
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={googleBusy}
                          className="w-full py-3 px-5 bg-gradient-to-r from-[#ff723f] to-[#f15a29] hover:from-[#ff8555] hover:to-[#e0481e] disabled:opacity-60 text-white text-sm font-extrabold rounded-full transition-all hover:-translate-y-0.5 mt-2 inline-flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25"
                        >
                          {regMode === 'paid' && <CreditCard className="w-4 h-4" />}
                          <span>
                            {googleBusy
                              ? tr('جارٍ إنشاء الحساب...', 'Hesap oluşturuluyor...', 'Creating account...')
                              : !trialEnabled || regMode === 'paid'
                              ? tr(
                                  `إنشاء الحساب والانتقال للدفع (${paidOrderTotalDisplay})`,
                                  `Hesap Oluştur ve Ödemeye Geç (${paidOrderTotalDisplay})`,
                                  `Create Account & Checkout (${paidOrderTotalDisplay})`
                                )
                              : tr(
                                  `ابدأ التجربة المجانية (${trialDays} أيام — عرض فقط)`,
                                  `Ücretsiz Denemeyi Başlat (${trialDays} Gün)`,
                                  `Start Free Trial (${trialDays} days)`
                                )}
                          </span>
                        </button>
                      </form>
                    </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
