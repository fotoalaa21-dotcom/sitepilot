import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AuthSession,
  Booking,
  BookingStatus,
  BookingTheme,
  CatalogItem,
  FaqItem,
  OfferItem,
  PlatformState,
  ReviewItem,
  ServiceItem,
  StaffMember,
  Tenant,
  TenantFontFamily,
} from '../types';
import {
  ARABIC_WEEKDAYS,
  BOOKING_CHANNEL_META,
  COVER_PRESETS,
  WEBSITE_TEMPLATE_META,
  createInvoiceRecord,
  daysRemaining,
  formatTimeArabic,
  generateTimeSlotsForDate,
  getEffectiveSubscriptionState,
  todayISO,
} from '../store/platformStore';
import {
  buildBookingUrl,
  buildDashboardBookingUrl,
  buildReceiptUrl,
  navigateTo,
  savePostLoginRedirect,
} from '../utils/router';
import {
  createCloudBookingAtomic,
  markBookingPersistedInCloud,
  revokeCloudBookingReceipt,
  updateCloudBookingStatus,
} from '../utils/bookingEngine';
import {
  buildSubsiteFolder,
  getCloudinaryConfig,
  uploadImageToCloudinary,
} from '../utils/cloudinary';
import {
  DEFAULT_USD_TO_TRY_RATE,
  formatMoney,
  resolveCustomerDisplayCurrency,
  tryToUsd,
  usdToTry,
} from '../utils/formatters';
import {
  fetchMainSiteSubscriptionStatus,
  requestRenewalOnMainSite,
  startMainSiteCardPayment,
  syncOrderWithMainSite,
} from '../utils/mainSiteBridge';
import { ArabicDatePicker, formatReadableDate } from '../components/ArabicDatePicker';
import { BrandEmblem } from '../components/BrandEmblem';
import { PlatformNotificationBell } from '../components/PlatformNotificationBell';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { auth, resendVerificationEmailUnified } from '../firebase';

const TenantAnalyticsTab = lazyWithRetry(() =>
  import('../components/TenantAnalyticsTab').then((m) => ({ default: m.TenantAnalyticsTab }))
);
const TenantLivePreview = lazyWithRetry(() =>
  import('../components/TenantLivePreview').then((m) => ({ default: m.TenantLivePreview }))
);

const TenantLazyFallback: React.FC = () => (
  <div className="rounded-2xl border border-[#e6ecf5] bg-white p-10 flex flex-col items-center justify-center gap-3 text-xs font-bold text-slate-500">
    <div className="w-7 h-7 rounded-full border-2 border-[#f15a29]/25 border-t-[#f15a29] animate-spin" />
    <span>جارٍ تحميل القسم...</span>
  </div>
);
import {
  buildOwnerWhatsappConfirmUrl,
  enableOwnerMobilePush,
  fetchSingleBookingFromCloud,
  getCurrentPushSubscription,
  getNotificationPermission,
  isPushSupported,
  sendTestOwnerPush,
} from '../utils/notifications';
import {
  generateNextMagicDescription,
  generateNextMagicTagline,
} from '../utils/taglineMagic';
import {
  BarChart3,
  BellRing,
  Calendar,
  CalendarOff,
  Check,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  Globe,
  Image as ImageIcon,
  LayoutDashboard,
  List,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Palette,
  PauseCircle,
  PlayCircle,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Scissors,
  Send,
  Star,
  Trash2,
  Upload,
  Users,
  Wand2,
  X,
  Megaphone,
  UserPlus,
} from 'lucide-react';
import {
  buildBioCardUrl,
  downloadTenantVCard,
  isPromoBannerActive,
} from '../utils/tenantExtras';

interface TenantDashboardPageProps {
  state: PlatformState;
  session: AuthSession | null;
  authReady?: boolean;
  impersonateTenantId?: string;
  initialTab?: string;
  initialBookingId?: string;
  onUpdateState: (next: PlatformState) => void;
  onLogout: () => void | Promise<void>;
  onNotify: (msg: string) => void;
  onRefreshVerifiedSession?: () => Promise<void>;
}

type TenantTab =
  | 'overview'
  | 'bookings'
  | 'customers'
  | 'analytics'
  | 'services'
  | 'gallery'
  | 'reviews'
  | 'schedule'
  | 'identity'
  | 'share'
  | 'subscription';

const STATUS_LABELS: Record<BookingStatus, { label: string; colorClass: string }> = {
  pending: { label: 'قيد الانتظار', colorClass: 'text-amber-400' },
  confirmed: { label: 'مؤكد', colorClass: 'text-emerald-400' },
  completed: { label: 'مكتمل', colorClass: 'text-slate-300' },
  cancelled: { label: 'ملغي', colorClass: 'text-rose-400' },
};

