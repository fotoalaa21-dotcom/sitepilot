import {
  PlatformState,
  Tenant,
  Booking,
  SaaSPlan,
  AuthSession,
  BookingStatus,
  TenantCategory,
  BookingChannel,
  VisitType,
  RenewalRequest,
  PlatformSettings,
  PlatformModule,
  ReviewItem,
  StaffMember,
  CatalogItem,
  OfferItem,
  FaqItem,
  WebsiteTemplate,
  IndustryPreset,
  InvoiceRecord,
  PaymentMethod,
  InvoiceStatus,
  SupportTicket,
  AuditLogEntry,
  AppLanguage,
} from '../types';
import { SUPER_ADMIN_EMAIL } from '../firebase';

type SignatureBuilderFn = (
  templateId: WebsiteTemplate,
  ctx: {
    nameAR: string;
    nameEN: string;
    nameTR: string;
    city: string;
    phone: string;
    whatsapp: string;
    coverImage: string;
  }
) => string | null | undefined;

let registeredSignatureBuilder: SignatureBuilderFn | null = null;

export function registerSignatureBuilder(fn: SignatureBuilderFn): void {
  registeredSignatureBuilder = fn;
}

export const MASTER_ADMIN_EMAIL = SUPER_ADMIN_EMAIL;

export const STORAGE_KEY = 'mawaeid_saas_state_v2';
export const AUTH_KEY = 'mawaeid_saas_auth_v2';

export const VISIT_TYPE_LABELS: Record<VisitType, string> = {
  in_person: 'حضور في المكان',
  online: 'استشارة أونلاين',
  home_visit: 'زيارة منزلية',
};

export const WEBSITE_TEMPLATE_META: Record<
  WebsiteTemplate,
  { label: string; badge: string; description: string }
> = {
  'corporate-store': {
    label: 'قالب المتاجر والشركات',
    badge: 'أعمال ومتاجر',
    description: 'واجهة داكنة فاخرة لعرض الهوية والمنتجات ومعرض الأعمال وروابط التواصل',
  },
  'medical-clinic': {
    label: 'قالب العيادات والأطباء',
    badge: 'طبي وصحي',
    description: 'تصميم طبي نظيف وموثوق مع بطاقات التخصصات وأنواع الزيارة وسهولة الحجز',
  },
  'luxury-salon': {
    label: 'قالب الصالونات والحلاقة',
    badge: 'عناية وفخامة',
    description: 'هوية فخمة داكنة وذهبية بقائمة خدمات وأسعار واضحة ومعرض أعمال بارز',
  },
  'hospitality-cafe': {
    label: 'قالب المطاعم والكافيهات',
    badge: 'ضيافة ومطاعم',
    description: 'تصميم دافئ للضيافة وقائمة الأطباق وحجز الطاولات والجلسات الخاصة',
  },
  'real-estate-pro': {
    label: 'قالب العقارات والمقاولات',
    badge: 'عقارات واستثمار',
    description: 'عرض المشاريع والشقق بالصور والأسعار مع حجز مواعيد المعاينة والاستشارات',
  },
  'print-studio': {
    label: 'قالب المطابع والدعاية',
    badge: 'طباعة وإعلان',
    description: 'كتالوج مطبوعات ولوحات وهويات بصرية مع معرض أعمال وطلب عروض أسعار سريع',
  },
  'education-academy': {
    label: 'قالب الأكاديميات والتعليم',
    badge: 'تعليم ودورات',
    description: 'عرض الدورات والمدربين والباقات الدراسية مع التسجيل الإلكتروني المباشر',
  },
  'consulting-law': {
    label: 'قالب الاستشارات والمحاماة',
    badge: 'مكاتب مهنية',
    description: 'واجهة رسمية موثوقة لمكاتب المحاماة والاستشارات المالية والإدارية',
  },
  'executive-advisory': {
    label: 'قالب الاستشارات التنفيذية (نخبة B2B)',
    badge: 'حركة سينمائية داكنة',
    description: 'أسلوب داكن حاد لشركات الاستشارات التنفيذية مع شريط متحرك وإحصاءات قيادية بـ 3 لغات',
  },
  'specialty-cafe': {
    label: 'قالب القهوة المختصة والمحامص',
    badge: 'تحريري دافئ',
    description: 'هوية دافئة بألوان القهوة واللينن وإطارات مقوّسة لعرض قائمة المشروبات والضيافة بـ 3 لغات',
  },
  'pediatric-dental': {
    label: 'قالب عيادة أسنان الأطفال المرحة',
    badge: 'عائلي مرح ومتحرك',
    description: 'تصميم ودود ناعم بحركات لطيفة وبطاقات ثقة للعائلات وطب أسنان الأطفال متعدد اللغات',
  },
  'classic-motors': {
    label: 'قالب معرض السيارات الكلاسيكية النادرة',
    badge: 'معرض فاخر بحركة زوم',
    description: 'أسلوب متحفي فاخر بحركة Ken-Burns لعرض وبيع وتوفير السيارات الكلاسيكية النادرة',
  },
  'wellness-product': {
    label: 'قالب منتج واحد فاخر (مكملات وعافية)',
    badge: 'عرض منتج طافي D2C',
    description: 'واجهة عالية التأثير بمنتج متحرك ومواصفات علمية ومزايا سريعة لمتاجر المنتج الواحد',
  },
  'industrial-energy': {
    label: 'قالب الحلول الهندسية والمياه والطاقة',
    badge: 'هندسي مؤسسي',
    description: 'واجهة هندسية نظيفة بالأزرق الفولاذي مع مؤشرات مشاريع وعمليات تنفيذية واضحة',
  },
  'architecture-studio': {
    label: 'قالب استوديو العمارة والتخطيط العمراني',
    badge: 'سويسري معماري',
    description: 'أسلوب معماري سويسري بصفوف اختصاصات مرقّمة وحركة انزلاق أنيقة للمكاتب الهندسية',
  },
  'retro-cyberpunk': {
    label: 'قالب صالات الألعاب والنيون (Retro Cyberpunk)',
    badge: 'سايبربانك داكن',
    description: 'تصميم ريترو سايبربانك بحواف مشطوفة وإضاءة سماوية وكهرمانية لتجهيزات اللعب والبث والرياضات الإلكترونية بـ 3 لغات',
  },
};

export const ALL_WEBSITE_TEMPLATES: WebsiteTemplate[] = [
  'corporate-store',
  'medical-clinic',
  'luxury-salon',
  'hospitality-cafe',
  'real-estate-pro',
  'print-studio',
  'education-academy',
  'consulting-law',
  'executive-advisory',
  'specialty-cafe',
  'pediatric-dental',
  'classic-motors',
  'wellness-product',
  'industrial-energy',
  'architecture-studio',
  'retro-cyberpunk',
];

export const BOOKING_CHANNEL_META: Record<
  BookingChannel,
  { label: string; short: string; description: string }
> = {
  none: {
    label: 'موقع تعريفي عادي (بدون حجز)',
    short: 'تعريفي فقط',
    description: 'يعرض الاسم والخدمات ومعرض الصور وروابط التواصل وواتساب مباشر فقط',
  },
  whatsapp: {
    label: 'موقع + إضافة حجز واتساب (باليوم والساعة)',
    short: 'حجز واتساب',
    description: 'إضافة ميزة الحجز باليوم والساعة مع إرسال الطلب مباشرة إلى واتساب العميل',
  },
  platform: {
    label: 'موقع + إضافة حجز بالمنصة (باليوم والساعة)',
    short: 'حجز بالمنصة',
    description: 'إضافة ميزة الحجز المتكامل باليوم والساعة مع قفل الأوقات وحفظها باللوحة',
  },
};

export const COVER_PRESETS = [
  {
    id: 'showroom',
    label: 'متجر ومعرض فاخر',
    url: '/stock/boutique-showroom.webp',
  },
  {
    id: 'barber',
    label: 'صالون وحلاقة فاخرة',
    url: '/stock/barber-studio.webp',
  },
  {
    id: 'barber-craft',
    label: 'أدوات الحلاقة الكلاسيكية',
    url: '/stock/barber-tools.webp',
  },
  {
    id: 'clinic',
    label: 'عيادة ومركز طبي',
    url: '/stock/clinic-medical.webp',
  },
  {
    id: 'restaurant',
    label: 'مطعم وضيافة راقية',
    url: '/stock/restaurant-lounge.webp',
  },
  {
    id: 'consulting',
    label: 'مكتب استشارات وشركات',
    url: '/stock/consulting-office.webp',
  },
  {
    id: 'executive-advisory',
    label: 'استشارات تنفيذية B2B',
    url: '/stock/sig-advisory.webp',
  },
  {
    id: 'specialty-cafe',
    label: 'مقهى قهوة مختصة',
    url: '/stock/sig-cafe.webp',
  },
  {
    id: 'pediatric-dental',
    label: 'عيادة أسنان أطفال',
    url: '/stock/sig-dental-clinic.webp',
  },
  {
    id: 'classic-motors',
    label: 'معرض سيارات كلاسيكية',
    url: '/stock/sig-motors.webp',
  },
  {
    id: 'wellness-product',
    label: 'منتج عافية ومكملات',
    url: '/stock/sig-wellness.webp',
  },
  {
    id: 'industrial-energy',
    label: 'معالجة المياه والطاقة',
    url: '/stock/sig-energy.webp',
  },
  {
    id: 'architecture-studio',
    label: 'استوديو عمارة وتخطيط',
    url: '/stock/sig-arch.webp',
  },
  {
    id: 'retro-cyberpunk',
    label: 'صالة نيون سايبربانك للألعاب',
    url: '/stock/sig-cyberpunk.webp',
  },
];

export const ARABIC_WEEKDAYS = [
  { index: 6, label: 'السبت', short: 'سبت' },
  { index: 0, label: 'الأحد', short: 'أحد' },
  { index: 1, label: 'الاثنين', short: 'اثنين' },
  { index: 2, label: 'الثلاثاء', short: 'ثلاثاء' },
  { index: 3, label: 'الأربعاء', short: 'أربعاء' },
  { index: 4, label: 'الخميس', short: 'خميس' },
  { index: 5, label: 'الجمعة', short: 'جمعة' },
];

export const TURKISH_WEEKDAYS = [
  { index: 1, label: 'Pazartesi', short: 'Pzt' },
  { index: 2, label: 'Salı', short: 'Sal' },
  { index: 3, label: 'Çarşamba', short: 'Çar' },
  { index: 4, label: 'Perşembe', short: 'Per' },
  { index: 5, label: 'Cuma', short: 'Cum' },
  { index: 6, label: 'Cumartesi', short: 'Cmt' },
  { index: 0, label: 'Pazar', short: 'Paz' },
];

export const ENGLISH_WEEKDAYS = [
  { index: 1, label: 'Monday', short: 'Mon' },
  { index: 2, label: 'Tuesday', short: 'Tue' },
  { index: 3, label: 'Wednesday', short: 'Wed' },
  { index: 4, label: 'Thursday', short: 'Thu' },
  { index: 5, label: 'Friday', short: 'Fri' },
  { index: 6, label: 'Saturday', short: 'Sat' },
  { index: 0, label: 'Sunday', short: 'Sun' },
];

export const INDUSTRY_PRESETS: IndustryPreset[] = [
  {
    id: 'preset-restaurant',
    name: 'مطعم وكافيه',
    category: 'مطعم وكافيه',
    summary: 'كتالوج أصناف مصوّر بالأقسام، حجز طاولات باليوم والساعة، عروض العائلات، وكود QR للطاولات.',
    recommendedPlan: 'booking_pro',
    templateId: 'hospitality-cafe',
    bookingChannel: 'platform',
    modules: {
      allowScheduleControl: true,
      allowTurkishLang: true,
      allowReviews: true,
      allowStaffBooking: false,
      allowMenuCatalog: true,
      allowOffersFaq: true,
      allowAnalytics: true,
      allowVisitTypes: false,
    },
    highlights: ['أصناف وأطباق مصوّرة', 'حجز طاولات', 'عروض وخصومات', 'دعم عربي / تركي / إنجليزي'],
  },
  {
    id: 'preset-store',
    name: 'متجر إلكتروني وشركة',
    category: 'متجر وشركة',
    summary: 'موقع تعريفي فاخر مع كتالوج منتجات مصوّر، طلب مباشر عبر واتساب، عروض وأسئلة شائعة.',
    recommendedPlan: 'starter',
    templateId: 'corporate-store',
    bookingChannel: 'none',
    modules: {
      allowScheduleControl: false,
      allowTurkishLang: true,
      allowReviews: true,
      allowStaffBooking: false,
      allowMenuCatalog: true,
      allowOffersFaq: true,
      allowAnalytics: true,
      allowVisitTypes: false,
    },
    highlights: ['كتالوج منتجات مصوّر', 'طلب مباشر عبر واتساب', 'تقييمات العملاء', 'معرض صور'],
  },
  {
    id: 'preset-clinic',
    name: 'عيادة ومركز طبي',
    category: 'عيادة وطب',
    summary: 'نظام حجز متكامل مع اختيار الطبيب، نوع الزيارة (عيادة/أونلاين/منزلي)، وإيقاف ساعات العمل.',
    recommendedPlan: 'enterprise',
    templateId: 'medical-clinic',
    bookingChannel: 'platform',
    modules: {
      allowScheduleControl: true,
      allowTurkishLang: true,
      allowReviews: true,
      allowStaffBooking: true,
      allowMenuCatalog: false,
      allowOffersFaq: true,
      allowAnalytics: true,
      allowVisitTypes: true,
    },
    highlights: ['اختيار الطبيب المختص', 'عيادة / أونلاين / منزلي', 'إيقاف ساعات العمل PRO', 'تقارير ذكية'],
  },
  {
    id: 'preset-salon',
    name: 'صالون وحلاقة وتجميل',
    category: 'صالون وحلاقة',
    summary: 'قالب داكن فاخر مع اختيار الحلاق، قائمة الخدمات والأسعار، وحجز فوري عبر واتساب أو المنصة.',
    recommendedPlan: 'booking_pro',
    templateId: 'luxury-salon',
    bookingChannel: 'whatsapp',
    modules: {
      allowScheduleControl: true,
      allowTurkishLang: true,
      allowReviews: true,
      allowStaffBooking: true,
      allowMenuCatalog: false,
      allowOffersFaq: true,
      allowAnalytics: true,
      allowVisitTypes: false,
    },
    highlights: ['اختيار الحلاق أو المختص', 'حجز باليوم والساعة', 'معرض قصّات وأعمال', 'باقات وعروض'],
  },
  {
    id: 'preset-realestate',
    name: 'عقارات ومقاولات',
    category: 'عقارات ومقاولات',
    summary: 'كتالوج شقق ومشاريع مصنّف بالصور، حجز معاينات عقارية، ودعم اللغتين العربية والتركية.',
    recommendedPlan: 'booking_pro',
    templateId: 'real-estate-pro',
    bookingChannel: 'whatsapp',
    modules: {
      allowScheduleControl: false,
      allowTurkishLang: true,
      allowReviews: true,
      allowStaffBooking: true,
      allowMenuCatalog: true,
      allowOffersFaq: true,
      allowAnalytics: true,
      allowVisitTypes: true,
    },
    highlights: ['كتالوج العقارات والمشاريع', 'الوكلاء والمستشارون', 'حجز موعد معاينة', 'عربي / تركي'],
  },
  {
    id: 'preset-printshop',
    name: 'مطبعة ودعاية وإعلان',
    category: 'مطبعة ودعاية',
    summary: 'كتالوج منتجات الطباعة والدعاية، معرض أعمال مصوّر، عروض الكميات، وطلبات فورية عبر واتساب.',
    recommendedPlan: 'starter',
    templateId: 'print-studio',
    bookingChannel: 'none',
    modules: {
      allowScheduleControl: false,
      allowTurkishLang: true,
      allowReviews: true,
      allowStaffBooking: false,
      allowMenuCatalog: true,
      allowOffersFaq: true,
      allowAnalytics: true,
      allowVisitTypes: false,
    },
    highlights: ['كتالوج منتجات الطباعة', 'معرض نماذج منفّذة', 'الأسئلة الشائعة والتسعير', 'طلب عبر واتساب'],
  },
  {
    id: 'preset-executive-advisory',
    name: 'نوفا للاستشارات التنفيذية (B2B)',
    category: 'استشارات ومحاماة',
    summary: 'قالب استشارات قيادية داكن بأسلوب سينمائي وشريط إنجازات متحرك، مخصص للعلامات التجارية وشركات الأعمال بـ 3 لغات.',
    recommendedPlan: 'enterprise',
    templateId: 'executive-advisory',
    bookingChannel: 'platform',
    modules: {
      allowScheduleControl: true,
      allowTurkishLang: true,
      allowReviews: true,
      allowStaffBooking: true,
      allowMenuCatalog: false,
      allowOffersFaq: true,
      allowAnalytics: true,
      allowVisitTypes: true,
    },
    highlights: ['هوية تنفيذية داكنة متحركة', 'شريط خبرات ومؤشرات نمو', 'جلسات استشارية خاصة', 'دعم 3 لغات AR / TR / EN'],
  },
  {
    id: 'preset-specialty-cafe',
    name: 'قاف كافيه للقهوة المختصة',
    category: 'مطعم وكافيه',
    summary: 'قالب مقاهي القهوة المختصة بألوان دافئة وإطارات مقوّسة أنيقة لقائمة المشروبات المميزة وضيافة الفعاليات بـ 3 لغات.',
    recommendedPlan: 'booking_pro',
    templateId: 'specialty-cafe',
    bookingChannel: 'whatsapp',
    modules: {
      allowScheduleControl: false,
      allowTurkishLang: true,
      allowReviews: true,
      allowStaffBooking: false,
      allowMenuCatalog: true,
      allowOffersFaq: true,
      allowAnalytics: true,
      allowVisitTypes: false,
    },
    highlights: ['تصميم دافئ بإطارات مقوّسة', 'قائمة مشروبات وماتشا مصوّرة', 'خدمة ضيافة الفعاليات', 'عربي / تركي / إنجليزي'],
  },
  {
    id: 'preset-pediatric-dental',
    name: 'عيادة بسمة الصغار لطب أسنان الأطفال',
    category: 'عيادة وطب',
    summary: 'قالب طبي مرح وودود للأطفال بألوان سماوية ناعمة وحركات هادئة وشريط ثقة للعائلات مع حجز زيارات بـ 3 لغات.',
    recommendedPlan: 'enterprise',
    templateId: 'pediatric-dental',
    bookingChannel: 'platform',
    modules: {
      allowScheduleControl: true,
      allowTurkishLang: true,
      allowReviews: true,
      allowStaffBooking: true,
      allowMenuCatalog: false,
      allowOffersFaq: true,
      allowAnalytics: true,
      allowVisitTypes: true,
    },
    highlights: ['أسلوب مرح مريح للأطفال والأهل', 'شريط ثقة +500 عائلة سعيدة', 'اختيار طبيب أسنان الأطفال', 'دعم 3 لغات AR / TR / EN'],
  },
  {
    id: 'preset-classic-motors',
    name: 'أوتو هيريتيج للسيارات الكلاسيكية',
    category: 'متجر وشركة',
    summary: 'قالب معرض سيارات كلاسيكية فاخر بحركة زوم سينمائية وقسم القصة والتوفير والبيع للمقتنين بـ 3 لغات.',
    recommendedPlan: 'booking_pro',
    templateId: 'classic-motors',
    bookingChannel: 'whatsapp',
    modules: {
      allowScheduleControl: false,
      allowTurkishLang: true,
      allowReviews: true,
      allowStaffBooking: false,
      allowMenuCatalog: true,
      allowOffersFaq: true,
      allowAnalytics: true,
      allowVisitTypes: false,
    },
    highlights: ['عرض سينمائي بحركة Ken-Burns', 'بيع وشراء وتوفير سيارات نادرة', 'كتالوج سيارات مقتنين', 'متعدد اللغات AR / TR / EN'],
  },
  {
    id: 'preset-wellness-product',
    name: 'ڤيتا بيور — مكمل الأداء النقي',
    category: 'لياقة ورياضة',
    summary: 'قالب متجر منتج واحد عالي التأثير بحركة منتج طافي ومواصفات مختبرية وشريط مزايا متحرك مع طلب فوري بـ 3 لغات.',
    recommendedPlan: 'starter',
    templateId: 'wellness-product',
    bookingChannel: 'none',
    modules: {
      allowScheduleControl: false,
      allowTurkishLang: true,
      allowReviews: true,
      allowStaffBooking: false,
      allowMenuCatalog: true,
      allowOffersFaq: true,
      allowAnalytics: true,
      allowVisitTypes: false,
    },
    highlights: ['عرض منتج طافي بحركة سلسة', 'مؤشرات نقاء ومواصفات علمية', 'طلب سريع للعبوات والباقات', 'دعم 3 لغات AR / TR / EN'],
  },
  {
    id: 'preset-industrial-energy',
    name: 'أكوا فلو لأنظمة المياه والطاقة',
    category: 'مركز خدمات وصيانة',
    summary: 'قالب شركات الهندسة ومعالجة المياه والطاقة بواجهة مؤسسية دقيقة وعدّاد مشاريع وخبرات مع عرض الحلول بـ 3 لغات.',
    recommendedPlan: 'booking_pro',
    templateId: 'industrial-energy',
    bookingChannel: 'whatsapp',
    modules: {
      allowScheduleControl: false,
      allowTurkishLang: true,
      allowReviews: true,
      allowStaffBooking: false,
      allowMenuCatalog: true,
      allowOffersFaq: true,
      allowAnalytics: true,
      allowVisitTypes: true,
    },
    highlights: ['تصميم هندسي مؤسسي رصين', 'مؤشرات خبرة ومشاريع منفّذة', 'كتالوج أنظمة ومعالجة المياه', 'دعم 3 لغات AR / TR / EN'],
  },
  {
    id: 'preset-architecture-studio',
    name: 'استوديو مدى للعمارة والتصميم',
    category: 'عقارات ومقاولات',
    summary: 'قالب مكتب معماري بأسلوب سويسري فاخر وقائمة اختصاصات مرقّمة متحركة (تخطيط عمراني، أبراج، مشاريع) بـ 3 لغات.',
    recommendedPlan: 'booking_pro',
    templateId: 'architecture-studio',
    bookingChannel: 'whatsapp',
    modules: {
      allowScheduleControl: false,
      allowTurkishLang: true,
      allowReviews: true,
      allowStaffBooking: true,
      allowMenuCatalog: true,
      allowOffersFaq: true,
      allowAnalytics: true,
      allowVisitTypes: true,
    },
    highlights: ['أسلوب سويسري معماري متحرك', 'صفوف اختصاصات مرقّمة 01·02·03', 'معرض مشاريع ومخططات', 'دعم 3 لغات AR / TR / EN'],
  },
  {
    id: 'preset-retro-cyberpunk',
    name: 'صالة نيون سايبربانك للألعاب',
    category: 'متجر وشركة',
    summary: 'قالب صالات الألعاب الإلكترونية واستوديوهات البث بأسلوب Retro Cyberpunk مع حواف مشطوفة وأزرار حجز سريعة بـ 3 لغات.',
    recommendedPlan: 'booking_pro',
    templateId: 'retro-cyberpunk',
    bookingChannel: 'whatsapp',
    modules: {
      allowScheduleControl: false,
      allowTurkishLang: true,
      allowReviews: true,
      allowStaffBooking: false,
      allowMenuCatalog: true,
      allowOffersFaq: true,
      allowAnalytics: true,
      allowVisitTypes: false,
    },
    highlights: ['أسلوب سايبربانك بحواف مشطوفة', 'مناطق وتبويبات تجهيزات RTX', 'باقات الساعات وغرف VIP', 'دعم 3 لغات AR / TR / EN'],
  },
];

