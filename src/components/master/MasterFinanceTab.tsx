import React, { useState } from 'react';
import { InvoiceRecord, InvoiceStatus, PaymentMethod, PlatformState, Tenant } from '../../types';
import {
  appendAuditLog,
  createInvoiceRecord,
  daysRemaining,
  getEffectiveSubscriptionState,
} from '../../store/platformStore';
import { DEFAULT_USD_TO_TRY_RATE, formatMoneyPair } from '../../utils/formatters';
import {
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  MessageCircle,
  Plus,
  Printer,
  Receipt,
  Search,
  X,
} from 'lucide-react';

interface MasterFinanceTabProps {
  state: PlatformState;
  isLight: boolean;
  onUpdateState: (next: PlatformState) => void;
  onNotify: (msg: string) => void;
}

const STATUS_META: Record<InvoiceStatus, { label: string; color: string }> = {
  paid: { label: 'مدفوعة', color: 'text-emerald-500' },
  pending: { label: 'قيد التحصيل', color: 'text-amber-500' },
  overdue: { label: 'متأخرة', color: 'text-rose-500' },
};

export const MasterFinanceTab: React.FC<MasterFinanceTabProps> = ({
  state,
  isLight,
  onUpdateState,
  onNotify,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [query, setQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [printInvoice, setPrintInvoice] = useState<InvoiceRecord | null>(null);
  const [reminderFilter, setReminderFilter] = useState<'all' | 'expired' | 'urgent' | 'upcoming'>('all');
  const [sentReminders, setSentReminders] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem('sp_sent_expiry_reminders_v1');
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  const [selTenantId, setSelTenantId] = useState(state.tenants[0]?.id || '');
  const [amountTRY, setAmountTRY] = useState(850);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('تحويل بنكي');
  const [invStatus, setInvStatus] = useState<InvoiceStatus>('paid');
  const [periodLabel, setPeriodLabel] = useState('اشتراك شهري');
  const [notes, setNotes] = useState('');

  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-900 border-slate-800 text-slate-100';
  const inputBg = isLight
    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
    : 'bg-slate-950 border-slate-700 text-white placeholder:text-slate-500';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';
  const borderCol = isLight ? 'border-slate-200' : 'border-slate-800';

  const exchangeRate = state.settings.usdToTryRate || DEFAULT_USD_TO_TRY_RATE;
  const primaryCurrency = state.settings.currencyDefault || 'USD';
  const fmtPair = (tryAmt: number) => formatMoneyPair(tryAmt, primaryCurrency, exchangeRate);

  const invoices = state.invoices || [];
  const totalCollectedTRY = invoices
    .filter((i) => i.status === 'paid')
    .reduce((sum, i) => sum + i.amountTRY, 0);
  const totalPendingTRY = invoices
    .filter((i) => i.status !== 'paid')
    .reduce((sum, i) => sum + i.amountTRY, 0);
  const estimatedMRR = state.tenants
    .filter((t) => getEffectiveSubscriptionState(t) === 'active')
    .reduce((sum, t) => {
      const plan = state.plans.find((p) => p.id === t.planId);
      return sum + (plan?.priceMonthlyTRY || 0);
    }, 0);

  const filtered = invoices.filter((inv) => {
    if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      inv.invoiceNumber.toLowerCase().includes(q) ||
      inv.tenantName.toLowerCase().includes(q) ||
      inv.periodLabel.toLowerCase().includes(q)
    );
  });

  const handleCreateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const tenant = state.tenants.find((t) => t.id === selTenantId);
    if (!tenant || amountTRY <= 0) return;
    const plan = state.plans.find((p) => p.id === tenant.planId);

    const withInvoice = createInvoiceRecord(state, {
      tenantId: tenant.id,
      tenantName: tenant.name,
      planId: tenant.planId,
      planName: plan?.name || tenant.planId,
      amountTRY: Number(amountTRY),
      paymentMethod,
      status: invStatus,
      periodLabel: periodLabel.trim() || 'اشتراك منصة',
      notes: notes.trim() || undefined,
    });

    const createdPair = fmtPair(Number(amountTRY));
    const withLog = appendAuditLog(withInvoice, {
      actor: 'مدير المنصة (Master)',
      action: 'إصدار فاتورة مالية',
      target: tenant.name,
      details: `بقيمة ${createdPair.primary} (${createdPair.secondary}) — ${STATUS_META[invStatus].label} · ${paymentMethod}`,
      severity: invStatus === 'paid' ? 'success' : 'info',
    });

    onUpdateState(withLog);
    setShowCreateModal(false);
    setNotes('');
    onNotify(`تم إصدار الفاتورة بمبلغ ${createdPair.primary} (${createdPair.secondary}) بنجاح.`);
  };

  const handleUpdateInvoiceStatus = (inv: InvoiceRecord, nextStatus: InvoiceStatus) => {
    const nextInvoices = invoices.map((i) =>
      i.id === inv.id ? { ...i, status: nextStatus } : i
    );
    const invPair = fmtPair(inv.amountTRY);
    const nextState = appendAuditLog(
      { ...state, invoices: nextInvoices },
      {
        actor: 'مدير المنصة (Master)',
        action: 'تحديث حالة فاتورة',
        target: `${inv.invoiceNumber} — ${inv.tenantName}`,
        details: `تم تغيير الحالة إلى «${STATUS_META[nextStatus].label}» (${invPair.primary} · ${invPair.secondary})`,
        severity: nextStatus === 'paid' ? 'success' : 'warning',
      }
    );
    onUpdateState(nextState);
    onNotify(`تم تحديث الفاتورة ${inv.invoiceNumber} إلى «${STATUS_META[nextStatus].label}».`);
  };

  const collectedPair = fmtPair(totalCollectedTRY);
  const pendingPair = fmtPair(totalPendingTRY);
  const mrrPair = fmtPair(estimatedMRR);

  const buildInvoiceWhatsAppUrl = (inv: InvoiceRecord): string => {
    const tenant = state.tenants.find((t) => t.id === inv.tenantId);
    const digits = (tenant?.whatsapp || tenant?.phone || '').replace(/[^0-9]/g, '');
    const pair = fmtPair(inv.amountTRY);
    const siteLink = tenant?.customDomain
      ? `https://${tenant.customDomain}`
      : tenant?.slug
      ? `${typeof window !== 'undefined' ? window.location.origin : ''}/booking-view/?slug=${tenant.slug}`
      : '';
    const msg =
      `مرحباً ${inv.tenantName}،\n` +
      `نرسل لكم تفاصيل الفاتورة من ${state.settings.platformName}:\n` +
      `• رقم الفاتورة: ${inv.invoiceNumber}\n` +
      `• البيان: ${inv.periodLabel} (${inv.planName})\n` +
      `• المبلغ: ${pair.primary} (≈ ${pair.secondary})\n` +
      `• طريقة الدفع: ${inv.paymentMethod}\n` +
      `• الحالة: ${STATUS_META[inv.status].label}\n` +
      `• التاريخ: ${inv.issuedAt}` +
      (inv.notes ? `\n• ملاحظات: ${inv.notes}` : '') +
      (siteLink ? `\n• رابط موقعكم: ${siteLink}` : '');
    return digits
      ? `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  };

  type ReminderTier = 'expired' | 'urgent' | 'upcoming';
  const markReminderSent = (key: string, sent: boolean) => {
    setSentReminders((prev) => {
      const next = { ...prev };
      if (sent) next[key] = true;
      else delete next[key];
      try {
        localStorage.setItem('sp_sent_expiry_reminders_v1', JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const reminderItems = state.tenants
    .filter((t) => t.subscriptionStatus !== 'suspended')
    .map((t) => {
      const rem = daysRemaining(t.subscriptionEnd);
      const eff = getEffectiveSubscriptionState(t);
      if (eff === 'suspended') return null;
      if (rem > 7 && eff === 'active') return null;
      const tier: ReminderTier =
        eff === 'expired' || rem < 0 ? 'expired' : rem <= 3 ? 'urgent' : 'upcoming';
      const planName = state.plans.find((p) => p.id === t.planId)?.name || t.planId;
      const key = `${t.id}|${t.subscriptionEnd}|${tier}`;
      return { tenant: t, rem, tier, planName, key };
    })
    .filter((x): x is { tenant: Tenant; rem: number; tier: ReminderTier; planName: string; key: string } => x !== null)
    .sort((a, b) => a.rem - b.rem);

  const expiredCount = reminderItems.filter((i) => i.tier === 'expired').length;
  const urgentCount = reminderItems.filter((i) => i.tier === 'urgent').length;
  const upcomingCount = reminderItems.filter((i) => i.tier === 'upcoming').length;
  const filteredReminders =
    reminderFilter === 'all' ? reminderItems : reminderItems.filter((i) => i.tier === reminderFilter);

  const buildReminderMessage = (item: { tenant: Tenant; rem: number; tier: ReminderTier; planName: string }) => {
    const mainPayUrl = (state.settings.mainStoreUrl || '').trim();
    const timingLine =
      item.rem < 0
        ? `نود تذكيركم بأن اشتراك موقعكم قد انتهى منذ ${Math.abs(item.rem)} يوم (بتاريخ ${item.tenant.subscriptionEnd}).`
        : item.rem === 0
        ? `نود تذكيركم بأن اشتراك موقعكم ينتهي اليوم (${item.tenant.subscriptionEnd}).`
        : `نود تذكيركم بأنه تبقّى ${item.rem} يوم على انتهاء اشتراك موقعكم (بتاريخ ${item.tenant.subscriptionEnd}).`;
    return (
      `مرحباً ${item.tenant.name}،\n` +
      `${timingLine}\n` +
      `• الباقة الحالية: ${item.planName}\n` +
      `• لتجديد الاشتراك ومتابعة الدفع عبر صفحتنا الرئيسية:\n${mainPayUrl || (typeof window !== 'undefined' ? window.location.origin : '')}\n` +
      `بعد إتمام الدفع أو طلب التجديد من لوحة التحكم سيتم تمديد موقعكم فوراً دون انقطاع.\n` +
      `شكراً لثقتكم بـ ${state.settings.platformName}.`
    );
  };

  const buildReminderWhatsAppUrl = (item: { tenant: Tenant; rem: number; tier: ReminderTier; planName: string }) => {
    const digits = (item.tenant.whatsapp || item.tenant.phone || '').replace(/[^0-9]/g, '');
    const msg = buildReminderMessage(item);
    return digits
      ? `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  };

  const buildReminderMailtoUrl = (item: { tenant: Tenant; rem: number; tier: ReminderTier; planName: string }) => {
    const subject =
      item.rem < 0
        ? `تذكير عاجل: انتهاء اشتراك موقع ${item.tenant.name}`
        : `تذكير تلقائي: تبقّى ${item.rem} يوم على انتهاء اشتراك ${item.tenant.name}`;
    return `mailto:${encodeURIComponent(item.tenant.ownerEmail)}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(buildReminderMessage(item))}`;
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`border rounded-xl p-5 ${cardBg}`}>
          <p className={`text-xs font-medium ${mutedText}`}>إجمالي الإيرادات المحصّلة</p>
          <p className="text-2xl font-extrabold text-emerald-500 font-mono-num mt-2" dir="ltr">
            {collectedPair.primary}
          </p>
          <p className={`text-[11px] font-mono-num mt-0.5 ${mutedText}`} dir="ltr">
            ≈ {collectedPair.secondary}
          </p>
        </div>
        <div className={`border rounded-xl p-5 ${cardBg}`}>
          <p className={`text-xs font-medium ${mutedText}`}>مبالغ قيد التحصيل / متأخرة</p>
          <p className="text-2xl font-extrabold text-amber-500 font-mono-num mt-2" dir="ltr">
            {pendingPair.primary}
          </p>
          <p className={`text-[11px] font-mono-num mt-0.5 ${mutedText}`} dir="ltr">
            ≈ {pendingPair.secondary}
          </p>
        </div>
        <div className={`border rounded-xl p-5 ${cardBg}`}>
          <p className={`text-xs font-medium ${mutedText}`}>الدخل الشهري المتكرر (MRR)</p>
          <p className="text-2xl font-extrabold font-mono-num mt-2" dir="ltr">
            {mrrPair.primary}
          </p>
          <p className={`text-[11px] font-mono-num mt-0.5 ${mutedText}`} dir="ltr">
            ≈ {mrrPair.secondary}
          </p>
        </div>
        <div className={`border rounded-xl p-5 ${cardBg}`}>
          <p className={`text-xs font-medium ${mutedText}`}>إجمالي الفواتير المسجّلة</p>
          <p className="text-2xl font-extrabold font-mono-num mt-2">{invoices.length}</p>
        </div>
      </div>

      {/* Automated Subscription Expiry Reminders Hub */}
      <div className={`border rounded-xl overflow-hidden ${cardBg}`}>
        <div className={`p-5 border-b ${borderCol} flex flex-col lg:flex-row lg:items-center justify-between gap-3`}>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold">مركز التذكيرات التلقائية لانتهاء الاشتراك</h3>
              <p className={`text-xs mt-0.5 ${mutedText}`}>
                يرصد تلقائياً الاشتراكات المنتهية أو المتبقّي عليها 7 أيام و3 أيام مع رسائل جاهزة للإرسال والدفع عبر صفحتكم الرئيسية.
              </p>
            </div>
          </div>

          <div className={`inline-flex flex-wrap items-center p-1 rounded-lg border text-xs ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
            {(
              [
                ['all', `الكل (${reminderItems.length})`],
                ['expired', `منتهي (${expiredCount})`],
                ['urgent', `≤ 3 أيام (${urgentCount})`],
                ['upcoming', `≤ 7 أيام (${upcomingCount})`],
              ] as const
            ).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setReminderFilter(tab)}
                className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap ${
                  reminderFilter === tab
                    ? 'bg-amber-500 text-slate-950 font-extrabold'
                    : `${mutedText} hover:text-amber-500`
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredReminders.length === 0 ? (
          <div className={`p-6 text-center text-xs ${mutedText}`}>
            لا توجد اشتراكات مستحقة للتذكير في هذا التصنيف حالياً.
          </div>
        ) : (
          <div className={`divide-y ${borderCol}`}>
            {filteredReminders.map((item) => {
              const isSent = Boolean(sentReminders[item.key]);
              const badgeCls =
                item.tier === 'expired'
                  ? 'bg-rose-500/15 text-rose-500'
                  : item.tier === 'urgent'
                  ? 'bg-orange-500/15 text-orange-500'
                  : 'bg-amber-500/15 text-amber-500';
              const badgeLabel =
                item.rem < 0
                  ? `انتهى منذ ${Math.abs(item.rem)} يوم`
                  : item.rem === 0
                  ? 'ينتهي اليوم'
                  : `تبقّى ${item.rem} يوم`;

              return (
                <div
                  key={item.key}
                  className={`p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-opacity ${
                    isSent ? 'opacity-65' : ''
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold truncate">{item.tenant.name}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${badgeCls}`}>
                        {badgeLabel}
                      </span>
                      {isSent && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-500">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>تم الإرسال لهذه الدورة</span>
                        </span>
                      )}
                    </div>
                    <p className={`text-xs ${mutedText}`}>
                      الباقة: <span className="font-semibold">{item.planName}</span> · تاريخ الانتهاء:{' '}
                      <span className="font-mono-num" dir="ltr">
                        {item.tenant.subscriptionEnd}
                      </span>
                      {item.tenant.ownerEmail ? ` · ${item.tenant.ownerEmail}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                      href={buildReminderWhatsAppUrl(item)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => markReminderSent(item.key, true)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>تذكير واتساب</span>
                    </a>
                    {item.tenant.ownerEmail && (
                      <a
                        href={buildReminderMailtoUrl(item)}
                        onClick={() => markReminderSent(item.key, true)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                          isLight
                            ? 'border-slate-300 text-slate-700 hover:bg-slate-50'
                            : 'border-slate-700 text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>بريد</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(buildReminderMessage(item));
                          onNotify(`تم نسخ رسالة التذكير الخاصة بـ ${item.tenant.name}.`);
                        } catch {
                          onNotify('تعذّر نسخ الرسالة تلقائياً.');
                        }
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 transition-colors ${
                        isLight
                          ? 'border-slate-300 text-slate-600 hover:bg-slate-50'
                          : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                      title="نسخ نص رسالة التذكير"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => markReminderSent(item.key, !isSent)}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 transition-colors ${
                        isSent
                          ? 'border-emerald-500/40 text-emerald-500 bg-emerald-500/10'
                          : isLight
                          ? 'border-slate-300 text-slate-600 hover:bg-slate-50'
                          : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{isSent ? 'مُرسل' : 'تحديد كمُرسل'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Filter & Actions Bar */}
      <div className={`border rounded-xl overflow-hidden ${cardBg}`}>
        <div className={`p-5 border-b ${borderCol} flex flex-col md:flex-row md:items-center justify-between gap-3`}>
          <div className="flex flex-wrap items-center gap-2">
            <div className={`inline-flex items-center p-1 rounded-lg border text-xs ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
              {(
                [
                  ['all', 'الكل'],
                  ['paid', 'مدفوعة'],
                  ['pending', 'قيد التحصيل'],
                  ['overdue', 'متأخرة'],
                ] as const
              ).map(([st, label]) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                    statusFilter === st
                      ? 'bg-amber-500 text-slate-950 font-extrabold'
                      : `${mutedText} hover:text-amber-500`
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute start-3 top-2.5" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="بحث برقم الفاتورة أو المشترك..."
                className={`ps-9 pe-3 py-2 text-xs border rounded-lg focus:outline-none focus:border-amber-500 w-56 ${inputBg}`}
              />
            </div>

            <button
              type="button"
              onClick={() => {
                const first = state.tenants[0];
                if (first) {
                  setSelTenantId(first.id);
                  const pl = state.plans.find((p) => p.id === first.planId);
                  setAmountTRY(pl?.priceMonthlyTRY || 850);
                }
                setShowCreateModal(true);
              }}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>إصدار فاتورة جديدة ($ / ₺)</span>
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className={`p-12 text-center text-sm ${mutedText}`}>
            لا توجد فواتير مطابقة للبحث الحالي.
          </div>
        ) : (
          <div className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-slate-800'}`}>
            {filtered.map((inv) => (
              <div
                key={inv.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-num font-extrabold text-amber-500">
                      {inv.invoiceNumber}
                    </span>
                    <span className={mutedText}>·</span>
                    <span className="font-bold text-sm">{inv.tenantName}</span>
                    <span className={mutedText}>·</span>
                    <span className={`font-bold ${STATUS_META[inv.status].color}`}>
                      {STATUS_META[inv.status].label}
                    </span>
                  </div>
                  <p className={mutedText}>
                    {inv.planName} · {inv.periodLabel} · {inv.paymentMethod} ·{' '}
                    <span className="font-mono-num">{inv.issuedAt}</span>
                  </p>
                  {inv.notes && <p className={mutedText}>ملاحظة: {inv.notes}</p>}
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  {(() => {
                    const rowPair = fmtPair(inv.amountTRY);
                    return (
                      <div className="text-start" dir="ltr">
                        <span className="text-base font-extrabold font-mono-num block leading-tight">
                          {rowPair.primary}
                        </span>
                        <span className={`text-[11px] font-mono-num ${mutedText}`}>
                          ≈ {rowPair.secondary}
                        </span>
                      </div>
                    );
                  })()}

                  {inv.status !== 'paid' && (
                    <button
                      type="button"
                      onClick={() => handleUpdateInvoiceStatus(inv, 'paid')}
                      className="px-3 py-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-500 border border-emerald-500/30 font-bold inline-flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>تأكيد التحصيل</span>
                    </button>
                  )}

                  {inv.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => handleUpdateInvoiceStatus(inv, 'overdue')}
                      className="px-2.5 py-1.5 rounded-md bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/30 font-semibold"
                    >
                      متأخرة
                    </button>
                  )}

                  <a
                    href={buildInvoiceWhatsAppUrl(inv)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-md bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-500 border border-emerald-500/30 font-bold inline-flex items-center gap-1.5"
                    title="إرسال تفاصيل الفاتورة للعميل عبر واتساب"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>واتساب</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => setPrintInvoice(inv)}
                    className={`px-3 py-1.5 rounded-md border font-semibold inline-flex items-center gap-1.5 ${
                      isLight
                        ? 'border-slate-300 hover:border-amber-500 text-slate-700'
                        : 'border-slate-700 hover:border-amber-500 text-slate-200'
                    }`}
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>طباعة</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Invoice Modal */}
      {showCreateModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className={`rounded-xl max-w-md w-full p-6 border shadow-2xl relative space-y-4 ${cardBg}`}>
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className={`absolute top-4 end-4 p-1.5 ${mutedText} hover:text-amber-500`}
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <Receipt className="w-5 h-5 text-amber-500" />
              <h3 className="text-base font-extrabold">إصدار فاتورة جديدة ($ / ₺)</h3>
            </div>

            <form onSubmit={handleCreateInvoice} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold mb-1">المشترك / الموقع</label>
                <select
                  value={selTenantId}
                  onChange={(e) => {
                    const tid = e.target.value;
                    setSelTenantId(tid);
                    const t = state.tenants.find((x) => x.id === tid);
                    const pl = state.plans.find((p) => p.id === t?.planId);
                    if (pl) setAmountTRY(pl.priceMonthlyTRY);
                  }}
                  className={`w-full px-3 py-2.5 border rounded-lg font-semibold ${inputBg}`}
                >
                  {state.tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">المبلغ بالليرة (₺)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    dir="ltr"
                    value={amountTRY}
                    onChange={(e) => setAmountTRY(Number(e.target.value))}
                    className={`w-full px-3 py-2.5 border rounded-lg font-mono-num text-start ${inputBg}`}
                  />
                  <p className={`text-[11px] font-mono-num mt-1 ${mutedText}`} dir="ltr">
                    ≈ {fmtPair(amountTRY).primary}
                  </p>
                </div>
                <div>
                  <label className="block font-semibold mb-1">طريقة الدفع</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className={`w-full px-3 py-2.5 border rounded-lg ${inputBg}`}
                  >
                    <option value="تحويل بنكي">تحويل بنكي (IBAN)</option>
                    <option value="نقدي">نقدي</option>
                    <option value="بطاقة ائتمان">بطاقة ائتمان</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">البيان / الفترة</label>
                  <input
                    type="text"
                    required
                    value={periodLabel}
                    onChange={(e) => setPeriodLabel(e.target.value)}
                    placeholder="اشتراك شهري / سنوي"
                    className={`w-full px-3 py-2.5 border rounded-lg ${inputBg}`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">حالة التحصيل</label>
                  <select
                    value={invStatus}
                    onChange={(e) => setInvStatus(e.target.value as InvoiceStatus)}
                    className={`w-full px-3 py-2.5 border rounded-lg ${inputBg}`}
                  >
                    <option value="paid">مدفوعة</option>
                    <option value="pending">قيد التحصيل</option>
                    <option value="overdue">متأخرة</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">ملاحظات (اختياري)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="رقم الإيصال البنكي أو تفاصيل إضافية..."
                  className={`w-full px-3 py-2.5 border rounded-lg ${inputBg}`}
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm"
              >
                حفظ وإصدار الفاتورة
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Printable Invoice Receipt Modal */}
      {printInvoice && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-xl max-w-lg w-full p-8 shadow-2xl relative space-y-6">
            <button
              type="button"
              onClick={() => setPrintInvoice(null)}
              className="no-print absolute top-4 end-4 p-1.5 text-slate-400 hover:text-slate-900"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {state.settings.platformName}
                </h3>
                <p className="text-xs text-slate-500">فاتورة اشتراك وخدمات إلكترونية</p>
              </div>
              <div className="text-end font-mono-num">
                <p className="text-sm font-extrabold text-amber-600">
                  {printInvoice.invoiceNumber}
                </p>
                <p className="text-xs text-slate-500">{printInvoice.issuedAt}</p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">العميل / الموقع</span>
                <span className="font-bold text-slate-900">{printInvoice.tenantName}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">الباقة</span>
                <span className="font-bold text-slate-900">{printInvoice.planName}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">التفاصيل</span>
                <span className="font-bold text-slate-900">{printInvoice.periodLabel}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">طريقة الدفع</span>
                <span className="font-bold text-slate-900">{printInvoice.paymentMethod}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">الحالة</span>
                <span className={`font-bold ${STATUS_META[printInvoice.status].color}`}>
                  {STATUS_META[printInvoice.status].label}
                </span>
              </div>
              <div className="flex justify-between items-center pt-3 text-base">
                <span className="font-bold text-slate-900">الإجمالي المطلوب</span>
                {(() => {
                  const pPair = fmtPair(printInvoice.amountTRY);
                  return (
                    <div className="text-start" dir="ltr">
                      <span className="font-extrabold font-mono-num text-xl text-slate-900 block">
                        {pPair.primary}
                      </span>
                      <span className="text-xs font-mono-num text-slate-500">
                        ≈ {pPair.secondary}
                      </span>
                    </div>
                  );
                })()}
              </div>
            </div>

            <div className="no-print flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPrintInvoice(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-bold"
              >
                إغلاق
              </button>
              <a
                href={buildInvoiceWhatsAppUrl(printInvoice)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                <span>إرسال للعميل عبر واتساب</span>
              </a>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة / حفظ PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
