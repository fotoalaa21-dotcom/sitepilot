import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { PlatformState, Tenant } from '../../types';
import {
  getAddableTenantsForShowcase,
  getHiddenDefaultShowcaseItems,
  getLandingShowcaseItems,
  ShowcaseWorkItem,
} from '../../utils/showcaseItems';
import { buildBookingUrl } from '../../utils/router';
import { LiveSiteThumbnail } from '../LiveSiteThumbnail';
import { describeSiteTechStack } from '../../utils/siteTechStack';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  ExternalLink,
  Link2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';

interface MasterShowcaseTabProps {
  state: PlatformState;
  isLight: boolean;
  onRemoveShowcaseItem: (item: ShowcaseWorkItem) => void;
  onRestoreShowcaseDefault: (item: ShowcaseWorkItem) => void;
  onRestoreAllShowcaseDefaults: () => void;
  onAddTenantToShowcase: (tenant: Tenant) => void;
  onOpenCreateSite: () => void;
  onEditTenant: (tenant: Tenant) => void;
}

export const MasterShowcaseTab: React.FC<MasterShowcaseTabProps> = ({
  state,
  isLight,
  onRemoveShowcaseItem,
  onRestoreShowcaseDefault,
  onRestoreAllShowcaseDefaults,
  onAddTenantToShowcase,
  onOpenCreateSite,
  onEditTenant,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showAddDrawer, setShowAddDrawer] = useState(false);
  const [showHiddenDrawer, setShowHiddenDrawer] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ShowcaseWorkItem | null>(null);
  const [expandedTechKeys, setExpandedTechKeys] = useState<Record<string, boolean>>({});

  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-900 border-slate-800 text-slate-100';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';
  const borderCol = isLight ? 'border-slate-200' : 'border-slate-800';

  const activeItems = useMemo(() => getLandingShowcaseItems(state), [state]);
  const hiddenDefaults = useMemo(() => getHiddenDefaultShowcaseItems(state), [state]);
  const addableTenants = useMemo(() => getAddableTenantsForShowcase(state), [state]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    activeItems.forEach((i) => set.add(i.category));
    return ['all', ...Array.from(set)];
  }, [activeItems]);

  const visibleItems = useMemo(() => {
    if (selectedCategory === 'all') return activeItems;
    return activeItems.filter((i) => i.category === selectedCategory);
  }, [activeItems, selectedCategory]);

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className={`border rounded-xl p-5 space-y-4 ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-2 text-amber-500 text-xs font-extrabold">
              <Sparkles className="w-4 h-4" />
              <span>بعض أعمالنا — اختصارات مباشرة لمواقع المشتركين</span>
            </div>
            <h2 className="text-base font-extrabold">
              اختر أو احذف ما يظهر للزوار من مواقع المشتركين في «بعض أعمالنا»
            </h2>
            <p className={`text-xs leading-relaxed ${mutedText}`}>
              هذا القسم مرتبط مباشرة بقائمة «المواقع والمشتركين» وليس كوداً منفصلاً؛ أي تعديل أو حذف على موقع المشترك ينعكس هنا تلقائياً، ويمكنك حذف أي اختصار من «بعض أعمالنا» بضغطة زر دون التأثير على موقع المشترك.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hiddenDefaults.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHiddenDrawer((v) => !v)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-800'
                    : 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30 text-amber-300'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>المزالة ({hiddenDefaults.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowAddDrawer((v) => !v)}
              className={`px-3.5 py-1.5 rounded-lg border text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                showAddDrawer
                  ? 'bg-amber-500 border-amber-500 text-slate-950'
                  : isLight
                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                  : 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-sky-300'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة من المشتركين ({addableTenants.length})</span>
            </button>

            <button
              type="button"
              onClick={onOpenCreateSite}
              className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>إنشاء موقع جديد</span>
            </button>

            <span
              className={`px-3 py-1.5 rounded-lg border text-xs font-extrabold font-mono-num ${
                isLight
                  ? 'bg-slate-50 border-slate-200 text-slate-800'
                  : 'bg-slate-950 border-slate-800 text-amber-400'
              }`}
            >
              {activeItems.length} موقع معروض
            </span>
          </div>
        </div>

        {/* Add Existing Tenant to «بعض أعمالنا» Drawer */}
        {showAddDrawer && (
          <div
            className={`rounded-xl border p-4 space-y-3 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/70 border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold">
                اختر أي موقع من قائمة المشتركين لإظهاره كاختصار في «بعض أعمالنا»:
              </p>
              <button
                type="button"
                onClick={() => setShowAddDrawer(false)}
                className="text-xs font-bold text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                إغلاق
              </button>
            </div>

            {addableTenants.length === 0 ? (
              <p className={`text-xs ${mutedText}`}>
                كل مواقع المشتركين الحالية معروضة بالفعل في قسم «بعض أعمالنا».
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {addableTenants.map((tenant) => (
                  <div
                    key={tenant.id}
                    className={`border rounded-xl p-3 flex items-center justify-between gap-2.5 ${cardBg}`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold truncate">{tenant.name}</p>
                      <p className={`text-[11px] truncate ${mutedText}`}>
                        {tenant.category} · /{tenant.slug}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddTenantToShowcase(tenant)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Restore Removed Shortcuts Drawer */}
        {showHiddenDrawer && hiddenDefaults.length > 0 && (
          <div
            className={`rounded-xl border p-3.5 space-y-2.5 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/70 border-slate-800'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold">
                مواقع المشتركين التي أزلتها من «بعض أعمالنا» ({hiddenDefaults.length})
              </p>
              <button
                type="button"
                onClick={() => {
                  onRestoreAllShowcaseDefaults();
                  setShowHiddenDrawer(false);
                }}
                className="text-[11px] font-bold text-emerald-500 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>استعادة الكل</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {hiddenDefaults.map((item) => (
                <div
                  key={item.key}
                  className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs ${cardBg}`}
                >
                  <span className="font-bold">{item.nameAR}</span>
                  <button
                    type="button"
                    onClick={() => onRestoreShowcaseDefault(item)}
                    className="text-emerald-500 hover:text-emerald-400 font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>إرجاع</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Category Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500 border-amber-500 text-slate-950'
                    : isLight
                    ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                    : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-300'
                }`}
              >
                {cat === 'all' ? `الكل (${activeItems.length})` : cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State */}
      {visibleItems.length === 0 ? (
        <div className={`border rounded-xl p-8 text-center space-y-3 ${cardBg}`}>
          <p className="text-sm font-extrabold">لا توجد مواقع معروضة حالياً في «بعض أعمالنا»</p>
          <p className={`text-xs ${mutedText}`}>
            يمكنك اختيار أي موقع من قائمة المشتركين لإظهاره هنا للزوار.
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            {addableTenants.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAddDrawer(true)}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة من المشتركين</span>
              </button>
            )}
            {hiddenDefaults.length > 0 && (
              <button
                type="button"
                onClick={onRestoreAllShowcaseDefaults}
                className={`px-4 py-2 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  isLight
                    ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>استعادة المحذوفة</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        /* Showcase Works Grid */
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleItems.map((item, idx) => {
            const tech = describeSiteTechStack(item.previewTenant);
            const isTechExpanded = Boolean(expandedTechKeys[item.key]);
            return (
              <div
                key={item.key}
                className={`border rounded-xl overflow-hidden flex flex-col justify-between ${cardBg}`}
              >
                <div>
                  <a
                    href={buildBookingUrl(item.slug)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block border-b border-slate-200/80 relative group overflow-hidden"
                  >
                    <LiveSiteThumbnail
                      tenant={item.previewTenant}
                      state={state}
                      aspectClass="aspect-[16/9]"
                      showBrowserBar={false}
                      eager={idx < 6}
                    />
                    <div className="absolute inset-0 bg-transparent group-hover:bg-black/35 transition-colors flex items-center justify-center pointer-events-none">
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity px-3 py-1.5 rounded-lg bg-black/80 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-lg">
                        <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
                        <span>فتح الموقع</span>
                      </span>
                    </div>
                  </a>

                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-extrabold text-amber-500">{item.categoryLabelAR}</span>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[10px] font-bold inline-flex items-center gap-0.5 ${
                            item.kind === 'featured-tenant' ? 'text-emerald-500' : mutedText
                          }`}
                        >
                          {item.kind === 'featured-tenant' ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Link2 className="w-3 h-3" />
                          )}
                          <span dir="ltr" className="font-mono-num">
                            /{item.slug}
                          </span>
                        </span>
                      </div>
                    </div>
                    <h3 className="text-sm sm:text-base font-extrabold leading-snug">{item.nameAR}</h3>
                    <p className={`text-xs line-clamp-2 ${mutedText}`}>{item.descAR}</p>

                    <div className="pt-1 flex items-center justify-between gap-2 text-[11px]">
                      <span className={`inline-flex items-center gap-1 font-mono-num ${mutedText}`} dir="ltr">
                        <Code2 className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                        <span>{tech.shortLabel}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedTechKeys((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                        }
                        className="text-[11px] font-bold text-sky-500 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        <span>{isTechExpanded ? 'إخفاء البرمجة' : 'شلون بيشتغل؟'}</span>
                        {isTechExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    {isTechExpanded && (
                      <div className={`pt-2.5 mt-1 border-t ${borderCol} space-y-1.5 text-[11px]`}>
                        <p className="font-bold text-sky-500">{tech.fullTitle}</p>
                        <p className={mutedText}>
                          اللغات:{' '}
                          <strong
                            dir="ltr"
                            className={`font-mono-num ${isLight ? 'text-slate-900' : 'text-slate-100'}`}
                          >
                            {tech.languages}
                          </strong>
                        </p>
                        <ul className={`space-y-1 leading-relaxed ${mutedText}`}>
                          {tech.howItWorksSteps.map((step, sIdx) => (
                            <li key={sIdx}>• {step}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>

              <div className={`px-4 pb-4 pt-2 border-t ${borderCol} flex items-center gap-2`}>
                <a
                  href={buildBookingUrl(item.slug)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  <span>فتح الموقع</span>
                </a>

                <button
                  type="button"
                  onClick={() => onEditTenant(item.previewTenant)}
                  title="تعديل نفس موقع المشترك بالمحرر الحي"
                  className={`py-2 px-3 rounded-lg border text-xs font-extrabold inline-flex items-center justify-center gap-1 transition-colors shrink-0 cursor-pointer ${
                    isLight
                      ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                      : 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-sky-300'
                  }`}
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>تعديل</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDeleteTarget(item)}
                  title="حذف من بعض أعمالنا"
                  aria-label={`حذف ${item.nameAR} من بعض أعمالنا`}
                  className={`p-2 rounded-lg border transition-colors shrink-0 cursor-pointer ${
                    isLight
                      ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-600'
                      : 'bg-rose-950/40 hover:bg-rose-950 border-rose-800/60 text-rose-400'
                  }`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirm Remove from «بعض أعمالنا» Modal */}
      {deleteTarget &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            dir="rtl"
            className="editor-isolated fixed inset-0 z-[200] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setDeleteTarget(null)}
          >
            <div
              className={`w-full max-w-md border rounded-2xl p-5 space-y-4 shadow-2xl ${cardBg}`}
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
                    <h3 className="text-sm font-extrabold">
                      حذف «{deleteTarget.nameAR}» من بعض أعمالنا
                    </h3>
                    <p className={`text-[11px] font-mono-num ${mutedText}`} dir="ltr">
                      /{deleteTarget.slug}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="p-1.5 rounded-lg bg-slate-800/40 hover:bg-slate-700/50 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className={`text-xs leading-relaxed ${mutedText}`}>
                سيتم إزالة هذا الاختصار من قسم «بعض أعمالنا» بالصفحة الرئيسية فوراً وحفظ ذلك في السحابة. يبقى موقع المشترك نفسه محفوظاً في «المواقع والمشتركين» ويمكنك إرجاعه إلى «بعض أعمالنا» في أي وقت.
              </p>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onRemoveShowcaseItem(deleteTarget);
                    setDeleteTarget(null);
                  }}
                  className="w-full py-2.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold transition-colors cursor-pointer"
                >
                  نعم، حذف من بعض أعمالنا
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className={`w-full py-2 px-4 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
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
    </div>
  );
};
