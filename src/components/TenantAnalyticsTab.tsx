import React from 'react';
import { Booking, PlatformState, Tenant, TrafficSourceKey } from '../types';
import { DEFAULT_USD_TO_TRY_RATE, formatLatinNumber, formatMoneyPair } from '../utils/formatters';
import { TRAFFIC_SOURCE_META } from '../utils/tenantExtras';
import { BarChart3, CheckCircle2, Clock, Compass, Filter, Globe, Lock, MessageCircle, MousePointerClick, TrendingUp, Users } from 'lucide-react';
import { mergeFunnelMetrics, mergeLinkClickMetrics } from '../utils/funnelTracker';
import { LinkClickKey } from '../types';

const LINK_CLICK_META: Record<LinkClickKey, { label: string; colorClass: string; barColor: string }> = {
  whatsapp: { label: 'واتساب', colorClass: 'text-emerald-400', barColor: 'bg-emerald-500' },
  phone: { label: 'اتصال هاتفي', colorClass: 'text-sky-400', barColor: 'bg-sky-500' },
  instagram: { label: 'إنستغرام', colorClass: 'text-pink-400', barColor: 'bg-pink-500' },
  facebook: { label: 'فيسبوك', colorClass: 'text-blue-400', barColor: 'bg-blue-500' },
  tiktok: { label: 'تيك توك', colorClass: 'text-cyan-400', barColor: 'bg-cyan-400' },
  maps: { label: 'خرائط الموقع', colorClass: 'text-amber-400', barColor: 'bg-amber-500' },
  website: { label: 'الموقع الخارجي', colorClass: 'text-violet-400', barColor: 'bg-violet-500' },
  booking: { label: 'زر الحجز', colorClass: 'text-orange-400', barColor: 'bg-orange-500' },
  share: { label: 'مشاركة الصفحة', colorClass: 'text-teal-400', barColor: 'bg-teal-500' },
  vcard: { label: 'حفظ جهة الاتصال', colorClass: 'text-indigo-400', barColor: 'bg-indigo-500' },
};

function resolveCountryLabel(code: string): string {
  try {
    const names = new Intl.DisplayNames(['ar'], { type: 'region' });
    return names.of(code.toUpperCase()) || code;
  } catch {
    return code;
  }
}

const WEEKDAY_LABELS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

interface TenantAnalyticsTabProps {
  tenant: Tenant;
  bookings: Booking[];
  state: PlatformState;
  canViewAnalytics: boolean;
}

