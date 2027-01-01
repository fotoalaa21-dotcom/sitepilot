import { Tenant } from '../types';

export const GA4_ID_REGEX = /^(?:G|GT)-[A-Z0-9]{6,14}$/i;
export const META_PIXEL_ID_REGEX = /^\d{10,20}$/;
export const TIKTOK_PIXEL_ID_REGEX = /^[A-Z0-9]{15,30}$/i;

export function normalizeTrackingIds(input: {
  ga4MeasurementId?: string;
  metaPixelId?: string;
  tiktokPixelId?: string;
}) {
  const ga4 = (input.ga4MeasurementId || '').trim().toUpperCase();
  const meta = (input.metaPixelId || '').trim();
  const tiktok = (input.tiktokPixelId || '').trim().toUpperCase();

  return {
    ga4: ga4 && GA4_ID_REGEX.test(ga4) ? ga4 : '',
    meta: meta && META_PIXEL_ID_REGEX.test(meta) ? meta : '',
    tiktok: tiktok && TIKTOK_PIXEL_ID_REGEX.test(tiktok) ? tiktok : '',
    ga4Valid: !ga4 || GA4_ID_REGEX.test(ga4),
    metaValid: !meta || META_PIXEL_ID_REGEX.test(meta),
    tiktokValid: !tiktok || TIKTOK_PIXEL_ID_REGEX.test(tiktok),
  };
}

export function buildTrackingSnippetPreview(input: {
  ga4MeasurementId?: string;
  metaPixelId?: string;
  tiktokPixelId?: string;
}): string {
  const { ga4, meta, tiktok } = normalizeTrackingIds(input);
  const parts: string[] = [];

  if (ga4) {
    parts.push(
      `<!-- Google Analytics 4 -->\n<script async src="https://www.googletagmanager.com/gtag/js?id=${ga4}"></script>\n<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga4}');</script>`
    );
  }
  if (meta) {
    parts.push(
      `<!-- Meta Pixel -->\n<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${meta}');fbq('track','PageView');</script>`
    );
  }
  if (tiktok) {
    parts.push(
      `<!-- TikTok Pixel -->\n<script>!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.load('${tiktok}');ttq.page();}(window,document,'ttq');</script>`
    );
  }

  return parts.join('\n\n');
}

export type HealthFixTarget =
  | 'seo'
  | 'identity'
  | 'cover'
  | 'contact'
  | 'domain'
  | 'services'
  | 'gallery'
  | 'tracking'
  | 'languages';

export interface SiteHealthItem {
  id: string;
  label: string;
  passed: boolean;
  priority: 'critical' | 'recommended';
  detail: string;
  fixLabel: string;
  fixTarget: HealthFixTarget;
}

export interface SiteHealthReport {
  score: number;
  passedCount: number;
  totalCount: number;
  missingCriticalCount: number;
  grade: 'excellent' | 'good' | 'needs_work';
  gradeLabel: string;
  items: SiteHealthItem[];
}