interface SignaturePresetProfile {
  name: string;
  nameTR: string;
  nameEN: string;
  tagline: string;
  taglineTR: string;
  taglineEN: string;
  description: string;
  descriptionTR: string;
  descriptionEN: string;
  city: string;
  address: string;
  logoInitials: string;
  backgroundColor?: string;
  services: Tenant['services'];
  catalogItems?: Tenant['catalogItems'];
  reviews: Tenant['reviews'];
  offers?: Tenant['offers'];
  faqs?: Tenant['faqs'];
  staffMembers?: Tenant['staffMembers'];
}

function getSignaturePresetProfile(templateId: WebsiteTemplate, today: string, coverUrl: string): SignaturePresetProfile | null {
  switch (templateId) {
    case 'executive-advisory':
      return {
        name: 'نوفا للاستشارات التنفيذية',
        nameTR: 'Nova Yönetici Danışmanlık',
        nameEN: 'Nova Executive Advisory',
        tagline: 'الاستشارات الاستراتيجية التي تقود العلامات التجارية الأسرع نمواً وربحية',
        taglineTR: 'En kârlı kurumsal markaların arkasındaki stratejik yönetim danışmanlığı',
        taglineEN: 'The strategic advisory behind high-margin brands and executive growth',
        description:
          'نرافق المؤسسين والمدراء التنفيذيين في إعادة هيكلة نموذج الإيرادات، توسيع المبيعات B2B، وبناء أنظمة نمو مستدامة بأعلى معايير الدقة والسرية.',
        descriptionTR:
          'Kuruculara ve üst düzey yöneticilere gelir mimarisi, B2B büyüme stratejileri ve sürdürülebilir ölçeklenme sistemleri kurmada özel danışmanlık sunuyoruz.',
        descriptionEN:
          'We partner with founders and executives to architect high-margin revenue systems, B2B positioning, and disciplined international expansion.',
        city: 'دبي — مركز دبي المالي',
        address: 'أبراج الأعمال التنفيذية، الطابق 24',
        logoInitials: 'NV',
        backgroundColor: '#07080B',
        services: [
          {
            id: 'nv-s1',
            title: 'جلسة تشخيص النمو وإعادة هيكلة العروض',
            duration: 60,
            priceTRY: 5400,
            priceUSD: 150,
            description: 'تحليل شامل لقنوات الإيرادات وتسعير الخدمات وخارطة طريق للربع القادم.',
            active: true,
          },
          {
            id: 'nv-s2',
            title: 'استشارات التوسع التنفيذي للشركات B2B',
            duration: 90,
            priceTRY: 9000,
            priceUSD: 250,
            description: 'بناء منظومة المبيعات عالية القيمة وتطوير التموضع المؤسسي.',
            active: true,
          },
          {
            id: 'nv-s3',
            title: 'مرافقة مجلس الإدارة والاستراتيجية السنوية',
            duration: 120,
            priceTRY: 14400,
            priceUSD: 400,
            description: 'مراجعة شهرية لمؤشرات الأداء وقرارات التوسع الإقليمي.',
            active: true,
          },
        ],
        staffMembers: [
          { id: 'nv-st1', name: 'طارق المنصور', role: 'شريك استراتيجي أول', bio: 'خبرة 14 عاماً في قيادة نمو شركات B2B في الشرق الأوسط وأوروبا.', active: true },
          { id: 'nv-st2', name: 'ليان السالم', role: 'مديرة هيكلة الإيرادات', bio: 'متخصصة في بناء أنظمة التسعير والاستحواذ للمؤسسات.', active: true },
        ],
        reviews: [
          { id: 'nv-r1', authorName: 'كريم ع. — مؤسس شركة تقنية', rating: 5, comment: 'خلال 90 يوماً فقط ارتفع متوسط قيمة الصفقة لدينا بنسبة 62% بفضل إعادة هيكلة العرض.', source: 'عميل مؤسسي', date: today, active: true },
          { id: 'nv-r2', authorName: 'سارة ح. — مديرة تنفيذية', rating: 5, comment: 'وضوح استثنائي في الأرقام وخارطة تنفيذ عملية بعيداً عن الكلام النظري.', source: 'Google', date: today, active: true },
        ],
        offers: [
          { id: 'nv-o1', title: 'مراجعة استراتيجية أولية مغلقة للشركات المؤهلة', badge: 'مقاعد محدودة', details: 'تقييم مباشر لهيكل المبيعات والتسعير عبر اجتماع تنفيذي خاص.', validUntil: addDaysISO(today, 30), active: true },
        ],
        faqs: [
          { id: 'nv-f1', question: 'هل تعملون مع الشركات خارج الدولة؟', answer: 'نعم، نقدم جلسات استشارية ومرافقة تنفيذية عن بُعد وحضورياً للعملاء في الخليج وتركيا وأوروبا.', active: true },
        ],
      };
    case 'specialty-cafe':
      return {
        name: 'قاف كافيه للقهوة المختصة',
        nameTR: 'Qaf Nitelikli Kahve',
        nameEN: 'Qaf Specialty Café',
        tagline: 'قهوة أرابيكا مختصة محمّصة بعناية — أصالة الضيافة بروح عصرية',
        taglineTR: 'Özenle kavrulmuş Arabica çekirdekleri — modern misafirperverlik',
        taglineEN: 'Crafted Arabica specialty coffee — modern heritage, poured daily',
        description:
          'علامة قهوة مختصة تجمع بين حبوب الأرابيكا المختارة بعناية، تحضير القهوة المقطّرة والماتشا اليابانية، وخدمة بار القهوة المتنقل للفعاليات والمناسبات الخاصة.',
        descriptionTR:
          'Seçkin Arabica çekirdekleri, el yapımı filtre kahve ve Japon matcha barı ile kurumsal etkinliklere özel mobil kahve deneyimi sunuyoruz.',
        descriptionEN:
          'A modern specialty coffee house celebrating single-origin Arabica beans, ceremonial matcha, seasonal pours, and bespoke event catering.',
        city: 'دبي — جميرا',
        address: 'بوليفارد التصميم، الواجهة الشرقية',
        logoInitials: 'قاف',
        backgroundColor: '#FAF6F0',
        services: [
          { id: 'qf-s1', title: 'بار القهوة المختصة للفعاليات والشركات', duration: 120, priceTRY: 6480, priceUSD: 180, description: 'تجهيز بار متكامل مع باريستا محترف وتخصيص الأكواب بهوية فعاليتك.', active: true },
          { id: 'qf-s2', title: 'جلسة تذوق قهوة مختصة وتحميص خاص', duration: 45, priceTRY: 900, priceUSD: 25, description: 'تجربة تذوق 4 محاصيل موسمية بإشراف خبير التحميص.', active: true },
        ],
        catalogItems: [
          { id: 'qf-c1', category: 'مشروبات التوقيع', title: 'سبانيش لاتيه بالزعفران والكراميل', description: 'إسبريسو مزدوج محمّص متوسط مع حليب مخملي ولمسة زعفران طبيعي.', priceTRY: 220, imageUrl: coverUrl, active: true },
          { id: 'qf-c2', category: 'مشروبات التوقيع', title: 'آيس ماتشا يابانية فاخرة', description: 'ماتشا احتفالية من الدرجة الأولى مخفوقة يدوياً مع حليب الشوفان.', priceTRY: 240, imageUrl: coverUrl, active: true },
          { id: 'qf-c3', category: 'القهوة المقطّرة', title: 'V60 إثيوبيا ييرغاتشيف', description: 'نكهات ياسمين وخوخ أبيض بقوام ناعم ومتوازن.', priceTRY: 195, imageUrl: coverUrl, active: true },
          { id: 'qf-c4', category: 'الضيافة والفعاليات', title: 'بوكس ضيافة 12 كوب قهوة مختصة', description: 'تشكيلة باردة وساخنة جاهزة لاجتماعات المكاتب والجمعات العائلية.', priceTRY: 1450, imageUrl: coverUrl, active: true },
        ],
        reviews: [
          { id: 'qf-r1', authorName: 'نورة م.', rating: 5, comment: 'أجواء هادئة وتصميم المكان يفتح النفس، والماتشا والقهوة المقطرة ممتازة.', source: 'Google', date: today, active: true },
          { id: 'qf-r2', authorName: 'راشد ك.', rating: 5, comment: 'طلبنا بار القهوة لافتتاح معرضنا وكان التنظيم والطعم فوق المتوقع.', source: 'عميل مؤكد', date: today, active: true },
        ],
        offers: [
          { id: 'qf-o1', title: 'خصم 15% على باقات بار القهوة للشركات', badge: 'عرض الفعاليات', details: 'يشمل طاقم الباريستا وقائمة الإسبريسو والماتشا الكاملة.', validUntil: addDaysISO(today, 30), active: true },
        ],
        faqs: [
          { id: 'qf-f1', question: 'هل تتوفر خدمة القهوة الخارجية للمناسبات؟', answer: 'نعم، نوفر بار قهوة مختصة متنقل للمعارض وحفلات الاستقبال واجتماعات الشركات.', active: true },
        ],
      };
    case 'pediatric-dental':
      return {
        name: 'عيادة بسمة الصغار لطب أسنان الأطفال',
        nameTR: 'Minik Gülüşler Çocuk Diş Kliniği',
        nameEN: 'Little Joy Pediatric Dental',
        tagline: 'نجعل زيارة طبيب الأسنان تجربة ممتعة ومريحة وخالية من الخوف لطفلك',
        taglineTR: 'Çocuğunuz için diş hekimi ziyaretlerini eğlenceli ve stressiz hale getiriyoruz',
        taglineEN: 'Making every dental visit joyful, gentle, and stress-free for kids',
        description:
          'عيادة متخصصة في رعاية أسنان الأطفال واليافعين ضمن بيئة مرحة ومصممة خصيصاً لتبديد القلق، بإشراف أطباء متخصصين وبأحدث التقنيات اللطيفة.',
        descriptionTR:
          'Çocuklara özel tasarlanmış neşeli ve güvenli kliniğimizde koruyucu diş hekimliği, ağrısız tedaviler ve güler yüzlü uzman ekibimizle hizmet veriyoruz.',
        descriptionEN:
          'Specialized pediatric dentistry in a warm, playful clinic where every little smile is cared for gently with modern kid-friendly technology.',
        city: 'إسطنبول — نيشانتاشي',
        address: 'مجمع العائلة الطبي، الطابق الثاني',
        logoInitials: 'بسمة',
        backgroundColor: '#F0FDFA',
        services: [
          { id: 'pd-s1', title: 'الفحص الوقائي الأول وتقييم نمو الأسنان', duration: 30, priceTRY: 900, priceUSD: 25, description: 'جلسة تعارف لطيفة للطفل مع فحص شامل وتوجيهات العناية اليومية للأهل.', active: true },
          { id: 'pd-s2', title: 'تطبيق الفلورايد والسادّات الوقائية', duration: 30, priceTRY: 1260, priceUSD: 35, description: 'حماية فعّالة للأسنان اللبنية والدائمة من التسوس دون أي ألم.', active: true },
          { id: 'pd-s3', title: 'علاج التسوس اللطيف وتقويم الأطفال المبكر', duration: 45, priceTRY: 2160, priceUSD: 60, description: 'علاج مريح مع شاشة كرتون وهدايا تشجيعية لكل بطل صغير.', active: true },
        ],
        staffMembers: [
          { id: 'pd-st1', name: 'د. ريم الخوري', role: 'أخصائية طب أسنان الأطفال', bio: 'خبرة 11 عاماً في التعامل اللطيف مع الأطفال وتبديد رهبة العيادة.', active: true },
          { id: 'pd-st2', name: 'د. عمر يلدز', role: 'أخصائي التقويم الوقائي', bio: 'متخصص في متابعة نمو الفكين والتقويم المبكر للأطفال.', active: true },
        ],
        reviews: [
          { id: 'pd-r1', authorName: 'أم آدم', rating: 5, comment: 'أول مرة ابني يدخل عيادة أسنان وهو يضحك ويسأل متى نرجع مرة ثانية!', source: 'Google', date: today, active: true },
          { id: 'pd-r2', authorName: 'والدة سلمى', rating: 5, comment: 'الدكتورة صبورة جداً ومنطقة اللعب خلت بنتي مرتاحة تماماً.', source: 'عميلة مؤكدة', date: today, active: true },
        ],
        offers: [
          { id: 'pd-o1', title: 'باقة العودة للمدارس: فحص شامل + تنظيف وقائي', badge: 'هدية للأبطال', details: 'تشمل شهادة شجاعة وفرشاة أسنان مجانية لكل طفل.', validUntil: addDaysISO(today, 30), active: true },
        ],
        faqs: [
          { id: 'pd-f1', question: 'ما هو العمر المناسب لأول زيارة لطبيب أسنان الأطفال؟', answer: 'ينصح بزيارة الفحص الأولى عند ظهور السن الأول أو إتمام الطفل عامه الأول للتعود المبكر.', active: true },
        ],
      };
    case 'classic-motors':
      return {
        name: 'أوتو هيريتيج للسيارات الكلاسيكية',
        nameTR: 'AutoHeritage Klasik Otomobil Galerisi',
        nameEN: 'AutoHeritage Classic Motors',
        tagline: 'المستقبل يولد من الأصالة — معرض مقتني السيارات الكلاسيكية النادرة',
        taglineTR: 'Geçmişin zarafeti, koleksiyonerler için seçkin klasik otomobiller',
        taglineEN: 'Where timeless automotive art meets curated collector heritage',
        description:
          'معرض متخصص في اقتناء وبيع وتوفير السيارات الكلاسيكية النادرة بحالة متحفية موثّقة، للمقتنين الذين يرون في السيارة قطعة فنية وهوية خالدة.',
        descriptionTR:
          'Nadir klasik otomobillerin alım, satım ve uluslararası tedarikinde koleksiyonerlere özel şeffaf ekspertiz ve müze kalitesinde hizmet sunuyoruz.',
        descriptionEN:
          'An exclusive classic car gallery dedicated to buying, selling, and globally sourcing museum-grade vintage automobiles for discerning collectors.',
        city: 'جدة — الواجهة البحرية',
        address: 'صالة أوتو هيريتيج الخاصة، حي الشاطئ',
        logoInitials: 'AH',
        backgroundColor: '#0B0A09',
        services: [
          { id: 'cm-s1', title: 'توفير سيارة كلاسيكية حسب الطلب من أوروبا واليابان', duration: 60, priceTRY: 7200, priceUSD: 200, description: 'بحث وفحص فني وتوثيق تاريخ السيارة حتى التسليم والميناء.', active: true },
          { id: 'cm-s2', title: 'تقييم وعرض سيارة كلاسيكية للبيع في المعرض', duration: 45, priceTRY: 3600, priceUSD: 100, description: 'تصوير استوديو احترافي وعرض حصري لشبكة المقتنين.', active: true },
        ],
        catalogItems: [
          { id: 'cm-c1', category: 'مجموعة المقتنين', title: '1967 Gran Turismo Coupé — Silver Bronze', description: 'حالة أصلية موثّقة بالكامل مع سجل صيانة أوروبي كامل وممشى منخفض.', priceTRY: 0, imageUrl: coverUrl, active: true },
          { id: 'cm-c2', category: 'مجموعة المقتنين', title: '1973 Heritage Roadster — Obsidian Black', description: 'مجدّدة بالكامل وفق مواصفات المصنع الأصلية مع شهادة أصالة.', priceTRY: 0, imageUrl: coverUrl, active: true },
          { id: 'cm-c3', category: 'خدمة التوفير الخاص', title: 'استشارة شراء وفحص قبل الاقتناء', description: 'تقرير فحص دقيق للهيكل والمحرك والوثائق قبل إتمام أي صفقة.', priceTRY: 5400, imageUrl: coverUrl, active: true },
        ],
        reviews: [
          { id: 'cm-r1', authorName: 'فيصل العتيبي — مقتني سيارات', rating: 5, comment: 'دقة استثنائية في الفحص والتوثيق، استلمت السيارة كما لو أنها خرجت من المصنع.', source: 'مقتنٍ مؤكد', date: today, active: true },
        ],
        offers: [
          { id: 'cm-o1', title: 'حجز معاينة خاصة في الصالة المغلقة', badge: 'دعوة خاصة', details: 'جولة فردية لمشاهدة المجموعة النادرة المتاحة حالياً.', validUntil: addDaysISO(today, 30), active: true },
        ],
        faqs: [
          { id: 'cm-f1', question: 'هل تشمل خدمة التوفير الشحن والتخليص؟', answer: 'نعم، نتابع الفحص الفني والشحن المؤمّن حتى تسليم السيارة في مدينتك.', active: true },
        ],
      };
    case 'wellness-product':
      return {
        name: 'ڤيتا بيور — مكمل الأداء النقي',
        nameTR: 'VitaPure — Saf Performans',
        nameEN: 'VitaPure — Pure Creatine Monohydrate',
        tagline: 'طاقة يومية نقية مدعومة بالعلم — تركيبة ألمانية 100% لنمط حياة متوازن',
        taglineTR: 'Her gün saf enerji — modern yaşam için %100 saf Alman kalitesi',
        taglineEN: 'Fueling your clarity & strength every day — 100% pure German-grade formula',
        description:
          'مكمل كرياتين مونوهيدرات ميكرونايزد فائق النقاء بجرعة 5 غرام يومياً، بدون إضافات أو نكهات صناعية، مصمم لدعم التركيز الذهني والأداء البدني اليومي.',
        descriptionTR:
          'Katkısız, mikronize saf kreatin monohidrat. Günlük 5g porsiyon ile odaklanma, kas gücü ve toparlanma için laboratuvar onaylı kalite.',
        descriptionEN:
          'Ultra-pure micronized creatine monohydrate delivering 5g per serving with zero fillers — lab-tested for daily focus, endurance, and recovery.',
        city: 'الرياض — توصيل لجميع المدن',
        address: 'متجر ڤيتا بيور الرسمي — شحن سريع خلال 24 ساعة',
        logoInitials: 'VP',
        backgroundColor: '#080C12',
        services: [
          { id: 'vp-s1', title: 'عبوة ڤيتا بيور الأصلية (60 حصة — 300غ)', duration: 0, priceTRY: 1440, priceUSD: 40, description: 'نقاء مختبري 99.9%، سريع الذوبان، يكفي لشهرين كاملين.', active: true },
          { id: 'vp-s2', title: 'باقة الثنائي الرياضي (عبوتان + شيكر فاخر)', duration: 0, priceTRY: 2520, priceUSD: 70, description: 'توفير 15% مع شحن مجاني وملعقة قياس دقيقة.', active: true },
        ],
        catalogItems: [
          { id: 'vp-c1', category: 'المنتج الرئيسي', title: 'ڤيتا بيور كرياتين نقي — 300 غرام', description: '60 حصة يومية · بدون سكر أو منكهات · مفحوص مخبرياً.', priceTRY: 1440, imageUrl: coverUrl, active: true },
          { id: 'vp-c2', category: 'الباقات', title: 'باقة التحول 4 أشهر (عبوتان)', description: 'الأكثر مبيعاً مع شحن مجاني فوري.', priceTRY: 2520, imageUrl: coverUrl, active: true },
        ],
        reviews: [
          { id: 'vp-r1', authorName: 'عبدالله ر.', rating: 5, comment: 'ذوبان ممتاز بدون أي طعم مزعج، لاحظت فرقاً واضحاً في التمرين والتركيز.', source: 'مشتري مؤكد', date: today, active: true },
          { id: 'vp-r2', authorName: 'مها س.', rating: 5, comment: 'التغليف فخم جداً والتوصيل وصل في أقل من يوم.', source: 'مشتري مؤكد', date: today, active: true },
        ],
        offers: [
          { id: 'vp-o1', title: 'شحن مجاني عند طلب باقة العبوتين', badge: 'الأكثر طلباً', details: 'اطلب مباشرة عبر واتساب مع الدفع عند الاستلام أو التحويل.', validUntil: addDaysISO(today, 30), active: true },
        ],
        faqs: [
          { id: 'vp-f1', question: 'كيف أستخدم المنتج يومياً؟', answer: 'امزج مكيالاً واحداً (5 غرام) مع كوب ماء أو عصير في أي وقت من اليوم.', active: true },
        ],
      };
    case 'industrial-energy':
      return {
        name: 'أكوا فلو لأنظمة المياه والطاقة',
        nameTR: 'AquaFlow Su Arıtma ve Enerji Sistemleri',
        nameEN: 'AquaFlow Water & Energy Solutions',
        tagline: 'حلول هندسية متقدمة لمعالجة المياه وأنظمة التبريد الموفّرة للطاقة منذ 2007',
        taglineTR: '2007’den beri endüstriyel su arıtma ve enerji verimli soğutma çözümleri',
        taglineEN: 'Trusted industrial water treatment & energy-efficient cooling systems since 2007',
        description:
          'شركة هندسية رائدة في تصميم وتوريد وتشغيل محطات تحلية ومعالجة المياه الصناعية، إعادة تدوير المياه، وأنظمة التبريد عالية الكفاءة للمصانع والفنادق والمستشفيات.',
        descriptionTR:
          'Fabrikalar, oteller ve sağlık tesisleri için ters ozmoz su arıtma sistemleri, atık su geri kazanımı ve yüksek verimli soğutma altyapıları kuruyoruz.',
        descriptionEN:
          'Leading engineering partner delivering reverse osmosis plants, wastewater recovery, and high-efficiency cooling infrastructures for industrial and commercial facilities.',
        city: 'القاهرة وإسطنبول — تغطية إقليمية',
        address: 'المنطقة الهندسية الصناعية، المبنى الإداري B',
        logoInitials: 'AF',
        backgroundColor: '#F8FAFC',
        services: [
          { id: 'af-s1', title: 'تصميم وتنفيذ محطات التحلية والتناضح العكسي (RO)', duration: 60, priceTRY: 0, priceUSD: 0, description: 'حلول مخصصة بطاقات إنتاجية من 10 إلى 5000 م³/يوم وفق المواصفات الدولية.', active: true },
          { id: 'af-s2', title: 'معالجة وإعادة استخدام المياه الصناعية', duration: 60, priceTRY: 0, priceUSD: 0, description: 'خفض استهلاك المياه بنسبة تصل إلى 65% مع التوافق البيئي الكامل.', active: true },
          { id: 'af-s3', title: 'عقود الصيانة الوقائية والدعم الهندسي 24/7', duration: 45, priceTRY: 0, priceUSD: 0, description: 'فحص دوري للأغشية والمضخات وجودة المياه مع استجابة ميدانية فورية.', active: true },
        ],
        catalogItems: [
          { id: 'af-c1', category: 'أنظمة المعالجة', title: 'محطة RO صناعية مدمجة', description: 'هيكل ستانلس ستيل 316 مع لوحة تحكم PLC ذكية ومراقبة عن بُعد.', priceTRY: 0, imageUrl: coverUrl, active: true },
          { id: 'af-c2', category: 'كفاءة الطاقة', title: 'وحدة تبريد مغلقة عالية الكفاءة', description: 'تقليل استهلاك الكهرباء بنسبة 30% في خطوط الإنتاج.', priceTRY: 0, imageUrl: coverUrl, active: true },
        ],
        reviews: [
          { id: 'af-r1', authorName: 'م. حسام ن. — مدير مصنع أغذية', rating: 5, comment: 'التزام كامل بالجدول الزمني وانخفاض ملحوظ في تكاليف الطاقة والمياه بعد التشغيل.', source: 'شريك صناعي', date: today, active: true },
        ],
        offers: [
          { id: 'af-o1', title: 'دراسة فنية وتحليل عينة مياه مجانية للمصانع', badge: 'استشارة هندسية', details: 'ارسل بيانات منشأتك للحصول على عرض فني ومالي مفصّل.', validUntil: addDaysISO(today, 30), active: true },
        ],
        faqs: [
          { id: 'af-f1', question: 'هل توفرون التنفيذ والتركيب خارج العاصمة؟', answer: 'نعم، نفّذنا أكثر من 240 مشروعاً في مختلف المدن الصناعية والمجمعات السياحية.', active: true },
        ],
      };
    case 'architecture-studio':
      return {
        name: 'استوديو مدى للعمارة والتصميم',
        nameTR: 'Mada Mimarlık ve Kentsel Tasarım',
        nameEN: 'Mada Architecture Studio',
        tagline: 'حيث تتجسّد الرؤية في الفضاء — تصميم معماري يصنع الغد',
        taglineTR: 'Vizyonun forma dönüştüğü yer — yarını şekillendiren mimari tasarım',
        taglineEN: 'Where vision takes form and places inspire — design that shapes tomorrow',
        description:
          'مكتب معماري وتخطيط عمراني يجمع بين الدقة الوظيفية والجمال النحتي في تصميم المخططات الشاملة، المشاريع متعددة الاستخدام، والأبراج المعاصرة.',
        descriptionTR:
          'Master planlama, karma kullanımlı yapılar ve yüksek katlı mimari projelerde işlevselliği, sürdürülebilirliği ve zamansız estetiği birleştiriyoruz.',
        descriptionEN:
          'An architectural monograph studio crafting integrated master plans, mixed-use destinations, and iconic contemporary high-rise developments.',
        city: 'الرياض ودبي',
        address: 'حي التصميم المعماري، استوديو 14',
        logoInitials: 'مدى',
        backgroundColor: '#101010',
        services: [
          { id: 'md-s1', title: '01 · التخطيط العمراني الشامل (Master Planning)', duration: 60, priceTRY: 0, priceUSD: 0, description: 'تنظيم استعمالات الأراضي والحركة ومراحل التطوير لبناء مجتمعات متكاملة ومستدامة.', active: true },
          { id: 'md-s2', title: '02 · المشاريع متعددة الاستخدام (Mixed Use)', duration: 60, priceTRY: 0, priceUSD: 0, description: 'تخطيط فراغي مبتكر يوازن بين الجدوى الاستثمارية والجمال المعماري والاستدامة.', active: true },
          { id: 'md-s3', title: '03 · تصميم الأبراج والمباني الشاهقة (High-Rise)', duration: 60, priceTRY: 0, priceUSD: 0, description: 'واجهات أيقونية وكفاءة إنشائية وبيئية تمنح المشروع حضوراً بارزاً في أفق المدينة.', active: true },
        ],
        staffMembers: [
          { id: 'md-st1', name: 'م. طارق الشريف', role: 'المعماري المؤسس', bio: 'قيادة مشاريع عمرانية وثقافية كبرى في الشرق الأوسط.', active: true },
        ],
        catalogItems: [
          { id: 'md-c1', category: 'مشاريع مختارة', title: 'برج الأفق الثقافي — خرسانة وحجر جيري', description: 'مبنى متعدد الاستخدام يمزج الضوء الطبيعي بالخطوط الهندسية الصافية.', priceTRY: 0, imageUrl: coverUrl, active: true },
          { id: 'md-c2', category: 'مشاريع مختارة', title: 'مخطط حي الواحة الحضري', description: 'مجتمع متكامل بمساحات مشاة مظللة واستدامة مناخية.', priceTRY: 0, imageUrl: coverUrl, active: true },
        ],
        reviews: [
          { id: 'md-r1', authorName: 'شركة إعمار الشرق للتطوير', rating: 5, comment: 'رؤية معمارية رفيعة ودقة استثنائية في المخططات التنفيذية والجدوى.', source: 'مطور عقاري', date: today, active: true },
        ],
        offers: [
          { id: 'md-o1', title: 'جلسة مناقشة فكرة المشروع والمخطط المبدئي', badge: 'مواعيد المشاريع', details: 'تواصل معنا لاستعراض ملف أعمالنا وتحديد نطاق التصميم.', validUntil: addDaysISO(today, 30), active: true },
        ],
        faqs: [
          { id: 'md-f1', question: 'هل تشمل خدماتكم التصميم الداخلي والإشراف؟', answer: 'نعم، نقدم حلولاً متكاملة من المخطط العام وحتى التفاصيل المعمارية والتصميم الداخلي.', active: true },
        ],
      };
    case 'retro-cyberpunk':
      return {
        name: 'نيون أركيد لاونج',
        nameTR: 'Neon Arcade Lounge',
        nameEN: 'Neon Arcade Lounge',
        tagline: 'محطات لعب فائقة السرعة بتجربة نيون ريترو متكاملة',
        taglineTR: 'Retro-fütüristik atmosferde yüksek hızlı RTX oyun istasyonları',
        taglineEN: 'Ultra-fast RTX gaming rigs in a retro cyberpunk neon arena',
        description:
          'صالة رياضات إلكترونية وبث مباشر مجهزة بشاشات 240Hz OLED، كروت RTX 4080، غرف VIP للفرق، واستوديو بث احترافي بدقة 4K.',
        descriptionTR:
          '240Hz OLED monitörler, RTX 4080 sistemler, özel takım VIP odaları ve 4K yayıncı kabinleriyle donatılmış e-spor ve gaming lounge.',
        descriptionEN:
          'Esports lounge and creator arena equipped with 240Hz OLED monitors, RTX 4080 workstations, private squad VIP rooms, and 4K streaming booths.',
        city: 'إسطنبول — كاديكوي',
        address: 'شارع التكنولوجيا، الطابق الأرضي — كاديكوي',
        logoInitials: 'NA',
        backgroundColor: '#080A0F',
        services: [
          { id: 'nc-s1', title: 'تذكرة ساعة واحدة — المحطة المفتوحة 240Hz', duration: 60, priceTRY: 140, priceUSD: 4, description: 'جلسة لعب فردية أو جماعية على أجهزة RTX 4080 عالية الأداء.', active: true },
          { id: 'nc-s2', title: 'باقة الليلة الكاملة (6 ساعات متواصلة)', duration: 360, priceTRY: 590, priceUSD: 17, description: 'تمديد ليلي متواصل مع مشروب طاقة مجاني وأولوية المقاعد.', active: true },
          { id: 'nc-s3', title: 'غرفة VIP خاصة للفرق والبث (5 لاعبين)', duration: 120, priceTRY: 1450, priceUSD: 42, description: 'مقصورة معزولة صوتياً للتدريب التنافسي أو البث المباشر.', active: true },
        ],
        staffMembers: [
          { id: 'nc-st1', name: 'كريم ديمير', role: 'منسق البطولات والبث', bio: 'إدارة بطولات الفرق الأسبوعية وإعداد محطات البث.', active: true },
        ],
        catalogItems: [
          { id: 'nc-c1', category: 'معدات وتجهيزات', title: 'محطة اللعب الرئيسية — RTX 4080 & 240Hz OLED', description: 'لوحة مفاتيح ميكانيكية وماوس احترافي بزمن استجابة فائق.', priceTRY: 140, imageUrl: coverUrl, active: true },
          { id: 'nc-c2', category: 'كابينة البث', title: 'استوديو بث 4K مع إضاءة نيون مخصصة', description: 'كاميرا احترافية، ميكروفون بودكاست، وربط ألياف 10 Gbps.', priceTRY: 420, imageUrl: coverUrl, active: true },
        ],
        reviews: [
          { id: 'nc-r1', authorName: 'طارق المنصور', rating: 5, comment: 'أفضل زمن استجابة وشاشات في إسطنبول، والأجواء النيون في الصالة رهيبة جداً.', source: 'خرائط جوجل', date: today, active: true },
        ],
        offers: [
          { id: 'nc-o1', title: 'عرض دوري الجمعة: 4 ساعات بسعر 3 لفرق الخماسي', badge: 'بطولات الأسبوع', details: 'خصم فوري عند حجز 5 محطات متجاورة مساء الجمعة والسبت.', validUntil: addDaysISO(today, 30), active: true },
        ],
        faqs: [
          { id: 'nc-f1', question: 'هل يلزم حجز مسبق لغرف VIP أو استوديو البث؟', answer: 'يفضل الحجز قبل الموعد بـ 3 ساعات لضمان تجهيز الألعاب وإعدادات البث الخاصة بك.', active: true },
        ],
      };
    default:
      return null;
  }
}

