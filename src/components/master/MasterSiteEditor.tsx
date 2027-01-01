import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookingChannel,
  BookingTheme,
  PlatformState,
  ServiceItem,
  Tenant,
  TenantCategory,
  TenantFontFamily,
  WebsiteTemplate,
} from '../../types';
import {
  ALL_WEBSITE_TEMPLATES,
  BOOKING_CHANNEL_META,
  COVER_PRESETS,
  WEBSITE_TEMPLATE_META,
} from '../../store/platformStore';
import { CustomerBookingPage } from '../../pages/CustomerBookingPage';
import { uploadImageToCloudinary } from '../../utils/cloudinary';
import {
  applyDomEditOperations,
  buildCompactDomOutline,
  compactHtmlSafely,
  detectHtmlDesignIssues,
  DomEditOperation,
  extractCompactTextForAi,
  extractEditableHtmlTexts,
  extractHtmlImages,
  extractLocalHtmlMetadata,
  pickSmartStockPhoto,
  prepareInteractivePreviewHtml,
  repairCustomHtmlDesign,
  replaceHtmlImageSrc,
  resolveStockPreviewSrc,
  SelectedLiveElement,
  stripFakeAuthFromHtml,
  subscribeStockCache,
  updateEditableHtmlText,
} from '../../utils/htmlDesignUtils';
import { PreviewViewportIframe } from './PreviewViewportIframe';
import { auth } from '../../firebase';
import { buildBookingUrl } from '../../utils/router';
import {
  AlertTriangle,
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Crosshair,
  ExternalLink,
  Eye,
  FileUp,
  Globe,
  History,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Loader2,
  Mail,
  MessageCircle,
  Minus,
  Monitor,
  MousePointerClick,
  Palette,
  Paperclip,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Send,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Type,
  Undo2,
  Upload,
  Wand2,
  Wrench,
  X,
} from 'lucide-react';

interface MasterSiteEditorProps {
  tenant: Tenant;
  state: PlatformState;
  initialTab?: EditorTab;
  initialRepairFixes?: string[];
  onSaveTenant: (updated: Tenant, meta?: { emailChanged?: boolean; resetOwnerUid?: boolean }) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export type EditorTab = 'identity' | 'design' | 'services' | 'contact' | 'html' | 'ai_edit' | 'account';
type ViewportMode = 'desktop' | 'tablet' | 'mobile';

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

const ACCENT_SWATCHES = [
  '#f59e0b',
  '#0f766e',
  '#2563eb',
  '#dc2626',
  '#7c3aed',
  '#059669',
  '#ea580c',
  '#db2777',
];

const THEMES: { id: BookingTheme; label: string }[] = [
  { id: 'dark-luxury', label: 'داكن فاخر' },
  { id: 'light-clinic', label: 'فاتح نظيف' },
  { id: 'emerald-modern', label: 'زمردي عصري' },
  { id: 'royal-warm', label: 'ملكي دافئ' },
];

const SITE_FONTS: Array<{ id: TenantFontFamily; label: string; sample: string }> = [
  { id: 'Cairo', label: 'Cairo (عصري متوازن)', sample: 'خط Cairo الأنيق' },
  { id: 'Tajawal', label: 'Tajawal (ناعم وواضح)', sample: 'خط Tajawal الهادئ' },
  { id: 'Alexandria', label: 'Alexandria (هندسي جريء)', sample: 'خط Alexandria القوي' },
  { id: 'Noto Sans Arabic', label: 'Noto Sans Arabic (رسمي)', sample: 'خط Noto الرسمي' },
  { id: 'Rubik', label: 'Rubik (شبابي سريع)', sample: 'خط Rubik العصري' },
];

export const MasterSiteEditor: React.FC<MasterSiteEditorProps> = ({
  tenant,
  state,
  initialTab,
  initialRepairFixes,
  onSaveTenant,
  onClose,
  onNotify,
}) => {
  const [draft, setDraft] = useState<Tenant>(() => JSON.parse(JSON.stringify(tenant)) as Tenant);
  const [tab, setTab] = useState<EditorTab>(() =>
    initialTab || (tenant.useCustomHtml && tenant.customHtml ? 'html' : 'identity')
  );
  const [htmlEditMode, setHtmlEditMode] = useState<'texts' | 'images' | 'code'>('texts');
  const [htmlTextSearch, setHtmlTextSearch] = useState('');
  const [repairFixes, setRepairFixes] = useState<string[]>(() => initialRepairFixes || []);
  const [uploadingHtmlImgIdx, setUploadingHtmlImgIdx] = useState<number | null>(null);
  const [draftImgUrls, setDraftImgUrls] = useState<Record<number, string>>({});
  const [stockCycle, setStockCycle] = useState(0);
  const [isDraggingHtmlFile, setIsDraggingHtmlFile] = useState(false);
  const [isDraggingCover, setIsDraggingCover] = useState(false);
  const [draggingImgSlotIdx, setDraggingImgSlotIdx] = useState<number | null>(null);
  const [statusDialog, setStatusDialog] = useState<{
    tone: 'success' | 'error';
    title: string;
    message: string;
    details?: string[];
    showPublishActions?: boolean;
    liveUrl?: string;
  } | null>(() =>
    initialRepairFixes && initialRepairFixes.length > 0
      ? {
          tone: 'success',
          title: 'تم تجهيز التصميم وفحص الكود بنجاح',
          message:
            'تم إصلاح الكود وإزالة أي تسجيل دخول وهمي مع الحفاظ الكامل على النصوص والشعارات. يمكنك المراجعة أو ربط إيميل الزبون ثم الحفظ والنشر.',
          details: initialRepairFixes,
        }
      : null
  );
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [parsingHtml, setParsingHtml] = useState(false);
  const [resetOwnerUid, setResetOwnerUid] = useState(true);
  const [copiedLogin, setCopiedLogin] = useState(false);
  const [stockCacheVersion, setStockCacheVersion] = useState(0);

  // Interactive "يحرر" AI Assistant & Live-Screen Picker states
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiAttachedPreview, setAiAttachedPreview] = useState('');
  const [aiAttachedDataUrl, setAiAttachedDataUrl] = useState('');
  const [aiUploadedAssetUrl, setAiUploadedAssetUrl] = useState('');
  const [aiRunningEdit, setAiRunningEdit] = useState(false);
  const [aiProgress, setAiProgress] = useState(0);
  const [aiStatusStep, setAiStatusStep] = useState('');
  const [isDraggingAiImg, setIsDraggingAiImg] = useState(false);
  const [pickMode, setPickMode] = useState(false);
  const [selectedLiveElement, setSelectedLiveElement] = useState<SelectedLiveElement | null>(null);
  const [quickEditElementText, setQuickEditElementText] = useState('');
  const customPreviewIframeRef = useRef<HTMLIFrameElement | null>(null);
  const previewPaneRef = useRef<HTMLElement | null>(null);
  const [previewPaneSize, setPreviewPaneSize] = useState<{ width: number; height: number }>({
    width: 780,
    height: 760,
  });
  const [aiChatHistory, setAiChatHistory] = useState<
    Array<{ id: number; role: 'user' | 'assistant'; text: string; image?: string }>
  >([]);

