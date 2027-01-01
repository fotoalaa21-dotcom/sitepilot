export type Currency = 'TRY' | 'USD';
export type AppLanguage = 'ar' | 'tr' | 'en';

export type BookingTheme = 'light-clinic' | 'dark-luxury' | 'emerald-modern' | 'royal-warm';
export type TenantFontFamily = 'Cairo' | 'Tajawal' | 'Alexandria' | 'Noto Sans Arabic' | 'Rubik';

/**
 * Ready-made standalone website templates selected at site creation:
 */
export type WebsiteTemplate =
  | 'corporate-store'
  | 'medical-clinic'
  | 'luxury-salon'
  | 'hospitality-cafe'
  | 'real-estate-pro'
  | 'print-studio'
  | 'education-academy'
  | 'consulting-law'
  | 'executive-advisory'
  | 'specialty-cafe'
  | 'pediatric-dental'
  | 'classic-motors'
  | 'wellness-product'
  | 'industrial-energy'
  | 'architecture-studio'
  | 'retro-cyberpunk';

/**
 * 3-mode booking permission controlled exclusively by Master Admin:
 * - 'none': Pure personal/business showcase website (no appointment form)
 * - 'whatsapp': Showcase website + interactive booking widget that sends bookings directly to WhatsApp
 * - 'platform': Showcase website + full in-platform booking system (slot locking + dashboard management + optional WhatsApp copy)
 */
export type BookingChannel = 'none' | 'whatsapp' | 'platform';

export type VisitType = 'in_person' | 'online' | 'home_visit';

export type TenantCategory =
  | 'متجر وشركة'
  | 'عيادة وطب'
  | 'صالون وحلاقة'
  | 'مطعم وكافيه'
  | 'عقارات ومقاولات'
  | 'مطبعة ودعاية'
  | 'استشارات ومحاماة'
  | 'لياقة ورياضة'
  | 'مركز خدمات وصيانة';

export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface ServiceItem {
  id: string;
  title: string;
  duration: number; // minutes
  priceTRY: number;
  priceUSD: number;
  description: string;
  active: boolean;
}

export interface GalleryItem {
  id: string;
  url: string;
  caption: string;
}

export interface SocialLinks {
  instagram?: string;
  facebook?: string;
  tiktok?: string;
  website?: string;
  maps?: string;
}

export type TrafficSourceKey =
  | 'direct'
  | 'google'
  | 'instagram'
  | 'whatsapp'
  | 'tiktok'
  | 'facebook'
  | 'other';

export type LinkClickKey =
  | 'whatsapp'
  | 'phone'
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'maps'
  | 'website'
  | 'booking'
  | 'share'
  | 'vcard';

export interface VisitInsights {
  daily?: Record<string, number>;
  sources?: Partial<Record<TrafficSourceKey, number>>;
  hours?: Record<string, number>;
  weekdays?: Record<string, number>;
  countries?: Record<string, number>;
  linkClicks?: Partial<Record<LinkClickKey, number>>;
  totalLinkClicks?: number;
  funnel?: {
    serviceViews?: number;
    bookingStarted?: number;
    whatsappClicks?: number;
  };
}

export interface ReviewItem {
  id: string;
  authorName: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  source?: string; // e.g. 'Google' | 'عميل مؤكد'
  date?: string;
  active: boolean;
}

export interface StaffMember {
  id: string;
  name: string;
  role: string; // e.g. 'طبيب أسنان' | 'حلاق محترف'
  bio?: string;
  active: boolean;
}

export interface CatalogItem {
  id: string;
  category: string; // e.g. 'المشاوي' | 'العطور الملكية'
  title: string;
  description: string;
  priceTRY: number; // optional (0 = hidden)
  imageUrl?: string;
  active: boolean;
}

export interface OfferItem {
  id: string;
  title: string;
  badge: string; // e.g. 'عرض محدود' | 'خصم 20%'
  details: string;
  validUntil?: string;
  active: boolean;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  active: boolean;
}

export type ModulePermissionKey =
  | 'booking_whatsapp'
  | 'booking_platform'
  | 'allowScheduleControl'
  | 'allowTurkishLang'
  | 'allowReviews'
  | 'allowStaffBooking'
  | 'allowMenuCatalog'
  | 'allowOffersFaq'
  | 'allowAnalytics'
  | 'allowCustomDomain'
  | 'custom_addon';