export function buildPresetPreviewTenant(preset: IndustryPreset): Tenant {
  const today = todayISO();
  const coverByTemplate: Record<WebsiteTemplate, string> = {
    'corporate-store': COVER_PRESETS[0].url,
    'luxury-salon': COVER_PRESETS[1].url,
    'medical-clinic': COVER_PRESETS[3].url,
    'hospitality-cafe': COVER_PRESETS[4].url,
    'real-estate-pro': COVER_PRESETS[5].url,
    'print-studio': COVER_PRESETS[0].url,
    'education-academy': COVER_PRESETS[5].url,
    'consulting-law': COVER_PRESETS[5].url,
    'executive-advisory': '/stock/sig-advisory.webp',
    'specialty-cafe': '/stock/sig-cafe.webp',
    'pediatric-dental': '/stock/sig-dental-clinic.webp',
    'classic-motors': '/stock/sig-motors.webp',
    'wellness-product': '/stock/sig-wellness.webp',
    'industrial-energy': '/stock/sig-energy.webp',
    'architecture-studio': '/stock/sig-arch.webp',
    'retro-cyberpunk': '/stock/sig-cyberpunk.webp',
  };
  const themeByTemplate: Record<WebsiteTemplate, Tenant['theme']> = {
    'corporate-store': 'dark-luxury',
    'luxury-salon': 'dark-luxury',
    'medical-clinic': 'light-clinic',
    'hospitality-cafe': 'royal-warm',
    'real-estate-pro': 'dark-luxury',
    'print-studio': 'dark-luxury',
    'education-academy': 'emerald-modern',
    'consulting-law': 'emerald-modern',
    'executive-advisory': 'dark-luxury',
    'specialty-cafe': 'royal-warm',
    'pediatric-dental': 'light-clinic',
    'classic-motors': 'dark-luxury',
    'wellness-product': 'dark-luxury',
    'industrial-energy': 'light-clinic',
    'architecture-studio': 'dark-luxury',
    'retro-cyberpunk': 'dark-luxury',
  };
  const accentByTemplate: Record<WebsiteTemplate, string> = {
    'corporate-store': '#f59e0b',
    'luxury-salon': '#f59e0b',
    'medical-clinic': '#0f766e',
    'hospitality-cafe': '#9f1239',
    'real-estate-pro': '#d97706',
    'print-studio': '#ea580c',
    'education-academy': '#2563eb',
    'consulting-law': '#059669',
    'executive-advisory': '#e2e8f0',
    'specialty-cafe': '#b45309',
    'pediatric-dental': '#0ea5e9',
    'classic-motors': '#c69c6d',
    'wellness-product': '#10b981',
    'industrial-energy': '#0284c7',
    'architecture-studio': '#d4a373',
    'retro-cyberpunk': '#22d3ee',
  };

  const coverUrl = coverByTemplate[preset.templateId] || COVER_PRESETS[0].url;
  const sig = getSignaturePresetProfile(preset.templateId, today, coverUrl);
  const initials = sig?.logoInitials || preset.name.trim().slice(0, 2) || 'نم';
  const sigNameAR = sig?.name || `نموذج ${preset.name}`;
  const sigNameEN = sig?.nameEN || `${preset.name} Demo`;
  const sigNameTR = sig?.nameTR || `Örnek ${preset.name}`;
  const sigCity = sig?.city || 'إسطنبول';
  const sigHtml = registeredSignatureBuilder
    ? registeredSignatureBuilder(preset.templateId, {
        nameAR: sigNameAR,
        nameEN: sigNameEN,
        nameTR: sigNameTR,
        city: sigCity,
        phone: '+90 534 888 1234',
        whatsapp: '905348881234',
        coverImage: coverUrl,
      })
    : null;

  return {
    id: `preview-${preset.id}`,
    ownerUid: `preview-${preset.id}`,
    ownerEmail: 'preview@platform.local',
    slug: preset.id,
    name: sig?.name || `نموذج ${preset.name}`,
    nameTR: sig?.nameTR || `Örnek ${preset.name}`,
    nameEN: sig?.nameEN || `${preset.name} Demo`,
    tagline: sig?.tagline || preset.summary,
    taglineTR: sig?.taglineTR,
    taglineEN: sig?.taglineEN,
    category: preset.category,
    description: sig?.description || preset.summary,
    descriptionTR: sig?.descriptionTR,
    descriptionEN: sig?.descriptionEN,
    city: sig?.city || 'إسطنبول',
    address: sig?.address || 'إسطنبول — نموذج معاينة القالب الاحترافي',
    phone: '+90 534 888 1234',
    whatsapp: '905348881234',
    coverImage: coverUrl,
    logoInitials: initials,
    templateId: preset.templateId,
    theme: themeByTemplate[preset.templateId] || 'dark-luxury',
    accentColor: accentByTemplate[preset.templateId] || '#f59e0b',
    backgroundColor: sig?.backgroundColor || '',
    turkishEnabled: preset.modules.allowTurkishLang,
    englishEnabled: preset.modules.allowTurkishLang,
    reviewsEnabled: preset.modules.allowReviews,
    staffBookingEnabled: preset.modules.allowStaffBooking,
    menuCatalogEnabled: preset.modules.allowMenuCatalog,
    offersFaqEnabled: preset.modules.allowOffersFaq,
    planId: preset.recommendedPlan,
    permissions: {
      bookingChannel: preset.bookingChannel,
      allowScheduleControl: preset.modules.allowScheduleControl,
      allowTurkishLang: preset.modules.allowTurkishLang,
      allowReviews: preset.modules.allowReviews,
      allowStaffBooking: preset.modules.allowStaffBooking,
      allowMenuCatalog: preset.modules.allowMenuCatalog,
      allowOffersFaq: preset.modules.allowOffersFaq,
      allowAnalytics: preset.modules.allowAnalytics,
      allowGallery: true,
      allowVisitTypes: preset.modules.allowVisitTypes,
      whatsappAutoRedirect: false,
      allowCustomDomain: true,
    },
    subscriptionStatus: 'active',
    subscriptionEnd: addDaysISO(today, 30),
    createdAt: today,
    visitCount: 0,
    services: sig?.services || [
      {
        id: 'prev-srv-1',
        title: preset.highlights[0] || 'الباقة الأساسية المميزة',
        duration: preset.bookingChannel === 'none' ? 0 : 45,
        priceTRY: 650,
        priceUSD: 18,
        description: preset.summary,
        active: true,
      },
      {
        id: 'prev-srv-2',
        title: preset.highlights[1] || 'خدمة VIP متكاملة',
        duration: preset.bookingChannel === 'none' ? 0 : 60,
        priceTRY: 1150,
        priceUSD: 32,
        description: 'خدمة نموذجية توضح طريقة عرض الأسعار والتفاصيل للعملاء.',
        active: true,
      },
    ],
    gallery: [
      {
        id: 'prev-gal-1',
        url: coverUrl,
        caption: sig?.name || `معاينة ${preset.name}`,
      },
    ],
    reviews: sig?.reviews || [
      {
        id: 'prev-rev-1',
        authorName: 'عميل تجريبي',
        rating: 5,
        comment: 'تصميم منظم وسريع الاستجابة على الكمبيوتر والآيباد والجوال.',
        source: 'Google',
        date: today,
        active: true,
      },
    ],
    staffMembers:
      sig?.staffMembers ||
      (preset.modules.allowStaffBooking
        ? [
            {
              id: 'prev-stf-1',
              name: 'المختص الرئيسي',
              role: preset.category,
              bio: 'خبرة مهنية عالية وجودة خدمة ممتازة.',
              active: true,
            },
          ]
        : []),
    catalogItems:
      sig?.catalogItems ||
      (preset.modules.allowMenuCatalog
        ? [
            {
              id: 'prev-cat-1',
              category: 'الأكثر طلباً',
              title: preset.highlights[0] || 'منتج مميز',
              description: preset.summary,
              priceTRY: 750,
              imageUrl: coverUrl,
              active: true,
            },
          ]
        : []),
    offers:
      sig?.offers ||
      (preset.modules.allowOffersFaq
        ? [
            {
              id: 'prev-off-1',
              title: 'عرض ترحيبي خاص لعملاء القالب',
              badge: 'عرض مميز',
              details: preset.highlights.join(' · '),
              validUntil: addDaysISO(today, 30),
              active: true,
            },
          ]
        : []),
    faqs:
      sig?.faqs ||
      (preset.modules.allowOffersFaq
        ? [
            {
              id: 'prev-faq-1',
              question: 'هل يتوافق الموقع مع الجوال والتابلت؟',
              answer: 'نعم، يعمل القالب بسلاسة تامة على الجوال والآيباد والكمبيوتر.',
              active: true,
            },
          ]
        : []),
    schedule: {
      workingDays: [0, 1, 2, 3, 4, 5, 6],
      startTime: '09:30',
      endTime: '21:30',
      slotIntervalMinutes: 30,
      closedDates: [],
      blockedSlots: {},
      paused: false,
    },
    ...(sigHtml ? { useCustomHtml: true, customHtml: sigHtml } : {}),
  };
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function nowTimestamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

export function appendAuditLog(
  state: PlatformState,
  entry: Omit<AuditLogEntry, 'id' | 'timestamp'>
): PlatformState {
  const log: AuditLogEntry = {
    id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: nowTimestamp(),
    ...entry,
  };
  return {
    ...state,
    auditLogs: [log, ...(state.auditLogs || [])].slice(0, 200),
  };
}

export function createInvoiceRecord(
  state: PlatformState,
  payload: {
    tenantId: string;
    tenantName: string;
    planId: 'starter' | 'booking_pro' | 'enterprise';
    planName: string;
    amountTRY: number;
    paymentMethod: PaymentMethod;
    status: InvoiceStatus;
    periodLabel: string;
    notes?: string;
  }
): PlatformState {
  const count = (state.invoices || []).length + 101;
  const inv: InvoiceRecord = {
    id: `inv-${Date.now()}`,
    invoiceNumber: `INV-${new Date().getFullYear()}-${String(count).padStart(4, '0')}`,
    issuedAt: todayISO(),
    ...payload,
  };
  return {
    ...state,
    invoices: [inv, ...(state.invoices || [])],
  };
}

export function addDaysISO(baseDateISO: string, days: number): string {
  const [y, m, d] = baseDateISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function daysRemaining(endISO: string): number {
  const today = new Date(todayISO() + 'T00:00:00');
  const end = new Date(endISO + 'T00:00:00');
  const diff = end.getTime() - today.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function getEffectiveSubscriptionState(
  tenant: Tenant
): 'active' | 'expired' | 'suspended' {
  if (tenant.subscriptionStatus === 'suspended') return 'suspended';
  if (tenant.subscriptionEnd < todayISO()) return 'expired';
  return 'active';
}

export function isTenantActiveForBooking(tenant: Tenant): boolean {
  return getEffectiveSubscriptionState(tenant) === 'active';
}

export function generateTimeSlotsForDate(
  tenant: Tenant,
  dateISO: string,
  bookings: Booking[]
): { time: string; booked: boolean; blockedByOwner: boolean }[] {
  if (tenant.schedule.paused) return [];

  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday = dt.getDay();

  if (!tenant.schedule.workingDays.includes(weekday)) return [];
  if (tenant.schedule.closedDates.includes(dateISO)) return [];

  const [startH, startM] = tenant.schedule.startTime.split(':').map(Number);
  const [endH, endM] = tenant.schedule.endTime.split(':').map(Number);
  const startMinutes = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;
  const step = tenant.schedule.slotIntervalMinutes || 30;

  const shouldCheckBooked = tenant.permissions?.bookingChannel === 'platform';
  const takenTimes = shouldCheckBooked
    ? new Set(
        bookings
          .filter(
            (b) =>
              b.tenantId === tenant.id &&
              b.date === dateISO &&
              b.status !== 'cancelled'
          )
          .map((b) => b.time)
      )
    : new Set<string>();

  const ownerBlocked = new Set(tenant.schedule.blockedSlots?.[dateISO] || []);

  const slots: { time: string; booked: boolean; blockedByOwner: boolean }[] = [];
  for (let mins = startMinutes; mins < endMinutes; mins += step) {
    const hh = String(Math.floor(mins / 60)).padStart(2, '0');
    const mm = String(mins % 60).padStart(2, '0');
    const label = `${hh}:${mm}`;
    const isBlocked = ownerBlocked.has(label);
    slots.push({
      time: label,
      booked: takenTimes.has(label) || isBlocked,
      blockedByOwner: isBlocked,
    });
  }
  return slots;
}

export function formatTimeArabic(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'م' : 'ص';
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${String(h12).padStart(2, '0')}:${mStr} ${period}`;
}

export function formatTimeEnglish(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${String(h12).padStart(2, '0')}:${mStr} ${period}`;
}

export function formatTimeByLang(hhmm: string, lang: AppLanguage): string {
  if (lang === 'tr') return hhmm;
  if (lang === 'en') return formatTimeEnglish(hhmm);
  return formatTimeArabic(hhmm);
}

export function slugifyArabicOrLatin(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return cleaned.length >= 3 ? cleaned : `biz-${Date.now().toString().slice(-6)}`;
}

function createShowcaseTenant(today: string): Tenant {
  return {
    id: 'tenant-showroom',
    ownerUid: 'uid-showroom-00',
    ownerEmail: 'store@darnokhba.com',
    slug: 'dar-al-nokhba-store',
    customDomain: 'darnokhba.com',
    name: 'دار النخبة للعطور والهدايا الفاخرة',
    nameTR: 'Dar Al Nokhba Lüks Parfüm & Hediye',
    nameEN: 'Dar Al Nokhba Luxury Perfumes & Gifts',
    tagline: 'عطور شرقية وهدايا تنفيذية بتغليف فاخر للشركات والأفراد',
    taglineTR: 'Bireysel ve kurumsal özel tasarım oryantal parfümler ve lüks hediye kutuları',
    taglineEN: 'Bespoke oriental perfumes and executive luxury gift boxes for individuals & corporations',
    category: 'متجر وشركة',
    description:
      'دار متخصصة في العطور الشرقية والعود الملكي والهدايا التنفيذية الفاخرة في إسطنبول، مع تغليف مخصص للشركات وتوصيل سريع لكافة المناطق.',
    descriptionTR:
      'İstanbul Nişantaşı’nda özel tasarım oryantal parfümler, kraliyet ud koleksiyonları ve kurumsal hediye paketleri sunan butik parfüm evi.',
    descriptionEN:
      'Boutique perfume house in Nisantasi, Istanbul specializing in royal oud, oriental fragrances, and bespoke corporate luxury gifts with fast delivery.',
    city: 'إسطنبول — نيشانتاشي',
    address: 'شارع عبدي إيبكجي، صالة العرض الرئيسية، الطابق الأرضي',
    phone: '+90 530 777 5544',
    whatsapp: '',
    socialUrl: 'https://instagram.com/darnokhba.tr',
    socialLinks: {
      instagram: 'https://instagram.com/darnokhba.tr',
      facebook: 'https://facebook.com/darnokhba',
      tiktok: 'https://tiktok.com/@darnokhba',
      maps: 'https://maps.google.com/?q=Nisantasi+Istanbul',
    },
    coverImage: '/stock/darnokhba/meeting-7.webp',
    logoInitials: 'دن',
    templateId: 'corporate-store',
    theme: 'dark-luxury',
    accentColor: '#7c3aed',
    useCustomHtml: false,
    customHtml: undefined,
    turkishEnabled: true,
    reviewsEnabled: true,
    staffBookingEnabled: false,
    menuCatalogEnabled: true,
    offersFaqEnabled: true,
    planId: 'starter',
    permissions: {
      bookingChannel: 'none',
      allowScheduleControl: false,
      allowTurkishLang: true,
      allowReviews: true,
      allowStaffBooking: false,
      allowMenuCatalog: true,
      allowOffersFaq: true,
      allowAnalytics: true,
      allowGallery: true,
      allowVisitTypes: false,
      whatsappAutoRedirect: false,
      allowCustomDomain: true,
    },
    subscriptionStatus: 'active',
    subscriptionEnd: addDaysISO(today, 180),
    createdAt: addDaysISO(today, -30),
    visitCount: 0,
    schedule: {
      workingDays: [0, 1, 2, 3, 4, 5, 6],
      startTime: '10:00',
      endTime: '22:00',
      slotIntervalMinutes: 30,
      closedDates: [],
      blockedSlots: {},
      paused: false,
    },
    gallery: [
      {
        id: 'gal-sh1',
        url: '/stock/boutique-showroom.webp',
        caption: 'صالة العرض الرئيسية — نيشانتاشي إسطنبول',
      },
      {
        id: 'gal-sh2',
        url: '/stock/consulting-office.webp',
        caption: 'جناح استقبال الشركات والطلبات الخاصة',
      },
      {
        id: 'gal-sh3',
        url: '/stock/restaurant-lounge.webp',
        caption: 'ركن الضيافة وتجربة العطور الملكية',
      },
    ],
    reviews: [
      {
        id: 'rev-sh1',
        authorName: 'أحمد السليمان',
        rating: 5,
        comment: 'تغليف فخم جداً وثبات العطور مذهل، جهّزوا هدايا شركتنا في وقت قياسي.',
        source: 'Google',
        date: addDaysISO(today, -6),
        active: true,
      },
      {
        id: 'rev-sh2',
        authorName: 'Selin Demir',
        rating: 5,
        comment: 'Harika bir mağaza ve çok kaliteli kokular. Kurumsal hediyelerimiz için teşekkürler.',
        source: 'Google',
        date: addDaysISO(today, -12),
        active: true,
      },
      {
        id: 'rev-sh3',
        authorName: 'ندى العلي',
        rating: 5,
        comment: 'تعامل راقي وسرعة في التوصيل داخل إسطنبول، أنصح بمجموعة العود الملكي.',
        source: 'عميل مؤكد',
        date: addDaysISO(today, -19),
        active: true,
      },
    ],
    services: [
      {
        id: 'srv-sh1',
        title: 'مجموعة العود الملكي المعتّق (100 مل)',
        duration: 0,
        priceTRY: 1850,
        priceUSD: 55,
        description: 'خلاصة عود كمبودي فاخر مع علبة خشبية محفورة بالليزر.',
        active: true,
      },
      {
        id: 'srv-sh2',
        title: 'صناديق هدايا الشركات والمناسبات',
        duration: 0,
        priceTRY: 2900,
        priceUSD: 88,
        description: 'تجهيز وتغليف فاخر بشعار شركتك مع بطاقات إهداء مخصصة.',
        active: true,
      },
      {
        id: 'srv-sh3',
        title: 'تصميم عطر خاص (Bespoke Signature)',
        duration: 0,
        priceTRY: 4200,
        priceUSD: 125,
        description: 'تركيبة عطرية حصرية مصممة حسب ذوقك الشخصي.',
        active: true,
      },
    ],
    staffMembers: [],
    catalogItems: [
      {
        id: 'cat-sh1',
        category: 'العطور الشرقية',
        title: 'عود ملكي كمبودي (100 مل)',
        description: 'تركيبة عود معتّق بثبات يتجاوز 24 ساعة مع علبة خشبية فاخرة.',
        priceTRY: 1850,
        imageUrl: '/stock/boutique-showroom.webp',
        active: true,
      },
      {
        id: 'cat-sh2',
        category: 'هدايا الشركات',
        title: 'صندوق الإهداء التنفيذي (VIP Box)',
        description: 'عطر + مبخرة كريستال + طباعة شعار الشركة بالذهب.',
        priceTRY: 2900,
        imageUrl: '/stock/consulting-office.webp',
        active: true,
      },
    ],
    offers: [
      {
        id: 'off-sh1',
        title: 'توصيل مجاني داخل إسطنبول لطلبات الهدايا',
        badge: 'عرض خاص',
        details: 'يشمل التغليف الفاخر وبطاقة إهداء مكتوبة حسب الطلب.',
        validUntil: addDaysISO(today, 30),
        active: true,
      },
    ],
    faqs: [
      {
        id: 'faq-sh1',
        question: 'هل يتوفر توصيل لكافة مناطق إسطنبول وتركيا؟',
        answer: 'نعم، نوفر توصيلاً في نفس اليوم داخل إسطنبول وشحناً مؤمّناً خلال 24-48 ساعة لباقي المدن التركية.',
        active: true,
      },
      {
        id: 'faq-sh2',
        question: 'هل يمكن تخصيص الهدايا بشعار شركتنا؟',
        answer: 'بالتأكيد، نجهّز صناديق الشركات بحفر الليزر وبطاقات مخصصة بدءاً من 10 صناديق.',
        active: true,
      },
    ],
  };
}

export const LEGACY_NON_SELLABLE_MODULE_KEYS = new Set<string>([
  'allowStaffAccounts',
  'allowScheduleControl',
  'allowStaffBooking',
  'allowMenuCatalog',
  'allowOffersFaq',
  'allowTurkishLang',
  'allowReviews',
  'allowAnalytics',
]);

export function filterSellableModules(modules: PlatformModule[]): PlatformModule[] {
  return modules.filter(
    (m) =>
      !LEGACY_NON_SELLABLE_MODULE_KEYS.has(m.key as string) &&
      m.id !== 'mod-turkish' &&
      m.id !== 'mod-reviews' &&
      m.id !== 'mod-analytics' &&
      m.id !== 'mod-schedule-pro' &&
      m.id !== 'mod-staff-booking' &&
      m.id !== 'mod-menu-catalog' &&
      m.id !== 'mod-offers-faq'
  );
}

export function createDefaultModules(): PlatformModule[] {
  return [
    {
      id: 'mod-booking-wa',
      key: 'booking_whatsapp',
      name: 'إضافة الحجز باليوم والساعة عبر واتساب',
      badge: 'حجز واتساب',
      description: 'يختار الزبون الخدمة واليوم والساعة المتاحة فتصلك رسالة الحجز جاهزة ومنظمة مباشرة على واتسابك.',
      priceMonthlyUSD: 6,
      priceYearlyUSD: 60,
      priceMonthlyTRY: 216,
      priceYearlyTRY: 2160,
      active: true,
    },
    {
      id: 'mod-booking-platform',
      key: 'booking_platform',
      name: 'نظام الحجز الإلكتروني المتكامل بالمنصة',
      badge: 'الأكثر طلباً',
      description: 'حجز مواعيد تلقائي داخل الموقع مع قفل الساعات المحجوزة ومنع التضارب وإدارة كاملة للمواعيد.',
      priceMonthlyUSD: 12,
      priceYearlyUSD: 120,
      priceMonthlyTRY: 432,
      priceYearlyTRY: 4320,
      active: true,
    },
    {
      id: 'mod-custom-domain',
      key: 'allowCustomDomain',
      name: 'بيع وحجز وربط دومين خاص (.com / .net)',
      badge: 'بيع الدومينات',
      description: 'حجز وشراء نطاق رسمي باسم نشاط العميل (مثل brand.com) وربطه مباشرة بموقعه مع شهادة أمان SSL.',
      priceMonthlyUSD: 5,
      priceYearlyUSD: 50,
      priceMonthlyTRY: 180,
      priceYearlyTRY: 1800,
      active: true,
    },
  ];
}

const SIGNATURE_TENANT_META: Record<
  string,
  { id: string; slug: string; ownerUid: string; ownerEmail: string; visitCount: number }
> = {
  'preset-executive-advisory': {
    id: 'tenant-sig-advisory',
    slug: 'nova-advisory',
    ownerUid: 'uid-sig-advisory',
    ownerEmail: 'nova@advisory-demo.com',
    visitCount: 0,
  },
  'preset-specialty-cafe': {
    id: 'tenant-sig-cafe',
    slug: 'qaf-cafe',
    ownerUid: 'uid-sig-cafe',
    ownerEmail: 'hello@qaf-cafe.com',
    visitCount: 0,
  },
  'preset-pediatric-dental': {
    id: 'tenant-sig-dental',
    slug: 'basma-kids-dental',
    ownerUid: 'uid-sig-dental',
    ownerEmail: 'care@basma-kids.com',
    visitCount: 0,
  },
  'preset-classic-motors': {
    id: 'tenant-sig-motors',
    slug: 'auto-heritage',
    ownerUid: 'uid-sig-motors',
    ownerEmail: 'gallery@auto-heritage.com',
    visitCount: 0,
  },
  'preset-wellness-product': {
    id: 'tenant-sig-wellness',
    slug: 'vitapure-lab',
    ownerUid: 'uid-sig-wellness',
    ownerEmail: 'orders@vitapure-lab.com',
    visitCount: 0,
  },
  'preset-industrial-energy': {
    id: 'tenant-sig-energy',
    slug: 'aquaflow-energy',
    ownerUid: 'uid-sig-energy',
    ownerEmail: 'projects@aquaflow-energy.com',
    visitCount: 0,
  },
  'preset-architecture-studio': {
    id: 'tenant-sig-arch',
    slug: 'mada-architecture',
    ownerUid: 'uid-sig-arch',
    ownerEmail: 'studio@mada-arch.com',
    visitCount: 0,
  },
  'preset-retro-cyberpunk': {
    id: 'tenant-sig-cyberpunk',
    slug: 'neon-arcade-lounge',
    ownerUid: 'uid-sig-cyberpunk',
    ownerEmail: 'arena@neon-arcade.com',
    visitCount: 0,
  },
};

export function createSignatureShowcaseTenants(today: string): Tenant[] {
  const baseTenants = INDUSTRY_PRESETS.filter((p) => Boolean(SIGNATURE_TENANT_META[p.id])).map((preset) => {
    const meta = SIGNATURE_TENANT_META[preset.id];
    const base = buildPresetPreviewTenant(preset);
    return {
      ...base,
      id: meta.id,
      slug: meta.slug,
      ownerUid: meta.ownerUid,
      ownerEmail: meta.ownerEmail,
      subscriptionStatus: 'active' as const,
      subscriptionEnd: addDaysISO(today, 365),
      createdAt: today,
      visitCount: meta.visitCount,
    };
  });

  const cafePreset = INDUSTRY_PRESETS.find((p) => p.id === 'preset-specialty-cafe');
  if (cafePreset) {
    const cafeBase = buildPresetPreviewTenant(cafePreset);
    baseTenants.push({
      ...cafeBase,
      id: 'tenant-sig-milecafe',
      slug: 'roast-mile-cafe',
      ownerUid: 'uid-sig-milecafe',
      ownerEmail: 'hello@roastmilecafe.com',
      name: 'روست مايل كافيه',
      nameEN: 'Roast Mile Café',
      nameTR: 'Roast Mile Café',
      tagline: 'قهوة إماراتية مختصة — نسخة مطابقة',
      taglineEN: 'Emirati Specialty Coffee — Exact Edition',
      taglineTR: 'Emirati Specialty Coffee',
      city: 'Dubai',
      whatsapp: '',
      phone: '+971 54 266 3322',
      accentColor: '#945136',
      coverImage: '/stock/sig-cafe.webp',
      useCustomHtml: false,
      customHtml: undefined,
      subscriptionStatus: 'active' as const,
      subscriptionEnd: addDaysISO(today, 365),
      createdAt: today,
      visitCount: 0,
    });
  }

  // Brand-new exact replica of https://codechore.com/velvet-salon/ (keeps every existing site untouched)
  const salonBase = baseTenants.find((t) => t.id === 'tenant-sig-cafe') || baseTenants[0];
  if (salonBase) {
    baseTenants.push({
      ...salonBase,
      id: 'tenant-sig-velvet',
      slug: 'velvet-salon',
      ownerUid: 'uid-sig-velvet',
      ownerEmail: 'concierge@velvetsalon.sa',
      category: 'صالون وحلاقة',
      templateId: 'luxury-salon',
      theme: 'dark-luxury',
      name: 'ڤلڤت صالون وبيوتي سنتر',
      nameEN: 'VELVET Salon & Beauty Center',
      nameTR: 'VELVET Salon & Beauty Center',
      tagline: 'أناقتكِ تبدأ من هنا',
      taglineEN: 'Your Signature Style, Crafted with Artistry',
      taglineTR: 'Your Signature Style, Crafted with Artistry',
      description: 'صالون تجميل وعناية ملكية بالرياض — تصفيف شعر فاخر، كيراتين، بالاياج، أظافر وباقات عرائس.',
      descriptionEN: "Riyadh's premier luxury salon for hair artistry, keratin, balayage, nails, and royal bridal suites.",
      city: 'الرياض',
      whatsapp: '',
      phone: '+966 55 987 6543',
      accentColor: '#ee5e8a',
      coverImage: '/stock/velvet/hero.webp',
      useCustomHtml: false,
      customHtml: undefined,
      subscriptionStatus: 'active' as const,
      subscriptionEnd: addDaysISO(today, 365),
      createdAt: today,
      visitCount: 0,
    });
  }

  // Brand-new exact replica of https://codechore.com/lumiere-beauty/ (keeps every existing site untouched)
  if (salonBase) {
    baseTenants.push({
      ...salonBase,
      id: 'tenant-sig-lumiere',
      slug: 'lumiere-beauty',
      ownerUid: 'uid-sig-lumiere',
      ownerEmail: 'concierge@lumierebeauty.sa',
      category: 'عيادة وطب',
      templateId: 'luxury-salon',
      theme: 'royal-warm',
      name: 'لوميير بيوتي سنتر',
      nameEN: 'Lumière Beauty Center',
      nameTR: 'Lumière Beauty Center',
      tagline: 'جمالك في أيدٍ خبيرة',
      taglineEN: 'Your Beauty in Expert Hands',
      taglineTR: 'Your Beauty in Expert Hands',
      description: 'مركز تجميل وعناية بالبشرة بالرياض — هايدرافيشل، ليزر، نحت الجسم، فيلر وبوتكس، وباقات العروس.',
      descriptionEN: 'Luxury ivory-and-gold beauty and skincare center in Riyadh offering HydraFacial, laser, aesthetics & bridal care.',
      city: 'الرياض',
      whatsapp: '',
      phone: '+966 55 123 4567',
      accentColor: '#b8975a',
      coverImage: '/stock/lumiere/hero.webp',
      useCustomHtml: false,
      customHtml: undefined,
      subscriptionStatus: 'active' as const,
      subscriptionEnd: addDaysISO(today, 365),
      createdAt: today,
      visitCount: 0,
    });
  }

  // Brand-new exact replica of https://codechore.com/dentocare-riyadh/ (keeps every existing site untouched)
  if (salonBase) {
    baseTenants.push({
      ...salonBase,
      id: 'tenant-sig-dentocare',
      slug: 'dentocare-riyadh',
      ownerUid: 'uid-sig-dentocare',
      ownerEmail: 'info@dentocare-riyadh.sa',
      category: 'عيادة وطب',
      templateId: 'medical-clinic',
      theme: 'light-clinic',
      name: 'عيادات دنتوكير',
      nameEN: 'DentoCare Clinics',
      nameTR: 'DentoCare Clinics',
      tagline: 'ابتسامتك بأيدٍ خبيرة',
      taglineEN: 'Your Smile in Expert Hands',
      taglineTR: 'Your Smile in Expert Hands',
      description: 'عيادة أسنان تخصصية في حي العارض بالرياض — تنظيف، تبييض، تقويم، زراعة، وعلاج جذور بدون ألم.',
      descriptionEN: 'Modern dental center in Al Aarid, Riyadh with Saudi consultants across every specialty.',
      city: 'الرياض',
      whatsapp: '',
      phone: '+966 56 050 2760',
      accentColor: '#5b6fe8',
      coverImage: '/stock/dentocare/hero.webp',
      useCustomHtml: false,
      customHtml: undefined,
      subscriptionStatus: 'active' as const,
      subscriptionEnd: addDaysISO(today, 365),
      createdAt: today,
      visitCount: 0,
    });
  }

  // Brand-new exact replica of https://syal-express.com/ (keeps every existing site untouched)
  if (salonBase) {
    baseTenants.push({
      ...salonBase,
      id: 'tenant-sig-syal',
      slug: 'syal-express',
      ownerUid: 'uid-sig-syal',
      ownerEmail: 'info@syal-express.com',
      category: 'متجر وشركة',
      templateId: 'corporate-store',
      theme: 'light-clinic',
      name: 'سيال إكسبرس',
      nameEN: 'Syal Express',
      nameTR: 'Syal Express',
      tagline: 'نستلم، نخزّن، ونشحن جواً',
      taglineEN: 'We Receive, Store & Ship by Air',
      taglineTR: 'Alırız, Depolarız, Uçakla Göndeririz',
      description: 'توسع مربح من تركيا إلى العالم العربي: تعريب وتوطين، شحن جوي مباشر، تخزين وتجهيز إقليمي، وتحصيل الدفع عند الاستلام.',
      descriptionEN: 'Profitable expansion from Turkey to Arab markets: localization, air freight, regional fulfillment & COD.',
      city: 'Berlin',
      whatsapp: '',
      phone: '+49 30 5557 8210',
      accentColor: '#1967FF',
      coverImage: '/stock/syal/slider1.webp',
      useCustomHtml: false,
      customHtml: undefined,
      subscriptionStatus: 'active' as const,
      subscriptionEnd: addDaysISO(today, 365),
      createdAt: today,
      visitCount: 0,
    });
  }

  return baseTenants;
}

function createInitialState(): PlatformState {
  const today = todayISO();

  const plans: SaaSPlan[] = [
    {
      id: 'starter',
      name: 'الموقع التعريفي السريع',
      audience: 'صفحة تعريفية واحدة شاملة لعرض نشاطك وخدماتك وتقييمات عملائك',
      priceMonthlyTRY: 360,
      priceMonthlyUSD: 10,
      priceYearlyTRY: 3600,
      priceYearlyUSD: 100,
      maxServices: 20,
      features: [
        'صفحة تعريفية سريعة باسم نشاطك وهويتك وصورك الخاصة',
        'عرض أرقام التواصل، زر واتساب مباشر، موقع الخريطة وروابط السوشيال',
        'إضافة قائمة خدماتك أو منتجاتك بوضوح للزبائن',
        'قسم آراء وتقييمات العملاء بالنجوم لزيادة الثقة',
        'رابط مستقل + كود QR جاهز للطباعة على الكروت واللافتات',
      ],
    },
    {
      id: 'booking_pro',
      name: 'الموقع + حجز عبر واتساب',
      audience: 'الأكثر طلباً للصالونات، العيادات، والمطاعم في السوق التركي',
      priceMonthlyTRY: 576,
      priceMonthlyUSD: 16,
      priceYearlyTRY: 5760,
      priceYearlyUSD: 160,
      maxServices: 40,
      highlighted: true,
      features: [
        'كل مزايا الموقع التعريفي السريع + قسم آراء وتقييمات العملاء بالنجوم',
        'إضافة حجز المواعيد باليوم والساعة عبر واتساب مباشرة',
        'يختار الزبون الخدمة واليوم والوقت فتصلك الرسالة منظمة وجاهزة على واتساب',
        'تحديث الصور، الأسعار، والألوان بحرية من لوحة تحكم سهلة',
      ],
    },
    {
      id: 'enterprise',
      name: 'الموقع + نظام الحجز المتكامل',
      audience: 'للعيادات والمراكز التي تحتاج إدارة مواعيد كاملة بدون تضارب',
      priceMonthlyTRY: 1008,
      priceMonthlyUSD: 28,
      priceYearlyTRY: 10080,
      priceYearlyUSD: 280,
      maxServices: 200,
      features: [
        'كل مزايا الموقع التعريفي السريع + قسم آراء وتقييمات العملاء بالنجوم',
        'نظام حجز إلكتروني كامل داخل المنصة مع قفل تلقائي للساعات المحجوزة',
        'تحكم كامل بساعات العمل وأيام الإجازة وإيقاف أي ساعة مؤقتاً',
        'سجل كامل للحجوزات وتأكيد فوري عبر واتساب + ربط دومين خاص',
      ],
    },
  ];

  const signatureTenants = createSignatureShowcaseTenants(today);

  const tenants: Tenant[] = [
    ...signatureTenants,
    createShowcaseTenant(today),
    {
      id: 'tenant-barber',
      ownerUid: 'uid-barber-02',
      ownerEmail: 'sultan@barber.com',
        slug: 'al-sultan-barber',
      customDomain: 'sultan-grooming.com',
      name: 'صالون السلطان للحلاقة الكلاسيكية',
      nameTR: 'Sultan Klasik Erkek Kuaförü',
      nameEN: 'Al-Sultan Classic Grooming Studio',
      tagline: 'فن الحلاقة الكلاسيكية بلمسة عصرية فاخرة — احجز عبر واتساب في ثوانٍ',
      taglineTR: 'Geleneksel tıraş sanatı ve modern bakım — WhatsApp üzerinden saniyeler içinde randevu alın',
      taglineEN: 'Classic Turkish grooming & modern luxury care — book via WhatsApp in seconds',
      category: 'صالون وحلاقة',
      description:
        'تجربة حلاقة تركية كلاسيكية وعناية شاملة باللحية والبشرة بأدوات معقمة. اختر خدمتك ووقتك المفضل وأرسل حجزك فوراً على واتساب الصالون.',
      descriptionTR:
        'Fatih’te steril ekipmanlarla klasik Türk tıraşı, sakal tasarımı ve cilt bakımı sunuyoruz. Hizmetinizi ve saatinizi seçin, tek tıkla WhatsApp’tan randevunuzu onaylayın.',
      descriptionEN:
        'Classic Turkish barbering, precision beard styling, and luxury skincare in Fatih using fully sterilized equipment. Pick your slot and confirm directly via WhatsApp.',
      city: 'إسطنبول — الفاتح',
      address: 'شارع فوزي باشا، مقابل محطة المترو، الطابق الأول',
      phone: '+90 531 222 9988',
      whatsapp: '905312229988',
      socialUrl: 'https://instagram.com/sultan.barber',
      socialLinks: {
        instagram: 'https://instagram.com/sultan.barber',
        tiktok: 'https://tiktok.com/@sultan.barber',
        maps: 'https://maps.google.com/?q=Fatih+Istanbul',
      },
      coverImage: '/stock/barber-studio.webp',
      logoInitials: 'سل',
      templateId: 'luxury-salon',
      theme: 'dark-luxury',
      accentColor: '#f59e0b',
      turkishEnabled: true,
      reviewsEnabled: true,
      staffBookingEnabled: true,
      menuCatalogEnabled: false,
      offersFaqEnabled: true,
      planId: 'booking_pro',
      permissions: {
        bookingChannel: 'whatsapp',
        allowScheduleControl: false,
        allowTurkishLang: true,
        allowReviews: true,
        allowStaffBooking: true,
        allowMenuCatalog: false,
        allowOffersFaq: true,
        allowAnalytics: true,
        allowGallery: true,
        allowVisitTypes: false,
        whatsappAutoRedirect: false,
        allowCustomDomain: true,
      },
      subscriptionStatus: 'active',
      subscriptionEnd: addDaysISO(today, 22),
      createdAt: addDaysISO(today, -38),
      visitCount: 0,
      schedule: {
        workingDays: [0, 1, 2, 3, 4, 5, 6],
        startTime: '10:00',
        endTime: '22:00',
        slotIntervalMinutes: 30,
        closedDates: [],
        blockedSlots: {},
        paused: false,
      },
      gallery: [
        {
          id: 'gal-b1',
          url: '/stock/barber-tools.webp',
          caption: 'أدوات الحلاقة الكلاسيكية المعقمة بدقة',
        },
        {
          id: 'gal-b2',
          url: '/stock/barber-studio.webp',
          caption: 'صالة السلطان — أجواء راقية ومريحة',
        },
      ],
      reviews: [
        {
          id: 'rev-b1',
          authorName: 'عمر الخطيب',
          rating: 5,
          comment: 'أفضل صالون في الفاتح، نظافة عالية ودقة في المواعيد بدون أي انتظار.',
          source: 'Google',
          date: addDaysISO(today, -3),
          active: true,
        },
        {
          id: 'rev-b2',
          authorName: 'Emre Kaya',
          rating: 5,
          comment: 'Çok temiz ve profesyonel bir ekip. WhatsApp randevu sistemi harika çalışıyor.',
          source: 'Google',
          date: addDaysISO(today, -9),
          active: true,
        },
      ],
      services: [
        {
          id: 'srv-b1',
          title: 'قص شعر كلاسيكي مع غسيل وسشوار',
          duration: 30,
          priceTRY: 350,
          priceUSD: 11,
          description: 'قصة متناسقة مع غسيل ومساج مريح للرأس.',
          active: true,
        },
        {
          id: 'srv-b2',
          title: 'تحديد اللحية بالموس والخيط والبخار',
          duration: 30,
          priceTRY: 220,
          priceUSD: 7,
          description: 'عناية متقنة باللحية مع زيوت ترطيب طبيعية.',
          active: true,
        },
        {
          id: 'srv-b3',
          title: 'باقة العناية الملكية الكاملة',
          duration: 60,
          priceTRY: 900,
          priceUSD: 28,
          description: 'قص شعر + تحديد لحية + تنظيف بشرة عميق وماسك.',
          active: true,
        },
      ],
      staffMembers: [
        {
          id: 'stf-b1',
          name: 'الأسطة مصطفى التركي',
          role: 'كبير مصففي الشعر واللحية',
          bio: 'خبرة 12 عاماً في القصات الكلاسيكية والتدريج الحديث.',
          active: true,
        },
        {
          id: 'stf-b2',
          name: 'الشيف كريم العناية',
          role: 'أخصائي عناية البشرة واللحية',
          bio: 'متخصص في جلسات البخار والماسكات الملكية.',
          active: true,
        },
      ],
      catalogItems: [],
      offers: [
        {
          id: 'off-b1',
          title: 'باقة العريس الملكية بخصم 20% هذا الشهر',
          badge: 'عرض الشهر',
          details: 'حلاقة + لحية + تنظيف بشرة عميق + جلسة مساج مريحة.',
          validUntil: addDaysISO(today, 20),
          active: true,
        },
      ],
      faqs: [
        {
          id: 'faq-b1',
          question: 'هل الأدوات معقّمة لكل زبون؟',
          answer: 'نعم، نستخدم جهاز تعقيم طبي (Autoclave) وشفرات جديدة للاستخدام الواحد لكل زبون.',
          active: true,
        },
      ],
    },
    {
      id: 'tenant-clinic',
      ownerUid: 'uid-clinic-01',
      ownerEmail: 'clinic@alnokhba.com',
        slug: 'al-nokhba-clinic',
      customDomain: 'booking.alnokhba-clinic.com',
      name: 'د. كريم المنصور — عيادة النخبة التخصصية',
      nameTR: 'Dr. Kerim El-Mansur — Elit Diş & Cilt Kliniği',
      nameEN: 'Dr. Kerim Al-Mansour — Elite Dental & Skin Clinic',
      tagline: 'استشارات طب الأسنان والجلدية — حجز في العيادة، أونلاين، أو زيارة منزلية',
      taglineTR: 'Diş ve dermatoloji uzmanlığı — Klinikte, online veya evde muayene randevusu',
      taglineEN: 'Dental & dermatology specialists — book in-clinic, online video, or home visits',
      category: 'عيادة وطب',
      description:
        'عيادة تخصصية للأسنان والجلدية والاستشارات الطبية بنظام مواعيد دقيق يمنع الانتظار، مع إمكانية الحجز في العيادة أو أونلاين أو الزيارة المنزلية.',
      descriptionTR:
        'Başakşehir’de modern diş hekimliği ve dermatoloji hizmetleri. Beklemeden online randevu sistemimizle gün ve saatinizi anında seçebilirsiniz.',
      descriptionEN:
        'Modern dental care and dermatology clinic in Basaksehir, Istanbul. Zero-wait online scheduling with in-clinic, video consultation, and home visit options.',
      city: 'إسطنبول — باشاك شهير',
      address: 'كايا شهير، بوليفارد الاستقلال، المبنى الطبي A3',
      phone: '+90 534 888 1234',
      whatsapp: '905348881234',
      socialUrl: 'https://instagram.com/alnokhba.clinic',
      socialLinks: {
        instagram: 'https://instagram.com/alnokhba.clinic',
        maps: 'https://maps.google.com/?q=Basaksehir+Istanbul',
      },
      coverImage: '/stock/clinic-medical.webp',
      logoInitials: 'نخ',
      templateId: 'medical-clinic',
      theme: 'light-clinic',
      accentColor: '#0f766e',
      turkishEnabled: true,
      reviewsEnabled: true,
      staffBookingEnabled: true,
      menuCatalogEnabled: false,
      offersFaqEnabled: true,
      planId: 'enterprise',
      permissions: {
        bookingChannel: 'platform',
        allowScheduleControl: true,
        allowTurkishLang: true,
        allowReviews: true,
        allowStaffBooking: true,
        allowMenuCatalog: false,
        allowOffersFaq: true,
        allowAnalytics: true,
        allowGallery: true,
        allowVisitTypes: true,
        whatsappAutoRedirect: false,
        allowCustomDomain: true,
      },
      subscriptionStatus: 'active',
      subscriptionEnd: addDaysISO(today, 120),
      createdAt: addDaysISO(today, -45),
      visitCount: 0,
      schedule: {
        workingDays: [1, 2, 3, 4, 5, 6],
        startTime: '09:30',
        endTime: '19:30',
        slotIntervalMinutes: 30,
        closedDates: [addDaysISO(today, 5)],
        blockedSlots: {
          [today]: ['13:00', '13:30'],
        },
        paused: false,
      },
      gallery: [
        {
          id: 'gal-c1',
          url: '/stock/clinic-medical.webp',
          caption: 'جناح الاستقبال وعيادات الأسنان المجهزة بأحدث الأجهزة',
        },
      ],
      reviews: [
        {
          id: 'rev-c1',
          authorName: 'خالد الشامي',
          rating: 5,
          comment: 'دكتور متمكن جداً وشرح لي خطة العلاج بكل وضوح، والحجز الإلكتروني سهل وسريع.',
          source: 'Google',
          date: addDaysISO(today, -2),
          active: true,
        },
        {
          id: 'rev-c2',
          authorName: 'Ayşe Yılmaz',
          rating: 5,
          comment: 'Çok hijyenik bir klinik, randevu saatinde hiç beklemeden muayene oldum.',
          source: 'Google',
          date: addDaysISO(today, -7),
          active: true,
        },
        {
          id: 'rev-c3',
          authorName: 'مريم الحسن',
          rating: 5,
          comment: 'تجربة ممتازة في جلسة العناية بالبشرة، الطاقم متعاون جداً والمكان مريح.',
          source: 'عميل مؤكد',
          date: addDaysISO(today, -15),
          active: true,
        },
      ],
      services: [
        {
          id: 'srv-c1',
          title: 'كشف واستشارة طب الأسنان الشاملة',
          duration: 30,
          priceTRY: 450,
          priceUSD: 14,
          description: 'فحص سريري كامل مع خطة علاجية واضحة ومفصلة.',
          active: true,
        },
        {
          id: 'srv-c2',
          title: 'تنظيف وتبييض الأسنان بالليزر',
          duration: 45,
          priceTRY: 1250,
          priceUSD: 38,
          description: 'إزالة التصبغات والترسبات الجيرية بجلسة واحدة آمنة.',
          active: true,
        },
        {
          id: 'srv-c3',
          title: 'جلسة عناية بالبشرة وهيدرافيشل طبي',
          duration: 60,
          priceTRY: 900,
          priceUSD: 28,
          description: 'تنظيف عميق وترطيب علاجي تحت إشراف أخصائية الجلدية.',
          active: true,
        },
      ],
      staffMembers: [
        {
          id: 'stf-c1',
          name: 'د. كريم المنصور',
          role: 'أخصائي تجميل وزراعة الأسنان',
          bio: 'خبرة 14 عاماً في علاجات الأسنان التجميلية والليزر.',
          active: true,
        },
        {
          id: 'stf-c2',
          name: 'د. ليلى الشريف',
          role: 'أخصائية الجلدية والعناية بالبشرة',
          bio: 'متخصصة في جلسات الهيدرافيشل والعناية الطبية.',
          active: true,
        },
      ],
      catalogItems: [],
      offers: [
        {
          id: 'off-c1',
          title: 'كشف واستشارة أولية + تصوير أشعة بسعر مخفض',
          badge: 'عرض العيادة',
          details: 'احجز موعدك أونلاين واستفد من الباقة الترحيبية للمرضى الجدد.',
          validUntil: addDaysISO(today, 25),
          active: true,
        },
      ],
      faqs: [
        {
          id: 'faq-c1',
          question: 'هل تتوفر استشارات أونلاين قبل السفر لإسطنبول؟',
          answer: 'نعم، اختر «استشارة أونلاين» أثناء الحجز وسيتواصل معك الطبيب عبر مكالمة فيديو.',
          active: true,
        },
        {
          id: 'faq-c2',
          question: 'هل يمكن تعديل أو إلغاء الموعد؟',
          answer: 'يمكنك التواصل عبر واتساب العيادة قبل الموعد بـ 3 ساعات على الأقل لتعديله مجاناً.',
          active: true,
        },
      ],
    },
    {
      id: 'tenant-restaurant',
      ownerUid: 'uid-rest-03',
      ownerEmail: 'hello@nakhat-alsharq.com',
        slug: 'nakhat-alsharq',
      name: 'مطعم نكهة الشرق للضيافة',
      nameTR: 'Doğu Lezzeti Restoranı',
      nameEN: 'Nakhat Al-Sharq Restaurant',
      tagline: 'مأكولات شامية أصيلة وحجز طاولات عائلية وجلسات خاصة',
      taglineTR: 'Özgün Şam lezzetleri, aile masaları ve özel davet salonları',
      taglineEN: 'Authentic Levantine cuisine, family tables & private dining',
      category: 'مطعم وكافيه',
      description:
        'حجز طاولات عائلية وجلسات خاصة للمناسبات مع أشهى أطباق المشاوي والمقبلات الشامية الأصيلة.',
      descriptionTR:
        'Taksim merkezde aile masaları, özel davet salonları ve odun ateşinde hazırlanan otantik Şam ızgara çeşitleri.',
      descriptionEN:
        'Reserve family dining tables and private event rooms in Taksim featuring charcoal-grilled Levantine specialties.',
      city: 'إسطنبول — تقسيم',
      address: 'بيوغلو، شارع الاستقلال رقم 88',
      phone: '+90 538 333 4455',
      whatsapp: '905383334455',
      coverImage: '/stock/restaurant-lounge.webp',
      logoInitials: 'نك',
      templateId: 'hospitality-cafe',
      theme: 'royal-warm',
      accentColor: '#9f1239',
      turkishEnabled: true,
      reviewsEnabled: true,
      staffBookingEnabled: false,
      menuCatalogEnabled: true,
      offersFaqEnabled: true,
      planId: 'enterprise',
      permissions: {
        bookingChannel: 'platform',
        allowScheduleControl: true,
        allowTurkishLang: true,
        allowReviews: true,
        allowStaffBooking: false,
        allowMenuCatalog: true,
        allowOffersFaq: true,
        allowAnalytics: true,
        allowGallery: true,
        allowVisitTypes: false,
        whatsappAutoRedirect: false,
        allowCustomDomain: true,
      },
      subscriptionStatus: 'active',
      subscriptionEnd: addDaysISO(today, 290),
      createdAt: addDaysISO(today, -75),
      visitCount: 0,
      schedule: {
        workingDays: [0, 1, 2, 3, 4, 5, 6],
        startTime: '12:00',
        endTime: '23:00',
        slotIntervalMinutes: 60,
        closedDates: [],
        blockedSlots: {},
        paused: false,
      },
      gallery: [
        {
          id: 'gal-r1',
          url: '/stock/restaurant-lounge.webp',
          caption: 'صالة الضيافة العائلية الفاخرة',
        },
      ],
      reviews: [
        {
          id: 'rev-r1',
          authorName: 'محمود الدمشقي',
          rating: 5,
          comment: 'أجواء عائلية راقية ومشاوي ممتازة، حجزنا الطاولة مسبقاً وكان كل شيء جاهزاً.',
          source: 'Google',
          date: addDaysISO(today, -4),
          active: true,
        },
      ],
      services: [
        {
          id: 'srv-r1',
          title: 'حجز طاولة عائلية (حتى 6 أشخاص)',
          duration: 90,
          priceTRY: 0,
          priceUSD: 0,
          description: 'تأكيد مجاني لطاولة هادئة في الصالة العائلية.',
          active: true,
        },
        {
          id: 'srv-r2',
          title: 'غرفة ضيافة خاصة للاجتماعات والمناسبات',
          duration: 120,
          priceTRY: 1200,
          priceUSD: 36,
          description: 'تجهيز خاص مع ضيافة قهوة عربية وحلويات شرقية.',
          active: true,
        },
      ],
      staffMembers: [],
      catalogItems: [
        {
          id: 'cat-r1',
          category: 'المشاوي الشامية',
          title: 'صينية مشاوي ملكية (4 أشخاص)',
          description: 'كباب حلبي، شيش طاووق، ريش غنم مع مقبلات ساخنة وخبز تنور.',
          priceTRY: 1650,
          imageUrl: '/stock/restaurant-lounge.webp',
          active: true,
        },
        {
          id: 'cat-r2',
          category: 'المقبلات والسلطات',
          title: 'تشكيلة مازة شامية باردة وساخنة',
          description: 'حمص باللحمة، متبل، فتوش، كبة مقلية، وورق عنب بالزيت.',
          priceTRY: 480,
          imageUrl: '/stock/restaurant-lounge.webp',
          active: true,
        },
        {
          id: 'cat-r3',
          category: 'الضيافة والحلويات',
          title: 'كنافة نابلسية ساخنة + قهوة عربية',
          description: 'تُقدّم ساخنة مع فستق عنتابي فاخر.',
          priceTRY: 320,
          imageUrl: '/stock/restaurant-lounge.webp',
          active: true,
        },
      ],
      offers: [
        {
          id: 'off-r1',
          title: 'ضيافة شاي وحلويات مجانية للحجوزات العائلية',
          badge: 'عرض العائلات',
          details: 'لكل حجز طاولة لـ 4 أشخاص فأكثر عبر الموقع.',
          active: true,
        },
      ],
      faqs: [
        {
          id: 'faq-r1',
          question: 'هل تتوفر جلسات عائلية مغلقة وصالات للمناسبات؟',
          answer: 'نعم، تتوفر صالات عائلية هادئة وغرف ضيافة خاصة يمكن حجزها مسبقاً عبر الموقع.',
          active: true,
        },
        {
          id: 'faq-r2',
          question: 'هل اللحوم والأطباق حلال بالكامل؟',
          answer: 'جميع اللحوم والمكونات لدينا طازجة وحلال 100% وتُحضّر يومياً حسب الطلب.',
          active: true,
        },
      ],
    },
    {
      id: 'tenant-advisory',
      ownerUid: 'uid-advisory-04',
      ownerEmail: 'office@almizan-law.com',
        slug: 'al-mizan-advisory',
      name: 'مكتب الميزان للاستشارات القانونية',
      nameTR: 'El-Mizan Hukuk ve Danışmanlık',
      nameEN: 'Al-Mizan Legal & Corporate Advisory',
      tagline: 'تأسيس الشركات والعقود التجارية والاستشارات القانونية في تركيا',
      taglineTR: 'Türkiye’de şirket kuruluşu, ticari sözleşmeler ve kurumsal hukuk danışmanlığı',
      taglineEN: 'Company formation, commercial contracts & legal advisory in Istanbul',
      category: 'استشارات ومحاماة',
      description:
        'استشارات تأسيس الشركات والإقامات والعقود التجارية في تركيا بحضور مباشر أو عبر الاتصال المرئي.',
      descriptionTR:
        'İstanbul Şişli ofisimizde yüz yüze veya online görüntülü görüşme ile şirket kuruluşu, oturum ve ticari hukuk danışmanlığı.',
      descriptionEN:
        'In-person and video legal advisory covering Turkish company formation, commercial agreements, and residency compliance.',
      city: 'إسطنبول — شيشلي',
      address: 'أبراج ليفنت التجارية، الطابق 14',
      phone: '+90 539 600 7788',
      whatsapp: '905396007788',
      coverImage: '/stock/consulting-office.webp',
      logoInitials: 'مز',
      templateId: 'corporate-store',
      theme: 'emerald-modern',
      accentColor: '#047857',
      turkishEnabled: false,
      reviewsEnabled: false,
      staffBookingEnabled: false,
      menuCatalogEnabled: false,
      offersFaqEnabled: false,
      planId: 'starter',
      permissions: {
        bookingChannel: 'platform',
        allowScheduleControl: false,
        allowTurkishLang: false,
        allowReviews: false,
        allowStaffBooking: false,
        allowMenuCatalog: false,
        allowOffersFaq: false,
        allowAnalytics: false,
        allowGallery: true,
        allowVisitTypes: true,
        whatsappAutoRedirect: false,
        allowCustomDomain: false,
      },
      subscriptionStatus: 'active',
      subscriptionEnd: addDaysISO(today, -2),
      createdAt: addDaysISO(today, -32),
      visitCount: 0,
      schedule: {
        workingDays: [1, 2, 3, 4, 5],
        startTime: '09:00',
        endTime: '17:00',
        slotIntervalMinutes: 45,
        closedDates: [],
        blockedSlots: {},
        paused: false,
      },
      gallery: [
        {
          id: 'gal-a1',
          url: '/stock/consulting-office.webp',
          caption: 'قاعة الاجتماعات والاستشارات التنفيذية — ليفنت',
        },
        {
          id: 'gal-a2',
          url: '/stock/agency-hero.webp',
          caption: 'قسم العقود وتأسيس الشركات التجارية',
        },
      ],
      reviews: [
        {
          id: 'rev-a1',
          authorName: 'عمر الحلبي',
          rating: 5,
          comment: 'أنهينا تأسيس شركتنا وفتح الحسابات بمتابعة قانونية دقيقة وسرعة في الإنجاز.',
          source: 'Google',
          date: addDaysISO(today, -6),
          active: true,
        },
      ],
      staffMembers: [
        {
          id: 'stf-a1',
          name: 'المستشار كريم الأتاسي',
          role: 'محامٍ ومستشار شركات في تركيا',
          bio: 'خبرة 12 عاماً في تأسيس الشركات التجارية وصياغة العقود الدولية.',
          active: true,
        },
      ],
      catalogItems: [],
      offers: [
        {
          id: 'off-a1',
          title: 'مراجعة عقد التأسيس مجاناً مع باقة الاستشارة الشاملة',
          badge: 'عرض الشركات',
          details: 'يشمل مراجعة النظام الأساسي وخطوات التسجيل الضريبي في إسطنبول.',
          active: true,
        },
      ],
      faqs: [
        {
          id: 'faq-a1',
          question: 'كم يستغرق تأسيس شركة محدودة المسؤولية في إسطنبول؟',
          answer: 'عادةً من 3 إلى 5 أيام عمل بعد تجهيز الأوراق الرسمية والترجمة المحلفة.',
          active: true,
        },
      ],
      services: [
        {
          id: 'srv-a1',
          title: 'استشارة تأسيس شركة وتراخيص تجارية',
          duration: 45,
          priceTRY: 1000,
          priceUSD: 30,
          description: 'جلسة قانونية شاملة مع خارطة خطوات التأسيس والتكاليف.',
          active: true,
        },
        {
          id: 'srv-a2',
          title: 'صياغة ومراجعة العقود التجارية والاستثمارية',
          duration: 60,
          priceTRY: 1500,
          priceUSD: 45,
          description: 'تدقيق قانوني ثنائي اللغة (عربي / تركي) لحماية حقوق الشركاء.',
          active: true,
        },
      ],
    },
  ];

  const bookings: Booking[] = [];
  const renewalRequests: RenewalRequest[] = [];
  const invoices: InvoiceRecord[] = [];
  const supportTickets: SupportTicket[] = [];
  const auditLogs: AuditLogEntry[] = [];

  const settings: PlatformSettings = {
    platformName: 'SitePilot',
    parentBrandName: '',
    mainStoreUrl: 'https://alaareklam.com',
    supportWhatsapp: '905348881234',
    trialEnabled: false,
    defaultTrialDays: 7,
    currencyDefault: 'USD',
    usdToTryRate: 36,
    cloudinaryCloudName: '',
    cloudinaryUploadPreset: '',
    cloudinaryRootFolder: 'sitepilot/sites',
    seoTitle: 'SitePilot — منصة بيع وتصميم المواقع التعريفية والتجارية',
    seoDescription:
      'امتلك موقعاً تعريفياً سريعاً ومستقلاً لنشاطك التجاري أو اطلب تصميم موقع كامل مخصص بهويتك بـ 3 لغات ودعم الدومين الخاص.',
    seoKeywords: 'SitePilot، تصميم مواقع، مواقع تعريفية، إنشاء موقع إلكتروني، تصميم موقع مخصص',
  };

  return {
    tenants,
    bookings,
    plans,
    modules: createDefaultModules(),
    renewalRequests,
    invoices,
    supportTickets,
    auditLogs,
    settings,
  };
}

function defaultTemplateForCategory(category: TenantCategory): WebsiteTemplate {
  switch (category) {
    case 'عيادة وطب':
      return 'medical-clinic';
    case 'صالون وحلاقة':
    case 'لياقة ورياضة':
      return 'luxury-salon';
    case 'مطعم وكافيه':
      return 'hospitality-cafe';
    case 'عقارات ومقاولات':
      return 'real-estate-pro';
    case 'مطبعة ودعاية':
      return 'print-studio';
    case 'استشارات ومحاماة':
      return 'consulting-law';
    default:
      return 'corporate-store';
  }
}

/**
 * Seamlessly migrates any previously saved localStorage state to the WebsiteTemplate + Pro Schedule schema.
 */
function migrateState(parsed: PlatformState): PlatformState {
  const today = todayISO();
  let changed = false;

  const migratedTenants = parsed.tenants.map((t) => {
    const legacyPerm = t.permissions as
      | (Partial<Tenant['permissions']> & { pageMode?: 'showcase' | 'booking' })
      | undefined;

    const hasChannel = Boolean(legacyPerm?.bookingChannel);
    const hasGallery = Array.isArray(t.gallery);
    const hasReviews = Array.isArray(t.reviews);
    const hasStaffMembers = Array.isArray(t.staffMembers);
    const hasCatalogItems = Array.isArray(t.catalogItems);
    const hasOffers = Array.isArray(t.offers);
    const hasFaqs = Array.isArray(t.faqs);
    const hasTemplate = Boolean(t.templateId);
    const hasSchedulePerm = legacyPerm?.allowScheduleControl !== undefined;
    const hasTurkishPerm = legacyPerm?.allowTurkishLang !== undefined;
    const hasReviewsPerm = legacyPerm?.allowReviews !== undefined;
    const hasStaffPerm = legacyPerm?.allowStaffBooking !== undefined;
    const hasMenuPerm = legacyPerm?.allowMenuCatalog !== undefined;
    const hasOffersPerm = legacyPerm?.allowOffersFaq !== undefined;
    const hasAnalyticsPerm = legacyPerm?.allowAnalytics !== undefined;
    const hasBlockedSlots = t.schedule?.blockedSlots !== undefined;

    if (
      hasChannel &&
      hasGallery &&
      hasReviews &&
      hasStaffMembers &&
      hasCatalogItems &&
      hasOffers &&
      hasFaqs &&
      hasTemplate &&
      hasSchedulePerm &&
      hasTurkishPerm &&
      hasReviewsPerm &&
      hasStaffPerm &&
      hasMenuPerm &&
      hasOffersPerm &&
      hasAnalyticsPerm &&
      hasBlockedSlots &&
      legacyPerm?.allowVisitTypes !== undefined
    ) {
      return t;
    }

    changed = true;
    let derivedChannel: BookingChannel = 'platform';
    if (legacyPerm?.bookingChannel) {
      derivedChannel = legacyPerm.bookingChannel;
    } else if (legacyPerm?.pageMode === 'showcase' || t.id === 'tenant-showroom') {
      derivedChannel = 'none';
    } else if (t.id === 'tenant-barber') {
      derivedChannel = 'whatsapp';
    }

    const defaultGallery =
      t.id === 'tenant-barber'
        ? [
            {
              id: 'gal-b1',
              url: '/stock/barber-tools.webp',
              caption: 'أدوات الحلاقة الكلاسيكية المعقمة بدقة',
            },
            {
              id: 'gal-b2',
              url: '/stock/barber-studio.webp',
              caption: 'صالة السلطان — أجواء راقية ومريحة',
            },
          ]
        : t.coverImage
        ? [{ id: `gal-${t.id}-1`, url: t.coverImage, caption: t.name }]
        : [];

    const defaultReviews: ReviewItem[] =
      t.id === 'tenant-clinic'
        ? [
            {
              id: 'rev-c1',
              authorName: 'خالد الشامي',
              rating: 5,
              comment: 'دكتور متمكن جداً وشرح لي خطة العلاج بكل وضوح، والحجز الإلكتروني سهل وسريع.',
              source: 'Google',
              date: addDaysISO(today, -2),
              active: true,
            },
            {
              id: 'rev-c2',
              authorName: 'Ayşe Yılmaz',
              rating: 5,
              comment: 'Çok hijyenik bir klinik, randevu saatinde hiç beklemeden muayene oldum.',
              source: 'Google',
              date: addDaysISO(today, -7),
              active: true,
            },
          ]
        : t.id === 'tenant-barber'
        ? [
            {
              id: 'rev-b1',
              authorName: 'عمر الخطيب',
              rating: 5,
              comment: 'أفضل صالون في الفاتح، نظافة عالية ودقة في المواعيد بدون أي انتظار.',
              source: 'Google',
              date: addDaysISO(today, -3),
              active: true,
            },
            {
              id: 'rev-b2',
              authorName: 'Emre Kaya',
              rating: 5,
              comment: 'Çok temiz ve profesyonel bir ekip. WhatsApp randevu sistemi harika çalışıyor.',
              source: 'Google',
              date: addDaysISO(today, -9),
              active: true,
            },
          ]
        : t.id === 'tenant-showroom'
        ? [
            {
              id: 'rev-sh1',
              authorName: 'أحمد السليمان',
              rating: 5,
              comment: 'تغليف فخم جداً وثبات العطور مذهل، جهّزوا هدايا شركتنا في وقت قياسي.',
              source: 'Google',
              date: addDaysISO(today, -6),
              active: true,
            },
            {
              id: 'rev-sh2',
              authorName: 'Selin Demir',
              rating: 5,
              comment: 'Harika bir mağaza ve çok kaliteli kokular. Kurumsal hediyelerimiz için teşekkürler.',
              source: 'Google',
              date: addDaysISO(today, -12),
              active: true,
            },
          ]
        : [];

    const derivedScheduleControl =
      legacyPerm?.allowScheduleControl ??
      (t.id === 'tenant-clinic' || t.id === 'tenant-restaurant' || t.planId === 'enterprise');
    const isFlagship =
      t.id === 'tenant-showroom' ||
      t.id === 'tenant-barber' ||
      t.id === 'tenant-clinic' ||
      t.id === 'tenant-restaurant';

    const defaultStaffMembers: StaffMember[] =
      t.id === 'tenant-clinic'
        ? [
            {
              id: 'stf-c1',
              name: 'د. كريم المنصور',
              role: 'أخصائي تجميل وزراعة الأسنان',
              bio: 'خبرة 14 عاماً في علاجات الأسنان التجميلية والليزر.',
              active: true,
            },
            {
              id: 'stf-c2',
              name: 'د. ليلى الشريف',
              role: 'أخصائية الجلدية والعناية بالبشرة',
              bio: 'متخصصة في جلسات الهيدرافيشل والعناية الطبية.',
              active: true,
            },
          ]
        : t.id === 'tenant-barber'
        ? [
            {
              id: 'stf-b1',
              name: 'الأسطة مصطفى التركي',
              role: 'كبير مصففي الشعر واللحية',
              bio: 'خبرة 12 عاماً في القصات الكلاسيكية والتدريج الحديث.',
              active: true,
            },
            {
              id: 'stf-b2',
              name: 'الشيف كريم العناية',
              role: 'أخصائي عناية البشرة واللحية',
              bio: 'متخصص في جلسات البخار والماسكات الملكية.',
              active: true,
            },
          ]
        : [];

    const defaultCatalog: CatalogItem[] =
      t.id === 'tenant-showroom'
        ? [
            {
              id: 'cat-sh1',
              category: 'العطور الشرقية',
              title: 'عود ملكي كمبودي (100 مل)',
              description: 'تركيبة عود معتّق بثبات يتجاوز 24 ساعة مع علبة خشبية فاخرة.',
              priceTRY: 1850,
              imageUrl: '/stock/boutique-showroom.webp',
              active: true,
            },
            {
              id: 'cat-sh2',
              category: 'هدايا الشركات',
              title: 'صندوق الإهداء التنفيذي (VIP Box)',
              description: 'عطر + مبخرة كريستال + طباعة شعار الشركة بالذهب.',
              priceTRY: 2900,
              imageUrl: '/stock/consulting-office.webp',
              active: true,
            },
          ]
        : t.id === 'tenant-restaurant'
        ? [
            {
              id: 'cat-r1',
              category: 'المشاوي الشامية',
              title: 'صينية مشاوي ملكية (4 أشخاص)',
              description: 'كباب حلبي، شيش طاووق، ريش غنم مع مقبلات ساخنة وخبز تنور.',
              priceTRY: 1650,
              imageUrl: '/stock/restaurant-lounge.webp',
              active: true,
            },
            {
              id: 'cat-r2',
              category: 'المقبلات والسلطات',
              title: 'تشكيلة مازة شامية باردة وساخنة',
              description: 'حمص باللحمة، متبل، فتوش، كبة مقلية، وورق عنب بالزيت.',
              priceTRY: 480,
              imageUrl: '/stock/restaurant-lounge.webp',
              active: true,
            },
          ]
        : [];

    const defaultOffers: OfferItem[] =
      t.id === 'tenant-clinic'
        ? [
            {
              id: 'off-c1',
              title: 'كشف واستشارة أولية + تصوير أشعة بسعر مخفض',
              badge: 'عرض العيادة',
              details: 'احجز موعدك أونلاين واستفد من الباقة الترحيبية للمرضى الجدد.',
              validUntil: addDaysISO(today, 25),
              active: true,
            },
          ]
        : t.id === 'tenant-barber'
        ? [
            {
              id: 'off-b1',
              title: 'باقة العريس الملكية بخصم 20% هذا الشهر',
              badge: 'عرض الشهر',
              details: 'حلاقة + لحية + تنظيف بشرة عميق + جلسة مساج مريحة.',
              validUntil: addDaysISO(today, 20),
              active: true,
            },
          ]
        : t.id === 'tenant-showroom'
        ? [
            {
              id: 'off-sh1',
              title: 'توصيل مجاني داخل إسطنبول لطلبات الهدايا',
              badge: 'عرض خاص',
              details: 'يشمل التغليف الفاخر وبطاقة إهداء مكتوبة حسب الطلب.',
              validUntil: addDaysISO(today, 30),
              active: true,
            },
          ]
        : [];

    const defaultFaqs: FaqItem[] =
      t.id === 'tenant-clinic'
        ? [
            {
              id: 'faq-c1',
              question: 'هل تتوفر استشارات أونلاين قبل السفر لإسطنبول؟',
              answer: 'نعم، اختر «استشارة أونلاين» أثناء الحجز وسيتواصل معك الطبيب عبر مكالمة فيديو.',
              active: true,
            },
          ]
        : t.id === 'tenant-showroom'
        ? [
            {
              id: 'faq-sh1',
              question: 'هل يتوفر توصيل لكافة مناطق إسطنبول وتركيا؟',
              answer: 'نعم، نوفر توصيلاً في نفس اليوم داخل إسطنبول وشحناً مؤمّناً لباقي المدن التركية.',
              active: true,
            },
          ]
        : [];

    const allowStaffDefault = t.id === 'tenant-clinic' || t.id === 'tenant-barber';
    const allowMenuDefault = t.id === 'tenant-showroom' || t.id === 'tenant-restaurant';

    return {
      ...t,
      nameTR:
        t.nameTR ||
        (t.id === 'tenant-clinic'
          ? 'Dr. Kerim El-Mansur — Elit Diş & Cilt Kliniği'
          : t.id === 'tenant-barber'
          ? 'Sultan Klasik Erkek Kuaförü'
          : t.id === 'tenant-showroom'
          ? 'Dar Al Nokhba Lüks Parfüm & Hediye'
          : undefined),
      templateId: t.templateId || defaultTemplateForCategory(t.category),
      turkishEnabled: t.turkishEnabled ?? isFlagship,
      reviewsEnabled: t.reviewsEnabled ?? isFlagship,
      staffBookingEnabled: t.staffBookingEnabled ?? allowStaffDefault,
      menuCatalogEnabled: t.menuCatalogEnabled ?? allowMenuDefault,
      offersFaqEnabled: t.offersFaqEnabled ?? isFlagship,
      permissions: {
        bookingChannel: derivedChannel,
        allowScheduleControl: derivedScheduleControl,
        allowTurkishLang: legacyPerm?.allowTurkishLang ?? isFlagship,
        allowReviews: legacyPerm?.allowReviews ?? isFlagship,
        allowStaffBooking: legacyPerm?.allowStaffBooking ?? allowStaffDefault,
        allowMenuCatalog: legacyPerm?.allowMenuCatalog ?? allowMenuDefault,
        allowOffersFaq: legacyPerm?.allowOffersFaq ?? isFlagship,
        allowAnalytics: legacyPerm?.allowAnalytics ?? isFlagship,
        allowGallery: legacyPerm?.allowGallery ?? true,
        allowVisitTypes:
          legacyPerm?.allowVisitTypes ??
          (t.category === 'عيادة وطب' || t.category === 'استشارات ومحاماة'),
        whatsappAutoRedirect: legacyPerm?.whatsappAutoRedirect ?? false,
        allowCustomDomain: legacyPerm?.allowCustomDomain ?? t.planId !== 'starter',
      },
      schedule: {
        ...t.schedule,
        blockedSlots:
          t.schedule?.blockedSlots ||
          (t.id === 'tenant-clinic' ? { [today]: ['13:00', '13:30'] } : {}),
        paused: t.schedule?.paused ?? false,
      },
      gallery: hasGallery ? t.gallery : defaultGallery,
      reviews: hasReviews ? t.reviews : defaultReviews,
      staffMembers: hasStaffMembers ? t.staffMembers : defaultStaffMembers,
      catalogItems: hasCatalogItems ? t.catalogItems : defaultCatalog,
      offers: hasOffers ? t.offers : defaultOffers,
      faqs: hasFaqs ? t.faqs : defaultFaqs,
      socialLinks: t.socialLinks || (t.socialUrl ? { instagram: t.socialUrl } : {}),
    };
  });

  const deletedIds = new Set(
    Array.isArray(parsed.settings?.deletedTenantIds)
      ? parsed.settings.deletedTenantIds.filter((x): x is string => typeof x === 'string')
      : []
  );

  if (deletedIds.size > 0) {
    for (let i = migratedTenants.length - 1; i >= 0; i--) {
      if (deletedIds.has(migratedTenants[i].id)) {
        migratedTenants.splice(i, 1);
        changed = true;
      }
    }
  }

  if (!deletedIds.has('tenant-showroom')) {
    const showroomIdx = migratedTenants.findIndex((t) => t.id === 'tenant-showroom');
    if (showroomIdx === -1) {
      migratedTenants.unshift(createShowcaseTenant(today));
      changed = true;
    } else {
      const existingShowroom = migratedTenants[showroomIdx];
      const needsDesignUpgrade =
        !existingShowroom.customHtml || !existingShowroom.customHtml.includes('darnokhba-design-v6');
      const needsCoverUpgrade =
        !existingShowroom.coverImage || existingShowroom.coverImage === '/stock/boutique-showroom.webp';
      if (needsDesignUpgrade || needsCoverUpgrade) {
        const freshShowroom = createShowcaseTenant(today);
        migratedTenants[showroomIdx] = {
          ...existingShowroom,
          whatsapp: '',
          coverImage: needsCoverUpgrade ? freshShowroom.coverImage : existingShowroom.coverImage,
          accentColor: freshShowroom.accentColor,
          useCustomHtml: true,
          customHtml: needsDesignUpgrade ? freshShowroom.customHtml : existingShowroom.customHtml,
        };
        changed = true;
      }
    }
  }

  // Remove accidental duplicate cultural clone if present from earlier migration
  const dupIdx = migratedTenants.findIndex((t) => t.id === 'tenant-sig-darnokhba');
  if (dupIdx !== -1) {
    migratedTenants.splice(dupIdx, 1);
    changed = true;
  }

  // One-time upgrade & non-destructive install of the signature full-page animated multi-language sites
  const sigFlagKey = 'sp_sig7_full_html_v27';
  const alreadyUpgradedSig7 =
    typeof localStorage !== 'undefined' && localStorage.getItem(sigFlagKey) === '1';
  if (!alreadyUpgradedSig7) {
    const sigTenants = createSignatureShowcaseTenants(today).filter((t) => !deletedIds.has(t.id));
    const sigById = new Map(sigTenants.map((t) => [t.id, t]));
    for (let i = 0; i < migratedTenants.length; i++) {
      const existing = migratedTenants[i];
      const fresh = sigById.get(existing.id);
      if (!fresh) continue;
      changed = true;
      migratedTenants[i] = {
        ...existing,
        coverImage: fresh.coverImage,
        gallery: fresh.gallery,
        useCustomHtml: true,
        customHtml: fresh.customHtml,
      };
    }
    const existingIds = new Set(migratedTenants.map((t) => t.id));
    const existingSlugs = new Set(migratedTenants.map((t) => t.slug));
    const toAdd = sigTenants.filter(
      (t) => !deletedIds.has(t.id) && !existingIds.has(t.id) && !existingSlugs.has(t.slug)
    );
    if (toAdd.length > 0) {
      migratedTenants.unshift(...toAdd);
      changed = true;
    }
    try {
      localStorage.setItem(sigFlagKey, '1');
    } catch {
      // ignore storage errors
    }
  }

  // One-time fix: disable legacy seeded WhatsApp auto-redirect on platform-booking sites unless explicitly opted in
  const waRedirectFixKey = 'sp_platform_no_wa_redirect_v1';
  const alreadyFixedWaRedirect =
    typeof localStorage !== 'undefined' && localStorage.getItem(waRedirectFixKey) === '1';
  if (!alreadyFixedWaRedirect) {
    for (let i = 0; i < migratedTenants.length; i++) {
      const existing = migratedTenants[i];
      if (
        existing.permissions?.bookingChannel === 'platform' &&
        existing.permissions?.whatsappAutoRedirect &&
        !existing.permissions?.whatsappAutoRedirectOptIn
      ) {
        changed = true;
        migratedTenants[i] = {
          ...existing,
          permissions: {
            ...existing.permissions,
            whatsappAutoRedirect: false,
          },
        };
      }
    }
    try {
      localStorage.setItem(waRedirectFixKey, '1');
    } catch {
      // ignore storage errors
    }
  }

  const defaultRate = parsed.settings?.usdToTryRate > 0 ? parsed.settings.usdToTryRate : 36;
  const seedFallback = createInitialState();

  const filteredParsedModules =
    Array.isArray(parsed.modules) && parsed.modules.length > 0
      ? filterSellableModules(parsed.modules)
      : [];

  const rawModules = (
    filteredParsedModules.length > 0 ? filteredParsedModules : createDefaultModules()
  ).map((m) => {
    const monthlyUSD =
      typeof m.priceMonthlyUSD === 'number' && m.priceMonthlyUSD > 0
        ? m.priceMonthlyUSD
        : Math.max(1, Math.round((m.priceMonthlyTRY || 0) / defaultRate));
    const yearlyUSD =
      typeof m.priceYearlyUSD === 'number' && m.priceYearlyUSD > 0
        ? m.priceYearlyUSD
        : Math.max(1, Math.round((m.priceYearlyTRY || 0) / defaultRate));
    if (m.priceMonthlyUSD !== monthlyUSD || m.priceYearlyUSD !== yearlyUSD) {
      changed = true;
    }
    return {
      ...m,
      priceMonthlyUSD: monthlyUSD,
      priceYearlyUSD: yearlyUSD,
    };
  });

  if (!Array.isArray(parsed.modules) || parsed.modules.length !== rawModules.length) {
    changed = true;
  }

  // Upgrade legacy default plan labels to the Turkish-market aligned plans while keeping custom Master edits intact
  const migratedPlans = (Array.isArray(parsed.plans) && parsed.plans.length > 0
    ? parsed.plans
    : seedFallback.plans
  ).map((p) => {
    const fallbackPlan = seedFallback.plans.find((fp) => fp.id === p.id);
    if (
      fallbackPlan &&
      (p.name === 'الموقع التعريفي العادي' ||
        p.name === 'موقع تعريفي + إضافة الحجز' ||
        p.name === 'باقة برو (حجز + تحكم الساعات)')
    ) {
      changed = true;
      return fallbackPlan;
    }
    return p;
  });

  const hasInvoices = Array.isArray(parsed.invoices);
  const hasTickets = Array.isArray(parsed.supportTickets);
  const hasLogs = Array.isArray(parsed.auditLogs);
  const hasSeoSettings = Boolean(parsed.settings?.seoTitle);
  const hasUsdRate = typeof parsed.settings?.usdToTryRate === 'number' && parsed.settings.usdToTryRate > 0;
  const hasParentBrand = Boolean(parsed.settings?.parentBrandName);

  if (!hasInvoices || !hasTickets || !hasLogs || !hasSeoSettings || !hasUsdRate || !hasParentBrand) {
    changed = true;
  }

  // Ensure English demo titles exist for flagship demo tenants
  const finalTenants = migratedTenants
    .filter((t) => t && t.id && t.slug && t.slug !== 'undefined' && t.slug !== 'null' && String(t.slug).trim() !== '')
    .map((t) => {
    if (t.nameEN) return t;
    if (t.id === 'tenant-showroom') {
      changed = true;
      return {
        ...t,
        nameEN: 'Dar Al Nokhba Luxury Perfumes & Gifts',
        taglineEN: 'Bespoke oriental perfumes and executive luxury gift boxes for individuals & corporations',
        descriptionEN:
          'Boutique perfume house in Nisantasi, Istanbul specializing in royal oud, oriental fragrances, and bespoke corporate luxury gifts with fast delivery.',
      };
    }
    if (t.id === 'tenant-barber') {
      changed = true;
      return {
        ...t,
        nameEN: 'Al-Sultan Classic Grooming Studio',
        taglineEN: 'Classic Turkish grooming & modern luxury care — book via WhatsApp in seconds',
        descriptionEN:
          'Classic Turkish barbering, precision beard styling, and luxury skincare in Fatih using fully sterilized equipment.',
      };
    }
    if (t.id === 'tenant-clinic') {
      changed = true;
      return {
        ...t,
        nameEN: 'Dr. Kerim Al-Mansour — Elite Dental & Skin Clinic',
        taglineEN: 'Dental & dermatology specialists — book in-clinic, online video, or home visits',
        descriptionEN:
          'Modern dental care and dermatology clinic in Basaksehir, Istanbul. Zero-wait online scheduling with in-clinic, video consultation, and home visit options.',
      };
    }
    return t;
  });

  const cleanFakeFlag = 'sp_clean_real_ops_v1';
  const shouldPurgeSeedOps =
    typeof localStorage !== 'undefined' && localStorage.getItem(cleanFakeFlag) !== '1';

  const FAKE_BOOKINGS = new Set(['bk-1001', 'bk-1002', 'bk-1003', 'bk-2001']);
  const FAKE_INVOICES = new Set(['inv-101', 'inv-102', 'inv-103', 'inv-104']);
  const FAKE_TICKETS = new Set(['tkt-1', 'tkt-2']);
  const FAKE_RENEWALS = new Set(['ren-1']);
  const FAKE_LOGS = new Set(['log-1', 'log-2']);

  const cleanedBookings =
    shouldPurgeSeedOps && Array.isArray(parsed.bookings)
      ? parsed.bookings.filter((b) => !FAKE_BOOKINGS.has(b.id))
      : parsed.bookings || [];
  const cleanedInvoices =
    shouldPurgeSeedOps && Array.isArray(parsed.invoices)
      ? parsed.invoices.filter((i) => !FAKE_INVOICES.has(i.id))
      : parsed.invoices || [];
  const cleanedTickets =
    shouldPurgeSeedOps && Array.isArray(parsed.supportTickets)
      ? parsed.supportTickets.filter((t) => !FAKE_TICKETS.has(t.id))
      : parsed.supportTickets || [];
  const cleanedRenewals =
    shouldPurgeSeedOps && Array.isArray(parsed.renewalRequests)
      ? parsed.renewalRequests.filter((r) => !FAKE_RENEWALS.has(r.id))
      : parsed.renewalRequests || [];
  const cleanedLogs =
    shouldPurgeSeedOps && Array.isArray(parsed.auditLogs)
      ? parsed.auditLogs.filter((l) => !FAKE_LOGS.has(l.id))
      : parsed.auditLogs || [];

  if (shouldPurgeSeedOps) {
    changed = true;
    try {
      localStorage.setItem(cleanFakeFlag, '1');
    } catch {
      // ignore storage errors
    }
  }

  const nextState: PlatformState = {
    ...parsed,
    tenants: finalTenants,
    bookings: cleanedBookings,
    renewalRequests: cleanedRenewals,
    plans: migratedPlans,
    modules: rawModules,
    invoices: cleanedInvoices,
    supportTickets: cleanedTickets,
    auditLogs: cleanedLogs,
    settings: {
      ...seedFallback.settings,
      ...parsed.settings,
      platformName:
        !parsed.settings?.platformName ||
        parsed.settings.platformName === 'مواعيد برو' ||
        parsed.settings.platformName === 'واجهة برو'
          ? 'SitePilot'
          : parsed.settings.platformName,
      parentBrandName: parsed.settings?.parentBrandName ?? '',
      mainStoreUrl: parsed.settings?.mainStoreUrl || seedFallback.settings.mainStoreUrl,
      trialEnabled:
        typeof parsed.settings?.trialEnabled === 'boolean'
          ? parsed.settings.trialEnabled
          : false,
      defaultTrialDays:
        !parsed.settings?.defaultTrialDays || parsed.settings.defaultTrialDays === 14
          ? 7
          : parsed.settings.defaultTrialDays,
      currencyDefault: hasUsdRate ? parsed.settings.currencyDefault : 'USD',
      usdToTryRate: hasUsdRate ? parsed.settings.usdToTryRate : seedFallback.settings.usdToTryRate,
      cloudinaryRootFolder:
        parsed.settings?.cloudinaryRootFolder || seedFallback.settings.cloudinaryRootFolder,
      seoTitle:
        !parsed.settings?.seoTitle ||
        parsed.settings.seoTitle.includes('مواعيد برو') ||
        parsed.settings.seoTitle.includes('واجهة برو')
          ? seedFallback.settings.seoTitle
          : parsed.settings.seoTitle,
      seoDescription: !parsed.settings?.seoDescription
        ? seedFallback.settings.seoDescription
        : parsed.settings.seoDescription,
      seoKeywords: parsed.settings?.seoKeywords || seedFallback.settings.seoKeywords,
    },
  };

  if (changed) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore quota / private browsing storage restrictions
    }
  }
  return nextState;
}

export function createCleanGuestState(): PlatformState {
  const initial = createInitialState();
  return {
    ...initial,
    tenants: initial.tenants.map((t) => ({
      ...t,
      ownerUid: '',
      ownerEmail: '',
      internalNotes: undefined,
    })),
    bookings: [],
    invoices: [],
    renewalRequests: [],
    supportTickets: [],
    auditLogs: [],
  };
}

export function loadPlatformState(options?: { persistIfEmpty?: boolean }): PlatformState {
  const persistIfEmpty = options?.persistIfEmpty !== false;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialState();
      if (persistIfEmpty) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
        } catch {
          // Ignore quota / private browsing storage restrictions
        }
      }
      return initial;
    }
    return migrateState(JSON.parse(raw) as PlatformState);
  } catch {
    return createInitialState();
  }
}

