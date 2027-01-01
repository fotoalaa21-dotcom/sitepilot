import { Tenant } from '../types';

export interface SiteTechProfile {
  engine: 'custom-html' | 'react-template';
  shortLabel: string;
  fullTitle: string;
  languages: string;
  storageAndSync: string;
  howItWorksShort: string;
  howItWorksSteps: string[];
}

/**
 * Inspects a real Tenant or Preset preview tenant and returns an accurate,
 * plain-Arabic explanation of its programming languages and how it executes.
 */
export function describeSiteTechStack(tenant: Tenant): SiteTechProfile {
  const html = (tenant.customHtml || '').trim();
  const isCustomHtml = Boolean(tenant.useCustomHtml && html.length > 0);

  if (isCustomHtml) {
    const hasInteractiveBridge =
      html.includes('SITEPILOT_CUSTOM_') ||
      html.includes('postMessage') ||
      html.includes('darnokhba-design-v');

    const isReplica =
      tenant.slug === 'dar-al-nokhba-store' ||
      tenant.slug === 'lumiere-beauty' ||
      tenant.slug === 'velvet-salon' ||
      tenant.slug === 'dentocare-riyadh' ||
      tenant.slug === 'roast-mile-cafe' ||
      tenant.slug === 'syal-express';

    const variantNote = isReplica
      ? 'تصميم مخصص كامل الصفحات بـ HTML5 و CSS3 و JavaScript'
      : 'قالب تفاعلي مستقل بـ HTML5 و CSS3 و JavaScript';

    const bookingChannel = tenant.permissions?.bookingChannel || 'platform';
    const bookingDesc = hasInteractiveBridge
      ? 'نماذج الحجز والتواصل داخل الصفحة تتصل مباشرة عبر جسر postMessage مع منصة React لتحفظ الحجوزات فوراً في Cloud Firestore.'
      : bookingChannel === 'none'
      ? 'يعمل كموقع تعريفي/عرض مستقل يوجّه الزوار لصفحات العرض والتواصل المدمجة في الكود.'
      : 'الروابط والأزرار داخل الكود متصلة بنظام الحجز والواتساب وإعدادات المشترك في المنصة.';

    return {
      engine: 'custom-html',
      shortLabel: 'HTML5 · CSS3 · JS',
      fullTitle: `${variantNote} (صفحة مستقلة داخل Sandbox iframe)`,
      languages: 'HTML5 · CSS3 · Vanilla JavaScript · Firestore',
      storageAndSync: 'كود الصفحة الكامل محفوظ في Cloud Firestore ضمن سجل المشترك',
      howItWorksShort:
        'صفحة ويب مستقلة مكتوبة بـ HTML5 و CSS3 و JavaScript تُحفظ سحابياً وتعمل معزولة داخل iframe مع ربط فوري بقاعدة البيانات.',
      howItWorksSteps: [
        'الواجهة والتصميم: الصفحة مبنية بالكامل بلغات الويب القياسية (HTML5 للبنية، CSS3 للتنسيق والأنيميشن، و JavaScript للحركات والتنقل بين الصفحات).',
        'طريقة التشغيل والعزل: عند زيارة رابط الموقع، يقوم مشغّل المنصة بتجهيز الخطوط والصور ثم يعرض الصفحة داخل حاوية آمنة ومعزولة (Sandbox iframe) حتى لا يتضارب تصميمها مع لوحة التحكم.',
        'التخزين والمزامنة: كل نصوص الصفحة وصورها محفوظة في حقل customHtml بقاعدة البيانات Cloud Firestore ويمكن تعديل نصوصها وأكوادها مباشرة من المحرر الحي.',
        `الحجوزات والتفاعل: ${bookingDesc}`,
      ],
    };
  }

  const channel = tenant.permissions?.bookingChannel || 'platform';
  const bookingLine =
    channel === 'platform'
      ? 'نظام المواعيد يقرأ جدول الدوام ويقفل الساعات المحجوزة لحظياً ويحفظ كل حجز جديد في Cloud Firestore.'
      : channel === 'whatsapp'
      ? 'يجهز تفاصيل الحجز والتاريخ والساعة داخل الواجهة ثم يحوّل العميل مباشرة إلى واتساب لإرسال الطلب.'
      : 'يعمل كموقع تعريفي ديناميكي لعرض الهوية والخدمات ومعرض الصور دون نظام حجز مواعيد.';

  return {
    engine: 'react-template',
    shortLabel: 'React · TypeScript · Tailwind',
    fullTitle: 'تطبيق تفاعلي ديناميكي بـ React 19 و TypeScript و Tailwind CSS',
    languages: 'React 19 · TypeScript · Tailwind CSS · Cloud Firestore',
    storageAndSync: 'إعدادات الموقع والخدمات والصور تُقرأ لحظياً من Cloud Firestore',
    howItWorksShort:
      'موقع تفاعلي مبني بـ React و TypeScript و Tailwind CSS يقرأ الخدمات والألوان والصور لحظياً من السحابة ويدير الحجوزات مباشرة.',
    howItWorksSteps: [
      'الواجهة والبرمجة: الموقع لا يستخدم كود HTML جامد، بل هو مكون تفاعلي مكتوب بـ React 19 و TypeScript ومنسق بـ Tailwind CSS يتغير شكله تلقائياً حسب القالب المختار.',
      'تبديل القالب والألوان لحظياً: أي تعديل في الألوان، الخطوط، الشعار، الخدمات، أو اللغات (AR / TR / EN) ينعكس فوراً على الموقع من المحرر الحي أو لوحة العميل.',
      'الربط السحابي: جميع بيانات الموقع (الخدمات، الموظفون، المعرض، العروض، وجدول المواعيد) تُحفظ وتُقرأ مباشرة من قاعدة البيانات Cloud Firestore.',
      `نظام العمل والحجز: ${bookingLine}`,
    ],
  };
}