export const TenantDashboardPage: React.FC<TenantDashboardPageProps> = ({
  state,
  session,
  authReady = true,
  impersonateTenantId,
  initialTab,
  initialBookingId,
  onUpdateState,
  onLogout,
  onNotify,
  onRefreshVerifiedSession,
}) => {
  const [verifyBusy, setVerifyBusy] = useState<'resend' | 'check' | null>(null);
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TenantTab>(() => {
    const queryParams =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const tab = initialTab || queryParams?.get('tab') || '';
    const bookingId = initialBookingId || queryParams?.get('bookingId') || '';
    if (bookingId || tab === 'bookings') return 'bookings';
    if (tab === 'subscription') return 'subscription';
    return 'overview';
  });
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(() => {
    if (initialBookingId) return initialBookingId;
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('bookingId') || null;
  });
  const [loadingDeepLinkedBooking, setLoadingDeepLinkedBooking] = useState(false);
  const [deepLinkNotFound, setDeepLinkNotFound] = useState(false);

  // Booking Filters & Calendar View
  const [dateScope, setDateScope] = useState<'today' | 'upcoming' | 'all'>(() => {
    if (initialBookingId) return 'all';
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('bookingId')) {
      return 'all';
    }
    return 'today';
  });
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingsViewMode, setBookingsViewMode] = useState<'list' | 'calendar'>('list');
  const [calendarMonth, setCalendarMonth] = useState<string>(() => todayISO().slice(0, 7));
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string>(() => todayISO());
  const [customerSearch, setCustomerSearch] = useState('');

  // Manual Booking Modal
  const [showManualModal, setShowManualModal] = useState(false);
  const [mCustomerName, setMCustomerName] = useState('');
  const [mCustomerPhone, setMCustomerPhone] = useState('');
  const [mServiceId, setMServiceId] = useState('');
  const [mDate, setMDate] = useState(todayISO());
  const [mTime, setMTime] = useState('12:00');
  const [mNotes, setMNotes] = useState('');
  const [mError, setMError] = useState('');

  // Service Modal
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [sTitle, setSTitle] = useState('');
  const [sDuration, setSDuration] = useState(30);
  const [sPriceTRY, setSPriceTRY] = useState(0);
  const [sDesc, setSDesc] = useState('');
  const [sActive, setSActive] = useState(true);

  // Closed date input & Pro hour-block date picker
  const [newClosedDate, setNewClosedDate] = useState('');
  const [manageHoursDate, setManageHoursDate] = useState(todayISO());

  // QR Copy & Custom Domain request state
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedBioUrl, setCopiedBioUrl] = useState(false);
  const [domainRequestInput, setDomainRequestInput] = useState('');

  // Gallery & Cover upload state
  const [newGalleryCaption, setNewGalleryCaption] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);

  // Customer Reviews form state
  const [revAuthor, setRevAuthor] = useState('');
  const [revRating, setRevRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [revSource, setRevSource] = useState('عميل مؤكد');
  const [revComment, setRevComment] = useState('');

  // Add-on Team / Catalog / Offers & FAQs form states
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState('');
  const [staffBio, setStaffBio] = useState('');
  const [catCategory, setCatCategory] = useState('');
  const [catTitle, setCatTitle] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catPriceTRY, setCatPriceTRY] = useState(0);
  const [catImageUrl, setCatImageUrl] = useState('');
  const [uploadingCatalogImg, setUploadingCatalogImg] = useState(false);
  const [offerTitle, setOfferTitle] = useState('');
  const [offerBadge, setOfferBadge] = useState('عرض خاص');
  const [offerDetails, setOfferDetails] = useState('');
  const [offerValidUntil, setOfferValidUntil] = useState('');
  const [faqQuestion, setFaqQuestion] = useState('');
  const [faqAnswer, setFaqAnswer] = useState('');

  // Renewal / Paid Upgrade & Checkout form
  const [renewPlanId, setRenewPlanId] = useState<'starter' | 'booking_pro' | 'enterprise'>(
    'booking_pro'
  );
  const [renewMonths, setRenewMonths] = useState(1);
  const [renewAddonIds, setRenewAddonIds] = useState<string[]>([]);
  const [renewNote, setRenewNote] = useState('');
  const [pendingPaymentOrder, setPendingPaymentOrder] = useState<{
    invoiceNumber: string;
    planId: string;
    planName: string;
    months: number;
    addons: string[];
    totalDisplay: string;
    amountTRY: number;
    amountUSD: number;
  } | null>(null);
  const [renewCardPayBusy, setRenewCardPayBusy] = useState(false);
  const [renewCardPayError, setRenewCardPayError] = useState('');
  const [refreshSubBusy, setRefreshSubBusy] = useState(false);

  // Support Ticket form (direct messaging to Master Admin Inbox)
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');

  // Resolve active tenant with strict isolation
  const isMasterImpersonating = session?.role === 'master' && !!impersonateTenantId;
  const resolvedTenantId = isMasterImpersonating
    ? impersonateTenantId
    : session?.role === 'tenant'
    ? session.tenantId
    : undefined;

  const tenant = state.tenants.find((t) => t.id === resolvedTenantId);
  const stateRef = useRef(state);
  const [ownerPushSubscribed, setOwnerPushSubscribed] = useState(false);
  const [ownerPushBusy, setOwnerPushBusy] = useState(false);
  const [tenantDraft, setTenantDraft] = useState<Tenant | null>(() => tenant || null);
  const [tenantDraftDirty, setTenantDraftDirty] = useState(false);
  const lastDraftTenantIdRef = useRef<string | undefined>(tenant?.id);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    if (!tenant) {
      setTenantDraft(null);
      setTenantDraftDirty(false);
      lastDraftTenantIdRef.current = undefined;
      return;
    }
    if (lastDraftTenantIdRef.current !== tenant.id || !tenantDraftDirty) {
      setTenantDraft(tenant);
      setTenantDraftDirty(false);
      lastDraftTenantIdRef.current = tenant.id;
    }
  }, [tenant, tenantDraftDirty]);

  useEffect(() => {
    if (!tenant?.id || isMasterImpersonating || !isPushSupported()) return;
    let active = true;
    getCurrentPushSubscription().then((sub) => {
      if (active) {
        setOwnerPushSubscribed(Boolean(sub) && getNotificationPermission() === 'granted');
      }
    });
    return () => {
      active = false;
    };
  }, [tenant?.id, isMasterImpersonating]);

  const handleIncomingLiveBooking = useCallback(
    (incomingBooking: Booking) => {
      markBookingPersistedInCloud(incomingBooking.id);
      const latest = stateRef.current;
      if (latest.bookings.some((b) => b.id === incomingBooking.id)) return;
      onUpdateState({
        ...latest,
        bookings: [incomingBooking, ...latest.bookings],
      });
    },
    [onUpdateState]
  );

  // Sync deep-link props (?tab=bookings&bookingId=...) when notifications or navigation update the route
  useEffect(() => {
    const queryParams =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const requestedTab = initialTab || queryParams?.get('tab') || '';
    const requestedBookingId = initialBookingId || queryParams?.get('bookingId') || '';

    if (requestedBookingId) {
      setActiveTab('bookings');
      setBookingsViewMode('list');
      setDateScope('all');
      setStatusFilter('all');
      setBookingSearch('');
      setSelectedBookingId(requestedBookingId);
      setDeepLinkNotFound(false);
    } else if (requestedTab === 'bookings') {
      setActiveTab('bookings');
    } else if (requestedTab === 'subscription') {
      setActiveTab('subscription');
    }
  }, [initialTab, initialBookingId]);

  // Preserve deep-link target across authentication without altering Firebase Auth / SSO
  useEffect(() => {
    if (session && tenant) return;
    if (typeof window === 'undefined') return;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (window.location.pathname === '/dashboard' && window.location.search) {
      savePostLoginRedirect(currentUrl);
    }
  }, [session, tenant]);

  // Cold-open fallback: fetch 1 single booking document from Firestore if not in local state yet
  useEffect(() => {
    if (!session || !tenant?.id || !selectedBookingId) return;
    const existsLocally = stateRef.current.bookings.some(
      (b) => b.id === selectedBookingId && b.tenantId === tenant.id
    );
    if (existsLocally) {
      setLoadingDeepLinkedBooking(false);
      setDeepLinkNotFound(false);
      return;
    }

    let active = true;
    setLoadingDeepLinkedBooking(true);
    setDeepLinkNotFound(false);

    fetchSingleBookingFromCloud(tenant.id, selectedBookingId)
      .then((fetched) => {
        if (!active) return;
        if (!fetched) {
          setDeepLinkNotFound(true);
          return;
        }
        markBookingPersistedInCloud(fetched.id);
        const latest = stateRef.current;
        if (!latest.bookings.some((b) => b.id === fetched.id)) {
          onUpdateState({
            ...latest,
            bookings: [fetched, ...latest.bookings],
          });
        }
        setDeepLinkNotFound(false);
      })
      .finally(() => {
        if (active) setLoadingDeepLinkedBooking(false);
      });

    return () => {
      active = false;
    };
  }, [session, tenant?.id, selectedBookingId, onUpdateState]);

  const closeBookingDetailsModal = useCallback(() => {
    setSelectedBookingId(null);
    setDeepLinkNotFound(false);
    if (typeof window !== 'undefined' && window.location.search.includes('bookingId=')) {
      window.history.replaceState({}, '', '/dashboard?tab=bookings');
    }
  }, []);

  if (!authReady) {
    return (
      <main
        id="main-content"
        className="min-h-screen bg-[#f8f9fc] text-[#1e2268] flex items-center justify-center p-6"
      >
        <div className="flex flex-col items-center gap-3 text-xs text-slate-600 font-semibold">
          <BrandEmblem className="w-11 h-9 mb-1" />
          <div className="w-7 h-7 rounded-full border-2 border-[#ff723f]/25 border-t-[#f15a29] animate-spin" />
          <span>جارٍ استعادة جلستك المحفوظة...</span>
        </div>
      </main>
    );
  }

  // Unauthenticated or wrong role guard
  if (!session || !tenant) {
    const queryParams =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const requestedTab = initialTab || queryParams?.get('tab') || '';
    const requestedBookingId = initialBookingId || queryParams?.get('bookingId') || '';
    const wantsRenewal = requestedTab === 'subscription';
    const wantsBooking = requestedTab === 'bookings' || Boolean(requestedBookingId);

    const loginParams = new URLSearchParams({ auth: 'login' });
    if (requestedTab) loginParams.set('tab', requestedTab);
    else if (requestedBookingId) loginParams.set('tab', 'bookings');
    if (requestedBookingId) loginParams.set('bookingId', requestedBookingId);
    const loginTarget = `/?${loginParams.toString()}`;
    const postLoginTarget = wantsBooking
      ? buildDashboardBookingUrl(requestedBookingId || undefined)
      : wantsRenewal
      ? '/dashboard?tab=subscription'
      : '/dashboard';

    return (
      <main
        id="main-content"
        className="min-h-screen bg-[#fff9f5] flex items-center justify-center p-6 text-[#1e2268]"
      >
        <div className="max-w-sm w-full bg-white border border-slate-200/80 rounded-3xl overflow-hidden text-center shadow-2xl shadow-indigo-950/10">
          <div
            className="px-7 py-6 text-white relative overflow-hidden flex flex-col items-center gap-2.5"
            style={{
              background: 'linear-gradient(125deg, #ff6c4c 0%, #ff8d4a 60%, #ffa75b 100%)',
            }}
          >
            <div className="pointer-events-none absolute -top-10 -left-10 w-32 h-32 rounded-full bg-white/15" />
            <div className="relative z-10 w-11 h-11 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <BrandEmblem inverted className="w-7 h-5" />
            </div>
            <h1 className="relative z-10 text-lg font-extrabold text-white">
              {wantsRenewal
                ? 'دخول صاحب الموقع لتجديد الباقة'
                : wantsBooking
                ? 'دخول صاحب الموقع لعرض الحجز'
                : 'يرجى تسجيل الدخول أولاً'}
            </h1>
          </div>

          <div className="p-7 space-y-5">
            <p className="text-xs text-slate-600 leading-relaxed">
              {wantsRenewal
                ? 'سجّل الدخول بحسابك للانتقال مباشرة إلى صفحة تجديد الباقة وإعادة تفعيل موقعك فوراً.'
                : wantsBooking
                ? 'سجّل الدخول بحسابك للانتقال مباشرة إلى تفاصيل الحجز المطلوب وتأكيده فوراً.'
                : 'لوحة المدير مخصصة لأصحاب الأنشطة المشتركين فقط. سجّل دخولك من الصفحة الرئيسية للوصول إلى لوحتك المعزولة.'}
            </p>
            <button
              type="button"
              onClick={() => {
                savePostLoginRedirect(postLoginTarget);
                navigateTo(loginTarget);
              }}
              className="w-full py-3 px-4 bg-gradient-to-r from-[#ff723f] to-[#f15a29] hover:from-[#ff8555] hover:to-[#e0481e] text-white text-sm font-extrabold rounded-full transition-all shadow-lg shadow-orange-500/25 cursor-pointer"
            >
              {wantsRenewal
                ? 'تسجيل الدخول وتجديد الباقة'
                : wantsBooking
                ? 'تسجيل الدخول وعرض الحجز'
                : 'الذهاب لتسجيل الدخول'}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('/')}
              className="w-full text-xs font-bold text-slate-500 hover:text-[#1e2268] transition-colors cursor-pointer"
            >
              العودة إلى الصفحة الرئيسية
            </button>
          </div>
        </div>
      </main>
    );
  }

  // Strictly filtered bookings for THIS tenant only (tenant isolation)
  const myBookings = state.bookings.filter((b) => b.tenantId === tenant.id);
  const today = todayISO();

  const pendingCount = myBookings.filter((b) => b.status === 'pending').length;
  const confirmedCount = myBookings.filter((b) => b.status === 'confirmed').length;
  const completedCount = myBookings.filter((b) => b.status === 'completed').length;
  const cancelledCount = myBookings.filter((b) => b.status === 'cancelled').length;
  const todayBookings = myBookings.filter((b) => b.date === today && b.status !== 'cancelled');

  const filteredBookings = myBookings
    .filter((b) => {
      if (dateScope === 'today' && b.date !== today) return false;
      if (dateScope === 'upcoming' && b.date < today) return false;
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      const q = bookingSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        b.customerName.toLowerCase().includes(q) ||
        b.customerPhone.toLowerCase().includes(q) ||
        b.serviceTitle.toLowerCase().includes(q) ||
        b.referenceCode.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  const effSub = getEffectiveSubscriptionState(tenant);

  // Aggregate unique customers from this tenant's bookings
  const customerDirectory = (() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        phone: string;
        totalBookings: number;
        completedCount: number;
        totalSpendTRY: number;
        lastDate: string;
        lastService: string;
      }
    >();
    for (const b of myBookings) {
      const cleanPhone = (b.customerPhone || '').replace(/[^0-9]/g, '');
      const key = cleanPhone || b.customerName.trim().toLowerCase() || b.id;
      const existing = map.get(key);
      const spend = b.status === 'cancelled' ? 0 : Number(b.priceTRY) || 0;
      if (!existing) {
        map.set(key, {
          key,
          name: b.customerName,
          phone: b.customerPhone,
          totalBookings: 1,
          completedCount: b.status === 'completed' || b.status === 'confirmed' ? 1 : 0,
          totalSpendTRY: spend,
          lastDate: b.date,
          lastService: b.serviceTitle,
        });
      } else {
        existing.totalBookings += 1;
        if (b.status === 'completed' || b.status === 'confirmed') existing.completedCount += 1;
        existing.totalSpendTRY += spend;
        if (b.date >= existing.lastDate) {
          existing.lastDate = b.date;
          existing.lastService = b.serviceTitle;
          if (b.customerName) existing.name = b.customerName;
          if (b.customerPhone) existing.phone = b.customerPhone;
        }
      }
    }
    const q = customerSearch.trim().toLowerCase();
    return Array.from(map.values())
      .filter((c) => {
        if (!q) return true;
        return c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q);
      })
      .sort((a, b) => b.lastDate.localeCompare(a.lastDate));
  })();
  const remDays = daysRemaining(tenant.subscriptionEnd);
  const currentPlan = state.plans.find((p) => p.id === tenant.planId);
  const publicBookingUrl = buildBookingUrl(tenant.slug);

  const bookingChannel = tenant.permissions?.bookingChannel || 'platform';
  const isShowcaseOnly = bookingChannel === 'none';
  const isPlatformBooking = bookingChannel === 'platform';
  const allowGallery = tenant.permissions?.allowGallery ?? true;
  const allowScheduleControl = Boolean(tenant.permissions?.allowScheduleControl);
  const allowReviews = Boolean(tenant.permissions?.allowReviews);
  const allowAnalytics = Boolean(tenant.permissions?.allowAnalytics);
  const allowStaffBooking = Boolean(tenant.permissions?.allowStaffBooking);
  const allowMenuCatalog = Boolean(tenant.permissions?.allowMenuCatalog);
  const allowOffersFaq = Boolean(tenant.permissions?.allowOffersFaq);
  const allowTurkishLang = Boolean(tenant.permissions?.allowTurkishLang);
  const canEditSchedule = isMasterImpersonating || allowScheduleControl;
  const canManageReviews = isMasterImpersonating || allowReviews;
  const canViewAnalytics = isMasterImpersonating || allowAnalytics;
  const canManageStaff = isMasterImpersonating || allowStaffBooking;
  const canManageCatalog = isMasterImpersonating || allowMenuCatalog;
  const canManageOffersFaq = isMasterImpersonating || allowOffersFaq;
  const canManageLanguages = isMasterImpersonating || allowTurkishLang;
  const effectiveTab: TenantTab = activeTab;

  const activeTenant = tenantDraft && tenant && tenantDraft.id === tenant.id ? tenantDraft : tenant;

  const updateTenantDraft = (updater: (prev: Tenant) => Partial<Tenant>) => {
    setTenantDraft((prev) => {
      const base = prev || tenant;
      if (!base) return prev;
      return { ...base, ...updater(base) };
    });
    setTenantDraftDirty(true);
  };

  const handleSaveTenantDraft = () => {
    if (!tenantDraft) return;
    updateMyTenant(() => tenantDraft);
    setTenantDraftDirty(false);
    onNotify('تم حفظ جميع تعديلاتك في السحابة بنجاح.');
  };

  const handleResetTenantDraft = () => {
    setTenantDraft(tenant);
    setTenantDraftDirty(false);
    onNotify('تم إلغاء التعديلات غير المحفوظة.');
  };

  const handleToggleBlockHour = (dateStr: string, timeStr: string) => {
    if (!canEditSchedule) return;
    updateTenantDraft((prev) => {
      const currentMap = prev.schedule.blockedSlots || {};
      const dayList = currentMap[dateStr] || [];
      const exists = dayList.includes(timeStr);
      const nextDayList = exists
        ? dayList.filter((t) => t !== timeStr)
        : [...dayList, timeStr].sort();
      return {
        schedule: {
          ...prev.schedule,
          blockedSlots: {
            ...currentMap,
            [dateStr]: nextDayList,
          },
        },
      };
    });
  };

  // Safe tenant updater — strips subscription & permission fields so a tenant can NEVER self-modify them!
  const updateMyTenant = (updater: (prev: Tenant) => Partial<Tenant>) => {
    const patch = updater(tenant);
    const {
      subscriptionStatus: _s,
      subscriptionEnd: _e,
      planId: _p,
      ownerUid: _u,
      customDomain: _d,
      permissions: _perm,
      ...safePatch
    } = patch;

    const nextTenants = state.tenants.map((t) =>
      t.id === tenant.id ? { ...t, ...safePatch } : t
    );
    setTenantDraft((prev) => (prev && prev.id === tenant.id ? { ...prev, ...safePatch } : prev));
    onUpdateState({ ...state, tenants: nextTenants });
  };

  const handleBookingStatus = async (bookingId: string, nextStatus: BookingStatus) => {
    const target = state.bookings.find((b) => b.id === bookingId && b.tenantId === tenant.id);
    if (!target || target.status === nextStatus) return;

    const nextBookings = state.bookings.map((b) =>
      b.id === bookingId && b.tenantId === tenant.id ? { ...b, status: nextStatus } : b
    );
    onUpdateState({ ...state, bookings: nextBookings });

    const syncRes = await updateCloudBookingStatus({
      tenantId: tenant.id,
      bookingId: target.id,
      nextStatus,
      receiptToken: target.receiptToken,
      staffMemberId: target.staffMemberId,
      date: target.date,
    });

    if (syncRes.ok) {
      onNotify(`تم تحديث حالة الحجز ورابط الإيصال سحابياً إلى «${STATUS_LABELS[nextStatus].label}».`);
    } else {
      onNotify(`تم تحديث الحالة محلياً إلى «${STATUS_LABELS[nextStatus].label}» (ملاحظة سحابية: ${syncRes.error || 'تعذّر المزامنة'}).`);
    }
  };

  const handleRevokeBookingReceipt = async (bookingId: string) => {
    const target = state.bookings.find((b) => b.id === bookingId && b.tenantId === tenant.id);
    if (!target?.receiptToken) return;
    const res = await revokeCloudBookingReceipt(target.receiptToken);
    const nextBookings = state.bookings.map((b) =>
      b.id === bookingId && b.tenantId === tenant.id ? { ...b, receiptRevoked: true } : b
    );
    onUpdateState({ ...state, bookings: nextBookings });
    if (res.ok) {
      onNotify('تم إلغاء رابط إيصال الحجز بنجاح ولم يعد متاحاً للعرض.');
    } else {
      onNotify(`تم تعليم الرابط كملغى محلياً (${res.error || 'تعذّر التحديث السحابي'}).`);
    }
  };

  const openAddService = () => {
    setEditingService(null);
    setSTitle('');
    setSDuration(30);
    setSPriceTRY(0);
    setSDesc('');
    setSActive(true);
    setShowServiceModal(true);
  };

  const openEditService = (srv: ServiceItem) => {
    setEditingService(srv);
    setSTitle(srv.title);
    setSDuration(srv.duration);
    setSPriceTRY(srv.priceTRY);
    setSDesc(srv.description);
    setSActive(srv.active);
    setShowServiceModal(true);
  };

  const handleSaveService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sTitle.trim()) return;

    if (editingService) {
      updateMyTenant((prev) => ({
        services: prev.services.map((s) =>
          s.id === editingService.id
            ? {
                ...s,
                title: sTitle.trim(),
                duration: Number(sDuration) || 0,
                priceTRY: Number(sPriceTRY) || 0,
                priceUSD: 0,
                description: sDesc.trim(),
                active: sActive,
              }
            : s
        ),
      }));
      onNotify('تم تحديث بيانات الخدمة بنجاح.');
    } else {
      const created: ServiceItem = {
        id: `srv-${Date.now()}`,
        title: sTitle.trim(),
        duration: Number(sDuration) || 0,
        priceTRY: Number(sPriceTRY) || 0,
        priceUSD: 0,
        description: sDesc.trim(),
        active: sActive,
      };
      updateMyTenant((prev) => ({ services: [...prev.services, created] }));
      onNotify('تمت إضافة الخدمة الجديدة.');
    }
    setShowServiceModal(false);
  };

  const handleToggleServiceActive = (srvId: string) => {
    const targetSrv = tenant.services.find((s) => s.id === srvId);
    updateMyTenant((prev) => ({
      services: prev.services.map((s) => (s.id === srvId ? { ...s, active: !s.active } : s)),
    }));
    if (targetSrv) {
      onNotify(
        !targetSrv.active
          ? `تم تفعيل خدمة «${targetSrv.title}» للظهور في موقعك.`
          : `تم إيقاف خدمة «${targetSrv.title}» مؤقتاً.`
      );
    }
  };

  const handleDeleteService = (srvId: string) => {
    if (tenant.services.length <= 1) {
      onNotify('يجب الاحتفاظ بخدمة واحدة على الأقل في القائمة.');
      return;
    }
    updateMyTenant((prev) => ({
      services: prev.services.filter((s) => s.id !== srvId),
    }));
    onNotify('تم حذف الخدمة.');
  };

  const handleToggleWorkingDay = (dayIndex: number) => {
    updateTenantDraft((prev) => {
      const exists = prev.schedule.workingDays.includes(dayIndex);
      const nextDays = exists
        ? prev.schedule.workingDays.filter((d) => d !== dayIndex)
        : [...prev.schedule.workingDays, dayIndex];
      return {
        schedule: { ...prev.schedule, workingDays: nextDays },
      };
    });
  };

  const handleAddClosedDate = () => {
    const currentClosed = activeTenant.schedule.closedDates || [];
    if (!newClosedDate || currentClosed.includes(newClosedDate)) return;
    updateTenantDraft((prev) => ({
      schedule: {
        ...prev.schedule,
        closedDates: [...prev.schedule.closedDates, newClosedDate].sort(),
      },
    }));
    setNewClosedDate('');
  };

  const handleRemoveClosedDate = (dateStr: string) => {
    updateTenantDraft((prev) => ({
      schedule: {
        ...prev.schedule,
        closedDates: prev.schedule.closedDates.filter((d) => d !== dateStr),
      },
    }));
  };

  const handleManualBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setMError('');
    const serviceId = mServiceId || tenant.services[0]?.id;
    if (!serviceId) return;

    const cloudRes = await createCloudBookingAtomic({
      tenant,
      serviceId,
      date: mDate,
      time: mTime,
      customerName: mCustomerName,
      customerPhone: mCustomerPhone,
      notes: mNotes,
      source: 'manual',
      status: 'confirmed',
    });

    if (!cloudRes.ok) {
      if (cloudRes.code === 'SLOT_CONFLICT' || cloudRes.code === 'INVALID_INPUT' || cloudRes.code === 'DUPLICATE_IN_FLIGHT') {
        setMError(cloudRes.error);
        return;
      }
      setMError(cloudRes.error);
      return;
    }

    const alreadyExists = state.bookings.some((b) => b.id === cloudRes.booking.id);
    if (!alreadyExists) {
      onUpdateState({
        ...state,
        bookings: [cloudRes.booking, ...state.bookings],
      });
    }
    setShowManualModal(false);
    setMCustomerName('');
    setMCustomerPhone('');
    setMNotes('');
    onNotify(`تم تسجيل الحجز اليدوي رقم ${cloudRes.booking.referenceCode} وحفظه سحابياً بنجاح.`);
  };

  const handleCopyBookingUrl = () => {
    navigator.clipboard.writeText(publicBookingUrl).catch(() => {});
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2500);
    onNotify('تم نسخ رابط موقعك العام بنجاح.');
  };

  const exchangeRate = state.settings.usdToTryRate || DEFAULT_USD_TO_TRY_RATE;
  const displayCurrency = resolveCustomerDisplayCurrency('ar');
  const cloudinaryRoot = getCloudinaryConfig(state.settings).rootFolder;
  const coverFolderPath = buildSubsiteFolder(tenant.slug, 'cover', cloudinaryRoot);
  const galleryFolderPath = buildSubsiteFolder(tenant.slug, 'gallery', cloudinaryRoot);

  const handleUploadCoverFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const res = await uploadImageToCloudinary(file, {
        tenantSlug: tenant.slug,
        section: 'cover',
        settings: state.settings,
      });
      updateMyTenant(() => ({ coverImage: res.url }));
      onNotify(
        res.storage === 'cloudinary'
          ? `تم رفع صورة الغلاف سحابياً داخل مجلد (${res.folder}).`
          : 'تم تحديث صورة الغلاف محلياً (بانتظار ربط مفاتيح Cloudinary في لوحة الماستر).'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذّر رفع صورة الغلاف.');
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  };

  const selectedRenewPlan = state.plans.find((p) => p.id === renewPlanId) || state.plans[0];
  const selectedRenewAddons = (state.modules || []).filter((m) => renewAddonIds.includes(m.id));
  const renewPlanUsdTotal = selectedRenewPlan
    ? renewMonths >= 12
      ? selectedRenewPlan.priceYearlyUSD
      : selectedRenewPlan.priceMonthlyUSD * renewMonths
    : 0;
  const renewAddonsUsdTotal = selectedRenewAddons.reduce((sum, m) => {
    const mUsd =
      renewMonths >= 12
        ? m.priceYearlyUSD ?? tryToUsd(m.priceYearlyTRY, exchangeRate)
        : (m.priceMonthlyUSD ?? tryToUsd(m.priceMonthlyTRY, exchangeRate)) * renewMonths;
    return sum + mUsd;
  }, 0);
  const renewTotalUSD = renewPlanUsdTotal + renewAddonsUsdTotal;
  const renewTotalTRY = usdToTry(renewTotalUSD, exchangeRate);
  const renewTotalDisplay = formatMoney(renewTotalTRY, displayCurrency, exchangeRate, renewTotalUSD);

  const handleSubmitRenewal = (e: React.FormEvent) => {
    e.preventDefault();
    const addonLabels = selectedRenewAddons.map((m) => m.name);
    const composedNote = [
      addonLabels.length > 0 ? `الخدمات الإضافية المطلوبة: ${addonLabels.join('، ')}` : '',
      renewNote.trim(),
    ]
      .filter(Boolean)
      .join(' — ');

    const newReq = {
      id: `ren-${Date.now()}`,
      tenantId: tenant.id,
      tenantName: tenant.name,
      requestedPlanId: renewPlanId,
      months: renewMonths,
      note: composedNote,
      status: 'pending' as const,
      createdAt: today,
    };

    const nextWithInvoice = createInvoiceRecord(
      {
        ...state,
        renewalRequests: [newReq, ...state.renewalRequests],
      },
      {
        tenantId: tenant.id,
        tenantName: tenant.name,
        planId: renewPlanId,
        planName: selectedRenewPlan?.name || renewPlanId,
        amountTRY: renewTotalTRY,
        paymentMethod: 'بطاقة ائتمان',
        status: 'pending',
        periodLabel: `ترقية/تجديد (${renewMonths} شهر)`,
        notes: composedNote || undefined,
      }
    );

    const invNo = nextWithInvoice.invoices[0]?.invoiceNumber || `ORD-${Date.now().toString().slice(-5)}`;
    onUpdateState(nextWithInvoice);
    setRenewCardPayError('');
    setPendingPaymentOrder({
      invoiceNumber: invNo,
      planId: renewPlanId,
      planName: selectedRenewPlan?.name || renewPlanId,
      months: renewMonths,
      addons: addonLabels,
      totalDisplay: renewTotalDisplay,
      amountTRY: renewTotalTRY,
      amountUSD: renewTotalUSD,
    });
    setRenewNote('');
    onNotify('تم إرسال طلب التجديد وإنشاء الفاتورة — بانتظار موافقة المدير العام بعد الدفع.');

    // Sync order & renewal request (202 pending approval, never auto-activates) via server proxy
    syncOrderWithMainSite({
      invoiceNumber: invNo,
      tenantId: tenant.id,
      tenantName: tenant.name,
      planId: renewPlanId,
      planName: selectedRenewPlan?.name || renewPlanId,
      months: renewMonths,
      amountTRY: renewTotalTRY,
      amountUSD: renewTotalUSD,
      addons: addonLabels,
      notes: composedNote || undefined,
    }).catch(() => {});

    requestRenewalOnMainSite({
      requestId: newReq.id,
      tenantId: tenant.id,
      tenantName: tenant.name,
      tenantSlug: tenant.slug,
      requestedPlanId: renewPlanId,
      months: renewMonths,
      amount: renewTotalTRY,
      transactionId: invNo,
      paymentReference: invNo,
      addons: addonLabels,
      note: composedNote || undefined,
    }).catch(() => {});
  };

  const autoCheckedSubTenantRef = useRef<string | null>(null);
  useEffect(() => {
    if (!tenant?.id || impersonateTenantId) return;
    if (autoCheckedSubTenantRef.current === tenant.id) return;
    autoCheckedSubTenantRef.current = tenant.id;
    let cancelled = false;
    fetchMainSiteSubscriptionStatus(tenant.id)
      .then((res) => {
        if (cancelled || !res.ok || !res.approved) return;
        const current = stateRef.current.tenants.find((t) => t.id === tenant.id);
        if (!current) return;
        const nextEnd = res.subscriptionEnd || current.subscriptionEnd;
        const needsUpdate =
          current.subscriptionStatus !== 'active' ||
          (Boolean(res.subscriptionEnd) && current.subscriptionEnd !== res.subscriptionEnd);
        if (!needsUpdate) return;
        onUpdateState({
          ...stateRef.current,
          tenants: stateRef.current.tenants.map((t) =>
            t.id === tenant.id
              ? { ...t, subscriptionStatus: 'active', subscriptionEnd: nextEnd }
              : t
          ),
        });
        onNotify(
          res.subscriptionEnd
            ? `تم اعتماد الاشتراك وتفعيله حتى ${res.subscriptionEnd}.`
            : 'تم اعتماد الاشتراك وتفعيله بنجاح.'
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenant?.id, impersonateTenantId]);

  const handleRefreshSubscriptionStatus = async () => {
    if (!tenant || refreshSubBusy) return;
    setRefreshSubBusy(true);
    try {
      const res = await fetchMainSiteSubscriptionStatus(tenant.id, { force: true });
      if (!res.ok) {
        onNotify(res.error || 'تعذّر تحديث حالة الاشتراك حالياً.');
        return;
      }
      if (res.approved) {
        onUpdateState({
          ...stateRef.current,
          tenants: stateRef.current.tenants.map((t) =>
            t.id === tenant.id
              ? {
                  ...t,
                  subscriptionStatus: 'active',
                  ...(res.subscriptionEnd ? { subscriptionEnd: res.subscriptionEnd } : {}),
                }
              : t
          ),
        });
        onNotify(
          res.subscriptionEnd
            ? `تم اعتماد الاشتراك وتفعيله حتى ${res.subscriptionEnd}.`
            : 'تم اعتماد الاشتراك وتفعيله بنجاح.'
        );
      } else {
        onNotify('تم تحديث الحالة: الطلب ما زال قيد المراجعة لدى الإدارة.');
      }
    } finally {
      setRefreshSubBusy(false);
    }
  };

  const handleStartRenewalCardPayment = async () => {
    if (!pendingPaymentOrder || renewCardPayBusy) return;
    setRenewCardPayError('');
    setRenewCardPayBusy(true);
    try {
      const res = await startMainSiteCardPayment({
        invoiceNumber: pendingPaymentOrder.invoiceNumber,
        tenantId: tenant.id,
        tenantName: tenant.name,
        planId: pendingPaymentOrder.planId,
        planName: pendingPaymentOrder.planName,
        months: pendingPaymentOrder.months,
        amountTRY: pendingPaymentOrder.amountTRY,
        amountUSD: pendingPaymentOrder.amountUSD,
        currency: displayCurrency,
        addons: pendingPaymentOrder.addons,
      });
      if (res.ok && res.paymentUrl) {
        const parsed = new URL(res.paymentUrl);
        if (parsed.protocol === 'https:') {
          window.location.assign(parsed.toString());
          return;
        }
      }
      const errMsg =
        res.error || 'تعذّر بدء جلسة الدفع بالبطاقة حالياً. يمكنك إتمام الدفع عبر واتساب.';
      setRenewCardPayError(errMsg);
      onNotify(errMsg);
    } catch {
      const errMsg = 'تعذّر الاتصال ببوابة الدفع بالبطاقة حالياً.';
      setRenewCardPayError(errMsg);
      onNotify(errMsg);
    } finally {
      setRenewCardPayBusy(false);
    }
  };

  const handleUploadGalleryFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingGallery(true);
    try {
      const res = await uploadImageToCloudinary(file, {
        tenantSlug: tenant.slug,
        section: 'gallery',
        settings: state.settings,
      });
      const nextItem = {
        id: `gal-${Date.now()}`,
        url: res.url,
        caption: newGalleryCaption.trim() || tenant.name,
      };
      updateMyTenant((prev) => ({ gallery: [nextItem, ...(prev.gallery || [])] }));
      setNewGalleryCaption('');
      onNotify(
        res.storage === 'cloudinary'
          ? `تم رفع الصورة سحابياً إلى مجلد (${res.folder}) وإضافتها للمعرض.`
          : 'تمت إضافة الصورة للمعرض محلياً (بانتظار ربط مفاتيح Cloudinary).'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذّر رفع الصورة إلى المعرض.');
    } finally {
      setUploadingGallery(false);
      e.target.value = '';
    }
  };

  const handleAddPresetGalleryPhoto = (url: string, caption: string) => {
    const nextItem = {
      id: `gal-${Date.now()}`,
      url,
      caption,
    };
    updateMyTenant((prev) => ({ gallery: [nextItem, ...(prev.gallery || [])] }));
    onNotify('تمت إضافة الصورة إلى المعرض.');
  };

  const handleDeleteGalleryPhoto = (photoId: string) => {
    updateMyTenant((prev) => ({
      gallery: (prev.gallery || []).filter((g) => g.id !== photoId),
    }));
    onNotify('تم حذف الصورة من المعرض.');
  };

  const handleAddReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageReviews) return;
    if (!revAuthor.trim() || !revComment.trim()) return;
    const created: ReviewItem = {
      id: `rev-${Date.now()}`,
      authorName: revAuthor.trim(),
      rating: revRating,
      comment: revComment.trim(),
      source: revSource,
      date: today,
      active: true,
    };
    updateMyTenant((prev) => ({
      reviews: [created, ...(prev.reviews || [])],
    }));
    setRevAuthor('');
    setRevRating(5);
    setRevComment('');
    onNotify('تمت إضافة تقييم العميل بنجاح.');
  };

  const handleToggleReviewActive = (reviewId: string) => {
    if (!canManageReviews) return;
    const targetRev = (tenant.reviews || []).find((r) => r.id === reviewId);
    updateMyTenant((prev) => ({
      reviews: (prev.reviews || []).map((r) =>
        r.id === reviewId ? { ...r, active: !r.active } : r
      ),
    }));
    if (targetRev) {
      onNotify(
        !targetRev.active
          ? 'تم إظهار تقييم العميل في موقعك.'
          : 'تم إخفاء التقييم عن الزوار.'
      );
    }
  };

  const handleDeleteReview = (reviewId: string) => {
    if (!canManageReviews) return;
    updateMyTenant((prev) => ({
      reviews: (prev.reviews || []).filter((r) => r.id !== reviewId),
    }));
    onNotify('تم حذف التقييم.');
  };

  const handleAddStaffMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageStaff || !staffName.trim()) return;
    const item: StaffMember = {
      id: `stf-${Date.now()}`,
      name: staffName.trim(),
      role: staffRole.trim() || 'مختص',
      bio: staffBio.trim() || undefined,
      active: true,
    };
    updateMyTenant((prev) => ({
      staffBookingEnabled: true,
      staffMembers: [...(prev.staffMembers || []), item],
    }));
    setStaffName('');
    setStaffRole('');
    setStaffBio('');
    onNotify(`تمت إضافة «${item.name}» إلى فريق العمل.`);
  };

  const handleUploadCatalogImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingCatalogImg(true);
    try {
      const uploaded = await uploadImageToCloudinary(file, {
        tenantSlug: tenant.slug,
        section: 'catalog',
        settings: state.settings,
      });
      setCatImageUrl(uploaded.url);
      onNotify('تم تجهيز صورة الصنف بنجاح.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذّر رفع الصورة.');
    } finally {
      setUploadingCatalogImg(false);
    }
  };

  const handleAddCatalogItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageCatalog || !catTitle.trim()) return;
    const item: CatalogItem = {
      id: `cat-${Date.now()}`,
      category: catCategory.trim() || 'القائمة الرئيسية',
      title: catTitle.trim(),
      description: catDesc.trim(),
      priceTRY: Math.max(0, Number(catPriceTRY) || 0),
      imageUrl: catImageUrl.trim() || tenant.coverImage,
      active: true,
    };
    updateMyTenant((prev) => ({
      menuCatalogEnabled: true,
      catalogItems: [...(prev.catalogItems || []), item],
    }));
    setCatTitle('');
    setCatDesc('');
    setCatPriceTRY(0);
    setCatImageUrl('');
    onNotify(`تمت إضافة «${item.title}» إلى الكتالوج.`);
  };

  const handleAddOffer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageOffersFaq || !offerTitle.trim()) return;
    const item: OfferItem = {
      id: `off-${Date.now()}`,
      title: offerTitle.trim(),
      badge: offerBadge.trim() || 'عرض خاص',
      details: offerDetails.trim(),
      validUntil: offerValidUntil.trim() || undefined,
      active: true,
    };
    updateMyTenant((prev) => ({
      offersFaqEnabled: true,
      offers: [...(prev.offers || []), item],
    }));
    setOfferTitle('');
    setOfferDetails('');
    setOfferValidUntil('');
    onNotify('تمت إضافة العرض الترويجي.');
  };

  const handleAddFaq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageOffersFaq || !faqQuestion.trim() || !faqAnswer.trim()) return;
    const item: FaqItem = {
      id: `faq-${Date.now()}`,
      question: faqQuestion.trim(),
      answer: faqAnswer.trim(),
      active: true,
    };
    updateMyTenant((prev) => ({
      offersFaqEnabled: true,
      faqs: [...(prev.faqs || []), item],
    }));
    setFaqQuestion('');
    setFaqAnswer('');
    onNotify('تمت إضافة السؤال الشائع.');
  };

  const myRenewalRequests = state.renewalRequests.filter((r) => r.tenantId === tenant.id);
  const myTickets = (state.supportTickets || []).filter((t) => t.tenantId === tenant.id);

  const handleSendSupportTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim() || !ticketMessage.trim()) return;
    const created = {
      id: `tkt-${Date.now()}`,
      tenantId: tenant.id,
      tenantName: tenant.name,
      subject: ticketSubject.trim(),
      message: ticketMessage.trim(),
      priority: 'normal' as const,
      status: 'open' as const,
      createdAt: today,
    };
    onUpdateState({
      ...state,
      supportTickets: [created, ...(state.supportTickets || [])],
    });
    setTicketSubject('');
    setTicketMessage('');
    onNotify('تم إرسال رسالتك إلى إدارة المنصة بنجاح.');
  };

  const canManageBookings = !isShowcaseOnly || isMasterImpersonating;

  const openNewManualBooking = (prefill?: { name?: string; phone?: string; date?: string }) => {
    setMError('');
    setMServiceId(tenant.services[0]?.id || '');
    setMCustomerName(prefill?.name || '');
    setMCustomerPhone(prefill?.phone || '');
    setMDate(prefill?.date || today);
    setMNotes('');
    setShowManualModal(true);
  };

  const sidebarItems: {
    id: TenantTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }[] = [
    { id: 'overview', label: 'الإحصائيات والنظرة العامة', icon: LayoutDashboard },
    ...(canManageBookings
      ? [
          {
            id: 'bookings' as TenantTab,
            label: 'جدول المواعيد والتقويم',
            icon: Calendar,
            count: pendingCount,
          },
        ]
      : []),
    {
      id: 'services',
      label: 'إدارة الخدمات والأسعار',
      icon: Scissors,
      count: tenant.services.length,
    },
    ...(canManageBookings
      ? [
          {
            id: 'customers' as TenantTab,
            label: 'سجل العملاء والزبائن',
            icon: Users,
            count: customerDirectory.length,
          },
        ]
      : []),
    ...(canViewAnalytics
      ? [
          {
            id: 'analytics' as TenantTab,
            label: 'التقارير والإحصائيات',
            icon: BarChart3,
          },
        ]
      : []),
    ...(allowGallery
      ? [
          {
            id: 'gallery' as TenantTab,
            label: 'معرض الصور والأعمال',
            icon: ImageIcon,
            count: (tenant.gallery || []).length,
          },
        ]
      : []),
    ...(canManageReviews
      ? [
          {
            id: 'reviews' as TenantTab,
            label: 'آراء وتقييمات العملاء',
            icon: Star,
            count: (tenant.reviews || []).filter((r) => r.active).length,
          },
        ]
      : []),
    ...(!isShowcaseOnly && canEditSchedule
      ? [
          {
            id: 'schedule' as TenantTab,
            label: 'ساعات العمل وإيقاف الأوقات',
            icon: Clock,
          },
        ]
      : []),
    { id: 'identity', label: 'الهوية والألوان (معاينة حية)', icon: Palette },
    {
      id: 'share',
      label: 'رابط موقعي وكود QR',
      icon: QrCode,
    },
    { id: 'subscription', label: 'الاشتراك والدعم الفني', icon: CreditCard },
  ];

  return (
    <div className="master-light-surface min-h-screen bg-[#f8f9fc] text-[#1e2268] flex flex-col">
      {/* Master Impersonation Banner (ONLY visible when Master previews a tenant) */}
      {isMasterImpersonating && (
        <div
          className="no-print text-white px-6 py-2.5 text-xs flex flex-wrap items-center justify-between gap-3"
          style={{
            background: 'linear-gradient(125deg, #1e2268 0%, #2a2f82 70%, #e85d2e 165%)',
          }}
        >
          <div className="flex items-center gap-2 font-semibold">
            <Eye className="w-4 h-4 text-[#ffb884]" />
            <span>
              وضع معاينة وتحكم الماستر — أنت تستعرض حالياً لوحة المشترك: {tenant.name}
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('/master-admin')}
            className="px-3.5 py-1.5 bg-gradient-to-r from-[#ff723f] to-[#f15a29] hover:from-[#ff8555] hover:to-[#e0481e] text-white font-extrabold rounded-full transition-all shadow-sm"
          >
            العودة إلى لوحة الماستر
          </button>
        </div>
      )}

      <div className="flex-1 flex">
        {/* Clean Dedicated Tenant Sidebar */}
        <aside className="no-print w-64 bg-white border-l border-[#e6ecf5] hidden lg:flex flex-col shrink-0">
          <div className="h-16 px-5 flex items-center justify-between gap-2 border-b border-[#e6ecf5]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-extrabold shrink-0 shadow-sm"
                style={{ backgroundColor: tenant.accentColor }}
              >
                {tenant.logoInitials}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#1e2268] truncate">{tenant.name}</p>
                <p className="text-xs text-slate-500 truncate">{tenant.category}</p>
              </div>
            </div>
            <BrandEmblem className="w-6 h-5 opacity-90" />
          </div>

          <nav className="flex-1 p-3.5 space-y-1">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const active = effectiveTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between transition-all ${
                    active
                      ? 'bg-gradient-to-r from-[#ff723f] to-[#f15a29] text-white font-extrabold shadow-md shadow-orange-500/20'
                      : 'text-slate-600 hover:bg-[#fff5ef] hover:text-[#1e2268]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.count !== undefined && item.count > 0 && (
                    <span
                      className={`text-xs font-mono-num ${
                        active ? 'text-white font-bold' : 'text-[#f15a29] font-bold'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
            {canManageBookings && (
              <div className="pt-3 mt-3 border-t border-[#e6ecf5]">
                <button
                  type="button"
                  onClick={() => openNewManualBooking()}
                  className="w-full py-2.5 px-3.5 rounded-full bg-gradient-to-r from-[#ff723f] to-[#f15a29] hover:from-[#ff8555] hover:to-[#e0481e] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md shadow-orange-500/25 transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>حجز يدوي جديد</span>
                </button>
              </div>
            )}
          </nav>

          <div className="p-4 border-t border-[#e6ecf5] space-y-2.5">
            <a
              href={publicBookingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-3 rounded-xl border border-[#e6ecf5] bg-[#f8f9fc] hover:border-[#f15a29]/50 hover:bg-[#fff5ef] text-[#1e2268] text-xs font-bold flex items-center justify-center gap-2 transition-colors truncate"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#f15a29] shrink-0" />
              <span className="truncate">معاينة رابط الحجز العام</span>
            </a>

            {!isMasterImpersonating && (
              <div className="pt-2.5 border-t border-[#e6ecf5]">
                <button
                  type="button"
                  onClick={() => {
                    void onLogout();
                  }}
                  title="تسجيل الخروج"
                  aria-label="تسجيل الخروج"
                  className="w-full py-2.5 px-3 rounded-xl border border-[#e6ecf5] bg-[#f8f9fc] text-slate-600 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-xs font-bold flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span className="truncate">تسجيل الخروج</span>
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Main Content Viewport */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="no-print h-16 bg-white/95 backdrop-blur-md border-b border-[#e6ecf5] px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 truncate">{tenant.name}</span>
              <span className="text-slate-300">/</span>
              <span className="font-extrabold text-[#1e2268] whitespace-nowrap">
                {sidebarItems.find((i) => i.id === effectiveTab)?.label}
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <PlatformNotificationBell
                role="owner"
                tenantId={tenant.id}
                tenantName={tenant.name}
                bookings={myBookings}
                isLight={true}
                disabledPushControls={isMasterImpersonating}
                onNewBookingReceived={handleIncomingLiveBooking}
                onSelectNotification={(item) => {
                  setActiveTab('bookings');
                  setBookingsViewMode('list');
                  setDateScope('all');
                  setStatusFilter('all');
                  setBookingSearch('');
                  if (item.bookingId) {
                    setSelectedBookingId(item.bookingId);
                    setDeepLinkNotFound(false);
                    navigateTo(buildDashboardBookingUrl(item.bookingId));
                  }
                }}
                onNotify={onNotify}
              />

              <a
                href={publicBookingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#1e2268] border border-[#e6ecf5] bg-[#f8f9fc] hover:border-[#f15a29]/50 hover:bg-[#fff5ef] rounded-full whitespace-nowrap transition-colors"
              >
                <span>معاينة موقعي الشخصي</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#f15a29]" />
              </a>

              {canManageBookings && (
                <button
                  type="button"
                  onClick={() => openNewManualBooking()}
                  className="px-4 py-2 bg-gradient-to-r from-[#ff723f] to-[#f15a29] hover:from-[#ff8555] hover:to-[#e0481e] text-white text-xs font-extrabold rounded-full inline-flex items-center gap-1.5 whitespace-nowrap shadow-md shadow-orange-500/20 transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>حجز يدوي جديد</span>
                </button>
              )}

              {!isMasterImpersonating && (
                <button
                  type="button"
                  onClick={() => {
                    void onLogout();
                  }}
                  title="تسجيل الخروج"
                  aria-label="تسجيل الخروج"
                  className="p-2 rounded-lg border border-[#e6ecf5] hover:bg-rose-50 text-slate-600 hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer shrink-0"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                </button>
              )}
            </div>
          </header>

          {/* Mobile Tabs */}
          <div className="no-print lg:hidden bg-white border-b border-[#e6ecf5] px-4 py-2 flex items-center gap-1.5 overflow-x-auto">
            {sidebarItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                  effectiveTab === item.id
                    ? 'bg-gradient-to-r from-[#ff723f] to-[#f15a29] text-white font-bold shadow-sm'
                    : 'text-slate-600 hover:bg-[#fff5ef]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <main id="main-content" className="p-6 max-w-5xl w-full mx-auto space-y-6">
            {/* Email Verification Required Banner (prevents unsynced local changes for unverified email/password accounts) */}
            {auth.currentUser && !auth.currentUser.emailVerified && !isMasterImpersonating && (
              <div
                role="alert"
                className="no-print p-4 rounded-xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-extrabold text-amber-900">
                      يرجى تأكيد بريدك الإلكتروني لحفظ ومزامنة بيانات موقعك سحابياً
                    </p>
                    <p className="text-amber-800 leading-relaxed">
                      تم إرسال رابط التأكيد إلى{' '}
                      <bdi dir="ltr" className="font-mono-num font-bold">
                        {auth.currentUser.email}
                      </bdi>
                      . بعد الضغط على الرابط اضغط زر «تحققت من بريدي» لإتمام المزامنة الفورية.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={verifyBusy !== null}
                    onClick={async () => {
                      setVerifyBusy('resend');
                      try {
                        await resendVerificationEmailUnified(auth.currentUser);
                        onNotify('تم إعادة إرسال رابط تأكيد البريد الإلكتروني. تحقق من بريدك (بما في ذلك الرسائل غير المرغوب فيها).');
                      } catch {
                        onNotify('تعذّر إعادة إرسال رابط التأكيد حالياً. حاول بعد دقيقة.');
                      } finally {
                        setVerifyBusy(null);
                      }
                    }}
                    className="px-3.5 py-2 rounded-lg bg-white hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    {verifyBusy === 'resend' ? 'جارٍ الإرسال...' : 'إعادة إرسال رابط التأكيد'}
                  </button>
                  <button
                    type="button"
                    disabled={verifyBusy !== null}
                    onClick={async () => {
                      setVerifyBusy('check');
                      try {
                        const user = auth.currentUser;
                        if (!user) return;
                        await user.reload();
                        await user.getIdToken(true);
                        if (user.emailVerified) {
                          await onRefreshVerifiedSession?.();
                          onNotify('تم تأكيد بريدك الإلكتروني ومزامنة بيانات موقعك بنجاح.');
                        } else {
                          onNotify('لم يتم تأكيد البريد بعد. يرجى فتح رابط التأكيد في رسالتك أولاً.');
                        }
                      } catch {
                        onNotify('تعذّر التحقق من حالة البريد حالياً. حاول مرة أخرى.');
                      } finally {
                        setVerifyBusy(null);
                      }
                    }}
                    className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-extrabold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${verifyBusy === 'check' ? 'animate-spin' : ''}`} />
                    <span>{verifyBusy === 'check' ? 'جارٍ التحقق...' : 'تحققت من بريدي'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Automated Subscription Expiry Reminder Banner (expired, suspended, <=3 days urgent, <=7 days upcoming) */}
            {effSub !== 'active' ? (
              <div className="no-print p-4 rounded-xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <p className="font-extrabold text-rose-800">
                    {effSub === 'suspended'
                      ? 'تم إيقاف اشتراكك مؤقتاً من قبل إدارة المنصة.'
                      : `تنبيه عاجل: انتهت صلاحية اشتراكك بتاريخ ${tenant.subscriptionEnd} وتوقف الموقع تلقائياً.`}
                  </p>
                  <p className="text-rose-700">
                    تظهر للزوار حالياً صفحة تحديث وتجديد أنيقة — يتم التجديد والدفع عبر صفحتنا الرئيسية أو بالتواصل مع الدعم ليعود موقعك فوراً.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab('subscription')}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold rounded-lg whitespace-nowrap"
                  >
                    طلب التجديد الآن
                  </button>
                  <a
                    href={`https://wa.me/${(state.settings.supportWhatsapp || '').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                      `مرحباً إدارة ${state.settings.platformName}، أرغب بتجديد اشتراك موقعي «${tenant.name}» (${tenant.slug}) المنتهي بتاريخ ${tenant.subscriptionEnd}.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg whitespace-nowrap inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>تواصل للتجديد</span>
                  </a>
                </div>
              </div>
            ) : (
              remDays <= 7 && (
                <div
                  className={`no-print p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                    remDays <= 3
                      ? 'bg-orange-50 border-orange-300'
                      : 'bg-amber-50 border-amber-200'
                  }`}
                >
                  <div className="space-y-0.5">
                    <p
                      className={`font-extrabold ${
                        remDays <= 3 ? 'text-orange-900' : 'text-amber-900'
                      }`}
                    >
                      {remDays === 0
                        ? `تذكير عاجل: اشتراكك ينتهي اليوم (${tenant.subscriptionEnd}) وسيتوقف الموقع تلقائياً.`
                        : remDays <= 3
                        ? `تذكير عاجل: تبقّى ${remDays} أيام فقط على انتهاء اشتراكك (${tenant.subscriptionEnd}).`
                        : `تذكير تلقائي: تبقّى ${remDays} يوم على انتهاء اشتراكك (${tenant.subscriptionEnd}).`}
                    </p>
                    <p className={remDays <= 3 ? 'text-orange-800' : 'text-amber-800'}>
                      يتم الدفع والتجديد عبر صفحتنا الرئيسية أو عبر الدعم لضمان استمرار موقعك دون أي انقطاع.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveTab('subscription')}
                      className={`px-4 py-2 text-white font-extrabold rounded-lg whitespace-nowrap ${
                        remDays <= 3
                          ? 'bg-orange-600 hover:bg-orange-500'
                          : 'bg-amber-600 hover:bg-amber-500'
                      }`}
                    >
                      ترقية وتجديد الآن
                    </button>
                    <a
                      href={`https://wa.me/${(state.settings.supportWhatsapp || '').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                        `مرحباً إدارة ${state.settings.platformName}، أرغب بتجديد اشتراك موقعي «${tenant.name}» (${tenant.slug}) — متبقّي ${remDays} يوم.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg whitespace-nowrap inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>واتساب</span>
                    </a>
                  </div>
                </div>
              )
            )}

            {tenantDraftDirty && (
              <div className="no-print sticky top-3 z-20 bg-white border-2 border-amber-400 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg shadow-amber-500/10">
                <div className="flex items-center gap-2 text-xs">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                  <span className="font-extrabold text-[#1e2268]">
                    لديك تعديلات غير محفوظة — اضغط «حفظ التعديلات» لتثبيتها في موقعك والسحابة.
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleResetTenantDraft}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>إلغاء</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveTenantDraft}
                    className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>حفظ التعديلات</span>
                  </button>
                </div>
              </div>
            )}

            <div key={effectiveTab} className="sp-tab-enter space-y-6">
            {/* TAB 1: OVERVIEW */}
            {effectiveTab === 'overview' && (
              <div className="space-y-6">
                {/* Instant Mobile & Background Push Notifications Card */}
                {isPlatformBooking && !isMasterImpersonating && isPushSupported() && (
                  <div className="no-print bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          ownerPushSubscribed
                            ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                            : 'bg-orange-50 text-[#f15a29] border border-orange-200'
                        }`}
                      >
                        <BellRing className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs sm:text-sm font-extrabold text-[#1e2268]">
                          {ownerPushSubscribed
                            ? 'إشعارات الموبايل مفعّلة — تصلك الحجوزات حتى لو كان الموقع مغلقاً'
                            : 'تفعيل إشعارات الحجوزات الفورية على الموبايل'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {ownerPushSubscribed
                            ? 'يصل إشعار فوري على شاشة هاتفك وضمن المنصة فور إرسال أي حجز جديد من موقعك.'
                            : 'فعّل إشعارات الهاتف وثبّت التطبيق لتصلك تنبيهات الحجوزات الجديدة فوراً حتى عند إغلاق المتصفح.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!ownerPushSubscribed ? (
                        <button
                          type="button"
                          disabled={ownerPushBusy}
                          onClick={async () => {
                            setOwnerPushBusy(true);
                            try {
                              const res = await enableOwnerMobilePush({
                                tenantId: tenant.id,
                                role: 'owner',
                              });
                              if (res.ok) {
                                setOwnerPushSubscribed(true);
                                onNotify('تم تفعيل إشعارات الموبايل — ستصلك الحجوزات حتى عند إغلاق الموقع.');
                              } else if (res.reason === 'denied') {
                                onNotify('يرجى السماح بالإشعارات من إعدادات المتصفح أولاً.');
                              } else {
                                onNotify('تعذّر تفعيل إشعارات الموبايل حالياً.');
                              }
                            } finally {
                              setOwnerPushBusy(false);
                            }
                          }}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#ff723f] to-[#f15a29] hover:from-[#ff8555] hover:to-[#e0481e] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-60"
                        >
                          <BellRing className="w-3.5 h-3.5" />
                          <span>{ownerPushBusy ? 'جارٍ التفعيل...' : 'تفعيل إشعارات الموبايل'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={ownerPushBusy}
                          onClick={async () => {
                            setOwnerPushBusy(true);
                            try {
                              const ok = await sendTestOwnerPush({
                                tenantId: tenant.id,
                                role: 'owner',
                              });
                              onNotify(
                                ok
                                  ? 'تم إرسال إشعار تجريبي إلى جهازك بنجاح.'
                                  : 'تعذّر إرسال الإشعار التجريبي.'
                              );
                            } finally {
                              setOwnerPushBusy(false);
                            }
                          }}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1e2268] hover:bg-[#2a2f82] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>تجربة إشعار الموبايل</span>
                        </button>
                      )}
                      <PWAInstallButton compact />
                    </div>
                  </div>
                )}

                {!isPlatformBooking ? (
                  <>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                        <p className="text-xs text-slate-400 font-medium">زيارات موقعك الشخصي</p>
                        <p className="text-2xl font-extrabold text-white tabular-nums mt-2">
                          {tenant.visitCount}
                        </p>
                      </div>
                      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                        <p className="text-xs text-slate-400 font-medium">الخدمات والمنتجات</p>
                        <p className="text-2xl font-extrabold text-amber-400 tabular-nums mt-2">
                          {tenant.services.filter((s) => s.active).length}
                        </p>
                      </div>
                      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                        <p className="text-xs text-slate-400 font-medium">صور معرض الأعمال</p>
                        <p className="text-2xl font-extrabold text-emerald-400 tabular-nums mt-2">
                          {(tenant.gallery || []).length}
                        </p>
                      </div>
                      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                        <p className="text-xs text-slate-400 font-medium">نظام الصفحة المفعّل</p>
                        <p className="text-sm font-extrabold text-amber-400 mt-3">
                          {BOOKING_CHANNEL_META[bookingChannel].label}
                        </p>
                      </div>
                    </div>

                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <h2 className="text-sm font-bold text-white">
                          {bookingChannel === 'whatsapp'
                            ? 'موقعك مفعّل لاستقبال حجوزات المواعيد مباشرة على الواتساب'
                            : 'موقعك التعريفي جاهز ومفعّل لاستقبال استفسارات الواتساب'}
                        </h2>
                        <p className="text-xs text-slate-400">
                          {bookingChannel === 'whatsapp'
                            ? 'عندما يختار الزبون الخدمة والوقت في موقعك، تصلك تفاصيل الحجز فوراً في رسالة واتساب مرتبة على رقمك.'
                            : 'يمكنك إضافة منتجاتك وخدماتك، رفع صور جديدة في معرض الأعمال، وتحديث روابط التواصل والخريطة من القائمة الجانبية.'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {allowGallery && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('gallery')}
                            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold"
                          >
                            إدارة معرض الصور
                          </button>
                        )}
                        <a
                          href={publicBookingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
                        >
                          <span>فتح موقعي</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                        <p className="text-xs text-slate-400 font-medium">زيارات صفحة الحجز</p>
                        <p className="text-2xl font-extrabold text-white tabular-nums mt-2">
                          {tenant.visitCount}
                        </p>
                      </div>
                      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                        <p className="text-xs text-slate-400 font-medium">حجوزات قيد الانتظار</p>
                        <p className="text-2xl font-extrabold text-amber-400 tabular-nums mt-2">
                          {pendingCount}
                        </p>
                      </div>
                      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                        <p className="text-xs text-slate-400 font-medium">حجوزات مؤكدة ومكتملة</p>
                        <p className="text-2xl font-extrabold text-emerald-400 tabular-nums mt-2">
                          {confirmedCount + completedCount}
                        </p>
                      </div>
                      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                        <p className="text-xs text-slate-400 font-medium">حجوزات ملغاة</p>
                        <p className="text-2xl font-extrabold text-rose-400 tabular-nums mt-2">
                          {cancelledCount}
                        </p>
                      </div>
                    </div>

                    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                      <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
                        <h2 className="text-sm font-bold text-white">مواعيد اليوم ({today})</h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('bookings')}
                          className="text-xs font-semibold text-amber-400 hover:underline"
                        >
                          إدارة جميع الحجوزات
                        </button>
                      </div>

                  {todayBookings.length === 0 ? (
                    <div className="p-10 text-center space-y-2">
                      <p className="text-sm font-semibold text-slate-200">
                        لا توجد مواعيد مسجلة لليوم
                      </p>
                      <p className="text-xs text-slate-400">
                        شارك رابط الحجز العام أو كود QR مع زبائنك لاستقبال الحجوزات مباشرة.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-800">
                      {todayBookings.map((b) => (
                        <div
                          key={b.id}
                          className="p-4 px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
                        >
                          <div className="space-y-0.5">
                            <p className="font-bold text-white">
                              {b.customerName}{' '}
                              <span className="text-xs font-mono-num text-slate-400 font-normal">
                                ({b.referenceCode})
                              </span>
                            </p>
                            <p className="text-xs text-slate-400">
                              {b.serviceTitle}
                              {b.staffMemberName ? ` · المختص: ${b.staffMemberName}` : ''} ·{' '}
                              {formatTimeArabic(b.time)} ·{' '}
                              <span dir="ltr" className="font-mono-num text-slate-300">
                                {b.customerPhone}
                              </span>
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span
                              className={`text-xs font-bold ${STATUS_LABELS[b.status].colorClass}`}
                            >
                              {STATUS_LABELS[b.status].label}
                            </span>
                            <a
                              href={
                                buildOwnerWhatsappConfirmUrl({
                                  customerPhone: b.customerPhone,
                                  customerName: b.customerName,
                                  tenantName: tenant.name,
                                  serviceTitle: b.serviceTitle,
                                  date: b.date,
                                  timeFormatted: formatTimeArabic(b.time),
                                  referenceCode: b.referenceCode,
                                }) || '#'
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>تأكيد عبر واتساب</span>
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                  </>
                )}
              </div>
            )}

            {/* TAB 2: BOOKINGS SCHEDULE & CALENDAR */}
            {effectiveTab === 'bookings' && (
              <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="p-5 border-b border-slate-800 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center p-1 bg-slate-950 border border-slate-800 rounded-lg text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => setBookingsViewMode('list')}
                          className={`px-3 py-1.5 rounded-md inline-flex items-center gap-1.5 transition-colors ${
                            bookingsViewMode === 'list'
                              ? 'bg-amber-500 text-slate-950 font-bold'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <List className="w-3.5 h-3.5" />
                          <span>قائمة</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setBookingsViewMode('calendar')}
                          className={`px-3 py-1.5 rounded-md inline-flex items-center gap-1.5 transition-colors ${
                            bookingsViewMode === 'calendar'
                              ? 'bg-amber-500 text-slate-950 font-bold'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span>تقويم</span>
                        </button>
                      </div>

                      {bookingsViewMode === 'list' && (
                        <div className="inline-flex items-center p-1 bg-slate-950 border border-slate-800 rounded-lg text-xs font-semibold">
                          {(
                            [
                              ['today', 'اليوم'],
                              ['upcoming', 'القادمة'],
                              ['all', 'كل الحجوزات'],
                            ] as const
                          ).map(([val, label]) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() => setDateScope(val)}
                              className={`px-3 py-1.5 rounded-md transition-colors ${
                                dateScope === val
                                  ? 'bg-amber-500 text-slate-950 font-bold'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="relative flex-1 max-w-xs">
                      <Search className="w-4 h-4 text-slate-500 absolute start-3 top-2.5" />
                      <input
                        type="text"
                        value={bookingSearch}
                        onChange={(e) => setBookingSearch(e.target.value)}
                        placeholder="بحث باسم الزبون، الرقم، أو المرجع..."
                        className="w-full ps-9 pe-3 py-2 text-xs bg-slate-950 border border-slate-700 text-white placeholder:text-slate-500 rounded-lg focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  {bookingsViewMode === 'list' && (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {(
                        [
                          ['all', 'كل الحالات'],
                          ['pending', 'قيد الانتظار'],
                          ['confirmed', 'مؤكد'],
                          ['completed', 'مكتمل'],
                          ['cancelled', 'ملغي'],
                        ] as const
                      ).map(([st, label]) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setStatusFilter(st)}
                          className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                            statusFilter === st
                              ? 'bg-amber-500 text-slate-950 font-bold'
                              : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {bookingsViewMode === 'calendar' ? (
                  (() => {
                    const [yearStr, monthStr] = calendarMonth.split('-');
                    const year = Number(yearStr) || new Date().getFullYear();
                    const month = Number(monthStr) || new Date().getMonth() + 1;
                    const daysInMonth = new Date(year, month, 0).getDate();
                    const firstWeekday = new Date(year, month - 1, 1).getDay();
                    const dayBookingsMap = new Map<string, typeof myBookings>();
                    for (const b of myBookings) {
                      if (typeof b.date === 'string' && b.date.startsWith(calendarMonth) && b.status !== 'cancelled') {
                        const list = dayBookingsMap.get(b.date) || [];
                        list.push(b);
                        dayBookingsMap.set(b.date, list);
                      }
                    }
                    const selectedDayList = myBookings
                      .filter((b) => b.date === selectedCalendarDate)
                      .sort((a, b) => a.time.localeCompare(b.time));
                    const shiftMonth = (delta: number) => {
                      const d = new Date(year, month - 1 + delta, 1);
                      const next = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                      setCalendarMonth(next);
                    };

                    return (
                      <div className="p-5 space-y-5">
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => shiftMonth(-1)}
                              className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-amber-500 text-slate-200 font-bold"
                            >
                              السابق
                            </button>
                            <span className="font-extrabold text-sm text-white font-mono-num px-2">
                              {calendarMonth}
                            </span>
                            <button
                              type="button"
                              onClick={() => shiftMonth(1)}
                              className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-amber-500 text-slate-200 font-bold"
                            >
                              التالي
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => openNewManualBooking({ date: selectedCalendarDate })}
                            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold inline-flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>حجز بتاريخ {selectedCalendarDate}</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-slate-400">
                          {['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'].map((d) => (
                            <div key={d} className="py-1">
                              {d}
                            </div>
                          ))}
                        </div>

                        <div className="grid grid-cols-7 gap-1.5">
                          {Array.from({ length: firstWeekday }).map((_, i) => (
                            <div key={`pad-${i}`} className="h-14 rounded-lg bg-slate-950/30" />
                          ))}
                          {Array.from({ length: daysInMonth }).map((_, idx) => {
                            const dayNum = idx + 1;
                            const iso = `${calendarMonth}-${String(dayNum).padStart(2, '0')}`;
                            const count = (dayBookingsMap.get(iso) || []).length;
                            const isSelected = selectedCalendarDate === iso;
                            const isToday = iso === today;
                            return (
                              <button
                                key={iso}
                                type="button"
                                onClick={() => setSelectedCalendarDate(iso)}
                                className={`h-14 rounded-lg border p-1.5 flex flex-col items-center justify-between transition-colors ${
                                  isSelected
                                    ? 'bg-amber-500/20 border-amber-500 text-white'
                                    : isToday
                                    ? 'bg-slate-800/80 border-amber-500/40 text-amber-300'
                                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                                }`}
                              >
                                <span className="text-xs font-mono-num font-bold">{dayNum}</span>
                                {count > 0 ? (
                                  <span className="text-[10px] font-bold px-1.5 rounded bg-emerald-500/20 text-emerald-300 font-mono-num">
                                    {count} موعد
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-600">—</span>
                                )}
                              </button>
                            );
                          })}
                        </div>

                        <div className="pt-3 border-t border-slate-800 space-y-2.5">
                          <h3 className="text-xs font-extrabold text-white">
                            مواعيد يوم <span className="font-mono-num text-amber-400">{selectedCalendarDate}</span> ({selectedDayList.length})
                          </h3>
                          {selectedDayList.length === 0 ? (
                            <p className="text-xs text-slate-400 py-4 text-center bg-slate-950 rounded-lg border border-slate-800">
                              لا توجد مواعيد مسجلة في هذا اليوم.
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {selectedDayList.map((b) => (
                                <div
                                  key={b.id}
                                  className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
                                >
                                  <div>
                                    <p className="font-bold text-white">
                                      {formatTimeArabic(b.time)} — {b.customerName}
                                    </p>
                                    <p className="text-slate-400 mt-0.5">
                                      {b.serviceTitle} ·{' '}
                                      <span dir="ltr" className="font-mono-num">
                                        {b.customerPhone}
                                      </span>
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className={`font-bold ${STATUS_LABELS[b.status].colorClass}`}>
                                      {STATUS_LABELS[b.status].label}
                                    </span>
                                    <a
                                      href={
                                        buildOwnerWhatsappConfirmUrl({
                                          customerPhone: b.customerPhone,
                                          customerName: b.customerName,
                                          tenantName: tenant.name,
                                          serviceTitle: b.serviceTitle,
                                          date: b.date,
                                          timeFormatted: formatTimeArabic(b.time),
                                          referenceCode: b.referenceCode,
                                        }) || '#'
                                      }
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="px-2.5 py-1 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold"
                                    >
                                      تأكيد واتساب
                                    </a>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()
                ) : filteredBookings.length === 0 ? (
                  <div className="p-12 text-center text-sm text-slate-400">
                    لا توجد حجوزات مطابقة للتصفية الحالية.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800">
                    {filteredBookings.map((b) => (
                      <div
                        key={b.id}
                        className={`p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                          selectedBookingId === b.id
                            ? 'bg-amber-500/10 ring-2 ring-inset ring-amber-400/70'
                            : 'hover:bg-slate-800/30'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="font-bold text-white">{b.customerName}</span>
                            <span className="text-slate-600">·</span>
                            <span className="font-mono-num text-xs text-slate-300" dir="ltr">
                              {b.customerPhone}
                            </span>
                            <span className="text-slate-600">·</span>
                            <span className="font-mono-num text-xs text-amber-400">
                              {b.referenceCode}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300">
                            {b.serviceTitle} ({b.serviceDuration} دقيقة)
                            {b.staffMemberName ? (
                              <span className="text-amber-300 font-semibold">
                                {' '}· المختص: {b.staffMemberName}
                              </span>
                            ) : null}{' '}
                            ·{' '}
                            <span className="font-mono-num font-semibold text-white">
                              {b.date} — {formatTimeArabic(b.time)}
                            </span>
                          </p>
                          {b.notes && (
                            <p className="text-xs text-slate-400">ملاحظة الزبون: {b.notes}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
                          <span className={`font-bold ms-2 ${STATUS_LABELS[b.status].colorClass}`}>
                            {STATUS_LABELS[b.status].label}
                          </span>

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedBookingId(b.id);
                              setDeepLinkNotFound(false);
                            }}
                            className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold inline-flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>التفاصيل</span>
                          </button>

                          {b.status !== 'confirmed' && b.status !== 'completed' && (
                            <button
                              type="button"
                              onClick={() => handleBookingStatus(b.id, 'confirmed')}
                              className="px-2.5 py-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 font-semibold"
                            >
                              تأكيد
                            </button>
                          )}
                          {b.status !== 'completed' && b.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => handleBookingStatus(b.id, 'completed')}
                              className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold"
                            >
                              إكمال
                            </button>
                          )}
                          {b.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => handleBookingStatus(b.id, 'cancelled')}
                              className="px-2.5 py-1.5 rounded-md bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 font-semibold"
                            >
                              إلغاء
                            </button>
                          )}

                          {b.receiptToken && !b.receiptRevoked && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard
                                    .writeText(buildReceiptUrl(b.receiptToken!))
                                    .catch(() => {});
                                  onNotify('تم نسخ رابط إيصال الحجز الآمن.');
                                }}
                                className="px-2.5 py-1.5 rounded-md bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 font-semibold"
                              >
                                نسخ رابط الإيصال
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleRevokeBookingReceipt(b.id)}
                                className="px-2.5 py-1.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 font-semibold"
                              >
                                إلغاء الرابط
                              </button>
                            </>
                          )}
                          {b.receiptRevoked && (
                            <span className="px-2 py-1 rounded bg-slate-800 text-slate-400 text-[11px] font-semibold">
                              الرابط ملغى
                            </span>
                          )}

                          <a
                            href={
                              buildOwnerWhatsappConfirmUrl({
                                customerPhone: b.customerPhone,
                                customerName: b.customerName,
                                tenantName: tenant.name,
                                serviceTitle: b.serviceTitle,
                                date: b.date,
                                timeFormatted: formatTimeArabic(b.time),
                                referenceCode: b.referenceCode,
                              }) || '#'
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>تأكيد عبر واتساب</span>
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2C: CUSTOMERS DIRECTORY */}
            {effectiveTab === 'customers' && (
              <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-white">سجل العملاء والزبائن</h2>
                    <p className="text-xs text-slate-400">
                      قائمة تلقائية بجميع العملاء الذين حجزوا لديك مع عدد الزيارات وإجمالي الإنفاق.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative w-full sm:w-64">
                      <Search className="w-4 h-4 text-slate-500 absolute start-3 top-2.5" />
                      <input
                        type="text"
                        value={customerSearch}
                        onChange={(e) => setCustomerSearch(e.target.value)}
                        placeholder="بحث بالاسم أو رقم الجوال..."
                        className="w-full ps-9 pe-3 py-2 text-xs bg-slate-950 border border-slate-700 text-white placeholder:text-slate-500 rounded-lg focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => openNewManualBooking()}
                      className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold whitespace-nowrap inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>حجز يدوي</span>
                    </button>
                  </div>
                </div>

                {customerDirectory.length === 0 ? (
                  <div className="p-12 text-center space-y-2">
                    <Users className="w-8 h-8 mx-auto text-slate-600" />
                    <p className="text-sm font-semibold text-slate-200">
                      لا يوجد عملاء مسجلون بعد
                    </p>
                    <p className="text-xs text-slate-400">
                      بمجرد تسجيل أول حجز من موقعك أو عبر «حجز يدوي جديد»، سيظهر بيانات الزبون هنا تلقائياً.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-start">
                      <thead className="bg-slate-950 border-b border-slate-800 text-slate-400">
                        <tr>
                          <th className="py-3 px-4 font-bold">العميل</th>
                          <th className="py-3 px-4 font-bold">الهاتف / واتساب</th>
                          <th className="py-3 px-4 font-bold">عدد الحجوزات</th>
                          <th className="py-3 px-4 font-bold">آخر خدمة وموعد</th>
                          <th className="py-3 px-4 font-bold">إجمالي الإنفاق</th>
                          <th className="py-3 px-4 font-bold">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {customerDirectory.map((c) => (
                          <tr key={c.key} className="hover:bg-slate-800/30 transition-colors">
                            <td className="py-3.5 px-4 font-bold text-white">{c.name}</td>
                            <td className="py-3.5 px-4 font-mono-num text-slate-300" dir="ltr">
                              {c.phone}
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="font-mono-num font-bold text-amber-400">
                                {c.totalBookings}
                              </span>
                              <span className="text-slate-500 me-1">
                                ({c.completedCount} مؤكد/مكتمل)
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-slate-300">
                              <p className="font-semibold text-white">{c.lastService}</p>
                              <p className="text-[11px] font-mono-num text-slate-400">{c.lastDate}</p>
                            </td>
                            <td className="py-3.5 px-4 font-mono-num font-bold text-emerald-400" dir="ltr">
                              {c.totalSpendTRY > 0
                                ? formatMoney(c.totalSpendTRY, displayCurrency, exchangeRate)
                                : '—'}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    openNewManualBooking({ name: c.name, phone: c.phone })
                                  }
                                  className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold whitespace-nowrap"
                                >
                                  حجز جديد
                                </button>
                                <a
                                  href={`https://wa.me/${c.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                                    `مرحباً ${c.name}، يسعدنا تواصلك مع ${tenant.name}.`
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 font-bold inline-flex items-center gap-1"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  <span>واتساب</span>
                                </a>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2B: SMART ANALYTICS */}
            {effectiveTab === 'analytics' && (
              <ErrorBoundary compact resetKey="analytics">
                <Suspense fallback={<TenantLazyFallback />}>
                  <TenantAnalyticsTab
                    tenant={tenant}
                    bookings={myBookings}
                    state={state}
                    canViewAnalytics={canViewAnalytics}
                  />
                </Suspense>
              </ErrorBoundary>
            )}

            {/* TAB 3: SERVICES & ADD-ON CONTENT MANAGEMENT */}
            {effectiveTab === 'services' && (
              <div className="space-y-6">
                <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-white">الخدمات القابلة للحجز</h2>
                      <p className="text-xs text-slate-400">
                        فقط الخدمات المفعّلة تظهر في صفحة الحجز العامة للزبائن.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openAddService}
                      className="px-3.5 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 text-xs font-extrabold rounded-lg inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>إضافة خدمة</span>
                    </button>
                  </div>

                  <div className="divide-y divide-slate-800">
                    {tenant.services.map((srv) => (
                      <div
                        key={srv.id}
                        className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-800/30 transition-colors"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-white text-sm">{srv.title}</h3>
                            <span className="text-xs text-slate-600">·</span>
                            <span
                              className={`text-xs font-semibold ${
                                srv.active ? 'text-emerald-400' : 'text-slate-500'
                              }`}
                            >
                              {srv.active ? 'مفعّلة' : 'موقوفة'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400">{srv.description}</p>
                          <p className="text-xs text-amber-400/90 font-mono-num">
                            {srv.duration > 0 ? `المدة: ${srv.duration} دقيقة · ` : ''}
                            {srv.priceTRY > 0 ? (
                              <span dir="ltr">
                                {formatMoney(srv.priceTRY, displayCurrency, exchangeRate)}
                              </span>
                            ) : (
                              'بدون سعر محدد'
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 text-xs shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleServiceActive(srv.id)}
                            className="px-3 py-1.5 rounded-md border border-slate-700 bg-slate-950 hover:border-slate-500 font-semibold text-slate-200"
                          >
                            {srv.active ? 'إيقاف' : 'تفعيل'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditService(srv)}
                            className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 font-semibold"
                          >
                            تعديل
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteService(srv.id)}
                            aria-label="حذف الخدمة"
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Staff / Doctors / Specialists Manager */}
                {canManageStaff && (
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                      <div>
                        <h3 className="text-sm font-bold text-white">فريق العمل والأطباء / المختصون</h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          أضف أفراد فريقك ليظهروا في صفحة الموقع ويختارهم العميل أثناء الحجز.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !(tenant.staffBookingEnabled ?? true);
                          updateMyTenant(() => ({ staffBookingEnabled: next }));
                          onNotify(next ? 'تم إظهار فريق العمل في الموقع.' : 'تم إخفاء فريق العمل مؤقتاً.');
                        }}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-extrabold ${
                          (tenant.staffBookingEnabled ?? true)
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-slate-950 border-slate-700 text-slate-400'
                        }`}
                      >
                        {(tenant.staffBookingEnabled ?? true) ? 'ظاهر في الموقع' : 'مخفي'}
                      </button>
                    </div>

                    <form onSubmit={handleAddStaffMember} className="grid sm:grid-cols-12 gap-3 text-xs items-end">
                      <div className="sm:col-span-4">
                        <label className="block font-semibold text-slate-300 mb-1">الاسم</label>
                        <input
                          type="text"
                          required
                          value={staffName}
                          onChange={(e) => setStaffName(e.target.value)}
                          placeholder="مثال: د. سارة المنصور"
                          className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block font-semibold text-slate-300 mb-1">التخصص / المسمى</label>
                        <input
                          type="text"
                          value={staffRole}
                          onChange={(e) => setStaffRole(e.target.value)}
                          placeholder="مثال: أخصائية بشرة"
                          className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block font-semibold text-slate-300 mb-1">نبذة مختصرة</label>
                        <input
                          type="text"
                          value={staffBio}
                          onChange={(e) => setStaffBio(e.target.value)}
                          placeholder="خبرة 8 سنوات..."
                          className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <button
                          type="submit"
                          className="w-full py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold inline-flex items-center justify-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>إضافة</span>
                        </button>
                      </div>
                    </form>

                    {(tenant.staffMembers || []).length > 0 && (
                      <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg bg-slate-950/60">
                        {(tenant.staffMembers || []).map((stf) => (
                          <div key={stf.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                            <div className="min-w-0">
                              <p className="font-bold text-white truncate">
                                {stf.name}{' '}
                                <span className="text-amber-400 font-semibold">· {stf.role}</span>
                              </p>
                              {stf.bio && <p className="text-slate-400 truncate mt-0.5">{stf.bio}</p>}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  updateMyTenant((prev) => ({
                                    staffMembers: (prev.staffMembers || []).map((m) =>
                                      m.id === stf.id ? { ...m, active: !m.active } : m
                                    ),
                                  }))
                                }
                                className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 text-slate-200 font-semibold"
                              >
                                {stf.active ? 'إيقاف' : 'تفعيل'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateMyTenant((prev) => ({
                                    staffMembers: (prev.staffMembers || []).filter((m) => m.id !== stf.id),
                                  }))
                                }
                                className="p-1 rounded text-slate-400 hover:text-rose-400"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Photo Catalog / Restaurant Menu Manager */}
                {canManageCatalog && (
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                      <div>
                        <h3 className="text-sm font-bold text-white">كتالوج المنتجات / قائمة الطعام المصوّرة</h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          أضف أصنافاً مصوّرة مع التصنيف والسعر لتظهر في قسم الكتالوج داخل موقعك.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !(tenant.menuCatalogEnabled ?? true);
                          updateMyTenant(() => ({ menuCatalogEnabled: next }));
                          onNotify(next ? 'تم تفعيل قسم الكتالوج في الموقع.' : 'تم إخفاء قسم الكتالوج مؤقتاً.');
                        }}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-extrabold ${
                          (tenant.menuCatalogEnabled ?? true)
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-slate-950 border-slate-700 text-slate-400'
                        }`}
                      >
                        {(tenant.menuCatalogEnabled ?? true) ? 'ظاهر في الموقع' : 'مخفي'}
                      </button>
                    </div>

                    <form onSubmit={handleAddCatalogItem} className="grid sm:grid-cols-12 gap-3 text-xs items-end">
                      <div className="sm:col-span-3">
                        <label className="block font-semibold text-slate-300 mb-1">القسم</label>
                        <input
                          type="text"
                          value={catCategory}
                          onChange={(e) => setCatCategory(e.target.value)}
                          placeholder="مثال: المشروبات الساخنة"
                          className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block font-semibold text-slate-300 mb-1">اسم الصنف / المنتج</label>
                        <input
                          type="text"
                          required
                          value={catTitle}
                          onChange={(e) => setCatTitle(e.target.value)}
                          placeholder="مثال: لاتيه إسباني بارد"
                          className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block font-semibold text-slate-300 mb-1">السعر (₺)</label>
                        <input
                          type="number"
                          min={0}
                          dir="ltr"
                          value={catPriceTRY}
                          onChange={(e) => setCatPriceTRY(Number(e.target.value))}
                          className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white font-mono-num rounded-lg"
                        />
                      </div>
                      <div className="sm:col-span-4 flex items-center gap-2">
                        <label className="flex-1 py-2 px-3 rounded-lg border border-slate-700 bg-slate-950 hover:border-amber-500/60 cursor-pointer text-slate-200 font-semibold inline-flex items-center justify-center gap-1.5">
                          <Upload className="w-3.5 h-3.5 text-amber-400" />
                          <span>{uploadingCatalogImg ? 'جاري الرفع...' : catImageUrl ? 'تم تجهيز الصورة ✓' : 'صورة الصنف'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingCatalogImg}
                            onChange={handleUploadCatalogImageFile}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="submit"
                          className="py-2 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold inline-flex items-center gap-1 shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>إضافة</span>
                        </button>
                      </div>
                      <div className="sm:col-span-12">
                        <input
                          type="text"
                          value={catDesc}
                          onChange={(e) => setCatDesc(e.target.value)}
                          placeholder="وصف مختصر للصنف أو المكونات..."
                          className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                        />
                      </div>
                    </form>

                    {(tenant.catalogItems || []).length > 0 && (
                      <div className="grid sm:grid-cols-2 gap-3">
                        {(tenant.catalogItems || []).map((item) => (
                          <div key={item.id} className="p-3 rounded-lg border border-slate-800 bg-slate-950/60 flex items-center justify-between gap-3 text-xs">
                            <div className="flex items-center gap-3 min-w-0">
                              {item.imageUrl && (
                                <img
                                  src={item.imageUrl}
                                  alt={item.title}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-12 h-12 rounded-md object-cover shrink-0 bg-slate-900"
                                />
                              )}
                              <div className="min-w-0">
                                <p className="text-[10px] font-bold text-amber-400">{item.category}</p>
                                <p className="font-bold text-white truncate">{item.title}</p>
                                <p className="text-slate-400 truncate">{item.description}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  updateMyTenant((prev) => ({
                                    catalogItems: (prev.catalogItems || []).map((c) =>
                                      c.id === item.id ? { ...c, active: !c.active } : c
                                    ),
                                  }))
                                }
                                className="px-2 py-1 rounded border border-slate-700 bg-slate-900 text-slate-200 font-semibold"
                              >
                                {item.active ? 'إخفاء' : 'إظهار'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateMyTenant((prev) => ({
                                    catalogItems: (prev.catalogItems || []).filter((c) => c.id !== item.id),
                                  }))
                                }
                                className="p-1 rounded text-slate-400 hover:text-rose-400"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Offers & FAQs Manager */}
                {canManageOffersFaq && (
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                      <div>
                        <h3 className="text-sm font-bold text-white">العروض الموسمية والأسئلة الشائعة</h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          أدر بطاقات العروض الترويجية وإجابات الأسئلة الشائعة لزبائن موقعك.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !(tenant.offersFaqEnabled ?? true);
                          updateMyTenant(() => ({ offersFaqEnabled: next }));
                          onNotify(next ? 'تم تفعيل قسم العروض والأسئلة في الموقع.' : 'تم إخفاء قسم العروض والأسئلة.');
                        }}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-extrabold ${
                          (tenant.offersFaqEnabled ?? true)
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-slate-950 border-slate-700 text-slate-400'
                        }`}
                      >
                        {(tenant.offersFaqEnabled ?? true) ? 'ظاهر في الموقع' : 'مخفي'}
                      </button>
                    </div>

                    <div className="grid lg:grid-cols-2 gap-6 text-xs">
                      {/* Offers column */}
                      <div className="space-y-3">
                        <h4 className="font-bold text-amber-400">العروض والباقات ({(tenant.offers || []).length})</h4>
                        <form onSubmit={handleAddOffer} className="space-y-2 p-3 rounded-lg bg-slate-950/60 border border-slate-800">
                          <div className="grid grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={offerBadge}
                              onChange={(e) => setOfferBadge(e.target.value)}
                              placeholder="الشارة (خصم 20%)"
                              className="px-2.5 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                            />
                            <input
                              type="text"
                              required
                              value={offerTitle}
                              onChange={(e) => setOfferTitle(e.target.value)}
                              placeholder="عنوان العرض..."
                              className="col-span-2 px-2.5 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                            />
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={offerDetails}
                              onChange={(e) => setOfferDetails(e.target.value)}
                              placeholder="تفاصيل العرض..."
                              className="flex-1 px-2.5 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                            />
                            <input
                              type="text"
                              value={offerValidUntil}
                              onChange={(e) => setOfferValidUntil(e.target.value)}
                              placeholder="ينتهي في..."
                              className="w-28 px-2.5 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                            />
                            <button
                              type="submit"
                              className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold shrink-0"
                            >
                              إضافة
                            </button>
                          </div>
                        </form>
                        {(tenant.offers || []).map((off) => (
                          <div key={off.id} className="p-3 rounded-lg border border-slate-800 bg-slate-950/40 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-[10px] font-bold text-amber-400">{off.badge}</span>
                              <p className="font-bold text-white truncate">{off.title}</p>
                              <p className="text-slate-400 truncate">{off.details}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                updateMyTenant((prev) => ({
                                  offers: (prev.offers || []).filter((o) => o.id !== off.id),
                                }))
                              }
                              className="p-1 text-slate-400 hover:text-rose-400 shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>

                      {/* FAQs column */}
                      <div className="space-y-3">
                        <h4 className="font-bold text-amber-400">الأسئلة الشائعة ({(tenant.faqs || []).length})</h4>
                        <form onSubmit={handleAddFaq} className="space-y-2 p-3 rounded-lg bg-slate-950/60 border border-slate-800">
                          <input
                            type="text"
                            required
                            value={faqQuestion}
                            onChange={(e) => setFaqQuestion(e.target.value)}
                            placeholder="السؤال..."
                            className="w-full px-2.5 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                          />
                          <div className="flex gap-2">
                            <input
                              type="text"
                              required
                              value={faqAnswer}
                              onChange={(e) => setFaqAnswer(e.target.value)}
                              placeholder="الإجابة الواضحة..."
                              className="flex-1 px-2.5 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                            />
                            <button
                              type="submit"
                              className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold shrink-0"
                            >
                              إضافة
                            </button>
                          </div>
                        </form>
                        {(tenant.faqs || []).map((fq) => (
                          <div key={fq.id} className="p-3 rounded-lg border border-slate-800 bg-slate-950/40 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-bold text-white truncate">{fq.question}</p>
                              <p className="text-slate-400 truncate mt-0.5">{fq.answer}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                updateMyTenant((prev) => ({
                                  faqs: (prev.faqs || []).filter((f) => f.id !== fq.id),
                                }))
                              }
                              className="p-1 text-slate-400 hover:text-rose-400 shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: SCHEDULE & PRO HOUR-PAUSE CONTROL */}
            {effectiveTab === 'schedule' && (
              <div className="space-y-6">
                {!canEditSchedule ? (
                  /* Paid PRO Upgrade Lock Screen */
                  <div className="bg-slate-900 border border-amber-500/40 rounded-xl p-6 sm:p-8 space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-2 max-w-xl">
                        <div className="inline-flex items-center gap-2 text-xs font-extrabold text-amber-400">
                          <Lock className="w-4 h-4" />
                          <span>خدمة برو مأجورة (PRO Add-On)</span>
                        </div>
                        <h2 className="text-lg font-extrabold text-white">
                          تحديد ساعات العمل وإيقاف ساعات محددة ميزة برو مأجورة
                        </h2>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          عند تفعيل خدمة «التحكم بساعات العمل — برو» من إدارة المنصة، ستتمكن من تعديل أيام ودوام عملك، إيقاف أي ساعة محددة في أي يوم بنقرة واحدة، وإيقاف استقبال الحجوزات مؤقتاً متى شئت.
                        </p>
                      </div>

                      <div className="flex flex-col gap-2 shrink-0">
                        <a
                          href={`https://wa.me/${state.settings.supportWhatsapp}?text=${encodeURIComponent(
                            `مرحباً إدارة ${state.settings.platformName}، أرغب بتفعيل خدمة برو (تحديد وإيقاف ساعات العمل) لنشاطي: ${tenant.name}`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-2"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>طلب تفعيل خدمة برو عبر واتساب</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => setActiveTab('subscription')}
                          className="px-5 py-2 rounded-lg border border-slate-700 bg-slate-950 hover:border-amber-500/50 text-slate-200 text-xs font-bold"
                        >
                          عرض تفاصيل الباقات
                        </button>
                      </div>
                    </div>

                    <div className="pt-5 border-t border-slate-800 grid sm:grid-cols-3 gap-4 text-xs">
                      <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                        <p className="text-slate-400">ساعات العمل الحالية (عرض فقط)</p>
                        <p className="font-mono-num font-bold text-white">
                          {formatTimeArabic(tenant.schedule.startTime)} — {formatTimeArabic(tenant.schedule.endTime)}
                        </p>
                      </div>
                      <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                        <p className="text-slate-400">الفاصل الزمني</p>
                        <p className="font-bold text-white">كل {tenant.schedule.slotIntervalMinutes} دقيقة</p>
                      </div>
                      <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                        <p className="text-slate-400">حالة الصلاحية</p>
                        <p className="font-bold text-amber-400">مقفلة — تتطلب تفعيل برو</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Full PRO Schedule & Specific Hour Pause Control */
                  <>
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-extrabold text-white">إعدادات جدول الدوام وساعات الحجز</span>
                        {tenantDraftDirty && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-bold">
                            تعديلات غير محفوظة
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {tenantDraftDirty && (
                          <button
                            type="button"
                            onClick={handleResetTenantDraft}
                            className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>إلغاء</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleSaveTenantDraft}
                          className={`px-4 py-2 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                            tenantDraftDirty
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                              : 'bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300'
                          }`}
                        >
                          <Save className="w-4 h-4" />
                          <span>حفظ جدول الدوام</span>
                        </button>
                      </div>
                    </div>

                    {/* Global Booking Pause Banner */}
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-amber-400">خدمة برو مفعّلة</span>
                          <span className="text-slate-600">·</span>
                          <span className={`text-xs font-bold ${activeTenant.schedule.paused ? 'text-rose-400' : 'text-emerald-400'}`}>
                            {activeTenant.schedule.paused ? 'الحجز متوقف مؤقتاً' : 'الحجز مفتوح حسب الجدول'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">
                          يمكنك إيقاف استقبال الحجوزات مؤقتاً بالكامل أو إيقاف ساعات محددة من الأسفل ثم الضغط على «حفظ جدول الدوام».
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          updateTenantDraft((prev) => ({
                            schedule: { ...prev.schedule, paused: !prev.schedule.paused },
                          }));
                        }}
                        className={`px-4 py-2.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-2 shrink-0 ${
                          activeTenant.schedule.paused
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40'
                        }`}
                      >
                        {activeTenant.schedule.paused ? (
                          <>
                            <PlayCircle className="w-4 h-4" />
                            <span>استئناف استقبال الحجوزات</span>
                          </>
                        ) : (
                          <>
                            <PauseCircle className="w-4 h-4" />
                            <span>إيقاف الحجز مؤقتاً بالكامل</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Working Days & Hours */}
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6">
                      <div>
                        <h2 className="text-sm font-bold text-white">تحديد أيام وساعات العمل</h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                          الأيام غير المحددة تُعامل تلقائياً كأيام إجازة ولا يمكن للزبائن الحجز فيها.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                        {ARABIC_WEEKDAYS.map((day) => {
                          const active = activeTenant.schedule.workingDays.includes(day.index);
                          return (
                            <button
                              key={day.index}
                              type="button"
                              onClick={() => handleToggleWorkingDay(day.index)}
                              className={`py-2.5 px-3 rounded-lg text-xs font-bold border transition-colors ${
                                active
                                  ? 'bg-amber-500 text-slate-950 border-amber-500'
                                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-600 hover:text-slate-200'
                              }`}
                            >
                              {day.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid sm:grid-cols-3 gap-4 pt-4 border-t border-slate-800 text-xs">
                        <div>
                          <label className="block font-semibold text-slate-300 mb-1.5">
                            بداية الدوام
                          </label>
                          <input
                            type="time"
                            value={activeTenant.schedule.startTime}
                            onChange={(e) =>
                              updateTenantDraft((prev) => ({
                                schedule: { ...prev.schedule, startTime: e.target.value },
                              }))
                            }
                            className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg font-mono-num focus:outline-none focus:border-amber-500"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-300 mb-1.5">
                            نهاية الدوام
                          </label>
                          <input
                            type="time"
                            value={activeTenant.schedule.endTime}
                            onChange={(e) =>
                              updateTenantDraft((prev) => ({
                                schedule: { ...prev.schedule, endTime: e.target.value },
                              }))
                            }
                            className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg font-mono-num focus:outline-none focus:border-amber-500"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-300 mb-1.5">
                            الفاصل الزمني بين المواعيد
                          </label>
                          <select
                            value={activeTenant.schedule.slotIntervalMinutes}
                            onChange={(e) => {
                              const mins = Number(e.target.value) as 15 | 30 | 45 | 60;
                              updateTenantDraft((prev) => ({
                                schedule: {
                                  ...prev.schedule,
                                  slotIntervalMinutes: mins,
                                },
                              }));
                            }}
                            className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg font-semibold focus:outline-none focus:border-amber-500"
                          >
                            <option value={15}>كل 15 دقيقة</option>
                            <option value={30}>كل 30 دقيقة</option>
                            <option value={45}>كل 45 دقيقة</option>
                            <option value={60}>كل 60 دقيقة</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Interactive Pause Specific Hours Panel */}
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <h2 className="text-sm font-bold text-white">
                            إيقاف ساعات محددة في يوم معيّن
                          </h2>
                          <p className="text-xs text-slate-400 mt-0.5">
                            اضغط على أي ساعة لتحديد إيقافها مؤقتاً (مثل وقت استراحة أو انشغال) ثم احفظ التعديلات.
                          </p>
                        </div>
                        <ArabicDatePicker
                          value={manageHoursDate}
                          min={today}
                          onChange={(nextIso) => setManageHoursDate(nextIso)}
                        />
                      </div>

                      {(() => {
                        const previewSlots = generateTimeSlotsForDate(
                          { ...activeTenant, schedule: { ...activeTenant.schedule, paused: false } },
                          manageHoursDate,
                          myBookings
                        );
                        if (previewSlots.length === 0) {
                          return (
                            <p className="text-xs text-slate-400 py-3">
                              هذا اليوم مغلق أو غير مشمول ضمن أيام الدوام.
                            </p>
                          );
                        }
                        return (
                          <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
                            {previewSlots.map((slot) => {
                              const isPausedHour = slot.blockedByOwner;
                              const isCustomerBooked = slot.booked && !slot.blockedByOwner;
                              return (
                                <button
                                  key={slot.time}
                                  type="button"
                                  disabled={isCustomerBooked}
                                  onClick={() => handleToggleBlockHour(manageHoursDate, slot.time)}
                                  className={`py-2.5 px-2 rounded-lg border text-xs font-mono-num font-bold transition-colors ${
                                    isCustomerBooked
                                      ? 'bg-slate-950/50 border-slate-800 text-slate-500 cursor-not-allowed'
                                      : isPausedHour
                                      ? 'bg-rose-500/20 border-rose-500/60 text-rose-300'
                                      : 'bg-slate-950 border-slate-700 text-slate-200 hover:border-amber-500'
                                  }`}
                                >
                                  <span className="block">{formatTimeArabic(slot.time)}</span>
                                  <span className="block text-[10px] font-sans mt-0.5">
                                    {isCustomerBooked
                                      ? 'محجوز'
                                      : isPausedHour
                                      ? 'موقوف'
                                      : 'متاح'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>

                    {/* Specific Closed Dates / Holidays */}
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
                      <div>
                        <h2 className="text-sm font-bold text-white">تواريخ الإغلاق والإجازات الخاصة</h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                          أضف أي تاريخ محدد (أعياد، إجازة سنوية، صيانة) لإيقاف الحجز فيه تلقائياً.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <ArabicDatePicker
                          value={newClosedDate}
                          min={today}
                          clearable
                          placeholder="اختر تاريخ الإغلاق"
                          onChange={(nextIso) => setNewClosedDate(nextIso)}
                        />
                        <button
                          type="button"
                          onClick={handleAddClosedDate}
                          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
                        >
                          <CalendarOff className="w-3.5 h-3.5 text-amber-400" />
                          <span>إضافة يوم إغلاق</span>
                        </button>
                      </div>

                      {activeTenant.schedule.closedDates.length === 0 ? (
                        <p className="text-xs text-slate-400">لا توجد تواريخ إغلاق مضافة حالياً.</p>
                      ) : (
                        <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg bg-slate-950">
                          {activeTenant.schedule.closedDates.map((d) => (
                            <div
                              key={d}
                              className="px-4 py-2.5 flex items-center justify-between text-xs"
                            >
                              <span className="font-mono-num font-semibold text-slate-200">
                                {formatReadableDate(d, 'ar') || d}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveClosedDate(d)}
                                className="text-rose-400 hover:underline font-semibold"
                              >
                                إزالة
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-slate-400">
                        {tenantDraftDirty
                          ? 'اضغط «حفظ جدول الدوام» لاعتماد التعديلات في صفحة الحجز.'
                          : 'إعدادات جدول الدوام محفوظة.'}
                      </p>
                      <div className="flex items-center gap-2 shrink-0">
                        {tenantDraftDirty && (
                          <button
                            type="button"
                            onClick={handleResetTenantDraft}
                            className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>إلغاء</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleSaveTenantDraft}
                          className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
                        >
                          <Save className="w-4 h-4" />
                          <span>حفظ جدول الدوام</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* TAB 3.5: PHOTO GALLERY MANAGER */}
            {effectiveTab === 'gallery' && allowGallery && (
              <div className="space-y-6">
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
                    <div>
                      <h2 className="text-sm font-bold text-white">معرض الصور والأعمال</h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        ارفع صوراً لأعمالك ومنتجاتك أو مكانك لتظهر مباشرة في صفحتك العامة مع إمكانية التكبير.
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono-num mt-1" dir="ltr">
                        Cloud Folder: {galleryFolderPath}
                      </p>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-12 gap-3 items-end text-xs">
                    <div className="sm:col-span-8">
                      <label className="block font-semibold text-slate-300 mb-1.5">
                        وصف الصورة (يظهر أسفل الصورة)
                      </label>
                      <input
                        type="text"
                        value={newGalleryCaption}
                        onChange={(e) => setNewGalleryCaption(e.target.value)}
                        placeholder="مثال: صالة العرض الرئيسية أو أحدث أعمالنا..."
                        className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white placeholder:text-slate-500 rounded-lg focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label
                        className={`w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-extrabold cursor-pointer inline-flex items-center justify-center gap-2 ${
                          uploadingGallery ? 'opacity-60 pointer-events-none' : ''
                        }`}
                      >
                        {uploadingGallery ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Upload className="w-4 h-4" />
                        )}
                        <span>{uploadingGallery ? 'جاري الرفع...' : 'رفع صورة من الجهاز'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingGallery}
                          onChange={handleUploadGalleryFile}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-800 space-y-2.5">
                    <p className="text-xs font-semibold text-slate-400">أو أضف سريعاً من الصور الجاهزة:</p>
                    <div className="flex flex-wrap gap-2">
                      {COVER_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleAddPresetGalleryPhoto(preset.url, preset.label)}
                          className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 hover:border-amber-500/60 text-xs text-slate-200 font-semibold"
                        >
                          + {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-white">
                      الصور الحالية في معرضك ({(activeTenant.gallery || []).length})
                    </h3>
                    {(activeTenant.gallery || []).length > 0 && (
                      <button
                        type="button"
                        onClick={handleSaveTenantDraft}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 ${
                          tenantDraftDirty
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                        }`}
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>حفظ وصف الصور</span>
                      </button>
                    )}
                  </div>

                  {(activeTenant.gallery || []).length === 0 ? (
                    <p className="text-xs text-slate-400">لم تقم بإضافة أي صور بعد.</p>
                  ) : (
                    <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
                      {(activeTenant.gallery || []).map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950 flex flex-col justify-between"
                        >
                          <img
                            src={item.url}
                            alt={item.caption}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="w-full h-36 object-cover"
                          />
                          <div className="p-3 space-y-2">
                            <input
                              type="text"
                              value={item.caption}
                              onChange={(e) =>
                                updateTenantDraft((prev) => ({
                                  gallery: (prev.gallery || []).map((g) =>
                                    g.id === item.id ? { ...g, caption: e.target.value } : g
                                  ),
                                }))
                              }
                              className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 text-slate-200 text-xs rounded-md focus:outline-none focus:border-amber-500"
                            />
                            <button
                              type="button"
                              onClick={() => handleDeleteGalleryPhoto(item.id)}
                              className="w-full py-1.5 rounded-md bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-semibold inline-flex items-center justify-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>حذف الصورة</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3.7: CUSTOMER REVIEWS & STAR RATINGS MANAGER */}
            {effectiveTab === 'reviews' && (
              <div className="space-y-6">
                {!canManageReviews ? (
                  <div className="bg-slate-900 border border-amber-500/40 rounded-xl p-6 sm:p-8 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-2 max-w-xl">
                        <div className="inline-flex items-center gap-2 text-xs font-extrabold text-amber-400">
                          <Lock className="w-4 h-4" />
                          <span>إضافة مميزة (Add-On)</span>
                        </div>
                        <h2 className="text-lg font-extrabold text-white">
                          قسم آراء وتقييمات العملاء (النجوم والتعليقات)
                        </h2>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          ارفع ثقة الزوار ومبيعاتك بعرض تقييمات حقيقية بالنجوم الذهبية وتقييم إجمالي بارز في موقعك، مع إمكانية تشغيل وإيقاف القسم وإدارة التعليقات من لوحتك في أي وقت.
                        </p>
                      </div>
                      <a
                        href={`https://wa.me/${state.settings.supportWhatsapp}?text=${encodeURIComponent(
                          `مرحباً إدارة ${state.settings.platformName}، أرغب بتفعيل إضافة «آراء وتقييمات العملاء» لنشاطي: ${tenant.name}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-2 shrink-0"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>طلب تفعيل الإضافة عبر واتساب</span>
                      </a>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Client ON/OFF Switch Banner for Reviews */}
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                          <span className="text-sm font-bold text-white">
                            حالة قسم التقييمات في موقعك
                          </span>
                          <span className="text-slate-600">·</span>
                          <span
                            className={`text-xs font-bold ${
                              tenant.reviewsEnabled ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {tenant.reviewsEnabled ? 'مفعّل ويظهر للزوار' : 'موقوف حالياً من قبلك'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">
                          يمكنك تشغيل أو إيقاف ظهور قسم «آراء وتقييمات العملاء» في موقعك الشخصي بنقرة واحدة في أي وقت.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const nextVal = !tenant.reviewsEnabled;
                          updateMyTenant(() => ({ reviewsEnabled: nextVal }));
                          onNotify(
                            nextVal
                              ? 'تم تشغيل قسم آراء وتقييمات العملاء في موقعك.'
                              : 'تم إيقاف عرض قسم التقييمات مؤقتاً في موقعك.'
                          );
                        }}
                        className={`px-4 py-2.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-2 shrink-0 ${
                          tenant.reviewsEnabled
                            ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40'
                            : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                        }`}
                      >
                        {tenant.reviewsEnabled ? (
                          <>
                            <PauseCircle className="w-4 h-4" />
                            <span>إيقاف التقييمات في موقعي</span>
                          </>
                        ) : (
                          <>
                            <PlayCircle className="w-4 h-4" />
                            <span>تشغيل التقييمات في موقعي</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Add Review Form */}
                    <form
                      onSubmit={handleAddReview}
                      className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4 text-xs"
                    >
                      <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-3">
                        إضافة تقييم جديد لعميل
                      </h3>
                      <div className="grid sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block font-semibold text-slate-300 mb-1.5">
                            اسم العميل
                          </label>
                          <input
                            type="text"
                            required
                            value={revAuthor}
                            onChange={(e) => setRevAuthor(e.target.value)}
                            placeholder="مثال: أحمد العلي"
                            className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg focus:outline-none focus:border-amber-500"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-300 mb-1.5">
                            التقييم بالنجوم
                          </label>
                          <div className="flex items-center gap-1.5 h-[42px] px-3 bg-slate-950 border border-slate-700 rounded-lg">
                            {([1, 2, 3, 4, 5] as const).map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setRevRating(n)}
                                aria-label={`${n} نجوم`}
                                className="p-0.5 transition-transform hover:scale-110"
                              >
                                <Star
                                  className={`w-5 h-5 ${
                                    n <= revRating
                                      ? 'fill-amber-400 text-amber-400'
                                      : 'text-slate-600'
                                  }`}
                                />
                              </button>
                            ))}
                            <span className="ms-auto font-mono-num font-bold text-amber-400">
                              {revRating}/5
                            </span>
                          </div>
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-300 mb-1.5">
                            مصدر التقييم
                          </label>
                          <select
                            value={revSource}
                            onChange={(e) => setRevSource(e.target.value)}
                            className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg focus:outline-none focus:border-amber-500"
                          >
                            <option value="عميل مؤكد">عميل مؤكد</option>
                            <option value="Google">Google</option>
                            <option value="واتساب">واتساب</option>
                            <option value="إنستغرام">إنستغرام</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-300 mb-1.5">
                          نص تعليق العميل
                        </label>
                        <textarea
                          rows={2}
                          required
                          value={revComment}
                          onChange={(e) => setRevComment(e.target.value)}
                          placeholder="اكتب رأي العميل وتجربته مع نشاطك..."
                          className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-extrabold inline-flex items-center gap-1.5"
                        >
                          <Plus className="w-4 h-4" />
                          <span>إضافة التقييم للموقع</span>
                        </button>
                      </div>
                    </form>

                    {/* Existing Reviews List */}
                    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                      <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
                        <h3 className="text-sm font-bold text-white">
                          التقييمات المسجلة ({(tenant.reviews || []).length})
                        </h3>
                      </div>
                      {(tenant.reviews || []).length === 0 ? (
                        <p className="p-8 text-center text-xs text-slate-400">
                          لم تقم بإضافة أي تقييمات بعد. أضف أول تقييم ليظهر قسم الآراء في موقعك.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-800">
                          {(tenant.reviews || []).map((rev) => (
                            <div
                              key={rev.id}
                              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-800/30"
                            >
                              <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-white text-sm">
                                    {rev.authorName}
                                  </span>
                                  <div className="flex items-center gap-0.5">
                                    {[1, 2, 3, 4, 5].map((i) => (
                                      <Star
                                        key={i}
                                        className={`w-3.5 h-3.5 ${
                                          i <= rev.rating
                                            ? 'fill-amber-400 text-amber-400'
                                            : 'text-slate-700'
                                        }`}
                                      />
                                    ))}
                                  </div>
                                  {rev.source && (
                                    <span className="text-[11px] text-slate-400">
                                      · {rev.source}
                                    </span>
                                  )}
                                  <span
                                    className={`text-[11px] font-bold ${
                                      rev.active ? 'text-emerald-400' : 'text-slate-500'
                                    }`}
                                  >
                                    · {rev.active ? 'ظاهر في الموقع' : 'مخفي'}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-300 leading-relaxed">
                                  «{rev.comment}»
                                </p>
                              </div>

                              <div className="flex items-center gap-2 shrink-0 text-xs">
                                <button
                                  type="button"
                                  onClick={() => handleToggleReviewActive(rev.id)}
                                  className="px-3 py-1.5 rounded-md border border-slate-700 bg-slate-950 hover:border-slate-500 font-semibold text-slate-200"
                                >
                                  {rev.active ? 'إخفاء' : 'إظهار'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteReview(rev.id)}
                                  aria-label="حذف التقييم"
                                  className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* TAB 5: IDENTITY, COLORS & LIVE PREVIEW STUDIO */}
            {effectiveTab === 'identity' && (
              <div className="space-y-5">
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-extrabold text-white">تعديل هوية وتصميم الموقع</h2>
                      {tenantDraftDirty && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-bold">
                          تعديلات غير محفوظة
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">
                      عاين تعديلاتك مباشرة دون تحديث تلقائي، ثم اضغط «حفظ تعديلات الموقع» لتثبيتها في موقعك العام.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {tenantDraftDirty && (
                      <button
                        type="button"
                        onClick={handleResetTenantDraft}
                        className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>إلغاء</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveTenantDraft}
                      className={`px-4 py-2 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                        tenantDraftDirty
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20'
                          : 'bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300'
                      }`}
                    >
                      <Save className="w-4 h-4" />
                      <span>حفظ تعديلات الموقع</span>
                    </button>
                  </div>
                </div>

                <div className="grid xl:grid-cols-12 gap-6 items-start">
                {/* Left / Right Controls Column */}
                <div className="xl:col-span-7 space-y-6">
                  {/* Colors & Theme Customization */}
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                      <div>
                        <h2 className="text-sm font-bold text-white">ألوان ومظهر الموقع</h2>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          عدّل ألوان موقعك بحرية وشاهد النتيجة فوراً على شاشة المعاينة الحية ثم اضغط حفظ.
                        </p>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        القالب المعتمد:{' '}
                        <strong className="text-amber-400">
                          {(WEBSITE_TEMPLATE_META[activeTenant.templateId || 'corporate-store'] || WEBSITE_TEMPLATE_META['corporate-store']).label}
                        </strong>
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      {(
                        [
                          ['dark-luxury', 'داكن وذهبي فاخر', '#f59e0b'],
                          ['light-clinic', 'فاتح نظيف', '#0f766e'],
                          ['emerald-modern', 'زمردي حديث', '#10b981'],
                          ['royal-warm', 'دافئ راقي', '#e11d48'],
                        ] as [BookingTheme, string, string][]
                      ).map(([themeId, label, suggestedAccent]) => (
                        <button
                          key={themeId}
                          type="button"
                          onClick={() => {
                            updateTenantDraft(() => ({
                              theme: themeId,
                              accentColor: suggestedAccent,
                              backgroundColor: '',
                            }));
                          }}
                          className={`p-3 rounded-lg border text-start font-semibold transition-colors ${
                            activeTenant.theme === themeId
                              ? 'border-amber-500 bg-amber-500 text-slate-950 font-extrabold'
                              : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
                      <span className="font-semibold text-slate-300">اللون الرئيسي للأزرار:</span>
                      {[
                        '#f59e0b',
                        '#d97706',
                        '#0f766e',
                        '#0284c7',
                        '#1d4ed8',
                        '#047857',
                        '#e11d48',
                        '#7c3aed',
                      ].map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updateTenantDraft(() => ({ accentColor: hex }))}
                          aria-label={`اختيار اللون ${hex}`}
                          className={`w-7 h-7 rounded-full border-2 transition-transform ${
                            activeTenant.accentColor === hex
                              ? 'border-white scale-110'
                              : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <label className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 cursor-pointer hover:border-amber-500/60">
                        <input
                          type="color"
                          value={activeTenant.accentColor || '#f59e0b'}
                          onChange={(e) => updateTenantDraft(() => ({ accentColor: e.target.value }))}
                          className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                        />
                        <span className="text-[11px] text-slate-300 font-semibold">لون مخصص</span>
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs pt-3 border-t border-slate-800/80">
                      <span className="font-semibold text-slate-300">لون خلفية الموقع:</span>
                      {[
                        { hex: '#020617', label: 'أسود ليلي' },
                        { hex: '#0f172a', label: 'كحلي داكن' },
                        { hex: '#1c1917', label: 'فحمي دافئ' },
                        { hex: '#052e16', label: 'أخضر داكن' },
                        { hex: '#1e1b4b', label: 'بنفسجي داكن' },
                        { hex: '#ffffff', label: 'أبيض نقي' },
                        { hex: '#f8fafc', label: 'رمادي فاتح' },
                        { hex: '#f5f5f4', label: 'كريمي دافئ' },
                      ].map((bg) => (
                        <button
                          key={bg.hex}
                          type="button"
                          title={bg.label}
                          onClick={() => updateTenantDraft(() => ({ backgroundColor: bg.hex }))}
                          aria-label={`اختيار لون الخلفية ${bg.label}`}
                          className={`w-7 h-7 rounded-full border-2 transition-transform ${
                            activeTenant.backgroundColor?.toLowerCase() === bg.hex
                              ? 'border-amber-400 scale-110 ring-2 ring-amber-400/30'
                              : 'border-slate-600'
                          }`}
                          style={{ backgroundColor: bg.hex }}
                        />
                      ))}
                      <label className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 cursor-pointer hover:border-amber-500/60">
                        <input
                          type="color"
                          value={
                            activeTenant.backgroundColor ||
                            (activeTenant.theme === 'dark-luxury' ? '#020617' : '#f8fafc')
                          }
                          onChange={(e) =>
                            updateTenantDraft(() => ({ backgroundColor: e.target.value }))
                          }
                          className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                        />
                        <span className="text-[11px] text-slate-300 font-semibold">خلفية مخصصة</span>
                      </label>
                      {activeTenant.backgroundColor && (
                        <button
                          type="button"
                          onClick={() => updateTenantDraft(() => ({ backgroundColor: '' }))}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 hover:border-slate-500 text-[11px] font-semibold text-slate-400 hover:text-white transition-colors"
                        >
                          افتراضي
                        </button>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-800/80 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-300">خط الموقع المعتمد:</span>
                        {activeTenant.fontFamily && (
                          <button
                            type="button"
                            onClick={() => updateTenantDraft(() => ({ fontFamily: undefined }))}
                            className="text-[11px] text-amber-400 hover:underline"
                          >
                            افتراضي التصميم
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {(
                          [
                            ['Cairo', 'Cairo'],
                            ['Tajawal', 'Tajawal'],
                            ['Alexandria', 'Alexandria'],
                            ['Noto Sans Arabic', 'Noto Arabic'],
                            ['Rubik', 'Rubik'],
                          ] as [TenantFontFamily, string][]
                        ).map(([fontId, label]) => {
                          const isSelected = (activeTenant.fontFamily || (!activeTenant.useCustomHtml ? 'Cairo' : '')) === fontId;
                          return (
                            <button
                              key={fontId}
                              type="button"
                              onClick={() => updateTenantDraft(() => ({ fontFamily: fontId }))}
                              style={{ fontFamily: `'${fontId}', 'Cairo', sans-serif` }}
                              className={`px-2.5 py-2 rounded-lg border text-center font-bold transition-colors ${
                                isSelected
                                  ? 'border-amber-500 bg-amber-500 text-slate-950'
                                  : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-slate-500'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Toggleable Top Promo / Announcement Banner */}
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                      <div className="space-y-0.5">
                        <h2 className="text-sm font-bold text-white inline-flex items-center gap-2">
                          <Megaphone className="w-4 h-4 text-amber-400" />
                          <span>شريط العرض والتنبيه العلوي</span>
                        </h2>
                        <p className="text-[11px] text-slate-400">
                          اعرض عرضاً موسمياً أو تنبيهاً عاجلاً أعلى موقعك مباشرة مع خيار تاريخ انتهاء تلقائي.
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={Boolean(activeTenant.promoBannerEnabled)}
                        onClick={() => {
                          updateTenantDraft((prev) => ({
                            promoBannerEnabled: !prev.promoBannerEnabled,
                            promoBannerBg: prev.promoBannerBg || prev.accentColor || '#ff6c4c',
                          }));
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border transition-colors ${
                          activeTenant.promoBannerEnabled
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-white'
                        }`}
                      >
                        {activeTenant.promoBannerEnabled ? 'مفعّل' : 'موقّف'}
                      </button>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div>
                        <label className="block font-semibold text-slate-300 mb-1.5">نص الإعلان أو العرض</label>
                        <input
                          type="text"
                          value={activeTenant.promoBannerText || ''}
                          onChange={(e) => updateTenantDraft(() => ({ promoBannerText: e.target.value }))}
                          placeholder="مثال: خصم 20% على جميع الحجوزات حتى نهاية الأسبوع"
                          maxLength={140}
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-semibold text-slate-300 mb-1.5">
                            رابط اختياري عند الضغط
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            value={activeTenant.promoBannerLink || ''}
                            onChange={(e) => updateTenantDraft(() => ({ promoBannerLink: e.target.value }))}
                            placeholder="#booking أو https://..."
                            className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500 font-mono-num"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-300 mb-1.5">
                            تاريخ انتهاء تلقائي (اختياري)
                          </label>
                          <input
                            type="date"
                            dir="ltr"
                            value={activeTenant.promoBannerExpiresAt || ''}
                            onChange={(e) =>
                              updateTenantDraft(() => ({ promoBannerExpiresAt: e.target.value }))
                            }
                            className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-amber-500 font-mono-num"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <span className="font-semibold text-slate-300">لون الشريط:</span>
                        {['#ff6c4c', '#0f172a', '#0f766e', '#d97706', '#e11d48', '#1d4ed8', '#047857'].map(
                          (hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => updateTenantDraft(() => ({ promoBannerBg: hex }))}
                              aria-label={`اختيار لون الشريط ${hex}`}
                              className={`w-6 h-6 rounded-full border-2 transition-transform ${
                                (activeTenant.promoBannerBg || activeTenant.accentColor || '#ff6c4c').toLowerCase() ===
                                hex
                                  ? 'border-white scale-110'
                                  : 'border-slate-700'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          )
                        )}
                        <label className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-slate-700 bg-slate-950 cursor-pointer">
                          <input
                            type="color"
                            value={activeTenant.promoBannerBg || activeTenant.accentColor || '#ff6c4c'}
                            onChange={(e) => updateTenantDraft(() => ({ promoBannerBg: e.target.value }))}
                            className="w-4 h-4 rounded cursor-pointer bg-transparent border-0 p-0"
                          />
                          <span className="text-[11px] text-slate-300">مخصص</span>
                        </label>
                      </div>

                      {isPromoBannerActive(activeTenant) && (
                        <div className="pt-1">
                          <p className="text-[11px] text-slate-400 mb-1.5">معاينة الشريط المباشرة:</p>
                          <div
                            style={{
                              backgroundColor: activeTenant.promoBannerBg || activeTenant.accentColor || '#ff6c4c',
                            }}
                            className="px-4 py-2 rounded-lg text-center text-xs font-bold text-white truncate"
                          >
                            {activeTenant.promoBannerText}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Business Details & Magic Wand Tagline */}
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
                    <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-3">
                      بيانات النشاط وروابط التواصل
                    </h2>

                    <div className="grid sm:grid-cols-2 gap-4 text-xs">
                      <div>
                        <label className="block font-semibold text-slate-300 mb-1.5">اسم النشاط</label>
                        <input
                          type="text"
                          value={activeTenant.name}
                          onChange={(e) => updateTenantDraft(() => ({ name: e.target.value }))}
                          className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg text-sm font-semibold focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-300 mb-1.5">
                          المدينة والمنطقة
                        </label>
                        <input
                          type="text"
                          value={activeTenant.city}
                          onChange={(e) => updateTenantDraft(() => ({ city: e.target.value }))}
                          className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg text-sm focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label className="font-semibold text-slate-300">
                            العنوان الترحيبي المختصر (يظهر في واجهة الموقع)
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              const suggestion = generateNextMagicTagline(activeTenant);
                              updateTenantDraft(() => ({ tagline: suggestion }));
                            }}
                            className="px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-bold inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Wand2 className="w-3.5 h-3.5" />
                            <span>عصا سحرية</span>
                          </button>
                        </div>
                        <input
                          type="text"
                          value={activeTenant.tagline || ''}
                          onChange={(e) => updateTenantDraft(() => ({ tagline: e.target.value }))}
                          placeholder="مثال: خدمات احترافية متكاملة في قلب إسطنبول"
                          className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg text-sm focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block font-semibold text-slate-300 mb-1.5">
                          العنوان التفصيلي
                        </label>
                        <input
                          type="text"
                          value={activeTenant.address}
                          onChange={(e) => updateTenantDraft(() => ({ address: e.target.value }))}
                          className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg text-sm focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label className="font-semibold text-slate-300">نبذة عن المكان</label>
                          <button
                            type="button"
                            onClick={() => {
                              const suggestion = generateNextMagicDescription(activeTenant);
                              updateTenantDraft(() => ({ description: suggestion }));
                            }}
                            className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-bold inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Wand2 className="w-3.5 h-3.5" />
                            <span>صياغة تلقائية</span>
                          </button>
                        </div>
                        <textarea
                          rows={3}
                          value={activeTenant.description}
                          onChange={(e) => updateTenantDraft(() => ({ description: e.target.value }))}
                          className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg text-sm focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      {canManageLanguages && (
                        <div className="sm:col-span-2 p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-white">الترجمة متعددة اللغات (التركية TR / الإنجليزية EN)</span>
                            <button
                              type="button"
                              onClick={() => {
                                updateTenantDraft((prev) => {
                                  const next = !(prev.turkishEnabled ?? false);
                                  return { turkishEnabled: next, englishEnabled: next };
                                });
                              }}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-bold border ${
                                activeTenant.turkishEnabled
                                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                                  : 'bg-slate-900 border-slate-700 text-slate-400'
                              }`}
                            >
                              {activeTenant.turkishEnabled ? 'تبديل اللغات مفعّل' : 'متوقف مؤقتاً'}
                            </button>
                          </div>
                          <div className="grid sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block font-semibold text-slate-300 mb-1">اسم النشاط (TR)</label>
                              <input
                                type="text"
                                dir="ltr"
                                value={activeTenant.nameTR || ''}
                                onChange={(e) => updateTenantDraft(() => ({ nameTR: e.target.value }))}
                                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                              />
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-300 mb-1">اسم النشاط (EN)</label>
                              <input
                                type="text"
                                dir="ltr"
                                value={activeTenant.nameEN || ''}
                                onChange={(e) => updateTenantDraft(() => ({ nameEN: e.target.value }))}
                                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                              />
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-300 mb-1">العنوان الترحيبي (TR)</label>
                              <input
                                type="text"
                                dir="ltr"
                                value={activeTenant.taglineTR || ''}
                                onChange={(e) => updateTenantDraft(() => ({ taglineTR: e.target.value }))}
                                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                              />
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-300 mb-1">العنوان الترحيبي (EN)</label>
                              <input
                                type="text"
                                dir="ltr"
                                value={activeTenant.taglineEN || ''}
                                onChange={(e) => updateTenantDraft(() => ({ taglineEN: e.target.value }))}
                                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                              />
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-300 mb-1">النبذة التعريفية (TR)</label>
                              <textarea
                                rows={2}
                                dir="ltr"
                                value={activeTenant.descriptionTR || ''}
                                onChange={(e) => updateTenantDraft(() => ({ descriptionTR: e.target.value }))}
                                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                              />
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-300 mb-1">النبذة التعريفية (EN)</label>
                              <textarea
                                rows={2}
                                dir="ltr"
                                value={activeTenant.descriptionEN || ''}
                                onChange={(e) => updateTenantDraft(() => ({ descriptionEN: e.target.value }))}
                                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block font-semibold text-slate-300 mb-1.5">
                          رقم الواتساب (مع رمز الدولة)
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={activeTenant.whatsapp}
                          onChange={(e) =>
                            updateTenantDraft(() => ({
                              whatsapp: e.target.value.replace(/[^0-9]/g, ''),
                            }))
                          }
                          className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg font-mono-num text-start focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-300 mb-1.5">
                          رابط إنستغرام (Instagram)
                        </label>
                        <input
                          type="url"
                          dir="ltr"
                          value={activeTenant.socialLinks?.instagram ?? activeTenant.socialUrl ?? ''}
                          onChange={(e) =>
                            updateTenantDraft((prev) => ({
                              socialUrl: e.target.value,
                              socialLinks: { ...(prev.socialLinks || {}), instagram: e.target.value },
                            }))
                          }
                          placeholder="https://instagram.com/..."
                          className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white placeholder:text-slate-500 rounded-lg font-mono-num text-start focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-300 mb-1.5">
                          رابط فيسبوك (Facebook)
                        </label>
                        <input
                          type="url"
                          dir="ltr"
                          value={activeTenant.socialLinks?.facebook || ''}
                          onChange={(e) =>
                            updateTenantDraft((prev) => ({
                              socialLinks: { ...(prev.socialLinks || {}), facebook: e.target.value },
                            }))
                          }
                          placeholder="https://facebook.com/..."
                          className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white placeholder:text-slate-500 rounded-lg font-mono-num text-start focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-300 mb-1.5">
                          رابط تيك توك (TikTok)
                        </label>
                        <input
                          type="url"
                          dir="ltr"
                          value={activeTenant.socialLinks?.tiktok || ''}
                          onChange={(e) =>
                            updateTenantDraft((prev) => ({
                              socialLinks: { ...(prev.socialLinks || {}), tiktok: e.target.value },
                            }))
                          }
                          placeholder="https://tiktok.com/@..."
                          className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white placeholder:text-slate-500 rounded-lg font-mono-num text-start focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block font-semibold text-slate-300 mb-1.5">
                          رابط الموقع على خرائط جوجل (Google Maps)
                        </label>
                        <input
                          type="url"
                          dir="ltr"
                          value={activeTenant.socialLinks?.maps || ''}
                          onChange={(e) =>
                            updateTenantDraft((prev) => ({
                              socialLinks: { ...(prev.socialLinks || {}), maps: e.target.value },
                            }))
                          }
                          placeholder="https://maps.google.com/..."
                          className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white placeholder:text-slate-500 rounded-lg font-mono-num text-start focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>

                    {/* Cover Image Selector + Upload */}
                    <div className="pt-4 border-t border-slate-800 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-xs font-bold text-white">صورة الغلاف</h3>
                          <p className="text-[11px] text-slate-500 font-mono-num" dir="ltr">
                            {coverFolderPath}
                          </p>
                        </div>
                        <label
                          className={`px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 hover:border-amber-500/60 text-xs font-semibold text-slate-200 cursor-pointer inline-flex items-center gap-1.5 ${
                            uploadingCover ? 'opacity-60 pointer-events-none' : ''
                          }`}
                        >
                          {uploadingCover ? (
                            <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin" />
                          ) : (
                            <Upload className="w-3.5 h-3.5 text-amber-400" />
                          )}
                          <span>{uploadingCover ? 'جاري الرفع...' : 'رفع صورة من الجهاز'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingCover}
                            onChange={handleUploadCoverFile}
                            className="hidden"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {COVER_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => updateTenantDraft(() => ({ coverImage: preset.url }))}
                            className={`rounded-lg overflow-hidden border-2 bg-slate-950 text-start transition-all ${
                              activeTenant.coverImage === preset.url
                                ? 'border-amber-500'
                                : 'border-slate-800 hover:border-slate-600'
                            }`}
                          >
                            <img
                              src={preset.url}
                              alt={preset.label}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="w-full h-20 object-cover"
                            />
                            <span className="block p-2 text-[11px] font-semibold text-slate-200 truncate">
                              {preset.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-slate-400">
                      {tenantDraftDirty
                        ? 'اضغط «حفظ تعديلات الموقع» لتثبيت الألوان والبيانات في موقعك العام.'
                        : 'جميع بيانات وتصميم موقعك محفوظة.'}
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      {tenantDraftDirty && (
                        <button
                          type="button"
                          onClick={handleResetTenantDraft}
                          className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>إلغاء</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleSaveTenantDraft}
                        className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
                      >
                        <Save className="w-4 h-4" />
                        <span>حفظ تعديلات الموقع</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Interactive Preview Screen Column (Desktop) */}
                <div className="hidden xl:block xl:col-span-5 preview-isolated">
                  <ErrorBoundary compact resetKey="live-preview-desktop">
                    <Suspense fallback={<TenantLazyFallback />}>
                      <TenantLivePreview tenant={activeTenant} />
                    </Suspense>
                  </ErrorBoundary>
                </div>
                </div>

                {/* Quick Mobile/Tablet Floating Live Preview Button (< xl) */}
                <div className="xl:hidden fixed bottom-5 start-5 z-40 no-print">
                  <button
                    type="button"
                    onClick={() => setMobilePreviewOpen(true)}
                    className="px-4 py-2.5 rounded-full bg-[#1e2268] hover:bg-[#2a2f82] text-white text-xs font-extrabold shadow-xl shadow-indigo-950/30 inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Eye className="w-4 h-4 text-[#ff8d4a]" />
                    <span>معاينة مباشرة</span>
                  </button>
                </div>

                {/* Mobile/Tablet Slide-Over Preview Drawer */}
                {mobilePreviewOpen && (
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="معاينة مباشرة للموقع"
                    className="xl:hidden fixed inset-0 z-[180] bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-6"
                    onClick={() => setMobilePreviewOpen(false)}
                  >
                    <div
                      className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl bg-slate-900 border border-slate-700 p-4 space-y-3 shadow-2xl"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
                        <span className="text-sm font-extrabold text-white inline-flex items-center gap-2">
                          <Eye className="w-4 h-4 text-amber-400" />
                          <span>معاينة مباشرة</span>
                        </span>
                        <button
                          type="button"
                          data-modal-close
                          onClick={() => setMobilePreviewOpen(false)}
                          aria-label="إغلاق المعاينة"
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <ErrorBoundary compact resetKey="live-preview-mobile">
                        <Suspense fallback={<TenantLazyFallback />}>
                          <TenantLivePreview tenant={activeTenant} />
                        </Suspense>
                      </ErrorBoundary>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 6: PUBLIC BOOKING LINK & PRINTABLE QR CODE */}
            {effectiveTab === 'share' && (
              <div className="grid md:grid-cols-12 gap-6 items-start">
                <div className="no-print md:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-white">رابط الحجز العام لزبائنك</h2>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      شارك هذا الرابط في البايو أو رسائل الواتساب. يفتح للزبون صفحة حجز نظيفة تماماً باسم وهوية نشاطك دون أي تسجيل دخول.
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                    <span className="font-mono-num text-xs text-amber-400 truncate" dir="ltr">
                      {publicBookingUrl}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyBookingUrl}
                      className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedUrl ? 'تم النسخ' : 'نسخ الرابط'}</span>
                    </button>
                  </div>

                  {tenant.customDomain && (
                    <div className="text-xs text-slate-400">
                      الدومين الخاص المربوط:{' '}
                      <span className="font-mono-num font-bold text-amber-400">
                        <bdi dir="ltr">{tenant.customDomain}</bdi>
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <a
                      href={publicBookingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 text-xs font-extrabold rounded-lg inline-flex items-center gap-2"
                    >
                      <span>فتح صفحة الحجز في تبويب جديد</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>

                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-4 py-2.5 border border-slate-700 bg-slate-950 hover:border-slate-500 text-slate-200 text-xs font-bold rounded-lg inline-flex items-center gap-2"
                    >
                      <Printer className="w-4 h-4 text-amber-400" />
                      <span>طباعة بطاقة كود QR</span>
                    </button>
                  </div>
                </div>

                {/* Printable QR Card (inner QR stays crisp white for 100% camera scannability) */}
                <div className="md:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-7 text-center space-y-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-amber-400">امسح الكود للحجز المباشر</p>
                    <h3 className="text-lg font-extrabold text-white">{tenant.name}</h3>
                    <p className="text-xs text-slate-400">{tenant.city}</p>
                  </div>

                  <div className="inline-block p-4 bg-white border border-slate-200 rounded-xl shadow-lg">
                    <QRCodeSVG value={publicBookingUrl} size={184} level="M" />
                  </div>

                  <p className="text-xs text-slate-400 font-mono-num break-all">
                    <bdi dir="ltr">{tenant.customDomain || `/booking-view/?slug=${tenant.slug}`}</bdi>
                  </p>
                </div>

                {/* Bio Link & Digital Contact Card (vCard .vcf) */}
                {(() => {
                  const bioUrl = buildBioCardUrl(tenant.slug, tenant.customDomain);
                  const websiteUrl = tenant.customDomain
                    ? `https://${tenant.customDomain}`
                    : publicBookingUrl;
                  return (
                    <div className="no-print md:col-span-12 bg-slate-900 border border-emerald-500/30 rounded-xl p-6 grid md:grid-cols-12 gap-6 items-center">
                      <div className="md:col-span-8 space-y-4">
                        <div className="space-y-1">
                          <div className="inline-flex items-center gap-2 text-emerald-400 text-xs font-extrabold">
                            <UserPlus className="w-4 h-4" />
                            <span>رابط Bio وبطاقة التواصل الرقمية (vCard)</span>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            صفحة خفيفة وسريعة مناسبة لبايو إنستغرام وتيك توك وبطاقات العمل، تتيح للزبون حفظ رقمك واسمك مباشرة في هاتفه بنقرة واحدة مع أزرار واتساب وحسابات التواصل وأبرز الخدمات.
                          </p>
                        </div>

                        <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                          <span className="font-mono-num text-xs text-emerald-300 truncate" dir="ltr">
                            {bioUrl}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(bioUrl).catch(() => {});
                              setCopiedBioUrl(true);
                              onNotify('تم نسخ رابط Bio الرقمي.');
                              window.setTimeout(() => setCopiedBioUrl(false), 1800);
                            }}
                            className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                          >
                            {copiedBioUrl ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedBioUrl ? 'تم النسخ' : 'نسخ رابط Bio'}</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <a
                            href={bioUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold rounded-lg inline-flex items-center gap-2"
                          >
                            <span>فتح صفحة Bio</span>
                            <ExternalLink className="w-4 h-4" />
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              downloadTenantVCard(tenant, websiteUrl, bioUrl);
                              onNotify('تم تنزيل بطاقة جهة الاتصال (.vcf).');
                            }}
                            className="px-4 py-2.5 border border-slate-700 bg-slate-950 hover:border-emerald-500/60 text-slate-200 text-xs font-bold rounded-lg inline-flex items-center gap-2"
                          >
                            <UserPlus className="w-4 h-4 text-emerald-400" />
                            <span>تجربة تنزيل بطاقة الهاتف (.vcf)</span>
                          </button>
                        </div>
                      </div>

                      <div className="md:col-span-4 flex flex-col items-center gap-2 text-center">
                        <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-md inline-block">
                          <QRCodeSVG value={bioUrl} size={132} level="M" />
                        </div>
                        <p className="text-[11px] font-bold text-slate-300">QR مخصص لصفحة Bio وحفظ الرقم</p>
                      </div>
                    </div>
                  );
                })()}

                {!tenant.customDomain && (() => {
                  const domainMod = (state.modules || []).find(
                    (m) => m.key === 'allowCustomDomain' || m.id === 'mod-custom-domain'
                  );
                  const domainPriceLabel = domainMod
                    ? formatMoney(
                        domainMod.priceYearlyTRY,
                        displayCurrency,
                        exchangeRate,
                        domainMod.priceYearlyUSD
                      )
                    : '$50';
                  const supportPhoneDigits = (state.settings.supportWhatsapp || '').replace(/[^0-9]/g, '');
                  const cleanWanted = domainRequestInput
                    .trim()
                    .toLowerCase()
                    .replace(/^https?:\/\//, '')
                    .replace(/\/.*$/, '');
                  const waDomainMsg =
                    `مرحباً ${state.settings.platformName}،\n` +
                    `أرغب بطلب شراء وربط دومين خاص لنشاطي:\n` +
                    `• النشاط: ${tenant.name}\n` +
                    `• الرابط الحالي: ${publicBookingUrl}\n` +
                    `• الدومين المقترح: ${cleanWanted || '(لم يُحدد بعد — يرجى اقتراح المتاح)'}\n` +
                    `• الباقة السنوية للدومين: ${domainPriceLabel} / سنة`;
                  const waDomainHref = supportPhoneDigits
                    ? `https://wa.me/${supportPhoneDigits}?text=${encodeURIComponent(waDomainMsg)}`
                    : `https://wa.me/?text=${encodeURIComponent(waDomainMsg)}`;

                  return (
                    <div className="md:col-span-12 bg-slate-900 border border-cyan-500/30 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                      <div className="space-y-1.5 max-w-2xl">
                        <div className="inline-flex items-center gap-2 text-cyan-400 text-xs font-extrabold">
                          <Globe className="w-4 h-4" />
                          <span>احصل على دومين خاص باسم نشاطك (.com / .net)</span>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          اجعل موقعك احترافياً أمام زبائنك بعنوان مستقل خاص بك بالكامل بدلاً من الرابط المشترك، شاملاً التجهيز الفني والربط الكامل مع نظام الحجز.
                        </p>
                        <p className="text-[11px] text-slate-400">
                          التكلفة السنوية التقديرية:{' '}
                          <span dir="ltr" className="font-mono-num font-bold text-amber-400">
                            {domainPriceLabel} / سنة
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0 lg:w-[430px]">
                        <input
                          type="text"
                          dir="ltr"
                          value={domainRequestInput}
                          onChange={(e) => setDomainRequestInput(e.target.value)}
                          placeholder="example-salon.com"
                          className="flex-1 px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-cyan-300 placeholder:text-slate-500 text-xs font-mono-num text-start focus:outline-none focus:border-cyan-400"
                        />
                        <a
                          href={waDomainHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shrink-0"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>طلب الدومين عبر واتساب</span>
                        </a>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* TAB 7: SUBSCRIPTION STATUS & RENEWAL REQUEST (Strictly Read-Only Status) */}
            {effectiveTab === 'subscription' && (
              <div className="grid md:grid-cols-12 gap-6 items-start">
                <div className="md:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <h2 className="text-base font-bold text-white">
                      حالة اشتراكك الحالية
                    </h2>
                    <button
                      type="button"
                      disabled={refreshSubBusy}
                      onClick={handleRefreshSubscriptionStatus}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      {refreshSubBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{refreshSubBusy ? 'جارٍ التحديث...' : 'تحديث الحالة'}</span>
                    </button>
                  </div>

                  <dl className="space-y-3 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-slate-400">الباقة الحالية</dt>
                      <dd className="font-bold text-white">{currentPlan?.name}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">حالة الاشتراك</dt>
                      <dd className="font-bold">
                        {effSub === 'active' && <span className="text-emerald-400">نشط</span>}
                        {effSub === 'expired' && <span className="text-amber-400">منتهي</span>}
                        {effSub === 'suspended' && <span className="text-rose-400">موقوف</span>}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">تاريخ الانتهاء</dt>
                      <dd className="font-mono-num font-semibold text-slate-200">
                        {tenant.subscriptionEnd}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">الأيام المتبقية</dt>
                      <dd className="font-mono-num font-bold text-amber-400">
                        {remDays >= 0 ? `${remDays} يوم` : '0 يوم (بحاجة لتجديد)'}
                      </dd>
                    </div>
                  </dl>

                  {myRenewalRequests.length > 0 && (
                    <div className="pt-4 border-t border-slate-800 space-y-2">
                      <p className="text-xs font-bold text-slate-300">سجل طلبات التجديد:</p>
                      {myRenewalRequests.map((r) => (
                        <div
                          key={r.id}
                          className="text-xs flex items-center justify-between text-slate-400 py-1"
                        >
                          <span>
                            {r.months} شهر · {r.createdAt}
                          </span>
                          <span
                            className={`font-bold ${
                              r.status === 'approved'
                                ? 'text-emerald-400'
                                : r.status === 'rejected'
                                ? 'text-rose-400'
                                : 'text-amber-400'
                            }`}
                          >
                            {r.status === 'pending' && 'قيد المراجعة'}
                            {r.status === 'approved' && 'تم الاعتماد'}
                            {r.status === 'rejected' && 'مرفوض'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="md:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="border-b border-slate-800 pb-3 space-y-1">
                    <h2 className="text-base font-bold text-white">
                      ترقية الاشتراك أو إضافة خدمات مدفوعة (الانتقال للدفع)
                    </h2>
                    <p className="text-xs text-slate-400">
                      {state.settings.trialEnabled
                        ? `النسخة المجانية (${state.settings.defaultTrialDays || 7} أيام) للعرض فقط بدون إضافات — اختر الباقة أو الخدمات التي ترغب بها للانتقال للدفع وتفعيلها فوراً.`
                        : 'اختر الباقة أو الخدمات التي ترغب بها للانتقال للدفع وتفعيلها فوراً.'}
                    </p>
                  </div>

                  {pendingPaymentOrder ? (
                    <div className="space-y-4 text-xs">
                      <div className="p-4 rounded-xl bg-slate-950 border border-amber-500/40 space-y-2">
                        <div className="flex justify-between">
                          <span className="text-slate-400">رقم الفاتورة</span>
                          <span className="font-mono-num font-bold text-amber-400" dir="ltr">
                            {pendingPaymentOrder.invoiceNumber}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">الباقة والمدة</span>
                          <span className="font-bold text-white">
                            {pendingPaymentOrder.planName} ({pendingPaymentOrder.months} شهر)
                          </span>
                        </div>
                        {pendingPaymentOrder.addons.length > 0 && (
                          <div className="pt-1.5 border-t border-slate-800">
                            <span className="text-slate-400 block mb-1">الخدمات المضافة:</span>
                            <div className="flex flex-wrap gap-1.5">
                              {pendingPaymentOrder.addons.map((a) => (
                                <span
                                  key={a}
                                  className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] text-slate-200 font-semibold"
                                >
                                  {a}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        <div className="pt-2 border-t border-slate-800 flex justify-between items-center text-sm">
                          <span className="font-bold text-slate-200">المبلغ المطلوب للدفع</span>
                          <span className="font-mono-num font-extrabold text-amber-400" dir="ltr">
                            {pendingPaymentOrder.totalDisplay}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={handleStartRenewalCardPayment}
                          disabled={renewCardPayBusy}
                          className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 disabled:opacity-60 text-slate-950 font-extrabold inline-flex items-center justify-center gap-2"
                        >
                          {renewCardPayBusy ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <CreditCard className="w-4 h-4" />
                          )}
                          <span>
                            {renewCardPayBusy
                              ? 'جاري تجهيز بوابة الدفع بالبطاقة...'
                              : 'الدفع بالبطاقة أونلاين'}
                          </span>
                          {!renewCardPayBusy && <ExternalLink className="w-3.5 h-3.5" />}
                        </button>

                        {renewCardPayError && (
                          <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px] font-semibold space-y-1.5 text-center">
                            <p>{renewCardPayError}</p>
                            {state.settings.mainStoreUrl && (
                              <a
                                href={`${state.settings.mainStoreUrl}${
                                  state.settings.mainStoreUrl.includes('?') ? '&' : '?'
                                }order=${encodeURIComponent(
                                  pendingPaymentOrder.invoiceNumber
                                )}&plan=${encodeURIComponent(
                                  pendingPaymentOrder.planName
                                )}&email=${encodeURIComponent(tenant.ownerEmail)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-1 text-amber-400 underline font-bold"
                              >
                                <span>الانتقال إلى المتجر الرئيسي يدوياً</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        )}

                        <a
                          href={`https://wa.me/${state.settings.supportWhatsapp}?text=${encodeURIComponent(
                            `مرحباً ${state.settings.platformName}، أرغب بإتمام الدفع وتفعيل طلبي:\n` +
                              `• رقم الفاتورة: ${pendingPaymentOrder.invoiceNumber}\n` +
                              `• النشاط: ${tenant.name}\n` +
                              `• الباقة: ${pendingPaymentOrder.planName} (${pendingPaymentOrder.months} شهر)\n` +
                              (pendingPaymentOrder.addons.length > 0
                                ? `• الخدمات الإضافية: ${pendingPaymentOrder.addons.join('، ')}\n`
                                : '') +
                              `• الإجمالي: ${pendingPaymentOrder.totalDisplay}`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center justify-center gap-2"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>إتمام الدفع والتفعيل عبر واتساب</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => setPendingPaymentOrder(null)}
                          className="w-full py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 hover:text-white font-semibold"
                        >
                          تعديل الطلب أو إنشاء طلب آخر
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitRenewal} className="space-y-4 text-xs">
                      <div>
                        <label className="block font-semibold text-slate-300 mb-1.5">
                          الباقة المطلوبة
                        </label>
                        <select
                          value={renewPlanId}
                          onChange={(e) =>
                            setRenewPlanId(
                              e.target.value as 'starter' | 'booking_pro' | 'enterprise'
                            )
                          }
                          className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg font-semibold focus:outline-none focus:border-amber-500"
                        >
                          {state.plans.map((p) => {
                            const pDisplay = formatMoney(
                              p.priceMonthlyTRY,
                              displayCurrency,
                              exchangeRate,
                              p.priceMonthlyUSD
                            );
                            return (
                              <option key={p.id} value={p.id}>
                                {p.name} ({pDisplay} / شهرياً)
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-300 mb-1.5">مدة الاشتراك</label>
                        <select
                          value={renewMonths}
                          onChange={(e) => setRenewMonths(Number(e.target.value))}
                          className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg font-semibold focus:outline-none focus:border-amber-500"
                        >
                          <option value={1}>شهر واحد</option>
                          <option value={3}>3 أشهر</option>
                          <option value={6}>6 أشهر</option>
                          <option value={12}>سنة كاملة (توفير شهرين)</option>
                        </select>
                      </div>

                      {(state.modules || []).some((m) => m.active) && (
                        <div className="space-y-1.5">
                          <label className="block font-semibold text-slate-300">
                            إضافة خدمات مدفوعة لموقعك (اختياري)
                          </label>
                          <div className="max-h-36 overflow-y-auto space-y-1 p-2 rounded-lg bg-slate-950 border border-slate-800">
                            {(state.modules || [])
                              .filter((m) => m.active)
                              .map((mod) => {
                                const checked = renewAddonIds.includes(mod.id);
                                const mPrice =
                                  renewMonths >= 12
                                    ? formatMoney(
                                        mod.priceYearlyTRY,
                                        displayCurrency,
                                        exchangeRate,
                                        mod.priceYearlyUSD
                                      )
                                    : formatMoney(
                                        mod.priceMonthlyTRY * renewMonths,
                                        displayCurrency,
                                        exchangeRate,
                                        (mod.priceMonthlyUSD ?? tryToUsd(mod.priceMonthlyTRY, exchangeRate)) *
                                          renewMonths
                                      );
                                return (
                                  <label
                                    key={mod.id}
                                    className="flex items-center justify-between gap-2 text-[11px] cursor-pointer py-1 px-1.5 rounded hover:bg-slate-900"
                                  >
                                    <span className="flex items-center gap-2 min-w-0">
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() =>
                                          setRenewAddonIds((prev) =>
                                            prev.includes(mod.id)
                                              ? prev.filter((id) => id !== mod.id)
                                              : [...prev, mod.id]
                                          )
                                        }
                                        className="accent-amber-500 w-3.5 h-3.5 shrink-0"
                                      />
                                      <span className="text-slate-200 truncate">{mod.name}</span>
                                    </span>
                                    <span
                                      dir="ltr"
                                      className="font-mono-num text-amber-400 font-bold shrink-0"
                                    >
                                      +{mPrice}
                                    </span>
                                  </label>
                                );
                              })}
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block font-semibold text-slate-300 mb-1.5">
                          ملاحظة إضافية (اختياري)
                        </label>
                        <textarea
                          rows={2}
                          value={renewNote}
                          onChange={(e) => setRenewNote(e.target.value)}
                          placeholder="مثال: نرغب بربط دومين خاص..."
                          className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white placeholder:text-slate-500 rounded-lg focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between">
                        <span className="text-slate-300 font-bold">الإجمالي للدفع:</span>
                        <span dir="ltr" className="font-mono-num font-extrabold text-amber-400 text-sm">
                          {renewTotalDisplay}
                        </span>
                      </div>

                      <button
                        type="submit"
                        className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 text-sm font-extrabold rounded-lg transition-colors inline-flex items-center justify-center gap-2"
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>الانتقال للدفع وتفعيل الخدمات ({renewTotalDisplay})</span>
                      </button>
                    </form>
                  )}
                </div>

                {/* Direct Support Messaging to Master Admin */}
                <div className="md:col-span-12 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
                  <div className="border-b border-slate-800 pb-3">
                    <h2 className="text-base font-bold text-white">
                      الدعم الفني والرسائل المباشرة مع إدارة المنصة
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      أرسل أي طلب أو استفسار لإدارة المنصة وتابع الردود هنا مباشرة.
                    </p>
                  </div>

                  <form onSubmit={handleSendSupportTicket} className="grid md:grid-cols-12 gap-3 text-xs">
                    <div className="md:col-span-4">
                      <input
                        type="text"
                        required
                        value={ticketSubject}
                        onChange={(e) => setTicketSubject(e.target.value)}
                        placeholder="موضوع الرسالة (مثال: طلب ربط دومين)"
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div className="md:col-span-6">
                      <input
                        type="text"
                        required
                        value={ticketMessage}
                        onChange={(e) => setTicketMessage(e.target.value)}
                        placeholder="اكتب تفاصيل طلبك لإدارة المنصة..."
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <button
                        type="submit"
                        className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold rounded-lg transition-colors"
                      >
                        إرسال للإدارة
                      </button>
                    </div>
                  </form>

                  {myTickets.length > 0 && (
                    <div className="divide-y divide-slate-800 border-t border-slate-800 pt-2">
                      {myTickets.map((tkt) => (
                        <div key={tkt.id} className="py-3.5 space-y-2 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-white">{tkt.subject}</span>
                            <span
                              className={`font-bold ${
                                tkt.status === 'replied'
                                  ? 'text-emerald-400'
                                  : tkt.status === 'closed'
                                  ? 'text-slate-400'
                                  : 'text-amber-400'
                              }`}
                            >
                              {tkt.status === 'open'
                                ? 'بانتظار رد الإدارة'
                                : tkt.status === 'replied'
                                ? 'تم الرد'
                                : 'مغلقة'}{' '}
                              · {tkt.createdAt}
                            </span>
                          </div>
                          <p className="text-slate-300">{tkt.message}</p>
                          {tkt.reply && (
                            <div className="p-3 rounded-lg bg-emerald-950/30 border border-emerald-500/30 text-emerald-100">
                              <span className="font-bold text-emerald-400">رد الإدارة: </span>
                              {tkt.reply}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
            </div>
          </main>
        </div>
      </div>

      {/* Add / Edit Service Modal */}
      {showServiceModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 rounded-xl max-w-md w-full p-6 border border-slate-800 shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setShowServiceModal(false)}
              className="absolute top-4 end-4 p-1.5 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-base font-extrabold text-white">
              {editingService ? 'تعديل الخدمة' : 'إضافة خدمة جديدة'}
            </h3>
            <form onSubmit={handleSaveService} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">اسم الخدمة</label>
                <input
                  type="text"
                  required
                  value={sTitle}
                  onChange={(e) => setSTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg text-sm focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    المدة بالدقائق (اختياري)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={sDuration || ''}
                    placeholder="30"
                    onChange={(e) => setSDuration(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white placeholder:text-slate-600 rounded-lg font-mono-num focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    السعر بالليرة ₺ (يُحوّل تلقائياً إلى $)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={sPriceTRY || ''}
                    placeholder="بدون سعر"
                    onChange={(e) => setSPriceTRY(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white placeholder:text-slate-600 rounded-lg font-mono-num focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-400">
                {sPriceTRY > 0 ? (
                  <>
                    يعرض للعملاء بصيغة:{' '}
                    <span className="font-mono-num font-bold text-amber-400" dir="ltr">
                      {formatMoney(sPriceTRY, displayCurrency, exchangeRate)}
                    </span>
                  </>
                ) : (
                  'يمكنك ترك السعر فارغاً ليظهر الحجز بدون سعر.'
                )}
              </p>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">وصف مختصر</label>
                <textarea
                  rows={2}
                  value={sDesc}
                  onChange={(e) => setSDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg focus:outline-none focus:border-amber-500"
                />
              </div>
              <label className="flex items-center gap-2 font-semibold text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sActive}
                  onChange={(e) => setSActive(e.target.checked)}
                  className="accent-amber-500"
                />
                <span>الخدمة مفعّلة وظاهرة للحجز</span>
              </label>
              <button
                type="submit"
                className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-extrabold rounded-lg mt-2"
              >
                حفظ الخدمة
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Manual Booking Modal */}
      {showManualModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 rounded-xl max-w-md w-full p-6 border border-slate-800 shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setShowManualModal(false)}
              className="absolute top-4 end-4 p-1.5 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-base font-extrabold text-white">إضافة حجز يدوي (هاتف / حضوري)</h3>
            {mError && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">
                {mError}
              </div>
            )}
            <form onSubmit={handleManualBooking} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">اسم الزبون</label>
                <input
                  type="text"
                  required
                  value={mCustomerName}
                  onChange={(e) => setMCustomerName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  رقم الجوال / الواتساب
                </label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={mCustomerPhone}
                  onChange={(e) => setMCustomerPhone(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg text-start font-mono-num focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">الخدمة</label>
                <select
                  value={mServiceId}
                  onChange={(e) => setMServiceId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg focus:outline-none focus:border-amber-500"
                >
                  {tenant.services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} ({s.duration} دقيقة)
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">التاريخ</label>
                  <ArabicDatePicker
                    value={mDate}
                    min={today}
                    onChange={(nextIso) => setMDate(nextIso)}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">الوقت</label>
                  <input
                    type="time"
                    value={mTime}
                    onChange={(e) => setMTime(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg font-mono-num focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">ملاحظات (اختياري)</label>
                <input
                  type="text"
                  value={mNotes}
                  onChange={(e) => setMNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg focus:outline-none focus:border-amber-500"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-extrabold rounded-lg mt-2"
              >
                حفظ وتأكيد الحجز
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Deep-linked / Selected Booking Details Modal */}
      {selectedBookingId && (() => {
        const selectedBooking = myBookings.find((b) => b.id === selectedBookingId) || null;
        const selectedWaUrl = selectedBooking
          ? buildOwnerWhatsappConfirmUrl({
              customerPhone: selectedBooking.customerPhone,
              customerName: selectedBooking.customerName,
              tenantName: tenant.name,
              serviceTitle: selectedBooking.serviceTitle,
              date: selectedBooking.date,
              timeFormatted: formatTimeArabic(selectedBooking.time),
              referenceCode: selectedBooking.referenceCode,
            })
          : null;

        return (
          <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden shadow-2xl">
              <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-bold text-white">تفاصيل الحجز</h3>
                  {selectedBooking && (
                    <span className="font-mono-num text-xs px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      {selectedBooking.referenceCode}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={closeBookingDetailsModal}
                  className="text-slate-400 hover:text-white p-1"
                  aria-label="إغلاق تفاصيل الحجز"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {loadingDeepLinkedBooking ? (
                <div className="p-10 text-center space-y-2 text-slate-300">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-amber-400" />
                  <p className="text-xs">جاري جلب بيانات الحجز من السحابة...</p>
                </div>
              ) : !selectedBooking ? (
                <div className="p-8 text-center space-y-3">
                  <p className="text-sm font-bold text-white">
                    {deepLinkNotFound ? 'تعذر العثور على هذا الحجز' : 'الحجز غير متوفر حالياً'}
                  </p>
                  <p className="text-xs text-slate-400">
                    قد يكون الحجز محذوفاً أو تابعاً لنشاط آخر غير مسموح بالوصول إليه.
                  </p>
                  <button
                    type="button"
                    onClick={closeBookingDetailsModal}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold"
                  >
                    العودة لقائمة الحجوزات
                  </button>
                </div>
              ) : (
                <div className="p-5 space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-950/80 border border-slate-800 rounded-xl p-4">
                    <div>
                      <span className="text-[11px] text-slate-400 block mb-0.5">اسم العميل</span>
                      <span className="text-sm font-bold text-white">{selectedBooking.customerName}</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 block mb-0.5">رقم الجوال</span>
                      <span className="text-sm font-mono-num text-slate-200" dir="ltr">
                        {selectedBooking.customerPhone}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 block mb-0.5">الخدمة</span>
                      <span className="font-semibold text-white">
                        {selectedBooking.serviceTitle} ({selectedBooking.serviceDuration} دقيقة)
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 block mb-0.5">التاريخ والوقت</span>
                      <span className="font-mono-num font-bold text-amber-300">
                        {selectedBooking.date} — {formatTimeArabic(selectedBooking.time)}
                      </span>
                    </div>
                    {selectedBooking.staffMemberName && (
                      <div>
                        <span className="text-[11px] text-slate-400 block mb-0.5">المختص</span>
                        <span className="font-semibold text-white">{selectedBooking.staffMemberName}</span>
                      </div>
                    )}
                    <div>
                      <span className="text-[11px] text-slate-400 block mb-0.5">حالة الحجز</span>
                      <span className={`font-bold ${STATUS_LABELS[selectedBooking.status].colorClass}`}>
                        {STATUS_LABELS[selectedBooking.status].label}
                      </span>
                    </div>
                  </div>

                  {selectedBooking.notes && (
                    <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3">
                      <span className="text-[11px] text-slate-400 block mb-1">ملاحظات العميل</span>
                      <p className="text-slate-200 leading-relaxed">{selectedBooking.notes}</p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
                    {selectedBooking.status !== 'confirmed' && selectedBooking.status !== 'completed' && (
                      <button
                        type="button"
                        onClick={() => handleBookingStatus(selectedBooking.id, 'confirmed')}
                        className="px-3 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 font-bold"
                      >
                        تأكيد الحجز
                      </button>
                    )}
                    {selectedBooking.status !== 'completed' && selectedBooking.status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => handleBookingStatus(selectedBooking.id, 'completed')}
                        className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold"
                      >
                        تحديد كمكتمل
                      </button>
                    )}
                    {selectedBooking.status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => handleBookingStatus(selectedBooking.id, 'cancelled')}
                        className="px-3 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 font-bold"
                      >
                        إلغاء الحجز
                      </button>
                    )}

                    {selectedBooking.receiptToken && !selectedBooking.receiptRevoked && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard
                              .writeText(buildReceiptUrl(selectedBooking.receiptToken!))
                              .catch(() => {});
                            onNotify('تم نسخ رابط إيصال الحجز الآمن.');
                          }}
                          className="px-3 py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 font-bold"
                        >
                          نسخ رابط الإيصال
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRevokeBookingReceipt(selectedBooking.id)}
                          className="px-3 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 font-bold"
                        >
                          إلغاء الرابط
                        </button>
                      </>
                    )}

                    {selectedWaUrl && (
                      <a
                        href={selectedWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1.5 ms-auto"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>رسالة تأكيد واتساب</span>
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