export function evaluateTenantHealth(tenant: Tenant): SiteHealthReport {
  const seoTitle = (tenant.seoTitle || '').trim();
  const seoDesc = (tenant.seoDescription || '').trim();
  const seoKw = (tenant.seoKeywords || '').trim();
  const cover = (tenant.coverImage || '').trim();
  const phoneDigits = (tenant.whatsapp || tenant.phone || '').replace(/[^0-9]/g, '');
  const city = (tenant.city || '').trim();
  const address = (tenant.address || '').trim();
  const customDomain = (tenant.customDomain || '').trim();
  const activeServices = (tenant.services || []).filter((s) => s.active).length;
  const hasCustomDesign = Boolean(tenant.useCustomHtml && tenant.customHtml?.trim());
  const galleryCount = (tenant.gallery || []).length;
  const tracking = normalizeTrackingIds(tenant);
  const hasTracking = Boolean(tracking.ga4 || tracking.meta || tracking.tiktok);
  const hasMultiLang = Boolean(tenant.turkishEnabled || tenant.englishEnabled);

  const items: SiteHealthItem[] = [
    {
      id: 'seo_title',
      label: 'عنوان الصفحة لمحركات البحث (SEO Title)',
      passed: seoTitle.length >= 12 && seoTitle.length <= 75,
      priority: 'critical',
      detail:
        seoTitle.length === 0
          ? 'غير مضاف — يظهر اسم افتراضي ضعيف في نتائج جوجل.'
          : seoTitle.length < 12
          ? `قصير جداً (${seoTitle.length} حرفاً). الأفضل بين 20 و65 حرفاً.`
          : seoTitle.length > 75
          ? `طويل نسبياً (${seoTitle.length} حرفاً). قد يُقتطع في جوجل.`
          : `ممتاز (${seoTitle.length} حرفاً).`,
      fixLabel: 'تعديل العنوان',
      fixTarget: 'seo',
    },
    {
      id: 'seo_desc',
      label: 'وصف الموقع لجوجل ومشاركة الروابط (Meta Description)',
      passed: seoDesc.length >= 45 && seoDesc.length <= 170,
      priority: 'critical',
      detail:
        seoDesc.length === 0
          ? 'غير مضاف — أضف وصفاً واضحاً يظهر أسفل الرابط في جوجل وواتساب.'
          : seoDesc.length < 45
          ? `قصير (${seoDesc.length} حرفاً). الأفضل بين 60 و155 حرفاً.`
          : seoDesc.length > 170
          ? `طويل (${seoDesc.length} حرفاً). يُفضّل اختصاره لأقل من 160 حرفاً.`
          : `ممتاز (${seoDesc.length} حرفاً).`,
      fixLabel: 'كتابة الوصف',
      fixTarget: 'seo',
    },
    {
      id: 'seo_keywords',
      label: 'الكلمات المفتاحية (SEO Keywords)',
      passed: seoKw.split(/[,،]/).filter((k) => k.trim().length >= 2).length >= 2,
      priority: 'recommended',
      detail: seoKw
        ? 'مضافة وتساعد على توضيح نشاطك لمحركات البحث.'
        : 'أضف كلمتين إلى 5 كلمات يبحث بها عملاؤك عن خدمتك.',
      fixLabel: 'إضافة كلمات',
      fixTarget: 'seo',
    },
    {
      id: 'cover_image',
      label: 'صورة الغلاف ومعاينة المشاركة',
      passed: Boolean(cover && !cover.startsWith('data:')),
      priority: 'critical',
      detail:
        !cover
          ? 'لا توجد صورة غلاف — الموقع يفتقد صورة المعاينة عند مشاركته.'
          : cover.startsWith('data:')
          ? 'الصورة مخزّنة محلياً مؤقتاً؛ يُنصح برفعها برابط دائم للسرعة والمشاركة.'
          : 'صورة الغلاف جاهزة وتظهر في معاينة الروابط.',
      fixLabel: 'اختيار صورة',
      fixTarget: 'cover',
    },
    {
      id: 'contact_whatsapp',
      label: 'رقم الواتساب والتواصل المباشر',
      passed: phoneDigits.length >= 8,
      priority: 'critical',
      detail:
        phoneDigits.length >= 8
          ? 'رقم التواصل مضبوط وصحيح لاستقبال العملاء.'
          : 'رقم الهاتف/الواتساب ناقص أو غير مكتمل.',
      fixLabel: 'إضافة الرقم',
      fixTarget: 'contact',
    },
    {
      id: 'location_info',
      label: 'المدينة والعنوان الجغرافي',
      passed: Boolean(city && address),
      priority: 'recommended',
      detail:
        city && address
          ? `مضبوط: ${city}.`
          : 'أضف المدينة والعنوان الكامل لتحسين الظهور المحلي والثقة.',
      fixLabel: 'إكمال العنوان',
      fixTarget: 'identity',
    },
    {
      id: 'content_services',
      label: 'الخدمات أو التصميم المخصص المنشور',
      passed: activeServices >= 1 || hasCustomDesign,
      priority: 'critical',
      detail: hasCustomDesign
        ? 'موقع مخصص كامل منشور وجاهز للزوار.'
        : activeServices >= 1
        ? `يحتوي على ${activeServices} خدمات نشطة.`
        : 'لا توجد خدمات نشطة بعد — أضف خدمة واحدة على الأقل.',
      fixLabel: 'إضافة خدمات',
      fixTarget: 'services',
    },
    {
      id: 'gallery_photos',
      label: 'معرض الصور والأعمال',
      passed: galleryCount >= 1 || hasCustomDesign,
      priority: 'recommended',
      detail:
        hasCustomDesign && galleryCount === 0
          ? 'الصور مدمجة داخل التصميم المخصص.'
          : galleryCount >= 1
          ? `يحتوي المعرض على ${galleryCount} صور.`
          : 'أضف صورة واحدة على الأقل من أعمالك أو مقرّك.',
      fixLabel: 'إضافة صور',
      fixTarget: 'gallery',
    },
    {
      id: 'custom_domain',
      label: 'ربط دومين خاص (مثل brand.com)',
      passed: Boolean(customDomain),
      priority: 'recommended',
      detail: customDomain
        ? `مربوط بالنطاق: ${customDomain}`
        : 'يعمل حالياً عبر رابط المنصة — الدومين الخاص يرفع الثقة وتصدّر جوجل.',
      fixLabel: 'ربط دومين',
      fixTarget: 'domain',
    },
    {
      id: 'tracking_pixels',
      label: 'أكواد التتبع والإعلانات (GA4 / Meta / TikTok)',
      passed: hasTracking,
      priority: 'recommended',
      detail: hasTracking
        ? `مفعّل: ${[
            tracking.ga4 ? 'GA4' : '',
            tracking.meta ? 'Meta Pixel' : '',
            tracking.tiktok ? 'TikTok Pixel' : '',
          ]
            .filter(Boolean)
            .join(' · ')}`
        : 'أضف معرّف Google Analytics أو Meta/TikTok Pixel لقياس نتائج حملاتك.',
      fixLabel: 'إضافة كود تتبّع',
      fixTarget: 'tracking',
    },
    {
      id: 'multi_language',
      label: 'تعدد اللغات (عربي / تركي / إنجليزي)',
      passed: hasMultiLang,
      priority: 'recommended',
      detail: hasMultiLang
        ? 'الموقع يدعم أكثر من لغة لاستقطاب شريحة أوسع.'
        : 'تفعيل التركية والإنجليزية يضاعف فرص الوصول للعملاء.',
      fixLabel: 'إدارة اللغات',
      fixTarget: 'languages',
    },
  ];

  // Weighted scoring: critical checks carry 12 pts each (60), recommended carry 6-7 pts (40)
  const totalWeight = items.reduce((sum, it) => sum + (it.priority === 'critical' ? 2 : 1), 0);
  const earnedWeight = items.reduce(
    (sum, it) => sum + (it.passed ? (it.priority === 'critical' ? 2 : 1) : 0),
    0
  );
  const score = Math.round((earnedWeight / Math.max(1, totalWeight)) * 100);
  const passedCount = items.filter((i) => i.passed).length;
  const missingCriticalCount = items.filter((i) => !i.passed && i.priority === 'critical').length;

  const grade: SiteHealthReport['grade'] =
    score >= 85 ? 'excellent' : score >= 60 ? 'good' : 'needs_work';
  const gradeLabel =
    grade === 'excellent' ? 'ممتاز وجاهز للتصدّر' : grade === 'good' ? 'جيد جداً' : 'يحتاج إكمال';

  return {
    score,
    passedCount,
    totalCount: items.length,
    missingCriticalCount,
    grade,
    gradeLabel,
    items,
  };
}