export function savePlatformState(state: PlatformState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota / private browsing storage restrictions
  }
}

export function loadAuthSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession> | null;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.uid !== 'string') {
      return null;
    }
    // Never trust a cached 'master' role from localStorage before Firebase Auth verifies it
    if (parsed.role === 'master') {
      return null;
    }
    if (parsed.role !== 'tenant' && parsed.role !== 'user') {
      return null;
    }
    return {
      role: parsed.role,
      uid: parsed.uid,
      email: typeof parsed.email === 'string' ? parsed.email : '',
      name: typeof parsed.name === 'string' ? parsed.name : '',
      ...(typeof parsed.tenantId === 'string' ? { tenantId: parsed.tenantId } : {}),
    };
  } catch {
    return null;
  }
}

export function saveAuthSession(session: AuthSession | null) {
  try {
    if (!session) {
      localStorage.removeItem(AUTH_KEY);
    } else {
      localStorage.setItem(AUTH_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore quota / private browsing storage restrictions
  }
}

export function createBookingRecord(
  state: PlatformState,
  payload: {
    tenantId: string;
    serviceId?: string;
    staffMemberId?: string;
    staffMemberName?: string;
    date: string;
    time: string;
    customerName: string;
    customerPhone: string;
    notes: string;
    visitType?: VisitType;
    status?: BookingStatus;
  }
): { ok: true; state: PlatformState; booking: Booking } | { ok: false; error: string } {
  const tenant = state.tenants.find((t) => t.id === payload.tenantId);
  if (!tenant) {
    return { ok: false, error: 'النشاط المطلوب غير موجود.' };
  }
  if (!isTenantActiveForBooking(tenant) && payload.status !== 'confirmed') {
    return { ok: false, error: 'نظام الحجز لهذا النشاط غير متاح حالياً.' };
  }
  if (tenant.schedule.paused && payload.status !== 'confirmed') {
    return { ok: false, error: 'الحجوزات متوقفة مؤقتاً من قِبل صاحب النشاط.' };
  }
  if (
    tenant.schedule.blockedSlots?.[payload.date]?.includes(payload.time) &&
    payload.status !== 'confirmed'
  ) {
    return { ok: false, error: 'عذراً، هذه الساعة موقوفة حالياً. يرجى اختيار ساعة أخرى متاحة.' };
  }

  const conflict = state.bookings.some(
    (b) =>
      b.tenantId === payload.tenantId &&
      b.date === payload.date &&
      b.time === payload.time &&
      b.status !== 'cancelled'
  );
  if (conflict) {
    return {
      ok: false,
      error: 'عذراً، هذا الموعد تم حجزه للتو. يرجى اختيار وقت آخر متاح.',
    };
  }

  const matchedService = payload.serviceId
    ? tenant.services.find((s) => s.id === payload.serviceId)
    : undefined;

  const service = matchedService || {
    id: 'general',
    title: 'حجز موعد',
    duration: tenant.schedule.slotIntervalMinutes || 30,
    priceTRY: 0,
    priceUSD: 0,
  };

  const refNum = Math.floor(1000 + Math.random() * 9000);
  const booking: Booking = {
    id: `bk-${Date.now()}`,
    referenceCode: `BK-${refNum}`,
    tenantId: tenant.id,
    serviceId: service.id,
    serviceTitle: service.title,
    serviceDuration: service.duration,
    staffMemberId: payload.staffMemberId,
    staffMemberName: payload.staffMemberName,
    visitType: payload.visitType,
    priceTRY: service.priceTRY,
    priceUSD: service.priceUSD,
    date: payload.date,
    time: payload.time,
    customerName: payload.customerName.trim(),
    customerPhone: payload.customerPhone.trim(),
    notes: payload.notes.trim(),
    status: payload.status || 'pending',
    createdAt: todayISO(),
  };

  const nextState: PlatformState = {
    ...state,
    bookings: [booking, ...state.bookings],
  };

  return { ok: true, state: nextState, booking };
}

export function createNewTenantRecord(
  state: PlatformState,
  input: {
    name: string;
    nameTR?: string;
    nameEN?: string;
    tagline?: string;
    taglineTR?: string;
    taglineEN?: string;
    description?: string;
    descriptionTR?: string;
    descriptionEN?: string;
    seoTitle?: string;
    seoDescription?: string;
    seoKeywords?: string;
    category: TenantCategory;
    city: string;
    address?: string;
    phone: string;
    email: string;
    password?: string;
    slug?: string;
    planId?: 'starter' | 'booking_pro' | 'enterprise';
    bookingChannel?: BookingChannel;
    allowScheduleControl?: boolean;
    allowTurkishLang?: boolean;
    allowReviews?: boolean;
    allowStaffBooking?: boolean;
    allowMenuCatalog?: boolean;
    allowOffersFaq?: boolean;
    allowAnalytics?: boolean;
    allowVisitTypes?: boolean;
    allowCustomDomain?: boolean;
    templateId?: WebsiteTemplate;
    theme?: Tenant['theme'];
    accentColor?: string;
    backgroundColor?: string;
    coverImage?: string;
    socialLinks?: Tenant['socialLinks'];
    services?: Tenant['services'];
    gallery?: Tenant['gallery'];
    offers?: Tenant['offers'];
    faqs?: Tenant['faqs'];
    customHtml?: string;
    useCustomHtml?: boolean;
    durationDays?: number;
    ownerUid?: string;
    selectedAddonLabels?: string[];
    billingCycle?: 'monthly' | 'yearly';
    isSelfSignup?: boolean;
    requiresPayment?: boolean;
    requestedOrderTotalTRY?: number;
  }
): { ok: true; state: PlatformState; tenant: Tenant; invoiceNumber?: string } | { ok: false; error: string } {
  const emailLower = input.email.trim().toLowerCase();
  if (emailLower === MASTER_ADMIN_EMAIL.toLowerCase()) {
    return { ok: false, error: 'هذا البريد محجوز لإدارة المنصة.' };
  }
  if (state.tenants.some((t) => t.ownerEmail.toLowerCase() === emailLower)) {
    return { ok: false, error: 'هذا البريد الإلكتروني مسجل مسبقاً. يمكنك تسجيل الدخول.' };
  }

  let slug = slugifyArabicOrLatin(input.slug || input.name);
  if (state.tenants.some((t) => t.slug === slug)) {
    slug = `${slug}-${Date.now().toString().slice(-3)}`;
  }

  const coverByCategory: Record<TenantCategory, string> = {
    'متجر وشركة': COVER_PRESETS[0].url,
    'صالون وحلاقة': COVER_PRESETS[1].url,
    'عيادة وطب': COVER_PRESETS[3].url,
    'مطعم وكافيه': COVER_PRESETS[4].url,
    'عقارات ومقاولات': COVER_PRESETS[5].url,
    'مطبعة ودعاية': COVER_PRESETS[0].url,
    'استشارات ومحاماة': COVER_PRESETS[5].url,
    'لياقة ورياضة': COVER_PRESETS[1].url,
    'مركز خدمات وصيانة': COVER_PRESETS[5].url,
  };

  const themeByCategory: Record<TenantCategory, Tenant['theme']> = {
    'متجر وشركة': 'dark-luxury',
    'صالون وحلاقة': 'dark-luxury',
    'عيادة وطب': 'light-clinic',
    'مطعم وكافيه': 'royal-warm',
    'عقارات ومقاولات': 'dark-luxury',
    'مطبعة ودعاية': 'dark-luxury',
    'استشارات ومحاماة': 'emerald-modern',
    'لياقة ورياضة': 'dark-luxury',
    'مركز خدمات وصيانة': 'dark-luxury',
  };

  // Self-signup starts in 7-day showcase trial with core site features enabled; paid booking/domain require Master activation
  const isStrictFreeTrial = Boolean(input.isSelfSignup);
  const resolvedChannel: BookingChannel = isStrictFreeTrial
    ? 'none'
    : input.bookingChannel ||
      (input.category === 'متجر وشركة' || input.category === 'مطبعة ودعاية' ? 'none' : 'platform');
  const requestedChannel: BookingChannel = input.bookingChannel || resolvedChannel;
  const resolvedPlan = isStrictFreeTrial
    ? 'starter'
    : input.planId || (resolvedChannel === 'none' ? 'starter' : 'booking_pro');
  const requestedPlan = input.planId || resolvedPlan;
  const resolvedTemplate = input.templateId || defaultTemplateForCategory(input.category);

  // Core built-in website capabilities are included by default
  const allowStaff = input.allowStaffBooking ?? true;
  const allowMenu = input.allowMenuCatalog ?? false;
  const allowOffers = input.allowOffersFaq ?? true;
  const allowAnalytics = input.allowAnalytics ?? true;
  const allowSchedule = input.allowScheduleControl ?? true;
  const allowLangs = input.allowTurkishLang ?? true;
  const allowReviews = input.allowReviews ?? true;
  const allowVisitTypes =
    input.allowVisitTypes ??
    (input.category === 'عيادة وطب' ||
      input.category === 'استشارات ومحاماة' ||
      input.category === 'عقارات ومقاولات');

  const today = todayISO();
  const trialEnabled = Boolean(state.settings.trialEnabled);
  const trialDays = input.durationDays ?? (state.settings.defaultTrialDays || 7);
  const initials = input.name.trim().slice(0, 2) || 'نش';

  const matchedPresetForTemplate = INDUSTRY_PRESETS.find((p) => p.templateId === resolvedTemplate);
  const templatePreviewDefaults = matchedPresetForTemplate
    ? buildPresetPreviewTenant(matchedPresetForTemplate)
    : null;
  const coverUrl =
    input.coverImage?.trim() ||
    templatePreviewDefaults?.coverImage ||
    coverByCategory[input.category];

  const defaultGallery =
    input.gallery && input.gallery.length > 0
      ? input.gallery
      : [
          {
            id: `gal-${Date.now()}-1`,
            url: coverUrl,
            caption: input.name.trim(),
          },
        ];

  const defaultServices =
    input.services && input.services.length > 0
      ? input.services
      : [
          {
            id: `srv-${Date.now()}-1`,
            title: resolvedChannel === 'none' ? 'خدمة / منتج رئيسي' : 'موعد استشارة / خدمة أساسية',
            duration: resolvedChannel === 'none' ? 0 : 30,
            priceTRY: 400,
            priceUSD: 0,
            description: 'يمكنك تعديل اسم الخدمة ومدتها وسعرها من لوحة التحكم.',
            active: true,
          },
        ];

  const tenant: Tenant = {
    id: `tenant-${Date.now()}`,
    ownerUid: input.ownerUid || `pending-${Date.now()}`,
    ownerEmail: emailLower,
    slug,
    name: input.name.trim(),
    nameTR: input.nameTR?.trim() || undefined,
    nameEN: input.nameEN?.trim() || undefined,
    tagline:
      input.tagline?.trim() ||
      (resolvedChannel === 'none'
        ? `خدمات ومنتجات مميزة في ${input.city.trim()}`
        : `احجز موعدك إلكترونياً بسهولة في ${input.city.trim()}`),
    taglineTR: input.taglineTR?.trim() || undefined,
    taglineEN: input.taglineEN?.trim() || undefined,
    category: input.category,
    description:
      input.description?.trim() ||
      (resolvedChannel === 'none'
        ? `أهلاً بكم في ${input.name.trim()} — تصفّح خدماتنا ومعرض أعمالنا وتواصل معنا مباشرة في ${input.city.trim()}.`
        : `أهلاً بكم في ${input.name.trim()} — تعرّف على خدماتنا ومعرض أعمالنا واحجز موعدك مباشرة في ${input.city.trim()}.`),
    descriptionTR: input.descriptionTR?.trim() || undefined,
    descriptionEN: input.descriptionEN?.trim() || undefined,
    seoTitle: input.seoTitle?.trim() || `${input.name.trim()} — ${input.category} في ${input.city.trim()}`,
    seoDescription:
      input.seoDescription?.trim() ||
      `الموقع الرسمي لـ ${input.name.trim()} في ${input.city.trim()} — تصفّح الخدمات والأسعار وتواصل مباشرة.`,
    seoKeywords: input.seoKeywords?.trim() || undefined,
    city: input.city.trim() || 'إسطنبول',
    address: input.address?.trim() || input.city.trim() || 'إسطنبول',
    phone: input.phone.trim(),
    whatsapp: input.phone.replace(/[^0-9]/g, ''),
    socialLinks: input.socialLinks || {},
    coverImage: coverUrl,
    logoInitials: initials,
    templateId: resolvedTemplate,
    theme: input.theme || templatePreviewDefaults?.theme || themeByCategory[input.category],
    accentColor:
      input.accentColor?.trim() ||
      templatePreviewDefaults?.accentColor ||
      (resolvedTemplate === 'medical-clinic' ? '#0f766e' : '#f59e0b'),
    backgroundColor: input.backgroundColor?.trim() || templatePreviewDefaults?.backgroundColor || undefined,
    turkishEnabled: allowLangs,
    englishEnabled: allowLangs,
    reviewsEnabled: allowReviews,
    staffBookingEnabled: allowStaff,
    menuCatalogEnabled: allowMenu,
    offersFaqEnabled: allowOffers,
    planId: resolvedPlan,
    permissions: {
      bookingChannel: resolvedChannel,
      allowScheduleControl: allowSchedule,
      allowTurkishLang: allowLangs,
      allowReviews,
      allowStaffBooking: allowStaff,
      allowMenuCatalog: allowMenu,
      allowOffersFaq: allowOffers,
      allowAnalytics,
      allowGallery: true,
      allowVisitTypes,
      whatsappAutoRedirect: false,
      allowCustomDomain: isStrictFreeTrial ? false : input.allowCustomDomain ?? true,
    },
    subscriptionStatus: 'active',
    subscriptionEnd: addDaysISO(today, trialDays),
    createdAt: today,
    visitCount: 0,
    gallery: defaultGallery,
    reviews: [],
    staffMembers: [],
    catalogItems: [],
    offers: input.offers || [],
    faqs: input.faqs || [],
    schedule: {
      workingDays: [1, 2, 3, 4, 5, 6],
      startTime: '09:00',
      endTime: '18:00',
      slotIntervalMinutes: 30,
      closedDates: [],
      blockedSlots: {},
      paused: false,
    },
    services: defaultServices,
    ...(() => {
      if (input.customHtml) {
        return {
          customHtml: input.customHtml,
          useCustomHtml: Boolean(input.useCustomHtml && input.customHtml),
        };
      }
      const autoSigHtml = registeredSignatureBuilder
        ? registeredSignatureBuilder(resolvedTemplate, {
            nameAR: input.name.trim(),
            nameEN: input.nameEN?.trim() || input.name.trim(),
            nameTR: input.nameTR?.trim() || input.name.trim(),
            city: input.city.trim() || 'إسطنبول',
            phone: input.phone.trim(),
            whatsapp: input.phone.replace(/[^0-9]/g, '') || '905348881234',
            coverImage: coverUrl,
          })
        : null;
      return autoSigHtml
        ? { customHtml: autoSigHtml, useCustomHtml: true }
        : { customHtml: undefined, useCustomHtml: false };
    })(),
  };

  const signupRequest: RenewalRequest | null = input.requiresPayment
    ? {
        id: `ren-signup-${Date.now()}`,
        tenantId: tenant.id,
        tenantName: tenant.name,
        requestedPlanId: requestedPlan,
        months: input.billingCycle === 'yearly' ? 12 : 1,
        note: [
          `طلب اشتراك وتفعيل مدفوع (${input.billingCycle === 'yearly' ? 'سنوي' : 'شهري'})`,
          requestedChannel !== 'none'
            ? `نظام الحجز المطلوب: ${BOOKING_CHANNEL_META[requestedChannel].short}`
            : '',
          input.selectedAddonLabels && input.selectedAddonLabels.length > 0
            ? `الإضافات المطلوبة: ${input.selectedAddonLabels.join('، ')}`
            : '',
        ]
          .filter(Boolean)
          .join(' — '),
        status: 'pending',
        createdAt: today,
      }
    : null;

  let workingState: PlatformState = {
    ...state,
    tenants: [tenant, ...state.tenants],
    renewalRequests: signupRequest
      ? [signupRequest, ...state.renewalRequests]
      : state.renewalRequests,
  };

  let createdInvoiceNumber: string | undefined;
  if (input.requiresPayment && (input.requestedOrderTotalTRY || 0) > 0) {
    const planObj = state.plans.find((p) => p.id === requestedPlan);
    workingState = createInvoiceRecord(workingState, {
      tenantId: tenant.id,
      tenantName: tenant.name,
      planId: requestedPlan,
      planName: planObj?.name || requestedPlan,
      amountTRY: Math.round(input.requestedOrderTotalTRY || 0),
      paymentMethod: 'بطاقة ائتمان',
      status: 'pending',
      periodLabel: input.billingCycle === 'yearly' ? 'اشتراك سنوي + خدمات' : 'اشتراك شهري + خدمات',
      notes: signupRequest?.note,
    });
    createdInvoiceNumber = workingState.invoices[0]?.invoiceNumber;
  }

  const nextState = appendAuditLog(workingState, {
    actor: input.isSelfSignup ? `تسجيل مشترك جديد (${tenant.ownerEmail})` : 'مدير المنصة (Master)',
    action: input.requiresPayment
      ? 'طلب اشتراك مدفوع (بانتظار الدفع)'
      : input.isSelfSignup
      ? trialEnabled
        ? `تسجيل تجربة مجانية (${trialDays} أيام عرض فقط)`
        : 'تسجيل عميل جديد'
      : 'إنشاء موقع مشترك',
    target: tenant.name,
    details: input.requiresPayment
      ? trialEnabled
        ? `باقة مطلوبة: ${requestedPlan} · بانتظار تأكيد الدفع (مفعّل مؤقتاً ${trialDays} أيام عرض فقط)`
        : `باقة مطلوبة: ${requestedPlan} · بانتظار تأكيد الدفع والتفعيل`
      : `تخصص: ${tenant.category} · قناة الحجز: ${BOOKING_CHANNEL_META[resolvedChannel].short} · ${trialDays} يوم`,
    severity: 'success',
  });

  return { ok: true, state: nextState, tenant, invoiceNumber: createdInvoiceNumber };
}
