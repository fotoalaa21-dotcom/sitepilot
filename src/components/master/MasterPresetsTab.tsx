import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { IndustryPreset, PlatformState, Tenant } from '../../types';
import {
  BOOKING_CHANNEL_META,
  buildPresetPreviewTenant,
  INDUSTRY_PRESETS,
  WEBSITE_TEMPLATE_META,
} from '../../store/platformStore';
import { DEFAULT_USD_TO_TRY_RATE, formatMoneyPair } from '../../utils/formatters';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Eye,
  Monitor,
  Plus,
  RotateCcw,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { PreviewViewportIframe } from './PreviewViewportIframe';
import { LiveSiteThumbnail } from '../LiveSiteThumbnail';
import { CustomerBookingPage } from '../../pages/CustomerBookingPage';
import { describeSiteTechStack } from '../../utils/siteTechStack';

interface MasterPresetsTabProps {
  state: PlatformState;
  isLight: boolean;
  onCreateFromPreset: (preset: IndustryPreset) => void;
  onCloneTenant?: (tenant: Tenant) => void;
  onEditTenant?: (tenant: Tenant) => void;
  onHideTemplate?: (templateKey: string, label: string) => void;
  onRestoreTemplate?: (templateKey: string, label: string) => void;
  onRestoreAllTemplates?: () => void;
  onDeleteTenantPermanent?: (tenant: Tenant) => void;
  onAddTemplate?: () => void;
}

export const EXTRA_TEMPLATE_SLUGS = [
  'roast-mile-cafe',
  'velvet-salon',
  'lumiere-beauty',
  'dentocare-riyadh',
  'syal-express',
];

/**
 * Groups of templates that share the same visual page layout.
 * Within each group, only the first non-hidden representative is shown in
 * «التخصصات والقوالب» so no duplicate designs clutter the picker.
 * Demo sites under «المواقع والمشتركين» remain untouched.
 */
const DUPLICATE_TEMPLATE_GROUPS: readonly string[][] = [
  ['preset-salon', 'preset-printshop', 'preset-realestate'],
  ['preset-specialty-cafe', 'roast-mile-cafe'],
  ['lumiere-beauty', 'dentocare-riyadh', 'velvet-salon'],
];

const DUPLICATE_GROUP_INDEX = new Map<string, number>();
DUPLICATE_TEMPLATE_GROUPS.forEach((group, idx) => {
  group.forEach((key) => DUPLICATE_GROUP_INDEX.set(key, idx));
});

function pickUniqueTemplates<T extends { rawKey: string }>(
  items: T[],
  hiddenKeys: Set<string>
): T[] {
  const seenGroups = new Set<number>();
  const kept: T[] = [];
  for (const item of items) {
    if (hiddenKeys.has(item.rawKey)) continue;
    const gIdx = DUPLICATE_GROUP_INDEX.get(item.rawKey);
    if (gIdx !== undefined) {
      if (seenGroups.has(gIdx)) continue;
      seenGroups.add(gIdx);
    }
    kept.push(item);
  }
  return kept;
}

export function getVisibleTemplateCount(state: PlatformState): number {
  const hiddenKeys = new Set(state.settings.hiddenPresetIds || []);
  const allKeys = [
    ...INDUSTRY_PRESETS.map((p) => ({ rawKey: p.id })),
    ...state.tenants
      .filter((t) => EXTRA_TEMPLATE_SLUGS.includes(t.slug))
      .map((t) => ({ rawKey: t.slug })),
  ];
  return pickUniqueTemplates(allKeys, hiddenKeys).length;
}

type UnifiedTemplateItem =
  | {
      kind: 'preset';
      id: string;
      rawKey: string;
      name: string;
      category: string;
      preset: IndustryPreset;
      previewTenant: Tenant;
      summary: string;
    }
  | {
      kind: 'site';
      id: string;
      rawKey: string;
      name: string;
      category: string;
      tenant: Tenant;
      previewTenant: Tenant;
      summary: string;
    };

