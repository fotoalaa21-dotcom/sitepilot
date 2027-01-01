import React from 'react';
import { PlatformState, Tenant } from '../../types';
import { daysRemaining, getEffectiveSubscriptionState } from '../../store/platformStore';
import { DEFAULT_USD_TO_TRY_RATE, formatLatinNumber, formatMoneyPair } from '../../utils/formatters';
import { AlertTriangle, BarChart3, Calendar, Layers, TrendingUp } from 'lucide-react';

interface MasterAnalyticsTabProps {
  state: PlatformState;
  isLight: boolean;
  onQuickExtend: (tenant: Tenant) => void;
}

export const MasterAnalyticsTab: React.FC<MasterAnalyticsTabProps> = ({
  state,
  isLight,
  onQuickExtend,
}) => {
  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-900 border-slate-800 text-slate-100';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';
  const barTrack = isLight ? 'bg-slate-100' : 'bg-slate-800';
  const borderCol = isLight ? 'border-slate-200' : 'border-slate-800';

  const exchangeRate = state.settings.usdToTryRate || DEFAULT_USD_TO_TRY_RATE;
  const primaryCurrency = state.settings.currencyDefault || 'USD';
  const fmtPair = (tryAmt: number) => formatMoneyPair(tryAmt, primaryCurrency, exchangeRate);

  const activeTenants = state.tenants.filter((t) => getEffectiveSubscriptionState(t) === 'active');
  const totalVisits = state.tenants.reduce((sum, t) => sum + (t.visitCount || 0), 0);
  const totalPaidInvoicesTRY = (state.invoices || [])
    .filter((i) => i.status === 'paid')
    .reduce((sum, i) => sum + i.amountTRY, 0);
  const totalPaidPair = fmtPair(totalPaidInvoicesTRY);

  // Plan distribution & MRR
  const planRows = state.plans.map((plan) => {
    const count = state.tenants.filter((t) => t.planId === plan.id).length;
    const activeCount = activeTenants.filter((t) => t.planId === plan.id).length;
    const mrr = activeCount * plan.priceMonthlyTRY;
    return { plan, count, activeCount, mrr };
  });
  const maxMrr = Math.max(1, ...planRows.map((r) => r.mrr));

  // Category distribution
  const catMap = new Map<string, number>();
  state.tenants.forEach((t) => {
    catMap.set(t.category, (catMap.get(t.category) || 0) + 1);
  });
  const categoryRows = Array.from(catMap.entries()).sort((a, b) => b[1] - a[1]);
  const maxCat = Math.max(1, ...categoryRows.map((c) => c[1]));

  // Top activated modules
  const moduleStats = (state.modules || [])
    .map((m) => {
      const count = state.tenants.filter((t) => {
        if (m.key === 'booking_whatsapp') return t.permissions?.bookingChannel === 'whatsapp';
        if (m.key === 'booking_platform') return t.permissions?.bookingChannel === 'platform';
        return Boolean(
          t.permissions?.[m.key as keyof typeof t.permissions]
        );
      }).length;
      return { mod: m, count };
    })
    .sort((a, b) => b.count - a.count);

  // Expiring soon or expired watchlist
  const watchlist = state.tenants
    .filter((t) => {
      const eff = getEffectiveSubscriptionState(t);
      const rem = daysRemaining(t.subscriptionEnd);
      return eff !== 'active' || rem <= 25;
    })
    .sort((a, b) => daysRemaining(a.subscriptionEnd) - daysRemaining(b.subscriptionEnd));

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`border rounded-xl p-5 ${cardBg}`}>
          <p className={`text-xs font-medium ${mutedText}`}>إجمالي التحصيل الموثّق</p>
          <p className="text-2xl font-extrabold text-emerald-500 font-mono-num mt-2" dir="ltr">
            {totalPaidPair.primary}
          </p>
          <p className={`text-[11px] font-mono-num mt-0.5 ${mutedText}`} dir="ltr">
            ≈ {totalPaidPair.secondary}
          </p>
        </div>
        <div className={`border rounded-xl p-5 ${cardBg}`}>
          <p className={`text-xs font-medium ${mutedText}`}>المواقع النشطة / الإجمالي</p>
          <p className="text-2xl font-extrabold font-mono-num mt-2">
            {activeTenants.length}{' '}
            <span className={`text-sm font-semibold ${mutedText}`}>/ {state.tenants.length}</span>
          </p>
        </div>
        <div className={`border rounded-xl p-5 ${cardBg}`}>
          <p className={`text-xs font-medium ${mutedText}`}>إجمالي زيارات مواقع العملاء</p>
          <p className="text-2xl font-extrabold text-amber-500 font-mono-num mt-2">
            {formatLatinNumber(totalVisits)}
          </p>
        </div>
        <div className={`border rounded-xl p-5 ${cardBg}`}>
          <p className={`text-xs font-medium ${mutedText}`}>إجمالي الحجوزات بالمنصة</p>
          <p className="text-2xl font-extrabold font-mono-num mt-2">{state.bookings.length}</p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Revenue by Plan */}
        <div className={`border rounded-xl p-6 space-y-5 ${cardBg}`}>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-extrabold">الدخل الشهري المتكرر حسب الباقة ($ / ₺)</h3>
          </div>

          <div className="space-y-4">
            {planRows.map(({ plan, count, activeCount, mrr }) => {
              const rowPair = fmtPair(mrr);
              return (
                <div key={plan.id} className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">{plan.name}</span>
                    <span className="font-mono-num font-extrabold text-amber-500" dir="ltr">
                      {rowPair.primary} ({rowPair.secondary}) · {activeCount}/{count}
                    </span>
                  </div>
                  <div className={`h-2.5 rounded-full overflow-hidden ${barTrack}`}>
                    <div
                      className="h-full bg-gradient-to-l from-amber-500 to-amber-600 rounded-full transition-all"
                      style={{ width: `${Math.max(6, Math.round((mrr / maxMrr) * 100))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Distribution by Profession */}
        <div className={`border rounded-xl p-6 space-y-5 ${cardBg}`}>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-extrabold">توزيع مواقع العملاء حسب التخصص</h3>
          </div>

          <div className="space-y-3.5">
            {categoryRows.map(([cat, count]) => (
              <div key={cat} className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{cat}</span>
                  <span className="font-mono-num font-bold">{count} موقع</span>
                </div>
                <div className={`h-2 rounded-full overflow-hidden ${barTrack}`}>
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${Math.max(10, Math.round((count / maxCat) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modules Popularity & Expiring Watchlist */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className={`border rounded-xl p-6 space-y-4 ${cardBg}`}>
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-extrabold">أكثر الوحدات والإضافات تفعيلاً</h3>
          </div>
          <div className={`divide-y ${isLight ? 'divide-slate-100' : 'divide-slate-800'}`}>
            {moduleStats.slice(0, 7).map(({ mod, count }) => {
              const modPair = fmtPair(mod.priceMonthlyTRY);
              return (
                <div key={mod.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold truncate">{mod.name}</p>
                    <p className={`text-[11px] font-mono-num ${mutedText}`} dir="ltr">
                      +{modPair.primary} ({modPair.secondary}) / شهر
                    </p>
                  </div>
                  <span className="font-mono-num font-extrabold text-amber-500 shrink-0">
                    {count} / {state.tenants.length}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className={`border rounded-xl p-6 space-y-4 ${cardBg}`}>
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-extrabold">متابعة الاشتراكات القريبة من الانتهاء</h3>
          </div>

          {watchlist.length === 0 ? (
            <p className={`text-xs py-6 text-center ${mutedText}`}>
              جميع اشتراكات المشتركين نشطة ومستقرة حالياً.
            </p>
          ) : (
            <div className={`divide-y ${borderCol}`}>
              {watchlist.map((t) => {
                const eff = getEffectiveSubscriptionState(t);
                const rem = daysRemaining(t.subscriptionEnd);
                return (
                  <div key={t.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold truncate">{t.name}</p>
                      <p className={`font-mono-num ${eff === 'active' ? 'text-amber-500' : 'text-rose-500'}`}>
                        {eff === 'suspended'
                          ? 'موقوف مؤقتاً'
                          : rem < 0
                          ? `منتهي منذ ${Math.abs(rem)} يوم (${t.subscriptionEnd})`
                          : `متبقي ${rem} يوم (${t.subscriptionEnd})`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onQuickExtend(t)}
                      className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold shrink-0 inline-flex items-center gap-1"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>تمديد</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
