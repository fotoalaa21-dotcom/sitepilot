import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppLanguage,
  BookingTheme,
  GalleryItem,
  PlatformState,
  PublicBookingReceipt,
  SlotLockEntry,
  Tenant,
  TenantCategory,
  TrafficSourceKey,
  VisitType,
  WebsiteTemplate,
} from '../types';
import {
  ARABIC_WEEKDAYS,
  ENGLISH_WEEKDAYS,
  INDUSTRY_PRESETS,
  TURKISH_WEEKDAYS,
  VISIT_TYPE_LABELS,
  addDaysISO,
  buildPresetPreviewTenant,
  createBookingRecord,
  formatTimeByLang,
  generateTimeSlotsForDate,
  getEffectiveSubscriptionState,
  isTenantActiveForBooking,
  todayISO,
} from '../store/platformStore';
import { buildReceiptUrl, navigateTo } from '../utils/router';
import { trackFunnelEvent, trackLinkClick } from '../utils/funnelTracker';
import { BookingReceiptInvoice } from '../components/BookingReceiptInvoice';
import {
  BookingCaptchaConfig,
  buildPublicReceiptSnapshot,
  fetchBookingCaptchaConfig,
  fetchDailySlotLocks,
  hasTimeIntervalOverlap,
  parseTimeToMinutes,
  submitOnlineBookingViaServer,
} from '../utils/bookingEngine';
import { BookingCaptchaWidget } from '../components/BookingCaptchaWidget';
import {
  DEFAULT_USD_TO_TRY_RATE,
  formatMoney,
  resolveCustomerDisplayCurrency,
  resolveInitialLanguage,
  saveLanguagePreference,
  syncDocumentLocale,
} from '../utils/formatters';
import { ArabicDatePicker } from '../components/ArabicDatePicker';
import { hexToRgba, isDarkHexColor } from '../utils/colorUtils';
import { normalizeTrackingIds } from '../utils/siteHealth';
import {
  detectTrafficSource,
  isPromoBannerActive,
  sanitizePromoBannerUrl,
} from '../utils/tenantExtras';
import { TenantBioCard } from '../components/TenantBioCard';
import { SmartWhatsAppWidget } from '../components/SmartWhatsAppWidget';
import { MobileQuickBookingBar } from '../components/MobileQuickBookingBar';
import { notifyBookingCreated } from '../utils/notifications';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  Globe,
  HelpCircle,
  Home,
  Image as ImageIcon,
  Instagram,
  KeyRound,
  LayoutGrid,
  Loader2,
  MapPin,
  MessageCircle,
  Moon,
  PauseCircle,
  Phone,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Tag,
  UserCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import { LanguageDropdown } from '../components/LanguageDropdown';
import {
  areHtmlLocalFontsReady,
  areHtmlStockAssetsReady,
  ensureLocalFontsCachedForHtml,
  ensureStockAssetsCached,
  normalizeCustomHtmlDocument,
  resolveSiteFontStack,
  subscribeStockCache,
} from '../utils/htmlDesignUtils';

interface CustomerBookingPageProps {
  slug: string;
  state: PlatformState;
  onUpdateState: (next: PlatformState) => void;
  onRecordVisit: (tenantId: string, source?: TrafficSourceKey) => void;
  previewTenant?: Tenant;
  isPreview?: boolean;
  thumbnailOnly?: boolean;
  loadingSite?: boolean;
}

interface SubmittedReceipt {
  mode: 'whatsapp' | 'platform';
  publicReceipt: PublicBookingReceipt;
  receiptUrl?: string;
  whatsappUrl: string;
}

interface VisualPalette {
  isDark: boolean;
  pageBg: string;
  navBg: string;
  sectionAltBg: string;
  cardBg: string;
  cardBorder: string;
  subCardBg: string;
  headingText: string;
  bodyText: string;
  mutedText: string;
  inputBg: string;
  slotIdle: string;
  slotBooked: string;
  ctaText: string;
}

const THEME_PALETTES: Record<BookingTheme, VisualPalette> = {
  'light-clinic': {
    isDark: false,
    pageBg: 'bg-slate-50 text-slate-900',
    navBg: 'bg-white/95 border-slate-200',
    sectionAltBg: 'bg-white',
    cardBg: 'bg-white',
    cardBorder: 'border-slate-200',
    subCardBg: 'bg-slate-50',
    headingText: 'text-slate-950',
    bodyText: 'text-slate-700',
    mutedText: 'text-slate-500',
    inputBg: 'bg-white border-slate-300 text-slate-900 focus:border-teal-600',
    slotIdle: 'bg-white border-slate-200 text-slate-800 hover:border-slate-400',
    slotBooked: 'bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed',
    ctaText: 'text-white',
  },
  'dark-luxury': {
    isDark: true,
    pageBg: 'bg-slate-950 text-slate-100',
    navBg: 'bg-slate-950/90 border-slate-800/80',
    sectionAltBg: 'bg-slate-900/50',
    cardBg: 'bg-slate-900',
    cardBorder: 'border-slate-800',
    subCardBg: 'bg-slate-950',
    headingText: 'text-white',
    bodyText: 'text-slate-300',
    mutedText: 'text-slate-400',
    inputBg:
      'bg-slate-950 border-slate-700 text-white placeholder:text-slate-500 focus:border-amber-500',
    slotIdle: 'bg-slate-950 border-slate-700 text-slate-200 hover:border-amber-500/80',
    slotBooked: 'bg-slate-950/40 border-slate-800/70 text-slate-600 line-through cursor-not-allowed',
    ctaText: 'text-slate-950',
  },
  'emerald-modern': {
    isDark: false,
    pageBg: 'bg-emerald-50/35 text-slate-900',
    navBg: 'bg-white/95 border-emerald-200/70',
    sectionAltBg: 'bg-white',
    cardBg: 'bg-white',
    cardBorder: 'border-emerald-200/80',
    subCardBg: 'bg-emerald-50/50',
    headingText: 'text-slate-950',
    bodyText: 'text-slate-700',
    mutedText: 'text-slate-500',
    inputBg: 'bg-white border-slate-300 text-slate-900 focus:border-emerald-600',
    slotIdle: 'bg-white border-emerald-200 text-slate-800 hover:border-emerald-500',
    slotBooked: 'bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed',
    ctaText: 'text-white',
  },
  'royal-warm': {
    isDark: false,
    pageBg: 'bg-stone-100 text-stone-900',
    navBg: 'bg-stone-50/95 border-stone-200',
    sectionAltBg: 'bg-stone-50',
    cardBg: 'bg-white',
    cardBorder: 'border-stone-200',
    subCardBg: 'bg-stone-50',
    headingText: 'text-stone-950',
    bodyText: 'text-stone-700',
    mutedText: 'text-stone-500',
    inputBg: 'bg-white border-stone-300 text-stone-900 focus:border-stone-600',
    slotIdle: 'bg-white border-stone-200 text-stone-800 hover:border-stone-500',
    slotBooked: 'bg-stone-100 border-stone-200 text-stone-400 line-through cursor-not-allowed',
    ctaText: 'text-white',
  },
};

const CATEGORY_TR_MAP: Record<TenantCategory, string> = {
  'متجر وشركة': 'Mağaza & Kurumsal',
  'عيادة وطب': 'Klinik & Sağlık',
  'صالون وحلاقة': 'Kuaför & Bakım',
  'مطعم وكافيه': 'Restoran & Kafe',
  'عقارات ومقاولات': 'Gayrimenkul & İnşaat',
  'مطبعة ودعاية': 'Matbaa & Reklam',
  'استشارات ومحاماة': 'Danışmanlık & Hukuk',
  'لياقة ورياضة': 'Fitness & Spor',
  'مركز خدمات وصيانة': 'Hizmet & Teknik Servis',
};

const CATEGORY_EN_MAP: Record<TenantCategory, string> = {
  'متجر وشركة': 'Store & Corporate',
  'عيادة وطب': 'Clinic & Healthcare',
  'صالون وحلاقة': 'Salon & Grooming',
  'مطعم وكافيه': 'Restaurant & Cafe',
  'عقارات ومقاولات': 'Real Estate & Contracting',
  'مطبعة ودعاية': 'Print & Advertising',
  'استشارات ومحاماة': 'Consulting & Legal',
  'لياقة ورياضة': 'Fitness & Sports',
  'مركز خدمات وصيانة': 'Services & Maintenance',
};

const VISIT_TYPE_LABELS_TR: Record<VisitType, string> = {
  in_person: 'Yerinde Görüşme',
  online: 'Online Görüşme',
  home_visit: 'Ev Ziyareti',
};

const VISIT_TYPE_LABELS_EN: Record<VisitType, string> = {
  in_person: 'In-Person Visit',
  online: 'Online Consultation',
  home_visit: 'Home Visit',
};

function t3(lang: AppLanguage, ar: string, tr: string, en: string): string {
  if (lang === 'tr') return tr;
  if (lang === 'en') return en;
  return ar;
}

function buildSocialEntries(tenant: Tenant, lang: AppLanguage) {
  const links = tenant.socialLinks || {};
  const entries: { label: string; url: string; icon: 'ig' | 'web' | 'map' | 'share' }[] = [];
  const pushSafe = (label: string, rawUrl: string | undefined, icon: 'ig' | 'web' | 'map' | 'share') => {
    const safeUrl = sanitizePromoBannerUrl(rawUrl);
    if (safeUrl) {
      entries.push({ label, url: safeUrl, icon });
    }
  };
  const ig = links.instagram || tenant.socialUrl;
  pushSafe(t3(lang, 'إنستغرام', 'Instagram', 'Instagram'), ig, 'ig');
  pushSafe(t3(lang, 'فيسبوك', 'Facebook', 'Facebook'), links.facebook, 'share');
  pushSafe(t3(lang, 'تيك توك', 'TikTok', 'TikTok'), links.tiktok, 'share');
  pushSafe(
    t3(lang, 'الموقع الرسمي', 'Resmi Web Sitesi', 'Official Website'),
    links.website,
    'web'
  );
  pushSafe(
    t3(lang, 'الموقع على الخريطة', 'Haritada Konum', 'View on Map'),
    links.maps,
    'map'
  );
  return entries;
}

function getTemplateCopy(templateId: WebsiteTemplate, hasBooking: boolean, lang: AppLanguage) {
  if (lang === 'en') {
    switch (templateId) {
      case 'medical-clinic':
        return {
          navServices: 'Clinic & Services',
          servicesTitle: 'Specialties & Medical Services',
          servicesSub: 'Clear consultations and procedures with transparent duration and pricing.',
          galleryTitle: 'Inside Our Clinic',
          ctaPrimary: hasBooking ? 'Book Medical Appointment' : 'Contact Clinic',
          bookCardLabel: 'Select Service',
        };
      case 'luxury-salon':
        return {
          navServices: 'Services Menu',
          servicesTitle: 'Grooming & Care Services',
          servicesSub: 'Choose your preferred service and enjoy a refined, zero-wait experience.',
          galleryTitle: 'Our Craft & Studio',
          ctaPrimary: hasBooking ? 'Book Your Session' : 'Message on WhatsApp',
          bookCardLabel: 'Book Now',
        };
      case 'hospitality-cafe':
        return {
          navServices: 'Menu & Hospitality',
          servicesTitle: 'Tables & Private Packages',
          servicesSub: 'Warm hospitality and curated experiences for families and special occasions.',
          galleryTitle: 'Venue & Atmosphere',
          ctaPrimary: hasBooking ? 'Reserve Your Table' : 'Contact to Reserve',
          bookCardLabel: 'Select Reservation',
        };
      case 'real-estate-pro':
        return {
          navServices: 'Properties & Projects',
          servicesTitle: 'Featured Properties & Consultations',
          servicesSub: 'Curated residential and commercial listings with private viewing options.',
          galleryTitle: 'Projects & Interiors',
          ctaPrimary: hasBooking ? 'Book Property Viewing' : 'Contact Real Estate Advisor',
          bookCardLabel: 'Book Viewing',
        };
      case 'print-studio':
        return {
          navServices: 'Print & Branding',
          servicesTitle: 'Printing & Advertising Solutions',
          servicesSub: 'High-precision commercial print, signage, and luxury packaging.',
          galleryTitle: 'Recent Print Work',
          ctaPrimary: hasBooking ? 'Schedule Consultation' : 'Request Quote via WhatsApp',
          bookCardLabel: 'Order / Inquire',
        };
      case 'education-academy':
        return {
          navServices: 'Courses & Programs',
          servicesTitle: 'Training Courses & Workshops',
          servicesSub: 'Structured programs with certified instructors and flexible schedules.',
          galleryTitle: 'Campus & Sessions',
          ctaPrimary: hasBooking ? 'Book Placement Session' : 'Register via WhatsApp',
          bookCardLabel: 'Select Program',
        };
      case 'consulting-law':
        return {
          navServices: 'Advisory Services',
          servicesTitle: 'Legal & Business Consultations',
          servicesSub: 'Confidential professional advisory tailored for individuals and corporations.',
          galleryTitle: 'Our Office',
          ctaPrimary: hasBooking ? 'Book Consultation' : 'Contact Our Office',
          bookCardLabel: 'Book Session',
        };
      case 'executive-advisory':
        return {
          navServices: 'Capabilities',
          servicesTitle: 'Executive Strategy & Digital Transformation',
          servicesSub: 'Partnering with leadership teams to scale operations, governance, and digital products.',
          galleryTitle: 'Selected Briefings & Environments',
          ctaPrimary: hasBooking ? 'Schedule Executive Briefing' : 'Connect With Partners',
          bookCardLabel: 'Request Briefing',
        };
      case 'specialty-cafe':
        return {
          navServices: 'Roastery & Menu',
          servicesTitle: 'Artisanal Coffee, Brunch & Tasting Tables',
          servicesSub: 'Single-origin pours, slow-roasted blends, and curated warm hospitality.',
          galleryTitle: 'Cafe Atmosphere & Roasts',
          ctaPrimary: hasBooking ? 'Reserve a Table' : 'Order via WhatsApp',
          bookCardLabel: 'Reserve Experience',
        };
      case 'pediatric-dental':
        return {
          navServices: 'Kids Dental Care',
          servicesTitle: 'Gentle Pediatric Dental Visits',
          servicesSub: 'Calm, playful care designed to make every child smile with confidence.',
          galleryTitle: 'Our Cheerful Kids Clinic',
          ctaPrimary: hasBooking ? 'Book a Kids Visit' : 'Ask Our Pediatric Team',
          bookCardLabel: 'Select Visit',
        };
      case 'classic-motors':
        return {
          navServices: 'Collection & Services',
          servicesTitle: 'Collector Concierge, Valuation & Sourcing',
          servicesSub: 'Private showroom appointments, provenance inspections, and rare classic acquisition.',
          galleryTitle: 'Showroom Heritage Archive',
          ctaPrimary: hasBooking ? 'Book Private Viewing' : 'Inquire About a Classic',
          bookCardLabel: 'Request Viewing',
        };
      case 'wellness-product':
        return {
          navServices: 'Formulas & Packs',
          servicesTitle: 'Pure Performance Bundles & Subscriptions',
          servicesSub: 'Lab-verified micronized formulas engineered for clean daily strength and recovery.',
          galleryTitle: 'Lab Quality & Lifestyle',
          ctaPrimary: hasBooking ? 'Order Your Pack' : 'Order Direct on WhatsApp',
          bookCardLabel: 'Order Pack',
        };
      case 'industrial-energy':
        return {
          navServices: 'Engineering Solutions',
          servicesTitle: 'Water Treatment & Industrial Energy Systems',
          servicesSub: 'Turnkey desalination, solar pumping, and industrial infrastructure built to spec.',
          galleryTitle: 'Executed Field Projects',
          ctaPrimary: hasBooking ? 'Book Technical Consultation' : 'Request Engineering Quote',
          bookCardLabel: 'Request Consultation',
        };
      case 'architecture-studio':
        return {
          navServices: 'Disciplines',
          servicesTitle: 'Architectural Design, Interiors & Supervision',
          servicesSub: 'Monolithic contemporary spaces shaped by light, material honesty, and proportion.',
          galleryTitle: 'Architectural Monograph',
          ctaPrimary: hasBooking ? 'Book Studio Review' : 'Discuss a Commission',
          bookCardLabel: 'Inquire Discipline',
        };
      case 'retro-cyberpunk':
        return {
          navServices: 'Zones & Passes',
          servicesTitle: 'Esports Stations, VIP Pods & Streaming Suites',
          servicesSub: '240Hz OLED rigs, low-latency fiber, and private team booths built for competitive play.',
          galleryTitle: 'Arena Setup',
          ctaPrimary: hasBooking ? 'Reserve a Station' : 'Book via WhatsApp',
          bookCardLabel: 'Select Pass',
        };
      default:
        return {
          navServices: 'Services & Products',
          servicesTitle: 'Featured Services & Products',
          servicesSub: 'High-quality products and tailored solutions designed for our clients.',
          galleryTitle: 'Portfolio & Gallery',
          ctaPrimary: hasBooking ? 'Book Appointment' : 'Contact via WhatsApp',
          bookCardLabel: 'Book Now',
        };
    }
  }

  if (lang === 'tr') {
    switch (templateId) {
      case 'medical-clinic':
        return {
          navServices: 'Klinik & Hizmetler',
          servicesTitle: 'Uzmanlıklar ve Sağlık Hizmetleri',
          servicesSub: 'Şeffaf süre ve detaylarla uzman muayene ve danışmanlık hizmetleri.',
          galleryTitle: 'Kliniğimizden Kareler',
          ctaPrimary: hasBooking ? 'Randevu Alın' : 'Kliniğe Ulaşın',
          bookCardLabel: 'Bu Hizmeti Seç',
        };
      case 'luxury-salon':
        return {
          navServices: 'Hizmet Listesi',
          servicesTitle: 'Bakım ve Kuaför Hizmetlerimiz',
          servicesSub: 'Size uygun hizmeti seçin, beklemeden ayrıcalıklı bakımın tadını çıkarın.',
          galleryTitle: 'Çalışmalarımız ve Salonumuz',
          ctaPrimary: hasBooking ? 'Hemen Randevu Al' : 'WhatsApp ile Ulaşın',
          bookCardLabel: 'Randevu Al',
        };
      case 'hospitality-cafe':
        return {
          navServices: 'Menü & Misafirperverlik',
          servicesTitle: 'Özel Oturumlar ve Paketler',
          servicesSub: 'Aileler ve özel davetler için seçkin atmosfer ve kusursuz servis.',
          galleryTitle: 'Mekanımız ve Atmosfer',
          ctaPrimary: hasBooking ? 'Masanızı Ayırtın' : 'Rezervasyon için Ulaşın',
          bookCardLabel: 'Rezervasyon Seç',
        };
      case 'real-estate-pro':
        return {
          navServices: 'Projeler & Portföy',
          servicesTitle: 'Seçkin Gayrimenkul ve Yatırım Fırsatları',
          servicesSub: 'Güvenilir konut ve ticari projeler için birebir danışmanlık ve yerinde inceleme.',
          galleryTitle: 'Projelerimizden Kareler',
          ctaPrimary: hasBooking ? 'Gösterim Randevusu Al' : 'Danışmanla İletişime Geç',
          bookCardLabel: 'Randevu Seç',
        };
      case 'print-studio':
        return {
          navServices: 'Baskı & Reklam',
          servicesTitle: 'Matbaa, Tabela ve Kurumsal Baskı Hizmetleri',
          servicesSub: 'Yüksek kaliteli baskı çözümleri, özel ambalaj ve hızlı teslimat.',
          galleryTitle: 'Tamamlanan İşlerimiz',
          ctaPrimary: hasBooking ? 'Görüşme Planla' : 'WhatsApp Teklif Al',
          bookCardLabel: 'Hizmeti Seç',
        };
      case 'education-academy':
        return {
          navServices: 'Kurslar & Eğitimler',
          servicesTitle: 'Eğitim Programları ve Atölyeler',
          servicesSub: 'Uzman eğitmenlerle uygulamalı ve sertifikalı eğitim programları.',
          galleryTitle: 'Akademi & Sınıflarımız',
          ctaPrimary: hasBooking ? 'Tanışma Randevusu Al' : 'Kayıt için Ulaşın',
          bookCardLabel: 'Programı Seç',
        };
      case 'consulting-law':
        return {
          navServices: 'Danışmanlık',
          servicesTitle: 'Hukuki ve Kurumsal Danışmanlık Hizmetleri',
          servicesSub: 'Bireyler ve şirketler için gizlilik esaslı profesyonel çözümler.',
          galleryTitle: 'Ofisimiz',
          ctaPrimary: hasBooking ? 'Danışmanlık Randevusu' : 'Ofise Ulaşın',
          bookCardLabel: 'Randevu Seç',
        };
      case 'executive-advisory':
        return {
          navServices: 'Uzmanlıklar',
          servicesTitle: 'Yönetim Stratejisi ve Dijital Dönüşüm',
          servicesSub: 'Kurumsal ölçeklenme, yönetişim ve liderlik ekipleri için stratejik yol haritaları.',
          galleryTitle: 'Seçili Çalışmalar ve Ofis',
          ctaPrimary: hasBooking ? 'Yönetici Görüşmesi Planla' : 'Ortaklarla İletişime Geç',
          bookCardLabel: 'Görüşme Talep Et',
        };
      case 'specialty-cafe':
        return {
          navServices: 'Kavurma & Menü',
          servicesTitle: 'Nitelikli Kahve, Brunch ve Özel Tadımlar',
          servicesSub: 'Tek kökenli çekirdekler, taze kavrumlar ve sıcak misafirperverlik deneyimi.',
          galleryTitle: 'Kafe Atmosferi',
          ctaPrimary: hasBooking ? 'Masa Ayırtın' : 'WhatsApp ile Sipariş',
          bookCardLabel: 'Deneyim Seç',
        };
      case 'pediatric-dental':
        return {
          navServices: 'Çocuk Diş Bakımı',
          servicesTitle: 'Çocuklara Özel Nazik Diş Muayeneleri',
          servicesSub: 'Korkusuz, eğlenceli ve aile dostu pedodonti yaklaşımıyla sağlıklı gülüşler.',
          galleryTitle: 'Renkli Çocuk Kliniğimiz',
          ctaPrimary: hasBooking ? 'Çocuk Randevusu Al' : 'Pedodonti Ekibine Sor',
          bookCardLabel: 'Muayene Seç',
        };
      case 'classic-motors':
        return {
          navServices: 'Koleksiyon & Hizmetler',
          servicesTitle: 'Klasik Otomobil Alım-Satım ve Ekspertiz',
          servicesSub: 'Özel galeri gösterimleri, orijinallik incelemesi ve nadir araç tedariği.',
          galleryTitle: 'Klasik Galeri Arşivi',
          ctaPrimary: hasBooking ? 'Özel Gösterim Randevusu' : 'Koleksiyon Hakkında Sor',
          bookCardLabel: 'Gösterim Talep Et',
        };
      case 'wellness-product':
        return {
          navServices: 'Paketler & Formül',
          servicesTitle: 'Saf Performans Paketleri ve Abonelik',
          servicesSub: 'Laboratuvar onaylı, katkısız mikronize formüllerle günlük güç ve toparlanma.',
          galleryTitle: 'Kalite ve Yaşam Tarzı',
          ctaPrimary: hasBooking ? 'Hemen Sipariş Ver' : 'WhatsApp ile Sipariş Ver',
          bookCardLabel: 'Paketi Seç',
        };
      case 'industrial-energy':
        return {
          navServices: 'Mühendislik Çözümleri',
          servicesTitle: 'Su Arıtma ve Endüstriyel Enerji Sistemleri',
          servicesSub: 'Anahtar teslim arıtma tesisleri, güneş enerjili pompalar ve teknik altyapı.',
          galleryTitle: 'Tamamlanan Saha Projeleri',
          ctaPrimary: hasBooking ? 'Teknik Görüşme Planla' : 'Mühendislik Teklifi Al',
          bookCardLabel: 'Çözümü Seç',
        };
      case 'architecture-studio':
        return {
          navServices: 'Disiplinler',
          servicesTitle: 'Mimari Tasarım, İç Mekan ve Proje Yönetimi',
          servicesSub: 'Işık, doğal malzeme ve yalın oranlarla şekillenen çağdaş mimari mekanlar.',
          galleryTitle: 'Mimari Monografi',
          ctaPrimary: hasBooking ? 'Stüdyo Görüşmesi Planla' : 'Proje Görüşmesi Başlat',
          bookCardLabel: 'Disiplini Seç',
        };
      case 'retro-cyberpunk':
        return {
          navServices: 'Alanlar & Paketler',
          servicesTitle: 'Espor İstasyonları, VIP Odalar ve Yayın Stüdyoları',
          servicesSub: '240Hz OLED monitörler, düşük gecikmeli fiber ve özel takım kabinleri.',
          galleryTitle: 'Arena Atmosferi',
          ctaPrimary: hasBooking ? 'İstasyon Ayırt' : 'WhatsApp ile Rezervasyon',
          bookCardLabel: 'Paketi Seç',
        };
      default:
        return {
          navServices: 'Hizmet & Ürünler',
          servicesTitle: 'Öne Çıkan Hizmetlerimiz ve Ürünlerimiz',
          servicesSub: 'İhtiyaçlarınıza özel, yüksek kaliteli çözümler ve seçkin ürünler sunuyoruz.',
          galleryTitle: 'Galeri ve Çalışmalarımız',
          ctaPrimary: hasBooking ? 'Randevu Oluştur' : 'WhatsApp ile İletişim',
          bookCardLabel: 'Randevu Al',
        };
    }
  }

  switch (templateId) {
    case 'medical-clinic':
      return {
        navServices: 'العيادات والخدمات',
        servicesTitle: 'التخصصات والخدمات الطبية',
        servicesSub: 'استشارات وفحوصات دقيقة مع توضيح المدة والتكلفة بكل شفافية.',
        galleryTitle: 'جولة داخل العيادة',
        ctaPrimary: hasBooking ? 'احجز موعدك الطبي' : 'تواصل مع العيادة',
        bookCardLabel: 'احجز هذه الخدمة',
      };
    case 'luxury-salon':
      return {
        navServices: 'قائمة الخدمات',
        servicesTitle: 'قائمة خدمات العناية والحلاقة',
        servicesSub: 'اختر الخدمة المناسبة واستمتع بتجربة عناية راقية بدون انتظار.',
        galleryTitle: 'معرض أعمالنا وأجواء الصالون',
        ctaPrimary: hasBooking ? 'احجز جلستك الآن' : 'تواصل عبر واتساب',
        bookCardLabel: 'احجز الآن',
      };
    case 'hospitality-cafe':
      return {
        navServices: 'القائمة والضيافة',
        servicesTitle: 'الجلسات والباقات المميزة',
        servicesSub: 'أجواء راقية وضيافة أصيلة للعائلات والمناسبات الخاصة.',
        galleryTitle: 'أجواء المكان والضيافة',
        ctaPrimary: hasBooking ? 'احجز طاولتك الآن' : 'تواصل للحجز',
        bookCardLabel: 'اختر للحجز',
      };
    case 'real-estate-pro':
      return {
        navServices: 'المشاريع والعقارات',
        servicesTitle: 'العروض العقارية والاستشارات الاستثمارية',
        servicesSub: 'عقارات ومشاريع مختارة بعناية مع إمكانية حجز جولة معاينة ميدانية أو أونلاين.',
        galleryTitle: 'معرض المشاريع والعقارات',
        ctaPrimary: hasBooking ? 'احجز موعد معاينة' : 'تواصل مع المستشار العقاري',
        bookCardLabel: 'احجز معاينة',
      };
    case 'print-studio':
      return {
        navServices: 'الطباعة والدعاية',
        servicesTitle: 'خدمات الطباعة واللوحات والهويات البصرية',
        servicesSub: 'دقة طباعة عالية، تنفيذ سريع، وحلول دعاية وإعلان متكاملة للشركات والمتاجر.',
        galleryTitle: 'نماذج من أعمالنا المنفّذة',
        ctaPrimary: hasBooking ? 'احجز جلسة تصميم' : 'اطلب عرض سعر عبر واتساب',
        bookCardLabel: 'اختر الخدمة',
      };
    case 'education-academy':
      return {
        navServices: 'الدورات والبرامج',
        servicesTitle: 'الدورات التدريبية والبرامج التعليمية',
        servicesSub: 'مسارات تعليمية منظّمة بإشراف مدربين معتمدين ومواعيد مرنة.',
        galleryTitle: 'أجواء الأكاديمية والقاعات',
        ctaPrimary: hasBooking ? 'احجز جلسة تحديد مستوى' : 'سجّل عبر واتساب',
        bookCardLabel: 'اختر الدورة',
      };
    case 'consulting-law':
      return {
        navServices: 'الاستشارات',
        servicesTitle: 'الاستشارات القانونية والإدارية المتخصصة',
        servicesSub: 'خبرة مهنية موثوقة وسرية تامة في تقديم الحلول للأفراد والشركات.',
        galleryTitle: 'مقر المكتب',
        ctaPrimary: hasBooking ? 'احجز استشارة خاصة' : 'تواصل مع المكتب',
        bookCardLabel: 'احجز استشارة',
      };
    case 'executive-advisory':
      return {
        navServices: 'القدرات الاستشارية',
        servicesTitle: 'الاستشارات التنفيذية والتحول الرقمي',
        servicesSub: 'شراكة استراتيجية مع القيادات لتطوير النمو والحوكمة وبناء المنتجات الرقمية.',
        galleryTitle: 'بيئة العمل واللقاءات التنفيذية',
        ctaPrimary: hasBooking ? 'احجز جلسة استشارية تنفيذية' : 'تواصل مع الشركاء',
        bookCardLabel: 'طلب جلسة استشارية',
      };
    case 'specialty-cafe':
      return {
        navServices: 'المحمصة والقائمة',
        servicesTitle: 'القهوة المختصة، الفطور وجلسات التذوق',
        servicesSub: 'محاصيل مختارة بعناية وتحميص يومي طازج في أجواء دافئة ومريحة.',
        galleryTitle: 'أجواء المقهى والمحمصة',
        ctaPrimary: hasBooking ? 'احجز طاولتك الآن' : 'اطلب عبر واتساب',
        bookCardLabel: 'اختر التجربة',
      };
    case 'pediatric-dental':
      return {
        navServices: 'رعاية أسنان الأطفال',
        servicesTitle: 'زيارات لطيفة وممتعة لأسنان الأطفال',
        servicesSub: 'أجواء مرحة وهادئة تجعل زيارة طبيب الأسنان تجربة محببة لكل طفل وعائلة.',
        galleryTitle: 'جولة في عيادة الأطفال',
        ctaPrimary: hasBooking ? 'احجز زيارة لطفلك' : 'استشر فريقنا المختص',
        bookCardLabel: 'اختر الزيارة',
      };
    case 'classic-motors':
      return {
        navServices: 'السيارات والخدمات',
        servicesTitle: 'اقتناء، تقييم وتوفير السيارات الكلاسيكية النادرة',
        servicesSub: 'مواعيد معاينة خاصة، فحص أصالة شامل، وخدمات استيراد وتوفير حسب الطلب.',
        galleryTitle: 'أرشيف صالة العرض الكلاسيكية',
        ctaPrimary: hasBooking ? 'احجز معاينة خاصة بالصالة' : 'استفسر عن سيارة نادرة',
        bookCardLabel: 'طلب معاينة',
      };
    case 'wellness-product':
      return {
        navServices: 'العبوات والباقات',
        servicesTitle: 'باقات الأداء النقي والاشتراك الشهري',
        servicesSub: 'تركيبة نقية مفحوصة مخبرياً لدعم القوة اليومية والاستشفاء بلا إضافات.',
        galleryTitle: 'جودة المختبر وأسلوب الحياة',
        ctaPrimary: hasBooking ? 'اطلب عبوتك الآن' : 'اطلب مباشرة عبر واتساب',
        bookCardLabel: 'اطلب الباقة',
      };
    case 'industrial-energy':
      return {
        navServices: 'الحلول الهندسية',
        servicesTitle: 'أنظمة معالجة المياه والطاقة الصناعية',
        servicesSub: 'محطات تحلية متكاملة، أنظمة ضخ شمسية، وبنية تحتية هندسية تسليم مفتاح.',
        galleryTitle: 'المشاريع الميدانية المنفّذة',
        ctaPrimary: hasBooking ? 'احجز استشارة هندسية' : 'اطلب عرض سعر فني',
        bookCardLabel: 'طلب دراسة فنية',
      };
    case 'architecture-studio':
      return {
        navServices: 'التخصصات المعمارية',
        servicesTitle: 'التصميم المعماري، الديكور الداخلي والإشراف',
        servicesSub: 'فراغات معمارية معاصرة تجمع بين صفاء الخامات وتوازن الضوء والنسب.',
        galleryTitle: 'المونوغراف المعماري والأعمال',
        ctaPrimary: hasBooking ? 'احجز جلسة مراجعة مشروع' : 'ناقش مشروعك المعماري',
        bookCardLabel: 'استفسر عن التخصص',
      };
    case 'retro-cyberpunk':
      return {
        navServices: 'المناطق والباقات',
        servicesTitle: 'محطات اللعب الاحترافية، غرف VIP واستوديوهات البث',
        servicesSub: 'شاشات 240Hz فائقة السرعة، ألياف ضوئية بزمن استجابة منخفض، وكبائن فرق مجهزة بالكامل.',
        galleryTitle: 'أجواء الصالة والتجهيزات',
        ctaPrimary: hasBooking ? 'احجز محطتك الآن' : 'احجز عبر واتساب',
        bookCardLabel: 'اختر الباقة',
      };
    default:
      return {
        navServices: 'خدماتنا ومنتجاتنا',
        servicesTitle: 'خدماتنا ومنتجاتنا المميزة',
        servicesSub: 'نقدّم حلولاً ومنتجات عالية الجودة مصممة لتلبية احتياجات عملائنا.',
        galleryTitle: 'معرض الأعمال والصور',
        ctaPrimary: hasBooking ? 'احجز موعداً الآن' : 'تواصل عبر واتساب',
        bookCardLabel: 'احجز موعداً',
      };
  }
}

