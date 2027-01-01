import React, { useState } from 'react';
import { PlatformState, SupportTicket, Tenant } from '../../types';
import { appendAuditLog, daysRemaining, getEffectiveSubscriptionState, todayISO } from '../../store/platformStore';
import { DEFAULT_USD_TO_TRY_RATE, formatMoneyPair } from '../../utils/formatters';
import { AlertTriangle, Bell, CheckCircle2, MessageCircle, Send } from 'lucide-react';

interface MasterInboxTabProps {
  state: PlatformState;
  isLight: boolean;
  onUpdateState: (next: PlatformState) => void;
  onNotify: (msg: string) => void;
  onQuickExtend: (tenant: Tenant) => void;
  onJumpToTab: (tab: 'renewals' | 'finance') => void;
}

export const MasterInboxTab: React.FC<MasterInboxTabProps> = ({
  state,
  isLight,
  onUpdateState,
  onNotify,
  onQuickExtend,
  onJumpToTab,
}) => {
  const [ticketFilter, setTicketFilter] = useState<'all' | 'open' | 'replied' | 'closed'>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-900 border-slate-800 text-slate-100';
  const inputBg = isLight
    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
    : 'bg-slate-950 border-slate-700 text-white placeholder:text-slate-500';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';
  const borderCol = isLight ? 'border-slate-200' : 'border-slate-800';

  const tickets = state.supportTickets || [];
  const filteredTickets = tickets.filter((t) =>
    ticketFilter === 'all' ? true : t.status === ticketFilter
  );

  // Live automated system alerts derived strictly from real state
  const pendingRenewals = state.renewalRequests.filter((r) => r.status === 'pending');
  const unpaidInvoices = (state.invoices || []).filter((i) => i.status !== 'paid');
  const expiringTenants = state.tenants
    .filter((t) => {
      const eff = getEffectiveSubscriptionState(t);
      const rem = daysRemaining(t.subscriptionEnd);
      return eff === 'expired' || (eff === 'active' && rem <= 14);
    })
    .sort((a, b) => daysRemaining(a.subscriptionEnd) - daysRemaining(b.subscriptionEnd));

  const buildRenewalReminderUrl = (t: Tenant): string => {
    const rem = daysRemaining(t.subscriptionEnd);
    const plan = state.plans.find((p) => p.id === t.planId);
    const pair = formatMoneyPair(
      plan?.priceMonthlyTRY || 450,
      state.settings.currencyDefault || 'USD',
      state.settings.usdToTryRate || DEFAULT_USD_TO_TRY_RATE
    );
    const statusText =
      rem < 0
        ? `انتهى اشتراك موقعكم منذ ${Math.abs(rem)} يوم (بتاريخ ${t.subscriptionEnd})`
        : rem === 0
        ? `ينتهي اشتراك موقعكم اليوم (${t.subscriptionEnd})`
        : `تبقّى ${rem} يوم على انتهاء اشتراك موقعكم (بتاريخ ${t.subscriptionEnd})`;
    const siteLink = t.customDomain
      ? `https://${t.customDomain}`
      : `${typeof window !== 'undefined' ? window.location.origin : ''}/booking-view/?slug=${t.slug}`;
    const msg =
      `مرحباً ${t.name}،\n` +
      `نود تذكيركم بلطف من فريق ${state.settings.platformName}:\n` +
      `• ${statusText}\n` +
      `• الباقة الحالية: ${plan?.name || t.planId} (${pair.primary} شهرياً)\n` +
      `• رابط موقعكم: ${siteLink}\n` +
      `لتفادي توقف الموقع أو نظام الحجز، يسعدنا تجديد اشتراككم في أي وقت عبر مراسلتنا هنا.`;
    const digits = (t.whatsapp || t.phone || '').replace(/[^0-9]/g, '');
    return digits
      ? `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  };

  const handleSendReply = (ticket: SupportTicket) => {
    const text = (replyDrafts[ticket.id] || '').trim();
    if (!text) return;

    const nextTickets: SupportTicket[] = tickets.map((t) =>
      t.id === ticket.id
        ? { ...t, status: 'replied', reply: text, repliedAt: todayISO() }
        : t
    );
    const nextState = appendAuditLog(
      { ...state, supportTickets: nextTickets },
      {
        actor: 'مدير المنصة (Master)',
        action: 'رد على رسالة دعم',
        target: ticket.tenantName,
        details: `الموضوع: ${ticket.subject}`,
        severity: 'success',
      }
    );
    onUpdateState(nextState);
    setReplyDrafts((prev) => ({ ...prev, [ticket.id]: '' }));
    onNotify(`تم إرسال الرد إلى ${ticket.tenantName} بنجاح.`);
  };

  const handleCloseTicket = (ticket: SupportTicket) => {
    const nextTickets: SupportTicket[] = tickets.map((t) =>
      t.id === ticket.id ? { ...t, status: 'closed' } : t
    );
    onUpdateState({ ...state, supportTickets: nextTickets });
    onNotify('تم إغلاق التذكرة.');
  };

  return (
    <div className="space-y-6">
      {/* Live Automated Alerts */}
      <div className={`border rounded-xl overflow-hidden ${cardBg}`}>
        <div className={`px-6 py-4 border-b ${borderCol} flex items-center justify-between`}>
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-500" />
            <h2 className="text-sm font-extrabold">التنبيهات الفورية وحالة المنصة</h2>
          </div>
          <span className={`text-xs font-mono-num ${mutedText}`}>
            {pendingRenewals.length + unpaidInvoices.length + expiringTenants.length} تنبيه نشط
          </span>
        </div>

        <div className={`divide-y ${borderCol} text-xs`}>
          {pendingRenewals.length > 0 && (
            <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                <span>
                  يوجد <strong>{pendingRenewals.length}</strong> طلب تجديد اشتراك بانتظار المراجعة والموافقة.
                </span>
              </div>
              <button
                type="button"
                onClick={() => onJumpToTab('renewals')}
                className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold"
              >
                مراجعة الطلبات
              </button>
            </div>
          )}

          {unpaidInvoices.length > 0 && (
            <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                <span>
                  يوجد <strong>{unpaidInvoices.length}</strong> فاتورة غير محصّلة بإجمالي{' '}
                  <strong className="font-mono-num" dir="ltr">
                    {(() => {
                      const totalUnpaid = unpaidInvoices.reduce((s, i) => s + i.amountTRY, 0);
                      const pair = formatMoneyPair(
                        totalUnpaid,
                        state.settings.currencyDefault || 'USD',
                        state.settings.usdToTryRate || DEFAULT_USD_TO_TRY_RATE
                      );
                      return `${pair.primary} (${pair.secondary})`;
                    })()}
                  </strong>
                  .
                </span>
              </div>
              <button
                type="button"
                onClick={() => onJumpToTab('finance')}
                className="px-3 py-1.5 rounded-md border border-amber-500/40 text-amber-500 hover:bg-amber-500/10 font-bold"
              >
                فتح المالية والفواتير
              </button>
            </div>
          )}

          {expiringTenants.map((t) => {
            const rem = daysRemaining(t.subscriptionEnd);
            const isUrgent = rem <= 7;
            return (
              <div key={t.id} className="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 ${isUrgent ? 'text-rose-500' : 'text-amber-500'}`}
                  />
                  <span>
                    اشتراك <strong>{t.name}</strong>{' '}
                    {rem < 0 ? `منتهي منذ ${Math.abs(rem)} يوم` : rem === 0 ? 'ينتهي اليوم' : `ينتهي خلال ${rem} يوم`} ({t.subscriptionEnd}).
                  </span>
                  {isUrgent && (
                    <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-400 text-[10px] font-extrabold">
                      {rem < 0 ? 'منتهي' : 'تذكير عاجل ≤ 7 أيام'}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={buildRenewalReminderUrl(t)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>إرسال تذكير تجديد عبر واتساب</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => onQuickExtend(t)}
                    className="px-3 py-1.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-500 font-bold"
                  >
                    تمديد الآن
                  </button>
                </div>
              </div>
            );
          })}

          {pendingRenewals.length === 0 &&
            unpaidInvoices.length === 0 &&
            expiringTenants.length === 0 && (
              <div className="px-6 py-6 flex items-center gap-2 text-emerald-500 font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                <span>لا توجد تنبيهات عاجلة حالياً — جميع الاشتراكات والفواتير مستقرة.</span>
              </div>
            )}
        </div>
      </div>

      {/* Support Tickets from Site Admins */}
      <div className={`border rounded-xl overflow-hidden ${cardBg}`}>
        <div className={`px-6 py-4 border-b ${borderCol} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
          <div>
            <h2 className="text-sm font-extrabold">رسائل وتذاكر دعم أصحاب المواقع</h2>
            <p className={`text-xs mt-0.5 ${mutedText}`}>
              الرسائل المرسلة مباشرة من لوحات المشتركين — يمكنك الرد عليها وتظهر فوراً في لوحة العميل.
            </p>
          </div>
          <div className={`inline-flex items-center p-1 rounded-lg border text-xs ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
            {(
              [
                ['all', 'الكل'],
                ['open', 'مفتوحة'],
                ['replied', 'تم الرد'],
                ['closed', 'مغلقة'],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setTicketFilter(val)}
                className={`px-3 py-1 rounded-md font-semibold ${
                  ticketFilter === val
                    ? 'bg-amber-500 text-slate-950 font-extrabold'
                    : mutedText
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {filteredTickets.length === 0 ? (
          <p className={`p-10 text-center text-xs ${mutedText}`}>
            لا توجد رسائل دعم في هذا القسم حالياً.
          </p>
        ) : (
          <div className={`divide-y ${borderCol}`}>
            {filteredTickets.map((tkt) => {
              const tenant = state.tenants.find((x) => x.id === tkt.tenantId);
              return (
                <div key={tkt.id} className="p-6 space-y-4 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-sm">{tkt.subject}</span>
                        <span className={mutedText}>·</span>
                        <span className="font-semibold text-amber-500">{tkt.tenantName}</span>
                        <span className={mutedText}>·</span>
                        <span
                          className={`font-bold ${
                            tkt.status === 'open'
                              ? 'text-amber-500'
                              : tkt.status === 'replied'
                              ? 'text-emerald-500'
                              : mutedText
                          }`}
                        >
                          {tkt.status === 'open'
                            ? 'مفتوحة'
                            : tkt.status === 'replied'
                            ? 'تم الرد'
                            : 'مغلقة'}
                        </span>
                      </div>
                      <p className={`text-[11px] font-mono-num ${mutedText}`}>
                        تاريخ الإرسال: {tkt.createdAt}
                        {tkt.priority === 'urgent' ? ' · أولوية عاجلة' : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {tenant?.whatsapp && (
                        <a
                          href={`https://wa.me/${tenant.whatsapp}?text=${encodeURIComponent(
                            `مرحباً ${tenant.name}، بخصوص رسالتكم: ${tkt.subject}`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-500 font-bold inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>واتساب</span>
                        </a>
                      )}
                      {tkt.status !== 'closed' && (
                        <button
                          type="button"
                          onClick={() => handleCloseTicket(tkt)}
                          className={`px-3 py-1.5 rounded-md border font-semibold ${borderCol} ${mutedText}`}
                        >
                          إغلاق التذكرة
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="leading-relaxed">{tkt.message}</p>

                  {tkt.reply && (
                    <div className={`p-3.5 rounded-lg border ${isLight ? 'bg-emerald-50 border-emerald-200' : 'bg-emerald-950/30 border-emerald-500/30'}`}>
                      <p className="font-bold text-emerald-500 mb-1">
                        رد إدارة المنصة ({tkt.repliedAt}):
                      </p>
                      <p className="leading-relaxed">{tkt.reply}</p>
                    </div>
                  )}

                  {tkt.status !== 'closed' && (
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <input
                        type="text"
                        value={replyDrafts[tkt.id] || ''}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [tkt.id]: e.target.value }))
                        }
                        placeholder="اكتب ردك للمشترك هنا..."
                        className={`flex-1 px-3.5 py-2 border rounded-lg focus:outline-none focus:border-amber-500 ${inputBg}`}
                      />
                      <button
                        type="button"
                        onClick={() => handleSendReply(tkt)}
                        className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>إرسال الرد</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