export const TenantAnalyticsTab: React.FC<TenantAnalyticsTabProps> = ({
  tenant,
  bookings,
  state,
  canViewAnalytics,
}) => {
  const analyticsMod = (state.modules || []).find((m) => m.key === 'allowAnalytics');
  const exchangeRate = state.settings.usdToTryRate || DEFAULT_USD_TO_TRY_RATE;
  const primaryCurrency = state.settings.currencyDefault || 'USD';
  const analyticsPricePair = analyticsMod
    ? formatMoneyPair(analyticsMod.priceMonthlyTRY, primaryCurrency, exchangeRate)
    : null;

  if (!canViewAnalytics) {
    return (
      <div className="bg-slate-900 border border-amber-500/40 rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold text-amber-400">
              <Lock className="w-4 h-4" />
              <span dir="ltr">
                تحليلات برو{' '}
                {analyticsPricePair
                  ? `(${analyticsPricePair.primary} · ${analyticsPricePair.secondary} / شهرياً)`
                  : ''}
              </span>
            </div>
            <h2 className="text-lg font-extrabold text-white">
              التقارير الذكية وإحصائيات الإيرادات ($ / ₺)
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              تعرّف على أكثر الخدمات طلباً، الإيراد التقديري بالدولار الأمريكي مع التحويل التلقائي لليرة التركية، نسب التأكيد والإلغاء، وأداء فريق العمل في لوحة واحدة واضحة.
            </p>
          </div>
          <a
            href={`https://wa.me/${state.settings.supportWhatsapp}?text=${encodeURIComponent(
              `مرحباً إدارة ${state.settings.platformName}، أرغب بتفعيل وحدة «التقارير الذكية والإحصائيات» لنشاطي: ${tenant.name}`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-2 shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
            <span>طلب تفعيل التقارير عبر واتساب</span>
          </a>
        </div>
      </div>
    );
  }

  const totalBookings = bookings.length;
  const activeBookings = bookings.filter((b) => b.status === 'confirmed' || b.status === 'completed');
  const pendingBookings = bookings.filter((b) => b.status === 'pending');
  const cancelledBookings = bookings.filter((b) => b.status === 'cancelled');

  const estimatedRevenueTRY = activeBookings.reduce((sum, b) => sum + (b.priceTRY || 0), 0);
  const potentialRevenueTRY = bookings
    .filter((b) => b.status !== 'cancelled')
    .reduce((sum, b) => sum + (b.priceTRY || 0), 0);
  const confirmationRate =
    totalBookings > 0 ? Math.round((activeBookings.length / totalBookings) * 100) : 0;

  // Group bookings by service
  const serviceMap = new Map<string, { title: string; count: number; revenueTRY: number }>();
  bookings.forEach((b) => {
    if (b.status === 'cancelled') return;
    const prev = serviceMap.get(b.serviceTitle) || {
      title: b.serviceTitle,
      count: 0,
      revenueTRY: 0,
    };
    prev.count += 1;
    prev.revenueTRY += b.priceTRY || 0;
    serviceMap.set(b.serviceTitle, prev);
  });
  const topServices = Array.from(serviceMap.values()).sort((a, b) => b.count - a.count);
  const maxServiceCount = topServices[0]?.count || 1;

  // Group bookings by specialist if any
  const staffMap = new Map<string, { name: string; count: number; revenueTRY: number }>();
  bookings.forEach((b) => {
    if (b.status === 'cancelled' || !b.staffMemberName) return;
    const prev = staffMap.get(b.staffMemberName) || {
      name: b.staffMemberName,
      count: 0,
      revenueTRY: 0,
    };
    prev.count += 1;
    prev.revenueTRY += b.priceTRY || 0;
    staffMap.set(b.staffMemberName, prev);
  });
  const staffStats = Array.from(staffMap.values()).sort((a, b) => b.count - a.count);

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>الإيراد المؤكد والمكتمل</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          {(() => {
            const confirmedPair = formatMoneyPair(estimatedRevenueTRY, primaryCurrency, exchangeRate);
            const potentialPair = formatMoneyPair(potentialRevenueTRY, primaryCurrency, exchangeRate);
            return (
              <>
                <p className="text-2xl font-extrabold text-emerald-400 font-mono-num pt-1" dir="ltr">
                  {confirmedPair.primary}
                </p>
                <p className="text-[11px] text-slate-400 font-mono-num" dir="ltr">
                  ≈ {confirmedPair.secondary} · المتوقع: {potentialPair.primary}
                </p>
              </>
            );
          })()}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>نسبة تأكيد المواعيد</span>
            <CheckCircle2 className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-extrabold text-amber-400 font-mono-num pt-1">
            {confirmationRate}%
          </p>
          <p className="text-[11px] text-slate-400">
            {activeBookings.length} مؤكد/مكتمل من أصل {totalBookings}
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>زيارات الموقع العام</span>
            <BarChart3 className="w-4 h-4 text-cyan-400" />
          </div>
          <p className="text-2xl font-extrabold text-white font-mono-num pt-1">
            {formatLatinNumber(tenant.visitCount)}
          </p>
          <p className="text-[11px] text-slate-400">
            {tenant.services.filter((s) => s.active).length} خدمة مفعّلة
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>توزيع الحالات</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-extrabold text-white font-mono-num pt-1">
            {totalBookings}
          </p>
          <p className="text-[11px] text-slate-400">
            {pendingBookings.length} انتظار · {cancelledBookings.length} ملغي
          </p>
        </div>
      </div>

      {/* Real Visitor & Link Clicks KPI Summary */}
      {(() => {
        const insights = tenant.visitInsights;
        const dailyValues = Object.values(insights?.daily || {}).filter((v) => Number(v) > 0);
        const activeDays = Math.max(1, dailyValues.length);
        const totalVisitsSafe = Math.max(0, Number(tenant.visitCount) || 0);
        const avgDailyViews =
          totalVisitsSafe > 0
            ? dailyValues.length > 0
              ? dailyValues.reduce((s, v) => s + Number(v), 0) / activeDays
              : totalVisitsSafe
            : 0;

        const countryEntries = Object.entries(insights?.countries || {})
          .map(([code, count]) => ({ code, count: Math.max(0, Number(count) || 0) }))
          .filter((item) => item.count > 0)
          .sort((a, b) => b.count - a.count);
        const topCountry = countryEntries[0];

        const clickMetrics = mergeLinkClickMetrics(tenant.id, insights);
        const linkEntries = (Object.entries(clickMetrics.byKey) as Array<[LinkClickKey, number]>)
          .filter(([, count]) => count > 0)
          .sort((a, b) => b[1] - a[1]);
        const topLink = linkEntries[0];
        const ctrPct =
          totalVisitsSafe > 0
            ? Math.min(100, Math.round((clickMetrics.total / totalVisitsSafe) * 1000) / 10)
            : 0;

        return (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>متوسط المشاهدات يومياً</span>
                <BarChart3 className="w-4 h-4 text-sky-400" />
              </div>
              <p className="text-2xl font-extrabold text-sky-400 font-mono-num pt-1" dir="ltr">
                {formatLatinNumber(avgDailyViews, avgDailyViews % 1 === 0 ? 0 : 1)}
              </p>
              <p className="text-[11px] text-slate-400">
                {dailyValues.length > 0 ? `خلال ${dailyValues.length} يوم نشط` : 'تُحتسب كل جلسة 30 دقيقة كزيارة واحدة'}
              </p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>أعلى دولة بالمشاهدات</span>
                <Globe className="w-4 h-4 text-violet-400" />
              </div>
              <p className="text-xl font-extrabold text-white pt-1 truncate">
                {topCountry ? resolveCountryLabel(topCountry.code) : '—'}
              </p>
              <p className="text-[11px] text-slate-400 font-mono-num">
                {topCountry ? `${formatLatinNumber(topCountry.count)} زيارة` : 'بانتظار رصد الموقع الجغرافي'}
              </p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>إجمالي نقرات الروابط</span>
                <MousePointerClick className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-extrabold text-emerald-400 font-mono-num pt-1" dir="ltr">
                {formatLatinNumber(clickMetrics.total)}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {topLink
                  ? `الأكثر: ${LINK_CLICK_META[topLink[0]]?.label || topLink[0]} (${formatLatinNumber(topLink[1])})`
                  : 'لم تُسجَّل نقرات بعد'}
              </p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>معدل النقر إلى الزيارة (CTR)</span>
                <TrendingUp className="w-4 h-4 text-amber-400" />
              </div>
              <p className="text-2xl font-extrabold text-amber-400 font-mono-num pt-1" dir="ltr">
                {ctrPct}%
              </p>
              <p className="text-[11px] text-slate-400">
                نسبة النقرات الفعلية من إجمالي الزيارات
              </p>
            </div>
          </div>
        );
      })()}

      {/* Built-in Free Visitor Conversion Funnel (Zero External Account Needed) */}
      {(() => {
        const funnel = mergeFunnelMetrics(tenant.id, tenant.visitInsights);
        const visits = Math.max(tenant.visitCount || 0, funnel.serviceViews, funnel.bookingStarted, totalBookings);
        const engaged = Math.max(funnel.serviceViews, funnel.bookingStarted + funnel.whatsappClicks, totalBookings);
        const intentCount = Math.max(funnel.bookingStarted + funnel.whatsappClicks, totalBookings);
        const overallConversion =
          visits > 0 ? Math.min(100, Math.round((totalBookings / visits) * 100)) : 0;

        const steps = [
          {
            label: 'زيارات الموقع',
            count: visits,
            barColor: 'bg-sky-500',
            hint: 'إجمالي الزوار الذين فتحوا صفحتك',
          },
          {
            label: 'تصفّح الخدمات',
            count: engaged,
            barColor: 'bg-amber-500',
            hint: 'زوار تفاعلوا مع بطاقات الخدمات',
          },
          {
            label: 'بدء الحجز / واتساب',
            count: intentCount,
            barColor: 'bg-orange-500',
            hint: `${formatLatinNumber(funnel.bookingStarted)} نموذج حجز · ${formatLatinNumber(funnel.whatsappClicks)} نقرة واتساب`,
          },
          {
            label: 'حجوزات مكتملة',
            count: totalBookings,
            barColor: 'bg-emerald-500',
            hint: `${activeBookings.length} مؤكد أو مكتمل`,
          },
        ];

        const baseMax = Math.max(1, visits);
        let insightMsg =
          'يبدأ رصد رحلة الزائر تلقائياً مع كل زيارة وتفاعل حقيقي على صفحتك.';
        if (visits >= 5 && totalBookings === 0 && funnel.whatsappClicks === 0) {
          insightMsg =
            'لديك زيارات بدون حجوزات أو نقرات تواصل بعد — جرّب إضافة عرض ترحيبي واضح أو تقليل خطوات الحجز.';
        } else if (funnel.whatsappClicks > totalBookings && funnel.whatsappClicks > 0) {
          insightMsg =
            'معظم زوارك يفضّلون التواصل عبر واتساب مباشرة مقارنة بنموذج الحجز — تأكد من سرعة الرد وتفعيل الرد التلقائي.';
        } else if (totalBookings > 0) {
          insightMsg = `نسبة تحويل الزوار إلى حجوزات حالياً ${overallConversion}% (${totalBookings} حجز من ${formatLatinNumber(visits)} زيارة).`;
        }

        return (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
              <div>
                <h3 className="text-sm font-bold text-white inline-flex items-center gap-2">
                  <Filter className="w-4 h-4 text-amber-400" />
                  <span>مسار تحويل الزوار (Conversion Funnel)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  تتبّع مجاني ومباشر لرحلة العميل من لحظة دخول الموقع حتى إتمام الحجز أو التواصل.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs shrink-0">
                <MousePointerClick className="w-4 h-4 text-emerald-400" />
                <span className="text-slate-400">معدل التحويل:</span>
                <span className="font-mono-num font-extrabold text-emerald-400 text-sm" dir="ltr">
                  {overallConversion}%
                </span>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {steps.map((step, idx) => {
                const pct = visits > 0 ? Math.min(100, Math.round((step.count / baseMax) * 100)) : 0;
                return (
                  <div
                    key={step.label}
                    className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-200">
                        0{idx + 1}. {step.label}
                      </span>
                      <span className="font-mono-num text-[11px] text-slate-400" dir="ltr">
                        {pct}%
                      </span>
                    </div>
                    <p className="text-2xl font-extrabold text-white font-mono-num" dir="ltr">
                      {formatLatinNumber(step.count)}
                    </p>
                    <div className="h-2 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${step.barColor}`}
                        style={{ width: `${step.count > 0 ? Math.max(8, pct) : 0}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{step.hint}</p>
                  </div>
                );
              })}
            </div>

            <p className="text-xs text-slate-300 leading-relaxed pt-1">{insightMsg}</p>
          </div>
        );
      })()}

      {/* Top Services Breakdown */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
          <div className="border-b border-slate-800 pb-3">
            <h3 className="text-sm font-bold text-white">أكثر الخدمات طلباً وإيراداً</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              ترتيب الخدمات حسب عدد الحجوزات الفعلية (غير الملغاة) وقيمتها بالدولار ($) والليرة التركية (₺).
            </p>
          </div>

          {topServices.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              لا توجد حجوزات كافية لعرض ترتيب الخدمات بعد.
            </p>
          ) : (
            <div className="space-y-4">
              {topServices.map((item) => {
                const widthPct = Math.max(12, Math.round((item.count / maxServiceCount) * 100));
                const revPair =
                  item.revenueTRY > 0
                    ? formatMoneyPair(item.revenueTRY, primaryCurrency, exchangeRate)
                    : null;
                return (
                  <div key={item.title} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-100 truncate">{item.title}</span>
                      <span className="font-mono-num text-amber-400 font-bold shrink-0" dir="ltr">
                        {item.count} حجز
                        {revPair ? ` · ${revPair.primary} (${revPair.secondary})` : ''}
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-amber-500 to-amber-400"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Status & Staff Performance */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
          <div className="border-b border-slate-800 pb-3">
            <h3 className="text-sm font-bold text-white">أداء المختصين وتوزيع الحجوزات</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              متابعة سريعة لحجوزات فريق العمل وحالات الطلبات.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
              <p className="text-emerald-400 font-mono-num font-extrabold text-lg">
                {activeBookings.length}
              </p>
              <p className="text-slate-400 mt-0.5">مؤكد ومكتمل</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
              <p className="text-amber-400 font-mono-num font-extrabold text-lg">
                {pendingBookings.length}
              </p>
              <p className="text-slate-400 mt-0.5">قيد الانتظار</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
              <p className="text-rose-400 font-mono-num font-extrabold text-lg">
                {cancelledBookings.length}
              </p>
              <p className="text-slate-400 mt-0.5">ملغي</p>
            </div>
          </div>

          {staffStats.length > 0 && (
            <div className="pt-3 border-t border-slate-800 space-y-2.5">
              <p className="text-xs font-bold text-slate-300">حجوزات فريق العمل:</p>
              {staffStats.map((st) => {
                const stPair =
                  st.revenueTRY > 0
                    ? formatMoneyPair(st.revenueTRY, primaryCurrency, exchangeRate)
                    : null;
                return (
                  <div
                    key={st.name}
                    className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-xs"
                  >
                    <span className="font-bold text-white">{st.name}</span>
                    <span className="font-mono-num text-amber-400 font-bold" dir="ltr">
                      {st.count} موعد
                      {stPair ? ` · ${stPair.primary} (${stPair.secondary})` : ''}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Peak Hours & Traffic Sources Insights (real tracked data only) */}
      {(() => {
        const insights = tenant.visitInsights;
        const rawSources = insights?.sources || {};
        const rawHours = insights?.hours || {};
        const rawWeekdays = insights?.weekdays || {};

        const sourceEntries = (Object.keys(rawSources) as TrafficSourceKey[])
          .map((key) => ({ key, count: Math.max(0, Number(rawSources[key]) || 0) }))
          .filter((item) => item.count > 0)
          .sort((a, b) => b.count - a.count);
        const totalSourceVisits = sourceEntries.reduce((sum, item) => sum + item.count, 0);

        const weekdayStats = WEEKDAY_LABELS.map((label, dayIdx) => ({
          dayIdx,
          label,
          count: Math.max(0, Number(rawWeekdays[String(dayIdx)]) || 0),
        }));
        const maxDayCount = Math.max(1, ...weekdayStats.map((d) => d.count));
        const busiestDay = [...weekdayStats].sort((a, b) => b.count - a.count)[0];
        const totalDayVisits = weekdayStats.reduce((sum, d) => sum + d.count, 0);

        const hourEntries = Object.entries(rawHours)
          .map(([h, c]) => ({ hour: Number(h), count: Math.max(0, Number(c) || 0) }))
          .filter((item) => !Number.isNaN(item.hour) && item.hour >= 0 && item.hour <= 23 && item.count > 0)
          .sort((a, b) => b.count - a.count);
        const busiestHour = hourEntries[0];

        const format12Hour = (h24: number) => {
          const normalized = ((h24 % 24) + 24) % 24;
          const period = normalized < 12 ? 'ص' : 'م';
          const h12 = normalized % 12 === 0 ? 12 : normalized % 12;
          return `${h12}:00 ${period}`;
        };

        const formatHourRange = (hour: number) =>
          `${format12Hour(hour)} – ${format12Hour((hour + 1) % 24)}`;

        return (
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Traffic Sources */}
            <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white inline-flex items-center gap-2">
                    <Compass className="w-4 h-4 text-cyan-400" />
                    <span>مصادر الزيارات</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    من أين يصل زوار موقعك فعلياً (إنستغرام، واتساب، جوجل، دخول مباشر).
                  </p>
                </div>
                {totalSourceVisits > 0 && (
                  <span className="text-[11px] font-mono-num text-cyan-400 font-bold">
                    {formatLatinNumber(totalSourceVisits)} زيارة مرصودة
                  </span>
                )}
              </div>

              {sourceEntries.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center leading-relaxed">
                  لم تُرصد مصادر زيارات بعد. بمجرد زيارة موقعك عبر الروابط أو السوشيال ميديا ستظهر النسب الحقيقية هنا تلقائياً.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {sourceEntries.map((item) => {
                    const meta = TRAFFIC_SOURCE_META[item.key] || TRAFFIC_SOURCE_META.other;
                    const pct = Math.round((item.count / totalSourceVisits) * 100);
                    return (
                      <div key={item.key} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className={`font-bold ${meta.colorClass}`}>{meta.label}</span>
                          <span className="font-mono-num text-slate-200 font-bold" dir="ltr">
                            {formatLatinNumber(item.count)} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${meta.barColor}`}
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Peak Days & Hours */}
            <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
              <div className="border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-white inline-flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <span>أوقات وأيام الذروة</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  أكثر الأوقات نشاطاً لتعرف متى تطلق عروضك وإعلاناتك.
                </p>
              </div>

              {totalDayVisits === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center leading-relaxed">
                  لا توجد بيانات كافية لأوقات الذروة بعد. تبدأ الإحصائية بالامتلاء مع أول زيارة حية لموقعك.
                </p>
              ) : (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                      <p className="text-slate-400">أكثر يوم نشاطاً</p>
                      <p className="text-base font-extrabold text-amber-400">
                        {busiestDay?.count > 0 ? busiestDay.label : '—'}
                      </p>
                      {busiestDay?.count > 0 && (
                        <p className="text-[11px] text-slate-400 font-mono-num">
                          {formatLatinNumber(busiestDay.count)} زيارة
                        </p>
                      )}
                    </div>
                    <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                      <p className="text-slate-400">ساعة الذروة</p>
                      <p className="text-base font-extrabold text-emerald-400 font-mono-num">
                        {busiestHour ? formatHourRange(busiestHour.hour) : '—'}
                      </p>
                      {busiestHour && (
                        <p className="text-[11px] text-slate-400 font-mono-num">
                          {formatLatinNumber(busiestHour.count)} زيارة
                        </p>
                      )}
                    </div>
                  </div>

                  {/* 7-day bar strip */}
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold text-slate-300">توزيع الزيارات حسب أيام الأسبوع:</p>
                    <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
                      {weekdayStats.map((d) => {
                        const heightPct = d.count > 0 ? Math.max(12, Math.round((d.count / maxDayCount) * 100)) : 4;
                        const isTop = busiestDay && d.dayIdx === busiestDay.dayIdx && d.count > 0;
                        return (
                          <div key={d.dayIdx} className="flex flex-col items-center gap-1.5 h-full justify-end">
                            <span className="text-[10px] font-mono-num text-slate-400">
                              {d.count > 0 ? formatLatinNumber(d.count) : ''}
                            </span>
                            <div className="w-full flex-1 bg-slate-950 border border-slate-800 rounded-md flex items-end overflow-hidden p-0.5">
                              <div
                                className={`w-full rounded-sm ${isTop ? 'bg-amber-400' : 'bg-cyan-500/75'}`}
                                style={{ height: `${heightPct}%` }}
                              />
                            </div>
                            <span className="text-[10px] text-slate-400 truncate max-w-full">
                              {d.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Link Clicks Breakdown & Visitors by Geography */}
      {(() => {
        const insights = tenant.visitInsights;
        const clickMetrics = mergeLinkClickMetrics(tenant.id, insights);
        const linkEntries = (Object.entries(clickMetrics.byKey) as Array<[LinkClickKey, number]>)
          .filter(([, count]) => count > 0)
          .sort((a, b) => b[1] - a[1]);
        const maxLinkClicks = linkEntries[0]?.[1] || 1;

        const countryEntries = Object.entries(insights?.countries || {})
          .map(([code, count]) => ({ code, count: Math.max(0, Number(count) || 0) }))
          .filter((item) => item.count > 0)
          .sort((a, b) => b.count - a.count)
          .slice(0, 8);
        const totalCountryVisits = countryEntries.reduce((s, item) => s + item.count, 0);

        return (
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white inline-flex items-center gap-2">
                    <MousePointerClick className="w-4 h-4 text-emerald-400" />
                    <span>إحصائيات الروابط والأيقونات</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    عدد النقرات الحقيقية على أزرار التواصل والسوشيال ميديا والخرائط.
                  </p>
                </div>
                {clickMetrics.total > 0 && (
                  <span className="text-[11px] font-mono-num text-emerald-400 font-bold">
                    {formatLatinNumber(clickMetrics.total)} نقرة
                  </span>
                )}
              </div>

              {linkEntries.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center leading-relaxed">
                  لا توجد نقرات روابط مرصودة بعد. بمجرد نقر الزوار على واتساب أو الاتصال أو السوشيال ميديا ستظهر هنا تلقائياً.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {linkEntries.map(([key, count]) => {
                    const meta = LINK_CLICK_META[key] || {
                      label: key,
                      colorClass: 'text-slate-200',
                      barColor: 'bg-slate-400',
                    };
                    const widthPct = Math.max(6, Math.round((count / maxLinkClicks) * 100));
                    return (
                      <div key={key} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className={`font-bold ${meta.colorClass}`}>{meta.label}</span>
                          <span className="font-mono-num text-slate-200 font-bold" dir="ltr">
                            {formatLatinNumber(count)} نقرة
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${meta.barColor}`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white inline-flex items-center gap-2">
                    <Globe className="w-4 h-4 text-violet-400" />
                    <span>الزوار حسب الموقع الجغرافي</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    توزيع الزيارات الفعلية حسب الدولة (مع تجاهل الروبوتات والجلسات المكررة خلال 30 دقيقة).
                  </p>
                </div>
                {totalCountryVisits > 0 && (
                  <span className="text-[11px] font-mono-num text-violet-400 font-bold">
                    {formatLatinNumber(totalCountryVisits)} زيارة
                  </span>
                )}
              </div>

              {countryEntries.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center leading-relaxed">
                  لم تُرصد بيانات دول بعد. تتجمع البيانات تلقائياً عبر ترويسات السيرفر عند زيارة الموقع من النطاق المنشور.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {countryEntries.map((item) => {
                    const pct = Math.round((item.count / Math.max(1, totalCountryVisits)) * 100);
                    return (
                      <div key={item.code} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-slate-100">
                            {resolveCountryLabel(item.code)}{' '}
                            <span className="text-[10px] font-mono-num text-slate-400">({item.code})</span>
                          </span>
                          <span className="font-mono-num text-slate-200 font-bold" dir="ltr">
                            {formatLatinNumber(item.count)} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-violet-500"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
