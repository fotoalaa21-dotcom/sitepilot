import React, { useState } from 'react';
import { PlatformState, Tenant } from '../../types';
import { appendAuditLog } from '../../store/platformStore';
import {
  CheckCircle2,
  ChevronDown,
  Globe,
  Save,
  Search,
  Sparkles,
} from 'lucide-react';

interface MasterSeoTabProps {
  state: PlatformState;
  isLight: boolean;
  onUpdateState: (next: PlatformState) => void;
  onNotify: (msg: string) => void;
}

interface TenantSeoDraft {
  title: string;
  description: string;
  keywords: string;
}

export const MasterSeoTab: React.FC<MasterSeoTabProps> = ({
  state,
  isLight,
  onUpdateState,
  onNotify,
}) => {
  const [platformTitle, setPlatformTitle] = useState(state.settings.seoTitle || '');
  const [platformDesc, setPlatformDesc] = useState(state.settings.seoDescription || '');
  const [platformKeywords, setPlatformKeywords] = useState(state.settings.seoKeywords || '');

  // All panels start collapsed/closed by default and open on click
  const [openPlatformSeo, setOpenPlatformSeo] = useState(false);
  const [openTenantIds, setOpenTenantIds] = useState<Record<string, boolean>>({});
  const [tenantSearch, setTenantSearch] = useState('');
  const [drafts, setDrafts] = useState<Record<string, TenantSeoDraft>>({});

  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-900 border-slate-800 text-slate-100';
  const inputBg = isLight
    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
    : 'bg-slate-950 border-slate-700 text-white placeholder:text-slate-500';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';
  const borderCol = isLight ? 'border-slate-200' : 'border-slate-800';

  const getDraft = (t: Tenant): TenantSeoDraft => {
    if (drafts[t.id]) return drafts[t.id];
    return {
      title: t.seoTitle || `${t.name} — ${t.city}`,
      description: t.seoDescription || t.description || t.tagline || '',
      keywords: t.seoKeywords || `${t.name}, ${t.category}, ${t.city}`,
    };
  };

  const updateTenantDraft = (t: Tenant, patch: Partial<TenantSeoDraft>) => {
    const cur = getDraft(t);
    setDrafts((prev) => ({
      ...prev,
      [t.id]: { ...cur, ...patch },
    }));
  };

  const handleAutoFillTenantSeo = (t: Tenant) => {
    const serviceNames = (t.services || [])
      .slice(0, 4)
      .map((s) => s.title)
      .filter(Boolean)
      .join('، ');
    const autoTitle = `${t.name} | ${t.category} في ${t.city}`;
    const autoDesc = `${t.name} — ${t.tagline || t.description || t.category} في ${t.city}.${
      serviceNames ? ` خدماتنا: ${serviceNames}.` : ''
    } احجز موعدك أو تواصل معنا مباشرة عبر واتساب.`;
    const autoKeywords = [
      t.name,
      t.category,
      t.city,
      ...(t.services || []).slice(0, 4).map((s) => s.title),
    ]
      .filter(Boolean)
      .join(', ');

    updateTenantDraft(t, {
      title: autoTitle.slice(0, 70),
      description: autoDesc.slice(0, 160),
      keywords: autoKeywords,
    });
    onNotify(`تم توليد بيانات SEO جاهزة لموقع «${t.name}» — اضغط حفظ لتثبيتها.`);
  };

  const handleSavePlatformSeo = (e: React.FormEvent) => {
    e.preventDefault();
    const next = appendAuditLog(
      {
        ...state,
        settings: {
          ...state.settings,
          seoTitle: platformTitle.trim(),
          seoDescription: platformDesc.trim(),
          seoKeywords: platformKeywords.trim(),
        },
      },
      {
        actor: 'مدير المنصة (Master)',
        action: 'تحديث إعدادات SEO',
        target: 'الصفحة الرئيسية للمنصة',
        details: platformTitle.trim(),
        severity: 'info',
      }
    );
    onUpdateState(next);
    onNotify('تم حفظ إعدادات محركات البحث (SEO) للصفحة الرئيسية.');
  };

  const handleSaveTenantSeo = (e: React.FormEvent, t: Tenant) => {
    e.preventDefault();
    const d = getDraft(t);
    const nextTenants = state.tenants.map((item) =>
      item.id === t.id
        ? {
            ...item,
            seoTitle: d.title.trim(),
            seoDescription: d.description.trim(),
            seoKeywords: d.keywords.trim(),
          }
        : item
    );
    const next = appendAuditLog(
      { ...state, tenants: nextTenants },
      {
        actor: 'مدير المنصة (Master)',
        action: 'تحديث SEO لموقع مشترك',
        target: t.name,
        details: d.title.trim(),
        severity: 'info',
      }
    );
    onUpdateState(next);
    onNotify(`تم حفظ تحسين البحث (SEO) لموقع «${t.name}» بنجاح.`);
  };

  const toggleTenantPanel = (id: string) => {
    setOpenTenantIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredTenants = state.tenants.filter((t) => {
    const q = tenantSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.slug.toLowerCase().includes(q) ||
      t.city.toLowerCase().includes(q) ||
      (t.customDomain || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      {/* 1. Platform Main SEO (Collapsed by default, click to open) */}
      <div className={`border rounded-xl overflow-hidden text-xs ${cardBg}`}>
        <button
          type="button"
          onClick={() => setOpenPlatformSeo((prev) => !prev)}
          className="w-full p-5 flex items-center justify-between gap-3 text-start hover:bg-slate-800/30 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold truncate">
                تحسين البحث (SEO) — الصفحة الرئيسية للمنصة
              </h2>
              <p className={`mt-0.5 truncate ${mutedText}`}>
                {platformTitle || state.settings.platformName}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold">
              {openPlatformSeo ? 'مفتوح' : 'اضغط للفتح'}
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${openPlatformSeo ? 'rotate-180 text-amber-400' : mutedText}`}
            />
          </div>
        </button>

        {openPlatformSeo && (
          <form onSubmit={handleSavePlatformSeo} className={`p-5 pt-4 border-t ${borderCol} space-y-5`}>
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="space-y-3.5">
                <div>
                  <label className="block font-semibold mb-1">عنوان الصفحة الرئيسية (Meta Title)</label>
                  <input
                    type="text"
                    value={platformTitle}
                    onChange={(e) => setPlatformTitle(e.target.value)}
                    className={`w-full px-3.5 py-2.5 border rounded-lg focus:outline-none focus:border-amber-500 ${inputBg}`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">الوصف في نتائج البحث (Meta Description)</label>
                  <textarea
                    rows={3}
                    value={platformDesc}
                    onChange={(e) => setPlatformDesc(e.target.value)}
                    className={`w-full px-3.5 py-2.5 border rounded-lg focus:outline-none focus:border-amber-500 ${inputBg}`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">الكلمات المفتاحية (مفصولة بفاصلة)</label>
                  <input
                    type="text"
                    value={platformKeywords}
                    onChange={(e) => setPlatformKeywords(e.target.value)}
                    className={`w-full px-3.5 py-2.5 border rounded-lg focus:outline-none focus:border-amber-500 ${inputBg}`}
                  />
                </div>
              </div>

              <div className={`p-5 rounded-xl border space-y-2 h-fit ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
                <div className="flex items-center gap-1.5 text-[11px] text-amber-500 font-bold mb-2">
                  <Search className="w-3.5 h-3.5" />
                  <span>معاينة الظهور في بحث Google</span>
                </div>
                <p className={`text-[11px] font-mono-num ${mutedText}`} dir="ltr">
                  https://your-platform.com
                </p>
                <p className="text-base font-bold text-blue-500 leading-snug">
                  {platformTitle || state.settings.platformName}
                </p>
                <p className={`text-xs leading-relaxed ${mutedText}`}>
                  {platformDesc || 'وصف المنصة في محركات البحث...'}
                </p>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold inline-flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                <span>حفظ SEO الصفحة الرئيسية</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 2. Per-Site SEO Accordion List for EVERY registered website */}
      <div className={`border rounded-xl p-5 space-y-4 text-xs ${cardBg}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold">
              تحسين البحث (SEO) لكل موقع ({state.tenants.length} موقع)
            </h2>
            <p className={`mt-0.5 ${mutedText}`}>
              كل موقع مغلق افتراضياً — اضغط على اسم أي موقع لفتح إعدادات محركات البحث الخاصة به وتعديلها أو توليدها تلقائياً.
            </p>
          </div>
          <div className="relative min-w-[230px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-2.5" />
            <input
              type="text"
              value={tenantSearch}
              onChange={(e) => setTenantSearch(e.target.value)}
              placeholder="ابحث باسم الموقع أو الدومين..."
              className={`w-full ps-8 pe-3 py-2 border rounded-lg text-xs focus:outline-none focus:border-amber-500 ${inputBg}`}
            />
          </div>
        </div>

        <div className="space-y-2.5">
          {filteredTenants.map((tenant) => {
            const isOpen = Boolean(openTenantIds[tenant.id]);
            const d = getDraft(tenant);
            const hasCustomSeo = Boolean(tenant.seoTitle?.trim() && tenant.seoDescription?.trim());

            return (
              <div
                key={tenant.id}
                className={`border rounded-xl overflow-hidden transition-colors ${
                  isOpen ? 'border-amber-500/50' : borderCol
                } ${isLight ? 'bg-slate-50/70' : 'bg-slate-950/70'}`}
              >
                <button
                  type="button"
                  onClick={() => toggleTenantPanel(tenant.id)}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-start hover:bg-slate-800/35 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center font-extrabold text-xs text-white shrink-0"
                      style={{ backgroundColor: tenant.accentColor || '#f59e0b' }}
                    >
                      {tenant.logoInitials || tenant.name.slice(0, 2)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-extrabold text-sm truncate">{tenant.name}</p>
                      <p className={`text-[11px] truncate font-mono-num ${mutedText}`} dir="ltr">
                        {tenant.customDomain || `/booking-view/?slug=${tenant.slug}`} · {tenant.category}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {hasCustomSeo ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>SEO مخصص</span>
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[10px] font-bold">
                        افتراضي
                      </span>
                    )}
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${
                        isOpen ? 'rotate-180 text-amber-400' : mutedText
                      }`}
                    />
                  </div>
                </button>

                {isOpen && (
                  <form
                    onSubmit={(e) => handleSaveTenantSeo(e, tenant)}
                    className={`p-4 pt-3 border-t ${borderCol} space-y-4`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`text-[11px] ${mutedText}`}>
                        عدّل عنوان الموقع ووصفه كما سيظهر للباحثين في Google:
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAutoFillTenantSeo(tenant)}
                        className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-bold text-[11px] inline-flex items-center gap-1"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>تعبئة تلقائية ذكية لـ SEO</span>
                      </button>
                    </div>

                    <div className="grid lg:grid-cols-2 gap-5">
                      <div className="space-y-3">
                        <div>
                          <label className="block font-semibold mb-1">عنوان الموقع (Meta Title)</label>
                          <input
                            type="text"
                            value={d.title}
                            onChange={(e) => updateTenantDraft(tenant, { title: e.target.value })}
                            className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-amber-500 ${inputBg}`}
                          />
                        </div>
                        <div>
                          <label className="block font-semibold mb-1">وصف الموقع في Google (Meta Description)</label>
                          <textarea
                            rows={3}
                            value={d.description}
                            onChange={(e) => updateTenantDraft(tenant, { description: e.target.value })}
                            className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-amber-500 ${inputBg}`}
                          />
                        </div>
                        <div>
                          <label className="block font-semibold mb-1">الكلمات المفتاحية للنشاط</label>
                          <input
                            type="text"
                            value={d.keywords}
                            onChange={(e) => updateTenantDraft(tenant, { keywords: e.target.value })}
                            className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-amber-500 ${inputBg}`}
                          />
                        </div>
                      </div>

                      <div
                        className={`p-4 rounded-xl border space-y-2 h-fit ${
                          isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-[11px] text-emerald-500 font-bold mb-1">
                          <Search className="w-3.5 h-3.5" />
                          <span>معاينة نتيجة البحث في Google</span>
                        </div>
                        <p className={`text-[11px] font-mono-num ${mutedText}`} dir="ltr">
                          {tenant.customDomain
                            ? `https://${tenant.customDomain}`
                            : `https://your-platform.com/booking-view/?slug=${tenant.slug}`}
                        </p>
                        <p className="text-sm font-bold text-blue-500 leading-snug">
                          {d.title || tenant.name}
                        </p>
                        <p className={`text-xs leading-relaxed ${mutedText}`}>
                          {d.description || tenant.description || 'وصف الموقع...'}
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold inline-flex items-center gap-1.5"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>حفظ SEO لهذا الموقع</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