export interface PlatformModule {
  id: string;
  key: ModulePermissionKey;
  name: string;
  badge: string;
  audience?: string;
  description: string;
  priceMonthlyTRY: number;
  priceYearlyTRY: number;
  priceMonthlyUSD?: number;
  priceYearlyUSD?: number;
  active: boolean;
}

export interface IndustryPreset {
  id: string;
  name: string;
  category: TenantCategory;
  summary: string;
  recommendedPlan: 'starter' | 'booking_pro' | 'enterprise';
  templateId: WebsiteTemplate;
  bookingChannel: BookingChannel;
  modules: {
    allowScheduleControl: boolean;
    allowTurkishLang: boolean;
    allowReviews: boolean;
    allowStaffBooking: boolean;
    allowMenuCatalog: boolean;
    allowOffersFaq: boolean;
    allowAnalytics: boolean;
    allowVisitTypes: boolean;
  };
  highlights: string[];
}

export interface TenantPermissions {
  bookingChannel: BookingChannel;
  allowScheduleControl: boolean; // Paid PRO add-on: edit working hours & pause specific hours/days
  allowTurkishLang: boolean; // Paid Add-on: AR / TR bilingual website support
  allowReviews: boolean; // Paid Add-on: Customer reviews & star ratings section
  allowStaffBooking: boolean; // Module: Team / Doctors / Barbers selection during booking
  allowMenuCatalog: boolean; // Module: Categorized photo menu / product catalog
  allowOffersFaq: boolean; // Module: Seasonal offers banner & FAQ accordion
  allowAnalytics: boolean; // Module: Smart business analytics & TRY revenue reports
  allowGallery: boolean;
  allowVisitTypes: boolean; // In-place / Online / Home visit selector
  whatsappAutoRedirect: boolean; // Auto-open WhatsApp on booking submit when using platform mode
  whatsappAutoRedirectOptIn?: boolean; // Explicit admin opt-in after default changed to false
  allowCustomDomain: boolean;
}

export interface WorkingSchedule {
  workingDays: number[]; // 0 = Sunday ... 6 = Saturday
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  slotIntervalMinutes: 15 | 30 | 45 | 60;
  closedDates: string[]; // YYYY-MM-DD
  blockedSlots?: Record<string, string[]>; // YYYY-MM-DD -> ['13:00', '14:00'] paused by owner (Pro)
  paused?: boolean; // Temporary global pause of bookings (Pro)
}

export interface Tenant {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  ownerPassword?: string;
  slug: string;
  customDomain?: string;
  name: string;
  nameTR?: string;
  nameEN?: string;
  tagline?: string;
  taglineTR?: string;
  taglineEN?: string;
  category: TenantCategory;
  description: string;
  descriptionTR?: string;
  descriptionEN?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  ga4MeasurementId?: string;
  metaPixelId?: string;
  tiktokPixelId?: string;
  promoBannerEnabled?: boolean;
  promoBannerText?: string;
  promoBannerBg?: string;
  promoBannerLink?: string;
  promoBannerExpiresAt?: string;
  visitInsights?: VisitInsights;
  city: string;
  address: string;
  phone: string;
  whatsapp: string;
  socialUrl?: string;
  socialLinks?: SocialLinks;
  coverImage: string;
  logoInitials: string;
  templateId: WebsiteTemplate;
  theme: BookingTheme;
  accentColor: string;
  backgroundColor?: string;
  fontFamily?: TenantFontFamily;
  defaultLanguage?: AppLanguage; // Preferred fallback if browser language doesn't match AR/TR/EN
  turkishEnabled?: boolean; // Client-side on/off toggle for multi-language (AR / TR / EN)
  englishEnabled?: boolean; // Optional toggle for EN (defaults to true whenever multi-lang is enabled)
  reviewsEnabled?: boolean; // Client-side on/off toggle (available when Master enabled allowReviews)
  staffBookingEnabled?: boolean; // Client-side on/off toggle (available when Master enabled allowStaffBooking)
  menuCatalogEnabled?: boolean; // Client-side on/off toggle (available when Master enabled allowMenuCatalog)
  offersFaqEnabled?: boolean; // Client-side on/off toggle (available when Master enabled allowOffersFaq)
  planId: 'starter' | 'booking_pro' | 'enterprise';
  permissions: TenantPermissions;
  subscriptionStatus: 'active' | 'suspended';
  subscriptionEnd: string; // YYYY-MM-DD
  createdAt: string;
  visitCount: number;
  services: ServiceItem[];
  gallery: GalleryItem[];
  reviews: ReviewItem[];
  staffMembers: StaffMember[];
  catalogItems: CatalogItem[];
  offers: OfferItem[];
  faqs: FaqItem[];
  schedule: WorkingSchedule;
  customHtml?: string;
  useCustomHtml?: boolean;
}