  // Step-by-step Undo / Redo stack + Per-site Design Snapshots
  const [undoStack, setUndoStack] = useState<Tenant[]>([]);
  const [redoStack, setRedoStack] = useState<Tenant[]>([]);
  const settledDraftRef = useRef<Tenant>(JSON.parse(JSON.stringify(tenant)) as Tenant);
  const settledJsonRef = useRef<string>(JSON.stringify(tenant));
  const isUndoRedoTransitionRef = useRef(false);
  const [showSnapshotsMenu, setShowSnapshotsMenu] = useState(false);
  const [savedSnapshots, setSavedSnapshots] = useState<
    Array<{ id: string; label: string; createdAt: string; data: Tenant }>
  >(() => {
    try {
      const raw = localStorage.getItem(`site_snapshots_v1_${tenant.id}`);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => subscribeStockCache(() => setStockCacheVersion((v) => v + 1)), []);

  useEffect(() => {
    const node = previewPaneRef.current;
    if (!node) return;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setPreviewPaneSize({ width: rect.width, height: rect.height });
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const obs = new ResizeObserver(measure);
      obs.observe(node);
      return () => obs.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const interactivePreviewHtml = React.useMemo(
    () =>
      prepareInteractivePreviewHtml(draft.customHtml || '', {
        pickMode: false,
        selectedTargetId: null,
        fontFamily: draft.fontFamily,
      }),
    [draft.customHtml, draft.fontFamily, stockCacheVersion]
  );

  // Sync live picker mode & selected element highlight to custom HTML iframe without remounting
  useEffect(() => {
    const win = customPreviewIframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      {
        type: '__editor_sync_picker',
        pickMode,
        selectedTargetId: selectedLiveElement?.targetId ?? null,
      },
      '*'
    );
  }, [pickMode, selectedLiveElement, interactivePreviewHtml, viewport]);

  const editableHtmlTexts = React.useMemo(
    () => extractEditableHtmlTexts(draft.customHtml || ''),
    [draft.customHtml]
  );
  const htmlImages = React.useMemo(
    () => extractHtmlImages(draft.customHtml || ''),
    [draft.customHtml]
  );
  const brokenImagesCount = React.useMemo(
    () => htmlImages.filter((i) => i.status !== 'ok').length,
    [htmlImages]
  );
  const designIssues = React.useMemo(
    () => detectHtmlDesignIssues(draft.customHtml || ''),
    [draft.customHtml]
  );
  const hasFakeAuthOrTemplateVars = React.useMemo(
    () => designIssues.some((i) => i.id === 'fake_auth' || i.id === 'raw_template_vars'),
    [designIssues]
  );
  const filteredHtmlTexts = React.useMemo(() => {
    const q = htmlTextSearch.trim().toLowerCase();
    if (!q) return editableHtmlTexts;
    return editableHtmlTexts.filter(
      (item) => item.text.toLowerCase().includes(q) || item.label.toLowerCase().includes(q)
    );
  }, [editableHtmlTexts, htmlTextSearch]);

  // Quick add service inside live editor
  const [newSrvTitle, setNewSrvTitle] = useState('');
  const [newSrvPrice, setNewSrvPrice] = useState(300);
  const [newSrvDuration, setNewSrvDuration] = useState(30);
  const [newSrvDesc, setNewSrvDesc] = useState('');

  // Record discrete undo checkpoints cleanly (grouping rapid typing within 450ms)
  useEffect(() => {
    const currentJson = JSON.stringify(draft);
    if (isUndoRedoTransitionRef.current) {
      isUndoRedoTransitionRef.current = false;
      settledDraftRef.current = JSON.parse(currentJson) as Tenant;
      settledJsonRef.current = currentJson;
      return;
    }
    if (currentJson === settledJsonRef.current) return;
    const t = window.setTimeout(() => {
      const latestJson = JSON.stringify(draft);
      if (latestJson === settledJsonRef.current) return;
      const prevSnapshot = settledDraftRef.current;
      setUndoStack((prev) => [...prev.slice(-34), prevSnapshot]);
      setRedoStack([]);
      settledDraftRef.current = JSON.parse(latestJson) as Tenant;
      settledJsonRef.current = latestJson;
    }, 450);
    return () => window.clearTimeout(t);
  }, [draft]);

  const handleUndoStep = () => {
    const currentJson = JSON.stringify(draft);
    // If there are uncommitted rapid edits since last settled checkpoint, revert to settled first
    if (currentJson !== settledJsonRef.current) {
      const currentSnapshot = JSON.parse(currentJson) as Tenant;
      isUndoRedoTransitionRef.current = true;
      setRedoStack((prev) => [...prev.slice(-34), currentSnapshot]);
      setDraft(JSON.parse(settledJsonRef.current) as Tenant);
      onNotify('تم التراجع عن آخر تعديل.');
      return;
    }
    if (undoStack.length === 0) return;
    const target = undoStack[undoStack.length - 1];
    const currentSnapshot = JSON.parse(currentJson) as Tenant;
    isUndoRedoTransitionRef.current = true;
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev.slice(-34), currentSnapshot]);
    setDraft(JSON.parse(JSON.stringify(target)) as Tenant);
    onNotify('تم التراجع خطوة للخلف.');
  };

  const handleRedoStep = () => {
    if (redoStack.length === 0) return;
    const target = redoStack[redoStack.length - 1];
    const currentSnapshot = JSON.parse(JSON.stringify(draft)) as Tenant;
    isUndoRedoTransitionRef.current = true;
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev.slice(-34), currentSnapshot]);
    setDraft(JSON.parse(JSON.stringify(target)) as Tenant);
    onNotify('تمت إعادة التعديل للأمام.');
  };

  // Keyboard Ctrl+Z / Ctrl+Y support outside text inputs
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (undoStack.length > 0 || JSON.stringify(draft) !== settledJsonRef.current) {
          e.preventDefault();
          handleUndoStep();
        }
      } else if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        if (redoStack.length > 0) {
          e.preventDefault();
          handleRedoStep();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleSaveDesignSnapshot = () => {
    const now = new Date();
    const stamp = new Intl.DateTimeFormat('en-GB-u-nu-latn', {
      timeZone: 'Europe/Istanbul',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(now);
    const newEntry = {
      id: `snap-${Date.now()}`,
      label: `نسخة ${savedSnapshots.length + 1} (${draft.useCustomHtml ? 'HTML مخصص' : draft.templateId})`,
      createdAt: stamp,
      data: JSON.parse(JSON.stringify(draft)) as Tenant,
    };
    const next = [newEntry, ...savedSnapshots].slice(0, 8);
    setSavedSnapshots(next);
    try {
      localStorage.setItem(`site_snapshots_v1_${tenant.id}`, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    onNotify('تم حفظ نسخة احتياطية سريعة لهذا التصميم.');
  };

  const handleRestoreDesignSnapshot = (snap: { label: string; data: Tenant }) => {
    setDraft(JSON.parse(JSON.stringify(snap.data)) as Tenant);
    setShowSnapshotsMenu(false);
    onNotify(`تمت استعادة «${snap.label}» بنجاح — يمكنك المراجعة أو الحفظ والنشر.`);
  };

  const updateDraft = (patch: Partial<Tenant>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const hasChanges = JSON.stringify(draft) !== JSON.stringify(tenant);

  const uploadCoverFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setStatusDialog({
        tone: 'error',
        title: 'ملف غير مدعوم',
        message: 'يرجى رفع أو سحب ملف صورة فقط (PNG / JPG / WEBP).',
      });
      return;
    }
    setUploadingCover(true);
    try {
      const res = await uploadImageToCloudinary(file, {
        tenantSlug: draft.slug,
        section: 'cover',
        settings: state.settings,
      });
      updateDraft({ coverImage: res.url });
      setStatusDialog({
        tone: 'success',
        title: 'تم رفع صورة الغلاف بنجاح',
        message:
          res.storage === 'cloudinary'
            ? 'تم حفظ صورة الغلاف سحابياً وتحديث المعاينة الحية فوراً.'
            : 'تم تحميل صورة الغلاف وتحديث المعاينة الحية فوراً.',
      });
    } catch (err) {
      setStatusDialog({
        tone: 'error',
        title: 'تعذّر رفع صورة الغلاف',
        message: err instanceof Error ? err.message : 'حدث خطأ أثناء رفع الصورة.',
      });
    } finally {
      setUploadingCover(false);
    }
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await uploadCoverFile(file);
    e.target.value = '';
  };

  const applyExtractedMetaToDraft = (
    prev: Tenant,
    meta: Partial<ReturnType<typeof extractLocalHtmlMetadata>> & Record<string, any>
  ): Tenant => {
    const mappedServices: ServiceItem[] =
      Array.isArray(meta.services) && meta.services.length > 0
        ? meta.services.map(
            (
              s: { title?: string; description?: string; duration?: number; priceTRY?: number },
              idx: number
            ) => ({
              id: `srv-html-${Date.now()}-${idx}`,
              title: String(s.title || 'خدمة').slice(0, 120),
              description: String(s.description || '').slice(0, 300),
              duration: Math.max(0, Number(s.duration) || 30),
              priceTRY: Math.max(0, Number(s.priceTRY) || 0),
              priceUSD: 0,
              active: true,
            })
          )
        : prev.services;

    const mappedOffers =
      Array.isArray(meta.offers) && meta.offers.length > 0
        ? meta.offers.map(
            (o: { title?: string; badge?: string; details?: string }, idx: number) => ({
              id: `off-html-${Date.now()}-${idx}`,
              title: String(o.title || ''),
              badge: String(o.badge || 'عرض خاص'),
              details: String(o.details || ''),
              active: true,
            })
          )
        : prev.offers;

    const mappedFaqs =
      Array.isArray(meta.faqs) && meta.faqs.length > 0
        ? meta.faqs.map((f: { question?: string; answer?: string }, idx: number) => ({
            id: `faq-html-${Date.now()}-${idx}`,
            question: String(f.question || ''),
            answer: String(f.answer || ''),
            active: true,
          }))
        : prev.faqs;

    const cleanPhone = meta.phone ? String(meta.phone) : prev.phone;
    const cleanWhatsapp = meta.whatsapp
      ? String(meta.whatsapp).replace(/[^0-9]/g, '')
      : meta.phone
      ? String(meta.phone).replace(/[^0-9]/g, '')
      : prev.whatsapp;

    return {
      ...prev,
      name: meta.name || prev.name,
      nameTR: meta.nameTR || prev.nameTR,
      nameEN: meta.nameEN || prev.nameEN,
      logoInitials: meta.logoInitials || prev.logoInitials,
      tagline: meta.tagline || prev.tagline,
      taglineTR: meta.taglineTR || prev.taglineTR,
      taglineEN: meta.taglineEN || prev.taglineEN,
      description: meta.description || prev.description,
      descriptionTR: meta.descriptionTR || prev.descriptionTR,
      descriptionEN: meta.descriptionEN || prev.descriptionEN,
      city: meta.city || prev.city,
      address: meta.address || prev.address,
      phone: cleanPhone,
      whatsapp: cleanWhatsapp,
      category: meta.category || prev.category,
      templateId: meta.templateId || prev.templateId,
      theme: meta.theme || prev.theme,
      accentColor:
        meta.accentColor && /^#[0-9a-fA-F]{6}$/.test(meta.accentColor)
          ? meta.accentColor
          : prev.accentColor,
      backgroundColor:
        meta.backgroundColor && /^#[0-9a-fA-F]{6}$/.test(meta.backgroundColor)
          ? meta.backgroundColor
          : prev.backgroundColor,
      socialLinks: meta.socialLinks
        ? { ...(prev.socialLinks || {}), ...meta.socialLinks }
        : prev.socialLinks,
      seoTitle: meta.seoTitle || prev.seoTitle,
      seoDescription: meta.seoDescription || prev.seoDescription,
      services: mappedServices,
      offers: mappedOffers,
      faqs: mappedFaqs,
    };
  };

  const handleLocalFillFromHtml = () => {
    if (!draft.customHtml || draft.customHtml.trim().length < 20) {
      onNotify('يرجى لصق كود HTML أو رفع ملف HTML أولاً.');
      return;
    }
    const localMeta = extractLocalHtmlMetadata(draft.customHtml);
    setDraft((prev) => applyExtractedMetaToDraft(prev, localMeta));
    onNotify('تمت تعبئة الاسم والتصنيف والألوان والخدمات تلقائياً من تصميم HTML.');
  };

  const runFastAiEnrich = async (repairedHtml: string, localMeta: ReturnType<typeof extractLocalHtmlMetadata>) => {
    setParsingHtml(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) return;
      const compactText = extractCompactTextForAi(repairedHtml);
      if (compactText.length < 15) return;

      const resp = await fetch('/api/ai/parse-html', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          compactText,
          companyNameHint: localMeta.name || draft.name,
        }),
      });
      const text = await resp.text();
      let data: { ok?: boolean; error?: string; extracted?: Record<string, unknown> } = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        return;
      }
      if (!resp.ok || !data.ok || !data.extracted) return;

      const ext = data.extracted as Record<string, any>;
      const merged: Record<string, any> = {
        ...localMeta,
        ...Object.fromEntries(
          Object.entries(ext).filter(([, v]) => {
            if (v === undefined || v === null || v === '') return false;
            if (Array.isArray(v) && v.length === 0) return false;
            return true;
          })
        ),
        socialLinks: {
          ...(localMeta.socialLinks || {}),
          ...(ext.socialLinks && typeof ext.socialLinks === 'object' ? ext.socialLinks : {}),
        },
      };
      setDraft((prev) => applyExtractedMetaToDraft(prev, merged));
      onNotify('اكتمل التجهيز وإضافة الترجمة (AR / TR / EN) تلقائياً — اربط إيميل الزبون واضغط حفظ ونشر.');
    } catch {
      // Local repair & extraction already completed cleanly
    } finally {
      setParsingHtml(false);
    }
  };

  const runAutoRepairAndEnrich = (rawInput: string, opts?: { runAi?: boolean; fileName?: string }) => {
    const localMeta = extractLocalHtmlMetadata(rawInput);
    const repaired = repairCustomHtmlDesign(rawInput, {
      phone: draft.phone || localMeta.phone,
      whatsapp: draft.whatsapp || localMeta.whatsapp,
      accentColor: localMeta.accentColor || draft.accentColor,
      companyName: localMeta.name || draft.name,
    });
    const compacted = compactHtmlSafely(repaired.html, 380000);

    setDraft((prev) =>
      applyExtractedMetaToDraft({ ...prev, customHtml: compacted, useCustomHtml: true }, localMeta)
    );
    setRepairFixes(repaired.fixes);

    const detectedImgs = extractHtmlImages(compacted);
    const missingImgsCount = detectedImgs.filter((img) => img.status !== 'ok').length;
    setHtmlEditMode(missingImgsCount > 0 ? 'images' : 'texts');

    const details = [...repaired.fixes];
    if (missingImgsCount > 0) {
      details.push(`يوجد ${missingImgsCount} صورة ناقصة أو مؤقتة — اسحب وأفلت البديلة في تبويب الصور`);
    }

    setStatusDialog({
      tone: 'success',
      title: opts?.fileName ? `تم رفع وتجهيز «${opts.fileName}»` : 'تم إصلاح وتجهيز التصميم بنجاح',
      message: opts?.runAi
        ? 'تم إصلاح الكود وتعبئة البيانات محلياً فوراً، وجاري استكمال الترجمة السريعة في الخلفية.'
        : 'تمت مراجعة الكود وتأمين التجاوب والخط العربي والصور بنجاح.',
      details,
    });

    if (opts?.runAi) {
      void runFastAiEnrich(compacted, localMeta);
    }
  };

  const readHtmlUploadFile = (file: File) => {
    if (file.size > 4 * 1024 * 1024) {
      setStatusDialog({
        tone: 'error',
        title: 'حجم الملف كبير جداً',
        message: 'الحد الأقصى لملف HTML هو 4 ميجابايت. يرجى رفع ملف أصغر.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      if (!raw.trim()) {
        setStatusDialog({
          tone: 'error',
          title: 'الملف فارغ',
          message: 'الملف المرفوع لا يحتوي على كود HTML صالح.',
        });
        return;
      }
      runAutoRepairAndEnrich(raw, { runAi: true, fileName: file.name });
    };
    reader.onerror = () => {
      setStatusDialog({
        tone: 'error',
        title: 'تعذّر قراءة الملف',
        message: 'حدث خطأ أثناء قراءة ملف HTML من جهازك.',
      });
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleUploadHtmlFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) readHtmlUploadFile(file);
    e.target.value = '';
  };

  const handleParseCustomHtml = () => {
    if (!draft.customHtml || draft.customHtml.trim().length < 20) {
      setStatusDialog({
        tone: 'error',
        title: 'لا يوجد كود HTML',
        message: 'يرجى رفع أو سحب ملف HTML أولاً أو لصق الكود داخل تبويب الكود.',
      });
      return;
    }
    runAutoRepairAndEnrich(draft.customHtml, { runAi: true });
  };

  const uploadHtmlSlotFile = async (imageIndex: number, file: File) => {
    if (!draft.customHtml) return;
    if (!file.type.startsWith('image/')) {
      setStatusDialog({
        tone: 'error',
        title: 'ملف غير مدعوم',
        message: 'يرجى سحب أو اختيار ملف صورة فقط (PNG / JPG / WEBP).',
      });
      return;
    }
    setUploadingHtmlImgIdx(imageIndex);
    try {
      const res = await uploadImageToCloudinary(file, {
        tenantSlug: draft.slug,
        section: 'gallery',
        settings: state.settings,
      });
      const updated = replaceHtmlImageSrc(draft.customHtml, imageIndex, res.url);
      updateDraft({ customHtml: updated, useCustomHtml: true });
      setDraftImgUrls((prev) => ({ ...prev, [imageIndex]: res.url }));
      setStatusDialog({
        tone: 'success',
        title: 'تم ربط الصورة بالتصميم',
        message: 'تم رفع الصورة واستبدالها داخل التصميم وتحديث المعاينة الحية فوراً.',
      });
    } catch (err) {
      setStatusDialog({
        tone: 'error',
        title: 'تعذّر رفع الصورة',
        message: err instanceof Error ? err.message : 'حدث خطأ أثناء رفع الصورة.',
      });
    } finally {
      setUploadingHtmlImgIdx(null);
    }
  };

  const handleUploadHtmlSlotImage = async (
    imageIndex: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (file) await uploadHtmlSlotFile(imageIndex, file);
    e.target.value = '';
  };

  const handleApplyHtmlImageUrl = (imageIndex: number) => {
    const url = (draftImgUrls[imageIndex] || '').trim();
    if (!draft.customHtml || !url) return;
    if (!/^(https?:\/\/|data:image\/)/i.test(url)) {
      setStatusDialog({
        tone: 'error',
        title: 'رابط صورة غير صالح',
        message: 'يرجى إدخال رابط صورة يبدأ بـ https://',
      });
      return;
    }
    const updated = replaceHtmlImageSrc(draft.customHtml, imageIndex, url);
    updateDraft({ customHtml: updated, useCustomHtml: true });
    setStatusDialog({
      tone: 'success',
      title: 'تم تحديث الصورة بنجاح',
      message: 'تم ربط رابط الصورة الجديد داخل التصميم وتحديث المعاينة الحية.',
    });
  };

  const handleAutoFillAllHtmlImages = (replaceAll = true) => {
    if (!draft.customHtml) return;
    const nextSeed = stockCycle + 1;
    setStockCycle(nextSeed);
    let currentHtml = draft.customHtml;
    const slots = extractHtmlImages(currentHtml);
    if (slots.length === 0) {
      onNotify('لا توجد عناصر صور داخل هذا التصميم.');
      return;
    }
    let updatedCount = 0;
    const nextMap: Record<number, string> = { ...draftImgUrls };
    slots.forEach((slot, idx) => {
      if (replaceAll || slot.status !== 'ok') {
        const stockUrl = pickSmartStockPhoto(
          draft.category,
          `${slot.alt || ''} ${draft.name}`,
          idx + nextSeed
        );
        currentHtml = replaceHtmlImageSrc(
          currentHtml,
          slot.index,
          stockUrl,
          slot.alt || draft.name
        );
        nextMap[slot.index] = stockUrl;
        updatedCount++;
      }
    });
    if (updatedCount > 0) {
      updateDraft({ customHtml: currentHtml, useCustomHtml: true });
      setDraftImgUrls(nextMap);
      onNotify(`تم توليد وتعبئة ${updatedCount} صورة احترافية مطابقة للنشاط تلقائياً.`);
    } else {
      onNotify('جميع الصور في التصميم مربوطة وجاهزة.');
    }
  };

  const handleAutoGenerateSlotImage = (imageIndex: number, altText = '') => {
    if (!draft.customHtml) return;
    const nextSeed = stockCycle + 1;
    setStockCycle(nextSeed);
    const stockUrl = pickSmartStockPhoto(
      draft.category,
      `${altText} ${draft.name}`,
      imageIndex + nextSeed
    );
    const updated = replaceHtmlImageSrc(
      draft.customHtml,
      imageIndex,
      stockUrl,
      altText || draft.name
    );
    updateDraft({ customHtml: updated, useCustomHtml: true });
    setDraftImgUrls((prev) => ({ ...prev, [imageIndex]: stockUrl }));
    onNotify('تم توليد وربط صورة احترافية مطابقة للنشاط تلقائياً.');
  };

  const handleStripFakeAuth = () => {
    if (!draft.customHtml) return;
    const result = stripFakeAuthFromHtml(draft.customHtml);
    updateDraft({ customHtml: result.html, useCustomHtml: true });
    setStatusDialog({
      tone: 'success',
      title: 'تم تنظيف التصميم بنجاح',
      message:
        result.removedCount > 0
          ? 'تمت إزالة نماذج تسجيل الدخول/كلمة السر الوهمية والأكواد البرمجية الظاهرة من الصفحة. يتم الدخول الآن عبر نظام المنصة الحقيقي فقط.'
          : 'لم يتم العثور على عناصر قابلة للإزالة تلقائياً — راجع تبويب الكود الخام للتعديل اليدوي.',
    });
  };

  const handleAttachAiImage = async (file: File) => {
    try {
      const res = await uploadImageToCloudinary(file, {
        tenantSlug: draft.slug,
        section: 'gallery',
        settings: state.settings,
      });
      setAiAttachedPreview(res.dataUrl || res.url);
      setAiAttachedDataUrl(res.dataUrl || (res.url.startsWith('data:image/') ? res.url : ''));
      setAiUploadedAssetUrl(res.url);
      onNotify('تم لصق/إرفاق الصورة بنجاح — اكتب التعديل المطلوب أو طبّقها مباشرة.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذّر إرفاق الصورة.');
    }
  };

  const handleSelectLiveElement = React.useCallback(
    (el: SelectedLiveElement) => {
      setSelectedLiveElement(el);
      setQuickEditElementText(el.text || '');
      setTab('ai_edit');
      const human = el.humanTitle || (el.text ? `${el.label}: ${el.text.slice(0, 32)}` : el.label);
      const loc = el.locationLabel ? ` (${el.locationLabel})` : '';
      onNotify(`أنت تحدد الآن: «${human}»${loc}`);
    },
    [onNotify]
  );

  // Listen for element selections from custom HTML preview iframe
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      const iframeWin = customPreviewIframeRef.current?.contentWindow;
      if (iframeWin && ev.source !== iframeWin) return;
      const data = ev.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === '__editor_element_selected' && data.element) {
        handleSelectLiveElement(data.element as SelectedLiveElement);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [handleSelectLiveElement]);

  const processClipboardPaste = React.useCallback(
    (clipboard: DataTransfer | null): boolean => {
      if (!clipboard) return false;
      const items = Array.from(clipboard.items || []);
      const imgItem = items.find(
        (item) =>
          item.type.startsWith('image/') ||
          (item.kind === 'file' && (!item.type || item.type === 'application/octet-stream'))
      );
      if (imgItem) {
        const file = imgItem.getAsFile();
        if (file) {
          void handleAttachAiImage(file);
          return true;
        }
      }
      const files = Array.from(clipboard.files || []);
      const imgFile = files.find(
        (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name || '')
      );
      if (imgFile) {
        void handleAttachAiImage(imgFile);
        return true;
      }
      const htmlClip = clipboard.getData('text/html');
      if (htmlClip) {
        const match = htmlClip.match(/<img[^>]+src=["']((?:data:image\/|https?:\/\/)[^"']+)["']/i);
        if (match?.[1]) {
          const srcUrl = match[1];
          setAiAttachedPreview(srcUrl);
          setAiAttachedDataUrl(srcUrl.startsWith('data:image/') ? srcUrl : '');
          setAiUploadedAssetUrl(srcUrl);
          onNotify('تم لصق الصورة من الحافظة بنجاح.');
          return true;
        }
      }
      return false;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [draft.slug, state.settings]
  );

  // Global Ctrl+V paste support while in "يحرر" or pick mode
  useEffect(() => {
    if (tab !== 'ai_edit' && !pickMode) return;
    const onWindowPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      // Avoid double-triggering if textarea onPaste handles it
      if (target && target.closest('[data-ai-paste-zone="1"]')) return;
      if (processClipboardPaste(e.clipboardData)) {
        e.preventDefault();
        if (tab !== 'ai_edit') setTab('ai_edit');
      }
    };
    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
  }, [tab, pickMode, processClipboardPaste]);

  const handleAiPasteImage = (e: React.ClipboardEvent) => {
    if (processClipboardPaste(e.clipboardData)) {
      e.preventDefault();
    }
  };

  const applyInstantDomOps = (ops: DomEditOperation[], successMsg: string) => {
    if (!draft.customHtml) return false;
    const patched = applyDomEditOperations(draft.customHtml, ops);
    if (patched.appliedCount === 0) {
      onNotify('تعذّر تطبيق التعديل المباشر — جرّب وصف التعديل في مربع يحرر.');
      return false;
    }
    const repaired = repairCustomHtmlDesign(patched.html, {
      whatsapp: draft.whatsapp || draft.phone,
      accentColor: draft.accentColor,
      companyName: draft.name,
    });
    const compacted = compactHtmlSafely(repaired.html, 380000);
    updateDraft({ customHtml: compacted, useCustomHtml: true });
    setRepairFixes(repaired.fixes);
    onNotify(successMsg);
    return true;
  };

  const buildSelectedMatchHint = (el: SelectedLiveElement) => ({
    tag: el.tag,
    text: el.text,
    icon: el.icon,
    href: el.href,
    src: el.src,
    clickAttr: el.clickAttr,
    className: el.className,
  });

  const handleInstantDeleteSelected = () => {
    if (!selectedLiveElement) return;
    const desc = selectedLiveElement.humanTitle || selectedLiveElement.label;
    const ok = applyInstantDomOps(
      [
        {
          action: 'remove',
          targetId: typeof selectedLiveElement.targetId === 'number' ? selectedLiveElement.targetId : undefined,
          matchHint: buildSelectedMatchHint(selectedLiveElement),
        },
      ],
      `تم حذف «${desc}» من الشاشة الحية فوراً.`
    );
    if (ok) {
      setSelectedLiveElement(null);
      setQuickEditElementText('');
    }
  };

  const handleInstantSaveSelectedText = () => {
    if (!selectedLiveElement) return;
    const cleanVal = quickEditElementText.trim();
    if (!cleanVal) return;
    const ok = applyInstantDomOps(
      [
        {
          action: 'set_text',
          targetId: typeof selectedLiveElement.targetId === 'number' ? selectedLiveElement.targetId : undefined,
          matchHint: buildSelectedMatchHint(selectedLiveElement),
          value: cleanVal,
        },
      ],
      'تم تعديل نص العنصر المحدد في الشاشة الحية فوراً.'
    );
    if (ok) {
      setSelectedLiveElement((prev) => (prev ? { ...prev, text: cleanVal } : null));
    }
  };

  const handleInstantSwapSelectedImage = async (file: File) => {
    if (!selectedLiveElement) return;
    try {
      const res = await uploadImageToCloudinary(file, {
        tenantSlug: draft.slug,
        section: 'gallery',
        settings: state.settings,
      });
      const ok = applyInstantDomOps(
        [
          {
            action: 'set_image',
            targetId: typeof selectedLiveElement.targetId === 'number' ? selectedLiveElement.targetId : undefined,
            matchHint: buildSelectedMatchHint(selectedLiveElement),
            value: res.url,
          },
        ],
        'تم تغيير صورة العنصر المحدد وتحديث الشاشة الحية فوراً.'
      );
      if (ok) {
        setSelectedLiveElement((prev) => (prev ? { ...prev, src: res.url } : null));
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذّر رفع الصورة.');
    }
  };

  const handleInstantStyleSelected = (
    cssDecls: string,
    statePatch?: Partial<SelectedLiveElement>,
    toastMsg?: string
  ) => {
    if (!selectedLiveElement) return;
    const ok = applyInstantDomOps(
      [
        {
          action: 'set_style',
          targetId: typeof selectedLiveElement.targetId === 'number' ? selectedLiveElement.targetId : undefined,
          matchHint: buildSelectedMatchHint(selectedLiveElement),
          value: cssDecls,
        },
      ],
      toastMsg || 'تم تحديث تنسيق العنصر المحدد فوراً.'
    );
    if (ok && statePatch) {
      setSelectedLiveElement((prev) => (prev ? { ...prev, ...statePatch } : null));
    }
  };

  const handleStepSelectedFontSize = (delta: number) => {
    if (!selectedLiveElement) return;
    const current = selectedLiveElement.computedFontSize || 16;
    const nextSize = Math.max(10, Math.min(72, current + delta));
    handleInstantStyleSelected(
      `font-size: ${nextSize}px !important; line-height: 1.35 !important;`,
      { computedFontSize: nextSize },
      `تم تغيير حجم الخط إلى ${nextSize}px.`
    );
  };

  const handleApplyGlobalPaletteToHtml = (opts: { bg?: string; accent?: string }) => {
    const nextBg = opts.bg ?? draft.backgroundColor;
    const nextAccent = opts.accent ?? draft.accentColor;
    updateDraft({
      ...(opts.bg !== undefined ? { backgroundColor: opts.bg } : {}),
      ...(opts.accent !== undefined ? { accentColor: opts.accent } : {}),
    });
    if (!draft.useCustomHtml || !draft.customHtml?.trim()) return;
    const styleId = '__studio_global_palette';
    const cssParts: string[] = [];
    if (nextBg) {
      cssParts.push(`html, body, #app { background-color: ${nextBg} !important; }`);
    }
    if (nextAccent) {
      cssParts.push(
        `:root { --accent-color: ${nextAccent}; --primary-color: ${nextAccent}; } .bg-amber-500, .bg-amber-400, .bg-yellow-500 { background-color: ${nextAccent} !important; } .text-amber-500, .text-amber-400 { color: ${nextAccent} !important; } .border-amber-500 { border-color: ${nextAccent} !important; }`
      );
    }
    const styleTag = `<style id="${styleId}">${cssParts.join(' ')}</style>`;
    let updatedHtml = draft.customHtml.replace(
      new RegExp(`<style[^>]*id=["']${styleId}["'][^>]*>[\\s\\S]*?<\\/style>`, 'i'),
      ''
    );
    if (/<\/head>/i.test(updatedHtml)) {
      updatedHtml = updatedHtml.replace(/<\/head>/i, `${styleTag}</head>`);
    } else {
      updatedHtml = `${styleTag}\n${updatedHtml}`;
    }
    updateDraft({ customHtml: compactHtmlSafely(updatedHtml, 380000), useCustomHtml: true });
    onNotify('تم تحديث ألوان الستايل العام في الشاشة الحية فوراً.');
  };

  const handleRunAiHtmlEdit = async (customCommand?: string) => {
    const rawCommand = (customCommand ?? aiPrompt).trim();
    const attachedImg = aiAttachedPreview;
    const attachedData = aiAttachedDataUrl;
    const uploadedUrl = aiUploadedAssetUrl;
    const selectedTitle = selectedLiveElement
      ? selectedLiveElement.humanTitle || selectedLiveElement.label
      : '';
    const command =
      rawCommand ||
      (uploadedUrl && selectedLiveElement
        ? `استخدم الصورة المرفوعة داخل العنصر المحدد (${selectedTitle})`
        : uploadedUrl
        ? 'أضف الصورة المرفوعة في أنسب مكان بارز داخل التصميم'
        : '');

    if (!command) {
      onNotify('يرجى كتابة التعديل المطلوب أو تحديد عنصر من الشاشة الحية.');
      return;
    }

    setAiRunningEdit(true);
    setAiProgress(18);
    setAiStatusStep(
      selectedLiveElement
        ? `جارٍ قراءة «${selectedTitle}» وتنفيذ الطلب عليه بدقة...`
        : 'جارٍ تحليل عناصر التصميم والصورة المرفقة...'
    );
    const progressTimer = window.setInterval(() => {
      setAiProgress((prev) => {
        if (prev >= 88) return 88;
        if (prev >= 60) {
          setAiStatusStep('جارٍ تجهيز خطوات التعديل المباشر...');
          return prev + 5;
        }
        setAiStatusStep('جارٍ فحص الطلب وتحديد العنصر المطلوب...');
        return prev + 12;
      });
    }, 550);

    setAiChatHistory((prev) => [
      ...prev,
      { id: Date.now(), role: 'user', text: command, image: attachedImg || undefined },
    ]);
    if (!customCommand) setAiPrompt('');

    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error('يرجى تسجيل الدخول بحساب الماستر أولاً.');
      }

      const currentHtml = draft.customHtml || '';
      const domOutline = buildCompactDomOutline(currentHtml);

      const resp = await fetch('/api/ai/edit-html', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          instruction: command,
          domOutline,
          hasHtml: currentHtml.trim().length > 20,
          selectedElement: selectedLiveElement || undefined,
          attachedImageDataUrl:
            attachedData || (attachedImg.startsWith('data:image/') ? attachedImg : undefined),
          uploadedAssetUrl: uploadedUrl || undefined,
          tenantSummary: {
            name: draft.name,
            category: draft.category,
            whatsapp: draft.whatsapp || draft.phone,
            city: draft.city,
          },
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        reply?: string;
        operations?: DomEditOperation[];
      };
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || 'تعذّر تنفيذ التعديل.');
      }

      const rawOps = Array.isArray(data.operations) ? data.operations : [];
      const explicitGlobalOrOther = /(كل الصفحة|كامل الموقع|الفوتر|أسفل الصفحة|أضف قسم|أرقام الهاتف|الصور الناقصة|التصميم بالكامل)/i.test(
        command
      );
      const refersToSelection =
        Boolean(selectedLiveElement) && !explicitGlobalOrOther;
      const ops = rawOps.map((op) => {
        if (!selectedLiveElement || op.matchHint) return op;
        const matchesSelectedTarget =
          op.targetId === undefined ||
          op.targetId === selectedLiveElement.targetId ||
          (selectedLiveElement.targetId === null && refersToSelection && op.action !== 'insert_html');
        if (!matchesSelectedTarget) return op;
        return {
          ...op,
          targetId:
            typeof selectedLiveElement.targetId === 'number'
              ? selectedLiveElement.targetId
              : undefined,
          matchHint: buildSelectedMatchHint(selectedLiveElement),
        };
      });
      const patched = applyDomEditOperations(currentHtml, ops);
      if (patched.appliedCount === 0) {
        throw new Error('لم يتم العثور على عنصر مطابق — فعّل «تحديد من الشاشة» وانقر مباشرة على العنصر المطلوب.');
      }

      setAiProgress(96);
      setAiStatusStep('جارٍ تطبيق التعديل وتحديث المعاينة الحية...');

      const repaired = repairCustomHtmlDesign(patched.html, {
        whatsapp: draft.whatsapp || draft.phone,
        accentColor: draft.accentColor,
        companyName: draft.name,
      });
      const compacted = compactHtmlSafely(repaired.html, 380000);
      updateDraft({ customHtml: compacted, useCustomHtml: true });
      setRepairFixes(repaired.fixes);
      setAiAttachedPreview('');
      setAiAttachedDataUrl('');
      setAiUploadedAssetUrl('');
      if (
        ops.some(
          (o) =>
            o.action === 'remove' &&
            (o.targetId === selectedLiveElement?.targetId || Boolean(o.matchHint))
        )
      ) {
        setSelectedLiveElement(null);
        setQuickEditElementText('');
      }
      setAiProgress(100);
      setAiChatHistory((prev) => [
        ...prev,
        { id: Date.now() + 1, role: 'assistant', text: data.reply || 'تم تنفيذ التعديل بنجاح.' },
      ]);
      onNotify(data.reply || 'تم تنفيذ التعديل وتحديث المعاينة الحية.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذّر تنفيذ التعديل.';
      setAiChatHistory((prev) => [
        ...prev,
        { id: Date.now() + 1, role: 'assistant', text: `تنبيه: ${msg}` },
      ]);
      onNotify(msg);
    } finally {
      window.clearInterval(progressTimer);
      setAiRunningEdit(false);
      window.setTimeout(() => {
        setAiProgress(0);
        setAiStatusStep('');
      }, 450);
    }
  };

  const handleSave = () => {
    const cleanEmail = draft.ownerEmail.trim().toLowerCase();
    const finalEmail =
      cleanEmail && cleanEmail.includes('@')
        ? cleanEmail
        : `draft-${Date.now().toString(36)}@preview.local`;
    const didEmailChange = finalEmail !== tenant.ownerEmail.trim().toLowerCase();

    // Ensure customHtml compacts safely without truncating closing <script> tags
    const safeHtml = draft.customHtml ? compactHtmlSafely(draft.customHtml, 380000) : draft.customHtml;
    const cleanWaDigits = (draft.whatsapp || draft.phone || '').replace(/[^0-9]/g, '');

    const finalTenant: Tenant = {
      ...draft,
      customHtml: safeHtml,
      ownerEmail: finalEmail,
      ownerUid: didEmailChange && resetOwnerUid ? `pending-${Date.now()}` : draft.ownerUid,
      whatsapp: cleanWaDigits,
      phone: cleanWaDigits ? `+${cleanWaDigits}` : '',
    };

    try {
      onSaveTenant(finalTenant, {
        emailChanged: didEmailChange,
        resetOwnerUid: didEmailChange && resetOwnerUid,
      });
      // Immediately exit the studio so the parent confirmation modal is front and center
      onClose();
    } catch (err) {
      setStatusDialog({
        tone: 'error',
        title: 'تعذّر حفظ التعديلات',
        message: err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء الحفظ والنشر.',
      });
    }
  };

  const copyClientAccessInfo = () => {
    const loginUrl = window.location.origin;
    const siteUrl = buildBookingUrl(draft.slug);
    const msg = `مرحباً ${draft.name}،\nتم تحديث حسابك وإعدادات موقعك:\nرابط الموقع: ${siteUrl}\nبريد الدخول (Google): ${draft.ownerEmail.trim().toLowerCase()}\nرابط لوحة التحكم: ${loginUrl}`;
    navigator.clipboard?.writeText(msg).catch(() => {});
    setCopiedLogin(true);
    setTimeout(() => setCopiedLogin(false), 2000);
    onNotify('تم نسخ رسالة بيانات الدخول للعميل.');
  };

  return createPortal(
    <div dir="rtl" className="editor-isolated fixed inset-0 z-50 bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Visual Studio Bar */}
      <header className="h-14 shrink-0 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-amber-500 text-slate-950 font-extrabold text-xs flex items-center justify-center shrink-0">
            <Eye className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-white truncate">
              المحرر المرئي الحي — {draft.name}
            </h2>
            <p className="text-[11px] text-slate-400 font-mono-num truncate" dir="ltr">
              /{draft.slug} {draft.useCustomHtml ? '· Custom HTML Mode' : `· ${draft.templateId}`}
            </p>
          </div>
        </div>

        {/* Viewport Switcher */}
        <div className="hidden md:flex items-center p-1 rounded-lg bg-slate-950 border border-slate-800 text-xs">
          {(
            [
              ['desktop', 'كمبيوتر', Monitor],
              ['tablet', 'تابلت', Tablet],
              ['mobile', 'جوال', Smartphone],
            ] as [ViewportMode, string, React.ComponentType<{ className?: string }>][]
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setViewport(id)}
              className={`px-2.5 py-1.5 rounded-md font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                viewport === id
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = !pickMode;
              setPickMode(next);
              if (next) {
                setTab('ai_edit');
                onNotify('وضع التحديد مفعّل — انقر على أي عنصر أو زر في الشاشة الحية لتحديده وتعديله.');
              }
            }}
            className={`px-3 py-1.5 rounded-full border text-xs font-extrabold inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
              pickMode
                ? 'bg-emerald-500 border-emerald-400 text-slate-950 shadow-lg'
                : 'bg-slate-800/90 border-slate-600/80 hover:border-emerald-400 text-white'
            }`}
          >
            <Crosshair className={`w-3.5 h-3.5 ${pickMode ? 'text-slate-950' : 'text-emerald-400'}`} />
            <span>{pickMode ? 'التحديد مفعّل' : 'تحديد من الشاشة'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('ai_edit');
              setPickMode(true);
            }}
            className={`px-3 py-1.5 rounded-full border text-xs font-extrabold inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
              tab === 'ai_edit'
                ? 'bg-amber-500 border-amber-400 text-slate-950 shadow-lg'
                : 'bg-slate-800/90 border-slate-600/80 hover:border-amber-400 text-white'
            }`}
          >
            <Wand2 className={`w-3.5 h-3.5 ${tab === 'ai_edit' ? 'text-slate-950' : 'text-amber-400'}`} />
            <span className={tab === 'ai_edit' ? 'text-slate-950' : 'text-white'}>يحرر</span>
          </button>
          {(undoStack.length > 0 || redoStack.length > 0 || hasChanges) && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={undoStack.length === 0 && JSON.stringify(draft) === settledJsonRef.current}
                onClick={handleUndoStep}
                title="تراجع خطوة واحدة (Ctrl+Z)"
                className="px-2 py-1.5 rounded-lg border border-slate-700 bg-slate-950 hover:border-amber-400 disabled:opacity-40 text-slate-200 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Undo2 className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden xl:inline">تراجع خطوة</span>
              </button>
              <button
                type="button"
                disabled={redoStack.length === 0}
                onClick={handleRedoStep}
                title="إعادة التعديل للأمام (Ctrl+Y)"
                className="px-2 py-1.5 rounded-lg border border-slate-700 bg-slate-950 hover:border-sky-400 disabled:opacity-40 text-slate-200 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Redo2 className="w-3.5 h-3.5 text-sky-400" />
              </button>
              {hasChanges && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(JSON.parse(JSON.stringify(tenant)) as Tenant);
                    setUndoStack([]);
                    setRedoStack([]);
                    onNotify('تمت استعادة النسخة الأصلية قبل التعديل.');
                  }}
                  title="استعادة نسخة بداية الجلسة"
                  className="px-2 py-1.5 rounded-lg border border-slate-800 bg-slate-950 hover:border-rose-400 text-slate-400 hover:text-rose-300 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Design Snapshots Save / Restore Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSnapshotsMenu((prev) => !prev)}
              title="النسخ الاحتياطية للتصميم"
              className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 hover:border-cyan-400 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <History className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden xl:inline">نسخ ({savedSnapshots.length})</span>
            </button>
            {showSnapshotsMenu && (
              <div
                dir="rtl"
                className="absolute end-0 top-full mt-2 w-72 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-3 z-50 space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
                  <span className="font-extrabold text-white">نسخ التصميم المحفوظة</span>
                  <button
                    type="button"
                    onClick={handleSaveDesignSnapshot}
                    className="px-2.5 py-1 rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold inline-flex items-center gap-1"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>حفظ نسخة الآن</span>
                  </button>
                </div>
                {savedSnapshots.length === 0 ? (
                  <p className="text-[11px] text-slate-400 text-center py-3">
                    اضغط «حفظ نسخة الآن» للاحتفاظ بنسخة التصميم قبل أي تعديل كبير.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {savedSnapshots.map((snap) => (
                      <div
                        key={snap.id}
                        className="p-2 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-slate-200 truncate">{snap.label}</p>
                          <p className="text-[10px] text-slate-500 font-mono-num" dir="ltr">
                            {snap.createdAt}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRestoreDesignSnapshot(snap)}
                          className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/40 text-amber-300 font-bold shrink-0"
                        >
                          استعادة
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <a
            href={buildBookingUrl(draft.slug)}
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 hover:border-slate-500 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">الموقع الحي</span>
          </a>
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shadow-lg"
          >
            <Save className="w-3.5 h-3.5" />
            <span>حفظ ونشر</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المحرر"
            className="p-1.5 rounded-lg border border-slate-800 text-slate-400 hover:text-white hover:border-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Split Workspace: Right Sidebar Controls + Left Live Interactive Storefront */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Sidebar Panel */}
        <aside className="w-full lg:w-[410px] shrink-0 bg-slate-900 border-b lg:border-b-0 lg:border-l border-slate-800 flex flex-col min-h-0 max-h-[45vh] lg:max-h-none">
          {/* Sidebar Category Tabs */}
          <div className="grid grid-cols-4 sm:grid-cols-7 lg:grid-cols-4 gap-1 p-2.5 border-b border-slate-800 bg-slate-950/60 shrink-0 text-[11px]">
            {(
              [
                ['identity', 'الهوية', Type],
                ['design', 'التصميم', Palette],
                ['services', 'الخدمات', Layers],
                ['contact', 'الواتساب', MessageCircle],
                ['html', 'HTML مخصص', Code2],
                ['ai_edit', 'يحرر (AI)', Wand2],
                ['account', 'الإيميل', KeyRound],
              ] as [EditorTab, string, React.ComponentType<{ className?: string }>][]
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`py-2 px-1.5 rounded-lg font-bold flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                  tab === id
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Sidebar Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            {/* TAB 1: IDENTITY & TEXTS */}
            {tab === 'identity' && (
              <div className="space-y-3.5">
                {draft.customHtml?.trim() && (
                  <button
                    type="button"
                    onClick={handleLocalFillFromHtml}
                    className="w-full py-2.5 px-3 rounded-lg bg-amber-500/15 border border-amber-500/40 hover:bg-amber-500/25 text-amber-300 font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>تعبئة الحقول تلقائياً من HTML</span>
                  </button>
                )}
                <div>
                  <label className="block font-bold text-slate-300 mb-1">اسم النشاط (عربي)</label>
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) => updateDraft({ name: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">الاسم (تركي TR)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={draft.nameTR || ''}
                      onChange={(e) => updateDraft({ nameTR: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">الاسم (إنجليزي EN)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={draft.nameEN || ''}
                      onChange={(e) => updateDraft({ nameEN: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">التصنيف</label>
                    <select
                      value={draft.category}
                      onChange={(e) => {
                        const cat = e.target.value as TenantCategory;
                        updateDraft({ category: cat });
                      }}
                      className="w-full px-2.5 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">أحرف الشعار</label>
                    <input
                      type="text"
                      maxLength={4}
                      value={draft.logoInitials}
                      onChange={(e) => updateDraft({ logoInitials: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-amber-400 font-extrabold rounded-lg text-center"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">العنوان الترحيبي (عربي)</label>
                  <input
                    type="text"
                    value={draft.tagline || ''}
                    onChange={(e) => updateDraft({ tagline: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">الترحيبي (تركي TR)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={draft.taglineTR || ''}
                      onChange={(e) => updateDraft({ taglineTR: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">الترحيبي (إنجليزي EN)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={draft.taglineEN || ''}
                      onChange={(e) => updateDraft({ taglineEN: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">وصف النشاط (عربي)</label>
                  <textarea
                    rows={3}
                    value={draft.description}
                    onChange={(e) => updateDraft({ description: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">الوصف (تركي TR)</label>
                    <textarea
                      rows={2}
                      dir="ltr"
                      value={draft.descriptionTR || ''}
                      onChange={(e) => updateDraft({ descriptionTR: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">الوصف (إنجليزي EN)</label>
                    <textarea
                      rows={2}
                      dir="ltr"
                      value={draft.descriptionEN || ''}
                      onChange={(e) => updateDraft({ descriptionEN: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-800">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">عنوان محركات البحث SEO</label>
                    <input
                      type="text"
                      value={draft.seoTitle || ''}
                      onChange={(e) => updateDraft({ seoTitle: e.target.value })}
                      placeholder={draft.name}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">وصف SEO</label>
                    <input
                      type="text"
                      value={draft.seoDescription || ''}
                      onChange={(e) => updateDraft({ seoDescription: e.target.value })}
                      placeholder={draft.tagline || draft.description}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">المدينة</label>
                    <input
                      type="text"
                      value={draft.city}
                      onChange={(e) => updateDraft({ city: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">الرابط المختصر (Slug)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={draft.slug}
                      onChange={(e) =>
                        updateDraft({
                          slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
                        })
                      }
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-amber-400 font-mono-num rounded-lg"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">العنوان التفصيلي</label>
                  <input
                    type="text"
                    value={draft.address}
                    onChange={(e) => updateDraft({ address: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white rounded-lg"
                  />
                </div>
              </div>
            )}

            {/* TAB 2: DESIGN, TEMPLATE & COLORS */}
            {tab === 'design' && (
              <div className="space-y-4">
                {draft.useCustomHtml && (
                  <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/40 text-amber-300 text-[11px] flex items-center justify-between gap-2">
                    <span>وضع HTML المخصص مفعّل حالياً.</span>
                    <button
                      type="button"
                      onClick={() => {
                        updateDraft({ useCustomHtml: false });
                        onNotify('تم التبديل إلى قوالب المنصة القياسية.');
                      }}
                      className="px-2.5 py-1 rounded bg-amber-500 text-slate-950 font-extrabold shrink-0"
                    >
                      التبديل لقوالب المنصة
                    </button>
                  </div>
                )}

                <div>
                  <label className="block font-bold text-slate-300 mb-2">قالب الموقع</label>
                  <div className="grid grid-cols-2 gap-2">
                    {ALL_WEBSITE_TEMPLATES.map((tplId: WebsiteTemplate) => {
                      const meta = WEBSITE_TEMPLATE_META[tplId];
                      const active = draft.templateId === tplId;
                      return (
                        <button
                          key={tplId}
                          type="button"
                          onClick={() => {
                            updateDraft({ templateId: tplId, useCustomHtml: false });
                            onNotify(`تم اختيار قالب «${meta.label}».`);
                          }}
                          className={`p-2.5 rounded-lg border text-start transition-colors ${
                            active
                              ? 'bg-amber-500/15 border-amber-500 text-amber-300 font-extrabold'
                              : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <p className="truncate">{meta.label}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-2">السمة اللونية (Theme)</label>
                  <div className="grid grid-cols-2 gap-2">
                    {THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          updateDraft({ theme: t.id, backgroundColor: '' });
                          onNotify(`تم تفعيل السمة اللونية «${t.label}».`);
                        }}
                        className={`py-2 px-3 rounded-lg border font-bold ${
                          draft.theme === t.id && !draft.backgroundColor
                            ? 'bg-amber-500 text-slate-950 border-amber-500'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="font-bold text-slate-300">نوع خط الموقع</label>
                    {draft.fontFamily && (
                      <button
                        type="button"
                        onClick={() => {
                          updateDraft({ fontFamily: undefined });
                          onNotify('تمت استعادة الخط الافتراضي للتصميم.');
                        }}
                        className="text-[11px] text-amber-400 hover:underline"
                      >
                        خط التصميم الأصلي
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {SITE_FONTS.map((f) => {
                      const active = (draft.fontFamily || (!draft.useCustomHtml ? 'Cairo' : '')) === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            updateDraft({ fontFamily: f.id });
                            onNotify(`تم اختيار خط «${f.id}» للموقع.`);
                          }}
                          style={{ fontFamily: `'${f.id}', 'Cairo', sans-serif` }}
                          className={`px-3 py-2 rounded-lg border text-start flex items-center justify-between transition-colors ${
                            active
                              ? 'bg-amber-500/15 border-amber-500 text-amber-300 font-bold'
                              : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <span>{f.label}</span>
                          <span className="text-[11px] opacity-80">{f.sample}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block font-bold text-slate-300">اللون الرئيسي للأزرار</label>
                  <div className="flex items-center gap-2 flex-wrap">
                    {ACCENT_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => {
                          updateDraft({ accentColor: hex });
                          onNotify('تم تحديث اللون الرئيسي للأزرار.');
                        }}
                        aria-label={hex}
                        className={`w-7 h-7 rounded-lg border-2 transition-transform ${
                          draft.accentColor === hex ? 'border-white scale-110' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <input
                      type="color"
                      value={draft.accentColor || '#f59e0b'}
                      onChange={(e) => updateDraft({ accentColor: e.target.value })}
                      className="w-8 h-7 rounded border border-slate-700 bg-slate-950 cursor-pointer"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-300">لون خلفية مخصص (اختياري)</label>
                    {draft.backgroundColor && (
                      <button
                        type="button"
                        onClick={() => {
                          updateDraft({ backgroundColor: '' });
                        }}
                        className="text-[11px] text-amber-400 hover:underline"
                      >
                        استعادة الافتراضي
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={draft.backgroundColor || '#0f172a'}
                      onChange={(e) => updateDraft({ backgroundColor: e.target.value })}
                      className="w-9 h-8 rounded border border-slate-700 bg-slate-950 cursor-pointer"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      placeholder="#0f172a"
                      value={draft.backgroundColor || ''}
                      onChange={(e) => updateDraft({ backgroundColor: e.target.value })}
                      className="flex-1 px-3 py-1.5 bg-slate-950 border border-slate-700 text-slate-200 font-mono-num rounded-lg"
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <label className="block font-bold text-slate-300">صورة الغلاف الرئيسية</label>
                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingCover(true);
                    }}
                    onDragLeave={() => setIsDraggingCover(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingCover(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) void uploadCoverFile(file);
                    }}
                    className={`w-full py-4 px-3 rounded-xl border-2 border-dashed cursor-pointer flex flex-col items-center justify-center gap-1.5 transition-colors text-center ${
                      isDraggingCover
                        ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                        : 'border-slate-700 bg-slate-950 hover:border-amber-500 text-slate-200'
                    }`}
                  >
                    {uploadingCover ? (
                      <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                    ) : (
                      <Upload className="w-4 h-4 text-amber-400" />
                    )}
                    <span className="font-bold text-[11px]">
                      {uploadingCover
                        ? 'جاري رفع صورة الغلاف...'
                        : 'اسحب وأفلت صورة الغلاف هنا أو اضغط للاختيار'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingCover}
                      onChange={handleUploadCover}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={draft.coverImage}
                    onChange={(e) => updateDraft({ coverImage: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 text-slate-300 font-mono-num rounded-lg"
                  />
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    {COVER_PRESETS.slice(0, 6).map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => {
                          updateDraft({ coverImage: preset.url });
                          onNotify('تم تحديث صورة الغلاف في المعاينة الحية.');
                        }}
                        className={`relative rounded-lg overflow-hidden border-2 h-14 ${
                          draft.coverImage === preset.url ? 'border-amber-500' : 'border-slate-800'
                        }`}
                      >
                        <img src={preset.url} alt={preset.label} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: SERVICES QUICK EDITOR */}
            {tab === 'services' && (
              <div className="space-y-4">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                  <p className="font-bold text-amber-400">إضافة خدمة سريعة</p>
                  <input
                    type="text"
                    value={newSrvTitle}
                    onChange={(e) => setNewSrvTitle(e.target.value)}
                    placeholder="اسم الخدمة أو المنتج"
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 text-white rounded-lg"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={0}
                      value={newSrvPrice}
                      onChange={(e) => setNewSrvPrice(Number(e.target.value) || 0)}
                      placeholder="السعر ₺"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 text-amber-400 font-mono-num rounded-lg"
                    />
                    <input
                      type="number"
                      min={0}
                      value={newSrvDuration}
                      onChange={(e) => setNewSrvDuration(Number(e.target.value) || 0)}
                      placeholder="المدة (دقيقة)"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 text-white font-mono-num rounded-lg"
                    />
                  </div>
                  <input
                    type="text"
                    value={newSrvDesc}
                    onChange={(e) => setNewSrvDesc(e.target.value)}
                    placeholder="وصف مختصر..."
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 text-white rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newSrvTitle.trim()) return;
                      const item: ServiceItem = {
                        id: `srv-${Date.now()}`,
                        title: newSrvTitle.trim(),
                        priceTRY: newSrvPrice,
                        priceUSD: 0,
                        duration: newSrvDuration,
                        description: newSrvDesc.trim(),
                        active: true,
                      };
                      updateDraft({ services: [item, ...draft.services] });
                      setNewSrvTitle('');
                      setNewSrvDesc('');
                      onNotify(`تمت إضافة الخدمة «${item.title}» إلى القائمة.`);
                    }}
                    className="w-full py-2 rounded-lg bg-amber-500 text-slate-950 font-extrabold inline-flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة للقائمة</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  <p className="font-bold text-slate-300">الخدمات الحالية ({draft.services.length})</p>
                  {draft.services.map((srv) => (
                    <div
                      key={srv.id}
                      className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={srv.title}
                          onChange={(e) =>
                            updateDraft({
                              services: draft.services.map((s) =>
                                s.id === srv.id ? { ...s, title: e.target.value } : s
                              ),
                            })
                          }
                          className="flex-1 px-2.5 py-1.5 bg-slate-900 border border-slate-700 text-white font-bold rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            updateDraft({
                              services: draft.services.filter((s) => s.id !== srv.id),
                            });
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          min={0}
                          value={srv.priceTRY}
                          onChange={(e) =>
                            updateDraft({
                              services: draft.services.map((s) =>
                                s.id === srv.id ? { ...s, priceTRY: Number(e.target.value) || 0 } : s
                              ),
                            })
                          }
                          className="px-2.5 py-1 bg-slate-900 border border-slate-700 text-amber-400 font-mono-num rounded-lg"
                        />
                        <input
                          type="number"
                          min={0}
                          value={srv.duration}
                          onChange={(e) =>
                            updateDraft({
                              services: draft.services.map((s) =>
                                s.id === srv.id ? { ...s, duration: Number(e.target.value) || 0 } : s
                              ),
                            })
                          }
                          className="px-2.5 py-1 bg-slate-900 border border-slate-700 text-slate-200 font-mono-num rounded-lg"
                        />
                      </div>
                      <input
                        type="text"
                        value={srv.description}
                        onChange={(e) =>
                          updateDraft({
                            services: draft.services.map((s) =>
                              s.id === srv.id ? { ...s, description: e.target.value } : s
                            ),
                          })
                        }
                        className="w-full px-2.5 py-1 bg-slate-900 border border-slate-700 text-slate-300 rounded-lg"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: CONTACT, CHANNELS & SECTIONS */}
            {tab === 'contact' && (
              <div className="space-y-3.5">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    رقم الواتساب فقط (مع رمز الدولة بدون +)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={draft.whatsapp || (draft.phone || '').replace(/[^0-9]/g, '')}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/[^0-9]/g, '');
                      updateDraft({
                        whatsapp: digits,
                        phone: digits ? `+${digits}` : '',
                      });
                    }}
                    placeholder="905320000000"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-emerald-400 font-mono-num rounded-lg"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    يُعتمد رقم الواتساب كوسيلة التواصل الوحيدة في جميع أزرار الموقع دون عرض رقم هاتف منفصل.
                  </p>
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1.5">نظام الحجز المفعّل</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['none', 'whatsapp', 'platform'] as BookingChannel[]).map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => {
                          updateDraft({
                            permissions: { ...draft.permissions, bookingChannel: ch },
                          });
                        }}
                        className={`py-2 px-2 rounded-lg border font-bold text-[11px] ${
                          draft.permissions.bookingChannel === ch
                            ? 'bg-amber-500 text-slate-950 border-amber-500'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        {BOOKING_CHANNEL_META[ch].short}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <p className="font-bold text-slate-300">روابط التواصل</p>
                  <input
                    type="url"
                    dir="ltr"
                    placeholder="Instagram URL"
                    value={draft.socialLinks?.instagram || ''}
                    onChange={(e) =>
                      updateDraft({
                        socialLinks: { ...(draft.socialLinks || {}), instagram: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-slate-200 rounded-lg"
                  />
                  <input
                    type="url"
                    dir="ltr"
                    placeholder="Google Maps URL"
                    value={draft.socialLinks?.maps || ''}
                    onChange={(e) =>
                      updateDraft({
                        socialLinks: { ...(draft.socialLinks || {}), maps: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-slate-200 rounded-lg"
                  />
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <p className="font-bold text-slate-300">إظهار / إخفاء أقسام الموقع</p>
                  {(
                    [
                      ['turkishEnabled', 'تعدد اللغات (AR / TR / EN)'],
                      ['reviewsEnabled', 'قسم آراء وتقييمات العملاء'],
                      ['offersFaqEnabled', 'العروض والأسئلة الشائعة'],
                      ['staffBookingEnabled', 'قسم فريق العمل'],
                      ['menuCatalogEnabled', 'كتالوج المنتجات والأصناف'],
                    ] as const
                  ).map(([field, label]) => (
                    <label
                      key={field}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer"
                    >
                      <span className="text-slate-200 font-semibold">{label}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(draft[field])}
                        onChange={(e) => {
                          updateDraft({ [field]: e.target.checked });
                          onNotify(`${e.target.checked ? 'تم إظهار' : 'تم إخفاء'}: ${label}.`);
                        }}
                        className="accent-amber-500 w-4 h-4"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 5: CUSTOM HTML DESIGN */}
            {tab === 'html' && (
              <div className="space-y-3.5">
                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                  <div>
                    <p className="font-bold text-white">تفعيل عرض تصميم HTML المخصص</p>
                    <p className="text-[11px] text-slate-400">
                      عند التفعيل يُعرض كود HTML المرفق كواجهة رسمية لموقع العميل.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(draft.useCustomHtml)}
                    onChange={(e) => {
                      updateDraft({ useCustomHtml: e.target.checked });
                      onNotify(
                        e.target.checked
                          ? 'تم تفعيل عرض تصميم HTML المخصص.'
                          : 'تم إيقاف وضع HTML المخصص.'
                      );
                    }}
                    className="accent-amber-500 w-4 h-4"
                  />
                </label>

                <div className="space-y-2">
                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingHtmlFile(true);
                    }}
                    onDragLeave={() => setIsDraggingHtmlFile(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingHtmlFile(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) readHtmlUploadFile(file);
                    }}
                    className={`w-full py-3 px-3 rounded-xl border-2 border-dashed cursor-pointer flex items-center justify-center gap-2 transition-colors ${
                      isDraggingHtmlFile
                        ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                        : 'border-slate-700 bg-slate-950 hover:border-amber-500 text-slate-200'
                    }`}
                  >
                    <FileUp className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="font-bold text-[11px]">
                      اسحب وأفلت ملف .html هنا أو اضغط للرفع
                    </span>
                    <input
                      type="file"
                      accept=".html,.htm,text/html"
                      onChange={handleUploadHtmlFile}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={parsingHtml || !draft.customHtml?.trim()}
                    onClick={handleParseCustomHtml}
                    className={`w-full py-2.5 px-3 rounded-lg border font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors ${
                      Boolean(draft.customHtml?.trim()) && designIssues.length === 0
                        ? 'bg-emerald-500/20 border-emerald-500/60 hover:bg-emerald-500/30 text-emerald-300'
                        : 'bg-amber-500/15 border-amber-500/40 hover:bg-amber-500/25 text-amber-300'
                    }`}
                  >
                    {parsingHtml ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>جاري إصلاح وتجهيز الكود...</span>
                      </>
                    ) : Boolean(draft.customHtml?.trim()) && designIssues.length === 0 ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>تم الإصلاح — الكود سليم وجاهز</span>
                      </>
                    ) : (
                      <>
                        <Wrench className="w-3.5 h-3.5" />
                        <span>إصلاح وتجهيز الكود الآن</span>
                      </>
                    )}
                  </button>
                </div>

                {designIssues.length > 0 && (
                  <div className="p-3 rounded-xl bg-rose-950/35 border border-rose-500/40 space-y-2 text-[11px]">
                    <div className="flex items-center gap-1.5 font-extrabold text-rose-300">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>تم اكتشاف ملاحظات في التصميم الأصلي ({designIssues.length})</span>
                    </div>
                    <div className="space-y-1.5 text-slate-300">
                      {designIssues.map((issue) => (
                        <div key={issue.id} className="leading-relaxed">
                          <p
                            className={`font-bold ${
                              issue.severity === 'error' ? 'text-rose-300' : 'text-amber-300'
                            }`}
                          >
                            • {issue.title}
                          </p>
                          <p className="text-[10px] text-slate-400 ps-3">{issue.detail}</p>
                        </div>
                      ))}
                    </div>
                    {hasFakeAuthOrTemplateVars && (
                      <button
                        type="button"
                        onClick={handleStripFakeAuth}
                        className="w-full py-2 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-extrabold inline-flex items-center justify-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>إزالة الدخول الوهمي والأكواد الظاهرة تلقائياً</span>
                      </button>
                    )}
                  </div>
                )}

                {repairFixes.length > 0 && (
                  <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-300 flex items-center justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                      <span>تم تلقائياً: {repairFixes.join(' · ')}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setStatusDialog({
                          tone: 'success',
                          title: 'تقرير الإصلاح والتجهيز',
                          message: 'تمت معالجة التصميم وتجهيزه للعرض والنشر بنجاح.',
                          details: repairFixes,
                        })
                      }
                      className="px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 font-bold text-[10px] shrink-0"
                    >
                      عرض
                    </button>
                  </div>
                )}

                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-amber-400 inline-flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5" />
                      <span>ربط التصميم بإيميل الزبون</span>
                    </span>
                    <span className="text-[10px] text-slate-500">قبل النشر</span>
                  </div>
                  <input
                    type="email"
                    dir="ltr"
                    value={draft.ownerEmail.endsWith('@preview.local') ? '' : draft.ownerEmail}
                    onChange={(e) => updateDraft({ ownerEmail: e.target.value })}
                    placeholder="client@gmail.com"
                    className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 focus:border-amber-500 text-white placeholder:text-slate-500 font-mono-num rounded-lg text-[11px]"
                  />
                </div>

                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setHtmlEditMode('texts')}
                    className={`py-1.5 rounded-md transition-colors ${
                      htmlEditMode === 'texts'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    النصوص ({editableHtmlTexts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setHtmlEditMode('images')}
                    className={`py-1.5 rounded-md transition-colors inline-flex items-center justify-center gap-1 ${
                      htmlEditMode === 'images'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <span>الصور ({htmlImages.length})</span>
                    {brokenImagesCount > 0 && htmlEditMode !== 'images' && (
                      <span className="w-2 h-2 rounded-full bg-rose-500" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setHtmlEditMode('code')}
                    className={`py-1.5 rounded-md transition-colors ${
                      htmlEditMode === 'code'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    الكود
                  </button>
                </div>

                {htmlEditMode === 'images' ? (
                  <div className="space-y-2.5">
                    {htmlImages.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleAutoFillAllHtmlImages(true)}
                        className="w-full py-2 px-3 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-extrabold text-[11px] inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          {brokenImagesCount > 0
                            ? `توليد وإكمال الصور الناقصة تلقائياً (${brokenImagesCount})`
                            : 'توليد وتبديل جميع الصور حسب النشاط تلقائياً'}
                        </span>
                      </button>
                    )}
                    {htmlImages.length === 0 ? (
                      <div className="p-4 rounded-xl bg-slate-950 border border-dashed border-slate-700 text-center text-slate-400 text-[11px]">
                        لا توجد وسوم &lt;img&gt; داخل هذا التصميم حالياً.
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-[380px] overflow-y-auto pe-1">
                        {htmlImages.map((img) => {
                          const isIssue = img.status !== 'ok';
                          const isDraggingThis = draggingImgSlotIdx === img.index;
                          return (
                            <div
                              key={`${img.index}-${img.alt}`}
                              onDragOver={(e) => {
                                e.preventDefault();
                                setDraggingImgSlotIdx(img.index);
                              }}
                              onDragLeave={() => setDraggingImgSlotIdx(null)}
                              onDrop={(e) => {
                                e.preventDefault();
                                setDraggingImgSlotIdx(null);
                                const file = e.dataTransfer.files?.[0];
                                if (file) void uploadHtmlSlotFile(img.index, file);
                              }}
                              className={`p-2.5 rounded-lg border-2 space-y-2 transition-colors ${
                                isDraggingThis
                                  ? 'bg-amber-500/15 border-dashed border-amber-400'
                                  : isIssue
                                  ? 'bg-rose-950/20 border-rose-500/40'
                                  : 'bg-slate-950 border-slate-800'
                              }`}
                            >
                              {isDraggingThis && (
                                <p className="text-[10px] font-extrabold text-amber-300 text-center">
                                  أفلت الصورة هنا لاستبدالها فوراً
                                </p>
                              )}
                              <div className="flex items-center gap-2.5">
                                <div className="w-12 h-12 rounded-md overflow-hidden bg-slate-900 border border-slate-700 shrink-0 flex items-center justify-center">
                                  {img.src ? (
                                    <img
                                      src={resolveStockPreviewSrc(img.src)}
                                      alt={img.alt || `صورة ${img.index + 1}`}
                                      loading="lazy"
                                      decoding="async"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <ImageIcon className="w-4 h-4 text-slate-500" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="font-bold text-slate-200 truncate text-[11px]">
                                    {img.alt || `صورة رقم ${img.index + 1}`}
                                  </p>
                                  <p
                                    className={`text-[10px] font-bold ${
                                      isIssue ? 'text-rose-400' : 'text-emerald-400'
                                    }`}
                                  >
                                    {img.status === 'broken_or_missing'
                                      ? 'ناقصة أو رابط محلي — ارفع بديلة أو ولّد تلقائياً'
                                      : img.status === 'placeholder'
                                      ? 'صورة مؤقتة — استبدلها بصورة حقيقية'
                                      : 'مربوطة وجاهزة'}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleAutoGenerateSlotImage(img.index, img.alt)}
                                    title="توليد صورة مطابقة للنشاط تلقائياً"
                                    className="px-2 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-amber-500/40 text-amber-300 font-bold text-[10px] inline-flex items-center gap-1"
                                  >
                                    <Sparkles className="w-3 h-3" />
                                    <span>تلقائي</span>
                                  </button>
                                  <label className="px-2.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[10px] cursor-pointer inline-flex items-center gap-1">
                                    {uploadingHtmlImgIdx === img.index ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Upload className="w-3 h-3" />
                                    )}
                                    <span>رفع</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      disabled={uploadingHtmlImgIdx !== null}
                                      onChange={(e) => void handleUploadHtmlSlotImage(img.index, e)}
                                      className="hidden"
                                    />
                                  </label>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="url"
                                  dir="ltr"
                                  placeholder="أو الصق رابط صورة https://..."
                                  value={draftImgUrls[img.index] ?? ''}
                                  onChange={(e) =>
                                    setDraftImgUrls((prev) => ({
                                      ...prev,
                                      [img.index]: e.target.value,
                                    }))
                                  }
                                  className="flex-1 px-2.5 py-1 bg-slate-900 border border-slate-700 text-slate-200 rounded-md text-[10px]"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleApplyHtmlImageUrl(img.index)}
                                  className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-white font-bold text-[10px]"
                                >
                                  ربط
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : htmlEditMode === 'texts' ? (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={htmlTextSearch}
                      onChange={(e) => setHtmlTextSearch(e.target.value)}
                      placeholder="ابحث عن أي نص داخل التصميم لتعديله..."
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 text-white placeholder:text-slate-500 rounded-lg text-[11px]"
                    />
                    {!draft.customHtml?.trim() ? (
                      <div className="p-4 rounded-xl bg-slate-950 border border-dashed border-slate-700 text-center text-slate-400 text-[11px]">
                        لا يوجد كود HTML مرفق حالياً. ارفع ملف HTML أو انتقل إلى «تعديل الكود الخام» للصق الكود.
                      </div>
                    ) : filteredHtmlTexts.length === 0 ? (
                      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center text-slate-400 text-[11px]">
                        لا توجد نصوص مطابقة للبحث.
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-[420px] overflow-y-auto pe-1">
                        {filteredHtmlTexts.map((item) => (
                          <div
                            key={`${item.index}-${item.tag}`}
                            className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5"
                          >
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="font-bold text-amber-400">{item.label}</span>
                              <span className="font-mono text-slate-500" dir="ltr">
                                &lt;{item.tag.toLowerCase()}&gt;
                              </span>
                            </div>
                            {item.text.length > 65 ? (
                              <textarea
                                rows={2}
                                defaultValue={item.text}
                                key={`${item.index}-${item.text}`}
                                onBlur={(e) => {
                                  const nextVal = e.target.value.trim();
                                  if (nextVal && nextVal !== item.text) {
                                    const updatedHtml = updateEditableHtmlText(
                                      draft.customHtml || '',
                                      item.index,
                                      nextVal
                                    );
                                    updateDraft({ customHtml: updatedHtml, useCustomHtml: true });
                                  }
                                }}
                                className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 focus:border-amber-500 text-white rounded-md text-[11px] leading-relaxed"
                              />
                            ) : (
                              <input
                                type="text"
                                defaultValue={item.text}
                                key={`${item.index}-${item.text}`}
                                onBlur={(e) => {
                                  const nextVal = e.target.value.trim();
                                  if (nextVal && nextVal !== item.text) {
                                    const updatedHtml = updateEditableHtmlText(
                                      draft.customHtml || '',
                                      item.index,
                                      nextVal
                                    );
                                    updateDraft({ customHtml: updatedHtml, useCustomHtml: true });
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    (e.target as HTMLInputElement).blur();
                                  }
                                }}
                                className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 focus:border-amber-500 text-white rounded-md text-[11px]"
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    <p className="text-[10px] text-slate-400">
                      عدّل أي نص واضغط Enter لتحديث المعاينة الحية، ثم اضغط «حفظ» لتثبيت التصميم.
                    </p>
                  </div>
                ) : (
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">
                      كود HTML / CSS الكامل للصفحة
                    </label>
                    <textarea
                      rows={12}
                      dir="ltr"
                      value={draft.customHtml || ''}
                      onChange={(e) => updateDraft({ customHtml: e.target.value.slice(0, 380000) })}
                      placeholder="<!DOCTYPE html><html dir='rtl'>...</html>"
                      className="w-full p-3 bg-slate-950 border border-slate-700 text-emerald-300 font-mono text-[11px] rounded-lg leading-relaxed"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      تظهر التعديلات فوراً في الشاشة الحية المقابلة داخل إطار معزول وآمن.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* TAB 6: INTERACTIVE AI VISUAL EDITOR ("يحرر") */}
            {tab === 'ai_edit' && (
              <div
                data-ai-paste-zone="1"
                onPaste={handleAiPasteImage}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingAiImg(true);
                }}
                onDragLeave={() => setIsDraggingAiImg(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingAiImg(false);
                  const file = Array.from(e.dataTransfer.files || []).find(
                    (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name || '')
                  );
                  if (file) void handleAttachAiImage(file);
                }}
                className={`space-y-3 rounded-xl transition-colors ${
                  isDraggingAiImg ? 'ring-2 ring-amber-400 bg-amber-500/5 p-1' : ''
                }`}
              >
                {/* Toggle Click-to-Select directly on Live Screen */}
                <button
                  type="button"
                  onClick={() => {
                    const next = !pickMode;
                    setPickMode(next);
                    onNotify(
                      next
                        ? 'انقر الآن على أي زر أو نص أو صورة في الشاشة الحية المقابلة لتحديدها.'
                        : 'تم إيقاف وضع التحديد — يمكنك تصفح الشاشة بشكل طبيعي.'
                    );
                  }}
                  className={`w-full py-2.5 px-3 rounded-xl border font-extrabold text-[11px] flex items-center justify-between gap-2 transition-all ${
                    pickMode
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-slate-950 border-amber-500/40 hover:border-amber-400 text-amber-300'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <MousePointerClick className="w-4 h-4 shrink-0" />
                    <span>
                      {pickMode
                        ? 'وضع التحديد مفعّل — انقر على أي عنصر في الشاشة الحية'
                        : 'تفعيل التحديد بالنقر على الشاشة الحية'}
                    </span>
                  </span>
                  <span className="text-[10px] underline shrink-0">
                    {pickMode ? 'إيقاف' : 'تفعيل'}
                  </span>
                </button>

                {/* Live-Selected Element Inspector Card */}
                {selectedLiveElement ? (
                  <div className="p-3 rounded-xl bg-slate-950 border border-emerald-500/60 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <p className="text-[11px] font-extrabold text-emerald-300 flex items-center gap-1.5">
                          <Crosshair className="w-3.5 h-3.5 shrink-0" />
                          <span>أنت تحدد الآن:</span>
                        </p>
                        <p className="text-xs font-extrabold text-white leading-snug">
                          {selectedLiveElement.humanTitle || selectedLiveElement.label}
                        </p>
                        {selectedLiveElement.locationLabel && (
                          <p className="text-[10px] font-bold text-amber-300/90">
                            الموقع: {selectedLiveElement.locationLabel}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {selectedLiveElement.hasParent && draft.useCustomHtml && (
                          <button
                            type="button"
                            onClick={() =>
                              customPreviewIframeRef.current?.contentWindow?.postMessage(
                                { type: '__editor_select_parent' },
                                '*'
                              )
                            }
                            title="تحديد الحاوية الأب الأكبر"
                            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-amber-300"
                          >
                            الأكبر ↑
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedLiveElement(null);
                            setQuickEditElementText('');
                          }}
                          title="إلغاء التحديد"
                          className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {selectedLiveElement.src && (
                      <div className="flex items-center gap-2">
                        <img
                          src={resolveStockPreviewSrc(selectedLiveElement.src)}
                          alt="الصورة المحددة"
                          loading="lazy"
                          decoding="async"
                          className="w-12 h-12 rounded-lg object-cover border border-slate-700 shrink-0"
                        />
                        {draft.useCustomHtml && (
                          <label className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[10px] cursor-pointer inline-flex items-center gap-1">
                            <Upload className="w-3 h-3" />
                            <span>استبدال هذه الصورة</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) void handleInstantSwapSelectedImage(file);
                                e.target.value = '';
                              }}
                              className="hidden"
                            />
                          </label>
                        )}
                      </div>
                    )}

                    {/* Instant 1-Click Direct Edits for Custom HTML */}
                    {draft.useCustomHtml ? (
                      <div className="space-y-2.5 pt-1 border-t border-slate-800">
                        {selectedLiveElement.tag !== 'img' && (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={quickEditElementText}
                              onChange={(e) => setQuickEditElementText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleInstantSaveSelectedText();
                                }
                              }}
                              placeholder="تعديل نص العنصر المحدد فوراً..."
                              className="flex-1 px-2.5 py-1.5 bg-slate-900 border border-slate-700 focus:border-emerald-400 text-white rounded-lg text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={handleInstantSaveSelectedText}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[10px] shrink-0"
                            >
                              تطبيق
                            </button>
                          </div>
                        )}

                        {/* Instant Font Size, Alignment & Colors Studio */}
                        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2.5">
                          {/* Row 1: Font Size A- / A+ & Bold & Alignment */}
                          <div className="flex items-center justify-between gap-1.5 flex-wrap">
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] font-bold text-slate-300 ms-1 inline-flex items-center gap-1">
                                <Type className="w-3 h-3 text-amber-400" />
                                <span>الخط:</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => handleStepSelectedFontSize(-2)}
                                title="تصغير الخط"
                                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-extrabold text-[10px] inline-flex items-center gap-0.5"
                              >
                                <Minus className="w-3 h-3" />
                                <span>تصغير</span>
                              </button>
                              <span className="px-1.5 py-1 rounded bg-slate-950 border border-slate-700 text-amber-300 font-mono-num text-[10px] font-bold min-w-[38px] text-center">
                                {selectedLiveElement.computedFontSize || 16}px
                              </span>
                              <button
                                type="button"
                                onClick={() => handleStepSelectedFontSize(2)}
                                title="تكبير الخط"
                                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-extrabold text-[10px] inline-flex items-center gap-0.5"
                              >
                                <Plus className="w-3 h-3" />
                                <span>تكبير</span>
                              </button>
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                title="خط عريض"
                                onClick={() =>
                                  handleInstantStyleSelected('font-weight: 800 !important;', undefined, 'تم تفعيل الخط العريض.')
                                }
                                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
                              >
                                <Bold className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                title="محاذاة لليمين"
                                onClick={() =>
                                  handleInstantStyleSelected('text-align: right !important;', undefined, 'محاذاة لليمين.')
                                }
                                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
                              >
                                <AlignRight className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                title="توسيط"
                                onClick={() =>
                                  handleInstantStyleSelected('text-align: center !important;', undefined, 'تم التوسيط.')
                                }
                                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
                              >
                                <AlignCenter className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                title="محاذاة لليسار"
                                onClick={() =>
                                  handleInstantStyleSelected('text-align: left !important;', undefined, 'محاذاة لليسار.')
                                }
                                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
                              >
                                <AlignLeft className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          {/* Row 2: Text / Icon Color */}
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-[10px] font-bold text-slate-300">لون النص / الأيقونة:</span>
                            <div className="flex items-center gap-1 flex-wrap">
                              {['#ffffff', '#f59e0b', '#10b981', '#38bdf8', '#f43f5e', '#0f172a'].map((c) => (
                                <button
                                  key={`fg-${c}`}
                                  type="button"
                                  onClick={() =>
                                    handleInstantStyleSelected(
                                      `color: ${c} !important;`,
                                      { computedColor: c },
                                      'تم تغيير لون النص والأيقونة.'
                                    )
                                  }
                                  style={{ backgroundColor: c }}
                                  title={c}
                                  className={`w-5 h-5 rounded-md border transition-transform hover:scale-110 ${
                                    selectedLiveElement.computedColor?.toLowerCase() === c
                                      ? 'border-white ring-2 ring-amber-400'
                                      : 'border-slate-600'
                                  }`}
                                />
                              ))}
                              <label
                                title="اختر أي لون مخصص للنص"
                                className="w-6 h-5 rounded-md border border-slate-600 bg-slate-800 cursor-pointer overflow-hidden flex items-center justify-center"
                              >
                                <input
                                  type="color"
                                  value={selectedLiveElement.computedColor || '#ffffff'}
                                  onChange={(e) =>
                                    handleInstantStyleSelected(
                                      `color: ${e.target.value} !important;`,
                                      { computedColor: e.target.value },
                                      'تم تطبيق لون النص المختار.'
                                    )
                                  }
                                  className="w-8 h-8 cursor-pointer border-0 bg-transparent p-0"
                                />
                              </label>
                            </div>
                          </div>

                          {/* Row 3: Background Color */}
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-[10px] font-bold text-slate-300">لون الخلفية:</span>
                            <div className="flex items-center gap-1 flex-wrap">
                              <button
                                type="button"
                                onClick={() =>
                                  handleInstantStyleSelected(
                                    'background-color: transparent !important; background-image: none !important;',
                                    { computedBgColor: '' },
                                    'تم جعل الخلفية شفافة.'
                                  )
                                }
                                className="px-1.5 h-5 rounded-md border border-slate-600 bg-slate-950 text-[9px] font-bold text-slate-300 hover:border-amber-400"
                              >
                                شفاف
                              </button>
                              {['#020617', '#0f172a', '#1e293b', '#f59e0b', '#10b981', '#ffffff'].map((bg) => (
                                <button
                                  key={`bg-${bg}`}
                                  type="button"
                                  onClick={() =>
                                    handleInstantStyleSelected(
                                      `background-color: ${bg} !important; background-image: none !important;`,
                                      { computedBgColor: bg },
                                      'تم تغيير لون الخلفية.'
                                    )
                                  }
                                  style={{ backgroundColor: bg }}
                                  title={bg}
                                  className={`w-5 h-5 rounded-md border transition-transform hover:scale-110 ${
                                    selectedLiveElement.computedBgColor?.toLowerCase() === bg
                                      ? 'border-white ring-2 ring-amber-400'
                                      : 'border-slate-600'
                                  }`}
                                />
                              ))}
                              <label
                                title="اختر أي لون خلفية مخصص"
                                className="w-6 h-5 rounded-md border border-slate-600 bg-slate-800 cursor-pointer overflow-hidden flex items-center justify-center"
                              >
                                <input
                                  type="color"
                                  value={selectedLiveElement.computedBgColor || '#0f172a'}
                                  onChange={(e) =>
                                    handleInstantStyleSelected(
                                      `background-color: ${e.target.value} !important; background-image: none !important;`,
                                      { computedBgColor: e.target.value },
                                      'تم تطبيق لون الخلفية المختار.'
                                    )
                                  }
                                  className="w-8 h-8 cursor-pointer border-0 bg-transparent p-0"
                                />
                              </label>
                            </div>
                          </div>

                          {/* Row 4: Border Color, Corner Radius & Padding/Reset */}
                          <div className="flex items-center justify-between gap-1.5 flex-wrap pt-1 border-t border-slate-800/80">
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] font-bold text-slate-400">الحواف:</span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleInstantStyleSelected('border-radius: 0px !important;', undefined, 'حواف مربعة.')
                                }
                                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] font-bold text-slate-200"
                              >
                                مربع
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleInstantStyleSelected('border-radius: 12px !important;', undefined, 'حواف ناعمة.')
                                }
                                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] font-bold text-slate-200"
                              >
                                ناعم
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleInstantStyleSelected('border-radius: 9999px !important;', undefined, 'حواف دائرية.')
                                }
                                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] font-bold text-slate-200"
                              >
                                دائري
                              </button>
                            </div>

                            <div className="flex items-center gap-1">
                              <span className="text-[10px] font-bold text-slate-400">إطار:</span>
                              <label
                                title="لون الإطار"
                                className="w-5 h-5 rounded border border-slate-600 bg-slate-800 cursor-pointer overflow-hidden inline-flex items-center justify-center"
                              >
                                <input
                                  type="color"
                                  defaultValue="#f59e0b"
                                  onChange={(e) =>
                                    handleInstantStyleSelected(
                                      `border: 1.5px solid ${e.target.value} !important;`,
                                      undefined,
                                      'تم تطبيق لون الإطار.'
                                    )
                                  }
                                  className="w-7 h-7 cursor-pointer border-0 bg-transparent p-0"
                                />
                              </label>
                              <button
                                type="button"
                                title="إزالة الإطار"
                                onClick={() =>
                                  handleInstantStyleSelected('border: none !important;', undefined, 'تم إزالة الإطار.')
                                }
                                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] font-bold text-slate-300"
                              >
                                بلا
                              </button>
                              <button
                                type="button"
                                title="إرجاع الشكل الأصلي لهذا العنصر"
                                onClick={() =>
                                  handleInstantStyleSelected('__reset__', undefined, 'تم إرجاع التنسيق الأصلي للعنصر.')
                                }
                                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] font-bold text-amber-300 inline-flex items-center gap-0.5"
                              >
                                <RotateCcw className="w-2.5 h-2.5" />
                                <span>أصلي</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleInstantDeleteSelected}
                            className="flex-1 py-1.5 px-2.5 rounded-lg bg-rose-600/90 hover:bg-rose-500 text-white font-extrabold text-[10px] inline-flex items-center justify-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>حذف العنصر المحدد فوراً</span>
                          </button>
                          {!selectedLiveElement.src && (
                            <label className="py-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-bold text-[10px] cursor-pointer inline-flex items-center gap-1">
                              <ImageIcon className="w-3 h-3" />
                              <span>إضافة صورة له</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) void handleInstantSwapSelectedImage(file);
                                  e.target.value = '';
                                }}
                                className="hidden"
                              />
                            </label>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="pt-1 border-t border-slate-800 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-400">لتعديل ألوان القالب الجاهز بالكامل:</span>
                        <button
                          type="button"
                          onClick={() => setTab('design')}
                          className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-[10px] font-bold"
                        >
                          فتح ألوان التصميم ←
                        </button>
                      </div>
                    )}
                    <p className="text-[10px] text-emerald-400/90">
                      أقرأ الآن: «{selectedLiveElement.humanTitle || selectedLiveElement.label}» — استخدم الأزرار أعلاه أو اكتب أي طلب بالأسفل.
                    </p>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-400 leading-relaxed">
                    يمكنك <strong className="text-amber-300">لصق أي صورة مباشرة بـ Ctrl+V</strong> أو تفعيل التحديد والنقر على أي عنصر في الشاشة الحية لتغيير حجم خطه وألوانه أو حذفه فوراً.
                  </div>
                )}

                {/* Global Page Colors Quick Control */}
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-amber-300 inline-flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5" />
                      <span>ألوان الستايل العام للصفحة</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab('design')}
                      className="text-[10px] font-bold text-slate-400 hover:text-amber-300"
                    >
                      كل خيارات التصميم ←
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800">
                      <span className="text-[10px] font-bold text-slate-300">اللون الرئيسي:</span>
                      <div className="flex items-center gap-1">
                        {['#f59e0b', '#10b981', '#38bdf8'].map((acc) => (
                          <button
                            key={`gacc-${acc}`}
                            type="button"
                            onClick={() => handleApplyGlobalPaletteToHtml({ accent: acc })}
                            style={{ backgroundColor: acc }}
                            className="w-4 h-4 rounded-full border border-white/30"
                          />
                        ))}
                        <input
                          type="color"
                          value={draft.accentColor || '#f59e0b'}
                          onChange={(e) => handleApplyGlobalPaletteToHtml({ accent: e.target.value })}
                          title="تغيير اللون الرئيسي للموقع"
                          className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800">
                      <span className="text-[10px] font-bold text-slate-300">خلفية الصفحة:</span>
                      <div className="flex items-center gap-1">
                        {['#020617', '#0f172a', '#ffffff'].map((gbg) => (
                          <button
                            key={`gbg-${gbg}`}
                            type="button"
                            onClick={() => handleApplyGlobalPaletteToHtml({ bg: gbg })}
                            style={{ backgroundColor: gbg }}
                            className="w-4 h-4 rounded-full border border-slate-500"
                          />
                        ))}
                        <input
                          type="color"
                          value={draft.backgroundColor || '#020617'}
                          onChange={(e) => handleApplyGlobalPaletteToHtml({ bg: e.target.value })}
                          title="تغيير لون خلفية الصفحة"
                          className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quick context-aware commands */}
                <div className="flex flex-wrap gap-1.5">
                  {(selectedLiveElement
                    ? [
                        'احذف هذا العنصر المحدد',
                        'غيّر لون هذا العنصر للذهبي',
                        'اجعل هذا العنصر للتواصل عبر واتساب',
                        'اجعل النص أكثر وضوحاً وأناقة',
                      ]
                    : [
                        'أزل رقم الهاتف وأبقِ الواتساب فقط',
                        'أكمل الصور الناقصة بصور احترافية',
                        'احذف أي تسجيل دخول أو أزرار إدارية',
                        'أضف قسماً مميزاً للعروض الخاصة',
                      ]
                  ).map((cmd) => (
                    <button
                      key={cmd}
                      type="button"
                      disabled={aiRunningEdit}
                      onClick={() => void handleRunAiHtmlEdit(cmd)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[10px] font-bold transition-colors disabled:opacity-50"
                    >
                      + {cmd}
                    </button>
                  ))}
                </div>

                {/* Conversation history */}
                {aiChatHistory.length > 0 && (
                  <div className="space-y-2 max-h-44 overflow-y-auto p-2 rounded-xl bg-slate-950 border border-slate-800">
                    {aiChatHistory.map((m) => (
                      <div
                        key={m.id}
                        className={`p-2.5 rounded-lg text-[11px] leading-relaxed ${
                          m.role === 'user'
                            ? 'bg-amber-500/15 border border-amber-500/30 text-amber-100'
                            : 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-200'
                        }`}
                      >
                        {m.image && (
                          <img
                            src={resolveStockPreviewSrc(m.image)}
                            alt="مرفق"
                            loading="lazy"
                            decoding="async"
                            className="w-24 h-16 object-cover rounded mb-1.5 border border-white/10"
                          />
                        )}
                        <p>{m.text}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Animated Progress Bar while editing */}
                {aiRunningEdit && (
                  <div className="p-3 rounded-xl bg-slate-950 border border-amber-500/40 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-extrabold">
                      <span className="text-amber-300 inline-flex items-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{aiStatusStep || 'جارٍ تنفيذ التعديل...'}</span>
                      </span>
                      <span className="font-mono-num text-amber-400">{aiProgress}%</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400 transition-all duration-300"
                        style={{ width: `${Math.max(8, aiProgress)}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Image attachment box (paste Ctrl+V, drag/drop, or click) */}
                <div className="space-y-2">
                  {aiAttachedPreview && (
                    <div className="relative p-2 rounded-xl bg-slate-950 border border-emerald-500/50 flex items-center gap-2.5">
                      <img
                        src={resolveStockPreviewSrc(aiAttachedPreview)}
                        alt="الصورة المرفقة"
                        loading="lazy"
                        decoding="async"
                        className="w-14 h-14 rounded-lg object-cover border border-slate-700 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-emerald-300 text-[11px]">تم لصق/إرفاق الصورة بنجاح</p>
                        <p className="text-[10px] text-slate-400">
                          اكتب طلبك أو اضغط «تنفيذ التعديل في المحرر».
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAiAttachedPreview('');
                          setAiAttachedDataUrl('');
                          setAiUploadedAssetUrl('');
                        }}
                        className="p-1 rounded text-rose-400 hover:bg-slate-800"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <textarea
                    rows={3}
                    value={aiPrompt}
                    onPaste={handleAiPasteImage}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        if (!aiRunningEdit && (aiPrompt.trim() || aiAttachedPreview)) {
                          void handleRunAiHtmlEdit();
                        }
                      }
                    }}
                    placeholder={
                      selectedLiveElement
                        ? `اكتب التعديل المطلوب على «${selectedLiveElement.humanTitle || selectedLiveElement.label}» (أو الصق صورة بـ Ctrl+V)...`
                        : 'اكتب طلبك أو الصق لقطة شاشة بـ Ctrl+V (مثلاً: احذف هذا، غيّر اللون، أضف صورة)...'
                    }
                    className="w-full p-3 bg-slate-950 border border-slate-700 focus:border-amber-500 text-white rounded-xl text-xs leading-relaxed"
                  />

                  <div className="flex items-center gap-2">
                    <label className="px-3 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-[11px] cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                      <Paperclip className="w-3.5 h-3.5 text-amber-400" />
                      <span>إرفاق صورة</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleAttachAiImage(file);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={aiRunningEdit || (!aiPrompt.trim() && !aiAttachedPreview)}
                      onClick={() => void handleRunAiHtmlEdit()}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 disabled:opacity-50 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-1.5"
                    >
                      {aiRunningEdit ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>جارٍ التنفيذ ({aiProgress}%)...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>تنفيذ التعديل في المحرر</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 7: CLIENT ACCOUNT & EMAIL RECOVERY */}
            {tab === 'account' && (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                  <div className="flex items-center gap-2 text-amber-400 font-extrabold">
                    <Mail className="w-4 h-4" />
                    <span>تغيير أو استعادة بريد الدخول للعميل</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    إذا فقد العميل بريده القديم أو أردت تسليم الموقع لبريد جديد، عدّل الإيميل هنا وسيتمكن العميل من الدخول مباشرة بحساب Google الجديد لإدارة موقعه.
                  </p>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">
                      البريد الإلكتروني الحالي / الجديد للمالك
                    </label>
                    <input
                      type="email"
                      dir="ltr"
                      value={draft.ownerEmail}
                      onChange={(e) => updateDraft({ ownerEmail: e.target.value })}
                      placeholder="client@gmail.com"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 text-white font-mono-num rounded-lg"
                    />
                  </div>
                  <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-900 border border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resetOwnerUid}
                      onChange={(e) => {
                        setResetOwnerUid(e.target.checked);
                        onNotify(
                          e.target.checked
                            ? 'تم تفعيل فك الارتباط التلقائي بالحساب القديم.'
                            : 'تم إلغاء فك الارتباط بالحساب القديم.'
                        );
                      }}
                      className="accent-amber-500 mt-0.5"
                    />
                    <span className="text-[11px] text-slate-300 leading-relaxed">
                      فك الارتباط بالحساب القديم فور تغيير الإيميل ليتم ربط الموقع تلقائياً بحساب Google الجديد عند أول تسجيل دخول.
                    </span>
                  </label>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-2 text-slate-200 font-bold">
                    <Globe className="w-4 h-4 text-amber-400" />
                    <span>مشاركة بيانات الدخول مع العميل</span>
                  </div>
                  <button
                    type="button"
                    onClick={copyClientAccessInfo}
                    className="w-full py-2.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold inline-flex items-center justify-center gap-2"
                  >
                    {copiedLogin ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-400" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 text-amber-400" />
                        <span>نسخ رسالة بيانات الدخول والرابط</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Left Live Visual Preview Pane */}
        <section
          ref={previewPaneRef}
          className="flex-1 bg-slate-950 overflow-hidden p-3 flex justify-center items-center min-h-0"
        >
          {viewport === 'mobile' ? (() => {
            // True 420x850 flagship viewport (between Galaxy S22 Ultra & iPhone 17 Pro Max),
            // scaled proportionally so the entire phone sits comfortably inside the editor window.
            const PHONE_W = 420;
            const PHONE_H = 850;
            const FRAME_PAD = 9;
            const NOTCH_H = 26;
            const OUTER_W = PHONE_W + FRAME_PAD * 2;
            const OUTER_H = PHONE_H + FRAME_PAD * 2 + NOTCH_H;
            const mobileScale = Math.max(
              0.42,
              Math.min(
                0.76,
                (previewPaneSize.height - 28) / OUTER_H,
                (previewPaneSize.width - 28) / OUTER_W
              )
            );
            return (
              <div
                dir="ltr"
                style={{
                  width: `${Math.round(OUTER_W * mobileScale)}px`,
                  height: `${Math.round(OUTER_H * mobileScale)}px`,
                }}
                className="relative shrink-0"
              >
                <div
                  style={{
                    width: `${OUTER_W}px`,
                    height: `${OUTER_H}px`,
                    transform: `scale(${mobileScale})`,
                    transformOrigin: 'top left',
                    padding: `${FRAME_PAD}px`,
                  }}
                  className="relative flex flex-col rounded-[44px] bg-gradient-to-b from-slate-700 via-slate-900 to-slate-950 border border-slate-500/60 shadow-[0_28px_70px_-16px_rgba(0,0,0,0.92),0_0_0_1px_rgba(255,255,255,0.08)_inset]"
                >
                  <div className="hidden sm:block absolute -right-[3px] top-28 w-[3px] h-16 rounded-r bg-slate-600" />
                  <div className="hidden sm:block absolute -left-[3px] top-24 w-[3px] h-9 rounded-l bg-slate-600" />
                  <div className="hidden sm:block absolute -left-[3px] top-36 w-[3px] h-14 rounded-l bg-slate-600" />
                  <div
                    dir="rtl"
                    className="relative flex-1 min-h-0 flex flex-col rounded-[35px] overflow-hidden border border-black/90 bg-slate-950 [transform:translateZ(0)]"
                  >
                    <div
                      aria-hidden="true"
                      style={{ height: `${NOTCH_H}px` }}
                      className="pointer-events-none relative z-30 shrink-0 bg-black flex items-center justify-center"
                    >
                      <div className="h-[17px] w-[96px] rounded-full bg-slate-950 border border-white/10 flex items-center justify-center gap-2">
                        <span className="w-7 h-[3px] rounded-full bg-slate-800/90" />
                        <span className="w-2 h-2 rounded-full bg-slate-900 border border-slate-700/80 flex items-center justify-center">
                          <span className="w-1 h-1 rounded-full bg-sky-400/50" />
                        </span>
                      </div>
                    </div>
                    {draft.useCustomHtml && draft.customHtml?.trim() ? (
                      <iframe
                        ref={customPreviewIframeRef}
                        key={`mobile-preview-${stockCacheVersion}`}
                        title={`Preview ${draft.name}`}
                        srcDoc={interactivePreviewHtml}
                        onLoad={() =>
                          customPreviewIframeRef.current?.contentWindow?.postMessage(
                            {
                              type: '__editor_sync_picker',
                              pickMode,
                              selectedTargetId: selectedLiveElement?.targetId ?? null,
                            },
                            '*'
                          )
                        }
                        sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
                        className="w-full flex-1 min-h-0 border-0 bg-slate-950 block"
                      />
                    ) : (
                      <PreviewViewportIframe
                        title={`Preview ${draft.name}`}
                        pickMode={pickMode}
                        onSelectElement={handleSelectLiveElement}
                        className="w-full flex-1 min-h-0 border-0 bg-slate-950 block"
                      >
                        <CustomerBookingPage
                          slug={draft.slug}
                          state={state}
                          previewTenant={draft}
                          isPreview
                          onUpdateState={() => {}}
                          onRecordVisit={() => {}}
                        />
                      </PreviewViewportIframe>
                    )}
                  </div>
                </div>
              </div>
            );
          })() : viewport === 'tablet' ? (() => {
            // True 1120x740 landscape iPad viewport scaled cleanly to fit inside the editor pane
            const TAB_W = 1120;
            const TAB_H = 740;
            const TAB_PAD = 12;
            const OUTER_W = TAB_W + TAB_PAD * 2;
            const OUTER_H = TAB_H + TAB_PAD * 2;
            const tabletScale = Math.max(
              0.35,
              Math.min(
                1,
                (previewPaneSize.width - 24) / OUTER_W,
                (previewPaneSize.height - 24) / OUTER_H
              )
            );
            return (
              <div
                dir="ltr"
                style={{
                  width: `${Math.round(OUTER_W * tabletScale)}px`,
                  height: `${Math.round(OUTER_H * tabletScale)}px`,
                }}
                className="relative shrink-0"
              >
                <div
                  style={{
                    width: `${OUTER_W}px`,
                    height: `${OUTER_H}px`,
                    transform: `scale(${tabletScale})`,
                    transformOrigin: 'top left',
                    padding: `${TAB_PAD}px`,
                  }}
                  className="relative flex flex-col rounded-[30px] bg-gradient-to-b from-slate-700 via-slate-900 to-slate-950 border border-slate-500/60 shadow-[0_28px_70px_-16px_rgba(0,0,0,0.9)]"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-slate-800 border border-slate-600 flex items-center justify-center"
                  >
                    <span className="w-1 h-1 rounded-full bg-sky-400/50" />
                  </div>
                  <div
                    dir="rtl"
                    className="relative flex-1 min-h-0 flex flex-col rounded-[20px] overflow-hidden border border-black/80 bg-slate-950 [transform:translateZ(0)]"
                  >
                    {draft.useCustomHtml && draft.customHtml?.trim() ? (
                      <iframe
                        ref={customPreviewIframeRef}
                        key={`tablet-preview-${stockCacheVersion}`}
                        title={`Preview ${draft.name}`}
                        srcDoc={interactivePreviewHtml}
                        onLoad={() =>
                          customPreviewIframeRef.current?.contentWindow?.postMessage(
                            {
                              type: '__editor_sync_picker',
                              pickMode,
                              selectedTargetId: selectedLiveElement?.targetId ?? null,
                            },
                            '*'
                          )
                        }
                        sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
                        className="w-full flex-1 min-h-0 border-0 bg-slate-950 block"
                      />
                    ) : (
                      <PreviewViewportIframe
                        title={`Preview ${draft.name}`}
                        pickMode={pickMode}
                        onSelectElement={handleSelectLiveElement}
                        className="w-full flex-1 min-h-0 border-0 bg-slate-950 block"
                      >
                        <CustomerBookingPage
                          slug={draft.slug}
                          state={state}
                          previewTenant={draft}
                          isPreview
                          onUpdateState={() => {}}
                          onRecordVisit={() => {}}
                        />
                      </PreviewViewportIframe>
                    )}
                  </div>
                </div>
              </div>
            );
          })() : (() => {
            // Desktop mode: guarantee >=1280px logical viewport width scaled cleanly when pane is narrower
            const availW = Math.max(360, previewPaneSize.width - 16);
            const availH = Math.max(360, previewPaneSize.height - 16);
            const desktopScale = availW < 1280 ? Math.max(0.45, availW / 1280) : 1;
            const logicalW = desktopScale < 1 ? 1280 : availW;
            const logicalH = Math.round(availH / desktopScale);
            return (
              <div
                dir="ltr"
                style={{
                  width: `${Math.round(logicalW * desktopScale)}px`,
                  height: `${availH}px`,
                }}
                className="relative shrink-0 overflow-hidden rounded-xl border border-slate-800 shadow-xl bg-slate-950"
              >
                <div
                  dir="rtl"
                  style={{
                    width: `${logicalW}px`,
                    height: `${logicalH}px`,
                    transform: desktopScale < 1 ? `scale(${desktopScale})` : undefined,
                    transformOrigin: 'top left',
                  }}
                  className="relative flex flex-col overflow-hidden bg-slate-950 [transform:translateZ(0)]"
                >
                  {draft.useCustomHtml && draft.customHtml?.trim() ? (
                    <iframe
                      ref={customPreviewIframeRef}
                      key={`desktop-preview-${stockCacheVersion}`}
                      title={`Preview ${draft.name}`}
                      srcDoc={interactivePreviewHtml}
                      onLoad={() =>
                        customPreviewIframeRef.current?.contentWindow?.postMessage(
                          {
                            type: '__editor_sync_picker',
                            pickMode,
                            selectedTargetId: selectedLiveElement?.targetId ?? null,
                          },
                          '*'
                        )
                      }
                      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
                      className="w-full flex-1 min-h-0 border-0 bg-slate-950 block"
                    />
                  ) : (
                    <PreviewViewportIframe
                      title={`Preview ${draft.name}`}
                      pickMode={pickMode}
                      onSelectElement={handleSelectLiveElement}
                      className="w-full flex-1 min-h-0 border-0 bg-slate-950 block"
                    >
                      <CustomerBookingPage
                        slug={draft.slug}
                        state={state}
                        previewTenant={draft}
                        isPreview
                        onUpdateState={() => {}}
                        onRecordVisit={() => {}}
                      />
                    </PreviewViewportIframe>
                  )}
                </div>
              </div>
            );
          })()}
        </section>
      </div>

      {/* Centered Confirmation Popup Modal (portaled to document.body above everything) */}
      {statusDialog &&
        createPortal(
          <div
            dir="rtl"
            role="dialog"
            aria-modal="true"
            style={{ zIndex: 9999 }}
            className="editor-isolated fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setStatusDialog(null)}
          >
            <div
              className={`w-full max-w-md rounded-2xl bg-slate-900 border shadow-2xl p-6 text-center space-y-4 ${
                statusDialog.tone === 'success' ? 'border-emerald-500/40' : 'border-rose-500/40'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className={`w-14 h-14 mx-auto rounded-full flex items-center justify-center border ${
                  statusDialog.tone === 'success'
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                    : 'bg-rose-500/15 border-rose-500/40 text-rose-400'
                }`}
              >
                {statusDialog.tone === 'success' ? (
                  <Check className="w-7 h-7" />
                ) : (
                  <X className="w-7 h-7" />
                )}
              </div>

              <div className="space-y-1.5">
                <h3 className="text-lg font-extrabold text-white">{statusDialog.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{statusDialog.message}</p>
              </div>

              {statusDialog.details && statusDialog.details.length > 0 && (
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-start space-y-1.5 text-[11px] text-slate-200 max-h-52 overflow-y-auto">
                  {statusDialog.details.map((line, i) => (
                    <p key={i} className="flex items-start gap-2">
                      <span
                        className={`mt-1 w-1.5 h-1.5 rounded-full shrink-0 ${
                          statusDialog.tone === 'success' ? 'bg-emerald-400' : 'bg-rose-400'
                        }`}
                      />
                      <span>{line}</span>
                    </p>
                  ))}
                </div>
              )}

              {statusDialog.showPublishActions && statusDialog.liveUrl ? (
                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <a
                    href={statusDialog.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>فتح الموقع الحي</span>
                  </a>
                  <button
                    type="button"
                    onClick={copyClientAccessInfo}
                    className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Copy className="w-4 h-4 text-amber-400" />
                    <span>نسخ للزبون</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusDialog(null)}
                    className="py-2.5 px-4 rounded-xl border border-slate-700 text-slate-300 hover:text-white text-xs font-bold"
                  >
                    حسناً
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setStatusDialog(null)}
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold"
                >
                  حسناً
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>,
    document.body
  );
};
