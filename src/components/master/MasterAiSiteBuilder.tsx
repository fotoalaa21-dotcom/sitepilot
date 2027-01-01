import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookingChannel,
  GalleryItem,
  PlatformState,
  ServiceItem,
  Tenant,
  TenantCategory,
  WebsiteTemplate,
} from '../../types';
import {
  BOOKING_CHANNEL_META,
  COVER_PRESETS,
  createNewTenantRecord,
} from '../../store/platformStore';
import { uploadImageToCloudinary } from '../../utils/cloudinary';
import {
  compactHtmlSafely,
  detectHtmlDesignIssues,
  extractCompactTextForAi,
  extractEditableHtmlTexts,
  extractLocalHtmlMetadata,
  normalizeCustomHtmlDocument,
  repairCustomHtmlDesign,
  subscribeStockCache,
  updateEditableHtmlText,
} from '../../utils/htmlDesignUtils';
import { auth, isSuperAdminUser } from '../../firebase';
import { syncTenantToFirestore } from '../../utils/firestoreSync';
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Eye,
  FileUp,
  Globe,
  Image as ImageIcon,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Wand2,
} from 'lucide-react';

interface MasterAiSiteBuilderProps {
  state: PlatformState;
  onUpdateState: (next: PlatformState) => void;
  onOpenLiveEditor: (
    tenant: Tenant,
    initialTab?: 'identity' | 'html',
    repairFixes?: string[]
  ) => void;
  onNotify: (msg: string) => void;
}

type BuilderMode = 'html_import' | 'url_clone' | 'ai_auto';

const CATEGORIES: TenantCategory[] = [
  'متجر وشركة',
  'عيادة وطب',
  'صالون وحلاقة',
  'مطعم وكافيه',
  'عقارات ومقاولات',
  'مطبعة ودعاية',
  'استشارات ومحاماة',
  'لياقة ورياضة',
  'مركز خدمات وصيانة',
];

const MAX_FIRESTORE_HTML_LEN = 380000;

interface AiTenantDraft {
  name: string;
  nameTR?: string;
  nameEN?: string;
  tagline: string;
  taglineTR?: string;
  taglineEN?: string;
  description: string;
  descriptionTR?: string;
  descriptionEN?: string;
  category: TenantCategory;
  city?: string;
  address?: string;
  phone?: string;
  templateId: WebsiteTemplate;
  theme: Tenant['theme'];
  accentColor: string;
  backgroundColor?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  services: Array<{ title: string; description: string; duration: number; priceTRY: number }>;
  offers: Array<{ title: string; badge: string; details: string }>;
  faqs: Array<{ question: string; answer: string }>;
}

async function safeFetchJson(
  url: string,
  options: RequestInit
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const resp = await fetch(url, options);
  const rawText = await resp.text();
  let data: Record<string, unknown> = {};
  try {
    data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
  } catch {
    data = {
      error:
        resp.status === 413
          ? 'حجم الملف أو الكود كبير جداً. جرّب تقليص الصور المضمّنة أو رفع ملف أصغر.'
          : `تعذّرت قراءة رد الخادم (رمز ${resp.status}). حاول مرة أخرى.`,
    };
  }
  return { ok: resp.ok, status: resp.status, data };
}

function makeDraftEmail(): string {
  return `draft-${Date.now().toString(36)}@preview.local`;
}

