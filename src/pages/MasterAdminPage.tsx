import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AuthSession,
  Booking,
  BookingChannel,
  Currency,
  IndustryPreset,
  PlatformModule,
  PlatformSettings,
  PlatformState,
  SaaSPlan,
  Tenant,
  TenantCategory,
  WebsiteTemplate,
} from '../types';
import {
  ALL_WEBSITE_TEMPLATES,
  BOOKING_CHANNEL_META,
  INDUSTRY_PRESETS,
  MASTER_ADMIN_EMAIL,
  WEBSITE_TEMPLATE_META,
  addDaysISO,
  appendAuditLog,
  createInvoiceRecord,
  createNewTenantRecord,
  daysRemaining,
  getEffectiveSubscriptionState,
  todayISO,
} from '../store/platformStore';
import { buildBookingUrl, buildImpersonateUrl, navigateTo } from '../utils/router';
import { isCloudinaryConfigured } from '../utils/cloudinary';
import {
  DEFAULT_USD_TO_TRY_RATE,
  formatMoneyPair,
  formatTry,
  tryToUsd,
  usdToTry,
} from '../utils/formatters';
import {
  SUPER_ADMIN_EMAIL,
  auth,
  consumePendingGoogleRedirect,
  getFirebaseIdToken,
  isSuperAdminUser,
  saveRememberedMasterEmail,
  signInWithGoogleUnified,
  signOutUnified,
  translateFirebaseAuthError,
} from '../firebase';
import {
  deleteTenantFromFirestore,
  seedInitialStateToFirestore,
  syncPlatformConfigToFirestore,
  syncTenantToFirestore,
} from '../utils/firestoreSync';
import {
  MainSiteBridgeStatus,
  fetchMainSiteBridgeStatus,
  sendMainSiteEvent,
  sendMainSiteHeartbeat,
  sendMainSiteTestPing,
} from '../utils/mainSiteBridge';
import { downloadServerFirestoreBackup } from '../utils/adminBackup';
import { MasterAnalyticsTab } from '../components/master/MasterAnalyticsTab';
import { MasterShowcaseTab } from '../components/master/MasterShowcaseTab';
import {
  getLandingShowcaseItems,
  getShowcaseHideKeysForTenant,
  isDefaultShowcaseSlug,
  SHOWCASE_HIDDEN_PREFIX,
  toShowcaseHiddenKey,
} from '../utils/showcaseItems';
import { MasterInboxTab } from '../components/master/MasterInboxTab';
import { MasterSeoTab } from '../components/master/MasterSeoTab';
import { BrandEmblem } from '../components/BrandEmblem';
import { PlatformNotificationBell } from '../components/PlatformNotificationBell';
import { MasterMonitoringTab } from '../components/master/MasterMonitoringTab';
import type { EditorTab } from '../components/master/MasterSiteEditor';
import { TenantHoverEyeButton } from '../components/master/TenantHoverEyeButton';
import { TenantRowActions } from '../components/master/TenantRowActions';
import { SiteHealthChecklist } from '../components/SiteHealthChecklist';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { lazyWithRetry } from '../utils/lazyWithRetry';

const MasterFinanceTab = lazyWithRetry(() =>
  import('../components/master/MasterFinanceTab').then((m) => ({ default: m.MasterFinanceTab }))
);
const MasterPresetsTab = lazyWithRetry(() =>
  import('../components/master/MasterPresetsTab').then((m) => ({ default: m.MasterPresetsTab }))
);
const MasterAuditLogTab = lazyWithRetry(() =>
  import('../components/master/MasterSecurityBackupTab').then((m) => ({
    default: m.MasterAuditLogTab,
  }))
);
const MasterBackupTab = lazyWithRetry(() =>
  import('../components/master/MasterSecurityBackupTab').then((m) => ({
    default: m.MasterBackupTab,
  }))
);
const MasterSiteEditor = lazyWithRetry(() =>
  import('../components/master/MasterSiteEditor').then((m) => ({ default: m.MasterSiteEditor }))
);
const MasterAiSiteBuilder = lazyWithRetry(() =>
  import('../components/master/MasterAiSiteBuilder').then((m) => ({
    default: m.MasterAiSiteBuilder,
  }))
);

const MASTER_EXTRA_TEMPLATE_SLUGS = [
  'roast-mile-cafe',
  'velvet-salon',
  'lumiere-beauty',
  'dentocare-riyadh',
  'syal-express',
];

const MASTER_DUPLICATE_TEMPLATE_GROUPS: readonly string[][] = [
  ['preset-salon', 'preset-printshop', 'preset-realestate'],
  ['preset-specialty-cafe', 'roast-mile-cafe'],
  ['lumiere-beauty', 'dentocare-riyadh', 'velvet-salon'],
];

function computeVisibleTemplateCount(state: PlatformState): number {
  const hiddenKeys = new Set(state.settings.hiddenPresetIds || []);
  const groupIndex = new Map<string, number>();
  MASTER_DUPLICATE_TEMPLATE_GROUPS.forEach((group, idx) => {
    group.forEach((key) => groupIndex.set(key, idx));
  });
  const allKeys = [
    ...INDUSTRY_PRESETS.map((p) => p.id),
    ...state.tenants
      .filter((t) => MASTER_EXTRA_TEMPLATE_SLUGS.includes(t.slug))
      .map((t) => t.slug),
  ];
  const seenGroups = new Set<number>();
  let count = 0;
  for (const rawKey of allKeys) {
    if (hiddenKeys.has(rawKey)) continue;
    const gIdx = groupIndex.get(rawKey);
    if (gIdx !== undefined) {
      if (seenGroups.has(gIdx)) continue;
      seenGroups.add(gIdx);
    }
    count += 1;
  }
  return count;
}

const MasterTabFallback: React.FC<{ isLight: boolean }> = ({ isLight }) => (
  <div
    className={`rounded-2xl border p-10 flex flex-col items-center justify-center gap-3 text-xs font-bold ${
      isLight
        ? 'bg-white border-slate-200 text-slate-500'
        : 'bg-slate-900 border-slate-800 text-slate-400'
    }`}
  >
    <div className="w-7 h-7 rounded-full border-2 border-[#f15a29]/25 border-t-[#f15a29] animate-spin" />
    <span>جارٍ تحميل القسم...</span>
  </div>
);
import {
  buildTrackingSnippetPreview,
  evaluateTenantHealth,
  HealthFixTarget,
  normalizeTrackingIds,
} from '../utils/siteHealth';
import { describeSiteTechStack } from '../utils/siteTechStack';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Cloud,
  Code2,
  Copy,
  CreditCard,
  DatabaseBackup,
  ExternalLink,
  Globe,
  History,
  KeyRound,
  Layers,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Moon,
  PanelLeftClose,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';

interface DomainVerifyResult {
  domain: string;
  expectedHost: string;
  dnsResolved: boolean;
  pointsToPlatform: boolean;
  cnameRecords: string[];
  aRecords: string[];
  ssl: {
    reachable: boolean;
    valid: boolean;
    issuer?: string;
    validTo?: string;
    error?: string;
  };
  cloudflare?: {
    configured: boolean;
    attempted: boolean;
    status?: string;
    sslStatus?: string;
    hostnameId?: string;
    message?: string;
  };
  checkedAt: string;
}

interface MasterAdminPageProps {
  state: PlatformState;
  session: AuthSession | null;
  authReady?: boolean;
  onUpdateState: (next: PlatformState) => void;
  onLogin: (session: AuthSession) => void;
  onLogout: () => void | Promise<void>;
  onNotify: (msg: string) => void;
}

type MasterTab =
  | 'overview'
  | 'tenants'
  | 'ai_builder'
  | 'presets'
  | 'showcase'
  | 'modules'
  | 'finance'
  | 'renewals'
  | 'plans'
  | 'analytics'
  | 'inbox'
  | 'seo'
  | 'audit'
  | 'backup'
  | 'monitoring'
  | 'settings';

const DUPLICATE_DEMO_TENANT_GROUPS: readonly string[][] = [
  ['dar-al-nokhba-store', 'al-mizan-advisory'],
  ['qaf-cafe', 'roast-mile-cafe'],
  ['lumiere-beauty', 'dentocare-riyadh', 'velvet-salon'],
];

function getDeduplicatedDemoTenants(tenants: Tenant[]): {
  unique: Tenant[];
  duplicateCount: number;
} {
  const presentSlugs = new Set(tenants.map((t) => t.slug));
  const hiddenSlugs = new Set<string>();
  for (const group of DUPLICATE_DEMO_TENANT_GROUPS) {
    let keptPrimary = false;
    for (const slug of group) {
      if (!presentSlugs.has(slug)) continue;
      if (!keptPrimary) {
        keptPrimary = true;
      } else {
        hiddenSlugs.add(slug);
      }
    }
  }
  const unique = tenants.filter((t) => !hiddenSlugs.has(t.slug));
  return { unique, duplicateCount: tenants.length - unique.length };
}

const VerifiedSeal: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-label="Verified" role="img">
    <path
      fill="#1D9BF0"
      d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81c-.66-1.31-1.91-2.19-3.34-2.19s-2.67.88-3.33 2.19c-1.4-.46-2.91-.2-3.92.81s-1.26 2.52-.8 3.91c-1.31.67-2.2 1.91-2.2 3.34s.89 2.67 2.2 3.34c-.46 1.39-.21 2.9.8 3.91s2.52 1.26 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.68-.88 3.34-2.19c1.39.45 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34z"
    />
    <path
      fill="#FFFFFF"
      d="M10.54 16.2L6.8 12.46l1.41-1.42 2.33 2.33 5.25-5.25 1.41 1.41-6.66 6.67z"
    />
  </svg>
);