export const CustomerBookingPage: React.FC<CustomerBookingPageProps> = ({
  slug,
  state,
  onUpdateState,
  onRecordVisit,
  previewTenant,
  isPreview = false,
  thumbnailOnly = false,
  loadingSite = false,
}) => {
  const currentHost =
    typeof window !== 'undefined'
      ? window.location.hostname.toLowerCase().replace(/^www\./, '')
      : '';
  const matchedPresetFallback = useMemo(() => {
    const preset = INDUSTRY_PRESETS.find((p) => p.id === slug);
    return preset ? buildPresetPreviewTenant(preset) : undefined;
  }, [slug]);

  const tenant =
    previewTenant ||
    state.tenants.find((t) => t.slug === slug) ||
    (currentHost
      ? state.tenants.find(
          (t) =>
            t.customDomain &&
            t.customDomain.toLowerCase().replace(/^www\./, '') === currentHost
        )
      : undefined) ||
    matchedPresetFallback;
  const isSyntheticPresetTenant = Boolean(
    typeof tenant?.id === 'string' && tenant.id.startsWith('preview-')
  );
  const recordedVisitRef = useRef<string | null>(null);
  const bookingSectionRef = useRef<HTMLElement | null>(null);

  const today = todayISO();
  const canShowMultiLang = Boolean(
    tenant?.permissions?.allowTurkishLang && tenant?.turkishEnabled !== false
  );
  const langStorageKey = `sp_site_lang_${slug}`;
  const exchangeRate = state.settings.usdToTryRate || DEFAULT_USD_TO_TRY_RATE;

  const [lang, setLang] = useState<AppLanguage>(() =>
    resolveInitialLanguage(
      langStorageKey,
      canShowMultiLang ? ['ar', 'tr', 'en'] : ['ar'],
      tenant?.defaultLanguage || 'ar'
    )
  );
  const [bookingStep, setBookingStep] = useState<'service' | 'day' | 'time' | 'details'>('service');
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [catalogCategory, setCatalogCategory] = useState<string>('all');
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [visitType, setVisitType] = useState<VisitType>('in_person');
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [bookingHoneypot, setBookingHoneypot] = useState<string>('');
  const formLoadedAtRef = useRef<number>(Date.now());
  const [captchaConfig, setCaptchaConfig] = useState<BookingCaptchaConfig>({
    enabled: false,
    provider: null,
    siteKey: null,
    siteKeyConfigured: false,
  });
  const [captchaToken, setCaptchaToken] = useState<string>('');
  const [captchaResetKey, setCaptchaResetKey] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [cloudSlotLocks, setCloudSlotLocks] = useState<SlotLockEntry[]>([]);
  const [receipt, setReceipt] = useState<SubmittedReceipt | null>(null);
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);
  const [stockCacheVersion, setStockCacheVersion] = useState(0);
  const [forceCustomHtmlMount, setForceCustomHtmlMount] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const hasCustomHtmlDoc = Boolean(
    tenant?.useCustomHtml && tenant?.customHtml && tenant.customHtml.trim().length > 0
  );
  const customHtmlRaw = hasCustomHtmlDoc ? tenant?.customHtml || '' : '';

  useEffect(() => subscribeStockCache(() => setStockCacheVersion((v) => v + 1)), []);

  useEffect(() => {
    setForceCustomHtmlMount(false);
  }, [tenant?.id]);

  useEffect(() => {
    if (!hasCustomHtmlDoc || !customHtmlRaw) return;
    ensureStockAssetsCached(customHtmlRaw);
    ensureLocalFontsCachedForHtml(customHtmlRaw, tenant?.fontFamily);
  }, [hasCustomHtmlDoc, customHtmlRaw, tenant?.fontFamily, stockCacheVersion]);

  const customAssetsReady = useMemo(() => {
    if (!hasCustomHtmlDoc || !customHtmlRaw) return true;
    void stockCacheVersion;
    return (
      areHtmlStockAssetsReady(customHtmlRaw) &&
      areHtmlLocalFontsReady(customHtmlRaw, tenant?.fontFamily)
    );
  }, [hasCustomHtmlDoc, customHtmlRaw, tenant?.fontFamily, stockCacheVersion]);

  const customHtmlIframeRef = useRef<HTMLIFrameElement | null>(null);
  const latestStateRef = useRef<PlatformState>(state);
  useEffect(() => {
    latestStateRef.current = state;
  }, [state]);

  useEffect(() => {
    if (thumbnailOnly || !hasCustomHtmlDoc || !tenant) return;
    const activeTenant = tenant;

    const handleCustomHtmlMessage = async (event: MessageEvent) => {
      const iframeWin = customHtmlIframeRef.current?.contentWindow;
      if (!iframeWin || event.source !== iframeWin) return;
      const data = event.data as Record<string, unknown> | null;
      if (!data || typeof data !== 'object') return;
      const msgType = typeof data.type === 'string' ? data.type : '';
      const requestId = typeof data.requestId === 'string' ? data.requestId.slice(0, 80) : '';
      if (!requestId) return;

      const reply = (payload: Record<string, unknown>) => {
        try {
          iframeWin.postMessage({ type: 'SITEPILOT_FORM_RESULT', requestId, ...payload }, '*');
        } catch {
          // Ignore if iframe unmounted
        }
      };

      if (msgType === 'SITEPILOT_CUSTOM_BOOKING') {
        const name = String(data.customerName || '').trim().slice(0, 120);
        const phone = String(data.customerPhone || '').trim().slice(0, 40);
        const meetingTitle = String(data.meetingTitle || activeTenant.name).trim().slice(0, 140);
        const meetingId = String(data.meetingId || 'meeting').trim().slice(0, 64);
        const dateLabel = String(data.dateLabel || '').trim().slice(0, 60);
        const timeLabel = String(data.timeLabel || '').trim().slice(0, 40);
        const location = String(data.location || activeTenant.city || '').trim().slice(0, 120);
        const rawDateIso = String(data.dateIso || '').trim();
        const validIsoDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDateIso) ? rawDateIso : todayISO();
        const nowTime = new Date().toTimeString().slice(0, 5) || '19:00';
        const formattedNotes = [
          dateLabel && `التاريخ: ${dateLabel}`,
          timeLabel && `الوقت: ${timeLabel}`,
          location && `المكان: ${location}`,
        ]
          .filter(Boolean)
          .join(' · ')
          .slice(0, 600);

        if (name.length < 2 || phone.replace(/[^0-9]/g, '').length < 7) {
          reply({ ok: false, error: 'يرجى إدخال الاسم ورقم الجوال بشكل صحيح.' });
          return;
        }

        if (isPreview) {
          const previewRef = `DN-${Math.floor(100000 + Math.random() * 900000)}`;
          reply({ ok: true, referenceCode: previewRef, cloudSaved: false });
          return;
        }

        const cloudRes = await submitOnlineBookingViaServer({
          mode: 'custom_event',
          tenantId: activeTenant.id,
          serviceId: `event-${meetingId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || '1'}`,
          customTitle: meetingTitle,
          visitType: 'in_person',
          date: validIsoDate,
          time: nowTime,
          customerName: name,
          customerPhone: phone,
          notes: formattedNotes,
          honeypot: '',
          formLoadedAt: formLoadedAtRef.current,
        });

        if (!cloudRes.ok) {
          reply({ ok: false, error: cloudRes.error, cloudSaved: false });
          return;
        }

        const currentState = latestStateRef.current;
        if (!currentState.bookings.some((b) => b.id === cloudRes.booking.id)) {
          onUpdateState({
            ...currentState,
            bookings: [cloudRes.booking, ...currentState.bookings],
          });
        }
        if (!cloudRes.deduplicated) {
          void notifyBookingCreated({ booking: cloudRes.booking, tenant: activeTenant });
        }
        reply({ ok: true, referenceCode: cloudRes.booking.referenceCode, cloudSaved: true });
        return;
      }

      if (msgType === 'SITEPILOT_CUSTOM_CONTACT') {
        const name = String(data.customerName || '').trim().slice(0, 120);
        const email = String(data.customerEmail || '').trim().slice(0, 120);
        const message = String(data.message || '').trim().slice(0, 450);
        const nowTime = new Date().toTimeString().slice(0, 5) || '12:00';

        if (name.length < 2 || email.length < 5 || message.length < 3) {
          reply({ ok: false, error: 'يرجى تعبئة جميع الحقول المطلوبة بشكل صحيح.' });
          return;
        }

        if (isPreview) {
          const previewRef = `MSG-${Math.floor(100000 + Math.random() * 900000)}`;
          reply({ ok: true, referenceCode: previewRef, cloudSaved: false });
          return;
        }

        const cloudRes = await submitOnlineBookingViaServer({
          mode: 'custom_contact',
          tenantId: activeTenant.id,
          serviceId: 'contact-inquiry',
          visitType: 'online',
          date: todayISO(),
          time: nowTime,
          customerName: name,
          customerPhone: '',
          customerEmail: email,
          notes: message,
          honeypot: '',
          formLoadedAt: formLoadedAtRef.current,
        });

        if (!cloudRes.ok) {
          reply({ ok: false, error: cloudRes.error, cloudSaved: false });
          return;
        }

        const currentState = latestStateRef.current;
        if (!currentState.bookings.some((b) => b.id === cloudRes.booking.id)) {
          onUpdateState({
            ...currentState,
            bookings: [cloudRes.booking, ...currentState.bookings],
          });
        }
        if (!cloudRes.deduplicated) {
          void notifyBookingCreated({ booking: cloudRes.booking, tenant: activeTenant });
        }
        reply({ ok: true, referenceCode: cloudRes.booking.referenceCode, cloudSaved: true });
      }
    };

    window.addEventListener('message', handleCustomHtmlMessage);
    return () => window.removeEventListener('message', handleCustomHtmlMessage);
  }, [thumbnailOnly, hasCustomHtmlDoc, tenant, isPreview, onUpdateState]);

  useEffect(() => {
    if (!hasCustomHtmlDoc || customAssetsReady || forceCustomHtmlMount) return;
    const timer = window.setTimeout(() => setForceCustomHtmlMount(true), 1500);
    return () => window.clearTimeout(timer);
  }, [hasCustomHtmlDoc, customAssetsReady, forceCustomHtmlMount]);

  const effectiveLang: AppLanguage = canShowMultiLang ? lang : 'ar';
  const displayCurrency = resolveCustomerDisplayCurrency(effectiveLang);
  const isLTR = effectiveLang === 'tr' || effectiveLang === 'en';
  const tr = (ar: string, trText: string, enText: string) => t3(effectiveLang, ar, trText, enText);
  const fmtPrice = (amountTRY: number, explicitUSD?: number) =>
    formatMoney(amountTRY, displayCurrency, exchangeRate, explicitUSD);

  const handleSelectLang = (nextLang: AppLanguage) => {
    setLang(nextLang);
    saveLanguagePreference(langStorageKey, nextLang);
  };

  useEffect(() => {
    if (!canShowMultiLang && lang !== 'ar') {
      setLang('ar');
    }
  }, [canShowMultiLang, lang]);

  useEffect(() => {
    if (isPreview || thumbnailOnly) return;
    syncDocumentLocale(effectiveLang);
  }, [effectiveLang, isPreview, thumbnailOnly]);

  useEffect(() => {
    if (isPreview || isSyntheticPresetTenant) return;
    const isAuditRun =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('audit') === '1';
    if (isAuditRun) return;
    if (tenant && recordedVisitRef.current !== tenant.id) {
      recordedVisitRef.current = tenant.id;
      onRecordVisit(tenant.id, detectTrafficSource());
    }
  }, [tenant, onRecordVisit, isPreview, isSyntheticPresetTenant]);

  useEffect(() => {
    if (isPreview || isSyntheticPresetTenant || !tenant) return;
    const isAuditRun =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('audit') === '1';
    if (isAuditRun) return;

    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const anchor = target.closest('a[href]') as HTMLAnchorElement | null;
      if (anchor) {
        const href = (anchor.getAttribute('href') || '').toLowerCase();
        if (href.includes('wa.me') || href.includes('api.whatsapp.com')) {
          trackFunnelEvent(tenant.id, 'whatsappClicks', { sessionOnceKey: 'wa_click' });
          trackLinkClick(tenant.id, 'whatsapp');
        } else if (href.startsWith('tel:')) {
          trackFunnelEvent(tenant.id, 'whatsappClicks', { sessionOnceKey: 'wa_click' });
          trackLinkClick(tenant.id, 'phone');
        } else if (href.includes('instagram.com')) {
          trackLinkClick(tenant.id, 'instagram');
        } else if (href.includes('facebook.com') || href.includes('fb.me')) {
          trackLinkClick(tenant.id, 'facebook');
        } else if (href.includes('tiktok.com')) {
          trackLinkClick(tenant.id, 'tiktok');
        } else if (href.includes('maps.google') || href.includes('goo.gl/maps') || href.includes('maps.app.goo.gl')) {
          trackLinkClick(tenant.id, 'maps');
        } else if (href.includes('/api/public/vcard')) {
          trackLinkClick(tenant.id, 'vcard');
        } else if (/^https?:\/\//.test(href) && !href.includes(window.location.hostname.toLowerCase())) {
          trackLinkClick(tenant.id, 'website');
        }
      }
      if (target.closest('[data-service-card], button[data-service-select]')) {
        trackFunnelEvent(tenant.id, 'serviceViews', { sessionOnceKey: 'svc_view' });
      }
      if (target.closest('form input, form select, [data-booking-form]')) {
        trackFunnelEvent(tenant.id, 'bookingStarted', { sessionOnceKey: 'book_start' });
      }
      if (target.closest('button[data-track-click="share"]')) {
        trackLinkClick(tenant.id, 'share');
      }
      if (target.closest('a[href="#booking"], button[data-track-click="booking"]')) {
        trackLinkClick(tenant.id, 'booking');
      }
    };

    document.addEventListener('click', onDocClick, { passive: true });
    return () => document.removeEventListener('click', onDocClick);
  }, [tenant, isPreview, isSyntheticPresetTenant]);

  useEffect(() => {
    if (isPreview || isSyntheticPresetTenant) return;
    let active = true;
    void fetchBookingCaptchaConfig().then((cfg) => {
      if (active) setCaptchaConfig(cfg);
    });
    return () => {
      active = false;
    };
  }, [isPreview, isSyntheticPresetTenant]);

  useEffect(() => {
    if (isPreview || !tenant) return;
    const title = tenant.seoTitle || `${tenant.name}${tenant.city ? ` — ${tenant.city}` : ''}`;
    const desc = tenant.seoDescription || tenant.tagline || tenant.description || '';
    const keywords = tenant.seoKeywords || `${tenant.name}, ${tenant.category}, ${tenant.city}`;
    const isBio = new URLSearchParams(window.location.search).get('view') === 'bio';
    const canonicalUrl = tenant.customDomain
      ? `https://${tenant.customDomain}${isBio ? '/?view=bio' : '/'}`
      : `${window.location.origin}/booking-view/?slug=${encodeURIComponent(tenant.slug)}${isBio ? '&view=bio' : ''}`;
    const coverImg =
      typeof tenant.coverImage === 'string' && tenant.coverImage
        ? tenant.coverImage.startsWith('data:image/')
          ? `${window.location.origin}/api/public/og-image?slug=${encodeURIComponent(tenant.slug)}`
          : tenant.coverImage.startsWith('http')
          ? tenant.coverImage
          : `${window.location.origin}${tenant.coverImage.startsWith('/') ? '' : '/'}${tenant.coverImage}`
        : `${window.location.origin}/stock/agency-hero.webp`;

    document.title = title;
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
    upsertMeta('name', 'description', desc);
    upsertMeta('name', 'keywords', keywords);
    upsertMeta('property', 'og:site_name', tenant.name);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', desc);
    if (coverImg) {
      upsertMeta('property', 'og:image', coverImg);
      upsertMeta('property', 'og:image:alt', title);
    }
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', desc);
    if (coverImg) upsertMeta('name', 'twitter:image', coverImg);
  }, [tenant, isPreview]);

  // Safe runtime injection of strictly validated analytics/ad tracking pixels (never on previews)
  useEffect(() => {
    if (isPreview || !tenant || typeof document === 'undefined') return;
    const { ga4, meta, tiktok } = normalizeTrackingIds(tenant);
    const marker = `sp-px-${tenant.id}`;
    if (!ga4 && !meta && !tiktok) return;

    const existing = document.querySelectorAll(`[data-sp-pixel="${marker}"]`);
    existing.forEach((n) => n.remove());

    if (ga4) {
      const ext = document.createElement('script');
      ext.async = true;
      ext.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`;
      ext.setAttribute('data-sp-pixel', marker);
      document.head.appendChild(ext);

      const inline = document.createElement('script');
      inline.setAttribute('data-sp-pixel', marker);
      inline.textContent = `window.dataLayer=window.dataLayer||[];function gtag(){window.dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(ga4)});`;
      document.head.appendChild(inline);
    }

    if (meta) {
      const inline = document.createElement('script');
      inline.setAttribute('data-sp-pixel', marker);
      inline.textContent = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(meta)});fbq('track','PageView');`;
      document.head.appendChild(inline);
    }

    if (tiktok) {
      const inline = document.createElement('script');
      inline.setAttribute('data-sp-pixel', marker);
      inline.textContent = `!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};ttq.load=function(e){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=i;ttq._t=ttq._t||{};ttq._t[e]=+new Date;var o=d.createElement("script");o.type="text/javascript";o.async=!0;o.src=i+"?sdkid="+e+"&lib="+t;var a=d.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load(${JSON.stringify(tiktok)});ttq.page();}(window,document,'ttq');`;
      document.head.appendChild(inline);
    }

    return () => {
      document.querySelectorAll(`[data-sp-pixel="${marker}"]`).forEach((n) => n.remove());
    };
  }, [tenant?.id, tenant?.ga4MeasurementId, tenant?.metaPixelId, tenant?.tiktokPixelId, isPreview]);

  useEffect(() => {
    if (tenant) {
      const actives = tenant.services.filter((s) => s.active);
      if (actives.length === 0) {
        setBookingStep((prev) => (prev === 'service' ? 'day' : prev));
      } else if (!selectedServiceId) {
        setSelectedServiceId(actives[0].id);
      }
    }
  }, [tenant, selectedServiceId]);

  const upcomingDays = useMemo(() => {
    if (!tenant) return [];
    const weekdaysList =
      effectiveLang === 'tr'
        ? TURKISH_WEEKDAYS
        : effectiveLang === 'en'
        ? ENGLISH_WEEKDAYS
        : ARABIC_WEEKDAYS;
    return Array.from({ length: 14 }, (_, idx) => {
      const dateStr = addDaysISO(today, idx);
      const [y, m, d] = dateStr.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      const weekdayIdx = dt.getDay();
      const dayMeta = weekdaysList.find((w) => w.index === weekdayIdx);
      const isClosed =
        Boolean(tenant.schedule.paused) ||
        !tenant.schedule.workingDays.includes(weekdayIdx) ||
        tenant.schedule.closedDates.includes(dateStr);
      return {
        dateStr,
        dayNum: d,
        monthNum: m,
        dayName: dayMeta?.label || '',
        dayLabel:
          idx === 0
            ? t3(effectiveLang, 'اليوم', 'Bugün', 'Today')
            : idx === 1
            ? t3(effectiveLang, 'غداً', 'Yarın', 'Tomorrow')
            : dayMeta?.short || '',
        isClosed,
      };
    });
  }, [tenant, today, effectiveLang]);

  useEffect(() => {
    if (upcomingDays.length > 0) {
      const currentDayObj = upcomingDays.find((d) => d.dateStr === selectedDate);
      if (!currentDayObj || currentDayObj.isClosed) {
        const firstOpen = upcomingDays.find((d) => !d.isClosed);
        if (firstOpen) setSelectedDate(firstOpen.dateStr);
      }
    }
  }, [upcomingDays, selectedDate]);

  // Fetch daily cloud slot locks ONCE per (tenant, date, staff) selection — zero polling
  useEffect(() => {
    if (!tenant?.id || !selectedDate || isPreview || isSyntheticPresetTenant) {
      setCloudSlotLocks([]);
      return;
    }
    let cancelled = false;
    fetchDailySlotLocks(tenant.id, selectedDate, selectedStaffId || undefined)
      .then((locks) => {
        if (!cancelled) setCloudSlotLocks(locks);
      })
      .catch(() => {
        if (!cancelled) setCloudSlotLocks([]);
      });
    return () => {
      cancelled = true;
    };
  }, [tenant?.id, selectedDate, selectedStaffId, isPreview, isSyntheticPresetTenant]);

  // 1A. Cold-load skeleton while fetching single public site from server cache/Firestore
  if (!tenant && loadingSite) {
    return (
      <main
        id="main-content"
        className="min-h-[100dvh] bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6"
        aria-busy="true"
        aria-label="جاري تحميل الموقع"
      >
        <div className="max-w-lg w-full space-y-5 animate-pulse">
          <div className="h-44 w-full rounded-2xl bg-slate-800/80" />
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-slate-800/80 shrink-0" />
            <div className="flex-1 space-y-2.5">
              <div className="h-5 w-2/3 rounded-lg bg-slate-800/80" />
              <div className="h-3.5 w-1/2 rounded-lg bg-slate-800/60" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="h-12 rounded-xl bg-slate-800/70" />
            <div className="h-12 rounded-xl bg-slate-800/70" />
          </div>
          <div className="h-28 w-full rounded-2xl bg-slate-800/50" />
        </div>
      </main>
    );
  }

  // 1B. Not found screen (100% clean, zero platform branding)
  if (!tenant) {
    return (
      <main
        id="main-content"
        className="min-h-screen bg-slate-950 flex items-center justify-center p-6 text-slate-100"
      >
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-xl p-8 text-center space-y-3 shadow-2xl">
          <h1 className="text-xl font-extrabold text-white">الموقع غير موجود</h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            تأكد من صحة الرابط الذي تم إرساله لك أو تواصل مباشرة مع الجهة المعنية.
          </p>
        </div>
      </main>
    );
  }

  const baseTheme = THEME_PALETTES[tenant.theme] || THEME_PALETTES['dark-luxury'];
  const customBg = tenant.backgroundColor?.trim() || '';
  const customBgIsDark = customBg ? isDarkHexColor(customBg) : baseTheme.isDark;
  const theme: VisualPalette = customBg
    ? customBgIsDark
      ? {
          isDark: true,
          pageBg: 'text-slate-100',
          navBg: 'border-white/10',
          sectionAltBg: 'bg-white/[0.03]',
          cardBg: 'bg-white/[0.06]',
          cardBorder: 'border-white/12',
          subCardBg: 'bg-black/25',
          headingText: 'text-white',
          bodyText: 'text-slate-200',
          mutedText: 'text-slate-300/80',
          inputBg: 'bg-black/30 border-white/15 text-white placeholder:text-slate-400',
          slotIdle: 'bg-black/25 border-white/15 text-slate-100 hover:border-white/40',
          slotBooked: 'bg-black/15 border-white/10 text-slate-500 line-through cursor-not-allowed',
          ctaText: isDarkHexColor(tenant.accentColor) ? 'text-white' : 'text-slate-950',
        }
      : {
          isDark: false,
          pageBg: 'text-slate-900',
          navBg: 'border-black/10',
          sectionAltBg: 'bg-black/[0.025]',
          cardBg: 'bg-white/90',
          cardBorder: 'border-black/10',
          subCardBg: 'bg-black/[0.04]',
          headingText: 'text-slate-950',
          bodyText: 'text-slate-700',
          mutedText: 'text-slate-600',
          inputBg: 'bg-white/95 border-black/15 text-slate-900 placeholder:text-slate-400',
          slotIdle: 'bg-white/90 border-black/10 text-slate-800 hover:border-black/30',
          slotBooked: 'bg-black/[0.04] border-black/10 text-slate-400 line-through cursor-not-allowed',
          ctaText: isDarkHexColor(tenant.accentColor) ? 'text-white' : 'text-slate-950',
        }
    : baseTheme;
  const templateId: WebsiteTemplate = tenant.templateId || 'corporate-store';
  const isSubscriptionActive = isTenantActiveForBooking(tenant);
  const bookingChannel = tenant.permissions?.bookingChannel || 'none';
  const hasBooking = bookingChannel !== 'none';
  const allowGallery = tenant.permissions?.allowGallery ?? true;
  const allowVisitTypes = tenant.permissions?.allowVisitTypes ?? false;
  const isSchedulePaused = Boolean(tenant.schedule.paused);

  const activeReviews = (tenant.reviews || []).filter((r) => r.active);
  const canShowReviews = Boolean(
    tenant.permissions?.allowReviews && tenant.reviewsEnabled && activeReviews.length > 0
  );
  const activeStaff = (tenant.staffMembers || []).filter((m) => m.active);
  const canShowStaff = Boolean(
    tenant.permissions?.allowStaffBooking && tenant.staffBookingEnabled && activeStaff.length > 0
  );
  const activeCatalogItems = (tenant.catalogItems || []).filter((c) => c.active);
  const canShowCatalog = Boolean(
    tenant.permissions?.allowMenuCatalog &&
      tenant.menuCatalogEnabled &&
      activeCatalogItems.length > 0
  );
  const catalogCategories = Array.from(new Set(activeCatalogItems.map((c) => c.category)));
  const filteredCatalogItems =
    catalogCategory === 'all'
      ? activeCatalogItems
      : activeCatalogItems.filter((c) => c.category === catalogCategory);

  const activeOffers = (tenant.offers || []).filter((o) => o.active);
  const activeFaqs = (tenant.faqs || []).filter((f) => f.active);
  const canShowOffers = Boolean(
    tenant.permissions?.allowOffersFaq && tenant.offersFaqEnabled && activeOffers.length > 0
  );
  const canShowFaqs = Boolean(
    tenant.permissions?.allowOffersFaq && tenant.offersFaqEnabled && activeFaqs.length > 0
  );

  const selectedStaff = canShowStaff
    ? activeStaff.find((m) => m.id === selectedStaffId)
    : undefined;
  const avgRating =
    activeReviews.length > 0
      ? (
          activeReviews.reduce((acc, r) => acc + r.rating, 0) / activeReviews.length
        ).toFixed(1)
      : '5.0';

  const displayName =
    effectiveLang === 'tr' && tenant.nameTR?.trim()
      ? tenant.nameTR
      : effectiveLang === 'en' && tenant.nameEN?.trim()
      ? tenant.nameEN
      : tenant.name;
  const displayCategory =
    effectiveLang === 'tr'
      ? CATEGORY_TR_MAP[tenant.category] || tenant.category
      : effectiveLang === 'en'
      ? CATEGORY_EN_MAP[tenant.category] || tenant.category
      : tenant.category;
  const displayDescription =
    effectiveLang === 'tr' && tenant.descriptionTR?.trim()
      ? tenant.descriptionTR
      : effectiveLang === 'en' && tenant.descriptionEN?.trim()
      ? tenant.descriptionEN
      : tenant.description;
  const displayTagline =
    effectiveLang === 'tr' && tenant.taglineTR?.trim()
      ? tenant.taglineTR
      : effectiveLang === 'en' && tenant.taglineEN?.trim()
      ? tenant.taglineEN
      : effectiveLang !== 'ar'
      ? displayDescription
      : tenant.tagline || tenant.description;

  const tCopy = getTemplateCopy(templateId, hasBooking, effectiveLang);
  const socialEntries = buildSocialEntries(tenant, effectiveLang);
  const galleryItems = allowGallery ? tenant.gallery || [] : [];
  const activeServices = tenant.services.filter((s) => s.active);
  const selectedService = activeServices.find((s) => s.id === selectedServiceId);

  const baseSlots = generateTimeSlotsForDate(tenant, selectedDate, state.bookings);
  const effectiveSlotDuration = Math.max(
    15,
    selectedService?.duration || tenant.schedule.slotIntervalMinutes || 30
  );
  const localDayIntervals: SlotLockEntry[] = state.bookings
    .filter((b) => {
      if (b.tenantId !== tenant.id || b.date !== selectedDate || b.status === 'cancelled') return false;
      if (selectedStaff?.id && b.staffMemberId && b.staffMemberId !== selectedStaff.id) return false;
      return true;
    })
    .map((b) => {
      const sMin = parseTimeToMinutes(b.time) ?? 0;
      return {
        bookingId: b.id,
        startMin: sMin,
        endMin: sMin + Math.max(15, b.serviceDuration || 30),
        status: b.status,
      };
    });
  const combinedDayLocks: SlotLockEntry[] = [...cloudSlotLocks, ...localDayIntervals];
  const slots = baseSlots.map((slot) => {
    const startMin = parseTimeToMinutes(slot.time);
    const overlapsLock =
      startMin !== null &&
      Boolean(hasTimeIntervalOverlap(combinedDayLocks, startMin, startMin + effectiveSlotDuration));
    return {
      ...slot,
      booked: slot.booked || overlapsLock,
    };
  });
  const availableSlots = slots.filter((s) => !s.booked);
  const morningSlots = slots.filter((s) => Number(s.time.split(':')[0]) < 12);
  const eveningSlots = slots.filter((s) => Number(s.time.split(':')[0]) >= 12);

  const formatVisitType = (v: VisitType) =>
    effectiveLang === 'tr'
      ? VISIT_TYPE_LABELS_TR[v]
      : effectiveLang === 'en'
      ? VISIT_TYPE_LABELS_EN[v]
      : VISIT_TYPE_LABELS[v];

  // 2. Suspended / Expired Auto-Lock Screen with Elegant Visitor View & Quick Owner Renewal Entry
  if (!isSubscriptionActive) {
    const effSub = getEffectiveSubscriptionState(tenant);
    const isExpiredTrialOrSub = effSub === 'expired';

    return (
      <div
        dir={isLTR ? 'ltr' : 'rtl'}
        style={{
          ...(customBg ? { backgroundColor: customBg } : {}),
          fontFamily: resolveSiteFontStack(tenant.fontFamily),
        }}
        className={`min-h-screen ${theme.pageBg} flex items-center justify-center p-6`}
      >
        <div
          className={`max-w-lg w-full ${theme.cardBg} border ${theme.cardBorder} rounded-2xl overflow-hidden shadow-2xl`}
        >
          <div className="h-1.5 w-full" style={{ backgroundColor: tenant.accentColor }} />
          <div className="p-7 sm:p-8 text-center space-y-5">
            <div
              className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center ${theme.ctaText} font-extrabold text-xl shadow-lg`}
              style={{ backgroundColor: tenant.accentColor }}
            >
              {tenant.logoInitials}
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[11px] font-bold">
                <PauseCircle className="w-3.5 h-3.5" />
                <span>
                  {isExpiredTrialOrSub
                    ? tr(
                        'تحديث الموقع وتجديد الباقة',
                        'Web Sitesi Güncelleniyor',
                        'Site Maintenance & Renewal'
                      )
                    : tr(
                        'متوقف مؤقتاً',
                        'Geçici Olarak Duraklatıldı',
                        'Temporarily Paused'
                      )}
                </span>
              </div>

              <h1 className={`text-xl sm:text-2xl font-extrabold ${theme.headingText}`}>
                {displayName}
              </h1>
              <p className={`text-xs ${theme.mutedText}`}>
                {displayCategory} · {tenant.city}
              </p>

              <p className={`text-xs sm:text-sm leading-relaxed pt-1 ${theme.bodyText}`}>
                {isExpiredTrialOrSub
                  ? tr(
                      'الموقع قيد التحديث وتجديد الباقة حالياً ليعود للعمل بأفضل صورة. يمكنكم التواصل معنا مباشرة عبر الواتساب أو الهاتف.',
                      'Web sitemiz şu anda güncellenmekte ve paketi yenilenmektedir. Bize WhatsApp veya telefon üzerinden doğrudan ulaşabilirsiniz.',
                      'Our website is currently undergoing a plan renewal update. You can reach us directly via WhatsApp or phone.'
                    )
                  : tr(
                      'نعتذر منكم، الموقع الإلكتروني متوقف مؤقتاً حالياً. يمكنكم التواصل مباشرة عبر الهاتف أو الواتساب.',
                      'Özür dileriz, web sitemiz şu anda geçici olarak kapalıdır. Bize telefon veya WhatsApp üzerinden ulaşabilirsiniz.',
                      'Sorry, our website is currently paused. You can reach us directly by phone or WhatsApp.'
                    )}
              </p>
            </div>

            {(tenant.whatsapp || tenant.phone) && (
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                {tenant.whatsapp && (
                  <a
                    href={`https://wa.me/${tenant.whatsapp.replace(/[^0-9]/g, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`flex-1 py-3 px-4 rounded-xl ${theme.ctaText} text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2`}
                    style={{ backgroundColor: tenant.accentColor }}
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{tr('التواصل عبر واتساب', 'WhatsApp ile İletişim', 'Contact via WhatsApp')}</span>
                  </a>
                )}
                {tenant.phone && (
                  <a
                    href={`tel:${tenant.phone}`}
                    className={`sm:w-auto py-3 px-4 rounded-xl border ${theme.cardBorder} ${theme.headingText} text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2`}
                  >
                    <Phone className="w-4 h-4" />
                    <span dir="ltr" className="font-mono-num">{tenant.phone}</span>
                  </a>
                )}
              </div>
            )}

            {!isPreview && (
              <div className={`pt-4 border-t ${theme.cardBorder} flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs`}>
                <span className={theme.mutedText}>
                  {tr(
                    'هل أنت صاحب الموقع؟',
                    'Site sahibi misiniz?',
                    'Are you the site owner?'
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => navigateTo('/dashboard?tab=subscription')}
                  className="px-4 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-400 font-extrabold inline-flex items-center gap-1.5 transition-colors"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>
                    {tr(
                      'دخول سريع لتجديد الباقة',
                      'Paketi Yenilemek İçin Giriş Yap',
                      'Owner Login to Renew Plan'
                    )}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const jumpToBooking = (serviceId?: string) => {
    if (serviceId) {
      setSelectedServiceId(serviceId);
      setReceipt(null);
      setSelectedTime('');
      setBookingStep('day');
    } else {
      setReceipt(null);
      setBookingStep(activeServices.length > 0 ? 'service' : 'day');
    }
    bookingSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const buildWhatsappBookingUrl = (params: {
    referenceCode?: string;
    serviceTitle: string;
    staffName?: string;
    date: string;
    time: string;
    name: string;
    phone: string;
    notesText: string;
    vType?: VisitType;
  }) => {
    const lines =
      effectiveLang === 'tr'
        ? [
            `Merhaba ${displayName}, randevu oluşturmak istiyorum:`,
            params.referenceCode ? `Referans Kodu: ${params.referenceCode}` : '',
            `Hizmet: ${params.serviceTitle}`,
            params.staffName ? `Uzman / Personel: ${params.staffName}` : '',
            params.vType ? `Görüşme Türü: ${VISIT_TYPE_LABELS_TR[params.vType]}` : '',
            `Tarih: ${params.date}`,
            `Saat: ${formatTimeByLang(params.time, 'tr')}`,
            `Ad Soyad: ${params.name}`,
            `Telefon: ${params.phone}`,
            params.notesText ? `Notlar: ${params.notesText}` : '',
          ].filter(Boolean)
        : effectiveLang === 'en'
        ? [
            `Hello ${displayName}, I would like to book an appointment:`,
            params.referenceCode ? `Reference Code: ${params.referenceCode}` : '',
            `Service: ${params.serviceTitle}`,
            params.staffName ? `Specialist: ${params.staffName}` : '',
            params.vType ? `Visit Type: ${VISIT_TYPE_LABELS_EN[params.vType]}` : '',
            `Date: ${params.date}`,
            `Time: ${formatTimeByLang(params.time, 'en')}`,
            `Name: ${params.name}`,
            `Phone: ${params.phone}`,
            params.notesText ? `Notes: ${params.notesText}` : '',
          ].filter(Boolean)
        : [
            `مرحباً ${tenant.name}، أرغب بحجز موعد:`,
            params.referenceCode ? `رقم المرجع: ${params.referenceCode}` : '',
            `الخدمة: ${params.serviceTitle}`,
            params.staffName ? `المختص: ${params.staffName}` : '',
            params.vType ? `نوع الزيارة: ${VISIT_TYPE_LABELS[params.vType]}` : '',
            `اليوم والتاريخ: ${params.date}`,
            `الساعة: ${formatTimeByLang(params.time, 'ar')}`,
            `الاسم: ${params.name}`,
            `رقم الجوال: ${params.phone}`,
            params.notesText ? `ملاحظات: ${params.notesText}` : '',
          ].filter(Boolean);
    return `https://wa.me/${tenant.whatsapp}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingBooking) return;
    setErrorMsg('');

    if (isSchedulePaused) {
      setErrorMsg(
        tr(
          'الحجوزات متوقفة مؤقتاً حالياً. يرجى التواصل عبر واتساب.',
          'Randevular şu anda geçici olarak duraklatılmıştır. Lütfen WhatsApp üzerinden ulaşın.',
          'Appointments are currently paused. Please reach out via WhatsApp.'
        )
      );
      return;
    }
    if (!selectedDate || !selectedTime) {
      setErrorMsg(
        tr(
          'يرجى اختيار اليوم والساعة المتاحة.',
          'Lütfen uygun bir gün ve saat seçin.',
          'Please select an available day and time.'
        )
      );
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      setErrorMsg(
        tr(
          'يرجى إدخال الاسم ورقم الجوال.',
          'Lütfen adınızı ve telefon numaranızı girin.',
          'Please enter your full name and phone number.'
        )
      );
      return;
    }

    const effectiveTitle = selectedService?.title || tr('حجز موعد', 'Randevu', 'Appointment');
    const effectiveDuration = Math.max(
      15,
      selectedService?.duration || tenant.schedule.slotIntervalMinutes || 30
    );
    const effectivePriceTRY = selectedService?.priceTRY || 0;
    const effectivePriceUSD = selectedService?.priceUSD || 0;

    if (bookingChannel === 'whatsapp') {
      const waUrl = buildWhatsappBookingUrl({
        serviceTitle: effectiveTitle,
        staffName: selectedStaff?.name,
        date: selectedDate,
        time: selectedTime,
        name: customerName.trim(),
        phone: customerPhone.trim(),
        notesText: notes.trim(),
        vType: allowVisitTypes ? visitType : undefined,
      });

      const draftReceipt = buildPublicReceiptSnapshot(
        'whatsapp-draft',
        {
          id: `wa-${Date.now()}`,
          referenceCode: `WA-${Math.floor(1000 + Math.random() * 9000)}`,
          tenantId: tenant.id,
          serviceId: selectedService?.id || 'general',
          serviceTitle: effectiveTitle,
          serviceDuration: effectiveDuration,
          staffMemberId: selectedStaff?.id,
          staffMemberName: selectedStaff?.name,
          visitType: allowVisitTypes ? visitType : undefined,
          priceTRY: effectivePriceTRY,
          priceUSD: effectivePriceUSD,
          date: selectedDate,
          time: selectedTime,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          notes: notes.trim(),
          status: 'pending',
          createdAt: today,
        },
        tenant
      );

      // WhatsApp sharing is strictly optional via the button on the invoice card (never auto-sent)
      setReceipt({
        mode: 'whatsapp',
        publicReceipt: draftReceipt,
        whatsappUrl: waUrl,
      });
      return;
    }

    // Preview / synthetic preset mode stays strictly local so demo templates never touch cloud DB
    if (isPreview || isSyntheticPresetTenant) {
      const res = createBookingRecord(state, {
        tenantId: tenant.id,
        serviceId: selectedService?.id,
        staffMemberId: selectedStaff?.id,
        staffMemberName: selectedStaff?.name,
        date: selectedDate,
        time: selectedTime,
        customerName,
        customerPhone,
        notes,
        visitType: allowVisitTypes ? visitType : undefined,
        status: 'pending',
      });

      if (!res.ok) {
        setErrorMsg(res.error);
        setSelectedTime('');
        return;
      }

      onUpdateState(res.state);
      const waUrl = buildWhatsappBookingUrl({
        referenceCode: res.booking.referenceCode,
        serviceTitle: res.booking.serviceTitle,
        staffName: res.booking.staffMemberName,
        date: res.booking.date,
        time: res.booking.time,
        name: res.booking.customerName,
        phone: res.booking.customerPhone,
        notesText: res.booking.notes,
        vType: res.booking.visitType,
      });

      setReceipt({
        mode: 'platform',
        publicReceipt: buildPublicReceiptSnapshot('preview-only', res.booking, tenant),
        whatsappUrl: waUrl,
      });
      return;
    }

    if (captchaConfig.enabled && !captchaConfig.siteKeyConfigured) {
      setErrorMsg(
        tr(
          'التحقق الأمني للحجز الإلكتروني غير مكتمل الإعداد على الخادم حالياً. يرجى التواصل مع إدارة المنصة.',
          'Güvenlik doğrulaması şu anda sunucuda yapılandırılmamış. Lütfen platform yöneticisiyle iletişime geçin.',
          'Booking security verification is not yet configured on the server. Please contact support.'
        )
      );
      return;
    }

    if (captchaConfig.enabled && captchaConfig.siteKeyConfigured && !captchaToken) {
      setErrorMsg(
        tr(
          'يرجى إكمال التحقق الأمني قبل إرسال طلب الحجز.',
          'Lütfen randevu talebinizi göndermeden önce güvenlik doğrulamasını tamamlayın.',
          'Please complete the security verification before submitting your booking.'
        )
      );
      return;
    }

    // REAL CLOUD BOOKING: Submit strictly via trusted server endpoint POST /api/bookings BEFORE showing confirmation!
    setSubmittingBooking(true);
    try {
      const cloudRes = await submitOnlineBookingViaServer({
        tenantId: tenant.id,
        serviceId: selectedService?.id,
        staffMemberId: selectedStaff?.id,
        visitType: allowVisitTypes ? visitType : undefined,
        date: selectedDate,
        time: selectedTime,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        notes: notes.trim(),
        honeypot: bookingHoneypot,
        formLoadedAt: formLoadedAtRef.current,
        captchaToken: captchaToken || undefined,
      });

      if (!cloudRes.ok) {
        setErrorMsg(cloudRes.error);
        if (captchaConfig.enabled) {
          setCaptchaToken('');
          setCaptchaResetKey((k) => k + 1);
        }
        if (cloudRes.code === 'SLOT_CONFLICT' || cloudRes.code === 'SCHEDULE_CLOSED') {
          setSelectedTime('');
          const refreshedLocks = await fetchDailySlotLocks(
            tenant.id,
            selectedDate,
            selectedStaff?.id
          );
          setCloudSlotLocks(refreshedLocks);
        }
        return;
      }

      // Cloud save succeeded — update local cache without triggering a duplicate write
      const alreadyExists = state.bookings.some((b) => b.id === cloudRes.booking.id);
      if (!alreadyExists) {
        onUpdateState({
          ...state,
          bookings: [cloudRes.booking, ...state.bookings],
        });
      }

      const bookedStart = parseTimeToMinutes(cloudRes.booking.time);
      if (bookedStart !== null) {
        setCloudSlotLocks((prev) => [
          ...prev,
          {
            bookingId: cloudRes.booking.id,
            startMin: bookedStart,
            endMin: bookedStart + Math.max(15, cloudRes.booking.serviceDuration || 30),
            status: cloudRes.booking.status,
          },
        ]);
      }

      const waUrl = buildWhatsappBookingUrl({
        referenceCode: cloudRes.booking.referenceCode,
        serviceTitle: cloudRes.booking.serviceTitle,
        staffName: cloudRes.booking.staffMemberName,
        date: cloudRes.booking.date,
        time: cloudRes.booking.time,
        name: cloudRes.booking.customerName,
        phone: cloudRes.booking.customerPhone,
        notesText: cloudRes.booking.notes,
        vType: cloudRes.booking.visitType,
      });

      setReceipt({
        mode: 'platform',
        publicReceipt: cloudRes.receipt,
        receiptUrl: cloudRes.receipt.token ? buildReceiptUrl(cloudRes.receipt.token) : undefined,
        whatsappUrl: waUrl,
      });

      // Notify same-browser owner tab only for brand-new bookings (server already dispatches SSE + Web Push)
      if (!cloudRes.deduplicated) {
        void notifyBookingCreated({
          booking: cloudRes.booking,
          tenant,
        });
      }
    } finally {
      setSubmittingBooking(false);
    }
  };

  const activeWeekdaysList =
    effectiveLang === 'tr'
      ? TURKISH_WEEKDAYS
      : effectiveLang === 'en'
      ? ENGLISH_WEEKDAYS
      : ARABIC_WEEKDAYS;
  const workingDaysText = activeWeekdaysList
    .filter((d) => tenant.schedule.workingDays.includes(d.index))
    .map((d) => d.label)
    .join(isLTR ? ', ' : '، ');

  const generalWhatsappHref = tenant.whatsapp
    ? `https://wa.me/${tenant.whatsapp}?text=${encodeURIComponent(
        tr(
          `مرحباً ${tenant.name}، تواصلت معكم عبر موقعكم الإلكتروني.`,
          `Merhaba ${displayName}, web siteniz üzerinden sizinle iletişime geçiyorum.`,
          `Hello ${displayName}, I am reaching out from your website.`
        )
      )}`
    : undefined;

  const isSplitHero =
    templateId === 'medical-clinic' ||
    templateId === 'corporate-store' ||
    templateId === 'consulting-law' ||
    templateId === 'education-academy';
  const ForwardArrow = isLTR ? ArrowRight : ArrowLeft;
  const BackArrow = isLTR ? ArrowLeft : ArrowRight;

  const renderSlotGroup = (
    title: string,
    icon: React.ReactNode,
    groupSlots: { time: string; booked: boolean; blockedByOwner: boolean }[]
  ) => {
    if (groupSlots.length === 0) return null;
    return (
      <div className="space-y-2.5">
        <div className={`flex items-center gap-2 text-xs font-bold ${theme.mutedText}`}>
          {icon}
          <span>{title}</span>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
          {groupSlots.map((slot) => {
            const active = selectedTime === slot.time;
            return (
              <button
                key={slot.time}
                type="button"
                disabled={slot.booked}
                onClick={() => {
                  setSelectedTime(slot.time);
                  setErrorMsg('');
                  setBookingStep('details');
                }}
                className={`py-3 px-2 rounded-xl border text-xs font-mono-num font-bold transition-all text-center ${
                  slot.booked
                    ? theme.slotBooked
                    : active
                    ? `${theme.ctaText} border-transparent shadow-md scale-[1.02]`
                    : theme.slotIdle
                }`}
                style={
                  active && !slot.booked ? { backgroundColor: tenant.accentColor } : undefined
                }
              >
                <span className="block">{formatTimeByLang(slot.time, effectiveLang)}</span>
                {slot.blockedByOwner && (
                  <span className="block text-[9px] no-underline opacity-80 mt-0.5">
                    {tr('موقوف', 'Kapalı', 'Closed')}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const isBioView =
    !isPreview &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('view') === 'bio';

  const currentPageUrl =
    tenant.customDomain
      ? `https://${tenant.customDomain}`
      : typeof window !== 'undefined'
      ? `${window.location.origin}/booking-view/?slug=${encodeURIComponent(tenant.slug)}`
      : '';

  const promoBannerActive = isPromoBannerActive(tenant) && !bannerDismissed;
  const promoBannerHref = sanitizePromoBannerUrl(tenant.promoBannerLink);
  const promoBannerBg = /^#[0-9a-fA-F]{6}$/.test(tenant.promoBannerBg || '')
    ? tenant.promoBannerBg!
    : tenant.accentColor || '#ff6c4c';
  const promoBannerTextColor = isDarkHexColor(promoBannerBg) ? '#ffffff' : '#0f172a';

  const promoBannerElement = promoBannerActive ? (
    <div
      dir={isLTR ? 'ltr' : 'rtl'}
      style={{ backgroundColor: promoBannerBg, color: promoBannerTextColor }}
      className="relative z-50 px-9 sm:px-10 py-2 text-center text-xs sm:text-[13px] font-bold flex items-center justify-center gap-2 shrink-0"
    >
      {promoBannerHref ? (
        <a
          href={promoBannerHref}
          target={/^https?:\/\//i.test(promoBannerHref) ? '_blank' : undefined}
          rel={/^https?:\/\//i.test(promoBannerHref) ? 'noopener noreferrer' : undefined}
          className="hover:underline underline-offset-2 inline-flex items-center gap-1.5"
        >
          <span>{tenant.promoBannerText}</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-85" />
        </a>
      ) : (
        <span>{tenant.promoBannerText}</span>
      )}
      <button
        type="button"
        onClick={() => setBannerDismissed(true)}
        aria-label={tr('إخفاء الشريط', 'Şeridi kapat', 'Dismiss banner')}
        className={`absolute top-1/2 -translate-y-1/2 ${
          isLTR ? 'right-2.5' : 'left-2.5'
        } p-1 rounded-full hover:bg-black/15 transition-colors`}
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  ) : null;

  if (isBioView) {
    return <TenantBioCard tenant={tenant} />;
  }

  const mobileQuickBookingNode = hasBooking ? (
    <MobileQuickBookingBar
      tenant={tenant}
      theme={theme}
      customBg={customBg}
      lang={effectiveLang}
      isLTR={isLTR}
      isCustomHtml={hasCustomHtmlDoc}
      isPreview={isPreview}
      bookingChannel={bookingChannel}
      isSchedulePaused={isSchedulePaused}
      bookingStep={bookingStep}
      onChangeBookingStep={setBookingStep}
      activeServices={activeServices}
      selectedServiceId={selectedServiceId}
      onSelectService={(id) => {
        setSelectedServiceId(id);
        setReceipt(null);
      }}
      canShowStaff={canShowStaff}
      activeStaff={activeStaff}
      selectedStaffId={selectedStaffId}
      onSelectStaff={setSelectedStaffId}
      allowVisitTypes={allowVisitTypes}
      visitType={visitType}
      onSelectVisitType={setVisitType}
      formatVisitType={formatVisitType}
      upcomingDays={upcomingDays}
      selectedDate={selectedDate}
      onSelectDate={setSelectedDate}
      slots={slots}
      selectedTime={selectedTime}
      onSelectTime={setSelectedTime}
      customerName={customerName}
      onChangeCustomerName={setCustomerName}
      customerPhone={customerPhone}
      onChangeCustomerPhone={setCustomerPhone}
      notes={notes}
      onChangeNotes={setNotes}
      errorMsg={errorMsg}
      onClearError={() => setErrorMsg('')}
      onSubmit={handleBookingSubmit}
      receipt={receipt}
      onResetReceipt={() => {
        setReceipt(null);
        setSelectedTime('');
        setCustomerName('');
        setCustomerPhone('');
        setNotes('');
        setBookingStep(activeServices.length > 0 ? 'service' : 'day');
      }}
      fmtPrice={fmtPrice}
      generalWhatsappHref={generalWhatsappHref}
      captchaConfig={captchaConfig}
      captchaToken={captchaToken}
      captchaResetKey={captchaResetKey}
      onCaptchaChange={setCaptchaToken}
      submittingBooking={submittingBooking}
      isSyntheticPreset={isSyntheticPresetTenant}
    />
  ) : null;

  if (tenant.useCustomHtml && tenant.customHtml && tenant.customHtml.trim().length > 0) {
    const canRenderCustomIframe = customAssetsReady || forceCustomHtmlMount;
    const safeHtml = canRenderCustomIframe
      ? normalizeCustomHtmlDocument(tenant.customHtml, tenant.fontFamily)
      : '';
    return (
      <main
        id="main-content"
        className={`relative w-full min-h-[100dvh] overflow-x-clip bg-slate-950 flex flex-col ${
          hasBooking ? 'pb-[60px] md:pb-0' : ''
        }`}
      >
        {promoBannerElement}
        {canRenderCustomIframe ? (
          <iframe
            ref={customHtmlIframeRef}
            key={`live-custom-html-${tenant.id}-${customAssetsReady ? 'ready' : 'fallback'}-${tenant.fontFamily || 'default'}`}
            title={displayName}
            srcDoc={safeHtml}
            sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
            className="w-full flex-1 min-h-screen border-0 bg-slate-950 block"
          />
        ) : (
          <div className="flex-1 min-h-screen flex flex-col items-center justify-center gap-3 px-6 text-center bg-slate-950 text-slate-300">
            <div
              className="w-10 h-10 rounded-full border-2 border-slate-700 border-t-amber-400 animate-spin"
              style={tenant.accentColor ? { borderTopColor: tenant.accentColor } : undefined}
            />
            <p className="text-xs font-bold tracking-wide text-slate-400">
              {tr('جاري تجهيز الموقع والصور...', 'Sayfa ve görseller hazırlanıyor...', 'Loading website & media...')}
            </p>
          </div>
        )}
        {!isPreview &&
          Boolean(tenant.whatsapp && tenant.whatsapp.trim().length > 0) &&
          !tenant.customHtml.includes('darnokhba-design-v') && (
            <div className={hasBooking ? 'hidden md:block' : ''}>
              <SmartWhatsAppWidget tenant={tenant} pageUrl={currentPageUrl} />
            </div>
          )}
        {mobileQuickBookingNode}
      </main>
    );
  }

  return (
    <div
      dir={isLTR ? 'ltr' : 'rtl'}
      style={{
        ...(customBg ? { backgroundColor: customBg } : {}),
        fontFamily: resolveSiteFontStack(tenant.fontFamily),
      }}
      className={`min-h-[100dvh] overflow-x-clip ${theme.pageBg} flex flex-col ${
        hasBooking ? 'pb-[60px] md:pb-0' : ''
      }`}
    >
      {promoBannerElement}
      {/* 1. STANDALONE BRAND NAVIGATION BAR (100% Subscriber's Own Website) */}
      <header
        style={customBg ? { backgroundColor: hexToRgba(customBg, 0.9) } : undefined}
        className={`sticky top-0 z-40 border-b backdrop-blur-md ${theme.navBg}`}
      >
        <div className="max-w-6xl mx-auto px-3 sm:px-5 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <a href="#top" className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 md:flex-initial">
            <div
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center font-extrabold text-xs sm:text-sm ${theme.ctaText} shrink-0`}
              style={{ backgroundColor: tenant.accentColor }}
            >
              {tenant.logoInitials}
            </div>
            <div className="min-w-0">
              <p className={`text-xs sm:text-sm font-extrabold truncate ${theme.headingText}`}>
                {displayName}
              </p>
              <p className={`text-[10px] sm:text-[11px] truncate ${theme.mutedText}`}>{displayCategory}</p>
            </div>
          </a>

          <nav className={`hidden md:flex items-center gap-6 text-xs font-bold ${theme.bodyText}`}>
            <a href="#about" className="hover:opacity-75 transition-opacity whitespace-nowrap">
              {tr('من نحن', 'Hakkımızda', 'About')}
            </a>
            <a href="#services" className="hover:opacity-75 transition-opacity whitespace-nowrap">
              {tCopy.navServices}
            </a>
            {canShowCatalog && (
              <a href="#catalog" className="hover:opacity-75 transition-opacity whitespace-nowrap">
                {tr('الكتالوج والمنتجات', 'Katalog & Ürünler', 'Catalog & Products')}
              </a>
            )}
            {canShowStaff && (
              <a href="#team" className="hover:opacity-75 transition-opacity whitespace-nowrap">
                {tr('فريق العمل', 'Ekibimiz', 'Our Team')}
              </a>
            )}
            {galleryItems.length > 0 && (
              <a href="#gallery" className="hover:opacity-75 transition-opacity whitespace-nowrap">
                {tr('معرض الأعمال', 'Galeri', 'Gallery')}
              </a>
            )}
            {canShowReviews && (
              <a href="#reviews" className="hover:opacity-75 transition-opacity whitespace-nowrap">
                {tr('آراء العملاء', 'Yorumlar', 'Reviews')}
              </a>
            )}
            {canShowFaqs && (
              <a href="#faq" className="hover:opacity-75 transition-opacity whitespace-nowrap">
                {tr('الأسئلة الشائعة', 'SSS', 'FAQ')}
              </a>
            )}
            {hasBooking && (
              <a href="#booking" className="hover:opacity-75 transition-opacity whitespace-nowrap">
                {tr('حجز موعد', 'Randevu', 'Booking')}
              </a>
            )}
            <a href="#contact" className="hover:opacity-75 transition-opacity whitespace-nowrap">
              {tr('تواصل معنا', 'İletişim', 'Contact')}
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Compact Closed Language Switcher (AR / TR / EN) */}
            {canShowMultiLang && (
              <LanguageDropdown
                value={effectiveLang}
                onChange={handleSelectLang}
                variant={theme.isDark ? 'dark' : 'light'}
                ariaLabel={tr('اللغة', 'Dil', 'Language')}
              />
            )}

            {hasBooking ? (
              <button
                type="button"
                onClick={() => jumpToBooking()}
                className={`px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-extrabold ${theme.ctaText} inline-flex items-center gap-1 sm:gap-1.5 shadow-sm whitespace-nowrap`}
                style={{ backgroundColor: tenant.accentColor }}
              >
                {bookingChannel === 'whatsapp' ? (
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{tr('احجز موعدك', 'Randevu Al', 'Book Now')}</span>
              </button>
            ) : generalWhatsappHref ? (
              <a
                href={generalWhatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className={`px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-extrabold ${theme.ctaText} inline-flex items-center gap-1 sm:gap-1.5 shadow-sm whitespace-nowrap`}
                style={{ backgroundColor: tenant.accentColor }}
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{tr('تواصل واتساب', 'WhatsApp', 'WhatsApp')}</span>
              </a>
            ) : null}
          </div>
        </div>
      </header>

      {/* 2. TEMPLATE-TAILORED WEBSITE HERO (Distinct Layout, Motion & Atmosphere per Template) */}
      <section id="top" className={`border-b ${theme.cardBorder}`}>
        {templateId === 'executive-advisory' ? (
          /* SIGNATURE 1: Executive Advisory — Obsidian Editorial Centered Hero + Kinetic Pillars Marquee */
          <div className="relative overflow-hidden bg-[#09090B] text-white">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-80 opacity-40"
              style={{
                background:
                  'radial-gradient(ellipse 65% 55% at 50% 0%, rgba(226,232,240,0.18), transparent 72%)',
              }}
            />
            <div className="relative z-10 max-w-5xl mx-auto px-5 pt-16 pb-12 sm:pt-24 sm:pb-16 text-center space-y-6">
              <p
                className="tpl-fade-up text-xs font-bold tracking-[0.2em] uppercase"
                style={{ color: tenant.accentColor }}
              >
                {displayCategory} · {tenant.city}
              </p>
              <h1
                className="tpl-fade-up-1 font-extrabold tracking-tight leading-[1.12] text-white mx-auto max-w-4xl"
                style={{ fontSize: 'clamp(2.1rem, 4.6vw, 3.75rem)', textWrap: 'balance' }}
              >
                {displayName}
              </h1>
              <p className="tpl-fade-up-2 text-sm sm:text-lg text-slate-300 leading-relaxed max-w-2xl mx-auto">
                {displayTagline}
              </p>
              <div className="tpl-fade-up-2 flex flex-wrap items-center justify-center gap-3 pt-2">
                {hasBooking ? (
                  <button
                    type="button"
                    onClick={() => jumpToBooking()}
                    className="px-7 py-3.5 rounded-lg text-sm font-extrabold bg-white text-slate-950 hover:bg-slate-200 inline-flex items-center gap-2 transition-colors shadow-xl"
                  >
                    <span>{tCopy.ctaPrimary}</span>
                    <ForwardArrow className="w-4 h-4" />
                  </button>
                ) : generalWhatsappHref ? (
                  <a
                    href={generalWhatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-7 py-3.5 rounded-lg text-sm font-extrabold bg-white text-slate-950 hover:bg-slate-200 inline-flex items-center gap-2 transition-colors shadow-xl"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{tCopy.ctaPrimary}</span>
                  </a>
                ) : null}
                <a
                  href="#services"
                  className="px-6 py-3.5 rounded-lg border border-white/20 hover:border-white/45 text-white text-sm font-bold transition-colors"
                >
                  {tCopy.navServices}
                </a>
              </div>

              <div className="pt-8">
                <div className="relative rounded-2xl overflow-hidden border border-white/10 aspect-[16/8] bg-slate-900 shadow-2xl">
                  <img
                    src={tenant.coverImage}
                    alt={displayName}
                    width={1200}
                    height={800}
                    fetchPriority="high"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover tpl-ken-burns"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/70 via-transparent to-transparent" />
                </div>
              </div>
            </div>

            {/* Kinetic Advisory Marquee Strip */}
            <div className="tpl-marquee-wrap border-t border-white/10 bg-white/[0.03] py-4 overflow-hidden">
              <div className={`${isLTR ? 'tpl-marquee-ltr' : 'tpl-marquee-rtl'} gap-10 text-xs font-bold tracking-wider uppercase text-slate-300`}>
                {[0, 1].map((dup) => (
                  <div key={dup} className="flex items-center gap-10 shrink-0 px-5">
                    <span>{tr('استراتيجية النمو المؤسسي', 'Kurumsal Büyüme Stratejisi', 'Corporate Growth Strategy')}</span>
                    <span className="opacity-35">◆</span>
                    <span>{tr('التحول الرقمي والتقني', 'Dijital Dönüşüm', 'Digital Transformation')}</span>
                    <span className="opacity-35">◆</span>
                    <span>{tr('الحوكمة وإعادة الهيكلة', 'Kurumsal Yönetişim', 'Governance & Restructuring')}</span>
                    <span className="opacity-35">◆</span>
                    <span>{tr('الاستشارات التنفيذية B2B', 'B2B Yönetici Danışmanlığı', 'Executive B2B Advisory')}</span>
                    <span className="opacity-35">◆</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : templateId === 'specialty-cafe' ? (
          /* SIGNATURE 2: Specialty Café — Warm Desert Editorial + Arched Frame & Floating Craft Card */
          <div className="relative overflow-hidden bg-[#FAF6F0] text-[#2C1810]">
            <div className="max-w-6xl mx-auto px-5 py-12 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-6 space-y-6">
                <p
                  className="tpl-fade-up text-xs font-extrabold tracking-[0.16em] uppercase"
                  style={{ color: tenant.accentColor }}
                >
                  {displayCategory} · {tenant.city}
                </p>
                <h1
                  className="tpl-fade-up-1 font-extrabold leading-[1.16] tracking-tight text-[#2C1810]"
                  style={{ fontSize: 'clamp(2.1rem, 4vw, 3.35rem)', textWrap: 'balance' }}
                >
                  {displayName}
                </h1>
                <p className="tpl-fade-up-2 text-sm sm:text-base leading-relaxed text-[#5C4033] max-w-xl">
                  {displayTagline}
                </p>

                <div className="tpl-fade-up-2 flex flex-wrap items-center gap-3 pt-1">
                  {hasBooking ? (
                    <button
                      type="button"
                      onClick={() => jumpToBooking()}
                      className="px-6 py-3.5 rounded-full text-sm font-extrabold text-white inline-flex items-center gap-2 shadow-lg transition-transform hover:-translate-y-0.5"
                      style={{ backgroundColor: tenant.accentColor }}
                    >
                      <span>{tCopy.ctaPrimary}</span>
                      <ForwardArrow className="w-4 h-4" />
                    </button>
                  ) : generalWhatsappHref ? (
                    <a
                      href={generalWhatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-6 py-3.5 rounded-full text-sm font-extrabold text-white inline-flex items-center gap-2 shadow-lg transition-transform hover:-translate-y-0.5"
                      style={{ backgroundColor: tenant.accentColor }}
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{tCopy.ctaPrimary}</span>
                    </a>
                  ) : null}
                  <a
                    href="#catalog"
                    className="px-6 py-3.5 rounded-full border border-[#2C1810]/20 hover:border-[#2C1810]/50 text-[#2C1810] text-sm font-bold transition-colors"
                  >
                    {tr('تصفح القائمة والمحمصة', 'Menü & Kavurma', 'Explore Menu')}
                  </a>
                </div>

                <div className="grid grid-cols-3 gap-4 pt-5 border-t border-[#2C1810]/15 text-xs">
                  <div>
                    <p className="font-extrabold text-base text-[#2C1810]">100%</p>
                    <p className="text-[#6B4F43]">{tr('بن مختص طازج', 'Taze Nitelikli Çekirdek', 'Single-Origin Beans')}</p>
                  </div>
                  <div>
                    <p className="font-extrabold text-base text-[#2C1810]">V60 · Chemex</p>
                    <p className="text-[#6B4F43]">{tr('تقطير يدوي احترافي', 'El Demleme', 'Hand-Brewed Craft')}</p>
                  </div>
                  <div>
                    <p className="font-extrabold text-base text-[#2C1810] font-mono-num">
                      {formatTimeByLang(tenant.schedule.startTime, effectiveLang)}
                    </p>
                    <p className="text-[#6B4F43]">{tr('تحميص وافتتاح يومي', 'Günlük Açılış', 'Roasted Daily')}</p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 flex justify-center">
                <div className="relative w-full max-w-md">
                  <div className="rounded-t-[170px] rounded-b-3xl overflow-hidden border-4 border-[#EFE5D8] shadow-2xl aspect-[4/4.5] bg-[#2C1810]">
                    <img
                      src={tenant.coverImage}
                      alt={displayName}
                      width={1200}
                      height={800}
                      fetchPriority="high"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover tpl-ken-burns"
                    />
                  </div>
                  <div className="tpl-float-gentle absolute -bottom-4 start-4 end-4 sm:start-6 sm:end-6 rounded-2xl bg-white/95 backdrop-blur-md border border-[#E6D7C3] p-4 shadow-xl flex items-center justify-between gap-3">
                    <div className="text-xs">
                      <p className="font-extrabold text-[#2C1810]">{tr('أجواء دافئة ومحمصة مختصة', 'Sıcak Atmosfer & Kavurma', 'Warm Artisanal Roastery')}</p>
                      <p className="text-[#6B4F43]">{tenant.city}</p>
                    </div>
                    <span
                      className="px-3 py-1 rounded-full text-[11px] font-extrabold text-white shrink-0"
                      style={{ backgroundColor: tenant.accentColor }}
                    >
                      {tr('مفتوح يومياً', 'Her Gün Açık', 'Open Daily')}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : templateId === 'pediatric-dental' ? (
          /* SIGNATURE 3: Pediatric Dental — Cheerful Pastel Playful Hero + Floating Kids Clinic Frame */
          <div className="relative overflow-hidden bg-gradient-to-br from-sky-50 via-white to-teal-50/70 text-slate-900">
            <div className="max-w-6xl mx-auto px-5 py-12 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-6 space-y-6">
                <div
                  className="tpl-fade-up inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-100/90 text-xs font-extrabold"
                  style={{ color: tenant.accentColor }}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{tr('بيئة مرحة بلا خوف للأطفال', 'Korkusuz ve Eğlenceli Çocuk Kliniği', 'Fear-Free Playful Pediatric Care')}</span>
                </div>

                <h1
                  className="tpl-fade-up-1 font-extrabold leading-[1.18] tracking-tight text-slate-900"
                  style={{ fontSize: 'clamp(2rem, 3.8vw, 3.15rem)', textWrap: 'balance' }}
                >
                  {displayName}
                </h1>

                <p className="tpl-fade-up-2 text-sm sm:text-base leading-relaxed text-slate-600 max-w-xl">
                  {displayTagline}
                </p>

                <div className="tpl-fade-up-2 flex flex-wrap items-center gap-3 pt-1">
                  {hasBooking ? (
                    <button
                      type="button"
                      onClick={() => jumpToBooking()}
                      className="px-6 py-3.5 rounded-2xl text-sm font-extrabold text-white inline-flex items-center gap-2 shadow-lg transition-transform hover:-translate-y-0.5"
                      style={{ backgroundColor: tenant.accentColor }}
                    >
                      <Calendar className="w-4 h-4" />
                      <span>{tCopy.ctaPrimary}</span>
                    </button>
                  ) : generalWhatsappHref ? (
                    <a
                      href={generalWhatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-6 py-3.5 rounded-2xl text-sm font-extrabold text-white inline-flex items-center gap-2 shadow-lg transition-transform hover:-translate-y-0.5"
                      style={{ backgroundColor: tenant.accentColor }}
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{tCopy.ctaPrimary}</span>
                    </a>
                  ) : null}
                  <a
                    href="#services"
                    className="px-5 py-3.5 rounded-2xl bg-white border border-sky-200 hover:border-sky-400 text-slate-800 text-sm font-bold transition-colors"
                  >
                    {tCopy.navServices}
                  </a>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-2">
                  {[
                    {
                      num: '+500',
                      label: tr('طفل وعائلة سعيدة', 'Mutlu Çocuk & Aile', 'Happy Families'),
                    },
                    {
                      num: '5.0 ★',
                      label: tr('تقييم الأهل بالعيادة', 'Veli Memnuniyeti', 'Parent Rating'),
                    },
                    {
                      num: '100%',
                      label: tr('أطباء أسنان أطفال', 'Uzman Pedodonti', 'Pediatric Specialists'),
                    },
                  ].map((stat, i) => (
                    <div
                      key={i}
                      className="rounded-2xl bg-white border border-sky-100 p-3.5 shadow-xs text-center"
                    >
                      <p className="text-base sm:text-lg font-extrabold font-mono-num" style={{ color: tenant.accentColor }}>
                        {stat.num}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-600 mt-0.5">{stat.label}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="tpl-float-gentle relative rounded-[2rem] overflow-hidden border-4 border-white shadow-2xl aspect-[4/3] bg-sky-100">
                  <img
                    src={tenant.coverImage}
                    alt={displayName}
                    width={1200}
                    height={800}
                    fetchPriority="high"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        ) : templateId === 'classic-motors' ? (
          /* SIGNATURE 4: Classic Motors — Cinematic Obsidian Showroom + Ken Burns + Bronze Shimmer Strip */
          <div className="relative bg-[#0B0D10] text-white overflow-hidden">
            <div className="relative min-h-[500px] sm:min-h-[580px] flex items-end overflow-hidden">
              <img
                src={tenant.coverImage}
                alt={displayName}
                width={1200}
                height={800}
                fetchPriority="high"
                decoding="async"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover tpl-ken-burns"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D10] via-[#0B0D10]/65 to-[#0B0D10]/20" />

              <div className="relative z-10 max-w-6xl w-full mx-auto px-5 py-14 sm:py-20 space-y-6">
                <div className="max-w-2xl space-y-4">
                  <div className="tpl-fade-up flex items-center gap-3">
                    <span
                      className="h-px w-10 inline-block"
                      style={{ backgroundColor: tenant.accentColor }}
                    />
                    <p
                      className="text-xs font-extrabold tracking-[0.2em] uppercase"
                      style={{ color: tenant.accentColor }}
                    >
                      {tr('معرض المقتنيات الكلاسيكية', 'Klasik Koleksiyon Galerisi', 'Heritage Collector Showroom')} · {tenant.city}
                    </p>
                  </div>
                  <h1
                    className="tpl-fade-up-1 font-extrabold leading-[1.12] tracking-tight"
                    style={{ fontSize: 'clamp(2.2rem, 4.5vw, 3.7rem)', textWrap: 'balance' }}
                  >
                    {displayName}
                  </h1>
                  <p className="tpl-fade-up-2 text-sm sm:text-base text-slate-200 leading-relaxed">
                    {displayTagline}
                  </p>
                </div>

                <div className="tpl-fade-up-2 flex flex-wrap items-center gap-3 pt-2">
                  {hasBooking ? (
                    <button
                      type="button"
                      onClick={() => jumpToBooking()}
                      className="tpl-shimmer-bar px-7 py-3.5 rounded-lg text-sm font-extrabold text-slate-950 inline-flex items-center gap-2 shadow-xl"
                      style={{ backgroundColor: tenant.accentColor }}
                    >
                      <span>{tCopy.ctaPrimary}</span>
                      <ForwardArrow className="w-4 h-4" />
                    </button>
                  ) : generalWhatsappHref ? (
                    <a
                      href={generalWhatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="tpl-shimmer-bar px-7 py-3.5 rounded-lg text-sm font-extrabold text-slate-950 inline-flex items-center gap-2 shadow-xl"
                      style={{ backgroundColor: tenant.accentColor }}
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{tCopy.ctaPrimary}</span>
                    </a>
                  ) : null}
                  <a
                    href="#catalog"
                    className="px-6 py-3.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/25 text-white text-sm font-bold backdrop-blur-xs transition-colors"
                  >
                    {tr('تصفح أسطول الصالة', 'Koleksiyonu İncele', 'Browse Showroom')}
                  </a>
                </div>
              </div>
            </div>

            <div className="border-t border-white/10 bg-[#111419]">
              <div className="max-w-6xl mx-auto px-5 py-4 grid sm:grid-cols-3 gap-4 text-xs">
                {[
                  {
                    title: tr('بيع وشراء سيارات نادرة', 'Nadir Klasik Alım & Satım', 'Buy & Sell Rare Classics'),
                    sub: tr('مقتنيات منتقاة بأرقام هيكل أصلية', 'Orijinal şasi belgeli araçlar', 'Curated matching-numbers icons'),
                  },
                  {
                    title: tr('توفير واستيراد حسب الطلب', 'Özel Sipariş & Tedarik', 'Global Collector Sourcing'),
                    sub: tr('نبحث لك عن الطراز النادر عالمياً', 'Dünya çapında araç tedariği', 'Worldwide private acquisition'),
                  },
                  {
                    title: tr('تقييم وفحص أصالة معتمد', 'Orijinallik & Ekspertiz', 'Certified Provenance Inspection'),
                    sub: tr('تقرير فني وتاريخي موثق لكل سيارة', 'Detaylı teknik ve tarih raporu', 'Full mechanical & historical dossier'),
                  },
                ].map((item, idx) => (
                  <div key={idx} className="flex items-start gap-3">
                    <span className="font-mono-num text-xs font-extrabold" style={{ color: tenant.accentColor }}>
                      0{idx + 1}
                    </span>
                    <div>
                      <p className="font-extrabold text-white">{item.title}</p>
                      <p className="text-slate-400 mt-0.5">{item.sub}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : templateId === 'wellness-product' ? (
          /* SIGNATURE 5: Wellness Product — Volcanic D2C Hero + Floating Product Stage + Lab Specs Marquee */
          <div className="relative overflow-hidden bg-[#0C0E12] text-white">
            <div
              className="pointer-events-none absolute inset-0 opacity-35"
              style={{
                background: `radial-gradient(circle at 72% 45%, ${hexToRgba(tenant.accentColor, 0.42)}, transparent 55%)`,
              }}
            />
            <div className="relative z-10 max-w-6xl mx-auto px-5 py-12 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-6 space-y-6">
                <p
                  className="tpl-fade-up text-xs font-extrabold tracking-[0.18em] uppercase"
                  style={{ color: tenant.accentColor }}
                >
                  {tr('نقاء مخبري 99.9% · بدون إضافات', '%99.9 Laboratuvar Saflığı · Katkısız', '99.9% Lab-Verified Purity · Zero Fillers')}
                </p>
                <h1
                  className="tpl-fade-up-1 font-extrabold leading-[1.12] tracking-tight text-white"
                  style={{ fontSize: 'clamp(2.15rem, 4.2vw, 3.5rem)', textWrap: 'balance' }}
                >
                  {displayName}
                </h1>
                <p className="tpl-fade-up-2 text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                  {displayTagline}
                </p>

                <div className="grid grid-cols-3 gap-3 pt-1">
                  {[
                    { val: '99.9%', lbl: tr('نقاء فائق', 'Saf Formül', 'Micronized Purity') },
                    { val: '60', lbl: tr('حصة بالعبوة', 'Porsiyon', 'Daily Servings') },
                    { val: '5g', lbl: tr('جرعة يومية', 'Günlük Doz', 'Optimal Dose') },
                  ].map((s, idx) => (
                    <div key={idx} className="rounded-xl bg-white/[0.04] border border-white/10 p-3.5">
                      <p className="text-xl font-extrabold font-mono-num" style={{ color: tenant.accentColor }}>
                        {s.val}
                      </p>
                      <p className="text-[11px] text-slate-300 mt-0.5">{s.lbl}</p>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {hasBooking ? (
                    <button
                      type="button"
                      onClick={() => jumpToBooking()}
                      className="tpl-shimmer-bar px-7 py-3.5 rounded-xl text-sm font-extrabold text-slate-950 inline-flex items-center gap-2 shadow-xl"
                      style={{ backgroundColor: tenant.accentColor }}
                    >
                      <span>{tCopy.ctaPrimary}</span>
                      <ForwardArrow className="w-4 h-4" />
                    </button>
                  ) : generalWhatsappHref ? (
                    <a
                      href={generalWhatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="tpl-shimmer-bar px-7 py-3.5 rounded-xl text-sm font-extrabold text-slate-950 inline-flex items-center gap-2 shadow-xl"
                      style={{ backgroundColor: tenant.accentColor }}
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{tCopy.ctaPrimary}</span>
                    </a>
                  ) : null}
                  <a
                    href="#catalog"
                    className="px-6 py-3.5 rounded-xl border border-white/20 hover:border-white/40 text-white text-sm font-bold transition-colors"
                  >
                    {tr('عرض الباقات والأسعار', 'Paketleri Gör', 'View Packs')}
                  </a>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="tpl-float-gentle relative rounded-3xl overflow-hidden border border-white/15 shadow-2xl aspect-[4/3] bg-slate-900">
                  <img
                    src={tenant.coverImage}
                    alt={displayName}
                    width={1200}
                    height={800}
                    fetchPriority="high"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            <div className="tpl-marquee-wrap border-t border-white/10 bg-emerald-500/10 py-3.5 overflow-hidden">
              <div className={`${isLTR ? 'tpl-marquee-ltr' : 'tpl-marquee-rtl'} gap-10 text-xs font-extrabold tracking-wide text-emerald-300`}>
                {[0, 1].map((dup) => (
                  <div key={dup} className="flex items-center gap-10 shrink-0 px-5">
                    <span>{tr('مفحوص مخبرياً 100%', '%100 Laboratuvar Onaylı', '100% Lab Tested')}</span>
                    <span>•</span>
                    <span>{tr('سريع الذوبان بدون طعم صناعي', 'Hızlı Çözünür · Katkısız', 'Instant Dissolve · Unflavored')}</span>
                    <span>•</span>
                    <span>{tr('يدعم القوة العضلية والتركيز الذهني', 'Kas Gücü ve Zihinsel Odak', 'Supports Strength & Cognitive Focus')}</span>
                    <span>•</span>
                    <span>{tr('شحن سريع لكافة المدن', 'Hızlı Kargo', 'Fast Express Delivery')}</span>
                    <span>•</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : templateId === 'industrial-energy' ? (
          /* SIGNATURE 6: Industrial Water & Energy — Structured Corporate Blue Engineering Hero + 4-KPI Bar */
          <div className="relative overflow-hidden bg-gradient-to-b from-sky-50 via-white to-slate-50 text-slate-900">
            <div className="max-w-6xl mx-auto px-5 py-12 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-6 space-y-6">
                <div
                  className="tpl-fade-up inline-flex items-center gap-2 text-xs font-extrabold tracking-wider uppercase"
                  style={{ color: tenant.accentColor }}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{tr('حلول هندسية معتمدة · تسليم مفتاح', 'Sertifikalı Mühendislik · Anahtar Teslim', 'Certified Engineering · Turnkey Delivery')}</span>
                </div>
                <h1
                  className="tpl-fade-up-1 font-extrabold leading-[1.16] tracking-tight text-slate-950"
                  style={{ fontSize: 'clamp(2rem, 3.8vw, 3.15rem)', textWrap: 'balance' }}
                >
                  {displayName}
                </h1>
                <p className="tpl-fade-up-2 text-sm sm:text-base leading-relaxed text-slate-600 max-w-xl">
                  {displayTagline}
                </p>

                <div className="tpl-fade-up-2 flex flex-wrap items-center gap-3 pt-2">
                  {hasBooking ? (
                    <button
                      type="button"
                      onClick={() => jumpToBooking()}
                      className="px-6 py-3.5 rounded-lg text-sm font-extrabold text-white inline-flex items-center gap-2 shadow-lg transition-transform hover:-translate-y-0.5"
                      style={{ backgroundColor: tenant.accentColor }}
                    >
                      <span>{tCopy.ctaPrimary}</span>
                      <ForwardArrow className="w-4 h-4" />
                    </button>
                  ) : generalWhatsappHref ? (
                    <a
                      href={generalWhatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-6 py-3.5 rounded-lg text-sm font-extrabold text-white inline-flex items-center gap-2 shadow-lg transition-transform hover:-translate-y-0.5"
                      style={{ backgroundColor: tenant.accentColor }}
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{tCopy.ctaPrimary}</span>
                    </a>
                  ) : null}
                  <a
                    href="#services"
                    className="px-5 py-3.5 rounded-lg border border-slate-300 bg-white hover:border-sky-500 text-slate-800 text-sm font-bold transition-colors"
                  >
                    {tCopy.navServices}
                  </a>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="tpl-card-lift relative rounded-2xl overflow-hidden border border-slate-200 shadow-2xl aspect-[4/3] bg-slate-900">
                  <img
                    src={tenant.coverImage}
                    alt={displayName}
                    width={1200}
                    height={800}
                    fetchPriority="high"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 bg-slate-900 text-white">
              <div className="max-w-6xl mx-auto px-5 py-6 grid grid-cols-2 md:grid-cols-4 gap-6">
                {[
                  { num: '+18', lbl: tr('سنة خبرة هندسية', 'Yıllık Mühendislik Deneyimi', 'Years of Engineering') },
                  { num: '+240', lbl: tr('مشروع مياه وطاقة منجز', 'Tamamlanan Proje', 'Executed Projects') },
                  { num: '99%', lbl: tr('كفاءة واستدامة تشغيلية', 'İşletme Verimliliği', 'Operational Efficiency') },
                  { num: '24/7', lbl: tr('صيانة ودعم فني ميداني', 'Teknik Saha Desteği', 'Field Support & O&M') },
                ].map((kpi, idx) => (
                  <div key={idx} className="space-y-1">
                    <p className="text-2xl sm:text-3xl font-extrabold font-mono-num" style={{ color: tenant.accentColor }}>
                      {kpi.num}
                    </p>
                    <p className="text-xs text-slate-300">{kpi.lbl}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : templateId === 'architecture-studio' ? (
          /* SIGNATURE 7: Architecture Studio — Minimalist Swiss Monograph + Interactive Numbered Index */
          <div className="relative bg-[#101010] text-white overflow-hidden">
            <div className="max-w-6xl mx-auto px-5 pt-14 pb-12 sm:pt-20 sm:pb-16 space-y-10">
              <div className="grid lg:grid-cols-12 gap-8 items-end border-b border-white/15 pb-8">
                <div className="lg:col-span-8 space-y-4">
                  <p
                    className="tpl-fade-up text-xs font-bold tracking-[0.24em] uppercase"
                    style={{ color: tenant.accentColor }}
                  >
                    {tr('استوديو العمارة والتصميم الفراغي', 'Mimari & Mekansal Tasarım Stüdyosu', 'Architecture & Spatial Monograph')} · {tenant.city}
                  </p>
                  <h1
                    className="tpl-fade-up-1 font-extrabold leading-[1.08] tracking-tight text-white"
                    style={{ fontSize: 'clamp(2.3rem, 5vw, 4.1rem)', textWrap: 'balance' }}
                  >
                    {displayName}
                  </h1>
                </div>
                <div className="lg:col-span-4 space-y-4">
                  <p className="tpl-fade-up-2 text-sm text-neutral-300 leading-relaxed">
                    {displayTagline}
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    {hasBooking ? (
                      <button
                        type="button"
                        onClick={() => jumpToBooking()}
                        className="px-6 py-3 rounded-md text-xs sm:text-sm font-extrabold text-neutral-950 inline-flex items-center gap-2 transition-opacity hover:opacity-90"
                        style={{ backgroundColor: tenant.accentColor }}
                      >
                        <span>{tCopy.ctaPrimary}</span>
                        <ForwardArrow className="w-4 h-4" />
                      </button>
                    ) : generalWhatsappHref ? (
                      <a
                        href={generalWhatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-6 py-3 rounded-md text-xs sm:text-sm font-extrabold text-neutral-950 inline-flex items-center gap-2 transition-opacity hover:opacity-90"
                        style={{ backgroundColor: tenant.accentColor }}
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>{tCopy.ctaPrimary}</span>
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="relative rounded-xl overflow-hidden border border-white/10 aspect-[16/8.5] bg-neutral-900">
                <img
                  src={tenant.coverImage}
                  alt={displayName}
                  width={1200}
                  height={800}
                  fetchPriority="high"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover tpl-ken-burns"
                />
              </div>

              {/* Interactive Architectural Disciplines Index */}
              <div className="divide-y divide-white/10 border-y border-white/10">
                {[
                  {
                    num: '01',
                    title: tr('التصميم المعماري والفلل المعاصرة', 'Çağdaş Mimari ve Villa Tasarımı', 'Contemporary Architecture & Villas'),
                    meta: tr('دراسات الكتلة والضوء', 'Kütle ve Işık Etüdü', 'Form, Light & Materiality'),
                  },
                  {
                    num: '02',
                    title: tr('التصميم الداخلي والفراغات التجارية', 'İç Mimarlık ve Ticari Mekanlar', 'Interior Architecture & Commercial Spaces'),
                    meta: tr('خامات طبيعية وتفاصيل دقيقة', 'Doğal Malzemeler', 'Bespoke Detailing & Craft'),
                  },
                  {
                    num: '03',
                    title: tr('المخططات التنفيذية والإشراف الميداني', 'Uygulama Projeleri ve Şantiye Yönetimi', 'Technical Execution & Site Supervision'),
                    meta: tr('إدارة متكاملة حتى التسليم', 'Anahtar Teslim Yönetim', 'End-to-End Delivery'),
                  },
                ].map((row) => (
                  <a
                    key={row.num}
                    href="#services"
                    className="tpl-arch-row py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.03] px-2"
                  >
                    <div className="flex items-center gap-4">
                      <span className="font-mono-num text-xs font-bold" style={{ color: tenant.accentColor }}>
                        {row.num}
                      </span>
                      <span className="text-sm sm:text-base font-bold text-white">{row.title}</span>
                    </div>
                    <span className="text-xs text-neutral-400">{row.meta}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        ) : isSplitHero ? (
          /* Editorial Split Hero (Medical Clinic & Corporate Store Templates) */
          <div className="max-w-6xl mx-auto px-5 py-12 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div
                className="inline-flex items-center gap-2 text-xs font-bold"
                style={{ color: tenant.accentColor }}
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {displayCategory} · {tenant.city}
                </span>
              </div>

              <h1
                className={`font-extrabold leading-[1.2] tracking-tight ${theme.headingText}`}
                style={{ fontSize: 'clamp(1.9rem, 3.6vw, 3rem)', textWrap: 'balance' }}
              >
                {displayName}
              </h1>

              <p className={`text-sm sm:text-base leading-relaxed max-w-xl ${theme.bodyText}`}>
                {displayTagline}
              </p>

              {allowVisitTypes && hasBooking && (
                <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border ${theme.cardBorder} ${theme.cardBg} ${theme.bodyText}`}
                  >
                    <Building2 className="w-3.5 h-3.5" style={{ color: tenant.accentColor }} />
                    <span>{formatVisitType('in_person')}</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border ${theme.cardBorder} ${theme.cardBg} ${theme.bodyText}`}
                  >
                    <Video className="w-3.5 h-3.5" style={{ color: tenant.accentColor }} />
                    <span>{formatVisitType('online')}</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border ${theme.cardBorder} ${theme.cardBg} ${theme.bodyText}`}
                  >
                    <Home className="w-3.5 h-3.5" style={{ color: tenant.accentColor }} />
                    <span>{formatVisitType('home_visit')}</span>
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {hasBooking ? (
                  <button
                    type="button"
                    onClick={() => jumpToBooking()}
                    className={`px-6 py-3.5 rounded-lg text-sm font-extrabold ${theme.ctaText} inline-flex items-center gap-2 shadow-lg`}
                    style={{ backgroundColor: tenant.accentColor }}
                  >
                    <span>{tCopy.ctaPrimary}</span>
                    <ForwardArrow className="w-4 h-4" />
                  </button>
                ) : generalWhatsappHref ? (
                  <a
                    href={generalWhatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`px-6 py-3.5 rounded-lg text-sm font-extrabold ${theme.ctaText} inline-flex items-center gap-2 shadow-lg`}
                    style={{ backgroundColor: tenant.accentColor }}
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{tCopy.ctaPrimary}</span>
                  </a>
                ) : null}

                {generalWhatsappHref && (
                  <a
                    href={generalWhatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`px-5 py-3.5 rounded-lg border ${theme.cardBorder} ${theme.cardBg} ${theme.headingText} text-sm font-bold inline-flex items-center gap-2`}
                  >
                    <MessageCircle className="w-4 h-4 text-emerald-500" />
                    <span dir="ltr" className="font-mono-num">
                      +{tenant.whatsapp}
                    </span>
                  </a>
                )}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div
                className={`relative rounded-2xl overflow-hidden border ${theme.cardBorder} shadow-2xl aspect-[4/3] bg-slate-900`}
              >
                <img
                  src={tenant.coverImage}
                  alt={displayName}
                  width={1200}
                  height={800}
                  fetchPriority="high"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent p-5 text-white flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs space-y-0.5">
                    <p className="text-slate-300">
                      {tr('ساعات العمل اليومية', 'Günlük Çalışma Saatleri', 'Daily Working Hours')}
                    </p>
                    <p className="font-bold font-mono-num">
                      {formatTimeByLang(tenant.schedule.startTime, effectiveLang)} —{' '}
                      {formatTimeByLang(tenant.schedule.endTime, effectiveLang)}
                    </p>
                  </div>
                  <div className="text-xs text-end">
                    <p className="text-slate-300">{tr('العنوان', 'Konum', 'Location')}</p>
                    <p className="font-semibold">{tenant.city}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Full-Bleed Dramatic Hero (Luxury Salon & Hospitality Cafe Templates) */
          <div className="relative min-h-[460px] sm:min-h-[520px] flex items-end bg-slate-950 overflow-hidden">
            <img
              src={tenant.coverImage}
              alt={displayName}
              width={1200}
              height={800}
              fetchPriority="high"
              decoding="async"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-slate-950/25" />

            <div className="relative z-10 max-w-6xl w-full mx-auto px-5 py-14 sm:py-20 text-white space-y-6">
              <div className="max-w-2xl space-y-4">
                <p className="text-xs sm:text-sm font-bold" style={{ color: tenant.accentColor }}>
                  {displayCategory} · {tenant.city}
                </p>
                <h1
                  className="font-extrabold leading-[1.15] tracking-tight"
                  style={{ fontSize: 'clamp(2.1rem, 4.2vw, 3.5rem)', textWrap: 'balance' }}
                >
                  {displayName}
                </h1>
                <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                  {displayTagline}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {hasBooking ? (
                  <button
                    type="button"
                    onClick={() => jumpToBooking()}
                    className={`px-6 py-3.5 rounded-lg text-sm font-extrabold ${theme.ctaText} inline-flex items-center gap-2 shadow-xl`}
                    style={{ backgroundColor: tenant.accentColor }}
                  >
                    <Calendar className="w-4 h-4" />
                    <span>{tCopy.ctaPrimary}</span>
                  </button>
                ) : generalWhatsappHref ? (
                  <a
                    href={generalWhatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`px-6 py-3.5 rounded-lg text-sm font-extrabold ${theme.ctaText} inline-flex items-center gap-2 shadow-xl`}
                    style={{ backgroundColor: tenant.accentColor }}
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{tCopy.ctaPrimary}</span>
                  </a>
                ) : null}

                <a
                  href="#services"
                  className="px-5 py-3.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/25 text-white text-sm font-bold backdrop-blur-xs transition-colors"
                >
                  {tr(`تصفح ${tCopy.navServices}`, `${tCopy.navServices} İncele`, `Explore ${tCopy.navServices}`)}
                </a>
              </div>
            </div>
          </div>
        )}
      </section>

      {!thumbnailOnly && (
        <>
          {/* 3. QUICK HIGHLIGHTS STRIP */}
          <section className={`border-b ${theme.cardBorder} ${theme.sectionAltBg}`}>
        <div className="max-w-6xl mx-auto px-5 py-6 grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 shrink-0 mt-0.5" style={{ color: tenant.accentColor }} />
            <div className="text-xs space-y-0.5">
              <p className={`font-extrabold ${theme.headingText}`}>
                {tr('العنوان والموقع', 'Adres ve Konum', 'Address & Location')}
              </p>
              <p className={theme.mutedText}>
                {tenant.city} — {tenant.address}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 shrink-0 mt-0.5" style={{ color: tenant.accentColor }} />
            <div className="text-xs space-y-0.5">
              <p className={`font-extrabold ${theme.headingText}`}>
                {tr('ساعات الدوام', 'Çalışma Saatleri', 'Working Hours')}
              </p>
              <p className={theme.mutedText}>
                {formatTimeByLang(tenant.schedule.startTime, effectiveLang)} —{' '}
                {formatTimeByLang(tenant.schedule.endTime, effectiveLang)}
                {workingDaysText ? ` (${workingDaysText})` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" style={{ color: tenant.accentColor }} />
            <div className="text-xs space-y-0.5">
              <p className={`font-extrabold ${theme.headingText}`}>
                {hasBooking
                  ? tr('حجز مواعيد منظم', 'Düzenli Online Randevu', 'Organized Online Booking')
                  : tr('تواصل واستفسار فوري', 'Hızlı İletişim ve Bilgi', 'Instant Contact & Inquiry')}
              </p>
              <p className={theme.mutedText}>
                {bookingChannel === 'platform'
                  ? tr(
                      'حجز مباشر باليوم والساعة مع تأكيد فوري ومنع التضارب',
                      'Gün ve saat seçimiyle anında onaylanan, çakışmasız randevu sistemi',
                      'Direct day & hour booking with instant confirmation and zero conflicts'
                    )
                  : bookingChannel === 'whatsapp'
                  ? tr(
                      'اختر اليوم والساعة وأرسل حجزك مباشرة إلى واتساب',
                      'Gün ve saatinizi seçin, talebinizi tek tıkla WhatsApp üzerinden iletin',
                      'Pick your day and time and send your booking directly via WhatsApp'
                    )
                  : tr(
                      'استعرض خدماتنا وتواصل معنا مباشرة عبر واتساب أو الهاتف',
                      'Hizmetlerimizi inceleyin ve WhatsApp veya telefonla doğrudan bize ulaşın',
                      'Browse our services and reach out directly via WhatsApp or phone'
                    )}
              </p>
            </div>
          </div>
        </div>
      </section>

      <main id="main-content" className="flex-1">
        {/* 3.5 SEASONAL OFFERS BANNER (Module: allowOffersFaq + offersFaqEnabled) */}
        {canShowOffers && (
          <section id="offers" className="max-w-6xl mx-auto px-5 pt-10">
            <div className="grid md:grid-cols-2 gap-4">
              {activeOffers.map((off) => (
                <div
                  key={off.id}
                  className={`${theme.cardBg} border-2 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm`}
                  style={{ borderColor: tenant.accentColor }}
                >
                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-extrabold" style={{ color: tenant.accentColor }}>
                      <Tag className="w-3.5 h-3.5" />
                      <span>{off.badge}</span>
                      {off.validUntil && (
                        <span className={`font-mono-num font-normal ${theme.mutedText}`}>
                          · {tr(`حتى ${off.validUntil}`, `Son: ${off.validUntil}`, `Until ${off.validUntil}`)}
                        </span>
                      )}
                    </div>
                    <h3 className={`text-base font-extrabold ${theme.headingText}`}>{off.title}</h3>
                    {off.details && (
                      <p className={`text-xs leading-relaxed ${theme.mutedText}`}>{off.details}</p>
                    )}
                  </div>
                  {hasBooking ? (
                    <button
                      type="button"
                      onClick={() => jumpToBooking()}
                      className={`px-4 py-2.5 rounded-lg text-xs font-extrabold shrink-0 ${theme.ctaText}`}
                      style={{ backgroundColor: tenant.accentColor }}
                    >
                      {tr('استفد من العرض', 'Fırsattan Yararlan', 'Claim Offer')}
                    </button>
                  ) : generalWhatsappHref ? (
                    <a
                      href={generalWhatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`px-4 py-2.5 rounded-lg text-xs font-extrabold shrink-0 ${theme.ctaText} inline-flex items-center gap-1.5`}
                      style={{ backgroundColor: tenant.accentColor }}
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{tr('اطلب العرض', 'Bilgi Al', 'Inquire Now')}</span>
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 4. ABOUT SECTION */}
        <section id="about" className="max-w-6xl mx-auto px-5 py-14 sm:py-16">
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-xs font-extrabold" style={{ color: tenant.accentColor }}>
                {tr('نبذة تعريفية', 'Hakkımızda', 'About Us')}
              </p>
              <h2 className={`text-2xl sm:text-3xl font-extrabold ${theme.headingText}`}>
                {tr(`عن ${displayName}`, `${displayName} Hakkında`, `About ${displayName}`)}
              </h2>
              <p className={`text-sm sm:text-base leading-loose ${theme.bodyText}`}>
                {displayDescription}
              </p>
            </div>

            <div
              className={`lg:col-span-5 ${theme.cardBg} border ${theme.cardBorder} rounded-xl p-6 space-y-4`}
            >
              <h3 className={`text-sm font-extrabold ${theme.headingText}`}>
                {tr('معلومات التواصل السريع', 'Hızlı İletişim Bilgileri', 'Quick Contact Details')}
              </h3>
              <dl className="space-y-3 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <dt className={theme.mutedText}>{tr('الهاتف', 'Telefon', 'Phone')}</dt>
                  <dd className={`font-mono-num font-bold ${theme.headingText}`} dir="ltr">
                    {tenant.phone}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className={theme.mutedText}>{tr('المدينة', 'Şehir', 'City')}</dt>
                  <dd className={`font-semibold ${theme.bodyText}`}>{tenant.city}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className={theme.mutedText}>{tr('أوقات العمل', 'Çalışma Saatleri', 'Working Hours')}</dt>
                  <dd className={`font-semibold font-mono-num ${theme.bodyText}`}>
                    {formatTimeByLang(tenant.schedule.startTime, effectiveLang)} —{' '}
                    {formatTimeByLang(tenant.schedule.endTime, effectiveLang)}
                  </dd>
                </div>
              </dl>

              {socialEntries.length > 0 && (
                <div className={`flex flex-wrap gap-2 pt-3 border-t ${theme.cardBorder}`}>
                  {socialEntries.map((entry) => (
                    <a
                      key={entry.label}
                      href={entry.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`px-3 py-1.5 rounded-lg border ${theme.cardBorder} ${theme.subCardBg} text-xs font-semibold ${theme.bodyText} hover:opacity-85 inline-flex items-center gap-1.5`}
                    >
                      {entry.icon === 'ig' && (
                        <Instagram className="w-3.5 h-3.5" style={{ color: tenant.accentColor }} />
                      )}
                      {entry.icon === 'web' && (
                        <Globe className="w-3.5 h-3.5" style={{ color: tenant.accentColor }} />
                      )}
                      {entry.icon === 'map' && (
                        <MapPin className="w-3.5 h-3.5" style={{ color: tenant.accentColor }} />
                      )}
                      {entry.icon === 'share' && (
                        <Share2 className="w-3.5 h-3.5" style={{ color: tenant.accentColor }} />
                      )}
                      <span>{entry.label}</span>
                      <ExternalLink className="w-3 h-3 opacity-60" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 5. SERVICES / PRODUCTS FULL-WIDTH CATALOG GRID */}
        <section
          id="services"
          className={`border-y ${theme.cardBorder} ${theme.sectionAltBg} py-14 sm:py-16`}
        >
          <div className="max-w-6xl mx-auto px-5 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <h2 className={`text-2xl sm:text-3xl font-extrabold ${theme.headingText}`}>
                  {tCopy.servicesTitle}
                </h2>
                <p className={`text-sm ${theme.mutedText}`}>{tCopy.servicesSub}</p>
              </div>
              <span className={`text-xs font-mono-num font-bold ${theme.mutedText}`}>
                {tr(
                  `${activeServices.length} خدمة متوفرة`,
                  `${activeServices.length} aktif hizmet`,
                  `${activeServices.length} services available`
                )}
              </span>
            </div>

            {activeServices.length === 0 ? (
              <p className={`text-sm ${theme.mutedText}`}>
                {tr('لم يتم إضافة خدمات بعد.', 'Henüz hizmet eklenmedi.', 'No services added yet.')}
              </p>
            ) : templateId === 'architecture-studio' || templateId === 'executive-advisory' ? (
              <div className={`divide-y border-y ${theme.cardBorder}`}>
                {activeServices.map((srv, idx) => {
                  const isSelected = hasBooking && selectedServiceId === srv.id;
                  return (
                    <div
                      key={srv.id}
                      className={`tpl-arch-row py-6 px-3 flex flex-col md:flex-row md:items-center justify-between gap-5 ${
                        isSelected ? 'bg-white/[0.04]' : ''
                      }`}
                    >
                      <div className="flex items-start gap-4 max-w-2xl">
                        <span
                          className="font-mono-num text-sm font-extrabold pt-0.5 shrink-0"
                          style={{ color: tenant.accentColor }}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="space-y-1.5">
                          <h3 className={`text-lg font-extrabold ${theme.headingText}`}>
                            {srv.title}
                          </h3>
                          {srv.description && (
                            <p className={`text-xs sm:text-sm leading-relaxed ${theme.mutedText}`}>
                              {srv.description}
                            </p>
                          )}
                          {srv.duration > 0 && (
                            <p className={`text-xs font-semibold inline-flex items-center gap-1.5 ${theme.mutedText}`}>
                              <Clock className="w-3.5 h-3.5" style={{ color: tenant.accentColor }} />
                              <span>
                                {tr(
                                  `المدة: ${srv.duration} دقيقة`,
                                  `Süre: ${srv.duration} dk`,
                                  `Duration: ${srv.duration} min`
                                )}
                              </span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        {srv.priceTRY > 0 && (
                          <span
                            dir="ltr"
                            className="text-base font-extrabold font-mono-num"
                            style={{ color: tenant.accentColor }}
                          >
                            {fmtPrice(srv.priceTRY, srv.priceUSD)}
                          </span>
                        )}
                        {hasBooking ? (
                          <button
                            type="button"
                            onClick={() => jumpToBooking(srv.id)}
                            className={`py-2.5 px-4 rounded-lg text-xs font-extrabold transition-colors inline-flex items-center gap-2 ${
                              isSelected
                                ? theme.ctaText
                                : `border ${theme.cardBorder} ${theme.subCardBg} ${theme.headingText} hover:opacity-90`
                            }`}
                            style={isSelected ? { backgroundColor: tenant.accentColor } : undefined}
                          >
                            <span>{tCopy.bookCardLabel}</span>
                            <ForwardArrow className="w-3.5 h-3.5" />
                          </button>
                        ) : tenant.whatsapp ? (
                          <a
                            href={`https://wa.me/${tenant.whatsapp}?text=${encodeURIComponent(
                              tr(
                                `مرحباً ${tenant.name}، أرغب بالاستفسار عن: ${srv.title}`,
                                `Merhaba ${displayName}, şu hizmet hakkında bilgi almak istiyorum: ${srv.title}`,
                                `Hello ${displayName}, I would like to inquire about: ${srv.title}`
                              )
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`py-2.5 px-4 rounded-lg border ${theme.cardBorder} ${theme.subCardBg} text-xs font-bold inline-flex items-center gap-2 hover:opacity-90`}
                            style={{ color: tenant.accentColor }}
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>{tCopy.bookCardLabel}</span>
                          </a>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                {activeServices.map((srv) => {
                  const isSelected = hasBooking && selectedServiceId === srv.id;
                  return (
                    <div
                      key={srv.id}
                      className={`tpl-card-lift ${theme.cardBg} border rounded-xl p-6 flex flex-col justify-between gap-5 ${
                        isSelected ? 'border-2 shadow-lg' : theme.cardBorder
                      }`}
                      style={isSelected ? { borderColor: tenant.accentColor } : undefined}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <h3 className={`text-base font-extrabold leading-snug ${theme.headingText}`}>
                            {srv.title}
                          </h3>
                          {srv.priceTRY > 0 && (
                            <span
                              dir="ltr"
                              className="text-base font-extrabold font-mono-num shrink-0"
                              style={{ color: tenant.accentColor }}
                            >
                              {fmtPrice(srv.priceTRY, srv.priceUSD)}
                            </span>
                          )}
                        </div>

                        {srv.duration > 0 && (
                          <p
                            className={`text-xs font-semibold inline-flex items-center gap-1.5 ${theme.mutedText}`}
                          >
                            <Clock className="w-3.5 h-3.5" style={{ color: tenant.accentColor }} />
                            <span>
                              {tr(
                                `المدة: ${srv.duration} دقيقة`,
                                `Süre: ${srv.duration} dk`,
                                `Duration: ${srv.duration} min`
                              )}
                            </span>
                          </p>
                        )}

                        {srv.description && (
                          <p className={`text-xs leading-relaxed ${theme.mutedText}`}>
                            {srv.description}
                          </p>
                        )}
                      </div>

                      <div className={`pt-4 border-t ${theme.cardBorder}`}>
                        {hasBooking ? (
                          <button
                            type="button"
                            onClick={() => jumpToBooking(srv.id)}
                            className={`w-full py-2.5 px-4 rounded-lg text-xs font-extrabold transition-colors inline-flex items-center justify-center gap-2 ${
                              isSelected
                                ? theme.ctaText
                                : `border ${theme.cardBorder} ${theme.subCardBg} ${theme.headingText} hover:opacity-90`
                            }`}
                            style={isSelected ? { backgroundColor: tenant.accentColor } : undefined}
                          >
                            {isSelected ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Calendar
                                className="w-3.5 h-3.5"
                                style={{ color: tenant.accentColor }}
                              />
                            )}
                            <span>
                              {isSelected
                                ? tr(
                                    'مختارة — أكمل اختيار اليوم والساعة',
                                    'Seçildi — Gün ve Saat Seçin',
                                    'Selected — Pick Day & Time'
                                  )
                                : tCopy.bookCardLabel}
                            </span>
                          </button>
                        ) : tenant.whatsapp ? (
                          <a
                            href={`https://wa.me/${tenant.whatsapp}?text=${encodeURIComponent(
                              tr(
                                `مرحباً ${tenant.name}، أرغب بالاستفسار عن: ${srv.title}`,
                                `Merhaba ${displayName}, şu hizmet hakkında bilgi almak istiyorum: ${srv.title}`,
                                `Hello ${displayName}, I would like to inquire about: ${srv.title}`
                              )
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`w-full py-2.5 px-4 rounded-lg border ${theme.cardBorder} ${theme.subCardBg} text-xs font-bold inline-flex items-center justify-center gap-2 hover:opacity-90`}
                            style={{ color: tenant.accentColor }}
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>
                              {tr('طلب / استفسار عبر واتساب', 'WhatsApp ile Bilgi Al', 'Inquire on WhatsApp')}
                            </span>
                          </a>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 5.5 CATEGORIZED PHOTO MENU / PRODUCT CATALOG (Module: allowMenuCatalog + menuCatalogEnabled) */}
        {canShowCatalog && (
          <section id="catalog" className="max-w-6xl mx-auto px-5 py-14 sm:py-16 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <div
                  className="inline-flex items-center gap-2 text-xs font-extrabold"
                  style={{ color: tenant.accentColor }}
                >
                  <LayoutGrid className="w-4 h-4" />
                  <span>{tr('الكتالوج والمنتجات المصوّرة', 'Fotoğraflı Katalog & Ürünler', 'Photo Product Catalog')}</span>
                </div>
                <h2 className={`text-2xl sm:text-3xl font-extrabold ${theme.headingText}`}>
                  {tr('تصفّح القائمة والمنتجات حسب القسم', 'Öne Çıkan Ürün ve Seçeneklerimiz', 'Browse Products by Category')}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setCatalogCategory('all')}
                  className={`px-3.5 py-2 rounded-lg border font-bold transition-colors ${
                    catalogCategory === 'all'
                      ? `${theme.ctaText} border-transparent`
                      : `${theme.cardBorder} ${theme.cardBg} ${theme.bodyText}`
                  }`}
                  style={
                    catalogCategory === 'all' ? { backgroundColor: tenant.accentColor } : undefined
                  }
                >
                  {tr('الكل', 'Tümü', 'All')}
                </button>
                {catalogCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCatalogCategory(cat)}
                    className={`px-3.5 py-2 rounded-lg border font-bold transition-colors ${
                      catalogCategory === cat
                        ? `${theme.ctaText} border-transparent`
                        : `${theme.cardBorder} ${theme.cardBg} ${theme.bodyText}`
                    }`}
                    style={
                      catalogCategory === cat ? { backgroundColor: tenant.accentColor } : undefined
                    }
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredCatalogItems.map((item) => (
                <div
                  key={item.id}
                  className={`${theme.cardBg} border ${theme.cardBorder} rounded-xl overflow-hidden flex flex-col justify-between shadow-xs`}
                >
                  <div>
                    {item.imageUrl && (
                      <div className="aspect-[16/10] bg-slate-900 overflow-hidden">
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          width={600}
                          height={400}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-5 space-y-2">
                      <span
                        className="text-[11px] font-bold block"
                        style={{ color: tenant.accentColor }}
                      >
                        {item.category}
                      </span>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className={`text-base font-extrabold ${theme.headingText}`}>
                          {item.title}
                        </h3>
                        {item.priceTRY > 0 && (
                          <span
                            dir="ltr"
                            className="font-mono-num font-extrabold text-sm shrink-0"
                            style={{ color: tenant.accentColor }}
                          >
                            {fmtPrice(item.priceTRY)}
                          </span>
                        )}
                      </div>
                      {item.description && (
                        <p className={`text-xs leading-relaxed ${theme.mutedText}`}>
                          {item.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {tenant.whatsapp && (
                    <div className={`px-5 py-3.5 border-t ${theme.cardBorder}`}>
                      <a
                        href={`https://wa.me/${tenant.whatsapp}?text=${encodeURIComponent(
                          tr(
                            `مرحباً ${tenant.name}، أرغب بالطلب أو الاستفسار عن: ${item.title}`,
                            `Merhaba ${displayName}, şu ürün hakkında bilgi/sipariş vermek istiyorum: ${item.title}`,
                            `Hello ${displayName}, I would like to order or ask about: ${item.title}`
                          )
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-extrabold inline-flex items-center gap-1.5 hover:opacity-80"
                        style={{ color: tenant.accentColor }}
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>{tr('طلب عبر واتساب', 'WhatsApp ile Sipariş / Bilgi', 'Order via WhatsApp')}</span>
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 5.7 TEAM / SPECIALISTS SECTION (Module: allowStaffBooking + staffBookingEnabled) */}
        {canShowStaff && (
          <section
            id="team"
            className={`border-t ${theme.cardBorder} ${theme.sectionAltBg} py-14 sm:py-16`}
          >
            <div className="max-w-6xl mx-auto px-5 space-y-8">
              <div className="space-y-1.5 max-w-2xl">
                <div
                  className="inline-flex items-center gap-2 text-xs font-extrabold"
                  style={{ color: tenant.accentColor }}
                >
                  <Users className="w-4 h-4" />
                  <span>{tr('فريق العمل والمختصون', 'Uzman Kadromuz', 'Our Specialists')}</span>
                </div>
                <h2 className={`text-2xl sm:text-3xl font-extrabold ${theme.headingText}`}>
                  {tr(
                    'تعرّف على فريقنا واختر المختص المفضّل',
                    'Ekibimizle Tanışın ve Uzmanınızı Seçin',
                    'Meet Our Team & Choose Your Specialist'
                  )}
                </h2>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {activeStaff.map((member) => {
                  const initials = member.name.trim().slice(0, 2) || '★';
                  return (
                    <div
                      key={member.id}
                      className={`${theme.cardBg} border ${theme.cardBorder} rounded-xl p-6 flex flex-col justify-between gap-5`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center gap-3.5">
                          <div
                            className={`w-12 h-12 rounded-xl flex items-center justify-center font-extrabold text-sm shrink-0 ${theme.ctaText}`}
                            style={{ backgroundColor: tenant.accentColor }}
                          >
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <h3 className={`text-base font-extrabold truncate ${theme.headingText}`}>
                              {member.name}
                            </h3>
                            <p className="text-xs font-bold" style={{ color: tenant.accentColor }}>
                              {member.role}
                            </p>
                          </div>
                        </div>
                        {member.bio && (
                          <p className={`text-xs leading-relaxed ${theme.mutedText}`}>
                            {member.bio}
                          </p>
                        )}
                      </div>

                      {hasBooking && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStaffId(member.id);
                            jumpToBooking();
                          }}
                          className={`w-full py-2.5 px-4 rounded-lg border ${theme.cardBorder} ${theme.subCardBg} ${theme.headingText} text-xs font-extrabold inline-flex items-center justify-center gap-1.5 hover:opacity-90`}
                        >
                          <UserCheck className="w-3.5 h-3.5" style={{ color: tenant.accentColor }} />
                          <span>
                            {tr(
                              `احجز مع ${member.name}`,
                              `${member.name} ile Randevu Al`,
                              `Book with ${member.name}`
                            )}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* 6. PHOTO GALLERY SECTION */}
        {galleryItems.length > 0 && (
          <section id="gallery" className="max-w-6xl mx-auto px-5 py-14 sm:py-16 space-y-8">
            <div className="flex items-end justify-between gap-4">
              <div className="space-y-1.5">
                <div
                  className="flex items-center gap-2 text-xs font-bold"
                  style={{ color: tenant.accentColor }}
                >
                  <ImageIcon className="w-4 h-4" />
                  <span>{tr('صور حقيقية', 'Gerçek Fotoğraflar', 'Real Photos')}</span>
                </div>
                <h2 className={`text-2xl sm:text-3xl font-extrabold ${theme.headingText}`}>
                  {tCopy.galleryTitle}
                </h2>
              </div>
              <span className={`text-xs font-mono-num ${theme.mutedText}`}>
                {tr(
                  `${galleryItems.length} صورة`,
                  `${galleryItems.length} fotoğraf`,
                  `${galleryItems.length} photos`
                )}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {galleryItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLightboxItem(item)}
                  className={`group rounded-xl overflow-hidden border ${theme.cardBorder} ${theme.cardBg} text-start transition-transform hover:-translate-y-0.5`}
                >
                  <div className="aspect-[4/3] overflow-hidden bg-slate-900">
                    <img
                      src={item.url}
                      alt={item.caption || displayName}
                      width={600}
                      height={450}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  {item.caption && (
                    <p className={`p-3.5 text-xs font-bold truncate ${theme.bodyText}`}>
                      {item.caption}
                    </p>
                  )}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 6.5 CUSTOMER REVIEWS & STAR RATINGS SECTION (Add-On Controlled by Master + Client Toggle) */}
        {canShowReviews && (
          <section
            id="reviews"
            className={`border-t ${theme.cardBorder} ${
              galleryItems.length > 0 ? theme.sectionAltBg : ''
            } py-14 sm:py-16`}
          >
            <div className="max-w-6xl mx-auto px-5 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1.5">
                  <div
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold"
                    style={{ color: tenant.accentColor }}
                  >
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                    <span>{tr('ثقة وتقييمات عملائنا', 'Müşteri Memnuniyeti', 'Client Trust & Ratings')}</span>
                  </div>
                  <h2 className={`text-2xl sm:text-3xl font-extrabold ${theme.headingText}`}>
                    {tr('آراء وتقييمات العملاء', 'Müşteri Yorumları ve Değerlendirmeler', 'Customer Reviews & Feedback')}
                  </h2>
                </div>

                <div
                  className={`inline-flex items-center gap-3 px-4 py-2.5 rounded-xl border ${theme.cardBorder} ${theme.cardBg} self-start sm:self-auto`}
                >
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((starIdx) => (
                      <Star
                        key={starIdx}
                        className="w-4 h-4 fill-amber-400 text-amber-400"
                      />
                    ))}
                  </div>
                  <div className="text-xs">
                    <span className={`font-mono-num font-extrabold text-sm ${theme.headingText}`}>
                      {avgRating} / 5
                    </span>
                    <span className={`mx-1.5 ${theme.mutedText}`}>·</span>
                    <span className={theme.mutedText}>
                      {tr(
                        `${activeReviews.length} تقييم`,
                        `${activeReviews.length} değerlendirme`,
                        `${activeReviews.length} reviews`
                      )}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                {activeReviews.map((rev) => {
                  const initials = rev.authorName.trim().slice(0, 2) || '★';
                  return (
                    <article
                      key={rev.id}
                      className={`${theme.cardBg} border ${theme.cardBorder} rounded-xl p-6 flex flex-col justify-between gap-5 shadow-xs`}
                    >
                      <div className="space-y-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((starIdx) => (
                              <Star
                                key={starIdx}
                                className={`w-4 h-4 ${
                                  starIdx <= rev.rating
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-400/30'
                                }`}
                              />
                            ))}
                          </div>
                          {rev.source && (
                            <span
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md border ${theme.cardBorder} ${theme.subCardBg} ${theme.mutedText}`}
                            >
                              {rev.source === 'عميل مؤكد'
                                ? tr('عميل مؤكد', 'Doğrulanmış Müşteri', 'Verified Client')
                                : rev.source}
                            </span>
                          )}
                        </div>

                        <p className={`text-sm leading-relaxed ${theme.bodyText}`}>
                          «{rev.comment}»
                        </p>
                      </div>

                      <div
                        className={`pt-4 border-t ${theme.cardBorder} flex items-center justify-between gap-3`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${theme.ctaText}`}
                            style={{ backgroundColor: tenant.accentColor }}
                          >
                            {initials}
                          </div>
                          <span className={`text-xs font-extrabold truncate ${theme.headingText}`}>
                            {rev.authorName}
                          </span>
                        </div>
                        {rev.date && (
                          <span className={`text-[11px] font-mono-num shrink-0 ${theme.mutedText}`}>
                            {rev.date}
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* 7. CLEAN, SPACIOUS DAY & HOUR BOOKING SYSTEM (ONLY WHEN MASTER ENABLED BOOKING ADD-ON) */}
        {hasBooking && (
          <section
            id="booking"
            ref={bookingSectionRef}
            className={`border-t ${theme.cardBorder} ${theme.sectionAltBg} py-14 sm:py-20`}
          >
            <div className="max-w-5xl mx-auto px-5 space-y-8">
              <div className="text-center max-w-2xl mx-auto space-y-2">
                <p className="text-xs font-extrabold" style={{ color: tenant.accentColor }}>
                  {bookingChannel === 'whatsapp'
                    ? tr(
                        'حجز موعد باليوم والساعة عبر واتساب',
                        'WhatsApp üzerinden Gün ve Saat Seçimli Randevu',
                        'Day & Hour Booking via WhatsApp'
                      )
                    : tr(
                        'نظام حجز إلكتروني فوري باليوم والساعة',
                        'Anında Onaylı Online Randevu Sistemi',
                        'Instant Online Day & Hour Booking'
                      )}
                </p>
                <h2 className={`text-2xl sm:text-3xl font-extrabold ${theme.headingText}`}>
                  {tr(
                    'احجز موعدك بخطوات واضحة وسريعة',
                    'Adım Adım Kolayca Randevu Alın',
                    'Book Your Appointment Step by Step'
                  )}
                </h2>
                <p className={`text-sm ${theme.mutedText}`}>
                  {bookingChannel === 'whatsapp'
                    ? tr(
                        'اختر الخدمة واليوم والساعة المناسبة وسيتم تجهيز رسالة الحجز وإرسالها مباشرة لواتساب.',
                        'Hizmeti, günü ve saati seçin; randevu mesajınız otomatik olarak WhatsApp için hazırlansın.',
                        'Select your service, day, and time — your booking message is prepared directly for WhatsApp.'
                      )
                    : tr(
                        'اختر الخدمة واليوم والساعة المتاحة لتأكيد موعدك فوراً وقفل الساعة تلقائياً.',
                        'Hizmeti, günü ve uygun saati seçerek randevunuzu anında onaylayın.',
                        'Pick your service, day, and available slot to confirm immediately with automatic slot locking.'
                      )}
                </p>
              </div>

              {isSchedulePaused ? (
                <div
                  className={`${theme.cardBg} border ${theme.cardBorder} rounded-2xl p-8 sm:p-10 text-center space-y-4 max-w-xl mx-auto`}
                >
                  <PauseCircle className="w-12 h-12 mx-auto text-amber-500" />
                  <h3 className={`text-lg font-extrabold ${theme.headingText}`}>
                    {tr(
                      'الحجوزات متوقفة مؤقتاً حالياً',
                      'Randevular Geçici Olarak Duraklatıldı',
                      'Bookings Temporarily Paused'
                    )}
                  </h3>
                  <p className={`text-sm ${theme.mutedText}`}>
                    {tr(
                      'قام صاحب النشاط بإيقاف استقبال المواعيد مؤقتاً. يمكنك التواصل معنا مباشرة عبر واتساب للاستفسار.',
                      'İşletme sahibi randevu alımını geçici olarak durdurdu. Bilgi almak için doğrudan WhatsApp üzerinden yazabilirsiniz.',
                      'The business has temporarily paused online appointments. You can contact us directly via WhatsApp.'
                    )}
                  </p>
                  {generalWhatsappHref && (
                    <a
                      href={generalWhatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-extrabold ${theme.ctaText}`}
                      style={{ backgroundColor: tenant.accentColor }}
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{tr('التواصل عبر واتساب', 'WhatsApp ile İletişim', 'Contact via WhatsApp')}</span>
                    </a>
                  )}
                </div>
              ) : receipt ? (
                /* Professional Invoice-Style Booking Confirmation */
                <BookingReceiptInvoice
                  receipt={receipt.publicReceipt}
                  receiptUrl={receipt.receiptUrl}
                  lang={effectiveLang}
                  isDark={theme.isDark}
                  onReturnHome={() => {
                    setReceipt(null);
                    setSelectedTime('');
                    setCustomerName('');
                    setCustomerPhone('');
                    setNotes('');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onBookAnother={() => {
                    setReceipt(null);
                    setSelectedTime('');
                    setCustomerName('');
                    setCustomerPhone('');
                    setNotes('');
                    setBookingStep(activeServices.length > 0 ? 'service' : 'day');
                  }}
                />
              ) : (
                /* Auto-Advancing Step-by-Step Day & Hour Booking Wizard */
                <form
                  onSubmit={handleBookingSubmit}
                  className={`${theme.cardBg} border ${theme.cardBorder} rounded-2xl p-6 sm:p-8 space-y-6 shadow-xl`}
                >
                  {/* Interactive Progress Bar */}
                  {(() => {
                    const stepsList: { key: 'service' | 'day' | 'time' | 'details'; label: string }[] =
                      [
                        ...(activeServices.length > 0
                          ? [{ key: 'service' as const, label: tr('الخدمة', 'Hizmet', 'Service') }]
                          : []),
                        { key: 'day', label: tr('اليوم', 'Gün', 'Day') },
                        { key: 'time', label: tr('الساعة', 'Saat', 'Time') },
                        { key: 'details', label: tr('التأكيد', 'Onay', 'Confirm') },
                      ];
                    const currentIdx = stepsList.findIndex((s) => s.key === bookingStep);
                    return (
                      <div
                        className={`grid ${
                          stepsList.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
                        } gap-2 pb-5 border-b ${theme.cardBorder}`}
                      >
                        {stepsList.map((st, idx) => {
                          const isCurrent = st.key === bookingStep;
                          const isDone = idx < currentIdx;
                          const canJump =
                            isDone ||
                            (st.key === 'time' && Boolean(selectedDate)) ||
                            (st.key === 'details' && Boolean(selectedTime));
                          return (
                            <button
                              key={st.key}
                              type="button"
                              disabled={!canJump && !isCurrent}
                              onClick={() => {
                                if (canJump) setBookingStep(st.key);
                              }}
                              className={`py-2.5 px-2 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                                isCurrent
                                  ? `${theme.ctaText} border-transparent shadow-sm`
                                  : isDone
                                  ? `${theme.subCardBg} ${theme.headingText} ${theme.cardBorder}`
                                  : `${theme.subCardBg} ${theme.mutedText} ${theme.cardBorder} opacity-55 cursor-not-allowed`
                              }`}
                              style={
                                isCurrent ? { backgroundColor: tenant.accentColor } : undefined
                              }
                            >
                              <span className="font-mono-num">
                                {isDone ? (
                                  <Check
                                    className="w-3.5 h-3.5"
                                    style={{ color: tenant.accentColor }}
                                  />
                                ) : (
                                  idx + 1
                                )}
                              </span>
                              <span>{st.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {/* STEP 1: SERVICE SELECTION (Auto-advances straight to Day on click) */}
                  {bookingStep === 'service' && activeServices.length > 0 && (
                    <div className="space-y-5">
                      <div className="space-y-1">
                        <h3 className={`text-base font-extrabold ${theme.headingText}`}>
                          {tr('اختر الخدمة المطلوبة', 'İstediğiniz Hizmeti Seçin', 'Choose Your Service')}
                        </h3>
                        <p className={`text-xs ${theme.mutedText}`}>
                          {tr(
                            'بمجرد اختيار الخدمة ستنتقل تلقائياً لاختيار اليوم المناسب.',
                            'Hizmeti seçtiğinizde otomatik olarak gün seçimine geçeceksiniz.',
                            'Selecting a service immediately moves you to day selection.'
                          )}
                        </p>
                      </div>

                      {allowVisitTypes && (
                        <div className="space-y-2">
                          <p className={`text-xs font-bold ${theme.bodyText}`}>
                            {tr('طريقة الموعد:', 'Görüşme Şekli:', 'Visit Type:')}
                          </p>
                          <div className="grid grid-cols-3 gap-2.5 max-w-md text-xs">
                            {(
                              [
                                ['in_person', tr('في المكان', 'Yerinde', 'In-Person'), Building2],
                                ['online', tr('أونلاين', 'Online', 'Online'), Video],
                                ['home_visit', tr('زيارة منزلية', 'Ev Ziyareti', 'Home Visit'), Home],
                              ] as [VisitType, string, React.ComponentType<{ className?: string }>][]
                            ).map(([vKey, vLabel, VIcon]) => {
                              const active = visitType === vKey;
                              return (
                                <button
                                  key={vKey}
                                  type="button"
                                  onClick={() => setVisitType(vKey)}
                                  className={`py-2.5 px-3 rounded-lg border font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                                    active ? `${theme.ctaText} border-transparent` : theme.slotIdle
                                  }`}
                                  style={
                                    active ? { backgroundColor: tenant.accentColor } : undefined
                                  }
                                >
                                  <VIcon className="w-3.5 h-3.5" />
                                  <span>{vLabel}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {canShowStaff && (
                        <div className="space-y-2">
                          <p className={`text-xs font-bold ${theme.bodyText}`}>
                            {tr(
                              'اختيار المختص (اختياري):',
                              'Uzman / Personel Seçimi (İsteğe Bağlı):',
                              'Choose Specialist (Optional):'
                            )}
                          </p>
                          <div className="flex flex-wrap gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => setSelectedStaffId('')}
                              className={`px-3.5 py-2 rounded-lg border font-bold transition-colors ${
                                !selectedStaffId
                                  ? `${theme.ctaText} border-transparent`
                                  : theme.slotIdle
                              }`}
                              style={
                                !selectedStaffId
                                  ? { backgroundColor: tenant.accentColor }
                                  : undefined
                              }
                            >
                              {tr('أي مختص متاح', 'Fark Etmez (İlk Müsait)', 'Any Available')}
                            </button>
                            {activeStaff.map((member) => {
                              const active = selectedStaffId === member.id;
                              return (
                                <button
                                  key={member.id}
                                  type="button"
                                  onClick={() => setSelectedStaffId(member.id)}
                                  className={`px-3.5 py-2 rounded-lg border font-bold transition-colors ${
                                    active
                                      ? `${theme.ctaText} border-transparent`
                                      : theme.slotIdle
                                  }`}
                                  style={
                                    active ? { backgroundColor: tenant.accentColor } : undefined
                                  }
                                >
                                  {member.name}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {activeServices.map((srv) => {
                          const active = selectedServiceId === srv.id;
                          return (
                            <button
                              key={srv.id}
                              type="button"
                              onClick={() => {
                                setSelectedServiceId(srv.id);
                                setSelectedTime('');
                                setBookingStep('day');
                              }}
                              className={`text-start p-4 rounded-xl border transition-all space-y-2 hover:shadow-md ${
                                active
                                  ? `border-2 ${theme.subCardBg}`
                                  : `${theme.cardBorder} ${theme.subCardBg} hover:opacity-95`
                              }`}
                              style={active ? { borderColor: tenant.accentColor } : undefined}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span
                                  className={`text-sm font-extrabold leading-snug ${theme.headingText}`}
                                >
                                  {srv.title}
                                </span>
                                {srv.priceTRY > 0 && (
                                  <span
                                    dir="ltr"
                                    className="text-xs font-mono-num font-extrabold shrink-0"
                                    style={{ color: tenant.accentColor }}
                                  >
                                    {fmtPrice(srv.priceTRY, srv.priceUSD)}
                                  </span>
                                )}
                              </div>
                              {srv.duration > 0 && (
                                <p className={`text-[11px] ${theme.mutedText}`}>
                                  {tr(
                                    `المدة: ${srv.duration} دقيقة`,
                                    `Süre: ${srv.duration} dk`,
                                    `Duration: ${srv.duration} min`
                                  )}
                                </p>
                              )}
                              {srv.description && (
                                <p className={`text-[11px] line-clamp-2 ${theme.mutedText}`}>
                                  {srv.description}
                                </p>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* STEP 2: DAY PICKER (Clicking a Day IMMEDIATELY advances to Hour Selection!) */}
                  {bookingStep === 'day' && (
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-1">
                          <h3 className={`text-base font-extrabold ${theme.headingText}`}>
                            {tr('اختر اليوم المناسب', 'Uygun Günü Seçin', 'Select a Suitable Day')}
                          </h3>
                          <p className={`text-xs ${theme.mutedText}`}>
                            {selectedService
                              ? `${tr('الخدمة', 'Hizmet', 'Service')}: ${selectedService.title} · `
                              : ''}
                            {tr(
                              'اختر اليوم لتنتقل فوراً لاختيار الساعة المتاحة.',
                              'Günü seçtiğinizde anında uygun saatlere geçeceksiniz.',
                              'Tap any open day to pick an available time slot immediately.'
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 text-xs">
                          <ArabicDatePicker
                            value={selectedDate}
                            min={today}
                            lang={effectiveLang}
                            variant={theme.isDark ? 'dark' : 'light'}
                            accentColor={tenant.accentColor}
                            onChange={(nextIso) => {
                              if (nextIso) {
                                setSelectedDate(nextIso);
                                setSelectedTime('');
                                setBookingStep('time');
                              }
                            }}
                          />
                          {activeServices.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setBookingStep('service')}
                              className={`px-3 py-1.5 rounded-lg border ${theme.cardBorder} ${theme.subCardBg} ${theme.bodyText} font-bold inline-flex items-center gap-1`}
                            >
                              <BackArrow className="w-3.5 h-3.5" />
                              <span>{tr('الخدمة', 'Hizmet', 'Service')}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-2.5">
                        {upcomingDays.map((day) => {
                          const active = selectedDate === day.dateStr;
                          return (
                            <button
                              key={day.dateStr}
                              type="button"
                              disabled={day.isClosed}
                              onClick={() => {
                                setSelectedDate(day.dateStr);
                                setSelectedTime('');
                                setBookingStep('time');
                              }}
                              className={`py-3.5 px-2 rounded-xl border text-center transition-all ${
                                day.isClosed
                                  ? theme.slotBooked
                                  : active
                                  ? `${theme.ctaText} border-transparent font-extrabold shadow-md`
                                  : theme.slotIdle
                              }`}
                              style={
                                active && !day.isClosed
                                  ? { backgroundColor: tenant.accentColor }
                                  : undefined
                              }
                            >
                              <span className="block text-[11px] opacity-85">{day.dayLabel}</span>
                              <span className="block text-sm font-mono-num font-extrabold mt-0.5">
                                {day.dayNum}/{day.monthNum}
                              </span>
                              {day.isClosed && (
                                <span className="block text-[9px] no-underline mt-0.5">
                                  {tr('مغلق', 'Kapalı', 'Closed')}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* STEP 3: AVAILABLE HOURS FOR SELECTED DAY (Clicking an Hour IMMEDIATELY advances to Confirm!) */}
                  {bookingStep === 'time' && (
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-1">
                          <h3 className={`text-base font-extrabold ${theme.headingText}`}>
                            {tr('اختر الساعة المتاحة ليوم ', 'Uygun Saati Seçin — ', 'Pick an Available Time — ')}
                            <span className="font-mono-num" style={{ color: tenant.accentColor }}>
                              {selectedDate}
                            </span>
                          </h3>
                          <p className={`text-xs ${theme.mutedText}`}>
                            {tr(
                              `${availableSlots.length} ساعة متاحة — اضغط على الساعة المناسبة للمتابعة فوراً.`,
                              `${availableSlots.length} uygun saat — devam etmek için bir saate dokunun.`,
                              `${availableSlots.length} available slots — tap a time to continue immediately.`
                            )}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => setBookingStep('day')}
                          className={`px-3.5 py-2 rounded-lg border ${theme.cardBorder} ${theme.subCardBg} ${theme.bodyText} text-xs font-bold inline-flex items-center gap-1.5`}
                        >
                          <BackArrow className="w-3.5 h-3.5" />
                          <span>{tr('تغيير اليوم', 'Günü Değiştir', 'Change Day')}</span>
                        </button>
                      </div>

                      <div
                        className={`p-5 rounded-xl border ${theme.cardBorder} ${theme.subCardBg} space-y-5`}
                      >
                        {slots.length === 0 ? (
                          <div className="py-6 text-center space-y-3">
                            <p className={`text-sm ${theme.mutedText}`}>
                              {tr(
                                'هذا اليوم مغلق أو عطلة رسمية.',
                                'Bu gün kapalı veya resmi tatildir.',
                                'This day is closed or a holiday.'
                              )}
                            </p>
                            <button
                              type="button"
                              onClick={() => setBookingStep('day')}
                              className={`px-4 py-2 rounded-lg text-xs font-extrabold ${theme.ctaText}`}
                              style={{ backgroundColor: tenant.accentColor }}
                            >
                              {tr('اختيار يوم آخر', 'Başka Gün Seç', 'Pick Another Day')}
                            </button>
                          </div>
                        ) : availableSlots.length === 0 ? (
                          <div className="py-6 text-center space-y-3">
                            <p className={`text-sm ${theme.mutedText}`}>
                              {tr(
                                'جميع الساعات في هذا اليوم محجوزة أو موقوفة.',
                                'Bu gündeki tüm saatler dolu veya kapalıdır.',
                                'All time slots for this day are booked or unavailable.'
                              )}
                            </p>
                            <button
                              type="button"
                              onClick={() => setBookingStep('day')}
                              className={`px-4 py-2 rounded-lg text-xs font-extrabold ${theme.ctaText}`}
                              style={{ backgroundColor: tenant.accentColor }}
                            >
                              {tr('اختيار يوم آخر', 'Başka Gün Seç', 'Pick Another Day')}
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-5">
                            {renderSlotGroup(
                              tr('الفترة الصباحية', 'Sabah Saatleri', 'Morning Slots'),
                              <Sun className="w-3.5 h-3.5" style={{ color: tenant.accentColor }} />,
                              morningSlots
                            )}
                            {renderSlotGroup(
                              tr('الفترة المسائية', 'Öğleden Sonra & Akşam', 'Afternoon & Evening'),
                              <Moon className="w-3.5 h-3.5" style={{ color: tenant.accentColor }} />,
                              eveningSlots
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* STEP 4: CUSTOMER DETAILS + CONFIRMATION */}
                  {bookingStep === 'details' && (
                    <div className="grid lg:grid-cols-12 gap-6 items-start">
                      <div className="lg:col-span-7 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className={`text-base font-extrabold ${theme.headingText}`}>
                            {tr(
                              'أدخل بياناتك لتأكيد الحجز',
                              'Randevuyu Onaylamak İçin Bilgilerinizi Girin',
                              'Enter Your Details to Confirm'
                            )}
                          </h3>
                          <button
                            type="button"
                            onClick={() => setBookingStep('time')}
                            className={`px-3 py-1.5 rounded-lg border ${theme.cardBorder} ${theme.subCardBg} ${theme.bodyText} text-xs font-bold inline-flex items-center gap-1`}
                          >
                            <BackArrow className="w-3.5 h-3.5" />
                            <span>{tr('تغيير الساعة', 'Saati Değiştir', 'Change Time')}</span>
                          </button>
                        </div>

                        {errorMsg && (
                          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-500">
                            {errorMsg}
                          </div>
                        )}

                        <div className="grid sm:grid-cols-2 gap-3.5">
                          <div>
                            <label className={`block text-xs font-bold mb-1.5 ${theme.bodyText}`}>
                              {tr('الاسم الكامل', 'Ad Soyad', 'Full Name')}
                            </label>
                            <input
                              type="text"
                              required
                              value={customerName}
                              onChange={(e) => setCustomerName(e.target.value)}
                              placeholder={tr('اكتب اسمك الكامل', 'Adınız ve soyadınız', 'Your full name')}
                              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none ${theme.inputBg}`}
                            />
                          </div>

                          <div>
                            <label className={`block text-xs font-bold mb-1.5 ${theme.bodyText}`}>
                              {tr('رقم الجوال / الواتساب', 'Telefon / WhatsApp', 'Phone / WhatsApp')}
                            </label>
                            <input
                              type="tel"
                              required
                              dir="ltr"
                              value={customerPhone}
                              onChange={(e) => setCustomerPhone(e.target.value)}
                              placeholder="+90 53X XXX XX XX"
                              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-start font-mono-num focus:outline-none ${theme.inputBg}`}
                            />
                          </div>
                        </div>

                        <div>
                          <label className={`block text-xs font-bold mb-1.5 ${theme.bodyText}`}>
                            {tr('ملاحظات إضافية (اختياري)', 'Ek Notlar (İsteğe Bağlı)', 'Additional Notes (Optional)')}
                          </label>
                          <textarea
                            rows={2}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder={tr(
                              'أي تفاصيل تود إضافتها قبل الموعد...',
                              'Randevu öncesinde eklemek istediğiniz notlar...',
                              'Any notes you want to share before your visit...'
                            )}
                            className={`w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none ${theme.inputBg}`}
                          />
                        </div>
                      </div>

                      {/* Booking Summary Card */}
                      <div
                        className={`lg:col-span-5 p-5 rounded-xl border ${theme.cardBorder} ${theme.subCardBg} space-y-4`}
                      >
                        <h4 className={`text-sm font-extrabold ${theme.headingText}`}>
                          {tr('ملخص موعدك', 'Randevu Özeti', 'Booking Summary')}
                        </h4>
                        <dl className="space-y-2.5 text-xs">
                          <div className="flex justify-between gap-2">
                            <dt className={theme.mutedText}>{tr('الخدمة', 'Hizmet', 'Service')}</dt>
                            <dd className={`font-bold text-end ${theme.headingText}`}>
                              {selectedService?.title || tr('حجز موعد', 'Randevu', 'Appointment')}
                            </dd>
                          </div>
                          {selectedStaff && (
                            <div className="flex justify-between gap-2">
                              <dt className={theme.mutedText}>{tr('المختص', 'Uzman', 'Specialist')}</dt>
                              <dd className={`font-bold ${theme.headingText}`}>
                                {selectedStaff.name}
                              </dd>
                            </div>
                          )}
                          {allowVisitTypes && (
                            <div className="flex justify-between gap-2">
                              <dt className={theme.mutedText}>
                                {tr('طريقة الزيارة', 'Görüşme Şekli', 'Visit Type')}
                              </dt>
                              <dd className={`font-semibold ${theme.bodyText}`}>
                                {formatVisitType(visitType)}
                              </dd>
                            </div>
                          )}
                          <div className="flex justify-between gap-2">
                            <dt className={theme.mutedText}>{tr('اليوم', 'Gün', 'Date')}</dt>
                            <dd className={`font-mono-num font-bold ${theme.headingText}`}>
                              {selectedDate}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className={theme.mutedText}>{tr('الساعة', 'Saat', 'Time')}</dt>
                            <dd
                              className="font-mono-num font-extrabold"
                              style={{ color: tenant.accentColor }}
                            >
                              {selectedTime
                                ? formatTimeByLang(selectedTime, effectiveLang)
                                : '—'}
                            </dd>
                          </div>
                          {selectedService && selectedService.priceTRY > 0 && (
                            <div
                              className={`flex justify-between gap-2 pt-2.5 border-t ${theme.cardBorder}`}
                            >
                              <dt className={theme.mutedText}>{tr('السعر', 'Ücret', 'Price')}</dt>
                              <dd
                                dir="ltr"
                                className={`text-sm font-mono-num font-extrabold ${theme.headingText}`}
                              >
                                {fmtPrice(selectedService.priceTRY, selectedService.priceUSD)}
                              </dd>
                            </div>
                          )}
                        </dl>

                        {/* Invisible honeypot field to block automated bot submissions */}
                        <input
                          type="text"
                          name="website"
                          value={bookingHoneypot}
                          onChange={(e) => setBookingHoneypot(e.target.value)}
                          tabIndex={-1}
                          autoComplete="off"
                          aria-hidden="true"
                          className="sr-only"
                        />

                        {bookingChannel === 'platform' &&
                          !isPreview &&
                          !isSyntheticPresetTenant &&
                          captchaConfig.enabled && (
                            <BookingCaptchaWidget
                              config={captchaConfig}
                              lang={effectiveLang}
                              isDark={theme.isDark}
                              resetKey={captchaResetKey}
                              onTokenChange={setCaptchaToken}
                            />
                          )}

                        <button
                          type="submit"
                          disabled={
                            !selectedTime ||
                            submittingBooking ||
                            (bookingChannel === 'platform' &&
                              !isPreview &&
                              !isSyntheticPresetTenant &&
                              captchaConfig.enabled &&
                              (!captchaConfig.siteKeyConfigured || !captchaToken))
                          }
                          className={`w-full py-3.5 px-5 rounded-xl ${theme.ctaText} text-sm font-extrabold transition-opacity disabled:opacity-45 inline-flex items-center justify-center gap-2 shadow-lg`}
                          style={{ backgroundColor: tenant.accentColor }}
                        >
                          {submittingBooking ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : bookingChannel === 'whatsapp' ? (
                            <MessageCircle className="w-4 h-4" />
                          ) : (
                            <Calendar className="w-4 h-4" />
                          )}
                          <span>
                            {submittingBooking
                              ? tr(
                                  'جاري حفظ الحجز وتأمين الموعد سحابياً...',
                                  'Randevunuz buluta kaydediliyor...',
                                  'Saving booking to cloud...'
                                )
                              : bookingChannel === 'whatsapp'
                              ? tr(
                                  'تجهيز فاتورة الحجز',
                                  'Randevu Faturasını Hazırla',
                                  'Prepare Booking Invoice'
                                )
                              : tr('إرسال طلب الحجز الآن', 'Randevu Talebi Gönder', 'Submit Booking Request')}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </form>
              )}
            </div>
          </section>
        )}

        {/* 7.5 FAQ ACCORDION SECTION (Module: allowOffersFaq + offersFaqEnabled) */}
        {canShowFaqs && (
          <section id="faq" className={`border-t ${theme.cardBorder} py-14 sm:py-16`}>
            <div className="max-w-4xl mx-auto px-5 space-y-8">
              <div className="text-center space-y-1.5">
                <div
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold"
                  style={{ color: tenant.accentColor }}
                >
                  <HelpCircle className="w-4 h-4" />
                  <span>{tr('إجابات سريعة', 'Merak Edilenler', 'Quick Answers')}</span>
                </div>
                <h2 className={`text-2xl sm:text-3xl font-extrabold ${theme.headingText}`}>
                  {tr('الأسئلة الشائعة', 'Sıkça Sorulan Sorular', 'Frequently Asked Questions')}
                </h2>
              </div>

              <div className="space-y-3">
                {activeFaqs.map((item) => {
                  const isOpen = openFaqId === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`${theme.cardBg} border ${theme.cardBorder} rounded-xl overflow-hidden`}
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                        className="w-full p-5 flex items-center justify-between gap-4 text-start"
                      >
                        <span className={`text-sm font-extrabold ${theme.headingText}`}>
                          {item.question}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          } ${theme.mutedText}`}
                        />
                      </button>
                      {isOpen && (
                        <div className={`px-5 pb-5 pt-0 text-sm leading-relaxed ${theme.mutedText}`}>
                          {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* 8. CONTACT & LOCATION SECTION */}
        <section id="contact" className={`border-t ${theme.cardBorder} py-14 sm:py-16`}>
          <div className="max-w-6xl mx-auto px-5">
            <div
              className={`${theme.cardBg} border ${theme.cardBorder} rounded-2xl p-7 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6`}
            >
              <div className="space-y-2 max-w-xl">
                <h2 className={`text-xl sm:text-2xl font-extrabold ${theme.headingText}`}>
                  {tr(
                    `تواصل معنا مباشرة في ${displayName}`,
                    `${displayName} ile Doğrudan İletişime Geçin`,
                    `Contact ${displayName} Directly`
                  )}
                </h2>
                <p className={`text-sm ${theme.mutedText}`}>
                  {tenant.city} — {tenant.address}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {generalWhatsappHref && (
                  <a
                    href={generalWhatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`px-6 py-3 rounded-lg text-sm font-extrabold ${theme.ctaText} inline-flex items-center gap-2`}
                    style={{ backgroundColor: tenant.accentColor }}
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{tr('مراسلة واتساب', 'WhatsApp Mesajı', 'WhatsApp Message')}</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 9. 100% BRAND-ONLY FOOTER (ZERO PLATFORM LINKS) */}
      <footer className={`border-t ${theme.cardBorder} ${theme.sectionAltBg}`}>
        <div className="max-w-6xl mx-auto px-5 py-7 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <span
              className={`w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-extrabold ${theme.ctaText}`}
              style={{ backgroundColor: tenant.accentColor }}
            >
              {tenant.logoInitials}
            </span>
            <span className={`font-extrabold ${theme.headingText}`}>{displayName}</span>
          </div>
          <p className={theme.mutedText}>
            © {new Date().getFullYear()} {displayName} —{' '}
            {tr('جميع الحقوق محفوظة', 'Tüm hakları saklıdır', 'All rights reserved')}
          </p>
        </div>
      </footer>

      {/* Photo Lightbox Modal */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxItem(null)}
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl w-full bg-slate-900 border border-slate-700 rounded-xl overflow-hidden relative"
          >
            <button
              type="button"
              onClick={() => setLightboxItem(null)}
              aria-label={tr('إغلاق', 'Kapat', 'Close')}
              className="absolute top-3 end-3 p-2 rounded-lg bg-slate-950/80 text-white hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxItem.url}
              alt={lightboxItem.caption || displayName}
              referrerPolicy="no-referrer"
              className="w-full max-h-[75vh] object-contain bg-slate-950"
            />
            {lightboxItem.caption && (
              <p className="p-4 text-sm font-semibold text-slate-200 text-center">
                {lightboxItem.caption}
              </p>
            )}
          </div>
        </div>
      )}
      {!isPreview && (
        <div className={hasBooking ? 'hidden md:block' : ''}>
          <SmartWhatsAppWidget tenant={tenant} pageUrl={currentPageUrl} />
        </div>
      )}
      {mobileQuickBookingNode}
        </>
      )}
    </div>
  );
};