export const MasterAiSiteBuilder: React.FC<MasterAiSiteBuilderProps> = ({
  state,
  onUpdateState,
  onOpenLiveEditor,
  onNotify,
}) => {
  const [mode, setMode] = useState<BuilderMode>('html_import');

  // Optional shared client account fields (never block testing/previewing)
  const [companyName, setCompanyName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('إسطنبول');
  const [category, setCategory] = useState<TenantCategory>('متجر وشركة');
  const [planId, setPlanId] = useState<'starter' | 'booking_pro' | 'enterprise'>('starter');
  const [bookingChannel, setBookingChannel] = useState<BookingChannel>('none');
  const [durationDays, setDurationDays] = useState(30);
  const [showOptionalAccountFields, setShowOptionalAccountFields] = useState(false);

  // AI auto-create fields
  const [rawNotes, setRawNotes] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [aiResult, setAiResult] = useState<AiTenantDraft | null>(null);
  const [aiError, setAiError] = useState('');

  // HTML import fields
  const [rawHtml, setRawHtml] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [isDraggingHtml, setIsDraggingHtml] = useState(false);
  const [htmlApplyMode, setHtmlApplyMode] = useState<'keep_html' | 'convert_native'>('keep_html');
  const [targetTenantId, setTargetTenantId] = useState<string>('__new__');
  const [parsingHtml, setParsingHtml] = useState(false);
  const [htmlExtracted, setHtmlExtracted] = useState<AiTenantDraft | null>(null);
  const [previewPanelMode, setPreviewPanelMode] = useState<'preview' | 'texts'>('preview');
  const [textSearch, setTextSearch] = useState('');
  const [stockCacheVersion, setStockCacheVersion] = useState(0);

  // URL Clone fields
  const [cloneUrl, setCloneUrl] = useState('');
  const [cloneMode, setCloneMode] = useState<'exact' | 'ai_rebuild'>('exact');
  const [cloneBrandOverride, setCloneBrandOverride] = useState('');
  const [clonePhoneOverride, setClonePhoneOverride] = useState('');
  const [cloningSite, setCloningSite] = useState(false);
  const [cloneReport, setCloneReport] = useState<{
    finalUrl: string;
    mode: 'exact' | 'ai_rebuild';
    title: string;
    coverImage?: string;
    inlinedStylesCount: number;
    extractedImagesCount: number;
    visibleTextLength: number;
    warnings: string[];
  } | null>(null);
  const [builderStatusDialog, setBuilderStatusDialog] = useState<{
    title: string;
    message: string;
    details: string[];
  } | null>(null);

  useEffect(() => subscribeStockCache(() => setStockCacheVersion((v) => v + 1)), []);

  const editableTexts = useMemo(() => extractEditableHtmlTexts(rawHtml), [rawHtml]);
  const filteredTexts = useMemo(() => {
    const q = textSearch.trim().toLowerCase();
    if (!q) return editableTexts;
    return editableTexts.filter(
      (item) => item.text.toLowerCase().includes(q) || item.label.toLowerCase().includes(q)
    );
  }, [editableTexts, textSearch]);

  const isHtmlVerifiedClean = useMemo(
    () => rawHtml.trim().length >= 20 && detectHtmlDesignIssues(rawHtml).length === 0,
    [rawHtml]
  );

  const htmlSizeKB = useMemo(() => Math.round((rawHtml.length / 1024) * 10) / 10, [rawHtml]);
  const isHtmlOverLimit = rawHtml.length > MAX_FIRESTORE_HTML_LEN;

  const readHtmlFile = (file: File) => {
    setAiError('');
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setAiError('حجم الملف أكبر من 4 ميجابايت. يرجى رفع ملف HTML أخف أو إزالة الصور المضمّنة الكبيرة.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      if (!content.trim()) {
        setAiError('الملف المرفوع فارغ. تأكد من اختيار ملف HTML صحيح.');
        return;
      }
      // Automatically repair broken tags, RTL, viewport, Tailwind CDN, and image fallbacks
      const localMeta = extractLocalHtmlMetadata(content);
      const repaired = repairCustomHtmlDesign(content, {
        phone: localMeta.phone,
        whatsapp: localMeta.whatsapp,
        accentColor: localMeta.accentColor,
        companyName: localMeta.name,
      });

      setRawHtml(repaired.html);
      setUploadedFileName(file.name);
      setPreviewPanelMode('preview');

      setHtmlExtracted({
        name: localMeta.name,
        tagline: localMeta.tagline,
        description: localMeta.description,
        category: localMeta.category,
        city: localMeta.city,
        phone: localMeta.phone,
        templateId: localMeta.templateId,
        theme: localMeta.theme,
        accentColor: localMeta.accentColor,
        backgroundColor: localMeta.backgroundColor,
        seoTitle: localMeta.seoTitle,
        seoDescription: localMeta.seoDescription,
        services: localMeta.services,
        offers: localMeta.offers,
        faqs: [],
      });
      if (localMeta.name && localMeta.name !== 'تصميم موقع جديد') {
        setCompanyName(localMeta.name);
      }
      if (localMeta.category) setCategory(localMeta.category);
      if (localMeta.city) setCity(localMeta.city);
      if (localMeta.phone) setPhone(localMeta.phone);
      setBuilderStatusDialog({
        title: `تم رفع وفحص «${file.name}» بنجاح`,
        message: 'تمت معالجة التصميم وتعبئة بيانات النشاط مع الحفاظ الكامل على النصوص والأيقونات.',
        details: repaired.fixes,
      });
    };
    reader.onerror = () => {
      setAiError('تعذّر قراءة الملف من جهازك. جرّب نسخ كود HTML ولصقه في المربع مباشرة.');
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleUploadHtmlFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) readHtmlFile(file);
    e.target.value = '';
  };

  const handleDropHtmlFile = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDraggingHtml(false);
    const file = e.dataTransfer.files?.[0];
    if (file) readHtmlFile(file);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const res = await uploadImageToCloudinary(file, {
        tenantSlug: companyName.trim() || 'new-client',
        section: 'gallery',
        settings: state.settings,
      });
      setImages((prev) => [res.url, ...prev]);
      onNotify('تمت إضافة الصورة للمشروع الجديد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذّر رفع الصورة.');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const handleCloneSiteUrl = async (overrideMode?: 'exact' | 'ai_rebuild') => {
    setAiError('');
    const targetUrl = cloneUrl.trim();
    if (!targetUrl) {
      setAiError('يرجى إدخال رابط الموقع المراد نسخه (مثل https://example.com).');
      return;
    }
    const chosenMode = overrideMode || cloneMode;
    if (overrideMode) setCloneMode(overrideMode);

    setCloningSite(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error('يرجى تسجيل الدخول بحساب الماستر الموثّق أولاً.');
      }

      const { ok, data } = await safeFetchJson('/api/ai/clone-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          url: targetUrl,
          mode: chosenMode,
          brandNameOverride: cloneBrandOverride.trim(),
          phoneOverride: clonePhoneOverride.trim(),
        }),
      });

      if (!ok || !data.ok || !data.cloned) {
        throw new Error(String(data.error || 'تعذّر نسخ الموقع من الرابط المحدد.'));
      }

      const cloned = data.cloned as {
        html: string;
        finalUrl: string;
        mode: 'exact' | 'ai_rebuild';
        title: string;
        description?: string;
        coverImage?: string;
        phone?: string;
        dominantColor?: string;
        inlinedStylesCount: number;
        extractedImagesCount: number;
        visibleTextLength: number;
        warnings?: string[];
      };

      const localMeta = extractLocalHtmlMetadata(cloned.html);
      const repaired = repairCustomHtmlDesign(cloned.html, {
        phone: clonePhoneOverride.trim() || cloned.phone || localMeta.phone,
        whatsapp: localMeta.whatsapp,
        accentColor: cloned.dominantColor || localMeta.accentColor,
        companyName: cloneBrandOverride.trim() || cloned.title || localMeta.name,
      });

      setRawHtml(repaired.html);
      setUploadedFileName(cloned.finalUrl);
      setPreviewPanelMode('preview');
      setCloneReport({
        finalUrl: cloned.finalUrl,
        mode: cloned.mode,
        title: cloned.title,
        coverImage: cloned.coverImage,
        inlinedStylesCount: cloned.inlinedStylesCount,
        extractedImagesCount: cloned.extractedImagesCount,
        visibleTextLength: cloned.visibleTextLength,
        warnings: cloned.warnings || [],
      });

      const resolvedName =
        cloneBrandOverride.trim() ||
        cloned.title ||
        (localMeta.name !== 'تصميم موقع جديد' ? localMeta.name : '');
      const resolvedPhone = clonePhoneOverride.trim() || cloned.phone || localMeta.phone;

      setHtmlExtracted({
        name: resolvedName || localMeta.name,
        tagline: cloned.description || localMeta.tagline,
        description: cloned.description || localMeta.description,
        category: localMeta.category,
        city: localMeta.city,
        phone: resolvedPhone,
        templateId: localMeta.templateId,
        theme: localMeta.theme,
        accentColor: cloned.dominantColor || localMeta.accentColor,
        backgroundColor: localMeta.backgroundColor,
        seoTitle: resolvedName || localMeta.seoTitle,
        seoDescription: cloned.description || localMeta.seoDescription,
        services: localMeta.services,
        offers: localMeta.offers,
        faqs: [],
      });

      if (resolvedName) setCompanyName(resolvedName);
      if (resolvedPhone) setPhone(resolvedPhone);
      if (localMeta.category) setCategory(localMeta.category);
      if (localMeta.city) setCity(localMeta.city);
      if (cloned.coverImage) {
        setImages((prev) =>
          prev.includes(cloned.coverImage!) ? prev : [cloned.coverImage!, ...prev]
        );
      }

      onNotify(
        chosenMode === 'ai_rebuild'
          ? `تمت إعادة بناء موقع «${resolvedName || 'الموقع'}» بنجاح — يمكنك معاينته وتعديله الآن.`
          : `تم نسخ موقع «${resolvedName || 'الموقع'}» بملفات التصميم والصور (${cloned.extractedImagesCount} صورة).`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذّر نسخ الموقع.';
      setAiError(msg);
      onNotify(msg);
    } finally {
      setCloningSite(false);
    }
  };

  const handleGenerateAi = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiError('');
    if (!companyName.trim() && !rawNotes.trim()) {
      setAiError('يرجى إدخال اسم الشركة أو وصف الخدمات والمعلومات.');
      return;
    }
    setGenerating(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error('يرجى تسجيل الدخول بحساب الماستر الموثّق أولاً.');
      }
      const { ok, data } = await safeFetchJson('/api/ai/generate-tenant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          companyName: companyName.trim(),
          category,
          city: city.trim(),
          phone: phone.trim(),
          notes: rawNotes.trim(),
        }),
      });
      if (!ok || !data.ok) {
        throw new Error(String(data.error || 'تعذّر توليد الموقع بالذكاء الاصطناعي.'));
      }
      const generated = data.generated as AiTenantDraft;
      setAiResult(generated);
      if (generated?.name && !companyName.trim()) {
        setCompanyName(generated.name);
      }
      if (generated?.city) setCity(generated.city);
      if (generated?.category) setCategory(generated.category);
      onNotify('تم توليد هيكل الموقع وخدماته بـ 3 لغات! يمكنك الآن فتحه كمسودة في المحرر الحي.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء التوليد.';
      setAiError(msg);
      onNotify(msg);
    } finally {
      setGenerating(false);
    }
  };

  const handleCreateFromAi = () => {
    if (!aiResult) return;
    setAiError('');
    const cleanEmail = ownerEmail.trim().toLowerCase();
    const finalEmail = cleanEmail && cleanEmail.includes('@') ? cleanEmail : makeDraftEmail();

    const coverUrl = images[0] || COVER_PRESETS[0].url;
    const gallery: GalleryItem[] =
      images.length > 0
        ? images.map((url, idx) => ({
            id: `gal-ai-${Date.now()}-${idx}`,
            url,
            caption: aiResult.name,
          }))
        : [{ id: `gal-ai-${Date.now()}-0`, url: coverUrl, caption: aiResult.name }];

    const services: ServiceItem[] = (aiResult.services || []).map((s, idx) => ({
      id: `srv-ai-${Date.now()}-${idx}`,
      title: s.title,
      description: s.description,
      duration: Math.max(0, Number(s.duration) || 30),
      priceTRY: Math.max(0, Number(s.priceTRY) || 0),
      priceUSD: 0,
      active: true,
    }));

    const res = createNewTenantRecord(state, {
      name: companyName.trim() || aiResult.name || 'مسودة موقع جديد',
      nameTR: aiResult.nameTR,
      nameEN: aiResult.nameEN,
      tagline: aiResult.tagline,
      taglineTR: aiResult.taglineTR,
      taglineEN: aiResult.taglineEN,
      description: aiResult.description,
      descriptionTR: aiResult.descriptionTR,
      descriptionEN: aiResult.descriptionEN,
      seoTitle: aiResult.seoTitle,
      seoDescription: aiResult.seoDescription,
      seoKeywords: aiResult.seoKeywords,
      category: aiResult.category || category,
      city: city.trim() || aiResult.city || 'إسطنبول',
      address: aiResult.address || city.trim() || 'إسطنبول',
      phone: phone.trim() || aiResult.phone || '',
      email: finalEmail,
      planId,
      bookingChannel,
      durationDays,
      templateId: aiResult.templateId,
      theme: aiResult.theme,
      accentColor: /^#[0-9a-fA-F]{6}$/.test(aiResult.accentColor || '')
        ? aiResult.accentColor
        : '#f59e0b',
      backgroundColor: /^#[0-9a-fA-F]{6}$/.test(aiResult.backgroundColor || '')
        ? aiResult.backgroundColor
        : undefined,
      coverImage: coverUrl,
      gallery,
      services,
      offers: (aiResult.offers || []).map((o, idx) => ({
        id: `off-ai-${Date.now()}-${idx}`,
        title: o.title,
        badge: o.badge || 'عرض خاص',
        details: o.details,
        active: true,
      })),
      faqs: (aiResult.faqs || []).map((f, idx) => ({
        id: `faq-ai-${Date.now()}-${idx}`,
        question: f.question,
        answer: f.answer,
        active: true,
      })),
    });

    if (!res.ok) {
      setAiError(res.error);
      onNotify(res.error);
      return;
    }

    onUpdateState(res.state);
    if (isSuperAdminUser(auth.currentUser) && auth.currentUser?.emailVerified) {
      syncTenantToFirestore(res.tenant)
        .then(() => {
          onNotify(`تم إنشاء «${res.tenant.name}» ورفعه إلى السحابة تلقائياً.`);
        })
        .catch(() => {
          onNotify(
            cleanEmail
              ? `تم إنشاء موقع «${res.tenant.name}» وفتحه في المحرر الحي.`
              : `تم إنشاء مسودة «${res.tenant.name}» — يمكنك تعبئة بريد العميل لاحقاً من المحرر الحي.`
          );
        });
    } else {
      onNotify(
        cleanEmail
          ? `تم إنشاء موقع «${res.tenant.name}» وفتحه في المحرر الحي.`
          : `تم إنشاء مسودة «${res.tenant.name}» — يمكنك تعبئة بريد العميل لاحقاً من المحرر الحي.`
      );
    }
    onOpenLiveEditor(res.tenant, 'identity');
  };

  const handleAnalyzeAndOpenEditor = async () => {
    setAiError('');
    if (rawHtml.trim().length < 20) {
      setAiError('يرجى لصق كود HTML أو رفع ملف HTML أولاً.');
      return;
    }

    setParsingHtml(true);
    let aiExt: AiTenantDraft | null = htmlExtracted;
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (idToken) {
        const { ok, data } = await safeFetchJson('/api/ai/parse-html', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            compactText: extractCompactTextForAi(rawHtml),
            companyNameHint: companyName.trim(),
          }),
        });
        if (ok && data.ok && data.extracted) {
          aiExt = data.extracted as AiTenantDraft;
          setHtmlExtracted(aiExt);
          if (aiExt.name) setCompanyName(aiExt.name);
          if (aiExt.phone) setPhone(aiExt.phone);
          if (aiExt.city) setCity(aiExt.city);
          if (aiExt.category) setCategory(aiExt.category);
        }
      }
    } catch {
      // Local extraction handles offline/fast fallback without blocking editor transition
    } finally {
      setParsingHtml(false);
    }

    handleApplyHtmlDesign(aiExt);
  };

  const handleApplyHtmlDesign = (extractedOverride?: AiTenantDraft | null) => {
    setAiError('');
    if (rawHtml.trim().length < 20) {
      setAiError('يرجى لصق كود HTML أو رفع ملف HTML أولاً.');
      return;
    }

    const useCustom = htmlApplyMode === 'keep_html';
    const localMeta = extractLocalHtmlMetadata(rawHtml);
    const repaired = repairCustomHtmlDesign(rawHtml, {
      phone: phone.trim() || localMeta.phone,
      whatsapp: localMeta.whatsapp,
      accentColor: localMeta.accentColor,
      companyName: companyName.trim() || localMeta.name,
    });
    const ext = extractedOverride !== undefined ? extractedOverride : htmlExtracted;
    const storedHtml = compactHtmlSafely(repaired.html, MAX_FIRESTORE_HTML_LEN);

    const mergedName =
      companyName.trim() ||
      (ext?.name && ext.name !== 'تصميم موقع جديد' ? ext.name : '') ||
      (localMeta.name !== 'تصميم موقع جديد' ? localMeta.name : '') ||
      uploadedFileName.replace(/\.(html?|txt)$/i, '').trim() ||
      'تصميم تجريبي جديد';

    const mergedTagline = ext?.tagline || localMeta.tagline || '';
    const mergedDescription = ext?.description || localMeta.description || '';
    const mergedPhone = phone.trim() || ext?.phone || localMeta.phone || '';
    const mergedWhatsapp = (mergedPhone || localMeta.whatsapp || '').replace(/[^0-9]/g, '');
    const mergedCity = city.trim() || ext?.city || localMeta.city || 'إسطنبول';
    const mergedCategory =
      (ext?.category && ext.category !== 'متجر وشركة' ? ext.category : '') ||
      localMeta.category ||
      category;
    const mergedTemplateId = ext?.templateId || localMeta.templateId || 'corporate-store';
    const mergedTheme = ext?.theme || localMeta.theme || 'dark-luxury';
    const mergedAccent = /^#[0-9a-fA-F]{6}$/.test(ext?.accentColor || '')
      ? ext!.accentColor
      : localMeta.accentColor || '#f59e0b';
    const mergedServices =
      ext?.services && ext.services.length > 0
        ? ext.services
        : localMeta.services;
    const mergedOffers =
      ext?.offers && ext.offers.length > 0
        ? ext.offers
        : localMeta.offers;

    if (targetTenantId !== '__new__') {
      const existing = state.tenants.find((t) => t.id === targetTenantId);
      if (!existing) return;

      const updatedTenant: Tenant = {
        ...existing,
        name: mergedName || existing.name,
        nameTR: ext?.nameTR || existing.nameTR,
        nameEN: ext?.nameEN || existing.nameEN,
        logoInitials: localMeta.logoInitials || existing.logoInitials,
        tagline: mergedTagline || existing.tagline,
        description: mergedDescription || existing.description,
        category: mergedCategory || existing.category,
        phone: mergedPhone || existing.phone,
        whatsapp: mergedWhatsapp || existing.whatsapp,
        city: mergedCity || existing.city,
        address: ext?.address || mergedCity || existing.address,
        socialLinks: { ...(existing.socialLinks || {}), ...(localMeta.socialLinks || {}) },
        templateId: mergedTemplateId || existing.templateId,
        theme: mergedTheme || existing.theme,
        accentColor: mergedAccent || existing.accentColor,
        backgroundColor: /^#[0-9a-fA-F]{6}$/.test(ext?.backgroundColor || '')
          ? ext!.backgroundColor
          : existing.backgroundColor,
        seoTitle: ext?.seoTitle || localMeta.seoTitle || existing.seoTitle,
        seoDescription: ext?.seoDescription || localMeta.seoDescription || existing.seoDescription,
        services:
          mergedServices.length > 0
            ? mergedServices.map((s, idx) => ({
                id: `srv-html-${Date.now()}-${idx}`,
                title: s.title,
                description: s.description,
                duration: Math.max(0, Number(s.duration) || 30),
                priceTRY: Math.max(0, Number(s.priceTRY) || 0),
                priceUSD: 0,
                active: true,
              }))
            : existing.services,
        offers:
          mergedOffers.length > 0
            ? mergedOffers.map((o, idx) => ({
                id: `off-html-${Date.now()}-${idx}`,
                title: o.title,
                badge: o.badge || 'عرض خاص',
                details: o.details,
                active: true,
              }))
            : existing.offers,
        faqs:
          ext?.faqs && ext.faqs.length > 0
            ? ext.faqs.map((f, idx) => ({
                id: `faq-html-${Date.now()}-${idx}`,
                question: f.question,
                answer: f.answer,
                active: true,
              }))
            : existing.faqs,
        customHtml: storedHtml,
        useCustomHtml: useCustom,
      };

      onUpdateState({
        ...state,
        tenants: state.tenants.map((t) => (t.id === existing.id ? updatedTenant : t)),
      });
      if (isSuperAdminUser(auth.currentUser) && auth.currentUser?.emailVerified) {
        syncTenantToFirestore(updatedTenant)
          .then(() => {
            onNotify(`تم رفع التصميم وتحديث «${updatedTenant.name}» في السحابة تلقائياً.`);
          })
          .catch(() => {
            onNotify(`تم تحديث «${updatedTenant.name}» محلياً (تعذر الرفع الفوري للسحابة).`);
          });
      }
      onOpenLiveEditor(updatedTenant, useCustom ? 'html' : 'identity', repaired.fixes);
      return;
    }

    // Create a ready-to-edit draft immediately with EVERY extracted field populated
    const cleanEmail = ownerEmail.trim().toLowerCase();
    const finalEmail = cleanEmail && cleanEmail.includes('@') ? cleanEmail : makeDraftEmail();

    const res = createNewTenantRecord(state, {
      name: mergedName,
      nameTR: ext?.nameTR,
      nameEN: ext?.nameEN,
      tagline: mergedTagline,
      taglineTR: ext?.taglineTR,
      taglineEN: ext?.taglineEN,
      description: mergedDescription,
      descriptionTR: ext?.descriptionTR,
      descriptionEN: ext?.descriptionEN,
      seoTitle: ext?.seoTitle || localMeta.seoTitle,
      seoDescription: ext?.seoDescription || localMeta.seoDescription,
      category: mergedCategory,
      city: mergedCity,
      address: ext?.address || mergedCity,
      phone: mergedPhone,
      email: finalEmail,
      planId,
      bookingChannel,
      durationDays,
      templateId: mergedTemplateId,
      theme: mergedTheme,
      accentColor: mergedAccent,
      backgroundColor: /^#[0-9a-fA-F]{6}$/.test(ext?.backgroundColor || '')
        ? ext!.backgroundColor
        : undefined,
      services: mergedServices.map((s, idx) => ({
        id: `srv-html-${Date.now()}-${idx}`,
        title: s.title,
        description: s.description,
        duration: Math.max(0, Number(s.duration) || 30),
        priceTRY: Math.max(0, Number(s.priceTRY) || 0),
        priceUSD: 0,
        active: true,
      })),
      offers: mergedOffers.map((o, idx) => ({
        id: `off-html-${Date.now()}-${idx}`,
        title: o.title,
        badge: o.badge || 'عرض خاص',
        details: o.details,
        active: true,
      })),
      faqs: ext?.faqs?.map((f, idx) => ({
        id: `faq-html-${Date.now()}-${idx}`,
        question: f.question,
        answer: f.answer,
        active: true,
      })),
      customHtml: storedHtml,
      useCustomHtml: useCustom,
    });

    if (!res.ok) {
      setAiError(res.error);
      onNotify(res.error);
      return;
    }

    // Apply extracted socialLinks and clean initials cleanly onto the created tenant
    const enrichedTenant: Tenant = {
      ...res.tenant,
      logoInitials: localMeta.logoInitials || res.tenant.logoInitials,
      socialLinks: { ...(res.tenant.socialLinks || {}), ...(localMeta.socialLinks || {}) },
    };
    onUpdateState({
      ...res.state,
      tenants: res.state.tenants.map((t) => (t.id === enrichedTenant.id ? enrichedTenant : t)),
    });
    if (isSuperAdminUser(auth.currentUser) && auth.currentUser?.emailVerified) {
      syncTenantToFirestore(enrichedTenant)
        .then(() => {
          onNotify(`تم رفع التصميم «${enrichedTenant.name}» إلى السحابة تلقائياً.`);
        })
        .catch(() => {
          onNotify(`تم حفظ التصميم «${enrichedTenant.name}» محلياً (تعذر الرفع الفوري للسحابة).`);
        });
    }
    onOpenLiveEditor(enrichedTenant, useCustom ? 'html' : 'identity', repaired.fixes);
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="grid sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => {
            setMode('html_import');
            setAiError('');
          }}
          className={`p-4 rounded-xl border text-start transition-all flex items-start gap-3 ${
            mode === 'html_import'
              ? 'bg-sky-500/15 border-sky-500 text-white'
              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-sky-500 text-slate-950 flex items-center justify-center shrink-0">
            <Code2 className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-extrabold">رفع تصميم HTML جاهز</p>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              ارفع ملف HTML أو الصق الكود مباشرة — الذكاء الاصطناعي يستخرج البيانات والتعديل يتم حياً.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('url_clone');
            setAiError('');
          }}
          className={`p-4 rounded-xl border text-start transition-all flex items-start gap-3 ${
            mode === 'url_clone'
              ? 'bg-emerald-500/15 border-emerald-500 text-white'
              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-extrabold">نسخ موقع كامل من رابط (URL)</p>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              الصق رابط أي موقع لننسخ تصميمه وصوره وألوانه ونصوصه، أو نعيد بناءه بنظافة بالذكاء الاصطناعي.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('ai_auto');
            setAiError('');
          }}
          className={`p-4 rounded-xl border text-start transition-all flex items-start gap-3 ${
            mode === 'ai_auto'
              ? 'bg-amber-500/15 border-amber-500 text-white'
              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
            <Wand2 className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-extrabold">إنشاء موقع تلقائي من وصف (AI)</p>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              أعطني وصف الشركة وخدماتها وسأبني لك الموقع الكامل بـ 3 لغات مع الخدمات والعروض تلقائياً.
            </p>
          </div>
        </button>
      </div>

      {aiError && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{aiError}</span>
        </div>
      )}

      {/* MODE 1 & 2: CUSTOM HTML IMPORTER / FULL URL CLONER (ZERO-FRICTION PREVIEW FIRST) */}
      {(mode === 'html_import' || mode === 'url_clone') && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 text-xs">
            <h3 className="text-sm font-extrabold text-white border-b border-slate-800 pb-3 flex items-center gap-2">
              {mode === 'url_clone' ? (
                <>
                  <Globe className="w-4 h-4 text-emerald-400" />
                  <span>1. أدخل رابط الموقع المراد نسخه بالكامل</span>
                </>
              ) : (
                <>
                  <Code2 className="w-4 h-4 text-sky-400" />
                  <span>1. ارفع ملف HTML أو الصق الكود</span>
                </>
              )}
            </h3>

            {mode === 'url_clone' ? (
              <div className="space-y-3">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">رابط الموقع الخارجي</label>
                  <input
                    type="url"
                    dir="ltr"
                    value={cloneUrl}
                    onChange={(e) => setCloneUrl(e.target.value)}
                    placeholder="https://example.com"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 text-emerald-300 placeholder:text-slate-500 font-mono-num text-xs rounded-lg focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCloneMode('exact')}
                    className={`p-2.5 rounded-lg border text-start transition-colors ${
                      cloneMode === 'exact'
                        ? 'border-emerald-500 bg-emerald-500/15 text-white'
                        : 'border-slate-700 bg-slate-950 text-slate-400 hover:border-slate-500'
                    }`}
                  >
                    <p className="font-extrabold text-[11px]">نسخ مطابق بالتفصيل</p>
                    <p className="text-[10px] opacity-80 mt-0.5">HTML + CSS + الصور والنصوص</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCloneMode('ai_rebuild')}
                    className={`p-2.5 rounded-lg border text-start transition-colors ${
                      cloneMode === 'ai_rebuild'
                        ? 'border-amber-500 bg-amber-500/15 text-white'
                        : 'border-slate-700 bg-slate-950 text-slate-400 hover:border-slate-500'
                    }`}
                  >
                    <p className="font-extrabold text-[11px]">إعادة بناء ذكية (AI)</p>
                    <p className="text-[10px] opacity-80 mt-0.5">نسخة عربية نظيفة وسريعة</p>
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-400 mb-1">
                      استبدال الاسم (اختياري)
                    </label>
                    <input
                      type="text"
                      value={cloneBrandOverride}
                      onChange={(e) => setCloneBrandOverride(e.target.value)}
                      placeholder="اسم موقع عميلك الجديد"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-400 mb-1">
                      استبدال الواتساب (اختياري)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={clonePhoneOverride}
                      onChange={(e) => setClonePhoneOverride(e.target.value)}
                      placeholder="+905xxxxxxxxx"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white font-mono-num rounded-lg"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={cloningSite || !cloneUrl.trim()}
                  onClick={() => handleCloneSiteUrl()}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 disabled:opacity-50 text-slate-950 font-extrabold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {cloningSite ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>
                        {cloneMode === 'ai_rebuild'
                          ? 'جارٍ قراءة الموقع وإعادة بنائه...'
                          : 'جارٍ جلب التصميم ودمج ملفات CSS والصور...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Globe className="w-4 h-4" />
                      <span>
                        {cloneMode === 'ai_rebuild'
                          ? 'إعادة بناء الموقع من الرابط'
                          : 'نسخ الموقع الآن بالتفصيل'}
                      </span>
                    </>
                  )}
                </button>

                {cloneReport && (
                  <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 space-y-2 text-[11px]">
                    <div className="flex items-center gap-1.5 text-emerald-400 font-extrabold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>تم جلب الموقع: {cloneReport.title}</span>
                    </div>
                    <p className="text-slate-300">
                      الوضع: <strong>{cloneReport.mode === 'ai_rebuild' ? 'إعادة بناء AI' : 'نسخ مطابق'}</strong>{' '}
                      · ملفات CSS مدمجة: <strong className="font-mono-num">{cloneReport.inlinedStylesCount}</strong>{' '}
                      · صور مكتشفة: <strong className="font-mono-num">{cloneReport.extractedImagesCount}</strong>
                    </p>
                    {cloneReport.warnings.map((w, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/35 text-amber-200 space-y-2"
                      >
                        <p>{w}</p>
                        {cloneReport.mode === 'exact' && (
                          <button
                            type="button"
                            disabled={cloningSite}
                            onClick={() => handleCloneSiteUrl('ai_rebuild')}
                            className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold inline-flex items-center gap-1.5 text-[11px]"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>تجربة إعادة البناء الذكية (AI)</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* Drag & Drop HTML File Upload */
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingHtml(true);
                }}
                onDragLeave={() => setIsDraggingHtml(false)}
                onDrop={handleDropHtmlFile}
                className={`block p-5 rounded-xl border-2 border-dashed text-center cursor-pointer transition-all ${
                  isDraggingHtml
                    ? 'border-sky-400 bg-sky-500/15'
                    : 'border-slate-700 bg-slate-950 hover:border-sky-500/70'
                }`}
              >
                <FileUp className="w-7 h-7 mx-auto text-sky-400 mb-2" />
                <p className="font-extrabold text-white text-xs">
                  {uploadedFileName
                    ? `تم رفع: ${uploadedFileName} (${htmlSizeKB} KB)`
                    : 'اضغط هنا لرفع ملف .html أو اسحبه وأفلته'}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  يدعم ملفات HTML و HTM وملفات النص — بدون طلب إيميل أو اسم مسبقاً
                </p>
                <input
                  type="file"
                  accept=".html,.htm,.txt,text/html,text/plain"
                  onChange={handleUploadHtmlFile}
                  className="hidden"
                />
              </label>
            )}

            {isHtmlOverLimit && (
              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/40 text-amber-300 text-[11px] flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  حجم الكود الحالي ({htmlSizeKB} KB) أكبر من الحد المثالي للحفظ السحابي (142 KB). ستظهر المعاينة كاملة هنا، وسيُضغط الكود تلقائياً عند الحفظ.
                </span>
              </div>
            )}

            {rawHtml.trim().length >= 20 && (
              <div
                className={`p-3 rounded-xl border text-[11px] flex items-center gap-2 font-bold ${
                  isHtmlVerifiedClean
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                    : 'bg-amber-500/10 border-amber-500/40 text-amber-300'
                }`}
              >
                {isHtmlVerifiedClean ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                )}
                <span>
                  {isHtmlVerifiedClean
                    ? 'تم فحص وإصلاح الكود — جاهز للانتقال الفوري إلى المحرر الحي'
                    : 'سيتم فحص الكود وإكمال الصور وإزالة أي أخطاء تلقائياً عند الانتقال للمحرر'}
                </span>
              </div>
            )}

            {htmlExtracted && (
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-1.5 text-[11px]">
                <div className="flex items-center gap-1.5 text-emerald-400 font-extrabold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تم استخراج الإعدادات بنجاح!</span>
                </div>
                <p className="text-slate-200">
                  <strong>الاسم المقترح:</strong> {htmlExtracted.name}
                </p>
                <p className="text-slate-300">
                  <strong>التصنيف:</strong> {htmlExtracted.category} · <strong>الخدمات:</strong>{' '}
                  {htmlExtracted.services.length}
                </p>
                {htmlExtracted.phone && (
                  <p className="text-slate-300">
                    <strong>الواتساب:</strong>{' '}
                    <span dir="ltr" className="font-mono-num">
                      {htmlExtracted.phone}
                    </span>
                  </p>
                )}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-slate-300">أو الصق كود HTML مباشرة</label>
                {rawHtml && (
                  <button
                    type="button"
                    onClick={() => {
                      setRawHtml('');
                      setUploadedFileName('');
                      setHtmlExtracted(null);
                    }}
                    className="text-[11px] text-rose-400 hover:underline"
                  >
                    مسح الكود
                  </button>
                )}
              </div>
              <textarea
                rows={7}
                dir="ltr"
                value={rawHtml}
                onChange={(e) => setRawHtml(e.target.value)}
                placeholder="<!DOCTYPE html><html lang='ar' dir='rtl'>...</html>"
                className="w-full p-3 bg-slate-950 border border-slate-700 text-emerald-300 font-mono text-[11px] rounded-lg"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-400 mb-1">الوجهة</label>
                <select
                  value={targetTenantId}
                  onChange={(e) => setTargetTenantId(e.target.value)}
                  className="w-full px-2.5 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                >
                  <option value="__new__">مسودة موقع جديد</option>
                  {state.tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      تطبيق على: {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-400 mb-1">طريقة التشغيل</label>
                <select
                  value={htmlApplyMode}
                  onChange={(e) =>
                    setHtmlApplyMode(e.target.value as 'keep_html' | 'convert_native')
                  }
                  className="w-full px-2.5 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                >
                  <option value="keep_html">عرض تصميم HTML كما هو</option>
                  <option value="convert_native">تحويله لقالب المنصة</option>
                </select>
              </div>
            </div>

            {/* Optional Account Fields (Collapsed by default so testing never gets blocked) */}
            {targetTenantId === '__new__' && (
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowOptionalAccountFields((v) => !v)}
                  className="w-full px-3.5 py-2.5 text-start flex items-center justify-between text-[11px] font-bold text-slate-300 hover:text-white"
                >
                  <span>بيانات العميل (اختياري الآن — تُملأ لاحقاً عند التسليم)</span>
                  <span className="text-sky-400">{showOptionalAccountFields ? 'إخفاء' : 'إظهار'}</span>
                </button>
                {showOptionalAccountFields && (
                  <div className="p-3 pt-0 grid sm:grid-cols-2 gap-2.5 border-t border-slate-800/70">
                    <div className="pt-2.5">
                      <label className="block font-bold text-slate-400 mb-1">اسم النشاط (اختياري)</label>
                      <input
                        type="text"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="يُستخرج تلقائياً من التصميم"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 text-white rounded-lg"
                      />
                    </div>
                    <div className="pt-2.5">
                      <label className="block font-bold text-slate-400 mb-1">إيميل العميل (اختياري)</label>
                      <input
                        type="email"
                        dir="ltr"
                        value={ownerEmail}
                        onChange={(e) => setOwnerEmail(e.target.value)}
                        placeholder="يُترك فارغاً للاختبار"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 text-white font-mono-num rounded-lg"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={parsingHtml || rawHtml.trim().length < 20}
              onClick={handleAnalyzeAndOpenEditor}
              className={`w-full py-3 rounded-xl disabled:opacity-50 font-extrabold inline-flex items-center justify-center gap-2 shadow-lg transition-colors ${
                isHtmlVerifiedClean
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 text-slate-950'
                  : 'bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 text-white'
              }`}
            >
              {parsingHtml ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جارٍ فحص الكود والانتقال للمحرر الحي...</span>
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4" />
                  <span>
                    {targetTenantId === '__new__'
                      ? 'فحص وتجهيز الكود وفتح المحرر الحي فوراً'
                      : 'فحص وتطبيق على الموقع وفتح المحرر الحي'}
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Right Live Preview + Direct Text Editing */}
          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-slate-800 pb-2.5">
              <div className="inline-flex items-center p-1 bg-slate-950 border border-slate-800 rounded-lg font-bold">
                <button
                  type="button"
                  onClick={() => setPreviewPanelMode('preview')}
                  className={`px-3 py-1.5 rounded-md inline-flex items-center gap-1.5 transition-colors ${
                    previewPanelMode === 'preview'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>معاينة التصميم</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewPanelMode('texts')}
                  className={`px-3 py-1.5 rounded-md inline-flex items-center gap-1.5 transition-colors ${
                    previewPanelMode === 'texts'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Type className="w-3.5 h-3.5" />
                  <span>تعديل النصوص ({editableTexts.length})</span>
                </button>
              </div>
              {rawHtml.trim() && (
                <span className="text-[11px] font-mono-num text-slate-400">
                  {htmlSizeKB} KB · {editableTexts.length} نص قابل للتعديل
                </span>
              )}
            </div>

            {rawHtml.trim().length > 10 ? (
              previewPanelMode === 'preview' ? (
                <iframe
                  key={`builder-preview-${stockCacheVersion}`}
                  title="HTML Design Preview"
                  srcDoc={normalizeCustomHtmlDocument(rawHtml)}
                  sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
                  className="w-full h-[600px] rounded-lg border border-slate-700 bg-white"
                />
              ) : (
                <div className="space-y-3">
                  <input
                    type="text"
                    value={textSearch}
                    onChange={(e) => setTextSearch(e.target.value)}
                    placeholder="ابحث عن أي عنوان أو جملة داخل التصميم لتعديلها..."
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white placeholder:text-slate-500 rounded-lg text-xs"
                  />
                  <div className="max-h-[540px] overflow-y-auto space-y-2 pe-1">
                    {filteredTexts.length === 0 ? (
                      <p className="text-center text-xs text-slate-400 py-8">
                        لا توجد نصوص مطابقة للبحث.
                      </p>
                    ) : (
                      filteredTexts.map((item) => (
                        <div
                          key={`${item.index}-${item.tag}`}
                          className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5 text-xs"
                        >
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-bold text-amber-400">{item.label}</span>
                            <span className="font-mono text-slate-500" dir="ltr">
                              &lt;{item.tag.toLowerCase()}&gt;
                            </span>
                          </div>
                          {item.text.length > 70 ? (
                            <textarea
                              rows={2}
                              key={`${item.index}-${item.text}`}
                              defaultValue={item.text}
                              onBlur={(e) => {
                                const val = e.target.value.trim();
                                if (val && val !== item.text) {
                                  setRawHtml((prev) => updateEditableHtmlText(prev, item.index, val));
                                }
                              }}
                              className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 focus:border-amber-500 text-white rounded-md text-xs"
                            />
                          ) : (
                            <input
                              type="text"
                              key={`${item.index}-${item.text}`}
                              defaultValue={item.text}
                              onBlur={(e) => {
                                const val = e.target.value.trim();
                                if (val && val !== item.text) {
                                  setRawHtml((prev) => updateEditableHtmlText(prev, item.index, val));
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                              }}
                              className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 focus:border-amber-500 text-white rounded-md text-xs"
                            />
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )
            ) : (
              <div className="h-[600px] rounded-lg border border-dashed border-slate-700 flex flex-col items-center justify-center text-xs text-slate-500 gap-2 text-center px-6">
                <Code2 className="w-9 h-9 text-slate-600" />
                <p className="font-bold text-slate-300">ارفع ملف HTML أو الصق الكود لتشاهده هنا فوراً</p>
                <p>لا تحتاج لإدخال إيميل أو اسم عميل للاختبار — بعد التحقق من التصميم يمكنك تعديل النصوص وتعبئة البيانات في أي وقت.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE 2: AI AUTO SITE GENERATOR */}
      {mode === 'ai_auto' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleGenerateAi}
            className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4 text-xs"
          >
            <h3 className="text-sm font-extrabold text-white border-b border-slate-800 pb-3 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>الصق وصف النشاط والخدمات لتوليد الموقع تلقائياً</span>
            </h3>

            <div>
              <label className="block font-bold text-slate-300 mb-1">
                خدمات الشركة ومعلوماتها (يمكنك لصق رسالة العميل من واتساب مباشرة) *
              </label>
              <textarea
                rows={5}
                value={rawNotes}
                onChange={(e) => setRawNotes(e.target.value)}
                placeholder="مثال: نحن عيادة أسنان في باشاك شهير نقدم زراعة أسنان 9000 ليرة، تبييض ليزر 3500 ليرة، تقويم شفاف... نعمل من 9 صباحاً حتى 7 مساءً..."
                className="w-full p-3 bg-slate-950 border border-slate-700 text-white rounded-lg leading-relaxed"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-bold text-slate-300 mb-1">اسم الشركة / النشاط (اختياري)</label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="يُستخرج تلقائياً من الوصف أو أدخله هنا"
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">
                  بريد العميل للدخول (اختياري الآن)
                </label>
                <input
                  type="email"
                  dir="ltr"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  placeholder="يمكن تعبئته لاحقاً بعد التجربة"
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white font-mono-num rounded-lg"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block font-bold text-slate-300 mb-1">التصنيف</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TenantCategory)}
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">المدينة</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">رقم الواتساب فقط</label>
                <input
                  type="text"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="905320000000"
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-emerald-400 font-mono-num rounded-lg"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block font-bold text-slate-300 mb-1">الباقة</label>
                <select
                  value={planId}
                  onChange={(e) =>
                    setPlanId(e.target.value as 'starter' | 'booking_pro' | 'enterprise')
                  }
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg"
                >
                  {state.plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">نظام الحجز</label>
                <select
                  value={bookingChannel}
                  onChange={(e) => setBookingChannel(e.target.value as BookingChannel)}
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-lg"
                >
                  {(['none', 'whatsapp', 'platform'] as BookingChannel[]).map((ch) => (
                    <option key={ch} value={ch}>
                      {BOOKING_CHANNEL_META[ch].short}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">مدة الاشتراك (أيام)</label>
                <input
                  type="number"
                  min={1}
                  max={730}
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value) || 30)}
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-amber-400 font-mono-num rounded-lg"
                />
              </div>
            </div>

            {/* Company Images Uploader */}
            <div className="space-y-2.5 pt-2 border-t border-slate-800">
              <label className="block font-bold text-slate-300 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                <span>صور الشركة (الصورة الأولى تصبح الغلاف والباقي لمعرض الأعمال)</span>
              </label>
              <div className="space-y-2">
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.currentTarget.classList.add('border-amber-400', 'bg-amber-500/10');
                  }}
                  onDragLeave={(e) => {
                    e.currentTarget.classList.remove('border-amber-400', 'bg-amber-500/10');
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.currentTarget.classList.remove('border-amber-400', 'bg-amber-500/10');
                    const files = Array.from(e.dataTransfer.files || []).filter((f) =>
                      f.type.startsWith('image/')
                    );
                    if (files.length > 0) {
                      const fakeInput = {
                        target: { files: files as unknown as FileList, value: '' },
                      } as unknown as React.ChangeEvent<HTMLInputElement>;
                      void handleUploadImage(fakeInput);
                    }
                  }}
                  className="w-full px-3.5 py-4 rounded-xl border-2 border-dashed border-slate-700 bg-slate-950 hover:border-amber-500 text-slate-200 font-bold cursor-pointer flex items-center justify-center gap-2 transition-colors"
                >
                  {uploadingImg ? (
                    <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  ) : (
                    <Upload className="w-4 h-4 text-amber-400" />
                  )}
                  <span className="text-xs">
                    {uploadingImg ? 'جاري رفع الصورة...' : 'اسحب وأفلت الصور هنا أو اضغط للرفع'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingImg}
                    onChange={handleUploadImage}
                    className="hidden"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                <input
                  type="url"
                  dir="ltr"
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  placeholder="أو الصق رابط صورة https://..."
                  className="flex-1 min-w-[180px] px-3 py-2 bg-slate-950 border border-slate-700 text-slate-200 rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newImageUrl.trim()) return;
                    setImages((prev) => [...prev, newImageUrl.trim()]);
                    setNewImageUrl('');
                  }}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة</span>
                </button>
                </div>
              </div>
              {images.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {images.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="relative w-16 h-16 rounded-lg overflow-hidden border border-slate-700 group"
                    >
                      <img src={url} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-1 start-1 p-0.5 rounded bg-slate-950/80 text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={generating}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 disabled:opacity-60 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-lg"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري بناء الموقع وتجهيز النصوص والخدمات بـ 3 لغات...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>توليد الموقع الكامل تلقائياً بالذكاء الاصطناعي</span>
                </>
              )}
            </button>
          </form>

          {/* Right Preview / Confirmation Card */}
          <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4 text-xs">
            <h3 className="text-sm font-extrabold text-white border-b border-slate-800 pb-3">
              معاينة النتيجة المولّدة
            </h3>
            {!aiResult ? (
              <div className="py-12 text-center space-y-2 text-slate-400">
                <Wand2 className="w-8 h-8 mx-auto text-slate-600" />
                <p>الصق تفاصيل النشاط واضغط التوليد لتظهر هنا تفاصيل الموقع الكامل جاهزة للمعاينة.</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-slate-950 border border-emerald-500/40 space-y-1.5">
                  <div className="flex items-center gap-2 text-emerald-400 font-extrabold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{aiResult.name}</span>
                  </div>
                  <p className="text-slate-300">{aiResult.tagline}</p>
                  <p className="text-slate-400 text-[11px] leading-relaxed">{aiResult.description}</p>
                  <div className="flex items-center gap-2 pt-2 text-[11px] text-slate-400">
                    <span>القالب: {aiResult.templateId}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      اللون:
                      <span
                        className="w-3 h-3 rounded-full inline-block"
                        style={{ backgroundColor: aiResult.accentColor }}
                      />
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="font-bold text-slate-300">
                    الخدمات المولّدة ({aiResult.services.length})
                  </p>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {aiResult.services.map((s, i) => (
                      <div
                        key={i}
                        className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <span className="font-bold text-white truncate">{s.title}</span>
                        <span className="font-mono-num text-amber-400 shrink-0" dir="ltr">
                          {s.priceTRY} ₺
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300">
                  <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                    العروض: <strong className="text-amber-400">{aiResult.offers.length}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                    الأسئلة الشائعة: <strong className="text-amber-400">{aiResult.faqs.length}</strong>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCreateFromAi}
                  className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold inline-flex items-center justify-center gap-2"
                >
                  <Eye className="w-4 h-4" />
                  <span>فتح المسودة في المحرر الحي (بدون اشتراط إيميل)</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {builderStatusDialog &&
        createPortal(
          <div
            dir="rtl"
            role="dialog"
            aria-modal="true"
            style={{ zIndex: 9999 }}
            className="editor-isolated fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setBuilderStatusDialog(null)}
          >
            <div
              className="w-full max-w-md rounded-2xl bg-slate-900 border border-emerald-500/40 shadow-2xl p-6 text-center space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-extrabold text-white">{builderStatusDialog.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{builderStatusDialog.message}</p>
              </div>
              {builderStatusDialog.details.length > 0 && (
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-start space-y-1.5 text-[11px] text-slate-200">
                  {builderStatusDialog.details.map((line, i) => (
                    <p key={i} className="flex items-start gap-2">
                      <span className="mt-1 w-1.5 h-1.5 rounded-full shrink-0 bg-emerald-400" />
                      <span>{line}</span>
                    </p>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => setBuilderStatusDialog(null)}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold"
              >
                حسناً
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