export const MasterAdminPage: React.FC<MasterAdminPageProps> = ({
  state,
  session,
  authReady = true,
  onUpdateState,
  onLogin,
  onLogout,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<MasterTab>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [breadcrumbOpen, setBreadcrumbOpen] = useState<'root' | 'group' | null>(null);
  const breadcrumbMenuRef = useRef<HTMLDivElement>(null);
  const [masterTheme, setMasterTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('master_theme_v1') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [quickSearch, setQuickSearch] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'expired' | 'suspended'>('all');
  const [showDuplicateDemos, setShowDuplicateDemos] = useState(false);

  const [gateError, setGateError] = useState('');
  const [googleBusy, setGoogleBusy] = useState(false);

  const [cloudSeedBusy, setCloudSeedBusy] = useState(false);
  const [serverBackupBusy, setServerBackupBusy] = useState(false);
  const [syncApiBusy, setSyncApiBusy] = useState(false);
  const [bridgeStatus, setBridgeStatus] = useState<MainSiteBridgeStatus | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  const [showAddTenant, setShowAddTenant] = useState(false);
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const [liveEditorTenantId, setLiveEditorTenantId] = useState<string | null>(null);
  const [liveEditorInitialTab, setLiveEditorInitialTab] = useState<EditorTab | undefined>(undefined);
  const [liveEditorRepairFixes, setLiveEditorRepairFixes] = useState<string[] | undefined>(undefined);
  const [emailModalTenant, setEmailModalTenant] = useState<Tenant | null>(null);
  const [deleteModalTenant, setDeleteModalTenant] = useState<Tenant | null>(null);
  const [deletingTenant, setDeletingTenant] = useState(false);
  const [healthModalTenant, setHealthModalTenant] = useState<Tenant | null>(null);
  const [masterSeoTitleInput, setMasterSeoTitleInput] = useState('');
  const [masterSeoDescInput, setMasterSeoDescInput] = useState('');
  const [masterSeoKeywordsInput, setMasterSeoKeywordsInput] = useState('');
  const [masterGa4Input, setMasterGa4Input] = useState('');
  const [masterMetaPixelInput, setMasterMetaPixelInput] = useState('');
  const [masterTiktokPixelInput, setMasterTiktokPixelInput] = useState('');
  const [techModalTenant, setTechModalTenant] = useState<Tenant | null>(null);
  const [cloneModalTenant, setCloneModalTenant] = useState<Tenant | null>(null);
  const [cloneName, setCloneName] = useState('');
  const [cloneCity, setCloneCity] = useState('');
  const [cloneEmail, setCloneEmail] = useState('');
  const [cloneAccent, setCloneAccent] = useState('#f59e0b');
  const [cloneKeepHtml, setCloneKeepHtml] = useState(true);
  const [cloneOpenEditor, setCloneOpenEditor] = useState(false);
  const [publishedDialog, setPublishedDialog] = useState<{
    name: string;
    email: string;
    slug: string;
    isCustomHtml: boolean;
  } | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [emailResetUid, setEmailResetUid] = useState(true);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<TenantCategory>('متجر وشركة');
  const [newTemplateId, setNewTemplateId] = useState<WebsiteTemplate>('corporate-store');
  const [newBookingChannel, setNewBookingChannel] = useState<BookingChannel>('none');
  const [newAllowScheduleControl, setNewAllowScheduleControl] = useState(false);
  const [newAllowTurkishLang, setNewAllowTurkishLang] = useState(false);
  const [newAllowReviews, setNewAllowReviews] = useState(true);
  const [newAllowStaffBooking, setNewAllowStaffBooking] = useState(false);
  const [newAllowMenuCatalog, setNewAllowMenuCatalog] = useState(false);
  const [newAllowOffersFaq, setNewAllowOffersFaq] = useState(true);
  const [newAllowAnalytics, setNewAllowAnalytics] = useState(true);
  const [newAllowVisitTypes, setNewAllowVisitTypes] = useState(false);
  const [newCity, setNewCity] = useState('إسطنبول');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newPlan, setNewPlan] = useState<'starter' | 'booking_pro' | 'enterprise'>('starter');
  const [newDays, setNewDays] = useState(30);
  const [addError, setAddError] = useState('');

  const [domainModalTenant, setDomainModalTenant] = useState<Tenant | null>(null);
  const [domainInput, setDomainInput] = useState('');
  const [issueDomainInvoice, setIssueDomainInvoice] = useState(true);
  const [openDomainsPanel, setOpenDomainsPanel] = useState(false);
  const [copiedDnsKey, setCopiedDnsKey] = useState('');
  const [domainVerifyBusy, setDomainVerifyBusy] = useState(false);
  const [domainVerifyError, setDomainVerifyError] = useState('');
  const [domainVerifyResult, setDomainVerifyResult] = useState<DomainVerifyResult | null>(null);
  const [domainVerifyMap, setDomainVerifyMap] = useState<Record<string, DomainVerifyResult>>({});
  const [waActionDialog, setWaActionDialog] = useState<{
    title: string;
    summary: string;
    waUrl: string;
  } | null>(null);
  const [extendModalTenant, setExtendModalTenant] = useState<Tenant | null>(null);
  const [permModalTenant, setPermModalTenant] = useState<Tenant | null>(null);
  const [newPlanFeatureDrafts, setNewPlanFeatureDrafts] = useState<Record<string, string>>({});
  const [draftPlans, setDraftPlans] = useState<SaaSPlan[]>(() => state.plans);
  const [plansDirty, setPlansDirty] = useState(false);
  const [draftModules, setDraftModules] = useState<PlatformModule[]>(() => state.modules || []);
  const [modulesDirty, setModulesDirty] = useState(false);
  const [draftSettings, setDraftSettings] = useState<PlatformSettings>(() => state.settings);
  const [settingsDirty, setSettingsDirty] = useState(false);
  const stateRef = useRef(state);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const closeBreadcrumb = (e: MouseEvent) => {
      if (breadcrumbMenuRef.current && !breadcrumbMenuRef.current.contains(e.target as Node)) {
        setBreadcrumbOpen(null);
      }
    };
    document.addEventListener('mousedown', closeBreadcrumb);
    return () => document.removeEventListener('mousedown', closeBreadcrumb);
  }, []);

  useEffect(() => {
    if (!plansDirty) setDraftPlans(state.plans);
  }, [state.plans, plansDirty]);

  useEffect(() => {
    if (!modulesDirty) setDraftModules(state.modules || []);
  }, [state.modules, modulesDirty]);

  useEffect(() => {
    if (!settingsDirty) setDraftSettings(state.settings);
  }, [state.settings, settingsDirty]);

  useEffect(() => {
    if (!healthModalTenant) return;
    setMasterSeoTitleInput(healthModalTenant.seoTitle || '');
    setMasterSeoDescInput(healthModalTenant.seoDescription || '');
    setMasterSeoKeywordsInput(healthModalTenant.seoKeywords || '');
    setMasterGa4Input(healthModalTenant.ga4MeasurementId || '');
    setMasterMetaPixelInput(healthModalTenant.metaPixelId || '');
    setMasterTiktokPixelInput(healthModalTenant.tiktokPixelId || '');
  }, [healthModalTenant?.id]);

  useEffect(() => {
    if (activeTab !== 'settings' || !isSuperAdminUser(auth.currentUser)) return;
    let cancelled = false;
    fetchMainSiteBridgeStatus().then((res) => {
      if (!cancelled && res.ok && res.status) {
        setBridgeStatus(res.status);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  const handleIncomingLiveBooking = useCallback(
    (incomingBooking: Booking) => {
      const latest = stateRef.current;
      if (latest.bookings.some((b) => b.id === incomingBooking.id)) return;
      onUpdateState({
        ...latest,
        bookings: [incomingBooking, ...latest.bookings],
      });
    },
    [onUpdateState]
  );

  const isLight = masterTheme === 'light';

  const toggleMasterTheme = () => {
    const next = masterTheme === 'dark' ? 'light' : 'dark';
    setMasterTheme(next);
    try {
      localStorage.setItem('master_theme_v1', next);
    } catch {
      // ignore storage errors
    }
    onNotify(
      next === 'light'
        ? 'تم تفعيل الوضع النهاري في لوحة الماستر.'
        : 'تم تفعيل الوضع الليلي في لوحة الماستر.'
    );
  };

  const applyPresetToAddForm = (preset: IndustryPreset) => {
    setSelectedPresetId(preset.id);
    setNewCategory(preset.category);
    setNewTemplateId(preset.templateId);
    setNewBookingChannel(preset.bookingChannel);
    setNewPlan(preset.recommendedPlan);
    setNewAllowScheduleControl(preset.modules.allowScheduleControl);
    setNewAllowTurkishLang(preset.modules.allowTurkishLang);
    setNewAllowReviews(preset.modules.allowReviews);
    setNewAllowStaffBooking(preset.modules.allowStaffBooking);
    setNewAllowMenuCatalog(preset.modules.allowMenuCatalog);
    setNewAllowOffersFaq(preset.modules.allowOffersFaq);
    setNewAllowAnalytics(preset.modules.allowAnalytics);
    setNewAllowVisitTypes(preset.modules.allowVisitTypes);
  };

  const handleOpenFromPreset = (preset: IndustryPreset) => {
    applyPresetToAddForm(preset);
    setAddError('');
    setShowAddTenant(true);
  };

  useEffect(() => {
    let active = true;
    consumePendingGoogleRedirect()
      .then(async (res) => {
        if (!active) return;
        if (res.user) {
          if (!isSuperAdminUser(res.user)) {
            await signOutUnified();
            await onLogout();
            setGateError('الدخول محصور بحساب المدير العام المعتمد فقط عبر Firebase Auth.');
            return;
          }
          const verifiedEmail = res.user.email || SUPER_ADMIN_EMAIL;
          saveRememberedMasterEmail(verifiedEmail);
          onLogin({
            role: 'master',
            uid: res.user.uid,
            email: verifiedEmail,
            name: res.user.displayName || 'مدير المنصة',
          });
        } else if (res.error) {
          const msg = translateFirebaseAuthError(res.error);
          if (msg) setGateError(msg);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Wait for Firebase Auth to restore persisted local session before showing the sign-in gate
  if (!authReady) {
    return (
      <main
        id="main-content"
        className="min-h-screen bg-[#f8f9fc] text-[#1e2268] flex items-center justify-center p-6"
      >
        <div className="flex flex-col items-center gap-3 text-xs text-slate-600 font-semibold">
          <BrandEmblem className="w-11 h-9 mb-1" />
          <div className="w-7 h-7 rounded-full border-2 border-[#ff723f]/25 border-t-[#f15a29] animate-spin" />
          <span>جارٍ استعادة جلسة المدير المحفوظة...</span>
        </div>
      </main>
    );
  }

  if (!session || session.role !== 'master' || !isSuperAdminUser(auth.currentUser)) {
    const signedInNonAdmin = auth.currentUser;

    if (signedInNonAdmin && !isSuperAdminUser(signedInNonAdmin)) {
      return (
        <main
          id="main-content"
          className="min-h-screen bg-[#fff9f5] text-[#1e2268] flex items-center justify-center p-6"
        >
          <div className="max-w-sm w-full bg-white border border-slate-200/80 rounded-3xl overflow-hidden text-center shadow-2xl shadow-indigo-950/10">
            <div
              className="px-7 py-6 text-white relative overflow-hidden flex flex-col items-center gap-2.5"
              style={{
                background: 'linear-gradient(125deg, #1e2268 0%, #2a2f82 70%, #f15a29 165%)',
              }}
            >
              <div className="relative z-10 w-11 h-11 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-white" />
              </div>
              <div className="relative z-10">
                <p className="text-[11px] font-bold text-white/80">مسار محمي · {state.settings.platformName}</p>
                <h1 className="text-lg font-extrabold text-white mt-0.5">الوصول غير مصرح به</h1>
              </div>
            </div>

            <div className="p-7 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                هذا المسار مخصص لمدير المنصة العام فقط. حسابك الحالي غير مخوّل للدخول إلى لوحة الماستر.
              </p>

              <button
                type="button"
                onClick={() => navigateTo('/', { replace: true })}
                className="w-full py-3 px-4 bg-gradient-to-r from-[#ff723f] to-[#f15a29] hover:from-[#ff8555] hover:to-[#e0481e] text-white text-sm font-extrabold rounded-full transition-all shadow-lg shadow-orange-500/25 cursor-pointer"
              >
                العودة إلى الصفحة الرئيسية
              </button>

              {session?.role === 'tenant' && (
                <button
                  type="button"
                  onClick={() => navigateTo('/dashboard', { replace: true })}
                  className="w-full py-2.5 px-4 bg-[#f8f9fc] hover:bg-orange-50 border border-slate-200 text-[#1e2268] text-xs font-bold rounded-full transition-colors cursor-pointer"
                >
                  الذهاب إلى لوحة موقعي
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  void onLogout();
                }}
                className="w-full text-center text-xs font-bold text-slate-500 hover:text-rose-600 transition-colors pt-1 cursor-pointer"
              >
                تسجيل الخروج من الحساب الحالي
              </button>
            </div>
          </div>
        </main>
      );
    }

    const handleGoogleMasterLogin = async () => {
      setGateError('');
      setGoogleBusy(true);
      try {
        const fbUser = await signInWithGoogleUnified();
        if (!isSuperAdminUser(fbUser)) {
          await signOutUnified();
          await onLogout();
          setGateError('الدخول محصور بحساب المدير العام المعتمد فقط عبر Firebase Auth.');
          return;
        }
        const verifiedEmail = fbUser.email || SUPER_ADMIN_EMAIL;
        saveRememberedMasterEmail(verifiedEmail);
        onLogin({
          role: 'master',
          uid: fbUser.uid,
          email: verifiedEmail,
          name: fbUser.displayName || 'مدير المنصة',
        });
      } catch (err) {
        const msg = translateFirebaseAuthError(err);
        if (msg) {
          setGateError(msg);
        }
      } finally {
        setGoogleBusy(false);
      }
    };

    return (
      <main
        id="main-content"
        className="min-h-screen bg-[#fff9f5] text-[#1e2268] flex items-center justify-center p-6"
      >
        <div className="max-w-sm w-full bg-white border border-slate-200/80 rounded-3xl overflow-hidden shadow-2xl shadow-indigo-950/10">
          <div
            className="px-7 py-6 text-white relative overflow-hidden"
            style={{
              background: 'linear-gradient(125deg, #ff6c4c 0%, #ff8d4a 60%, #ffa75b 100%)',
            }}
          >
            <div className="pointer-events-none absolute -top-10 -left-10 w-32 h-32 rounded-full bg-white/15" />
            <div className="relative z-10 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
                <BrandEmblem inverted className="w-7 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-white/90">مسار خاص محمي · {state.settings.platformName}</p>
                <h1 className="text-xl font-extrabold text-white leading-tight">دخول لوحة الماستر</h1>
              </div>
            </div>
          </div>

          <div className="p-7 space-y-5">
            <p className="text-xs text-slate-600 leading-relaxed">
              تتحقق البوابة تلقائياً من صلاحية المدير العام عبر حساب Google الموحّد في منصة{' '}
              <span dir="ltr" className="font-mono-num text-[#f15a29] font-semibold">
                {state.settings.platformName || 'SitePilot'}
              </span>
              .
            </p>

            {gateError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
                {gateError}
              </div>
            )}

            <button
              type="button"
              disabled={googleBusy}
              onClick={handleGoogleMasterLogin}
              className="w-full py-3 px-4 bg-gradient-to-r from-[#ff723f] to-[#f15a29] hover:from-[#ff8555] hover:to-[#e0481e] disabled:opacity-60 text-white text-sm font-extrabold rounded-full transition-all flex items-center justify-center gap-2.5 shadow-lg shadow-orange-500/25 cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 bg-white rounded-full p-0.5" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
              </svg>
              <span>
                {googleBusy ? 'جارٍ التحقق عبر Google...' : 'الدخول الموحّد بحساب Google'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('/', { replace: true })}
              className="w-full text-center text-xs font-bold text-slate-500 hover:text-[#1e2268] transition-colors pt-1 cursor-pointer"
            >
              العودة إلى الصفحة الرئيسية
            </button>
          </div>
        </div>
      </main>
    );
  }

  const { unique: uniqueDemoTenants, duplicateCount: duplicateDemoCount } =
    getDeduplicatedDemoTenants(state.tenants);
  const visibleTenants = showDuplicateDemos ? state.tenants : uniqueDemoTenants;

  const activeCount = visibleTenants.filter(
    (t) => getEffectiveSubscriptionState(t) === 'active'
  ).length;
  const expiredCount = visibleTenants.filter(
    (t) => getEffectiveSubscriptionState(t) === 'expired'
  ).length;
  const suspendedCount = visibleTenants.filter(
    (t) => getEffectiveSubscriptionState(t) === 'suspended'
  ).length;
  const pendingRenewals = state.renewalRequests.filter((r) => r.status === 'pending');

  const monthlyRevenueTRY = visibleTenants.reduce((sum, t) => {
    if (getEffectiveSubscriptionState(t) !== 'active') return sum;
    const plan = state.plans.find((p) => p.id === t.planId);
    return sum + (plan?.priceMonthlyTRY || 0);
  }, 0);

  const filteredTenants = visibleTenants.filter((t) => {
    const eff = getEffectiveSubscriptionState(t);
    if (statusFilter !== 'all' && eff !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.ownerEmail.toLowerCase().includes(q) ||
      t.slug.toLowerCase().includes(q) ||
      t.city.toLowerCase().includes(q) ||
      (t.customDomain && t.customDomain.toLowerCase().includes(q))
    );
  });

  const handleToggleSuspend = (tenant: Tenant) => {
    const nextStatus: Tenant['subscriptionStatus'] =
      tenant.subscriptionStatus === 'active' ? 'suspended' : 'active';
    const nextTenants = state.tenants.map((t) =>
      t.id === tenant.id ? { ...t, subscriptionStatus: nextStatus } : t
    );
    const nextState = appendAuditLog(
      { ...state, tenants: nextTenants },
      {
        actor: 'مدير المنصة (Master)',
        action: nextStatus === 'suspended' ? 'إيقاف اشتراك مشترك' : 'إعادة تفعيل اشتراك',
        target: tenant.name,
        details:
          nextStatus === 'suspended'
            ? 'تم إيقاف الحساب وتجميد صفحة الموقع مؤقتاً'
            : 'تمت إعادة تفعيل الموقع ونظام الحجز',
        severity: nextStatus === 'suspended' ? 'warning' : 'success',
      }
    );
    onUpdateState(nextState);
    onNotify(
      nextStatus === 'suspended'
        ? `تم إيقاف اشتراك «${tenant.name}» وتوقفت صفحة حجزه فوراً.`
        : `تم تفعيل اشتراك «${tenant.name}» بنجاح.`
    );
  };

  const handleExtendDays = (tenant: Tenant, extraDays: number) => {
    const today = todayISO();
    const base = tenant.subscriptionEnd >= today ? tenant.subscriptionEnd : today;
    const newEnd = addDaysISO(base, extraDays);
    const nextTenants = state.tenants.map((t) =>
      t.id === tenant.id
        ? { ...t, subscriptionStatus: 'active' as const, subscriptionEnd: newEnd }
        : t
    );
    const plan = state.plans.find((p) => p.id === tenant.planId);
    const monthsApprox = extraDays >= 360 ? 12 : Math.max(1, Math.round(extraDays / 30));
    const amountTRY =
      extraDays >= 360
        ? plan?.priceYearlyTRY || 4500
        : (plan?.priceMonthlyTRY || 450) * monthsApprox;

    let nextState: PlatformState = { ...state, tenants: nextTenants };
    nextState = createInvoiceRecord(nextState, {
      tenantId: tenant.id,
      tenantName: tenant.name,
      planId: tenant.planId,
      planName: plan?.name || tenant.planId,
      amountTRY,
      paymentMethod: 'تحويل بنكي',
      status: 'paid',
      periodLabel: `تمديد اشتراك +${extraDays} يوم`,
    });
    const extPair = formatMoneyPair(
      amountTRY,
      state.settings.currencyDefault || 'USD',
      state.settings.usdToTryRate || DEFAULT_USD_TO_TRY_RATE
    );
    nextState = appendAuditLog(nextState, {
      actor: 'مدير المنصة (Master)',
      action: 'تمديد اشتراك وإصدار فاتورة',
      target: tenant.name,
      details: `تمديد حتى ${newEnd} (+${extraDays} يوم) · فاتورة ${extPair.primary} (${extPair.secondary})`,
      severity: 'success',
    });

    onUpdateState(nextState);
    setExtendModalTenant(null);
    onNotify(`تم تمديد اشتراك «${tenant.name}» حتى ${newEnd} وإصدار الفاتورة تلقائياً.`);

    const digits = (tenant.whatsapp || tenant.phone || '').replace(/[^0-9]/g, '');
    const waMsg =
      `مرحباً ${tenant.name}،\n` +
      `تم تجديد وتمديد اشتراك موقعكم بنجاح في ${state.settings.platformName}:\n` +
      `• الباقة: ${plan?.name || tenant.planId}\n` +
      `• المدة المضافة: +${extraDays} يوم\n` +
      `• تاريخ الانتهاء الجديد: ${newEnd}\n` +
      `• قيمة الفاتورة: ${extPair.primary} (≈ ${extPair.secondary})\n` +
      `• رابط موقعكم: ${tenant.customDomain ? `https://${tenant.customDomain}` : buildBookingUrl(tenant.slug)}`;
    setWaActionDialog({
      title: 'تم تمديد الاشتراك — إبلاغ العميل عبر واتساب',
      summary: `تم تمديد اشتراك «${tenant.name}» حتى ${newEnd} بقيمة ${extPair.primary}.`,
      waUrl: digits
        ? `https://wa.me/${digits}?text=${encodeURIComponent(waMsg)}`
        : `https://wa.me/?text=${encodeURIComponent(waMsg)}`,
    });
  };

  const handleSaveCustomDomain = (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainModalTenant) return;
    const cleaned = domainInput
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');

    const nextTenants = state.tenants.map((t) =>
      t.id === domainModalTenant.id
        ? {
            ...t,
            customDomain: cleaned || undefined,
            permissions: {
              ...t.permissions,
              allowCustomDomain: cleaned ? true : t.permissions?.allowCustomDomain ?? true,
            },
          }
        : t
    );

    const domainModule = (state.modules || []).find(
      (m) => m.key === 'allowCustomDomain' || m.id === 'mod-custom-domain'
    );
    const domainYearlyUSD =
      domainModule?.priceYearlyUSD ??
      tryToUsd(domainModule?.priceYearlyTRY || 1800, exchangeRate);
    const domainYearlyTRY =
      domainModule?.priceYearlyTRY || usdToTry(domainYearlyUSD || 50, exchangeRate);

    let nextState: PlatformState = { ...state, tenants: nextTenants };
    if (cleaned && issueDomainInvoice) {
      nextState = createInvoiceRecord(nextState, {
        tenantId: domainModalTenant.id,
        tenantName: domainModalTenant.name,
        planId: domainModalTenant.planId,
        planName: `بيع وربط دومين خاص (${cleaned})`,
        amountTRY: domainYearlyTRY,
        paymentMethod: 'تحويل بنكي',
        status: 'paid',
        periodLabel: 'بيع وتسجيل دومين لمدة سنة كاملة',
        notes: `النطاق: ${cleaned} · السعر: $${domainYearlyUSD}`,
      });
    }

    nextState = appendAuditLog(nextState, {
      actor: 'مدير المنصة (Master)',
      action: cleaned ? 'بيع وربط دومين خاص' : 'إزالة دومين مخصص',
      target: domainModalTenant.name,
      details: cleaned
        ? `الدومين المربوط: ${cleaned}${issueDomainInvoice ? ` · تم تسجيل فاتورة بيع ($${domainYearlyUSD})` : ''}`
        : 'تمت إزالة الدومين المخصص',
      severity: cleaned ? 'success' : 'info',
    });
    const targetTenant = domainModalTenant;
    onUpdateState(nextState);
    setDomainModalTenant(null);
    onNotify(
      cleaned
        ? `تم بيع وربط الدومين الخاص ${cleaned} بنشاط «${targetTenant.name}»${
            issueDomainInvoice ? ' وإصدار الفاتورة بنجاح.' : '.'
          }`
        : `تم إزالة الدومين المخصص عن «${targetTenant.name}».`
    );

    if (cleaned) {
      const digits = (targetTenant.whatsapp || targetTenant.phone || '').replace(/[^0-9]/g, '');
      const serverHost = typeof window !== 'undefined' ? window.location.hostname : '';
      const waMsg =
        `مرحباً ${targetTenant.name}،\n` +
        `تم تفعيل وربط دومينكم الخاص على منصة ${state.settings.platformName}:\n` +
        `• الدومين: https://${cleaned}\n` +
        (issueDomainInvoice ? `• رسوم حجز وربط الدومين (سنة): $${domainYearlyUSD}\n` : '') +
        (serverHost ? `• سجل التوجيه (CNAME): ${serverHost}\n` : '') +
        `• الرابط البديل الاحتياطي: ${buildBookingUrl(targetTenant.slug)}`;
      setWaActionDialog({
        title: 'تم ربط الدومين الخاص — إرسال التفاصيل عبر واتساب',
        summary: `تم ربط النطاق ${cleaned} بنشاط «${targetTenant.name}». يمكنك إرسال الرابط وتفاصيل التفعيل للعميل الآن.`,
        waUrl: digits
          ? `https://wa.me/${digits}?text=${encodeURIComponent(waMsg)}`
          : `https://wa.me/?text=${encodeURIComponent(waMsg)}`,
      });
    }
  };

  const handleVerifyDomainSsl = async (rawDomain: string, provisionCloudflare = false) => {
    const cleaned = rawDomain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');
    if (!cleaned) {
      setDomainVerifyError('أدخل اسم الدومين أولاً قبل الفحص.');
      return;
    }

    setDomainVerifyBusy(true);
    setDomainVerifyError('');
    try {
      const token = await getFirebaseIdToken();
      if (!token) {
        setDomainVerifyError('تعذر التحقق من جلسة المدير — أعد تسجيل الدخول.');
        return;
      }
      const resp = await fetch('/api/domains/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ domain: cleaned, provisionCloudflare }),
      });
      const data = (await resp.json()) as DomainVerifyResult & { error?: string };
      if (!resp.ok) {
        setDomainVerifyError(data.error || 'تعذر إتمام فحص الدومين.');
        return;
      }
      setDomainVerifyResult(data);
      setDomainVerifyMap((prev) => ({ ...prev, [cleaned]: data }));
      if (data.cloudflare?.message) {
        onNotify(data.cloudflare.message);
      } else if (data.ssl?.valid) {
        onNotify(`الدومين ${cleaned} نشط مع شهادة أمان SSL صالحة.`);
      } else if (data.dnsResolved) {
        onNotify(`تم العثور على سجلات DNS للدومين ${cleaned} — بانتظار اكتمال شهادة SSL.`);
      } else {
        onNotify(`لم يتم رصد توجيه DNS للدومين ${cleaned} بعد.`);
      }
    } catch {
      setDomainVerifyError('تعذر الاتصال بالخادم لفحص الدومين.');
    } finally {
      setDomainVerifyBusy(false);
    }
  };

  const handleAddTenantSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    const res = createNewTenantRecord(state, {
      name: newName,
      category: newCategory,
      templateId: newTemplateId,
      bookingChannel: newBookingChannel,
      allowScheduleControl: newAllowScheduleControl,
      allowTurkishLang: newAllowTurkishLang,
      allowReviews: newAllowReviews,
      allowStaffBooking: newAllowStaffBooking,
      allowMenuCatalog: newAllowMenuCatalog,
      allowOffersFaq: newAllowOffersFaq,
      allowAnalytics: newAllowAnalytics,
      allowVisitTypes: newAllowVisitTypes,
      city: newCity,
      phone: newPhone,
      email: newEmail,
      password: newPass,
      planId: newPlan,
      durationDays: newDays,
    });
    if (!res.ok) {
      setAddError(res.error);
      return;
    }
    onUpdateState(res.state);
    setShowAddTenant(false);
    setSelectedPresetId('');
    setNewName('');
    setNewPhone('');
    setNewEmail('');
    setNewAllowScheduleControl(false);
    setNewAllowTurkishLang(false);
    setNewAllowReviews(true);
    setNewAllowStaffBooking(false);
    setNewAllowMenuCatalog(false);
    setNewAllowOffersFaq(true);
    setNewAllowAnalytics(true);
    setNewAllowVisitTypes(false);
    if (isSuperAdminUser(auth.currentUser) && auth.currentUser?.emailVerified) {
      syncTenantToFirestore(res.tenant)
        .then(() => {
          onNotify(`تمت إضافة «${res.tenant.name}» ورفعه إلى السحابة تلقائياً.`);
        })
        .catch(() => {
          onNotify(`تمت إضافة «${res.tenant.name}» محلياً (تعذر الرفع الفوري للسحابة).`);
        });
      sendMainSiteEvent('tenant.created', {
        tenantId: res.tenant.id,
        name: res.tenant.name,
        slug: res.tenant.slug,
        planId: res.tenant.planId,
      }).catch(() => {});
    } else {
      onNotify(`تمت إضافة المشترك «${res.tenant.name}» وتفعيل رابط موقعه.`);
    }
  };

  const handleUpdateTenantPermissions = (
    tenantId: string,
    patch: Partial<Tenant['permissions']>,
    nextPlanId?: Tenant['planId'],
    nextTemplateId?: WebsiteTemplate
  ) => {
    const targetTenant = state.tenants.find((t) => t.id === tenantId);
    const nextTenants = state.tenants.map((t) => {
      if (t.id !== tenantId) return t;
      return {
        ...t,
        planId: nextPlanId ?? t.planId,
        templateId: nextTemplateId ?? t.templateId,
        turkishEnabled:
          patch.allowTurkishLang === true
            ? true
            : patch.allowTurkishLang === false
            ? false
            : t.turkishEnabled,
        reviewsEnabled:
          patch.allowReviews === true
            ? true
            : patch.allowReviews === false
            ? false
            : t.reviewsEnabled,
        staffBookingEnabled:
          patch.allowStaffBooking === true
            ? true
            : patch.allowStaffBooking === false
            ? false
            : t.staffBookingEnabled,
        menuCatalogEnabled:
          patch.allowMenuCatalog === true
            ? true
            : patch.allowMenuCatalog === false
            ? false
            : t.menuCatalogEnabled,
        offersFaqEnabled:
          patch.allowOffersFaq === true
            ? true
            : patch.allowOffersFaq === false
            ? false
            : t.offersFaqEnabled,
        permissions: { ...t.permissions, ...patch },
      };
    });
    const nextState = appendAuditLog(
      { ...state, tenants: nextTenants },
      {
        actor: 'مدير المنصة (Master)',
        action: 'تحديث صلاحيات ووحدات مشترك',
        target: targetTenant?.name || tenantId,
        details: nextTemplateId
          ? `تغيير قالب الموقع إلى ${WEBSITE_TEMPLATE_META[nextTemplateId].label}`
          : nextPlanId
          ? `تحديث الباقة إلى ${nextPlanId}`
          : `تعديل مفاتيح الوحدات (${Object.keys(patch).join(', ')})`,
        severity: 'info',
      }
    );
    onUpdateState(nextState);
    const updated = nextTenants.find((t) => t.id === tenantId) || null;
    setPermModalTenant(updated);
    onNotify('تم تحديث صلاحيات وإضافات المشترك بنجاح.');
  };

  const handleApproveRenewal = (reqId: string, approve: boolean) => {
    const req = state.renewalRequests.find((r) => r.id === reqId);
    if (!req) return;

    const nextRequests = state.renewalRequests.map((r) =>
      r.id === reqId ? { ...r, status: approve ? ('approved' as const) : ('rejected' as const) } : r
    );

    let nextTenants = state.tenants;
    let nextState: PlatformState = { ...state, tenants: nextTenants, renewalRequests: nextRequests };

    if (approve) {
      const today = todayISO();
      nextTenants = state.tenants.map((t) => {
        if (t.id !== req.tenantId) return t;
        const base = t.subscriptionEnd >= today ? t.subscriptionEnd : today;
        return {
          ...t,
          planId: req.requestedPlanId,
          subscriptionStatus: 'active' as const,
          subscriptionEnd: addDaysISO(base, req.months * 30),
        };
      });
      const plan = state.plans.find((p) => p.id === req.requestedPlanId);
      const amountTRY =
        req.months >= 12
          ? plan?.priceYearlyTRY || 4500
          : (plan?.priceMonthlyTRY || 850) * req.months;

      nextState = createInvoiceRecord(
        { ...state, tenants: nextTenants, renewalRequests: nextRequests },
        {
          tenantId: req.tenantId,
          tenantName: req.tenantName,
          planId: req.requestedPlanId,
          planName: plan?.name || req.requestedPlanId,
          amountTRY,
          paymentMethod: 'تحويل بنكي',
          status: 'paid',
          periodLabel: `اعتماد تجديد (${req.months} شهر)`,
          notes: req.note || undefined,
        }
      );
    }

    nextState = appendAuditLog(nextState, {
      actor: 'مدير المنصة (Master)',
      action: approve ? 'اعتماد طلب تجديد' : 'رفض طلب تجديد',
      target: req.tenantName,
      details: approve
        ? `تمديد ${req.months} شهر وإصدار فاتورة مدفوعة تلقائياً`
        : 'تم رفض طلب التجديد',
      severity: approve ? 'success' : 'warning',
    });

    onUpdateState(nextState);
    if (isSuperAdminUser(auth.currentUser)) {
      sendMainSiteEvent(approve ? 'subscription.renewed' : 'subscription.rejected', {
        requestId: req.id,
        tenantId: req.tenantId,
        tenantName: req.tenantName,
        planId: req.requestedPlanId,
        months: req.months,
      }).catch(() => {});
    }
    onNotify(
      approve
        ? `تم اعتماد تجديد اشتراك «${req.tenantName}» لمدة ${req.months} شهر وإصدار الفاتورة.`
        : `تم رفض طلب التجديد الخاص بـ «${req.tenantName}».`
    );
  };

  const exchangeRate =
    (settingsDirty ? draftSettings.usdToTryRate : state.settings.usdToTryRate) ||
    DEFAULT_USD_TO_TRY_RATE;

  const handlePlanChange = (
    planId: SaaSPlan['id'],
    field: keyof SaaSPlan,
    value: string | number | boolean | string[]
  ) => {
    setDraftPlans((prev) =>
      prev.map((p) => {
        if (p.id !== planId) return p;
        if (field === 'priceMonthlyUSD') {
          const usd = Math.max(0, Number(value) || 0);
          return { ...p, priceMonthlyUSD: usd, priceMonthlyTRY: usdToTry(usd, exchangeRate) };
        }
        if (field === 'priceYearlyUSD') {
          const usd = Math.max(0, Number(value) || 0);
          return { ...p, priceYearlyUSD: usd, priceYearlyTRY: usdToTry(usd, exchangeRate) };
        }
        return { ...p, [field]: value };
      })
    );
    setPlansDirty(true);
  };

  const handleSavePlans = (alsoSaveModules = false) => {
    const normalizedPlans = draftPlans.map((p) => ({
      ...p,
      priceMonthlyTRY: usdToTry(p.priceMonthlyUSD, exchangeRate),
      priceYearlyTRY: usdToTry(p.priceYearlyUSD, exchangeRate),
    }));
    const shouldSaveModules = alsoSaveModules && modulesDirty;
    const normalizedModules = shouldSaveModules
      ? draftModules.map((m) => {
          const mUsd = m.priceMonthlyUSD ?? tryToUsd(m.priceMonthlyTRY, exchangeRate);
          const yUsd = m.priceYearlyUSD ?? tryToUsd(m.priceYearlyTRY, exchangeRate);
          return {
            ...m,
            priceMonthlyUSD: mUsd,
            priceYearlyUSD: yUsd,
            priceMonthlyTRY: usdToTry(mUsd, exchangeRate),
            priceYearlyTRY: usdToTry(yUsd, exchangeRate),
          };
        })
      : state.modules || [];

    const nextState = appendAuditLog(
      {
        ...state,
        plans: normalizedPlans,
        modules: normalizedModules,
      },
      {
        actor: 'مدير المنصة (Master)',
        action: shouldSaveModules ? 'حفظ الباقات والخدمات الإضافية' : 'حفظ تعديلات باقات الاشتراك',
        target: `${normalizedPlans.length} باقات`,
        details: 'تم اعتماد وتحديث تسعير ومزايا الباقات',
        severity: 'success',
      }
    );
    onUpdateState(nextState);
    setPlansDirty(false);
    if (shouldSaveModules) setModulesDirty(false);
    onNotify(
      shouldSaveModules
        ? 'تم حفظ تعديلات الباقات والخدمات الإضافية في السحابة بنجاح.'
        : 'تم حفظ تعديلات باقات الاشتراك في السحابة بنجاح.'
    );
  };

  const handleResetPlans = () => {
    setDraftPlans(state.plans);
    setNewPlanFeatureDrafts({});
    setPlansDirty(false);
    onNotify('تم إلغاء التعديلات غير المحفوظة على الباقات.');
  };

  const handleModuleChange = (
    moduleId: string,
    field: keyof PlatformModule,
    value: string | number | boolean
  ) => {
    setDraftModules((prev) =>
      prev.map((m) => {
        if (m.id !== moduleId) return m;
        if (field === 'priceMonthlyUSD') {
          const usd = Math.max(0, Number(value) || 0);
          return { ...m, priceMonthlyUSD: usd, priceMonthlyTRY: usdToTry(usd, exchangeRate) };
        }
        if (field === 'priceYearlyUSD') {
          const usd = Math.max(0, Number(value) || 0);
          return { ...m, priceYearlyUSD: usd, priceYearlyTRY: usdToTry(usd, exchangeRate) };
        }
        return { ...m, [field]: value };
      })
    );
    setModulesDirty(true);
  };

  const handleAddModule = () => {
    const newId = `mod-custom-${Date.now().toString(36)}`;
    const defaultUsd = 5;
    const newModule: PlatformModule = {
      id: newId,
      key: 'custom_addon',
      name: 'خدمة بيع إضافية جديدة',
      badge: 'إضافة اختيارية',
      description: '',
      priceMonthlyUSD: defaultUsd,
      priceYearlyUSD: defaultUsd * 10,
      priceMonthlyTRY: usdToTry(defaultUsd, exchangeRate),
      priceYearlyTRY: usdToTry(defaultUsd * 10, exchangeRate),
      active: true,
    };
    setDraftModules((prev) => [...prev, newModule]);
    setModulesDirty(true);
    onNotify('تمت إضافة خدمة جديدة للمسودة — عدّلها ثم اضغط «حفظ الخدمات الإضافية».');
  };

  const handleSaveModules = () => {
    const normalizedModules = draftModules.map((m) => {
      const mUsd = m.priceMonthlyUSD ?? tryToUsd(m.priceMonthlyTRY, exchangeRate);
      const yUsd = m.priceYearlyUSD ?? tryToUsd(m.priceYearlyTRY, exchangeRate);
      return {
        ...m,
        priceMonthlyUSD: mUsd,
        priceYearlyUSD: yUsd,
        priceMonthlyTRY: usdToTry(mUsd, exchangeRate),
        priceYearlyTRY: usdToTry(yUsd, exchangeRate),
      };
    });
    const nextState = appendAuditLog(
      { ...state, modules: normalizedModules },
      {
        actor: 'مدير المنصة (Master)',
        action: 'حفظ خدمات البيع الإضافية',
        target: `${normalizedModules.length} خدمة`,
        details: 'تم تحديث قائمة وأسعار الخدمات الإضافية',
        severity: 'success',
      }
    );
    onUpdateState(nextState);
    setModulesDirty(false);
    onNotify('تم حفظ خدمات البيع الإضافية في السحابة بنجاح.');
  };

  const handleResetModules = () => {
    setDraftModules(state.modules || []);
    setModulesDirty(false);
    onNotify('تم إلغاء التعديلات غير المحفوظة على الخدمات الإضافية.');
  };

  const handleSaveSettings = () => {
    const nextRate = Math.max(1, Number(draftSettings.usdToTryRate) || DEFAULT_USD_TO_TRY_RATE);
    const prevRate = state.settings.usdToTryRate || DEFAULT_USD_TO_TRY_RATE;
    const syncedPlans = state.plans.map((p) => ({
      ...p,
      priceMonthlyTRY: usdToTry(p.priceMonthlyUSD, nextRate),
      priceYearlyTRY: usdToTry(p.priceYearlyUSD, nextRate),
    }));
    const syncedModules = (state.modules || []).map((m) => {
      const mUsd = m.priceMonthlyUSD ?? tryToUsd(m.priceMonthlyTRY, prevRate);
      const yUsd = m.priceYearlyUSD ?? tryToUsd(m.priceYearlyTRY, prevRate);
      return {
        ...m,
        priceMonthlyUSD: mUsd,
        priceYearlyUSD: yUsd,
        priceMonthlyTRY: usdToTry(mUsd, nextRate),
        priceYearlyTRY: usdToTry(yUsd, nextRate),
      };
    });
    const nextState = appendAuditLog(
      {
        ...state,
        plans: syncedPlans,
        modules: syncedModules,
        settings: {
          ...draftSettings,
          usdToTryRate: nextRate,
        },
      },
      {
        actor: 'مدير المنصة (Master)',
        action: 'حفظ الإعدادات العامة للمنصة',
        target: draftSettings.platformName,
        details: `سعر الصرف: 1$ = ${nextRate}₺ · التجربة: ${draftSettings.trialEnabled ? 'مفعّلة' : 'متوقفة'}`,
        severity: 'success',
      }
    );
    onUpdateState(nextState);
    setSettingsDirty(false);
    onNotify('تم حفظ إعدادات المنصة وسعر الصرف في السحابة بنجاح.');
  };

  const handleResetSettings = () => {
    setDraftSettings(state.settings);
    setSettingsDirty(false);
    onNotify('تم التراجع عن تعديلات الإعدادات غير المحفوظة.');
  };

  const handleSaveLiveEditorTenant = (
    updated: Tenant,
    meta?: { emailChanged?: boolean; resetOwnerUid?: boolean }
  ) => {
    const withAudit = appendAuditLog(
      {
        ...state,
        tenants: state.tenants.map((t) => (t.id === updated.id ? updated : t)),
      },
      {
        actor: 'مدير المنصة (Master)',
        action: meta?.emailChanged ? 'تعديل تصميم وإيميل العميل' : 'تعديل التصميم عبر المحرر الحي',
        target: updated.name,
        details: meta?.emailChanged
          ? `تم تحديث التصميم وتغيير بريد الدخول إلى ${updated.ownerEmail}`
          : updated.useCustomHtml
          ? 'تم الحفظ بوضع HTML مخصص'
          : `القالب: ${updated.templateId} · اللون: ${updated.accentColor}`,
        severity: 'success',
      }
    );
    onUpdateState(withAudit);
    if (isSuperAdminUser(auth.currentUser) && auth.currentUser?.emailVerified) {
      syncTenantToFirestore(updated)
        .then(() => {
          onNotify(`تم حفظ «${updated.name}» ورفع التصميم إلى السحابة تلقائياً.`);
        })
        .catch(() => {
          onNotify(`تم حفظ «${updated.name}» محلياً (تعذر الرفع الفوري للسحابة).`);
        });
    }
    setLiveEditorTenantId(null);
    setLiveEditorInitialTab(undefined);
    setLiveEditorRepairFixes(undefined);
    setPublishedDialog({
      name: updated.name,
      email: updated.ownerEmail,
      slug: updated.slug,
      isCustomHtml: Boolean(updated.useCustomHtml),
    });
  };

  const handleConfirmDeleteTenant = async () => {
    if (!deleteModalTenant) return;
    const target = deleteModalTenant;
    setDeletingTenant(true);
    try {
      const nextDeletedIds = Array.from(
        new Set([...(state.settings.deletedTenantIds || []), target.id])
      ).slice(-100);
      const nextFeaturedIds = (state.settings.featuredTenantIds || []).filter(
        (id) => id !== target.id
      );

      const withAudit = appendAuditLog(
        {
          ...state,
          tenants: state.tenants.filter((t) => t.id !== target.id),
          bookings: state.bookings.filter((b) => b.tenantId !== target.id),
          settings: {
            ...state.settings,
            deletedTenantIds: nextDeletedIds,
            featuredTenantIds: nextFeaturedIds,
          },
        },
        {
          actor: 'مدير المنصة (Master)',
          action: 'حذف موقع نهائياً من المنصة والسحابة',
          target: target.name,
          details: `تم حذف الموقع /${target.slug} (${target.ownerEmail}) نهائياً من المنصة وقاعدة البيانات السحابية`,
          severity: 'warning',
        }
      );

      let cloudDeleted = false;
      if (isSuperAdminUser(auth.currentUser) && auth.currentUser?.emailVerified) {
        try {
          await deleteTenantFromFirestore(target.id);
          await syncPlatformConfigToFirestore(withAudit).catch(() => {});
          cloudDeleted = true;
        } catch {
          cloudDeleted = false;
        }
      }

      onUpdateState(withAudit);
      if (liveEditorTenantId === target.id) {
        setLiveEditorTenantId(null);
      }
      setDeleteModalTenant(null);
      onNotify(
        cloudDeleted
          ? `تم حذف موقع «${target.name}» نهائياً من المنصة ومن السحابة (Firestore).`
          : `تم حذف موقع «${target.name}» من المنصة (سجّل الدخول بحساب المدير العام لإتمام الحذف السحابي إذا لم يكن محذوفاً).`
      );
    } finally {
      setDeletingTenant(false);
    }
  };

  const openCloneModal = (source: Tenant) => {
    setCloneModalTenant(source);
    setCloneName(`نسخة — ${source.name}`);
    setCloneCity(source.city || 'إسطنبول');
    setCloneEmail('');
    setCloneAccent(source.accentColor || '#f59e0b');
    setCloneKeepHtml(Boolean(source.useCustomHtml && source.customHtml));
    setCloneOpenEditor(false);
  };

  const handleConfirmCloneTenant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloneModalTenant) return;
    const source = cloneModalTenant;
    const cleanName = cloneName.trim();
    if (!cleanName) {
      onNotify('يرجى إدخال اسم الموقع الجديد.');
      return;
    }
    const ts = Date.now();
    const rawEmail = cloneEmail.trim().toLowerCase();
    if (rawEmail && rawEmail === MASTER_ADMIN_EMAIL.toLowerCase()) {
      onNotify('لا يمكن استخدام بريد المدير العام كحساب مشترك.');
      return;
    }
    if (rawEmail && state.tenants.some((t) => t.ownerEmail.toLowerCase() === rawEmail)) {
      onNotify('هذا البريد الإلكتروني مستخدم مسبقاً لموقع آخر.');
      return;
    }

    const baseSlug = `${source.slug.replace(/[^a-z0-9-]/gi, '').toLowerCase() || 'site'}-copy`;
    const uniqueSlug = state.tenants.some((t) => t.slug === baseSlug)
      ? `${baseSlug}-${ts.toString().slice(-4)}`
      : baseSlug;
    const today = todayISO();

    const clonedTenant: Tenant = {
      ...source,
      id: `tenant-${ts}`,
      slug: uniqueSlug,
      ownerUid: `pending-${ts}`,
      ownerEmail: rawEmail || `pending-${ts}@sitepilot.local`,
      customDomain: '',
      name: cleanName,
      city: cloneCity.trim() || source.city,
      logoInitials: cleanName.slice(0, 2) || source.logoInitials,
      accentColor: /^#[0-9a-fA-F]{6}$/.test(cloneAccent) ? cloneAccent : source.accentColor,
      ga4MeasurementId: '',
      metaPixelId: '',
      tiktokPixelId: '',
      seoTitle: cleanName,
      subscriptionStatus: 'active',
      subscriptionEnd: addDaysISO(today, 30),
      createdAt: today,
      visitCount: 0,
      visitInsights: undefined,
      promoBannerEnabled: false,
      promoBannerText: '',
      promoBannerLink: '',
      promoBannerExpiresAt: '',
      reviews: [],
      services: (source.services || []).map((s, idx) => ({ ...s, id: `srv-${ts}-${idx}` })),
      gallery: (source.gallery || []).map((g, idx) => ({ ...g, id: `gal-${ts}-${idx}` })),
      staffMembers: (source.staffMembers || []).map((m, idx) => ({ ...m, id: `stf-${ts}-${idx}` })),
      catalogItems: (source.catalogItems || []).map((c, idx) => ({ ...c, id: `cat-${ts}-${idx}` })),
      offers: (source.offers || []).map((o, idx) => ({ ...o, id: `off-${ts}-${idx}` })),
      faqs: (source.faqs || []).map((f, idx) => ({ ...f, id: `faq-${ts}-${idx}` })),
      customHtml: cloneKeepHtml ? source.customHtml : undefined,
      useCustomHtml: cloneKeepHtml ? Boolean(source.useCustomHtml && source.customHtml) : false,
    };

    const withAudit = appendAuditLog(
      { ...state, tenants: [clonedTenant, ...state.tenants] },
      {
        actor: 'مدير المنصة (Master)',
        action: 'استنساخ موقع مشترك',
        target: clonedTenant.name,
        details: `تم استنساخ الموقع من «${source.name}» إلى الرابط /${uniqueSlug}`,
        severity: 'success',
      }
    );
    onUpdateState(withAudit);
    setCloneModalTenant(null);
    if (isSuperAdminUser(auth.currentUser) && auth.currentUser?.emailVerified) {
      syncTenantToFirestore(clonedTenant)
        .then(() => {
          onNotify(`تم استنساخ موقع «${clonedTenant.name}» ورفعه إلى السحابة تلقائياً.`);
        })
        .catch(() => {
          onNotify(`تم استنساخ موقع «${clonedTenant.name}» محلياً (تعذر الرفع الفوري للسحابة).`);
        });
    } else {
      onNotify(`تم استنساخ موقع «${clonedTenant.name}» بنجاح وجاهز للتعديل.`);
    }
    if (cloneOpenEditor) {
      setLiveEditorTenantId(clonedTenant.id);
    }
  };

  const handleMasterHealthFix = (tenant: Tenant, target: HealthFixTarget) => {
    if (target === 'seo' || target === 'tracking') {
      setTimeout(() => {
        document
          .getElementById('master-seo-tracking-panel')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
      return;
    }
    setHealthModalTenant(null);
    if (target === 'domain') {
      setDomainModalTenant(tenant);
      return;
    }
    if (target === 'languages') {
      setPermModalTenant(tenant);
      return;
    }
    setLiveEditorTenantId(tenant.id);
  };

  const handleSaveMasterSeoAndTracking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!healthModalTenant) return;
    const check = normalizeTrackingIds({
      ga4MeasurementId: masterGa4Input,
      metaPixelId: masterMetaPixelInput,
      tiktokPixelId: masterTiktokPixelInput,
    });
    if (!check.ga4Valid || !check.metaValid || !check.tiktokValid) {
      onNotify('يرجى التأكد من صحة صيغة معرّفات التتبّع (GA4 / Meta / TikTok) قبل الحفظ.');
      return;
    }
    const updatedTenant: Tenant = {
      ...healthModalTenant,
      seoTitle: masterSeoTitleInput.trim(),
      seoDescription: masterSeoDescInput.trim(),
      seoKeywords: masterSeoKeywordsInput.trim(),
      ga4MeasurementId: check.ga4,
      metaPixelId: check.meta,
      tiktokPixelId: check.tiktok,
    };
    const withAudit = appendAuditLog(
      {
        ...state,
        tenants: state.tenants.map((t) => (t.id === updatedTenant.id ? updatedTenant : t)),
      },
      {
        actor: 'مدير المنصة (Master)',
        action: 'تحديث إعدادات SEO وأكواد التتبّع',
        target: updatedTenant.name,
        details: `SEO + التتبع (${[check.ga4 && 'GA4', check.meta && 'Meta', check.tiktok && 'TikTok'].filter(Boolean).join(' · ') || 'بدون تتبّع'})`,
        severity: 'success',
      }
    );
    onUpdateState(withAudit);
    setHealthModalTenant(updatedTenant);
    if (isSuperAdminUser(auth.currentUser) && auth.currentUser?.emailVerified) {
      syncTenantToFirestore(updatedTenant).catch(() => {});
    }
    onNotify(`تم حفظ إعدادات SEO وأكواد التتبّع لموقع «${updatedTenant.name}» بنجاح.`);
  };

  const handleSaveClientEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailModalTenant) return;
    const cleanEmail = emailInput.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      onNotify('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (cleanEmail === MASTER_ADMIN_EMAIL.toLowerCase()) {
      onNotify('لا يمكن استخدام بريد الماستر كحساب عميل.');
      return;
    }
    const duplicate = state.tenants.find(
      (t) => t.id !== emailModalTenant.id && t.ownerEmail.toLowerCase() === cleanEmail
    );
    if (duplicate) {
      onNotify(`هذا البريد مستخدم بالفعل لموقع «${duplicate.name}».`);
      return;
    }

    const updatedTenant: Tenant = {
      ...emailModalTenant,
      ownerEmail: cleanEmail,
      ownerUid: emailResetUid ? `pending-${Date.now()}` : emailModalTenant.ownerUid,
    };

    const withAudit = appendAuditLog(
      {
        ...state,
        tenants: state.tenants.map((t) => (t.id === updatedTenant.id ? updatedTenant : t)),
      },
      {
        actor: 'مدير المنصة (Master)',
        action: 'تغيير / استعادة بريد عميل',
        target: updatedTenant.name,
        details: `من ${emailModalTenant.ownerEmail} إلى ${cleanEmail}${
          emailResetUid ? ' (مع فك ارتباط الحساب القديم)' : ''
        }`,
        severity: 'warning',
      }
    );
    onUpdateState(withAudit);
    setEmailModalTenant(null);
    onNotify(
      `تم تغيير بريد الدخول لموقع «${updatedTenant.name}» إلى ${cleanEmail} — يمكن للعميل الآن تسجيل الدخول بحساب Google الجديد مباشرة.`
    );
  };

  const handleDeleteModule = (moduleId: string) => {
    const target = draftModules.find((m) => m.id === moduleId);
    setDraftModules((prev) => prev.filter((m) => m.id !== moduleId));
    setModulesDirty(true);
    if (target) {
      onNotify(`تمت إزالة «${target.name}» من المسودة — اضغط «حفظ الخدمات الإضافية» لتأكيد الحفظ.`);
    }
  };

  const countTenantsWithModule = (key: PlatformModule['key']): number => {
    if (key === 'custom_addon') return 0;
    return visibleTenants.filter((t) => {
      if (key === 'booking_whatsapp') return t.permissions?.bookingChannel === 'whatsapp';
      if (key === 'booking_platform') return t.permissions?.bookingChannel === 'platform';
      return Boolean(t.permissions?.[key]);
    }).length;
  };

  const openTicketsCount = (state.supportTickets || []).filter((t) => t.status === 'open').length;
  const pendingInvoicesCount = (state.invoices || []).filter((i) => i.status !== 'paid').length;
  const urgentExpiringTenants = visibleTenants
    .filter((t) => {
      const eff = getEffectiveSubscriptionState(t);
      const rem = daysRemaining(t.subscriptionEnd);
      return eff === 'expired' || (eff === 'active' && rem <= 7);
    })
    .sort((a, b) => daysRemaining(a.subscriptionEnd) - daysRemaining(b.subscriptionEnd));
  const expiringAlertsCount = visibleTenants.filter((t) => {
    const eff = getEffectiveSubscriptionState(t);
    const rem = daysRemaining(t.subscriptionEnd);
    return eff === 'expired' || (eff === 'active' && rem <= 14);
  }).length;
  const inboxBadgeCount = openTicketsCount + expiringAlertsCount;

  const buildRenewalReminderUrl = (t: Tenant): string => {
    const rem = daysRemaining(t.subscriptionEnd);
    const plan = state.plans.find((p) => p.id === t.planId);
    const pair = formatMoneyPair(
      plan?.priceMonthlyTRY || 450,
      state.settings.currencyDefault || 'USD',
      state.settings.usdToTryRate || DEFAULT_USD_TO_TRY_RATE
    );
    const statusLine =
      rem < 0
        ? `انتهى اشتراك موقعكم منذ ${Math.abs(rem)} يوم (بتاريخ ${t.subscriptionEnd})`
        : rem === 0
        ? `ينتهي اشتراك موقعكم اليوم (${t.subscriptionEnd})`
        : `تبقّى ${rem} يوم على انتهاء اشتراك موقعكم (بتاريخ ${t.subscriptionEnd})`;
    const siteLink = t.customDomain ? `https://${t.customDomain}` : buildBookingUrl(t.slug);
    const msg =
      `مرحباً ${t.name}،\n` +
      `نود تذكيركم بلطف من ${state.settings.platformName}:\n` +
      `• ${statusLine}\n` +
      `• الباقة الحالية: ${plan?.name || t.planId} (${pair.primary} شهرياً)\n` +
      `• رابط موقعكم: ${siteLink}\n` +
      `لتجنّب توقف الموقع أو نظام الحجز، يسعدنا تجديد اشتراككم في أي وقت عبر مراسلتنا هنا.`;
    const digits = (t.whatsapp || t.phone || '').replace(/[^0-9]/g, '');
    return digits
      ? `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  };

  const handleDownloadServerBackup = async () => {
    if (serverBackupBusy || !isSuperAdminUser(auth.currentUser)) return;
    setServerBackupBusy(true);
    try {
      const result = await downloadServerFirestoreBackup();
      onNotify(
        `تم تنزيل النسخة الاحتياطية (${result.documents} وثيقة، ${result.subcollections} مجموعة فرعية، ~${result.readUnits} وحدة قراءة) — قراءة فقط بدون أي تعديل.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذّر تنزيل النسخة الاحتياطية.';
      onNotify(msg);
    } finally {
      setServerBackupBusy(false);
    }
  };

  const sidebarGroups: {
    title: string;
    items: {
      id: MasterTab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      count?: number;
    }[];
  }[] = [
    {
      title: 'الإدارة الأساسية',
      items: [
        { id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard },
        { id: 'tenants', label: 'المواقع والمشتركين', icon: Building2, count: visibleTenants.length },
        { id: 'ai_builder', label: 'منشئ المواقع AI / HTML', icon: Wand2 },
        {
          id: 'presets',
          label: 'التخصصات والقوالب',
          icon: Sparkles,
          count: computeVisibleTemplateCount(state),
        },
        {
          id: 'showcase',
          label: 'بعض أعمالنا',
          icon: Globe,
          count: getLandingShowcaseItems(state).length,
        },
        {
          id: 'modules',
          label: 'خدمات البيع الإضافية',
          icon: Layers,
          count: (state.modules || []).filter((m) => m.active).length,
        },
      ],
    },
    {
      title: 'المالية والاشتراكات',
      items: [
        { id: 'finance', label: 'المالية والفواتير ($ / ₺)', icon: Receipt, count: pendingInvoicesCount || undefined },
        { id: 'renewals', label: 'الاشتراكات والتجديد', icon: RefreshCw, count: pendingRenewals.length },
        { id: 'plans', label: 'الباقات وخدمات الاشتراك', icon: CreditCard },
        { id: 'analytics', label: 'التحليلات والتقارير', icon: BarChart3 },
      ],
    },
    {
      title: 'التشغيل والأمان',
      items: [
        { id: 'inbox', label: 'التنبيهات والدعم', icon: Bell, count: inboxBadgeCount },
        { id: 'seo', label: 'تحسين البحث SEO', icon: Globe },
        { id: 'audit', label: 'الأمان وسجل العمليات', icon: History, count: (state.auditLogs || []).length },
        { id: 'backup', label: 'النسخ الاحتياطي', icon: DatabaseBackup },
        { id: 'monitoring', label: 'غرفة المراقبة السحابية', icon: Activity },
        { id: 'settings', label: 'الإعدادات العامة', icon: Settings },
      ],
    },
  ];

  const allSidebarItems = sidebarGroups.flatMap((g) => g.items);

  // Global Quick Search Matches (tabs + tenants)
  const qNorm = quickSearch.trim().toLowerCase();
  const quickTabMatches = qNorm
    ? allSidebarItems.filter((item) => item.label.toLowerCase().includes(qNorm)).slice(0, 4)
    : [];
  const quickTenantMatches = qNorm
    ? visibleTenants
        .filter(
          (t) =>
            t.name.toLowerCase().includes(qNorm) ||
            t.slug.toLowerCase().includes(qNorm) ||
            t.ownerEmail.toLowerCase().includes(qNorm)
        )
        .slice(0, 4)
    : [];

  const renderOptionalServicesEditor = () => {
    const domainModule = draftModules.find(
      (m) => m.key === 'allowCustomDomain' || m.id === 'mod-custom-domain'
    );
    const linkedDomainsCount = visibleTenants.filter((t) => Boolean(t.customDomain?.trim())).length;

    const handleEnsureDomainModule = () => {
      if (domainModule) return;
      const created: PlatformModule = {
        id: 'mod-custom-domain',
        key: 'allowCustomDomain',
        name: 'بيع وحجز وربط دومين خاص (.com / .net)',
        badge: 'بيع الدومينات',
        description: 'حجز وشراء نطاق رسمي باسم نشاط العميل (مثل brand.com) وربطه مباشرة بموقعه مع شهادة أمان SSL.',
        priceMonthlyUSD: 5,
        priceYearlyUSD: 50,
        priceMonthlyTRY: usdToTry(5, exchangeRate),
        priceYearlyTRY: usdToTry(50, exchangeRate),
        active: true,
      };
      setDraftModules((prev) => [...prev, created]);
      setModulesDirty(true);
      onNotify('تمت إضافة خدمة الدومينات للمسودة — اضغط «حفظ» لاعتمادها.');
    };

    return (
      <div className="space-y-5">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-white">
                خدمات البيع الإضافية (تُعرض للعملاء ويمكنك بيعها كإضافات أو دومينات خاصة)
              </h2>
              {modulesDirty && (
                <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-bold">
                  تعديلات غير محفوظة
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              عدّل الخدمات والأسعار بالدولار ($) بحرية دون تحديث تلقائي، ثم اضغط «حفظ» لاعتماد تعديلاتك سحابياً (1 $ = {exchangeRate} ₺).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <span className="text-xs font-mono-num font-bold text-amber-400">
              {draftModules.filter((m) => m.active).length} / {draftModules.length} مفعّلة
            </span>
            <button
              type="button"
              onClick={handleAddModule}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة خدمة إضافية جديدة</span>
            </button>
            {modulesDirty && (
              <button
                type="button"
                onClick={handleResetModules}
                className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إلغاء</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSaveModules}
              className={`px-4 py-2 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                modulesDirty
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20'
                  : 'bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>حفظ الخدمات الإضافية</span>
            </button>
          </div>
        </div>

        {/* Dedicated Domain Selling & Subscriber Domain Linking Panel (Collapsed by default, click to open) */}
        <div className="bg-slate-900 border border-cyan-500/35 rounded-xl overflow-hidden text-xs">
          <button
            type="button"
            onClick={() => setOpenDomainsPanel((prev) => !prev)}
            className="w-full p-5 flex flex-wrap items-center justify-between gap-3 text-start hover:bg-slate-800/30 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center shrink-0">
                <Globe className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-white">
                  خدمة بيع وحجز الدومينات للمشتركين (.com / .net / .tr)
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  تفعيل بيع الدومين الخاص لكل مشترك، تحديد سعر البيع السنوي، وربط النطاق بموقع أي عميل بضغطة واحدة.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-bold">
                {linkedDomainsCount} / {visibleTenants.length} موقع بدومين خاص
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${
                  openDomainsPanel ? 'rotate-180 text-cyan-400' : 'text-slate-400'
                }`}
              />
            </div>
          </button>

          {openDomainsPanel && (
            <div className="p-5 pt-4 border-t border-slate-800 space-y-4">
              {!domainModule && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/35 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-amber-300 font-bold">
                    باقة «بيع الدومين الخاص» غير مضافة حالياً في قائمة الخدمات الظاهرة للعملاء.
                  </span>
                  <button
                    type="button"
                    onClick={handleEnsureDomainModule}
                    className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold"
                  >
                    + تفعيل خدمة بيع الدومينات الآن
                  </button>
                </div>
              )}

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {visibleTenants.map((tenant) => {
                  const hasDomain = Boolean(tenant.customDomain?.trim());
                  const cleanKey = (tenant.customDomain || '').trim().toLowerCase();
                  const verifyInfo = cleanKey ? domainVerifyMap[cleanKey] : undefined;
                  return (
                    <div
                      key={tenant.id}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-extrabold text-white truncate">{tenant.name}</p>
                          {verifyInfo && (
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                                verifyInfo.ssl.valid
                                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                  : verifyInfo.dnsResolved
                                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                  : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                              }`}
                            >
                              {verifyInfo.ssl.valid
                                ? 'SSL نشط ✓'
                                : verifyInfo.dnsResolved
                                ? 'DNS موجّه'
                                : 'DNS غير مفعّل'}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-[11px] font-mono-num truncate ${
                            hasDomain ? 'text-cyan-400 font-bold' : 'text-slate-500'
                          }`}
                        >
                          {hasDomain ? (
                            <bdi dir="ltr">{tenant.customDomain}</bdi>
                          ) : (
                            <>
                              بدون دومين خاص (<bdi dir="ltr">/{tenant.slug}</bdi>)
                            </>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setDomainModalTenant(tenant);
                            setDomainInput(tenant.customDomain || '');
                            setIssueDomainInvoice(!hasDomain);
                            setDomainVerifyError('');
                            setDomainVerifyResult(verifyInfo || null);
                          }}
                          className={`flex-1 py-2 px-3 rounded-lg font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors ${
                            hasDomain
                              ? 'bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/30'
                              : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                          }`}
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>{hasDomain ? 'إدارة وSSL' : 'بيع وربط دومين'}</span>
                        </button>
                        {hasDomain && (
                          <button
                            type="button"
                            disabled={domainVerifyBusy}
                            onClick={() => handleVerifyDomainSsl(tenant.customDomain || '', false)}
                            title="فحص DNS وشهادة SSL"
                            className="py-2 px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-bold inline-flex items-center gap-1 shrink-0 disabled:opacity-50"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>فحص</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {draftModules.map((mod) => {
            const activeTenantsCount = countTenantsWithModule(mod.key);
            const isDomainMod = mod.key === 'allowCustomDomain' || mod.id === 'mod-custom-domain';
            return (
              <div
                key={mod.id}
                className={`bg-slate-900 border rounded-xl p-5 space-y-4 transition-colors ${
                  mod.active
                    ? isDomainMod
                      ? 'border-cyan-500/40 hover:border-cyan-400'
                      : 'border-slate-800 hover:border-amber-500/40'
                    : 'border-slate-800/60 opacity-70'
                }`}
              >
                <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={mod.badge}
                        onChange={(e) => handleModuleChange(mod.id, 'badge', e.target.value)}
                        className="w-28 px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-[11px] font-bold text-amber-400 focus:outline-none focus:border-amber-500"
                      />
                      {mod.key !== 'custom_addon' && (
                        <span className="text-[11px] text-slate-400">
                          · {isDomainMod ? `${linkedDomainsCount} موقع مربوط بدومين` : `مفعّلة لدى ${activeTenantsCount} مشترك`}
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      value={mod.name}
                      onChange={(e) => handleModuleChange(mod.id, 'name', e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded-lg font-extrabold text-sm text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleModuleChange(mod.id, 'active', !mod.active)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border ${
                        mod.active
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                          : 'bg-slate-950 text-slate-400 border-slate-700'
                      }`}
                    >
                      {mod.active ? 'ظاهرة للعملاء' : 'مخفية'}
                    </button>
                    <button
                      type="button"
                      title="حذف الخدمة"
                      onClick={() => handleDeleteModule(mod.id)}
                      className="p-1.5 rounded-lg bg-rose-950/50 hover:bg-rose-900/60 text-rose-400 border border-rose-800/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-400 mb-1">
                      ملاحظة قصيرة للعميل (اختياري)
                    </label>
                    <input
                      type="text"
                      value={mod.description}
                      placeholder="توضيح مختصر يظهر تحت اسم الخدمة..."
                      onChange={(e) =>
                        handleModuleChange(mod.id, 'description', e.target.value)
                      }
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-slate-200 rounded-lg focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block font-semibold text-slate-300 mb-1">
                        {isDomainMod ? 'سعر البيع / التجديد الشهري ($)' : 'السعر الشهري ($)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        dir="ltr"
                        value={
                          mod.priceMonthlyUSD ??
                          tryToUsd(mod.priceMonthlyTRY, exchangeRate)
                        }
                        onChange={(e) =>
                          handleModuleChange(
                            mod.id,
                            'priceMonthlyUSD',
                            Number(e.target.value) || 0
                          )
                        }
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-amber-400 rounded-lg font-mono-num font-bold text-start"
                      />
                      <p className="text-[11px] text-slate-400 mt-1">
                        يُعرض في تركيا:{' '}
                        <span className="font-mono-num text-emerald-400 font-bold" dir="ltr">
                          {formatTry(
                            usdToTry(
                              mod.priceMonthlyUSD ?? tryToUsd(mod.priceMonthlyTRY, exchangeRate),
                              exchangeRate
                            )
                          )}
                        </span>
                      </p>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-300 mb-1">
                        {isDomainMod ? 'سعر بيع الدومين السنوي ($)' : 'السعر السنوي ($)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        dir="ltr"
                        value={
                          mod.priceYearlyUSD ??
                          tryToUsd(mod.priceYearlyTRY, exchangeRate)
                        }
                        onChange={(e) =>
                          handleModuleChange(
                            mod.id,
                            'priceYearlyUSD',
                            Number(e.target.value) || 0
                          )
                        }
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-amber-400 rounded-lg font-mono-num font-bold text-start"
                      />
                      <p className="text-[11px] text-slate-400 mt-1">
                        يُعرض في تركيا:{' '}
                        <span className="font-mono-num text-emerald-400 font-bold" dir="ltr">
                          {formatTry(
                            usdToTry(
                              mod.priceYearlyUSD ?? tryToUsd(mod.priceYearlyTRY, exchangeRate),
                              exchangeRate
                            )
                          )}
                        </span>
                      </p>
                    </div>
                  </div>

                  {isDomainMod && (
                    <button
                      type="button"
                      onClick={() => setOpenDomainsPanel(true)}
                      className="w-full py-2 px-3 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-300 font-extrabold inline-flex items-center justify-center gap-1.5"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>إدارة وبيع الدومينات للمشتركين ({linkedDomainsCount} مفعّل)</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-400">
            {modulesDirty
              ? 'لديك تعديلات غير محفوظة في خدمات البيع الإضافية — اضغط «حفظ الخدمات الإضافية» لتثبيتها.'
              : 'جميع تعديلات خدمات البيع الإضافية محفوظة ومزامنة.'}
          </p>
          <div className="flex items-center gap-2 shrink-0">
            {modulesDirty && (
              <button
                type="button"
                onClick={handleResetModules}
                className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إلغاء التعديلات</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSaveModules}
              className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>حفظ الخدمات الإضافية</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const platformNameLabel = state.settings.platformName || 'SitePilot';
  const platformInitials =
    platformNameLabel
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'SP';
  const currentGroup = sidebarGroups.find((g) => g.items.some((i) => i.id === activeTab));
  const activeSidebarItem = allSidebarItems.find((i) => i.id === activeTab);

  const renderMasterSidebarContent = (isMobile = false) => {
    const isRail = !isMobile && sidebarCollapsed;

    if (isRail) {
      return (
        <div
          className={`flex flex-col h-full justify-between select-none ${
            isLight ? 'bg-white text-[#1e2268]' : 'bg-slate-900 text-slate-200'
          }`}
        >
          {/* Compact header aligned to h-14 */}
          <div
            className={`h-14 border-b flex items-center justify-center shrink-0 ${
              isLight ? 'border-[#e6ecf5]' : 'border-slate-800'
            }`}
          >
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              title="توسيع القائمة"
              className="relative w-9 h-9 rounded-full cursor-pointer group flex items-center justify-center"
            >
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#1e2268] to-[#f15a29] text-white font-black text-xs flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                {platformInitials}
              </div>
              <span
                className={`absolute bottom-0 end-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 ${
                  isLight ? 'border-white' : 'border-slate-900'
                }`}
              />
            </button>
          </div>

          {/* Rail Icons matching expanded order */}
          <nav className="flex-1 overflow-y-auto no-scrollbar py-2 space-y-0.5 text-xs">
            {sidebarGroups.map((group, gIdx) => (
              <div key={group.title} className="space-y-0.5">
                {gIdx > 0 && (
                  <div
                    className={`w-7 h-px mx-auto my-1.5 ${
                      isLight ? 'bg-slate-200/80' : 'bg-slate-800'
                    }`}
                  />
                )}
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <div key={item.id} className="relative flex items-center justify-center w-full">
                      <button
                        type="button"
                        onClick={() => setActiveTab(item.id)}
                        title={item.label}
                        className={`w-9 h-8 rounded-xl flex items-center justify-center cursor-pointer relative transition-colors ${
                          active
                            ? isLight
                              ? 'bg-[#fff5ef] text-[#f15a29] border border-[#f15a29]/30 font-bold'
                              : 'bg-[#f15a29]/15 text-[#ff8d4a] border border-[#f15a29]/30 font-bold'
                            : isLight
                            ? 'text-slate-500 hover:text-[#1e2268] hover:bg-slate-100'
                            : 'text-slate-400 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                      </button>
                      {active && (
                        <span className="absolute end-0 top-1.5 bottom-1.5 w-[3px] bg-gradient-to-b from-[#ff723f] to-[#f15a29] rounded-s-full" />
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Compact bottom quick actions */}
          <div
            className={`p-2 border-t space-y-1.5 shrink-0 flex flex-col items-center ${
              isLight ? 'border-[#e6ecf5]' : 'border-slate-800'
            }`}
          >
            <button
              type="button"
              onClick={() => setActiveTab('finance')}
              title="المالية والفواتير"
              className={`w-9 h-8 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                isLight
                  ? 'bg-[#fff5ef] text-[#f15a29] border-orange-200/70 hover:bg-orange-100/70'
                  : 'bg-[#f15a29]/10 text-[#ff8d4a] border-[#f15a29]/25 hover:bg-[#f15a29]/20'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('tenants')}
              title="المواقع والمشتركين"
              className={`w-9 h-8 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                isLight
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200/70 hover:bg-emerald-100/70'
                  : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25 hover:bg-emerald-500/20'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('monitoring')}
              title="غرفة المراقبة السحابية"
              className={`w-9 h-8 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                isLight
                  ? 'bg-[#eef2ff] text-[#1e2268] border-indigo-200/70 hover:bg-indigo-100/70'
                  : 'bg-indigo-500/10 text-indigo-300 border-indigo-500/25 hover:bg-indigo-500/20'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      );
    }

    return (
      <>
        <div
          className={`h-14 px-3.5 border-b flex items-center justify-between gap-2 shrink-0 ${
            isLight ? 'border-[#e6ecf5]' : 'border-slate-800'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative shrink-0">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#1e2268] to-[#f15a29] text-white font-black text-xs flex items-center justify-center shadow-xs">
                {platformInitials}
              </div>
              <span
                className={`absolute bottom-0 end-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 ${
                  isLight ? 'border-white' : 'border-slate-900'
                }`}
              />
            </div>

            <div className="min-w-0 text-start leading-tight">
              <div className="flex items-center gap-1.5">
                <span
                  className={`font-black text-xs truncate ${
                    isLight ? 'text-[#1e2268]' : 'text-white'
                  }`}
                >
                  {platformNameLabel}
                </span>
                <VerifiedSeal />
              </div>
              <p
                className={`text-[10px] font-mono-num truncate mt-0.5 ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
                dir="ltr"
              >
                {session.email}
              </p>
            </div>
          </div>

          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              className={`p-1.5 rounded-xl border cursor-pointer ${
                isLight
                  ? 'border-slate-200 text-slate-500 hover:bg-slate-100'
                  : 'border-slate-700 text-slate-400 hover:bg-slate-800'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              title="طي القائمة"
              className={`hidden lg:inline-flex h-8 w-8 rounded-xl border items-center justify-center shrink-0 cursor-pointer shadow-xs transition-colors ${
                isLight
                  ? 'border-[#d4dce9] bg-[#eef2ff]/70 hover:bg-[#e0e7ff] text-[#1e2268]'
                  : 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-[#ff8d4a]'
              }`}
            >
              <PanelLeftClose className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto no-scrollbar px-3 py-4 space-y-5 text-xs">
          {sidebarGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <p
                className={`text-[10px] font-extrabold px-2.5 ${
                  isLight ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                {group.title}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        if (isMobile) setMobileSidebarOpen(false);
                      }}
                      className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 border cursor-pointer transition-all ${
                        active
                          ? 'bg-gradient-to-r from-[#ff723f] to-[#f15a29] border-transparent text-white font-black shadow-sm shadow-orange-500/20'
                          : isLight
                          ? 'border-transparent text-slate-600 hover:bg-[#fff5ef] hover:text-[#1e2268] font-bold'
                          : 'border-transparent text-slate-300 hover:bg-slate-800/80 hover:text-white font-bold'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0 truncate">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.count !== undefined && item.count > 0 && (
                        <span
                          className={`font-mono-num text-[11px] shrink-0 ${
                            active
                              ? 'text-white/95 font-extrabold'
                              : isLight
                              ? 'text-slate-500'
                              : 'text-slate-400'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div
          className={`p-3 border-t shrink-0 ${
            isLight ? 'border-[#e6ecf5]' : 'border-slate-800'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              void onLogout();
            }}
            title="تسجيل الخروج"
            aria-label="تسجيل الخروج"
            className={`w-full px-3 py-2 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold shrink-0 transition-colors cursor-pointer ${
              isLight
                ? 'bg-slate-50 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border-slate-200 hover:border-rose-200'
                : 'bg-slate-950 hover:bg-rose-950/50 text-slate-300 hover:text-rose-300 border-slate-800 hover:border-rose-800/60'
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="truncate">تسجيل الخروج</span>
          </button>
        </div>
      </>
    );
  };

  return (
    <div
      className={`min-h-screen flex transition-colors ${
        isLight ? 'master-light-surface bg-[#f8f9fc] text-[#1e2268]' : 'bg-slate-950 text-slate-100'
      }`}
    >
      {/* Collapsible Grouped Master Sidebar (Sticky Desktop Rail / Expanded) */}
      <aside
        className={`no-print hidden lg:flex lg:flex-col shrink-0 border-l sticky top-0 h-screen ${
          sidebarCollapsed ? 'lg:w-16' : 'lg:w-72'
        } ${
          isLight
            ? 'bg-white text-[#1e2268] border-[#e6ecf5]'
            : 'bg-slate-900 text-slate-200 border-slate-800'
        }`}
      >
        {renderMasterSidebarContent(false)}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileSidebarOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside
            className={`relative z-10 w-72 max-w-[85vw] border-l flex flex-col h-full shadow-2xl ${
              isLight
                ? 'bg-white text-[#1e2268] border-[#e6ecf5]'
                : 'bg-slate-900 text-slate-200 border-slate-800'
            }`}
          >
            {renderMasterSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header
          className={`no-print sticky top-0 z-30 h-14 backdrop-blur-md border-b px-4 sm:px-6 flex items-center justify-between gap-3 relative ${
            isLight
              ? 'bg-white/95 border-[#e6ecf5]'
              : 'bg-slate-900/95 border-slate-800'
          }`}
        >
          {/* Top Brand Accent Stripe */}
          <div className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-[#1e2268] via-[#2a2f82] to-[#f15a29]" />

          {/* Interactive Breadcrumb */}
          <div className="flex items-center gap-2.5 shrink-0 min-w-0" ref={breadcrumbMenuRef}>
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="فتح القائمة"
              className={`lg:hidden h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer ${
                isLight
                  ? 'border-[#d4dce9] bg-[#eef2ff]/70 text-[#1e2268]'
                  : 'border-slate-700 bg-slate-800 text-white'
              }`}
            >
              <Menu className="w-4 h-4" />
            </button>

            <nav className="flex items-center gap-1.5 text-xs font-semibold relative shrink-0" dir="rtl">
              <button
                type="button"
                onClick={() => setBreadcrumbOpen((p) => (p === 'root' ? null : 'root'))}
                className={`px-1.5 py-1 rounded-lg font-bold cursor-pointer shrink-0 whitespace-nowrap transition-colors ${
                  isLight
                    ? 'text-[#f15a29] hover:bg-[#fff5ef]'
                    : 'text-[#ff8d4a] hover:bg-slate-800'
                }`}
              >
                لوحة الماستر
              </button>
              {currentGroup && (
                <>
                  <ChevronLeft className="hidden xl:inline w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <button
                    type="button"
                    onClick={() => setBreadcrumbOpen((p) => (p === 'group' ? null : 'group'))}
                    className={`hidden xl:inline px-1.5 py-1 rounded-lg font-bold cursor-pointer shrink-0 whitespace-nowrap transition-colors ${
                      isLight
                        ? 'text-[#1e2268] hover:bg-slate-100'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {currentGroup.title}
                  </button>
                </>
              )}
              <ChevronLeft className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span
                className={`font-black whitespace-nowrap ${
                  isLight ? 'text-[#1e2268]' : 'text-white'
                }`}
              >
                {activeSidebarItem?.label}
              </span>
              {activeTab === 'tenants' && (
                <span
                  className={`hidden sm:inline-flex items-center gap-1 ms-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 ${
                    isLight
                      ? 'bg-[#eef2ff] text-[#1e2268] border border-[#c7d2fe]'
                      : 'bg-[#f15a29]/15 text-[#ff8d4a] border border-[#f15a29]/30'
                  }`}
                >
                  (<span className="tabular-nums">{visibleTenants.length}</span> مشترك)
                </span>
              )}

              {breadcrumbOpen && (
                <div
                  className={`absolute top-full start-0 mt-1.5 w-64 rounded-2xl border shadow-2xl z-50 p-1.5 space-y-0.5 max-h-[70vh] overflow-y-auto ${
                    isLight
                      ? 'bg-white border-[#e6ecf5] text-[#1e2268]'
                      : 'bg-slate-900 border-slate-700 text-slate-100'
                  }`}
                >
                  {(breadcrumbOpen === 'group' && currentGroup
                    ? currentGroup.items
                    : allSidebarItems
                  ).map((it) => {
                    const ItemIcon = it.icon;
                    const isActiveItem = activeTab === it.id;
                    return (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(it.id);
                          setBreadcrumbOpen(null);
                        }}
                        className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-xs font-bold cursor-pointer transition-colors ${
                          isActiveItem
                            ? isLight
                              ? 'bg-[#fff5ef] text-[#f15a29]'
                              : 'bg-[#f15a29]/20 text-[#ff8d4a]'
                            : isLight
                            ? 'hover:bg-slate-100 text-slate-700'
                            : 'hover:bg-slate-800 text-slate-300'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <ItemIcon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{it.label}</span>
                        </span>
                        {it.count !== undefined && it.count > 0 && (
                          <span className="font-mono-num text-[10px] opacity-75">{it.count}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </nav>
          </div>

          {/* Quick Global Search */}
          <div className="relative flex-1 max-w-xs lg:max-w-sm min-w-[140px] mx-2 hidden md:block">
            <Search
              className={`w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                isLight ? 'text-[#f15a29]' : 'text-slate-400'
              }`}
            />
            <input
              type="text"
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              placeholder="بحث سريع في الأقسام أو المشتركين..."
              className={`w-full h-9 rounded-xl ps-9 pe-4 text-xs font-bold border focus:outline-none focus:ring-2 transition-all ${
                isLight
                  ? 'bg-white border-[#d4dce9] text-[#1e2268] placeholder:text-slate-400 focus:border-[#f15a29] focus:ring-[#f15a29]/15'
                  : 'bg-slate-950 border-slate-700 text-white placeholder:text-slate-500 focus:border-[#ff723f] focus:ring-[#ff723f]/20'
              }`}
            />
            {qNorm && (quickTabMatches.length > 0 || quickTenantMatches.length > 0) && (
              <div
                className={`absolute top-10 right-0 left-0 rounded-xl border shadow-2xl p-2 space-y-1 z-50 text-xs ${
                  isLight
                    ? 'bg-white border-slate-200 text-slate-900'
                    : 'bg-slate-900 border-slate-700 text-slate-100'
                }`}
              >
                {quickTabMatches.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setQuickSearch('');
                    }}
                    className={`w-full text-start px-3 py-2 rounded-lg flex items-center justify-between ${
                      isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-bold">{tab.label}</span>
                    <span className="text-[10px] text-[#f15a29]">قسم</span>
                  </button>
                ))}
                {quickTenantMatches.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSearch(t.name);
                      setActiveTab('tenants');
                      setQuickSearch('');
                    }}
                    className={`w-full text-start px-3 py-2 rounded-lg flex items-center justify-between ${
                      isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-semibold truncate">{t.name}</span>
                    <span className="text-[10px] text-emerald-500 shrink-0">مشترك</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PlatformNotificationBell
              role="admin"
              isLight={isLight}
              onNewBookingReceived={handleIncomingLiveBooking}
              onSelectNotification={(item) => {
                const matched = state.tenants.find((t) => t.id === item.tenantId);
                if (matched) setSearch(matched.name);
                setActiveTab('tenants');
              }}
              onNotify={onNotify}
            />

            <button
              type="button"
              onClick={() => setActiveTab('inbox')}
              title="التنبيهات والدعم"
              className={`relative h-9 w-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                isLight
                  ? 'border-orange-200/80 bg-[#fff5ef] hover:bg-orange-100/70 text-[#f15a29]'
                  : 'border-slate-800 bg-slate-900 hover:bg-slate-800 text-amber-400'
              }`}
            >
              <Bell className="w-4 h-4" />
              {inboxBadgeCount > 0 && (
                <span className="absolute -top-1 -end-1 min-w-[17px] h-[17px] px-1 rounded-full bg-gradient-to-r from-[#ff723f] to-[#f15a29] text-white text-[10px] font-black flex items-center justify-center font-mono-num shadow-sm">
                  {inboxBadgeCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleMasterTheme}
              title={isLight ? 'التبديل للوضع الليلي' : 'التبديل للوضع النهاري'}
              className={`h-9 w-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                isLight
                  ? 'border-[#d4dce9] bg-[#eef2ff]/70 hover:bg-[#e0e7ff] text-[#1e2268]'
                  : 'border-slate-800 bg-slate-900 hover:bg-slate-800 text-[#ff8d4a]'
              }`}
            >
              {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {isSuperAdminUser(auth.currentUser) && (
              <button
                type="button"
                disabled={serverBackupBusy}
                onClick={handleDownloadServerBackup}
                title="تنزيل نسخة احتياطية كاملة من Firestore (للقراءة فقط)"
                className={`h-9 px-3 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-60 ${
                  isLight
                    ? 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                    : 'border-emerald-500/35 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300'
                }`}
              >
                {serverBackupBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <DatabaseBackup className="w-4 h-4 shrink-0" />
                )}
                <span className="hidden xl:inline">
                  {serverBackupBusy ? 'جاري التصدير...' : 'تنزيل نسخة احتياطية'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setAddError('');
                setShowAddTenant(true);
              }}
              className="h-9 px-3.5 bg-gradient-to-r from-[#ff723f] to-[#f15a29] hover:from-[#ff8555] hover:to-[#e0481e] text-white text-xs font-black rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all shadow-md shadow-orange-500/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">إضافة مشترك</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void onLogout();
              }}
              title="تسجيل الخروج"
              aria-label="تسجيل الخروج"
              className={`h-9 w-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isLight
                  ? 'border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600'
                  : 'border-slate-800 bg-slate-900 hover:bg-rose-950/50 text-rose-400 hover:border-rose-800/60'
              }`}
            >
              <LogOut className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </header>

        {/* Mobile Tabs Bar */}
        <div
          className={`no-print lg:hidden border-b px-4 py-2 flex items-center gap-1.5 overflow-x-auto ${
            isLight ? 'bg-white border-[#e6ecf5]' : 'bg-slate-900 border-slate-800'
          }`}
        >
          {allSidebarItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                activeTab === item.id
                  ? 'bg-gradient-to-r from-[#ff723f] to-[#f15a29] text-white font-bold shadow-sm'
                  : isLight
                  ? 'text-slate-600 hover:bg-[#fff5ef]'
                  : 'text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <main id="main-content" className="p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-6">
          <div key={activeTab} className="sp-tab-enter space-y-6">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                  <p className="text-xs text-slate-400 font-medium">إجمالي المشتركين</p>
                  <p className="text-2xl font-extrabold text-amber-400 tabular-nums mt-2">
                    {visibleTenants.length}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {activeCount} نشط · {expiredCount + suspendedCount} متوقف أو منتهي
                  </p>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                  <p className="text-xs text-slate-400 font-medium">المشتركون النشطون</p>
                  <p className="text-2xl font-extrabold text-emerald-400 tabular-nums mt-2">
                    {activeCount}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">صفحات الحجز تعمل حالياً</p>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                  <p className="text-xs text-slate-400 font-medium">إجمالي الحجوزات على المنصة</p>
                  <p className="text-2xl font-extrabold text-white tabular-nums mt-2">
                    {state.bookings.length}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">عبر جميع الأنشطة</p>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                  <p className="text-xs text-slate-400 font-medium">العائد الشهري النشط</p>
                  {(() => {
                    const mrrPair = formatMoneyPair(
                      monthlyRevenueTRY,
                      state.settings.currencyDefault || 'USD',
                      state.settings.usdToTryRate || DEFAULT_USD_TO_TRY_RATE
                    );
                    return (
                      <>
                        <p className="text-2xl font-extrabold text-cyan-400 tabular-nums font-mono-num mt-2" dir="ltr">
                          {mrrPair.primary}
                        </p>
                        <p className="text-xs text-slate-400 mt-1 font-mono-num" dir="ltr">
                          ≈ {mrrPair.secondary} · {pendingRenewals.length} طلب تجديد
                        </p>
                      </>
                    );
                  })()}
                </div>
              </div>

              {urgentExpiringTenants.length > 0 && (
                <div className="bg-slate-900 border border-amber-500/40 rounded-xl overflow-hidden">
                  <div className="px-6 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-amber-500/5">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                      <h2 className="text-sm font-extrabold text-white">
                        تذكير تلقائي: اشتراكات تنتهي خلال 7 أيام أو منتهية ({urgentExpiringTenants.length})
                      </h2>
                    </div>
                    <span className="text-[11px] text-amber-300 font-semibold">
                      أرسل تذكير تجديد جاهز عبر واتساب بضغطة زر
                    </span>
                  </div>
                  <div className="divide-y divide-slate-800 text-xs">
                    {urgentExpiringTenants.slice(0, 5).map((t) => {
                      const rem = daysRemaining(t.subscriptionEnd);
                      return (
                        <div
                          key={t.id}
                          className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                                rem < 0
                                  ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                                  : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                              }`}
                            >
                              {rem < 0 ? `منتهي منذ ${Math.abs(rem)} يوم` : rem === 0 ? 'ينتهي اليوم' : `متبقي ${rem} يوم`}
                            </span>
                            <span className="font-bold text-white">{t.name}</span>
                            <span className="text-slate-400 font-mono-num" dir="ltr">
                              {t.subscriptionEnd}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <a
                              href={buildRenewalReminderUrl(t)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1.5"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>إرسال تذكير تجديد عبر واتساب</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => setExtendModalTenant(t)}
                              className="px-3 py-1.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-bold border border-amber-500/30"
                            >
                              تمديد
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-white">أحدث المشتركين وحالة اشتراكاتهم</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('tenants')}
                    className="text-xs font-semibold text-amber-400 hover:underline"
                  >
                    عرض الكل
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-start text-sm">
                    <thead className="bg-slate-950 border-b border-slate-800 text-xs text-slate-400">
                      <tr>
                        <th className="py-3 px-4 font-semibold">النشاط</th>
                        <th className="py-3 px-4 font-semibold">الرابط / الدومين</th>
                        <th className="py-3 px-4 font-semibold">انتهاء الاشتراك</th>
                        <th className="py-3 px-4 font-semibold">الحالة</th>
                        <th className="py-3 px-4 font-semibold">معاينة اللوحة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {visibleTenants.map((t) => {
                        const eff = getEffectiveSubscriptionState(t);
                        const rem = daysRemaining(t.subscriptionEnd);
                        return (
                          <tr key={t.id} className="hover:bg-slate-800/40">
                            <td className="py-3 px-4">
                              <p className="font-bold text-white">{t.name}</p>
                              <p className="text-xs text-slate-400">
                                {t.category} · {t.city}
                              </p>
                            </td>
                            <td className="py-3 px-4 font-mono-num text-xs text-cyan-400" dir="ltr">
                              {t.customDomain || `/booking-view/?slug=${t.slug}`}
                            </td>
                            <td className="py-3 px-4 font-mono-num text-xs text-slate-300">
                              {t.subscriptionEnd} ({rem >= 0 ? `${rem} يوم` : 'منتهي'})
                            </td>
                            <td className="py-3 px-4 text-xs font-bold">
                              {eff === 'active' && <span className="text-emerald-400">نشط</span>}
                              {eff === 'expired' && <span className="text-rose-500">منتهي</span>}
                              {eff === 'suspended' && <span className="text-rose-400">موقوف</span>}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <TenantHoverEyeButton
                                  tenant={t}
                                  state={state}
                                  label="الموقع"
                                  compact
                                  isLight={isLight}
                                />
                                <a
                                  href={buildImpersonateUrl(t.id)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="h-8 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                                >
                                  <span>اللوحة</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tenants' && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <div className="p-5 border-b border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute start-3 top-2.5" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="ابحث بالاسم، الإيميل، الرابط، أو الدومين..."
                    className="w-full ps-9 pe-3 py-2 text-xs bg-slate-950 border border-slate-700 text-white rounded-lg focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {duplicateDemoCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowDuplicateDemos((v) => !v)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                        showDuplicateDemos
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {showDuplicateDemos
                        ? 'إخفاء المكرر'
                        : `عرض المكرر (${duplicateDemoCount})`}
                    </button>
                  )}

                  <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg text-xs font-semibold">
                    {(
                      [
                        ['all', 'الكل'],
                        ['active', 'نشط'],
                        ['expired', 'منتهي'],
                        ['suspended', 'موقوف'],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setStatusFilter(val)}
                        className={`px-3 py-1.5 rounded-md transition-colors ${
                          statusFilter === val
                            ? 'bg-amber-500 text-slate-950 font-bold'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-start text-xs">
                  <thead className="bg-slate-950 border-b border-slate-800 text-slate-400">
                    <tr>
                      <th className="py-3 px-4 font-semibold">المشترك وحسابه</th>
                      <th className="py-3 px-4 font-semibold">الباقة والحالة</th>
                      <th className="py-3 px-4 font-semibold">الحجوزات / الزيارات</th>
                      <th className="py-3 px-4 font-semibold">الدومين الخاص</th>
                      <th className="py-3 px-4 font-semibold">إجراءات التحكم</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {filteredTenants.map((tenant) => {
                      const eff = getEffectiveSubscriptionState(tenant);
                      const tenantBookingsCount = state.bookings.filter(
                        (b) => b.tenantId === tenant.id
                      ).length;
                      const plan = state.plans.find((p) => p.id === tenant.planId);
                      const health = evaluateTenantHealth(tenant);
                      const tech = describeSiteTechStack(tenant);

                      return (
                        <tr key={tenant.id} className="hover:bg-slate-800/40 align-middle">
                          <td className="py-3.5 px-4">
                            <div className="space-y-0.5 min-w-[210px]">
                              <p className="font-bold text-white text-sm leading-snug">{tenant.name}</p>
                              <p className="text-[11px] text-slate-400">
                                {tenant.category} · {tenant.city}
                              </p>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-0.5 text-[11px]">
                                <span className="font-mono-num text-slate-400">
                                  <bdi dir="ltr">{tenant.ownerEmail}</bdi>
                                </span>
                                <span className="text-slate-600" aria-hidden="true">·</span>
                                <button
                                  type="button"
                                  onClick={() => setHealthModalTenant(tenant)}
                                  className={`inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline transition-colors cursor-pointer ${
                                    health.grade === 'excellent'
                                      ? 'text-emerald-500'
                                      : health.grade === 'good'
                                      ? 'text-amber-500'
                                      : 'text-rose-500'
                                  }`}
                                  title="فتح قائمة الفحص السريع وجاهزية SEO"
                                >
                                  <span dir="ltr" className="tabular-nums">SEO {health.score}%</span>
                                </button>
                                <span className="text-slate-600" aria-hidden="true">·</span>
                                <button
                                  type="button"
                                  onClick={() => setTechModalTenant(tenant)}
                                  className={`inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline transition-colors cursor-pointer ${
                                    isLight
                                      ? 'text-sky-700 hover:text-sky-800'
                                      : 'text-sky-400 hover:text-sky-300'
                                  }`}
                                  title="عرض لغة البرمجة وآلية تشغيل الموقع"
                                >
                                  <Code2 className="w-3 h-3 shrink-0" />
                                  <span dir="ltr" className="font-mono-num">{tech.shortLabel}</span>
                                </button>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="space-y-0.5 min-w-[175px]">
                              <div className="flex items-center gap-1.5 text-xs">
                                <span className="font-semibold text-slate-200">{plan?.name}</span>
                                <span className="text-slate-600" aria-hidden="true">·</span>
                                {eff === 'active' && <span className="font-bold text-emerald-500">نشط</span>}
                                {eff === 'expired' && <span className="font-bold text-amber-500">منتهي</span>}
                                {eff === 'suspended' && <span className="font-bold text-rose-500">موقوف</span>}
                              </div>
                              <p className="text-[11px] text-slate-400">
                                {BOOKING_CHANNEL_META[tenant.permissions?.bookingChannel || 'platform'].short}
                              </p>
                              <p className="text-[11px] font-mono-num tabular-nums text-slate-400">
                                ينتهي {tenant.subscriptionEnd}
                              </p>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                            <p className="font-semibold text-white">{tenantBookingsCount} حجز</p>
                            <p className="text-[11px] text-slate-400">{tenant.visitCount} زيارة</p>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="space-y-1 min-w-[130px]">
                              <p
                                className={`text-xs font-mono-num truncate max-w-[160px] ${
                                  tenant.customDomain
                                    ? 'text-sky-500 font-semibold'
                                    : 'text-slate-400'
                                }`}
                              >
                                {tenant.customDomain ? <bdi dir="ltr">{tenant.customDomain}</bdi> : 'رابط فرعي فقط'}
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  const cleanKey = (tenant.customDomain || '').trim().toLowerCase();
                                  setDomainModalTenant(tenant);
                                  setDomainInput(tenant.customDomain || '');
                                  setIssueDomainInvoice(!cleanKey);
                                  setDomainVerifyError('');
                                  setDomainVerifyResult(cleanKey ? domainVerifyMap[cleanKey] || null : null);
                                }}
                                className="text-[11px] font-bold text-amber-500 hover:text-amber-400 inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
                              >
                                <Globe className="w-3 h-3 shrink-0" />
                                <span>{tenant.customDomain ? 'إدارة الدومين' : 'ربط دومين خاص'}</span>
                              </button>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <TenantRowActions
                              tenant={tenant}
                              state={state}
                              isLight={isLight}
                              showRenewalReminder={daysRemaining(tenant.subscriptionEnd) <= 7}
                              renewalReminderUrl={buildRenewalReminderUrl(tenant)}
                              onOpenLiveEditor={() => setLiveEditorTenantId(tenant.id)}
                              onOpenPermissions={() => setPermModalTenant(tenant)}
                              onOpenEmail={() => {
                                setEmailModalTenant(tenant);
                                setEmailInput(tenant.ownerEmail);
                                setEmailResetUid(true);
                              }}
                              onOpenExtend={() => setExtendModalTenant(tenant)}
                              onOpenClone={() => openCloneModal(tenant)}
                              onToggleSuspend={() => handleToggleSuspend(tenant)}
                              onRequestDelete={() => setDeleteModalTenant(tenant)}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'ai_builder' && (
            <ErrorBoundary compact resetKey="ai_builder">
              <Suspense fallback={<MasterTabFallback isLight={isLight} />}>
                <MasterAiSiteBuilder
                  state={state}
                  onUpdateState={onUpdateState}
                  onOpenLiveEditor={(t, initialTab, repairFixes) => {
                    setLiveEditorInitialTab(initialTab);
                    setLiveEditorRepairFixes(repairFixes);
                    setLiveEditorTenantId(t.id);
                  }}
                  onNotify={onNotify}
                />
              </Suspense>
            </ErrorBoundary>
          )}

          {activeTab === 'modules' && renderOptionalServicesEditor()}

          {activeTab === 'renewals' && (
            <div className="space-y-6">
              {urgentExpiringTenants.length > 0 && (
                <div className="bg-slate-900 border border-amber-500/40 rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-amber-500/5">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                      <h2 className="text-sm font-extrabold text-white">
                        اشتراكات قريبة من الانتهاء (خلال 7 أيام) أو منتهية
                      </h2>
                    </div>
                    <span className="text-xs font-mono-num font-bold text-amber-400">
                      {urgentExpiringTenants.length} اشتراك بحاجة لتذكير
                    </span>
                  </div>
                  <div className="divide-y divide-slate-800 text-xs">
                    {urgentExpiringTenants.map((t) => {
                      const rem = daysRemaining(t.subscriptionEnd);
                      return (
                        <div
                          key={t.id}
                          className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="space-y-0.5">
                            <p className="font-bold text-white text-sm">{t.name}</p>
                            <p className="text-slate-400 font-mono-num" dir="ltr">
                              {t.subscriptionEnd} ·{' '}
                              {rem < 0 ? `منتهي منذ ${Math.abs(rem)} يوم` : rem === 0 ? 'ينتهي اليوم' : `متبقي ${rem} يوم`}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <a
                              href={buildRenewalReminderUrl(t)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold inline-flex items-center gap-1.5"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>إرسال تذكير تجديد عبر واتساب</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => setExtendModalTenant(t)}
                              className="px-3.5 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-bold border border-amber-500/30"
                            >
                              تمديد الآن
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      طلبات الاشتراك الجديد وتجديد الاشتراكات
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      كل اشتراك جديد من الموقع أو طلب تجديد يظهر هنا فوراً للاعتماد وإصدار الفاتورة وتفعيل خدماته.
                    </p>
                  </div>
                  <span className="text-xs font-mono-num font-bold text-amber-400 shrink-0">
                    {pendingRenewals.length} بانتظار الاعتماد
                  </span>
                </div>

                {state.renewalRequests.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-400">
                    لا توجد طلبات اشتراك أو تجديد حالياً.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800">
                    {state.renewalRequests.map((req) => {
                      const plan = state.plans.find((p) => p.id === req.requestedPlanId);
                      const matchedTenant = state.tenants.find((t) => t.id === req.tenantId);
                      return (
                        <div
                          key={req.id}
                          className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <p className="font-bold text-white text-sm">{req.tenantName}</p>
                            <p className="text-xs text-slate-300">
                              الباقة المطلوبة: <span className="text-amber-400 font-bold">{plan?.name}</span> · المدة: {req.months} شهر · تاريخ الطلب: {req.createdAt}
                            </p>
                            {req.note && (
                              <p className="text-xs text-slate-400">{req.note}</p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {matchedTenant && (
                              <button
                                type="button"
                                onClick={() => setPermModalTenant(matchedTenant)}
                                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
                              >
                                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                                <span>خدمات الاشتراك</span>
                              </button>
                            )}
                            {req.status === 'pending' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleApproveRenewal(req.id, true)}
                                  className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>اعتماد وتفعيل</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleApproveRenewal(req.id, false)}
                                  className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-rose-950 text-slate-300 hover:text-rose-300 text-xs font-semibold"
                                >
                                  رفض
                                </button>
                              </>
                            ) : (
                              <span
                                className={`text-xs font-bold ${
                                  req.status === 'approved' ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                {req.status === 'approved' ? 'تم الاعتماد والتفعيل' : 'مرفوض'}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Active Subscriptions & Enabled Services Overview */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      اشتراكات المشتركين وخدماتهم المفعّلة حالياً
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      تحكّم بباقة كل مشترك والخدمات المفعّلة في اشتراكه (الحجز، ساعات العمل، الكتالوج، التقييمات، التحليلات) مباشرة من هنا.
                    </p>
                  </div>
                  <span className="text-xs font-mono-num text-slate-400 shrink-0">
                    {visibleTenants.length} اشتراك
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-start text-xs">
                    <thead className="bg-slate-950 border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="py-3 px-4 font-semibold">المشترك</th>
                        <th className="py-3 px-4 font-semibold">الباقة</th>
                        <th className="py-3 px-4 font-semibold">خدمات الاشتراك المفعّلة</th>
                        <th className="py-3 px-4 font-semibold">الانتهاء</th>
                        <th className="py-3 px-4 font-semibold">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {visibleTenants.map((t) => {
                        const plan = state.plans.find((p) => p.id === t.planId);
                        const rem = daysRemaining(t.subscriptionEnd);
                        const eff = getEffectiveSubscriptionState(t);
                        const activeServices: string[] = [
                          BOOKING_CHANNEL_META[t.permissions?.bookingChannel || 'none'].short,
                          ...(t.permissions?.allowScheduleControl ? ['ساعات العمل'] : []),
                          ...(t.permissions?.allowReviews ? ['التقييمات'] : []),
                          ...(t.permissions?.allowStaffBooking ? ['فريق العمل'] : []),
                          ...(t.permissions?.allowMenuCatalog ? ['كتالوج المنتجات'] : []),
                          ...(t.permissions?.allowOffersFaq ? ['عروض وFAQ'] : []),
                          ...(t.permissions?.allowAnalytics ? ['التقارير'] : []),
                        ];
                        return (
                          <tr key={t.id} className="hover:bg-slate-800/30">
                            <td className="py-3.5 px-4">
                              <p className="font-bold text-white">{t.name}</p>
                              <p className="text-[11px] text-slate-400 font-mono-num" dir="ltr">
                                {t.ownerEmail}
                              </p>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="font-bold text-amber-400 block">
                                {plan?.name || t.planId}
                              </span>
                              <span
                                className={`text-[11px] font-semibold ${
                                  eff === 'active'
                                    ? 'text-emerald-400'
                                    : eff === 'expired'
                                    ? 'text-amber-300'
                                    : 'text-rose-400'
                                }`}
                              >
                                {eff === 'active' ? 'نشط' : eff === 'expired' ? 'منتهي' : 'موقوف'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex flex-wrap gap-1.5 max-w-sm">
                                {activeServices.map((srv) => (
                                  <span
                                    key={srv}
                                    className="px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-[10px] font-semibold text-slate-200"
                                  >
                                    {srv}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono-num">
                              <span className="text-slate-200 block">{t.subscriptionEnd}</span>
                              <span className="text-[11px] text-slate-400">
                                {rem >= 0 ? `متبقي ${rem} يوم` : 'منتهي'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setPermModalTenant(t)}
                                  className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold border border-slate-700 whitespace-nowrap"
                                >
                                  تعديل الخدمات
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setExtendModalTenant(t)}
                                  className="px-2.5 py-1.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-bold border border-amber-500/30 whitespace-nowrap"
                                >
                                  تمديد
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'plans' && (
            <div className="space-y-5">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-extrabold text-white">
                      إدارة باقات الاشتراك وخدماتها (تسعير أساسي بالدولار $)
                    </h2>
                    {(plansDirty || modulesDirty) && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-bold">
                        تعديلات غير محفوظة
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">
                    عدّل الباقات والأسعار والمزايا بحرية دون أي تحديث تلقائي — ثم اضغط «حفظ» لتثبيت تعديلاتك سحابياً (1 $ = {exchangeRate} ₺).
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <span className="text-xs font-mono-num font-bold text-amber-400">
                    {draftPlans.length} باقات رئيسية
                  </span>
                  {plansDirty && (
                    <button
                      type="button"
                      onClick={handleResetPlans}
                      className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>إلغاء</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleSavePlans(true)}
                    className={`px-4 py-2 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                      plansDirty || modulesDirty
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20'
                        : 'bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300'
                    }`}
                  >
                    <Save className="w-4 h-4" />
                    <span>حفظ الباقات والتعديلات</span>
                  </button>
                </div>
              </div>

              <div className="grid lg:grid-cols-3 gap-5 items-start">
                {draftPlans.map((plan) => {
                  const subsOnPlan = visibleTenants.filter((t) => t.planId === plan.id).length;
                  const draftFeature = newPlanFeatureDrafts[plan.id] || '';
                  return (
                    <div
                      key={plan.id}
                      className={`bg-slate-900 border rounded-xl p-5 space-y-4 ${
                        plan.highlighted ? 'border-amber-500/60' : 'border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
                        <div className="min-w-0">
                          <h3 className="font-extrabold text-amber-400 text-sm truncate">
                            {plan.name}
                          </h3>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {subsOnPlan} مشترك حالياً على هذه الباقة
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            handlePlanChange(plan.id, 'highlighted', !plan.highlighted);
                          }}
                          className={`px-2.5 py-1 rounded-md text-[10px] font-bold border shrink-0 ${
                            plan.highlighted
                              ? 'bg-amber-500 text-slate-950 border-amber-500'
                              : 'bg-slate-950 text-slate-400 border-slate-700 hover:text-white'
                          }`}
                        >
                          {plan.highlighted ? 'الأكثر طلباً' : 'تمييز الباقة'}
                        </button>
                      </div>

                      <div className="space-y-3 text-xs">
                        <div>
                          <label className="block font-semibold text-slate-300 mb-1">اسم الباقة</label>
                          <input
                            type="text"
                            value={plan.name}
                            onChange={(e) => handlePlanChange(plan.id, 'name', e.target.value)}
                            className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg focus:outline-none focus:border-amber-500"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-300 mb-1">
                            وصف الباقة للعميل
                          </label>
                          <input
                            type="text"
                            value={plan.audience}
                            onChange={(e) => handlePlanChange(plan.id, 'audience', e.target.value)}
                            className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-slate-200 rounded-lg focus:outline-none focus:border-amber-500"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block font-semibold text-slate-300 mb-1">
                              السعر الشهري ($)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step="0.5"
                              dir="ltr"
                              value={plan.priceMonthlyUSD}
                              onChange={(e) =>
                                handlePlanChange(plan.id, 'priceMonthlyUSD', Number(e.target.value))
                              }
                              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-amber-400 rounded-lg font-mono-num font-bold text-start"
                            />
                            <p className="text-[11px] text-slate-400 mt-1">
                              في تركيا:{' '}
                              <span className="font-mono-num text-emerald-400 font-bold" dir="ltr">
                                {formatTry(usdToTry(plan.priceMonthlyUSD, exchangeRate))}
                              </span>
                            </p>
                          </div>
                          <div>
                            <label className="block font-semibold text-slate-300 mb-1">
                              السعر السنوي ($)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step="1"
                              dir="ltr"
                              value={plan.priceYearlyUSD}
                              onChange={(e) =>
                                handlePlanChange(plan.id, 'priceYearlyUSD', Number(e.target.value))
                              }
                              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-amber-400 rounded-lg font-mono-num font-bold text-start"
                            />
                            <p className="text-[11px] text-slate-400 mt-1">
                              في تركيا:{' '}
                              <span className="font-mono-num text-emerald-400 font-bold" dir="ltr">
                                {formatTry(usdToTry(plan.priceYearlyUSD, exchangeRate))}
                              </span>
                            </p>
                          </div>
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-300 mb-1">
                            الحد الأقصى للخدمات/المنتجات
                          </label>
                          <input
                            type="number"
                            min={1}
                            dir="ltr"
                            value={plan.maxServices}
                            onChange={(e) =>
                              handlePlanChange(plan.id, 'maxServices', Number(e.target.value) || 10)
                            }
                            className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg font-mono-num text-start"
                          />
                        </div>

                        {/* Subscription Plan Services / Features Editor */}
                        <div className="pt-3 border-t border-slate-800 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <label className="font-bold text-white">
                              خدمات ومزايا الاشتراك ({plan.features.length})
                            </label>
                            <Sliders className="w-3.5 h-3.5 text-amber-400" />
                          </div>

                          <div className="space-y-2">
                            {plan.features.map((feat, idx) => (
                              <div key={idx} className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={feat}
                                  onChange={(e) => {
                                    const updated = [...plan.features];
                                    updated[idx] = e.target.value;
                                    handlePlanChange(plan.id, 'features', updated);
                                  }}
                                  className="flex-1 px-2.5 py-1.5 bg-slate-950 border border-slate-800 text-slate-200 rounded-md text-[11px] focus:outline-none focus:border-amber-500"
                                />
                                <button
                                  type="button"
                                  title="حذف الخدمة"
                                  onClick={() => {
                                    const updated = plan.features.filter((_, i) => i !== idx);
                                    handlePlanChange(plan.id, 'features', updated);
                                  }}
                                  className="p-1.5 rounded-md bg-rose-950/50 hover:bg-rose-900/60 text-rose-400 shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>

                          <div className="flex items-center gap-1.5 pt-1">
                            <input
                              type="text"
                              value={draftFeature}
                              onChange={(e) =>
                                setNewPlanFeatureDrafts((prev) => ({
                                  ...prev,
                                  [plan.id]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && draftFeature.trim()) {
                                  e.preventDefault();
                                  handlePlanChange(plan.id, 'features', [
                                    ...plan.features,
                                    draftFeature.trim(),
                                  ]);
                                  setNewPlanFeatureDrafts((prev) => ({ ...prev, [plan.id]: '' }));
                                }
                              }}
                              placeholder="أضف خدمة أو ميزة جديدة للباقة..."
                              className="flex-1 px-2.5 py-1.5 bg-slate-950 border border-slate-700 text-white placeholder:text-slate-500 rounded-md text-[11px] focus:outline-none focus:border-amber-500"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!draftFeature.trim()) return;
                                handlePlanChange(plan.id, 'features', [
                                  ...plan.features,
                                  draftFeature.trim(),
                                ]);
                                setNewPlanFeatureDrafts((prev) => ({ ...prev, [plan.id]: '' }));
                              }}
                              className="px-2.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px] inline-flex items-center gap-1 shrink-0"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>إضافة</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-400">
                  {plansDirty
                    ? 'لديك تعديلات غير محفوظة على الباقات — اضغط «حفظ الباقات» لتثبيتها في الموقع والسحابة.'
                    : 'جميع تعديلات باقات الاشتراك محفوظة ومزامنة.'}
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  {plansDirty && (
                    <button
                      type="button"
                      onClick={handleResetPlans}
                      className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>إلغاء التعديلات</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleSavePlans(false)}
                    className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    <Save className="w-4 h-4" />
                    <span>حفظ الباقات</span>
                  </button>
                </div>
              </div>

              {/* Optional Add-On Services Editor directly inside Pricing & Plans tab */}
              <div className="pt-6 border-t border-slate-800">
                {renderOptionalServicesEditor()}
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="space-y-6">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-extrabold text-white">إعدادات المنصة العامة وسعر الصرف والتخزين</h2>
                    {settingsDirty && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-bold">
                        تعديلات غير محفوظة
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">
                    أجرِ تعديلاتك أولاً ثم اضغط «حفظ الإعدادات» لحفظها ومزامنتها دفعة واحدة.
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  {settingsDirty && (
                    <button
                      type="button"
                      onClick={handleResetSettings}
                      className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>إلغاء</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveSettings}
                    className={`px-4 py-2 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                      settingsDirty
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20'
                        : 'bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300'
                    }`}
                  >
                    <Save className="w-4 h-4" />
                    <span>حفظ الإعدادات</span>
                  </button>
                </div>
              </div>

              <div className="grid lg:grid-cols-2 gap-6 items-start">
              {/* Card 1: SitePilot Platform Identity */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
                <div className="border-b border-slate-800 pb-3 space-y-1">
                  <h2 className="text-base font-bold text-white">
                    الإعدادات العامة وهوية المنصة
                  </h2>
                  <p className="text-xs text-slate-400">
                    منصة SitePilot المستقلة — حساب المدير العام:{' '}
                    <span className="font-mono-num text-amber-400" dir="ltr">
                      {MASTER_ADMIN_EMAIL}
                    </span>
                  </p>
                </div>

                <div className="space-y-4 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1.5">اسم المنصة</label>
                    <input
                      type="text"
                      value={draftSettings.platformName}
                      onChange={(e) => {
                        setDraftSettings((prev) => ({ ...prev, platformName: e.target.value }));
                        setSettingsDirty(true);
                      }}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg text-sm"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-300 mb-1.5">
                      اسم المجموعة / العلامة الأم
                    </label>
                    <input
                      type="text"
                      value={draftSettings.parentBrandName || ''}
                      placeholder="SitePilot"
                      onChange={(e) => {
                        setDraftSettings((prev) => ({ ...prev, parentBrandName: e.target.value }));
                        setSettingsDirty(true);
                      }}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg text-sm"
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold text-slate-300 mb-1.5">
                        رقم واتساب الدعم الفني
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={draftSettings.supportWhatsapp}
                        onChange={(e) => {
                          setDraftSettings((prev) => ({
                            ...prev,
                            supportWhatsapp: e.target.value,
                          }));
                          setSettingsDirty(true);
                        }}
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg text-sm font-mono-num text-start"
                      />
                    </div>

                    <div className="sm:col-span-2 p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white text-xs">
                              خدمة التجربة المجانية للمشتركين الجدد
                            </span>
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                                draftSettings.trialEnabled
                                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                                  : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                              }`}
                            >
                              {draftSettings.trialEnabled ? 'مفعّلة' : 'متوقفة'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400">
                            {draftSettings.trialEnabled
                              ? `تظهر خيارات التجربة المجانية (${draftSettings.defaultTrialDays || 7} أيام) في الصفحة الرئيسية ونموذج التسجيل.`
                              : 'تم إيقاف خدمة التجربة المجانية — يظهر الاشتراك المباشر بالباقات فقط دون أي فترة تجريبية مجانية.'}
                          </p>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={Boolean(draftSettings.trialEnabled)}
                          onClick={() => {
                            setDraftSettings((prev) => ({
                              ...prev,
                              trialEnabled: !prev.trialEnabled,
                            }));
                            setSettingsDirty(true);
                          }}
                          className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-colors shrink-0 border ${
                            draftSettings.trialEnabled
                              ? 'bg-rose-600/20 hover:bg-rose-600/30 border-rose-500/50 text-rose-200'
                              : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-500 text-white'
                          }`}
                        >
                          {draftSettings.trialEnabled ? 'إيقاف الخدمة' : 'تفعيل الخدمة'}
                        </button>
                      </div>

                      <div className={draftSettings.trialEnabled ? '' : 'opacity-50'}>
                        <label className="block font-semibold text-slate-300 mb-1.5">
                          مدة التجربة (بالأيام)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={90}
                          disabled={!draftSettings.trialEnabled}
                          value={draftSettings.defaultTrialDays}
                          onChange={(e) => {
                            setDraftSettings((prev) => ({
                              ...prev,
                              defaultTrialDays: Math.max(1, Number(e.target.value) || 7),
                            }));
                            setSettingsDirty(true);
                          }}
                          className="w-full sm:w-44 px-3.5 py-2 bg-slate-900 border border-slate-700 text-white rounded-lg text-sm font-mono-num disabled:cursor-not-allowed"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 2 & 3: Currency Standards & Cloudinary Cloud Storage */}
              <div className="space-y-6">
                {/* Currency & Exchange Rate (Internal Master Only) */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="border-b border-slate-800 pb-3">
                    <h2 className="text-base font-bold text-white">
                      سعر الصرف والتسعير الداخلي (إعداد داخلي للماستر فقط)
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      تسعير الباقات والخدمات داخلياً بالدولار الأمريكي ($)، وتُعرض الأسعار تلقائياً بالليرة التركية (₺) داخل تركيا وللغتين العربية والتركية، وبالدولار ($) لخارج تركيا — دون إظهار سعر الصرف للزبون.
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-300 mb-1.5">
                        العملة المرجعية الداخلية للماستر
                      </label>
                      <select
                        value={draftSettings.currencyDefault || 'USD'}
                        onChange={(e) => {
                          setDraftSettings((prev) => ({
                            ...prev,
                            currencyDefault: e.target.value as Currency,
                          }));
                          setSettingsDirty(true);
                        }}
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg text-sm font-bold"
                      >
                        <option value="USD">الدولار الأمريكي (USD $ — المعتمد داخلياً)</option>
                        <option value="TRY">الليرة التركية (TRY ₺)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-300 mb-1.5">
                        سعر الصرف الداخلي (1 $ = كم ₺)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={1}
                        dir="ltr"
                        value={draftSettings.usdToTryRate || DEFAULT_USD_TO_TRY_RATE}
                        onChange={(e) => {
                          const nextRate = Math.max(
                            1,
                            Number(e.target.value) || DEFAULT_USD_TO_TRY_RATE
                          );
                          setDraftSettings((prev) => ({
                            ...prev,
                            usdToTryRate: nextRate,
                          }));
                          setSettingsDirty(true);
                        }}
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 text-amber-400 rounded-lg text-sm font-mono-num font-bold text-start"
                      />
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs flex items-center justify-between gap-2">
                    <span className="text-slate-400">مثال (خدمة بـ 25 $):</span>
                    <span className="font-mono-num font-extrabold text-amber-400" dir="ltr">
                      Turkey: {formatTry(usdToTry(25, exchangeRate))}  ·  Global: 25 $
                    </span>
                  </div>
                </div>

                {/* Cloudinary Per-Subsite Storage */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
                    <div>
                      <h2 className="text-base font-bold text-white flex items-center gap-2">
                        <Cloud className="w-4 h-4 text-cyan-400" />
                        <span>التخزين السحابي للصور (Cloudinary)</span>
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        تُحفظ صور كل موقع فرعي تلقائياً داخل مجلد خاص ومستقل لتسهيل الإدارة.
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-bold shrink-0 ${
                        isCloudinaryConfigured(draftSettings)
                          ? 'text-emerald-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {isCloudinaryConfigured(draftSettings) ? 'مربوط سحابياً' : 'بانتظار المفاتيح'}
                    </span>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-300 mb-1.5">
                          Cloud Name
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={draftSettings.cloudinaryCloudName || ''}
                          placeholder="e.g. sitepilot-cloud"
                          onChange={(e) => {
                            setDraftSettings((prev) => ({
                              ...prev,
                              cloudinaryCloudName: e.target.value,
                            }));
                            setSettingsDirty(true);
                          }}
                          className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg font-mono-num text-start"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-300 mb-1.5">
                          Upload Preset (Unsigned)
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={draftSettings.cloudinaryUploadPreset || ''}
                          placeholder="e.g. sitepilot_subsites_unsigned"
                          onChange={(e) => {
                            setDraftSettings((prev) => ({
                              ...prev,
                              cloudinaryUploadPreset: e.target.value,
                            }));
                            setSettingsDirty(true);
                          }}
                          className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg font-mono-num text-start"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-300 mb-1.5">
                        المجلد الجذري للمواقع الفرعية (Root Folder)
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={draftSettings.cloudinaryRootFolder || 'sitepilot/sites'}
                        onChange={(e) => {
                          setDraftSettings((prev) => ({
                            ...prev,
                            cloudinaryRootFolder: e.target.value,
                          }));
                          setSettingsDirty(true);
                        }}
                        className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-cyan-400 rounded-lg font-mono-num text-start"
                      />
                      <p className="text-[11px] text-slate-500 font-mono-num mt-1" dir="ltr">
                        Structure: {(draftSettings.cloudinaryRootFolder || 'sitepilot/sites').replace(/^\/+|\/+$/g, '')}/&#123;site-slug&#125;/cover|gallery|catalog
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 4: Isolated Cloud Database (Firebase) & Main Site Bridge (Server-Side Secrets Only) */}
              <div className="lg:col-span-2 bg-slate-900 border border-amber-500/30 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <DatabaseBackup className="w-4 h-4 text-amber-400" />
                      <span>جسر الربط مع المتجر الأساسي والسحابة</span>
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      تُقرأ بيانات الاتصال (<span className="font-mono-num text-slate-200" dir="ltr">MAIN_SITE_URL</span> والمفتاح السري <span className="font-mono-num text-slate-200" dir="ltr">ALAA_SYNC_API_KEY</span>) من خادم السيرفر (<span className="font-mono-num" dir="ltr">Secrets</span>) فقط ولا تُعرض أو تُحفظ في الواجهة الأمامية.
                    </p>
                  </div>
                  {!isSuperAdminUser(auth.currentUser) && (
                    <button
                      type="button"
                      disabled={googleBusy}
                      onClick={async () => {
                        setGoogleBusy(true);
                        setSyncFeedback(null);
                        try {
                          const user = await signInWithGoogleUnified();
                          if (!isSuperAdminUser(user)) {
                            await signOutUnified();
                            setSyncFeedback({
                              type: 'error',
                              message: `يرجى الدخول بحساب الماستر (${SUPER_ADMIN_EMAIL}) لتفعيل العمليات السحابية.`,
                            });
                          } else {
                            setSyncFeedback({
                              type: 'success',
                              message: 'تم التحقق من حساب الماستر عبر Google بنجاح.',
                            });
                            onNotify('تم تفعيل الجلسة السحابية للماستر بنجاح.');
                          }
                        } catch {
                          setSyncFeedback({
                            type: 'error',
                            message: 'تعذّر إتمام التحقق عبر Google.',
                          });
                        } finally {
                          setGoogleBusy(false);
                        }
                      }}
                      className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-950 text-xs font-extrabold flex items-center gap-1.5"
                    >
                      <Globe className="w-3.5 h-3.5 text-amber-600" />
                      <span>تفعيل جلسة Google السحابية</span>
                    </button>
                  )}
                </div>

                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                    <span className="text-slate-400 block">رابط الموقع الأساسي (السيرفر)</span>
                    <span
                      className={`font-bold block ${
                        bridgeStatus?.mainSiteValid
                          ? 'text-emerald-400'
                          : bridgeStatus?.mainSiteConfigured
                          ? 'text-rose-400'
                          : 'text-amber-300'
                      }`}
                    >
                      {bridgeStatus
                        ? bridgeStatus.mainSiteValid
                          ? `مربوط (${bridgeStatus.mainSiteHost})`
                          : bridgeStatus.mainSiteConfigured
                          ? 'رابط غير صالح في Secrets'
                          : 'بانتظار MAIN_SITE_URL في Secrets'
                        : 'يُفحص عبر السيرفر'}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                    <span className="text-slate-400 block">مفتاح الربط السري (x-sync-api-key)</span>
                    <span
                      className={`font-bold block ${
                        bridgeStatus?.syncKeyConfigured ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {bridgeStatus
                        ? bridgeStatus.syncKeyConfigured
                          ? 'مفعّل ومخفي في السيرفر ✓'
                          : 'بانتظار ALAA_SYNC_API_KEY في Secrets'
                        : 'محمي في السيرفر فقط'}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                    <span className="text-slate-400 block">قاعدة البيانات المستقلة</span>
                    <span
                      className="font-mono-num font-bold text-cyan-400 block truncate"
                      dir="ltr"
                      title="SitePilot Cloud Firestore (معزولة بالكامل)"
                    >
                      SitePilot Cloud DB
                    </span>
                  </div>
                </div>

                {syncFeedback && (
                  <div
                    className={`p-3 rounded-lg border text-xs font-semibold ${
                      syncFeedback.type === 'success'
                        ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                        : syncFeedback.type === 'error'
                        ? 'bg-red-950/60 border-red-800 text-red-300'
                        : 'bg-slate-950 border-slate-700 text-slate-200'
                    }`}
                  >
                    {syncFeedback.message}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={cloudSeedBusy}
                    onClick={async () => {
                      setSyncFeedback(null);
                      const currentUser = auth.currentUser;
                      if (!isSuperAdminUser(currentUser)) {
                        setSyncFeedback({
                          type: 'error',
                          message: `يرجى الضغط على "تفعيل جلسة Google السحابية" بحساب ${SUPER_ADMIN_EMAIL} أولاً.`,
                        });
                        return;
                      }
                      setCloudSeedBusy(true);
                      try {
                        const res = await seedInitialStateToFirestore(state, currentUser!);
                        setSyncFeedback({
                          type: 'success',
                          message: `تمت المزامنة الكاملة مع Firestore: الإعدادات، ${res.tenantsSynced} موقع، ${res.bookingsSynced} حجز، ${res.invoicesSynced} فاتورة، و${res.auditLogsSynced} سجل تدقيق.`,
                        });
                        onNotify('تمت مزامنة جميع البيانات مع قاعدة Firestore السحابية.');
                      } catch (err) {
                        setSyncFeedback({
                          type: 'error',
                          message:
                            err instanceof Error
                              ? err.message
                              : 'تعذّر حفظ البيانات في قاعدة Firestore.',
                        });
                      } finally {
                        setCloudSeedBusy(false);
                      }
                    }}
                    className="px-4 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 disabled:opacity-60 text-slate-950 text-xs font-extrabold flex items-center gap-2"
                  >
                    <Cloud className="w-4 h-4" />
                    <span>
                      {cloudSeedBusy
                        ? 'جارٍ الحفظ السحابي...'
                        : 'حفظ وتهيئة البيانات في Firestore السحابية'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={syncApiBusy}
                    onClick={async () => {
                      setSyncFeedback(null);
                      if (!isSuperAdminUser(auth.currentUser)) {
                        setSyncFeedback({
                          type: 'error',
                          message: 'يرجى تفعيل جلسة Google السحابية للماستر قبل فحص الاتصال.',
                        });
                        return;
                      }
                      setSyncApiBusy(true);
                      try {
                        const statusRes = await fetchMainSiteBridgeStatus();
                        if (statusRes.ok && statusRes.status) {
                          setBridgeStatus(statusRes.status);
                        }
                        const pingRes = await sendMainSiteTestPing();
                        if (!pingRes.ok) {
                          setSyncFeedback({
                            type: pingRes.code === 'SYNC_KEY_NOT_CONFIGURED' || pingRes.code === 'MAIN_SITE_URL_NOT_CONFIGURED' ? 'info' : 'error',
                            message: pingRes.error || pingRes.message || 'تعذّر فحص الاتصال مع الموقع الأساسي.',
                          });
                        } else {
                          setSyncFeedback({
                            type: 'success',
                            message: pingRes.message || 'تم فحص الاتصال مع الموقع الأساسي بنجاح.',
                          });
                          onNotify('جسر الربط مع الموقع الأساسي يعمل بنجاح.');
                        }
                      } finally {
                        setSyncApiBusy(false);
                      }
                    }}
                    className="px-4 py-2.5 rounded-lg bg-slate-950 border border-slate-700 hover:border-amber-500/50 disabled:opacity-60 text-slate-200 text-xs font-bold flex items-center gap-2"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncApiBusy ? 'animate-spin' : ''}`} />
                    <span>فحص الاتصال (Test Ping)</span>
                  </button>

                  <button
                    type="button"
                    disabled={syncApiBusy}
                    onClick={async () => {
                      setSyncFeedback(null);
                      if (!isSuperAdminUser(auth.currentUser)) {
                        setSyncFeedback({
                          type: 'error',
                          message: 'يرجى تفعيل جلسة Google السحابية للماستر قبل إرسال نبض الحالة.',
                        });
                        return;
                      }
                      setSyncApiBusy(true);
                      try {
                        const hbRes = await sendMainSiteHeartbeat({
                          tenantsCount: state.tenants.length,
                          activeTenantsCount: state.tenants.filter(
                            (t) => getEffectiveSubscriptionState(t) === 'active'
                          ).length,
                          catalogSummary: state.tenants.slice(0, 100).map((t) => ({
                            id: t.id,
                            name: t.name,
                            slug: t.slug,
                            category: t.category,
                          })),
                        });
                        if (!hbRes.ok) {
                          setSyncFeedback({
                            type: hbRes.code === 'SYNC_KEY_NOT_CONFIGURED' || hbRes.code === 'MAIN_SITE_URL_NOT_CONFIGURED' ? 'info' : 'error',
                            message: hbRes.error || hbRes.message || 'تعذّر إرسال نبض الحالة للموقع الأساسي.',
                          });
                        } else {
                          setSyncFeedback({
                            type: 'success',
                            message: hbRes.message || 'تم إرسال نبض الحالة والمزامنة إلى الموقع الأساسي بنجاح.',
                          });
                          onNotify('تم إرسال نبض الحالة للموقع الأساسي.');
                        }
                      } finally {
                        setSyncApiBusy(false);
                      }
                    }}
                    className="px-4 py-2.5 rounded-lg bg-slate-950 border border-cyan-500/40 hover:border-cyan-400 disabled:opacity-60 text-cyan-300 text-xs font-bold flex items-center gap-2"
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span>إرسال نبض الحالة (Heartbeat)</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-400">
                  {settingsDirty
                    ? 'لديك تعديلات غير محفوظة في إعدادات المنصة — اضغط «حفظ الإعدادات» لتطبيقها ومزامنتها.'
                    : 'جميع إعدادات المنصة محفوظة ومزامنة.'}
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  {settingsDirty && (
                    <button
                      type="button"
                      onClick={handleResetSettings}
                      className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>إلغاء التعديلات</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveSettings}
                    className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    <Save className="w-4 h-4" />
                    <span>حفظ الإعدادات</span>
                  </button>
                </div>
              </div>
            </div>
            </div>
          )}

          {activeTab === 'presets' && (
            <ErrorBoundary compact resetKey="presets">
              <Suspense fallback={<MasterTabFallback isLight={isLight} />}>
                <MasterPresetsTab
                  state={state}
                  isLight={isLight}
              onCreateFromPreset={handleOpenFromPreset}
              onCloneTenant={openCloneModal}
              onEditTenant={(t) => setLiveEditorTenantId(t.id)}
              onHideTemplate={(templateKey, label) => {
                const prevHidden = state.settings.hiddenPresetIds || [];
                if (prevHidden.includes(templateKey)) return;
                const nextHidden = [...prevHidden, templateKey].slice(0, 50);
                onUpdateState(
                  appendAuditLog(
                    {
                      ...state,
                      settings: { ...state.settings, hiddenPresetIds: nextHidden },
                    },
                    {
                      actor: session.email,
                      action: 'حذف / إخفاء قالب من صفحة القوالب',
                      target: label,
                      details: `تم إخفاء القالب (${templateKey}) وحفظ الإعداد في قاعدة البيانات.`,
                      severity: 'warning',
                    }
                  )
                );
                onNotify(`تم حذف القالب «${label}» من القائمة وحفظ ذلك في قاعدة البيانات.`);
              }}
              onRestoreTemplate={(templateKey, label) => {
                const nextHidden = (state.settings.hiddenPresetIds || []).filter((k) => k !== templateKey);
                onUpdateState(
                  appendAuditLog(
                    {
                      ...state,
                      settings: { ...state.settings, hiddenPresetIds: nextHidden },
                    },
                    {
                      actor: session.email,
                      action: 'استعادة قالب',
                      target: label,
                      details: `تمت استعادة القالب (${templateKey}) وإظهاره مجدداً.`,
                      severity: 'success',
                    }
                  )
                );
                onNotify(`تمت استعادة القالب «${label}».`);
              }}
              onRestoreAllTemplates={() => {
                onUpdateState({
                  ...state,
                  settings: { ...state.settings, hiddenPresetIds: [] },
                });
                onNotify('تمت استعادة كل القوالب المخفية.');
              }}
              onDeleteTenantPermanent={(t) => setDeleteModalTenant(t)}
              onAddTemplate={() => setActiveTab('ai_builder')}
                />
              </Suspense>
            </ErrorBoundary>
          )}

          {activeTab === 'showcase' && (
            <MasterShowcaseTab
              state={state}
              isLight={isLight}
              onOpenCreateSite={() => setActiveTab('ai_builder')}
              onEditTenant={(t) => setLiveEditorTenantId(t.id)}
              onAddTenantToShowcase={(tenant) => {
                const prevFeatured = state.settings.featuredTenantIds || [];
                const nextFeatured = prevFeatured.includes(tenant.id)
                  ? prevFeatured
                  : [...prevFeatured, tenant.id].slice(0, 50);
                const keysToClear = new Set(getShowcaseHideKeysForTenant(tenant));
                const nextHidden = (state.settings.hiddenPresetIds || []).filter(
                  (k) => !keysToClear.has(k)
                );
                onUpdateState(
                  appendAuditLog(
                    {
                      ...state,
                      settings: {
                        ...state.settings,
                        featuredTenantIds: nextFeatured,
                        hiddenPresetIds: nextHidden,
                      },
                    },
                    {
                      actor: session.email,
                      action: 'إضافة عمل إلى بعض أعمالنا',
                      target: tenant.name,
                      details: `تمت إضافة اختصار الموقع /${tenant.slug} لقسم «بعض أعمالنا» بالصفحة الرئيسية.`,
                      severity: 'success',
                    }
                  )
                );
                onNotify(`تمت إضافة «${tenant.name}» إلى بعض أعمالنا بالصفحة الرئيسية.`);
              }}
              onRemoveShowcaseItem={(item) => {
                const nextFeatured = (state.settings.featuredTenantIds || []).filter(
                  (id) => id !== item.tenantId && id !== item.rawKey
                );
                const hideKey = toShowcaseHiddenKey(item.tenantId);
                const prevHidden = state.settings.hiddenPresetIds || [];
                const shouldHideDefault =
                  item.kind === 'default' || isDefaultShowcaseSlug(item.slug);
                const nextHidden =
                  shouldHideDefault && !prevHidden.includes(hideKey)
                    ? [...prevHidden, hideKey].slice(0, 50)
                    : prevHidden;
                onUpdateState(
                  appendAuditLog(
                    {
                      ...state,
                      settings: {
                        ...state.settings,
                        featuredTenantIds: nextFeatured,
                        hiddenPresetIds: nextHidden,
                      },
                    },
                    {
                      actor: session.email,
                      action: 'حذف عمل من بعض أعمالنا',
                      target: item.nameAR,
                      details: `تمت إزالة اختصار الموقع /${item.slug} من «بعض أعمالنا» وحفظ ذلك في السحابة.`,
                      severity: 'warning',
                    }
                  )
                );
                onNotify(`تمت إزالة «${item.nameAR}» من قسم بعض أعمالنا.`);
              }}
              onRestoreShowcaseDefault={(item) => {
                const keysToClear = new Set(getShowcaseHideKeysForTenant(item.previewTenant));
                const nextHidden = (state.settings.hiddenPresetIds || []).filter(
                  (k) => !keysToClear.has(k)
                );
                onUpdateState({
                  ...state,
                  settings: { ...state.settings, hiddenPresetIds: nextHidden },
                });
                onNotify(`تم إرجاع «${item.nameAR}» إلى بعض أعمالنا.`);
              }}
              onRestoreAllShowcaseDefaults={() => {
                const allShowcaseKeys = new Set<string>();
                state.tenants.forEach((t) => {
                  getShowcaseHideKeysForTenant(t).forEach((k) => allShowcaseKeys.add(k));
                });
                const nextHidden = (state.settings.hiddenPresetIds || []).filter(
                  (k) => typeof k === 'string' && !k.startsWith(SHOWCASE_HIDDEN_PREFIX) && !allShowcaseKeys.has(k)
                );
                onUpdateState({
                  ...state,
                  settings: { ...state.settings, hiddenPresetIds: nextHidden },
                });
                onNotify('تم إرجاع جميع مواقع المشتركين المزالة إلى بعض أعمالنا.');
              }}
            />
          )}

          {activeTab === 'finance' && (
            <ErrorBoundary compact resetKey="finance">
              <Suspense fallback={<MasterTabFallback isLight={isLight} />}>
                <MasterFinanceTab
                  state={state}
                  isLight={isLight}
                  onUpdateState={onUpdateState}
                  onNotify={onNotify}
                />
              </Suspense>
            </ErrorBoundary>
          )}

          {activeTab === 'analytics' && (
            <MasterAnalyticsTab
              state={{ ...state, tenants: visibleTenants }}
              isLight={isLight}
              onQuickExtend={(tenant) => setExtendModalTenant(tenant)}
            />
          )}

          {activeTab === 'inbox' && (
            <MasterInboxTab
              state={state}
              isLight={isLight}
              onUpdateState={onUpdateState}
              onNotify={onNotify}
              onQuickExtend={(tenant) => setExtendModalTenant(tenant)}
              onJumpToTab={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'seo' && (
            <MasterSeoTab
              state={state}
              isLight={isLight}
              onUpdateState={onUpdateState}
              onNotify={onNotify}
            />
          )}

          {activeTab === 'audit' && (
            <ErrorBoundary compact resetKey="audit">
              <Suspense fallback={<MasterTabFallback isLight={isLight} />}>
                <MasterAuditLogTab state={state} isLight={isLight} />
              </Suspense>
            </ErrorBoundary>
          )}

          {activeTab === 'monitoring' && <MasterMonitoringTab state={state} isLight={isLight} />}

          {activeTab === 'backup' && (
            <ErrorBoundary compact resetKey="backup">
              <Suspense fallback={<MasterTabFallback isLight={isLight} />}>
                <MasterBackupTab
                  state={state}
                  isLight={isLight}
                  onUpdateState={onUpdateState}
                  onNotify={onNotify}
                />
              </Suspense>
            </ErrorBoundary>
          )}
          </div>
        </main>
      </div>

      {/* Add Tenant Modal */}
      {showAddTenant && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 rounded-xl max-w-md w-full p-6 border border-amber-500/35 shadow-2xl relative space-y-4 text-slate-100">
            <button
              type="button"
              onClick={() => setShowAddTenant(false)}
              className="absolute top-4 end-4 p-1.5 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-extrabold text-white">إضافة مشترك جديد</h3>
            {addError && (
              <div className="p-2.5 rounded-lg bg-red-950/70 border border-red-800 text-xs text-red-300">
                {addError}
              </div>
            )}
            <form onSubmit={handleAddTenantSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-amber-400 mb-1">
                  تعبئة سريعة حسب التخصص (Preset جاهز — اختياري)
                </label>
                <select
                  value={selectedPresetId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setSelectedPresetId(pid);
                    const found = INDUSTRY_PRESETS.find((p) => p.id === pid);
                    if (found) applyPresetToAddForm(found);
                  }}
                  className="w-full px-3 py-2 bg-slate-950 border border-amber-500/40 text-amber-300 rounded-lg font-bold"
                >
                  <option value="">— تخصيص يدوي أو اختر تخصصاً جاهزاً —</option>
                  {INDUSTRY_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({BOOKING_CHANNEL_META[p.bookingChannel].short})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">اسم النشاط</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">صلاحية الحجز</label>
                  <select
                    value={newBookingChannel}
                    onChange={(e) => setNewBookingChannel(e.target.value as BookingChannel)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-amber-400 rounded-lg font-semibold"
                  >
                    <option value="none">تعريفي فقط (بدون حجوزات)</option>
                    <option value="whatsapp">تعريفي + حجز عبر واتساب</option>
                    <option value="platform">تعريفي + حجز داخل المنصة</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">التخصص</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as TenantCategory)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                  >
                    <option value="متجر وشركة">متجر وشركة</option>
                    <option value="صالون وحلاقة">صالون وحلاقة</option>
                    <option value="عيادة وطب">عيادة وطب</option>
                    <option value="مطعم وكافيه">مطعم وكافيه</option>
                    <option value="عقارات ومقاولات">عقارات ومقاولات</option>
                    <option value="مطبعة ودعاية">مطبعة ودعاية</option>
                    <option value="استشارات ومحاماة">استشارات ومحاماة</option>
                    <option value="لياقة ورياضة">لياقة ورياضة</option>
                    <option value="مركز خدمات وصيانة">مركز خدمات وصيانة</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  قالب تصميم الموقع (يُختار عند الإنشاء)
                </label>
                <select
                  value={newTemplateId}
                  onChange={(e) => setNewTemplateId(e.target.value as WebsiteTemplate)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-amber-300 rounded-lg font-bold"
                >
                  {ALL_WEBSITE_TEMPLATES.map((tpl) => (
                    <option key={tpl} value={tpl}>
                      {WEBSITE_TEMPLATE_META[tpl].label} — {WEBSITE_TEMPLATE_META[tpl].badge}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">المدينة</label>
                <input
                  type="text"
                  required
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">البريد الإلكتروني</label>
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg text-start font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">كلمة المرور</label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg text-start font-mono-num"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">رقم الواتساب</label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="+90 53X XXX XX XX"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg text-start font-mono-num"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">الباقة</label>
                  <select
                    value={newPlan}
                    onChange={(e) => setNewPlan(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-amber-400 rounded-lg"
                  >
                    {state.plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">مدة الاشتراك (أيام)</label>
                  <input
                    type="number"
                    min={1}
                    value={newDays}
                    onChange={(e) => setNewDays(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg font-mono-num"
                  />
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {[
                      { days: state.settings.defaultTrialDays || 7, label: `${state.settings.defaultTrialDays || 7} أيام (تجريبي)` },
                      { days: 30, label: 'شهر' },
                      { days: 365, label: 'سنة' },
                    ].map((preset) => (
                      <button
                        key={preset.days}
                        type="button"
                        onClick={() => setNewDays(preset.days)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          newDays === preset.days
                            ? 'bg-amber-500 text-slate-950 border-amber-500'
                            : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <label className="flex items-center justify-between p-3 rounded-lg bg-slate-950 border border-amber-500/30 cursor-pointer">
                <div>
                  <span className="font-bold text-amber-400 block">
                    خدمة برو (مأجورة): تحكم وإيقاف ساعات العمل
                  </span>
                  <span className="text-[11px] text-slate-400">
                    تمكّن العميل من تعديل أوقات دوامه وإيقاف ساعات محددة من لوحته
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={newAllowScheduleControl}
                  onChange={(e) => setNewAllowScheduleControl(e.target.checked)}
                  className="accent-amber-500 w-4 h-4 shrink-0"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer">
                  <span className="font-semibold text-slate-200">اللغة التركية (AR/TR)</span>
                  <input
                    type="checkbox"
                    checked={newAllowTurkishLang}
                    onChange={(e) => setNewAllowTurkishLang(e.target.checked)}
                    className="accent-amber-500 w-4 h-4 shrink-0"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer">
                  <span className="font-semibold text-slate-200">آراء وتقييمات العملاء</span>
                  <input
                    type="checkbox"
                    checked={newAllowReviews}
                    onChange={(e) => setNewAllowReviews(e.target.checked)}
                    className="accent-amber-500 w-4 h-4 shrink-0"
                  />
                </label>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-extrabold rounded-lg mt-2"
              >
                حفظ وإضافة المشترك
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Custom Domain Selling & Linking Modal */}
      {domainModalTenant && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 rounded-xl max-w-md w-full p-6 border border-cyan-500/35 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-white inline-flex items-center gap-2">
                <Globe className="w-4 h-4 text-cyan-400" />
                <span>بيع وربط دومين خاص — {domainModalTenant.name}</span>
              </h3>
              <button
                type="button"
                onClick={() => setDomainModalTenant(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCustomDomain} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  اسم الدومين المبيع / المربوط (مثال: mybrand.com)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  placeholder="mybrand.com"
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-cyan-400 rounded-lg font-mono-num text-start"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  اترك الحقل فارغاً واضغط حفظ لإزالة الدومين المخصص عن هذا الموقع.
                </p>
              </div>
              {domainInput.trim() && (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-lg bg-slate-950 border border-cyan-500/25 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-cyan-300">
                        إعدادات توجيه DNS للعميل (CNAME / A Record)
                      </span>
                      <span className="text-[10px] text-slate-400">انسخ وأرسلها لمزود الدومين</span>
                    </div>
                    {(() => {
                      const cleanHost = domainInput
                        .trim()
                        .toLowerCase()
                        .replace(/^https?:\/\//, '')
                        .replace(/\/.*$/, '');
                      const cnameTarget =
                        typeof window !== 'undefined' ? window.location.hostname : 'platform-host';
                      const dnsSnippet = `Type: CNAME | Name: www | Target: ${cnameTarget}\nType: ALIAS/ANAME (أو CNAME @) | Name: @ | Target: ${cnameTarget}`;
                      return (
                        <div className="space-y-1.5 text-[11px]" dir="ltr">
                          <div className="flex items-center justify-between gap-2 bg-slate-900 px-2.5 py-1.5 rounded border border-slate-800">
                            <span className="font-mono-num text-slate-300 truncate">
                              CNAME (@ / www) → <strong className="text-cyan-400">{cnameTarget}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(cnameTarget).catch(() => {});
                                setCopiedDnsKey('cname');
                                setTimeout(() => setCopiedDnsKey(''), 1800);
                              }}
                              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold shrink-0 inline-flex items-center gap-1"
                            >
                              {copiedDnsKey === 'cname' ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>{copiedDnsKey === 'cname' ? 'نُسخ' : 'نسخ'}</span>
                            </button>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] text-slate-400 font-sans" dir="rtl">
                              يدعم التوجيه المباشر للنطاق{' '}
                              <span className="font-mono-num text-slate-200" dir="ltr">
                                {cleanHost}
                              </span>{' '}
                              تلقائياً فور ربط السجل.
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(dnsSnippet).catch(() => {});
                                setCopiedDnsKey('all');
                                setTimeout(() => setCopiedDnsKey(''), 1800);
                              }}
                              className="px-2 py-0.5 rounded bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 text-[10px] font-bold shrink-0"
                            >
                              {copiedDnsKey === 'all' ? 'تم نسخ الدليل ✓' : 'نسخ دليل DNS كامل'}
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Live DNS + TLS SSL Verifier */}
                  <div className="p-3 rounded-lg bg-slate-950 border border-emerald-500/25 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-emerald-300 inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>فحص DNS وشهادة SSL</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={domainVerifyBusy}
                          onClick={() => handleVerifyDomainSsl(domainInput, false)}
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 text-[10px] font-bold inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          {domainVerifyBusy ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <RefreshCw className="w-3 h-3" />
                          )}
                          <span>فحص DNS وSSL</span>
                        </button>
                      </div>
                    </div>

                    {domainVerifyError && (
                      <p className="text-[11px] text-rose-400 font-semibold">{domainVerifyError}</p>
                    )}

                    {domainVerifyResult && (
                      <div className="space-y-1.5 text-[11px] border-t border-slate-800 pt-2">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">توجيه DNS:</span>
                          <span
                            className={`font-bold ${
                              domainVerifyResult.pointsToPlatform
                                ? 'text-emerald-400'
                                : domainVerifyResult.dnsResolved
                                ? 'text-amber-300'
                                : 'text-rose-400'
                            }`}
                          >
                            {domainVerifyResult.pointsToPlatform
                              ? 'موجه للمنصة بنجاح ✓'
                              : domainVerifyResult.dnsResolved
                              ? `موجود (${domainVerifyResult.cnameRecords[0] || domainVerifyResult.aRecords[0]})`
                              : 'لم يُضبط سجل DNS بعد'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">شهادة الأمان SSL:</span>
                          <span
                            className={`font-bold ${
                              domainVerifyResult.ssl.valid
                                ? 'text-emerald-400'
                                : domainVerifyResult.ssl.reachable
                                ? 'text-amber-300'
                                : 'text-slate-400'
                            }`}
                          >
                            {domainVerifyResult.ssl.valid
                              ? `فعّالة وآمنة${domainVerifyResult.ssl.issuer ? ` (${domainVerifyResult.ssl.issuer})` : ''} ✓`
                              : domainVerifyResult.ssl.reachable
                              ? 'شهادة غير مكتملة / قيد الإصدار'
                              : 'بانتظار الربط'}
                          </span>
                        </div>
                        {domainVerifyResult.cloudflare?.message && (
                          <p className="text-[10px] text-cyan-300 leading-relaxed bg-slate-900 p-2 rounded border border-slate-800">
                            {domainVerifyResult.cloudflare.message}
                            {domainVerifyResult.cloudflare.sslStatus
                              ? ` (حالة SSL: ${domainVerifyResult.cloudflare.sslStatus})`
                              : ''}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <label className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={issueDomainInvoice}
                      onChange={(e) => setIssueDomainInvoice(e.target.checked)}
                      className="accent-cyan-500 mt-0.5"
                    />
                    <span className="text-[11px] text-slate-300 leading-relaxed">
                      تسجيل عملية بيع الدومين وإصدار فاتورة مدفوعة في قسم «المالية والفواتير» تلقائياً.
                    </span>
                  </label>
                </div>
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDomainModalTenant(null)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 font-semibold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold"
                >
                  حفظ وتفعيل الدومين
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Extend Subscription Modal */}
      {extendModalTenant && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 rounded-xl max-w-sm w-full p-6 border border-amber-500/35 shadow-2xl space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-white">تمديد اشتراك المشترك</h3>
              <p className="text-xs text-slate-400">
                {extendModalTenant.name} · ينتهي حالياً في {extendModalTenant.subscriptionEnd}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleExtendDays(extendModalTenant, 30)}
                className="w-full py-2.5 px-4 rounded-lg border border-slate-700 bg-slate-950 hover:border-amber-500/50 font-bold text-white flex items-center justify-between"
              >
                <span>تمديد شهر واحد</span>
                <span className="font-mono-num text-amber-400">+30 يوم</span>
              </button>
              <button
                type="button"
                onClick={() => handleExtendDays(extendModalTenant, 90)}
                className="w-full py-2.5 px-4 rounded-lg border border-slate-700 bg-slate-950 hover:border-amber-500/50 font-bold text-white flex items-center justify-between"
              >
                <span>تمديد 3 أشهر</span>
                <span className="font-mono-num text-amber-400">+90 يوم</span>
              </button>
              <button
                type="button"
                onClick={() => handleExtendDays(extendModalTenant, 365)}
                className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 font-extrabold text-slate-950 flex items-center justify-between"
              >
                <span>تمديد سنة كاملة</span>
                <span className="font-mono-num">+365 يوم</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setExtendModalTenant(null)}
              className="w-full py-2 text-xs text-slate-400 hover:text-white"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}

      {/* Tenant Permissions, Website Template & Paid Add-Ons Modal */}
      {permModalTenant && (
        <div
          role="dialog"
          aria-modal="true"
          className={`sp-native-styled fixed inset-0 z-50 backdrop-blur-sm flex items-center justify-center p-4 ${
            isLight ? 'bg-[#1e2268]/45' : 'bg-slate-950/75'
          }`}
          onClick={() => setPermModalTenant(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`sp-modal-scroll rounded-2xl max-w-xl w-full shadow-2xl relative max-h-[92vh] overflow-y-auto border ${
              isLight
                ? 'bg-white border-[#e6ecf5] text-[#1e2268] shadow-[#1e2268]/15'
                : 'bg-slate-900 border-slate-700/80 text-slate-100 shadow-black/60'
            }`}
          >
            {/* Sticky Clean Modal Header */}
            <div
              className={`sticky top-0 z-10 flex items-center justify-between gap-3 px-6 py-4 border-b backdrop-blur-md ${
                isLight
                  ? 'bg-white/95 border-[#e6ecf5]'
                  : 'bg-slate-900/95 border-slate-800'
              }`}
            >
              <div className="space-y-0.5 min-w-0">
                <h3
                  className={`text-base font-extrabold truncate ${
                    isLight ? 'text-[#1e2268]' : 'text-white'
                  }`}
                >
                  قالب الموقع وإضافات الصلاحيات (ماستر)
                </h3>
                <p
                  className={`text-xs font-medium truncate ${
                    isLight ? 'text-[#5a6480]' : 'text-slate-400'
                  }`}
                >
                  {permModalTenant.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPermModalTenant(null)}
                aria-label="إغلاق"
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-[#f1f4fa] hover:bg-rose-50 text-[#5a6480] hover:text-rose-600'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6 text-xs">
              {/* 1. Website Template Selection */}
              <div className="space-y-2.5">
                <label
                  className={`block text-xs font-extrabold ${
                    isLight ? 'text-[#1e2268]' : 'text-slate-200'
                  }`}
                >
                  قالب تصميم موقع العميل (حسب المهنة)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ALL_WEBSITE_TEMPLATES.map((tpl) => {
                    const active = (permModalTenant.templateId || 'corporate-store') === tpl;
                    const meta = WEBSITE_TEMPLATE_META[tpl];
                    return (
                      <button
                        key={tpl}
                        type="button"
                        onClick={() =>
                          handleUpdateTenantPermissions(permModalTenant.id, {}, undefined, tpl)
                        }
                        className={`p-3 rounded-xl border text-start transition-all duration-150 cursor-pointer flex items-start justify-between gap-2 ${
                          active
                            ? isLight
                              ? 'bg-[#fff5ef] text-[#1e2268] border-[#f15a29] ring-1 ring-[#f15a29]/25 shadow-xs font-extrabold'
                              : 'bg-[#ff723f]/15 text-white border-[#ff723f] ring-1 ring-[#ff723f]/30 font-extrabold'
                            : isLight
                            ? 'bg-[#f8f9fc] hover:bg-[#fff9f5] text-[#1e2268] border-[#e6ecf5] hover:border-[#ff723f]/45 font-bold'
                            : 'bg-slate-950/80 hover:bg-slate-800/70 text-slate-200 border-slate-800 hover:border-slate-600 font-bold'
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block leading-snug">{meta.label}</span>
                          <span
                            className={`block text-[11px] font-medium mt-0.5 ${
                              active
                                ? isLight
                                  ? 'text-[#d43e10]'
                                  : 'text-[#ffa75b]'
                                : isLight
                                ? 'text-[#6b7694]'
                                : 'text-slate-400'
                            }`}
                          >
                            {meta.badge}
                          </span>
                        </span>
                        {active && (
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              isLight ? 'text-[#f15a29]' : 'text-[#ff723f]'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Booking Feature Add-On */}
              <div
                className={`space-y-2.5 pt-5 border-t ${
                  isLight ? 'border-[#e6ecf5]' : 'border-slate-800'
                }`}
              >
                <label
                  className={`block text-xs font-extrabold ${
                    isLight ? 'text-[#1e2268]' : 'text-slate-200'
                  }`}
                >
                  إضافة ميزة الحجز باليوم والساعة
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {(['none', 'whatsapp', 'platform'] as BookingChannel[]).map((channel) => {
                    const active = (permModalTenant.permissions?.bookingChannel || 'none') === channel;
                    const meta = BOOKING_CHANNEL_META[channel];
                    return (
                      <button
                        key={channel}
                        type="button"
                        onClick={() =>
                          handleUpdateTenantPermissions(permModalTenant.id, {
                            bookingChannel: channel,
                          })
                        }
                        className={`p-3.5 rounded-xl border text-start transition-all duration-150 cursor-pointer flex items-start justify-between gap-2.5 ${
                          active
                            ? isLight
                              ? 'bg-[#fff5ef] text-[#1e2268] border-[#f15a29] ring-1 ring-[#f15a29]/25 font-extrabold'
                              : 'bg-[#ff723f]/15 text-white border-[#ff723f] ring-1 ring-[#ff723f]/30 font-extrabold'
                            : isLight
                            ? 'bg-[#f8f9fc] hover:bg-[#fff9f5] text-[#1e2268] border-[#e6ecf5] hover:border-[#ff723f]/45 font-bold'
                            : 'bg-slate-950/80 hover:bg-slate-800/70 text-slate-200 border-slate-800 hover:border-slate-600 font-bold'
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block">{meta.label}</span>
                          <span
                            className={`block text-[11px] font-normal mt-0.5 ${
                              active
                                ? isLight
                                  ? 'text-[#3d4666]'
                                  : 'text-slate-200'
                                : isLight
                                ? 'text-[#5a6480]'
                                : 'text-slate-400'
                            }`}
                          >
                            {meta.description}
                          </span>
                        </span>
                        {active && (
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              isLight ? 'text-[#f15a29]' : 'text-[#ff723f]'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Paid PRO Add-On & Permissions */}
              <div
                className={`space-y-2.5 pt-5 border-t ${
                  isLight ? 'border-[#e6ecf5]' : 'border-slate-800'
                }`}
              >
                <label
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    isLight
                      ? 'bg-[#fff9f5] border-[#f15a29]/30 hover:border-[#f15a29]/55'
                      : 'bg-[#ff723f]/10 border-[#ff723f]/35 hover:border-[#ff723f]/60'
                  }`}
                >
                  <div>
                    <span
                      className={`font-extrabold block ${
                        isLight ? 'text-[#d43e10]' : 'text-[#ff8d4a]'
                      }`}
                    >
                      خدمة برو (مأجورة): تحديد وإيقاف ساعات العمل
                    </span>
                    <span
                      className={`text-[11px] ${
                        isLight ? 'text-[#5a6480]' : 'text-slate-300'
                      }`}
                    >
                      يسمح للعميل بتعديل ساعات دوامه وإيقاف ساعات أو أيام محددة من لوحته
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={permModalTenant.permissions?.allowScheduleControl ?? false}
                    onChange={(e) =>
                      handleUpdateTenantPermissions(permModalTenant.id, {
                        allowScheduleControl: e.target.checked,
                      })
                    }
                    className="accent-[#f15a29] w-4 h-4 shrink-0 cursor-pointer"
                  />
                </label>

                <label
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    isLight
                      ? 'bg-[#f8f9fc] hover:bg-white border-[#e6ecf5]'
                      : 'bg-slate-950/80 hover:bg-slate-800/60 border-slate-800'
                  }`}
                >
                  <div>
                    <span
                      className={`font-bold block ${
                        isLight ? 'text-[#1e2268]' : 'text-slate-100'
                      }`}
                    >
                      إضافة اللغة التركية لموقع العميل (عربي / تركي AR·TR)
                    </span>
                    <span
                      className={`text-[11px] ${
                        isLight ? 'text-[#5a6480]' : 'text-slate-400'
                      }`}
                    >
                      يفتح للعميل زر تشغيل/إيقاف اللغة التركية وإدخال ترجمة نشاطه من لوحته
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={permModalTenant.permissions?.allowTurkishLang ?? false}
                    onChange={(e) =>
                      handleUpdateTenantPermissions(permModalTenant.id, {
                        allowTurkishLang: e.target.checked,
                      })
                    }
                    className="accent-[#f15a29] w-4 h-4 shrink-0 cursor-pointer"
                  />
                </label>

                <label
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    isLight
                      ? 'bg-[#f8f9fc] hover:bg-white border-[#e6ecf5]'
                      : 'bg-slate-950/80 hover:bg-slate-800/60 border-slate-800'
                  }`}
                >
                  <div>
                    <span
                      className={`font-bold block ${
                        isLight ? 'text-[#1e2268]' : 'text-slate-100'
                      }`}
                    >
                      إضافة قسم آراء وتقييمات العملاء (النجوم والتعليقات)
                    </span>
                    <span
                      className={`text-[11px] ${
                        isLight ? 'text-[#5a6480]' : 'text-slate-400'
                      }`}
                    >
                      يفتح للعميل إدارة التقييمات وتشغيل أو إيقاف ظهورها في موقعه الشخصي
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={permModalTenant.permissions?.allowReviews ?? false}
                    onChange={(e) =>
                      handleUpdateTenantPermissions(permModalTenant.id, {
                        allowReviews: e.target.checked,
                      })
                    }
                    className="accent-[#f15a29] w-4 h-4 shrink-0 cursor-pointer"
                  />
                </label>

                <label
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    isLight
                      ? 'bg-[#f8f9fc] hover:bg-white border-[#e6ecf5]'
                      : 'bg-slate-950/80 hover:bg-slate-800/60 border-slate-800'
                  }`}
                >
                  <div>
                    <span
                      className={`font-bold block ${
                        isLight ? 'text-[#1e2268]' : 'text-slate-100'
                      }`}
                    >
                      وحدة فريق العمل (اختيار الطبيب / الحلاق عند الحجز)
                    </span>
                    <span
                      className={`text-[11px] ${
                        isLight ? 'text-[#5a6480]' : 'text-slate-400'
                      }`}
                    >
                      عرض فريق العمل واختيار المختص المفضّل أثناء الحجز
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={permModalTenant.permissions?.allowStaffBooking ?? false}
                    onChange={(e) =>
                      handleUpdateTenantPermissions(permModalTenant.id, {
                        allowStaffBooking: e.target.checked,
                      })
                    }
                    className="accent-[#f15a29] w-4 h-4 shrink-0 cursor-pointer"
                  />
                </label>

                <label
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    isLight
                      ? 'bg-[#f8f9fc] hover:bg-white border-[#e6ecf5]'
                      : 'bg-slate-950/80 hover:bg-slate-800/60 border-slate-800'
                  }`}
                >
                  <div>
                    <span
                      className={`font-bold block ${
                        isLight ? 'text-[#1e2268]' : 'text-slate-100'
                      }`}
                    >
                      كتالوج المنتجات والأصناف المصوّر
                    </span>
                    <span
                      className={`text-[11px] ${
                        isLight ? 'text-[#5a6480]' : 'text-slate-400'
                      }`}
                    >
                      للمتاجر والشركات لعرض المنتجات والأصناف المصوّرة بأقسام
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={permModalTenant.permissions?.allowMenuCatalog ?? false}
                    onChange={(e) =>
                      handleUpdateTenantPermissions(permModalTenant.id, {
                        allowMenuCatalog: e.target.checked,
                      })
                    }
                    className="accent-[#f15a29] w-4 h-4 shrink-0 cursor-pointer"
                  />
                </label>

                <label
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    isLight
                      ? 'bg-[#f8f9fc] hover:bg-white border-[#e6ecf5]'
                      : 'bg-slate-950/80 hover:bg-slate-800/60 border-slate-800'
                  }`}
                >
                  <div>
                    <span
                      className={`font-bold block ${
                        isLight ? 'text-[#1e2268]' : 'text-slate-100'
                      }`}
                    >
                      وحدة العروض الموسمية والأسئلة الشائعة (FAQ)
                    </span>
                    <span
                      className={`text-[11px] ${
                        isLight ? 'text-[#5a6480]' : 'text-slate-400'
                      }`}
                    >
                      شريط عروض خاص وقسم أسئلة شائعة تفاعلي في موقع العميل
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={permModalTenant.permissions?.allowOffersFaq ?? false}
                    onChange={(e) =>
                      handleUpdateTenantPermissions(permModalTenant.id, {
                        allowOffersFaq: e.target.checked,
                      })
                    }
                    className="accent-[#f15a29] w-4 h-4 shrink-0 cursor-pointer"
                  />
                </label>

                <label
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    isLight
                      ? 'bg-[#f8f9fc] hover:bg-white border-[#e6ecf5]'
                      : 'bg-slate-950/80 hover:bg-slate-800/60 border-slate-800'
                  }`}
                >
                  <div>
                    <span
                      className={`font-bold block ${
                        isLight ? 'text-[#1e2268]' : 'text-slate-100'
                      }`}
                    >
                      التقارير الذكية وإحصائيات الإيرادات ($ / ₺)
                    </span>
                    <span
                      className={`text-[11px] ${
                        isLight ? 'text-[#5a6480]' : 'text-slate-400'
                      }`}
                    >
                      تفتح تبويب التقارير وأكثر الخدمات طلباً في لوحة العميل
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={permModalTenant.permissions?.allowAnalytics ?? false}
                    onChange={(e) =>
                      handleUpdateTenantPermissions(permModalTenant.id, {
                        allowAnalytics: e.target.checked,
                      })
                    }
                    className="accent-[#f15a29] w-4 h-4 shrink-0 cursor-pointer"
                  />
                </label>

                <label
                  className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    isLight
                      ? 'bg-[#f8f9fc] hover:bg-white border-[#e6ecf5]'
                      : 'bg-slate-950/80 hover:bg-slate-800/60 border-slate-800'
                  }`}
                >
                  <span
                    className={`font-semibold ${
                      isLight ? 'text-[#1e2268]' : 'text-slate-200'
                    }`}
                  >
                    تفعيل معرض الصور والأعمال
                  </span>
                  <input
                    type="checkbox"
                    checked={permModalTenant.permissions?.allowGallery ?? true}
                    onChange={(e) =>
                      handleUpdateTenantPermissions(permModalTenant.id, {
                        allowGallery: e.target.checked,
                      })
                    }
                    className="accent-[#f15a29] w-4 h-4 cursor-pointer"
                  />
                </label>

                <label
                  className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    isLight
                      ? 'bg-[#f8f9fc] hover:bg-white border-[#e6ecf5]'
                      : 'bg-slate-950/80 hover:bg-slate-800/60 border-slate-800'
                  }`}
                >
                  <span
                    className={`font-semibold ${
                      isLight ? 'text-[#1e2268]' : 'text-slate-200'
                    }`}
                  >
                    خيار نوع الموعد (في المكان / أونلاين / منزلي)
                  </span>
                  <input
                    type="checkbox"
                    checked={permModalTenant.permissions?.allowVisitTypes ?? false}
                    onChange={(e) =>
                      handleUpdateTenantPermissions(permModalTenant.id, {
                        allowVisitTypes: e.target.checked,
                      })
                    }
                    className="accent-[#f15a29] w-4 h-4 cursor-pointer"
                  />
                </label>

                <label
                  className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    isLight
                      ? 'bg-[#f8f9fc] hover:bg-white border-[#e6ecf5]'
                      : 'bg-slate-950/80 hover:bg-slate-800/60 border-slate-800'
                  }`}
                >
                  <span
                    className={`font-semibold ${
                      isLight ? 'text-[#1e2268]' : 'text-slate-200'
                    }`}
                  >
                    إرسال نسخة تلقائية لواتساب عند الحجز بالمنصة
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(
                      permModalTenant.permissions?.whatsappAutoRedirect &&
                        permModalTenant.permissions?.whatsappAutoRedirectOptIn
                    )}
                    onChange={(e) =>
                      handleUpdateTenantPermissions(permModalTenant.id, {
                        whatsappAutoRedirect: e.target.checked,
                        whatsappAutoRedirectOptIn: e.target.checked,
                      })
                    }
                    className="accent-[#f15a29] w-4 h-4 cursor-pointer"
                  />
                </label>

                <label
                  className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    isLight
                      ? 'bg-[#f8f9fc] hover:bg-white border-[#e6ecf5]'
                      : 'bg-slate-950/80 hover:bg-slate-800/60 border-slate-800'
                  }`}
                >
                  <span
                    className={`font-semibold ${
                      isLight ? 'text-[#1e2268]' : 'text-slate-200'
                    }`}
                  >
                    صلاحية ربط دومين خاص
                  </span>
                  <input
                    type="checkbox"
                    checked={permModalTenant.permissions?.allowCustomDomain ?? true}
                    onChange={(e) =>
                      handleUpdateTenantPermissions(permModalTenant.id, {
                        allowCustomDomain: e.target.checked,
                      })
                    }
                    className="accent-[#f15a29] w-4 h-4 cursor-pointer"
                  />
                </label>
              </div>

              <div
                className={`pt-4 border-t ${
                  isLight ? 'border-[#e6ecf5]' : 'border-slate-800'
                }`}
              >
                <label
                  className={`block font-bold mb-1.5 ${
                    isLight ? 'text-[#1e2268]' : 'text-slate-200'
                  }`}
                >
                  الباقة المخصصة
                </label>
                <select
                  value={permModalTenant.planId}
                  onChange={(e) =>
                    handleUpdateTenantPermissions(
                      permModalTenant.id,
                      {},
                      e.target.value as Tenant['planId']
                    )
                  }
                  className={`w-full px-3.5 py-2.5 border rounded-xl font-bold text-xs focus:outline-none focus:ring-2 focus:ring-[#f15a29]/25 focus:border-[#f15a29] ${
                    isLight
                      ? 'bg-[#f8f9fc] border-[#d4dce9] text-[#1e2268]'
                      : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                >
                  {state.plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => setPermModalTenant(null)}
                className="w-full py-3 rounded-xl text-white font-extrabold text-xs shadow-lg shadow-[#f15a29]/20 hover:opacity-95 transition-all cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, #ff723f 0%, #f15a29 100%)',
                }}
              >
                تم وحفظ الإعدادات والصلاحيات
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Client Email Change / Account Recovery Modal */}
      {emailModalTenant && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveClientEmail}
            className="bg-slate-900 border border-slate-700 rounded-xl w-full max-w-md p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-emerald-400" />
                <div>
                  <h3 className="text-sm font-extrabold text-white">تغيير / استعادة بريد العميل</h3>
                  <p className="text-[11px] text-slate-400">{emailModalTenant.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEmailModalTenant(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-slate-300 leading-relaxed">
              إذا فقد العميل إيميله القديم أو أردت ربط الموقع بإيميل جديد، أدخل بريد Google الجديد أدناه ليدخل العميل مباشرة إلى لوحته.
            </p>

            <div>
              <label className="block font-bold text-slate-400 mb-1">الإيميل الحالي</label>
              <p className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 font-mono-num" dir="ltr">
                {emailModalTenant.ownerEmail}
              </p>
            </div>

            <div>
              <label className="block font-bold text-slate-200 mb-1">البريد الإلكتروني الجديد (Google) *</label>
              <input
                type="email"
                dir="ltr"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="new-client@gmail.com"
                className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white font-mono-num rounded-lg focus:outline-none focus:border-amber-500"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={emailResetUid}
                onChange={(e) => setEmailResetUid(e.target.checked)}
                className="accent-amber-500 mt-0.5"
              />
              <span className="text-[11px] text-slate-300 leading-relaxed">
                فك الارتباط بالحساب القديم فور الحفظ وتمكين الإيميل الجديد من استلام الملكية والدخول تلقائياً.
              </span>
            </label>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold"
              >
                حفظ وتحديث بريد الدخول
              </button>
              <button
                type="button"
                onClick={() => setEmailModalTenant(null)}
                className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Full-Screen Live Visual Site Editor Studio */}
      {liveEditorTenantId &&
        (() => {
          const targetTenant = state.tenants.find((t) => t.id === liveEditorTenantId);
          if (!targetTenant) return null;
          return (
            <ErrorBoundary compact resetKey={`editor-${targetTenant.id}`}>
              <Suspense
                fallback={
                  <div className="fixed inset-0 z-[200] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-6">
                    <div className="w-full max-w-sm">
                      <MasterTabFallback isLight={false} />
                    </div>
                  </div>
                }
              >
                <MasterSiteEditor
                  tenant={targetTenant}
                  state={state}
                  initialTab={liveEditorInitialTab}
                  initialRepairFixes={liveEditorRepairFixes}
                  onSaveTenant={handleSaveLiveEditorTenant}
                  onClose={() => {
                    setLiveEditorTenantId(null);
                    setLiveEditorInitialTab(undefined);
                    setLiveEditorRepairFixes(undefined);
                  }}
                  onNotify={onNotify}
                />
              </Suspense>
            </ErrorBoundary>
          );
        })()}

      {/* Centered Confirm Delete Tenant Modal (portaled to body for guaranteed centering) */}
      {deleteModalTenant &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            dir="rtl"
            className="fixed inset-0 z-[220] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => !deletingTenant && setDeleteModalTenant(null)}
          >
            <div
              className="w-full max-w-md rounded-2xl bg-slate-900 border border-rose-500/50 shadow-2xl p-6 text-center space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-14 h-14 mx-auto rounded-full bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400">
                <Trash2 className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <h3 className="text-lg font-extrabold text-white">تأكيد الحذف النهائي من المنصة والسحابة</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  هل أنت متأكد من حذف موقع «<span className="font-bold text-white">{deleteModalTenant.name}</span>» (<span dir="ltr" className="font-mono text-rose-300">/{deleteModalTenant.slug}</span>)؟
                </p>
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-[11px] text-rose-200 leading-relaxed">
                  سيتم حذف التصميم والموقع وجميع حجوزاته نهائياً من المنصة ومن قاعدة البيانات السحابية (Cloud Firestore) ولن يعود للظهور مجدداً، ولا يمكن التراجع عن هذا الإجراء.
                </div>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={deletingTenant}
                  onClick={() => void handleConfirmDeleteTenant()}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{deletingTenant ? 'جاري الحذف من السحابة...' : 'نعم، احذف نهائياً من السحابة'}</span>
                </button>
                <button
                  type="button"
                  disabled={deletingTenant}
                  onClick={() => setDeleteModalTenant(null)}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-700 bg-slate-950 hover:bg-slate-800 text-slate-200 text-xs font-bold"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Centered Publish Confirmation Popup (shown immediately after exiting Live Studio) */}
      {publishedDialog && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPublishedDialog(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-emerald-500/40 shadow-2xl p-6 text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Check className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-extrabold text-white">تم الحفظ والنشر بنجاح!</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                تم حفظ موقع «<span className="font-bold text-white">{publishedDialog.name}</span>» وخروجك من غرفة التصميم بنجاح.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-start space-y-1.5 text-[11px] text-slate-300">
              <p>
                <span className="text-slate-500">البريد المرتبط: </span>
                <span className="font-mono-num text-emerald-400" dir="ltr">
                  {publishedDialog.email.endsWith('@preview.local')
                    ? 'مسودة معاينة (غير مربوط بإيميل عميل بعد)'
                    : publishedDialog.email}
                </span>
              </p>
              <p>
                <span className="text-slate-500">الوضع: </span>
                <span>{publishedDialog.isCustomHtml ? 'تصميم HTML مخصص' : 'قالب المنصة'}</span>
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <a
                href={buildBookingUrl(publishedDialog.slug)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-4 h-4" />
                <span>فتح الموقع الحي</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  const url = buildBookingUrl(publishedDialog.slug);
                  const msg = `مرحباً ${publishedDialog.name}،\nموقعك جاهز ومنشور الآن:\n${url}\nبريد الدخول: ${publishedDialog.email}`;
                  navigator.clipboard?.writeText(msg).catch(() => {});
                  onNotify('تم نسخ رابط الموقع وبيانات الدخول للعميل.');
                }}
                className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Copy className="w-4 h-4 text-amber-400" />
                <span>نسخ للزبون</span>
              </button>
              <button
                type="button"
                onClick={() => setPublishedDialog(null)}
                className="py-2.5 px-4 rounded-xl border border-slate-700 text-slate-200 hover:text-white text-xs font-bold"
              >
                حسناً
              </button>
            </div>
          </div>
        </div>
      )}

      {/* One-Click WhatsApp Notification Dialog after Domain / Renewal Actions */}
      {waActionDialog && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[125] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setWaActionDialog(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-emerald-500/40 shadow-2xl p-6 text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <MessageCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-extrabold text-white">{waActionDialog.title}</h3>
              <p className="text-xs text-slate-300 leading-relaxed">{waActionDialog.summary}</p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <a
                href={waActionDialog.waUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setWaActionDialog(null)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>إرسال للعميل عبر واتساب</span>
              </a>
              <button
                type="button"
                onClick={() => setWaActionDialog(null)}
                className="py-2.5 px-4 rounded-xl border border-slate-700 text-slate-200 hover:text-white text-xs font-bold"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Site Health & SEO Checklist Modal */}
      {healthModalTenant && (
        <div
          role="dialog"
          aria-modal="true"
          className={`sp-native-styled fixed inset-0 z-[126] backdrop-blur-sm flex items-center justify-center p-4 ${
            isLight ? 'bg-[#1e2268]/45' : 'bg-black/75'
          }`}
          onClick={() => setHealthModalTenant(null)}
        >
          <div
            className={`sp-modal-scroll w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl p-5 space-y-4 ${
              isLight
                ? 'bg-[#f8f9fc] border-[#e6ecf5] text-[#1e2268]'
                : 'bg-slate-950 border-slate-700 text-slate-100'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`flex items-center justify-between gap-3 border-b pb-3 ${
                isLight ? 'border-[#e6ecf5]' : 'border-slate-800'
              }`}
            >
              <div>
                <h3
                  className={`text-base font-extrabold ${
                    isLight ? 'text-[#1e2268]' : 'text-white'
                  }`}
                >
                  تقرير الفحص السريع: {healthModalTenant.name}
                </h3>
                <p className={`text-xs ${isLight ? 'text-[#5a6480]' : 'text-slate-400'}`}>
                  /{healthModalTenant.slug}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHealthModalTenant(null)}
                className={`p-2 rounded-xl transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-white border border-[#e6ecf5] text-[#5a6480] hover:text-rose-600'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <SiteHealthChecklist
              tenant={healthModalTenant}
              mode={isLight ? 'light' : 'dark'}
              onFixItem={(target) => handleMasterHealthFix(healthModalTenant, target)}
            />

            {/* Master-Only SEO & Tracking Pixels Control Panel */}
            <div
              id="master-seo-tracking-panel"
              className={`rounded-2xl border p-5 space-y-4 ${
                isLight
                  ? 'bg-white border-[#e6ecf5] text-[#1e2268]'
                  : 'bg-slate-900 border-slate-800 text-slate-100'
              }`}
            >
              <div className="flex items-start gap-3 border-b pb-3 border-slate-200/70">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isLight ? 'bg-orange-50 text-[#ff6c4c]' : 'bg-amber-500/15 text-amber-400'
                  }`}
                >
                  <Code2 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold">
                    تحكم الماستر: إعدادات SEO وأكواد التتبّع (GA4 / Meta / TikTok)
                  </h4>
                  <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    هذه الإعدادات متاحة لك فقط كمدير المنصة ومخفية بالكامل عن لوحة العميل.
                  </p>
                </div>
              </div>

              {(() => {
                const check = normalizeTrackingIds({
                  ga4MeasurementId: masterGa4Input,
                  metaPixelId: masterMetaPixelInput,
                  tiktokPixelId: masterTiktokPixelInput,
                });
                const snippet = buildTrackingSnippetPreview({
                  ga4MeasurementId: masterGa4Input,
                  metaPixelId: masterMetaPixelInput,
                  tiktokPixelId: masterTiktokPixelInput,
                });
                const allValid = check.ga4Valid && check.metaValid && check.tiktokValid;
                const inputCls = isLight
                  ? 'w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-[#1e2268] text-xs'
                  : 'w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-950 text-white text-xs';

                return (
                  <form onSubmit={handleSaveMasterSeoAndTracking} className="space-y-4 text-xs">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="font-bold block">عنوان الصفحة في جوجل (SEO Title)</label>
                        <input
                          type="text"
                          value={masterSeoTitleInput}
                          onChange={(e) => setMasterSeoTitleInput(e.target.value)}
                          placeholder={`${healthModalTenant.name} — ${healthModalTenant.city}`}
                          className={inputCls}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold block">الكلمات المفتاحية (SEO Keywords)</label>
                        <input
                          type="text"
                          value={masterSeoKeywordsInput}
                          onChange={(e) => setMasterSeoKeywordsInput(e.target.value)}
                          placeholder="مثال: عيادة أسنان, تجميل, إسطنبول"
                          className={inputCls}
                        />
                      </div>
                      <div className="sm:col-span-2 space-y-1">
                        <label className="font-bold block">وصف الظهور في جوجل وواتساب (Meta Description)</label>
                        <textarea
                          rows={2}
                          value={masterSeoDescInput}
                          onChange={(e) => setMasterSeoDescInput(e.target.value)}
                          placeholder={healthModalTenant.tagline || healthModalTenant.description}
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3 pt-1">
                      <div className="space-y-1">
                        <label className="font-bold block">Google Analytics 4 (GA4)</label>
                        <input
                          type="text"
                          dir="ltr"
                          value={masterGa4Input}
                          onChange={(e) => setMasterGa4Input(e.target.value)}
                          placeholder="G-XXXXXXXXXX"
                          className={`${inputCls} font-mono-num ${!check.ga4Valid ? 'border-rose-500' : ''}`}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold block">Meta Pixel ID</label>
                        <input
                          type="text"
                          dir="ltr"
                          value={masterMetaPixelInput}
                          onChange={(e) => setMasterMetaPixelInput(e.target.value.replace(/[^0-9]/g, ''))}
                          placeholder="123456789012345"
                          className={`${inputCls} font-mono-num ${!check.metaValid ? 'border-rose-500' : ''}`}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold block">TikTok Pixel ID</label>
                        <input
                          type="text"
                          dir="ltr"
                          value={masterTiktokPixelInput}
                          onChange={(e) => setMasterTiktokPixelInput(e.target.value)}
                          placeholder="CXXXXXXXXXXXXXXXXXXX"
                          className={`${inputCls} font-mono-num ${!check.tiktokValid ? 'border-rose-500' : ''}`}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={!allValid}
                        className="px-5 py-2.5 rounded-lg bg-[#f15a29] hover:bg-[#e0481e] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
                      >
                        حفظ SEO وأكواد التتبّع للعميل
                      </button>
                      {snippet && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(snippet);
                              onNotify('تم نسخ كود التتبّع الجاهز.');
                            } catch {
                              onNotify('تعذّر نسخ الكود تلقائياً.');
                            }
                          }}
                          className={`px-3.5 py-2 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                            isLight
                              ? 'border-slate-300 text-[#1e2268] hover:bg-slate-50'
                              : 'border-slate-700 text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>نسخ الكود المولّد</span>
                        </button>
                      )}
                    </div>
                  </form>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* One-Click Clone Tenant Site Modal */}
      {cloneModalTenant && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[126] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setCloneModalTenant(null)}
        >
          <form
            onSubmit={handleConfirmCloneTenant}
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-sky-500/40 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                  <Copy className="w-4 h-4 text-sky-400" />
                  <span>استنساخ موقع مشترك بنقرة واحدة</span>
                </h3>
                <p className="text-xs text-slate-400">
                  سيتم نسخ كامل التصميم والخدمات والإعدادات من «{cloneModalTenant.name}» مع رابط جديد وبدون نسخ الدومين أو أكواد التتبع القديمة.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCloneModalTenant(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-200 mb-1">اسم النشاط / الموقع الجديد *</label>
                <input
                  type="text"
                  required
                  value={cloneName}
                  onChange={(e) => setCloneName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                  placeholder="مثال: عيادة النور التخصصية"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-200 mb-1">المدينة</label>
                  <input
                    type="text"
                    value={cloneCity}
                    onChange={(e) => setCloneCity(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-200 mb-1">اللون الأساسي الجديد</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={cloneAccent}
                      onChange={(e) => setCloneAccent(e.target.value)}
                      className="w-10 h-10 rounded border border-slate-700 bg-slate-950 cursor-pointer"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={cloneAccent}
                      onChange={(e) => setCloneAccent(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono-num"
                    />
                  </div>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-200 mb-1">بريد العميل الجديد (اختياري)</label>
                <input
                  type="email"
                  dir="ltr"
                  value={cloneEmail}
                  onChange={(e) => setCloneEmail(e.target.value)}
                  placeholder="يمكنك إضافته لاحقاً من زر الإيميل"
                  className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
              </div>
              {Boolean(cloneModalTenant.useCustomHtml && cloneModalTenant.customHtml) && (
                <label className="flex items-center gap-2 text-slate-200 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={cloneKeepHtml}
                    onChange={(e) => setCloneKeepHtml(e.target.checked)}
                    className="accent-sky-500"
                  />
                  <span>نسخ التصميم المخصص (Custom HTML) بالكامل</span>
                </label>
              )}
              <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cloneOpenEditor}
                  onChange={(e) => setCloneOpenEditor(e.target.checked)}
                  className="accent-amber-500"
                />
                <span>فتح النسخة الجديدة فوراً في المحرر الحي</span>
              </label>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold"
              >
                تأكيد الاستنساخ الآن
              </button>
              <button
                type="button"
                onClick={() => setCloneModalTenant(null)}
                className="py-2.5 px-4 rounded-xl border border-slate-700 text-slate-200 text-xs font-bold"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Site Programming Stack & How-It-Works Modal */}
      {techModalTenant &&
        typeof document !== 'undefined' &&
        createPortal(
          (() => {
            const tech = describeSiteTechStack(techModalTenant);
            return (
              <div
                role="dialog"
                aria-modal="true"
                dir="rtl"
                className="editor-isolated fixed inset-0 z-[200] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
                onClick={() => setTechModalTenant(null)}
              >
                <div
                  className={`w-full max-w-lg rounded-2xl border p-5 space-y-4 shadow-2xl ${
                    isLight
                      ? 'bg-white border-slate-200 text-slate-900'
                      : 'bg-slate-900 border-slate-700 text-slate-100'
                  }`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                          isLight
                            ? 'bg-sky-50 border-sky-200 text-sky-600'
                            : 'bg-sky-500/15 border-sky-500/30 text-sky-400'
                        }`}
                      >
                        <Code2 className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-extrabold">
                          برمجة وآلية تشغيل «{techModalTenant.name}»
                        </h3>
                        <p
                          dir="ltr"
                          className={`text-[11px] font-mono-num ${
                            isLight ? 'text-slate-500' : 'text-slate-400'
                          }`}
                        >
                          /{techModalTenant.slug}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTechModalTenant(null)}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                        isLight
                          ? 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div
                    className={`rounded-xl border p-3.5 space-y-2 text-xs ${
                      isLight
                        ? 'bg-slate-50 border-slate-200'
                        : 'bg-slate-950/70 border-slate-800'
                    }`}
                  >
                    <p className="font-extrabold text-sky-500">{tech.fullTitle}</p>
                    <p className={isLight ? 'text-slate-600' : 'text-slate-300'}>
                      لغات البرمجة والتقنيات:{' '}
                      <strong dir="ltr" className="font-mono-num">
                        {tech.languages}
                      </strong>
                    </p>
                    <p className={isLight ? 'text-slate-600' : 'text-slate-300'}>
                      التخزين والمزامنة: <strong>{tech.storageAndSync}</strong>
                    </p>
                  </div>

                  <div className="space-y-2 text-xs">
                    <p className="font-extrabold">كيف يعمل هذا الموقع خطوة بخطوة:</p>
                    <ul
                      className={`space-y-1.5 leading-relaxed ${
                        isLight ? 'text-slate-600' : 'text-slate-300'
                      }`}
                    >
                      {tech.howItWorksSteps.map((step, idx) => (
                        <li key={idx}>• {step}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        const target = techModalTenant;
                        setTechModalTenant(null);
                        setLiveEditorInitialTab(
                          target.useCustomHtml && target.customHtml ? 'html' : 'identity'
                        );
                        setLiveEditorTenantId(target.id);
                      }}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>فتح في المحرر الحي</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTechModalTenant(null)}
                      className={`py-2.5 px-4 rounded-xl text-xs font-bold cursor-pointer ${
                        isLight
                          ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      إغلاق
                    </button>
                  </div>
                </div>
              </div>
            );
          })(),
          document.body
        )}
    </div>
  );
};
