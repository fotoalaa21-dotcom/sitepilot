import React, { useState } from 'react';
import { Tenant } from '../types';
import { evaluateTenantHealth, HealthFixTarget } from '../utils/siteHealth';
import { ResponsiveSiteAuditor } from './ResponsiveSiteAuditor';
import { AlertCircle, ArrowLeft, CheckCircle2, Sparkles, Wrench } from 'lucide-react';

interface SiteHealthChecklistProps {
  tenant: Tenant;
  mode: 'light' | 'dark';
  onFixItem: (target: HealthFixTarget) => void;
}

export const SiteHealthChecklist: React.FC<SiteHealthChecklistProps> = ({
  tenant,
  mode,
  onFixItem,
}) => {
  const [filter, setFilter] = useState<'all' | 'missing' | 'done'>('all');
  const report = evaluateTenantHealth(tenant);

  const isLight = mode === 'light';
  const cardBg = isLight
    ? 'bg-white border-slate-200 text-[#1e2268]'
    : 'bg-slate-900 border-slate-800 text-slate-100';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';
  const borderCol = isLight ? 'border-slate-200' : 'border-slate-800';

  const scoreBarColor =
    report.grade === 'excellent'
      ? 'bg-emerald-500'
      : report.grade === 'good'
      ? 'bg-amber-500'
      : 'bg-rose-500';
  const scoreBadgeColor =
    report.grade === 'excellent'
      ? isLight
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
        : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
      : report.grade === 'good'
      ? isLight
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-amber-500/15 text-amber-400 border-amber-500/35'
      : isLight
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : 'bg-rose-500/15 text-rose-400 border-rose-500/35';

  const filtered = report.items.filter((item) => {
    if (filter === 'missing') return !item.passed;
    if (filter === 'done') return item.passed;
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Header Summary Card */}
      <div className={`border rounded-2xl p-6 space-y-4 ${cardBg}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#ff6c4c]" />
              <h2 className="text-base font-extrabold">الفحص السريع للموقع وجاهزية SEO</h2>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${scoreBadgeColor}`}>
                {report.gradeLabel}
              </span>
            </div>
            <p className={`text-xs ${mutedText}`}>
              يفحص تلقائياً عنوان ووصف جوجل، صورة الغلاف، التواصل، الدومين الخاص، وأكواد التتبع مع زر إصلاح فوري لكل نقص.
            </p>
          </div>

          <div className="text-center sm:text-end shrink-0">
            <p className="text-3xl font-extrabold font-mono-num" dir="ltr">
              {report.score}%
            </p>
            <p className={`text-[11px] font-semibold ${mutedText}`}>
              مكتمل {report.passedCount} من {report.totalCount}
            </p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className={`w-full h-2.5 rounded-full overflow-hidden ${isLight ? 'bg-slate-100' : 'bg-slate-800'}`}>
          <div
            className={`h-full rounded-full transition-all duration-500 ${scoreBarColor}`}
            style={{ width: `${report.score}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {report.missingCriticalCount > 0 ? (
              <span className={isLight ? 'text-rose-700 font-bold' : 'text-rose-400 font-bold'}>
                يوجد {report.missingCriticalCount} نواقص أساسية يُنصح بإكمالها فوراً
              </span>
            ) : (
              <span className={isLight ? 'text-emerald-700 font-bold' : 'text-emerald-400 font-bold'}>
                جميع العناصر الأساسية مكتملة وجاهزة!
              </span>
            )}
          </div>

          <div
            className={`inline-flex items-center p-1 rounded-lg border text-xs ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950 border-slate-800'
            }`}
          >
            {(
              [
                ['all', `الكل (${report.totalCount})`],
                ['missing', `نواقص (${report.totalCount - report.passedCount})`],
                ['done', `مكتمل (${report.passedCount})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`px-3 py-1 rounded-md font-semibold transition-colors whitespace-nowrap ${
                  filter === k
                    ? isLight
                      ? 'bg-[#ff6c4c] text-white font-extrabold'
                      : 'bg-amber-500 text-slate-950 font-extrabold'
                    : mutedText
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Checklist Rows */}
      <div className={`border rounded-2xl overflow-hidden divide-y ${borderCol} ${cardBg}`}>
        {filtered.length === 0 ? (
          <div className={`p-8 text-center text-xs ${mutedText}`}>
            لا توجد عناصر مطابقة لهذا الفلتر حالياً.
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="mt-0.5 shrink-0">
                  {item.passed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  ) : (
                    <AlertCircle
                      className={`w-5 h-5 ${
                        item.priority === 'critical' ? 'text-rose-500' : 'text-amber-500'
                      }`}
                    />
                  )}
                </div>
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs sm:text-sm font-bold">{item.label}</p>
                    {!item.passed && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          item.priority === 'critical'
                            ? isLight
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-rose-500/15 text-rose-400'
                            : isLight
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-amber-500/15 text-amber-400'
                        }`}
                      >
                        {item.priority === 'critical' ? 'أساسي' : 'مُوصى به'}
                      </span>
                    )}
                  </div>
                  <p className={`text-xs ${mutedText}`}>{item.detail}</p>
                </div>
              </div>

              {!item.passed && (
                <button
                  type="button"
                  onClick={() => onFixItem(item.fixTarget)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isLight
                      ? 'bg-[#1e2268] hover:bg-[#ff6c4c] text-white'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>{item.fixLabel}</span>
                  <ArrowLeft className="w-3 h-3" />
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {/* Live Mobile (375px) & Desktop (1280px) DOM Responsiveness Check */}
      <ResponsiveSiteAuditor tenantSlug={tenant.slug} mode={mode} />
    </div>
  );
};