export const MasterPresetsTab: React.FC<MasterPresetsTabProps> = ({
  state,
  isLight,
  onCreateFromPreset,
  onCloneTenant,
  onEditTenant,
  onHideTemplate,
  onRestoreTemplate,
  onRestoreAllTemplates,
  onDeleteTenantPermanent,
  onAddTemplate,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [showHiddenPanel, setShowHiddenPanel] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<UnifiedTemplateItem | null>(null);
  const [previewItem, setPreviewItem] = useState<UnifiedTemplateItem | null>(null);
  const [previewTargetId, setPreviewTargetId] = useState<string>('template');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const previewPaneRef = useRef<HTMLDivElement | null>(null);
  const [previewPaneSize, setPreviewPaneSize] = useState({ width: 960, height: 640 });

  useEffect(() => {
    if (!previewItem) return;
    const node = previewPaneRef.current;
    if (!node) return;
    const measure = () => {
      const r = node.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setPreviewPaneSize({ width: r.width, height: r.height });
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
  }, [previewItem]);

  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-900 border-slate-800 text-slate-100';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';
  const borderCol = isLight ? 'border-slate-200' : 'border-slate-800';

  const hiddenKeys = useMemo(
    () => new Set(state.settings.hiddenPresetIds || []),
    [state.settings.hiddenPresetIds]
  );

  const allTemplates = useMemo<UnifiedTemplateItem[]>(() => {
    const baseItems: UnifiedTemplateItem[] = INDUSTRY_PRESETS.map((preset) => ({
      kind: 'preset',
      id: preset.id,
      rawKey: preset.id,
      name: preset.name,
      category: preset.category,
      preset,
      previewTenant: buildPresetPreviewTenant(preset),
      summary: preset.summary,
    }));

    const extraItems: UnifiedTemplateItem[] = state.tenants
      .filter((t) => EXTRA_TEMPLATE_SLUGS.includes(t.slug))
      .map((tenant) => ({
        kind: 'site',
        id: `tpl-${tenant.id}`,
        rawKey: tenant.slug,
        name: tenant.name,
        category: tenant.category,
        tenant,
        previewTenant: tenant,
        summary: tenant.tagline || tenant.description || '',
      }));

    return [...baseItems, ...extraItems];
  }, [state.tenants]);

  const activeTemplates = useMemo(
    () => pickUniqueTemplates(allTemplates, hiddenKeys),
    [allTemplates, hiddenKeys]
  );

  const hiddenTemplates = useMemo(
    () => allTemplates.filter((item) => hiddenKeys.has(item.rawKey)),
    [allTemplates, hiddenKeys]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    activeTemplates.forEach((item) => set.add(item.category));
    return ['all', ...Array.from(set)];
  }, [activeTemplates]);

  useEffect(() => {
    if (selectedCategory !== 'all' && !categories.includes(selectedCategory)) {
      setSelectedCategory('all');
    }
  }, [categories, selectedCategory]);

  const visibleTemplates = useMemo(() => {
    if (selectedCategory === 'all') return activeTemplates;
    return activeTemplates.filter((item) => item.category === selectedCategory);
  }, [activeTemplates, selectedCategory]);

  const toggleDetails = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openTemplatePreview = (item: UnifiedTemplateItem) => {
    setPreviewItem(item);
    setPreviewTargetId('template');
    setPreviewDevice('desktop');
  };

  const handleUseForClient = (item: UnifiedTemplateItem) => {
    if (item.kind === 'preset') {
      onCreateFromPreset(item.preset);
    } else if (onCloneTenant) {
      onCloneTenant(item.tenant);
    } else if (onEditTenant) {
      onEditTenant(item.tenant);
    }
  };

  const matchedTenantsForModal =
    previewItem?.kind === 'preset'
      ? state.tenants.filter((t) => t.templateId === previewItem.preset.templateId)
      : [];

  const activePreviewTenant: Tenant | null = (() => {
    if (!previewItem) return null;
    if (previewItem.kind === 'preset' && previewTargetId !== 'template') {
      const found = matchedTenantsForModal.find((t) => t.id === previewTargetId);
      if (found) return found;
    }
    return previewItem.previewTenant;
  })();

  return (
    <div className="space-y-5">
      {/* Compact Header & Category Filter */}
      <div className={`border rounded-xl p-5 space-y-4 ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-amber-500 text-xs font-extrabold">
              <Sparkles className="w-4 h-4" />
              <span>كل القوالب الجاهزة</span>
            </div>
            <h2 className="text-base font-extrabold">
              اختر أي قالب وابدأ به موقع زبونك مباشرة
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hiddenTemplates.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHiddenPanel((v) => !v)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                  isLight
                    ? 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-800'
                    : 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30 text-amber-300'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>المحذوفة ({hiddenTemplates.length})</span>
              </button>
            )}

            {onAddTemplate && (
              <button
                type="button"
                onClick={onAddTemplate}
                className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة قالب / موقع جديد</span>
              </button>
            )}

            <span
              className={`px-3 py-1.5 rounded-lg border text-xs font-extrabold font-mono-num ${
                isLight
                  ? 'bg-slate-50 border-slate-200 text-slate-800'
                  : 'bg-slate-950 border-slate-800 text-amber-400'
              }`}
            >
              {activeTemplates.length} قالب جاهز
            </span>
          </div>
        </div>

        {/* Hidden / Deleted Templates Restore Drawer */}
        {showHiddenPanel && hiddenTemplates.length > 0 && (
          <div
            className={`rounded-xl border p-3.5 space-y-2.5 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/70 border-slate-800'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold">
                القوالب التي قمت بحذفها من هذه القائمة ({hiddenTemplates.length})
              </p>
              {onRestoreAllTemplates && (
                <button
                  type="button"
                  onClick={() => {
                    onRestoreAllTemplates();
                    setShowHiddenPanel(false);
                  }}
                  className="text-[11px] font-bold text-emerald-500 hover:underline inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>استعادة الكل</span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {hiddenTemplates.map((item) => (
                <div
                  key={item.id}
                  className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs ${cardBg}`}
                >
                  <span className="font-bold">{item.name}</span>
                  {onRestoreTemplate && (
                    <button
                      type="button"
                      onClick={() => onRestoreTemplate(item.rawKey, item.name)}
                      className="text-emerald-500 hover:text-emerald-400 font-extrabold inline-flex items-center gap-1"
                      title="استعادة القالب"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>استعادة</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                  active
                    ? 'bg-amber-500 border-amber-500 text-slate-950'
                    : isLight
                      ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                      : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-300'
                }`}
              >
                {cat === 'all' ? `الكل (${activeTemplates.length})` : cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Unified Clean Template Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        {visibleTemplates.map((item, idx) => {
          const isExpanded = Boolean(expandedIds[item.id]);
          const tech = describeSiteTechStack(item.previewTenant);
          const plan =
            item.kind === 'preset'
              ? state.plans.find((p) => p.id === item.preset.recommendedPlan)
              : undefined;

          return (
            <div
              key={item.id}
              className={`border rounded-xl overflow-hidden flex flex-col justify-between ${cardBg}`}
            >
              <div>
                <div
                  onClick={() => openTemplatePreview(item)}
                  className="cursor-pointer border-b border-slate-200/80 relative group overflow-hidden"
                  title="اضغط لمعاينة الصفحة الكاملة"
                >
                  <LiveSiteThumbnail
                    tenant={item.previewTenant}
                    state={state}
                    aspectClass="aspect-[16/9]"
                    showBrowserBar={false}
                    eager={idx < 6}
                  />
                  <div
                    style={{ backgroundColor: 'transparent' }}
                    className="absolute inset-0 group-hover:bg-black/35 transition-colors flex items-center justify-center pointer-events-none"
                  >
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity px-3 py-1.5 rounded-lg bg-black/80 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-lg">
                      <Eye className="w-3.5 h-3.5 text-amber-400" />
                      <span>معاينة</span>
                    </span>
                  </div>
                </div>

                <div className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-amber-500">
                      {item.category}
                    </span>

                    <button
                      type="button"
                      onClick={() => toggleDetails(item.id)}
                      className={`inline-flex items-center gap-1 text-[11px] font-bold transition-colors ${
                        isLight
                          ? 'text-slate-500 hover:text-slate-800'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span>{isExpanded ? 'إخفاء التفاصيل' : 'التفاصيل'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <h3 className="text-sm sm:text-base font-extrabold leading-snug">
                    {item.name}
                  </h3>

                  <div className={`flex items-center gap-1.5 text-[11px] font-mono-num ${mutedText}`}>
                    <Code2 className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                    <span dir="ltr">{tech.shortLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate font-sans">
                      {tech.engine === 'custom-html' ? 'صفحة HTML مستقلة' : 'قالب React ديناميكي'}
                    </span>
                  </div>

                  {/* Collapsible Details (CLOSED by default) */}
                  {isExpanded && (
                    <div className={`pt-3 mt-1 border-t ${borderCol} space-y-2.5 text-xs`}>
                      {item.summary && (
                        <p className={`leading-relaxed ${mutedText}`}>{item.summary}</p>
                      )}

                      {item.kind === 'preset' ? (
                        <>
                          <div className={`space-y-1 text-[11px] ${mutedText}`}>
                            <p>
                              القالب:{' '}
                              <strong className={isLight ? 'text-slate-800' : 'text-slate-200'}>
                                {WEBSITE_TEMPLATE_META[item.preset.templateId].label}
                              </strong>
                            </p>
                            <p>
                              نظام الحجز:{' '}
                              <strong className={isLight ? 'text-slate-800' : 'text-slate-200'}>
                                {BOOKING_CHANNEL_META[item.preset.bookingChannel].short}
                              </strong>
                            </p>
                            {plan && (
                              <p>
                                الباقة المقترحة:{' '}
                                <strong className="text-amber-500 font-mono-num" dir="ltr">
                                  {(() => {
                                    const pPair = formatMoneyPair(
                                      plan.priceMonthlyTRY,
                                      state.settings.currencyDefault || 'USD',
                                      state.settings.usdToTryRate || DEFAULT_USD_TO_TRY_RATE,
                                      plan.priceMonthlyUSD
                                    );
                                    return `${plan.name} (${pPair.primary} · ${pPair.secondary})`;
                                  })()}
                                </strong>
                              </p>
                            )}
                          </div>

                          <ul className="space-y-1.5 text-[11px]">
                            {item.preset.highlights.map((h) => (
                              <li key={h} className="flex items-center gap-2">
                                <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                <span>{h}</span>
                              </li>
                            ))}
                          </ul>
                        </>
                      ) : (
                        <div className={`space-y-1.5 text-[11px] ${mutedText}`}>
                          <p>
                            الرابط التجريبي:{' '}
                            <strong className="font-mono-num" dir="ltr">
                              /{item.tenant.slug}
                            </strong>
                          </p>
                          <p>جاهز للنسخ والتعديل باسم وشعار وألوان أي زبون جديد.</p>
                        </div>
                      )}

                      <div className={`pt-2.5 border-t ${borderCol} space-y-1.5 text-[11px]`}>
                        <p className="font-extrabold text-sky-500 flex items-center gap-1.5">
                          <Code2 className="w-3.5 h-3.5 shrink-0" />
                          <span>لغة البرمجة وآلية التشغيل</span>
                        </p>
                        <p className={mutedText}>
                          اللغات والتقنيات:{' '}
                          <strong
                            dir="ltr"
                            className={`font-mono-num ${isLight ? 'text-slate-900' : 'text-slate-100'}`}
                          >
                            {tech.languages}
                          </strong>
                        </p>
                        <p className={mutedText}>
                          نوع التشغيل:{' '}
                          <strong className={isLight ? 'text-slate-800' : 'text-slate-200'}>
                            {tech.fullTitle}
                          </strong>
                        </p>
                        <ul className={`space-y-1 pt-0.5 leading-relaxed ${mutedText}`}>
                          {tech.howItWorksSteps.map((step, sIdx) => (
                            <li key={sIdx}>• {step}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="px-4 pb-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleUseForClient(item)}
                  className="flex-1 py-2.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>استخدام لزبون</span>
                </button>
                <button
                  type="button"
                  onClick={() => openTemplatePreview(item)}
                  title="معاينة تصميم القالب"
                  className={`py-2.5 px-3 rounded-lg border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors shrink-0 ${
                    isLight
                      ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                      : 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-sky-300'
                  }`}
                >
                  <Eye className="w-4 h-4" />
                  <span>معاينة</span>
                </button>
                {onHideTemplate && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    title="حذف القالب"
                    aria-label={`حذف قالب ${item.name}`}
                    className={`p-2.5 rounded-lg border transition-colors shrink-0 ${
                      isLight
                        ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-600'
                        : 'bg-rose-950/40 hover:bg-rose-950 border-rose-800/60 text-rose-400'
                    }`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Delete / Hide Template Confirmation Modal (portaled to body so it always centers in viewport) */}
      {deleteTarget &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            dir="rtl"
            className="fixed inset-0 z-[200] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setDeleteTarget(null)}
          >
            <div
              className={`w-full max-w-md border rounded-2xl p-5 space-y-4 shadow-2xl ${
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
                        ? 'bg-rose-50 border-rose-200 text-rose-600'
                        : 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                    }`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className={`text-sm font-extrabold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      حذف القالب «{deleteTarget.name}»
                    </h3>
                    <p className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      {deleteTarget.category}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className={`p-1.5 rounded-lg transition-colors ${
                    isLight
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {deleteTarget.kind === 'preset' ? (
                <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                  سيتم إخفاء هذا القالب من صفحة القوالب فوراً وحفظ ذلك في قاعدة البيانات (يمكنك استعادته لاحقاً من زر «المحذوفة» بأعلى الصفحة).
                </p>
              ) : (
                <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                  يمكنك إخفاء هذا القالب من صفحة القوالب فقط (يبقى الموقع التجريبي شغّالاً للزوار)، أو حذفه نهائياً من قاعدة البيانات والمنصة بالكامل.
                </p>
              )}

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onHideTemplate?.(deleteTarget.rawKey, deleteTarget.name);
                    setDeleteTarget(null);
                  }}
                  className="w-full py-2.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold transition-colors"
                >
                  {deleteTarget.kind === 'preset'
                    ? 'نعم، حذف القالب من القائمة'
                    : 'إخفاء من صفحة القوالب فقط'}
                </button>

                {deleteTarget.kind === 'site' && onDeleteTenantPermanent && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetTenant = deleteTarget.tenant;
                      setDeleteTarget(null);
                      onDeleteTenantPermanent(targetTenant);
                    }}
                    className={`w-full py-2.5 px-4 rounded-lg border text-xs font-extrabold transition-colors ${
                      isLight
                        ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700'
                        : 'bg-rose-950 hover:bg-rose-900 border-rose-700/70 text-rose-300'
                    }`}
                  >
                    حذف نهائي من المنصة والسحابة (Firestore)
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className={`w-full py-2 px-4 rounded-lg text-xs font-bold transition-colors ${
                    isLight
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  }`}
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Live Preview Modal (portaled to body so it always centers in viewport) */}
      {previewItem &&
        activePreviewTenant &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            dir="rtl"
            className="fixed inset-0 z-[190] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
            onClick={() => setPreviewItem(null)}
          >
          <div
            className="w-full max-w-6xl h-[90vh] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-950">
              <div className="flex items-center gap-2.5 min-w-0">
                <Eye className="w-4 h-4 text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-white truncate">
                    معاينة: {activePreviewTenant.name}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {previewItem.category}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {previewItem.kind === 'preset' && matchedTenantsForModal.length > 0 && (
                  <select
                    value={previewTargetId}
                    onChange={(e) => setPreviewTargetId(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-amber-300"
                  >
                    <option value="template">القالب الافتراضي ({previewItem.name})</option>
                    {matchedTenantsForModal.map((t) => (
                      <option key={t.id} value={t.id}>
                        نسخة تجريبية: {t.name}
                      </option>
                    ))}
                  </select>
                )}

                <div className="flex items-center p-0.5 rounded-lg bg-slate-900 border border-slate-800 text-xs">
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('desktop')}
                    className={`px-2.5 py-1 rounded-md font-bold inline-flex items-center gap-1 ${
                      previewDevice === 'desktop'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>كمبيوتر</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('tablet')}
                    className={`px-2.5 py-1 rounded-md font-bold inline-flex items-center gap-1 ${
                      previewDevice === 'tablet'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Tablet className="w-3.5 h-3.5" />
                    <span>تابلت</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('mobile')}
                    className={`px-2.5 py-1 rounded-md font-bold inline-flex items-center gap-1 ${
                      previewDevice === 'mobile'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>جوال</span>
                  </button>
                </div>

                {onEditTenant &&
                  (previewItem.kind === 'site' || previewTargetId !== 'template') && (
                    <button
                      type="button"
                      onClick={() => {
                        const chosen =
                          previewItem.kind === 'site'
                            ? previewItem.tenant
                            : matchedTenantsForModal.find((t) => t.id === previewTargetId);
                        setPreviewItem(null);
                        if (chosen) onEditTenant(chosen);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>فتح بالمحرر الحي</span>
                    </button>
                  )}

                <button
                  type="button"
                  onClick={() => {
                    const current = previewItem;
                    setPreviewItem(null);
                    handleUseForClient(current);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>استخدام لزبون</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              ref={previewPaneRef}
              className="flex-1 bg-slate-950 overflow-hidden p-3 flex items-center justify-center min-h-0"
            >
              {previewDevice === 'mobile'
                ? (() => {
                    const W = 420;
                    const H = 850;
                    const PAD = 9;
                    const NOTCH = 24;
                    const OW = W + PAD * 2;
                    const OH = H + PAD * 2 + NOTCH;
                    const scale = Math.max(
                      0.4,
                      Math.min(
                        0.82,
                        (previewPaneSize.height - 24) / OH,
                        (previewPaneSize.width - 24) / OW
                      )
                    );
                    return (
                      <div
                        dir="ltr"
                        style={{
                          width: `${Math.round(OW * scale)}px`,
                          height: `${Math.round(OH * scale)}px`,
                        }}
                        className="relative shrink-0"
                      >
                        <div
                          style={{
                            width: `${OW}px`,
                            height: `${OH}px`,
                            transform: `scale(${scale})`,
                            transformOrigin: 'top left',
                            padding: `${PAD}px`,
                          }}
                          className="flex flex-col rounded-[42px] bg-gradient-to-b from-slate-700 via-slate-900 to-slate-950 border border-slate-500/60 shadow-2xl"
                        >
                          <div
                            dir="rtl"
                            className="flex-1 min-h-0 flex flex-col rounded-[33px] overflow-hidden border border-black bg-slate-950"
                          >
                            <div
                              style={{ height: `${NOTCH}px` }}
                              className="bg-black shrink-0 flex items-center justify-center"
                            >
                              <div className="h-4 w-24 rounded-full bg-slate-950 border border-white/10" />
                            </div>
                            <PreviewViewportIframe
                              key={`tpl-prev-${activePreviewTenant.id}-mobile`}
                              title={`معاينة ${activePreviewTenant.name}`}
                              className="w-full flex-1 min-h-0 border-0 block"
                            >
                              <CustomerBookingPage
                                slug={activePreviewTenant.slug}
                                state={state}
                                previewTenant={activePreviewTenant}
                                isPreview
                                onUpdateState={() => {}}
                                onRecordVisit={() => {}}
                              />
                            </PreviewViewportIframe>
                          </div>
                        </div>
                      </div>
                    );
                  })()
                : previewDevice === 'tablet'
                  ? (() => {
                      const W = 1120;
                      const H = 740;
                      const PAD = 12;
                      const OW = W + PAD * 2;
                      const OH = H + PAD * 2;
                      const scale = Math.max(
                        0.35,
                        Math.min(
                          1,
                          (previewPaneSize.width - 24) / OW,
                          (previewPaneSize.height - 24) / OH
                        )
                      );
                      return (
                        <div
                          dir="ltr"
                          style={{
                            width: `${Math.round(OW * scale)}px`,
                            height: `${Math.round(OH * scale)}px`,
                          }}
                          className="relative shrink-0"
                        >
                          <div
                            style={{
                              width: `${OW}px`,
                              height: `${OH}px`,
                              transform: `scale(${scale})`,
                              transformOrigin: 'top left',
                              padding: `${PAD}px`,
                            }}
                            className="flex flex-col rounded-[28px] bg-gradient-to-b from-slate-700 via-slate-900 to-slate-950 border border-slate-500/60 shadow-2xl"
                          >
                            <div
                              dir="rtl"
                              className="flex-1 min-h-0 flex flex-col rounded-[18px] overflow-hidden border border-black bg-slate-950"
                            >
                              <PreviewViewportIframe
                                key={`tpl-prev-${activePreviewTenant.id}-tablet`}
                                title={`معاينة ${activePreviewTenant.name}`}
                                className="w-full flex-1 min-h-0 border-0 block"
                              >
                                <CustomerBookingPage
                                  slug={activePreviewTenant.slug}
                                  state={state}
                                  previewTenant={activePreviewTenant}
                                  isPreview
                                  onUpdateState={() => {}}
                                  onRecordVisit={() => {}}
                                />
                              </PreviewViewportIframe>
                            </div>
                          </div>
                        </div>
                      );
                    })()
                  : (() => {
                      const availW = Math.max(360, previewPaneSize.width - 16);
                      const availH = Math.max(360, previewPaneSize.height - 16);
                      const dScale = availW < 1280 ? Math.max(0.45, availW / 1280) : 1;
                      const logW = dScale < 1 ? 1280 : availW;
                      const logH = Math.round(availH / dScale);
                      return (
                        <div
                          dir="ltr"
                          style={{ width: `${Math.round(logW * dScale)}px`, height: `${availH}px` }}
                          className="relative shrink-0 rounded-xl border border-slate-800 overflow-hidden bg-slate-950 shadow-2xl"
                        >
                          <div
                            dir="rtl"
                            style={{
                              width: `${logW}px`,
                              height: `${logH}px`,
                              transform: dScale < 1 ? `scale(${dScale})` : undefined,
                              transformOrigin: 'top left',
                            }}
                            className="flex flex-col overflow-hidden bg-slate-950"
                          >
                            <PreviewViewportIframe
                              key={`tpl-prev-${activePreviewTenant.id}-desktop`}
                              title={`معاينة ${activePreviewTenant.name}`}
                              className="w-full flex-1 min-h-0 border-0 block"
                            >
                              <CustomerBookingPage
                                slug={activePreviewTenant.slug}
                                state={state}
                                previewTenant={activePreviewTenant}
                                isPreview
                                onUpdateState={() => {}}
                                onRecordVisit={() => {}}
                              />
                            </PreviewViewportIframe>
                          </div>
                        </div>
                      );
                    })()}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