export interface Booking {
  id: string;
  referenceCode: string;
  tenantId: string;
  serviceId: string;
  serviceTitle: string;
  serviceDuration: number;
  staffMemberId?: string;
  staffMemberName?: string;
  visitType?: VisitType;
  priceTRY: number;
  priceUSD: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  customerName: string;
  customerPhone: string;
  notes: string;
  status: BookingStatus;
  source?: 'online' | 'manual';
  receiptToken?: string;
  receiptRevoked?: boolean;
  idempotencyKey?: string;
  createdAt: string;
}

export interface SlotLockEntry {
  bookingId: string;
  idempotencyKey?: string;
  startMin: number;
  endMin: number;
  status: BookingStatus;
}

export interface PublicBookingReceipt {
  token: string;
  bookingId: string;
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  tenantLogoInitials: string;
  tenantCoverImage?: string;
  tenantAccentColor: string;
  tenantCity?: string;
  tenantWhatsapp?: string;
  referenceCode: string;
  customerDisplayName: string;
  serviceTitle: string;
  serviceDuration: number;
  staffMemberName?: string;
  visitType?: VisitType;
  date: string;
  time: string;
  priceTRY: number;
  priceUSD: number;
  notes: string;
  status: BookingStatus;
  revoked: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface SaaSPlan {
  id: 'starter' | 'booking_pro' | 'enterprise';
  name: string;
  audience: string;
  priceMonthlyTRY: number;
  priceMonthlyUSD: number;
  priceYearlyTRY: number;
  priceYearlyUSD: number;
  maxServices: number;
  highlighted?: boolean;
  features: string[];
}

export interface RenewalRequest {
  id: string;
  tenantId: string;
  tenantName: string;
  requestedPlanId: 'starter' | 'booking_pro' | 'enterprise';
  months: number;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export type InvoiceStatus = 'paid' | 'pending' | 'overdue';
export type PaymentMethod = 'تحويل بنكي' | 'نقدي' | 'بطاقة ائتمان';

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  tenantId: string;
  tenantName: string;
  planId: 'starter' | 'booking_pro' | 'enterprise';
  planName: string;
  amountTRY: number;
  paymentMethod: PaymentMethod;
  status: InvoiceStatus;
  issuedAt: string; // YYYY-MM-DD
  periodLabel: string; // e.g. 'اشتراك 3 أشهر'
  notes?: string;
}

export interface SupportTicket {
  id: string;
  tenantId: string;
  tenantName: string;
  subject: string;
  message: string;
  priority: 'normal' | 'urgent';
  status: 'open' | 'replied' | 'closed';
  reply?: string;
  createdAt: string;
  repliedAt?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string; // YYYY-MM-DD HH:mm
  actor: string;
  action: string;
  target: string;
  details: string;
  severity: 'info' | 'success' | 'warning';
}

export interface PlatformSettings {
  platformName: string;
  parentBrandName?: string;
  mainStoreUrl?: string;
  supportWhatsapp: string;
  trialEnabled?: boolean;
  defaultTrialDays: number;
  currencyDefault: Currency;
  usdToTryRate: number;
  cloudinaryCloudName?: string;
  cloudinaryUploadPreset?: string;
  cloudinaryRootFolder?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  hiddenPresetIds?: string[];
  featuredTenantIds?: string[];
  deletedTenantIds?: string[];
}

export interface AuthSession {
  role: 'master' | 'tenant' | 'user';
  uid: string;
  email: string;
  name: string;
  tenantId?: string;
}

export interface PlatformState {
  tenants: Tenant[];
  bookings: Booking[];
  plans: SaaSPlan[];
  modules: PlatformModule[];
  renewalRequests: RenewalRequest[];
  invoices: InvoiceRecord[];
  supportTickets: SupportTicket[];
  auditLogs: AuditLogEntry[];
  settings: PlatformSettings;
}
