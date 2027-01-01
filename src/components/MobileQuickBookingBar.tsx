import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AppLanguage,
  BookingChannel,
  PublicBookingReceipt,
  ServiceItem,
  StaffMember,
  Tenant,
  VisitType,
} from '../types';
import { formatTimeByLang } from '../store/platformStore';
import { BookingReceiptInvoice } from './BookingReceiptInvoice';
import { BookingCaptchaWidget } from './BookingCaptchaWidget';
import type { BookingCaptchaConfig } from '../utils/bookingEngine';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Home,
  LayoutGrid,
  Loader2,
  MessageCircle,
  PauseCircle,
  Phone,
  UserCheck,
  Video,
} from 'lucide-react';

export type BookingWizardStep = 'service' | 'day' | 'time' | 'details';

export interface MobileQuickBookingTheme {
  isDark: boolean;
  cardBg: string;
  cardBorder: string;
  subCardBg: string;
  headingText: string;
  bodyText: string;
  mutedText: string;
  inputBg: string;
  slotIdle: string;
  slotBooked: string;
  ctaText: string;
}

export interface MobileQuickBookingDay {
  dateStr: string;
  dayNum: number;
  monthNum: number;
  dayName: string;
  dayLabel: string;
  isClosed: boolean;
}

export interface MobileQuickBookingSlot {
  time: string;
  booked: boolean;
  blockedByOwner: boolean;
}

export interface MobileQuickReceipt {
  mode: 'whatsapp' | 'platform';
  publicReceipt: PublicBookingReceipt;
  receiptUrl?: string;
  whatsappUrl: string;
}

interface MobileQuickBookingBarProps {
  tenant: Tenant;
  theme: MobileQuickBookingTheme;
  customBg?: string;
  lang: AppLanguage;
  isLTR: boolean;
  isCustomHtml?: boolean;
  isPreview?: boolean;
  bookingChannel: BookingChannel;
  isSchedulePaused: boolean;
  bookingStep: BookingWizardStep;
  onChangeBookingStep: (step: BookingWizardStep) => void;
  activeServices: ServiceItem[];
  selectedServiceId: string;
  onSelectService: (id: string) => void;
  canShowStaff: boolean;
  activeStaff: StaffMember[];
  selectedStaffId: string;
  onSelectStaff: (id: string) => void;
  allowVisitTypes: boolean;
  visitType: VisitType;
  onSelectVisitType: (v: VisitType) => void;
  formatVisitType: (v: VisitType) => string;
  upcomingDays: MobileQuickBookingDay[];
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  slots: MobileQuickBookingSlot[];
  selectedTime: string;
  onSelectTime: (time: string) => void;
  customerName: string;
  onChangeCustomerName: (v: string) => void;
  customerPhone: string;
  onChangeCustomerPhone: (v: string) => void;
  notes: string;
  onChangeNotes: (v: string) => void;
  errorMsg: string;
  onClearError: () => void;
  onSubmit: (e: React.FormEvent) => void;
  receipt: MobileQuickReceipt | null;
  onResetReceipt: () => void;
  fmtPrice: (amountTRY: number, explicitUSD?: number) => string;
  generalWhatsappHref?: string;
  onJumpToSection?: (sectionId: string) => void;
  captchaConfig?: BookingCaptchaConfig;
  captchaToken?: string;
  captchaResetKey?: number;
  onCaptchaChange?: (token: string) => void;
  submittingBooking?: boolean;
  isSyntheticPreset?: boolean;
}

function t3(lang: AppLanguage, ar: string, trText: string, enText: string): string {
  if (lang === 'tr') return trText;
  if (lang === 'en') return enText;
  return ar;
}

export const MobileQuickBookingBar: React.FC<MobileQuickBookingBarProps> = ({
  tenant,
  theme,
  customBg,
  lang,
  isLTR,
  isCustomHtml = false,
  isPreview = false,
  bookingChannel,
  isSchedulePaused,
  bookingStep,
  onChangeBookingStep,
  activeServices,
  selectedServiceId,
  onSelectService,
  canShowStaff,
  activeStaff,
  selectedStaffId,
  onSelectStaff,
  allowVisitTypes,
  visitType,
  onSelectVisitType,
  formatVisitType,
  upcomingDays,
  selectedDate,
  onSelectDate,
  slots,
  selectedTime,
  onSelectTime,
  customerName,
  onChangeCustomerName,
  customerPhone,
  onChangeCustomerPhone,
  notes,
  onChangeNotes,
  errorMsg,
  onClearError,
  onSubmit,
  receipt,
  onResetReceipt,
  fmtPrice,
  generalWhatsappHref,
  onJumpToSection,
  captchaConfig,
  captchaToken = '',
  captchaResetKey = 0,
  onCaptchaChange,
  submittingBooking = false,
  isSyntheticPreset = false,
}) => {
  const [bookingOpen, setBookingOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'home' | 'services' | 'booking'>('home');
  const [showNotesInput, setShowNotesInput] = useState(false);
  const [periodFilter, setPeriodFilter] = useState<'all' | 'am' | 'pm'>('all');
  const [viewportHeight, setViewportHeight] = useState<number | null>(() =>
    !isPreview && typeof window !== 'undefined'
      ? Math.round(window.visualViewport?.height ?? window.innerHeight)
      : null
  );

  const tr = (ar: string, trText: string, enText: string) => t3(lang, ar, trText, enText);
  const BackArrow = isLTR ? ArrowLeft : ArrowRight;

  // Keep bottom dock pinned to the exact visible viewport height on mobile Chrome even at scrollY=0
  useEffect(() => {
    if (isPreview || typeof window === 'undefined') return;
    const syncHeight = () => {
      const h = window.visualViewport?.height ?? window.innerHeight;
      setViewportHeight(Math.round(h));
    };
    syncHeight();
    window.addEventListener('resize', syncHeight);
    window.visualViewport?.addEventListener('resize', syncHeight);
    window.visualViewport?.addEventListener('scroll', syncHeight);
    return () => {
      window.removeEventListener('resize', syncHeight);
      window.visualViewport?.removeEventListener('resize', syncHeight);
      window.visualViewport?.removeEventListener('scroll', syncHeight);
    };
  }, [isPreview]);

  // Lock background page scroll only when the full-screen booking view is active
  useEffect(() => {
    if (isPreview || !bookingOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [bookingOpen, isPreview]);

  const selectedService = useMemo(
    () => activeServices.find((s) => s.id === selectedServiceId) || activeServices[0],
    [activeServices, selectedServiceId]
  );

  const selectedStaff = useMemo(
    () => (canShowStaff ? activeStaff.find((m) => m.id === selectedStaffId) : undefined),
    [canShowStaff, activeStaff, selectedStaffId]
  );

  const availableSlots = useMemo(() => slots.filter((s) => !s.booked), [slots]);

  const filteredSlots = useMemo(() => {
    if (periodFilter === 'all') return slots;
    return slots.filter((s) => {
      const hour = Number(s.time.split(':')[0]);
      return periodFilter === 'am' ? hour < 12 : hour >= 12;
    });
  }, [slots, periodFilter]);

  const selectedDayObj = useMemo(
    () => upcomingDays.find((d) => d.dateStr === selectedDate),
    [upcomingDays, selectedDate]
  );

  const effectiveStep: BookingWizardStep =
    activeServices.length === 0 && bookingStep === 'service' ? 'day' : bookingStep;

  const stepsList = useMemo<{ key: BookingWizardStep; label: string }[]>(
    () => [
      ...(activeServices.length > 0
        ? [{ key: 'service' as const, label: tr('الخدمة', 'Hizmet', 'Service') }]
        : []),
      { key: 'day', label: tr('اليوم', 'Gün', 'Day') },
      { key: 'time', label: tr('الساعة', 'Saat', 'Time') },
      { key: 'details', label: tr('التأكيد', 'Onay', 'Confirm') },
    ],
    [activeServices.length, lang]
  );

  const currentStepIdx = stepsList.findIndex((s) => s.key === effectiveStep);

  const handleQuickNav = (targetId: 'top' | 'services') => {
    setBookingOpen(false);
    setActiveTab(targetId === 'services' ? 'services' : 'home');
    if (onJumpToSection) {
      onJumpToSection(targetId);
      return;
    }
    window.requestAnimationFrame(() => {
      if (targetId === 'top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleOpenBookingApp = () => {
    onClearError();
    setBookingOpen(true);
    setActiveTab('booking');
  };

  const dockSurfaceStyle = customBg ? { backgroundColor: customBg } : undefined;

  const dockBgClass = customBg
    ? theme.isDark
      ? 'border-white/15 text-slate-100'
      : 'border-black/10 text-slate-900'
    : theme.isDark
    ? 'bg-slate-950 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';

  const screenBgClass = customBg
    ? theme.isDark
      ? 'text-slate-100'
      : 'text-slate-900'
    : theme.isDark
    ? 'bg-slate-950 text-slate-100'
    : 'bg-slate-50 text-slate-900';

  const displayName =
    lang === 'tr' && tenant.nameTR?.trim()
      ? tenant.nameTR
      : lang === 'en' && tenant.nameEN?.trim()
      ? tenant.nameEN
      : tenant.name;

  const content = (
    <div
      dir={isLTR ? 'ltr' : 'rtl'}
      style={{
        height: !isPreview && viewportHeight ? `${viewportHeight}px` : '100dvh',
      }}
      className="md:hidden fixed top-0 left-0 right-0 z-[60] pointer-events-none flex flex-col justify-end"
    >
      {/* 1. FULL-SCREEN NATIVE-APP BOOKING VIEW (No X button, fills top-to-dock seamlessly) */}
      {bookingOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={tr('حجز سريع ومختصر', 'Hızlı Randevu', 'Quick Booking')}
          style={customBg ? { backgroundColor: customBg } : undefined}
          className={`flex-1 min-h-0 pointer-events-auto flex flex-col overflow-hidden ${screenBgClass}`}
        >
          {/* App Top Bar (Brand Identity + Step Progress — no X button, switch freely via bottom tabs) */}
          <div
            className={`px-4 pt-3 pb-3 border-b ${theme.cardBorder} ${theme.cardBg} shrink-0 space-y-3`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-xs shrink-0 ${theme.ctaText}`}
                  style={{ backgroundColor: tenant.accentColor }}
                >
                  {tenant.logoInitials}
                </div>
                <div className="min-w-0">
                  <p className={`text-sm font-extrabold truncate ${theme.headingText}`}>
                    {displayName}
                  </p>
                  <p className={`text-[11px] truncate ${theme.mutedText}`}>
                    {receipt
                      ? receipt.publicReceipt.status === 'confirmed'
                        ? tr(
                            'تم تأكيد الحجز وحفظ الفاتورة',
                            'Randevunuz onaylandı',
                            'Your appointment is confirmed'
                          )
                        : tr(
                            'تم استلام طلب الحجز وحفظ الإيصال',
                            'Randevu talebiniz alındı',
                            'Booking request received'
                          )
                      : tr(
                          'حجز سريع — ينتقل تلقائياً للخطوة التالية',
                          'Hızlı Randevu — Otomatik geçiş',
                          'Quick Booking — Auto-advancing steps'
                        )}
                  </p>
                </div>
              </div>
            </div>

            {!isSchedulePaused && !receipt && (
              <div
                className={`grid ${
                  stepsList.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
                } gap-1.5`}
              >
                {stepsList.map((st, idx) => {
                  const isCurrent = st.key === effectiveStep;
                  const isDone = idx < currentStepIdx;
                  const canJump =
                    isDone ||
                    (st.key === 'day' && activeServices.length > 0 && Boolean(selectedServiceId)) ||
                    (st.key === 'time' && Boolean(selectedDate)) ||
                    (st.key === 'details' && Boolean(selectedTime));
                  return (
                    <button
                      key={st.key}
                      type="button"
                      disabled={!canJump && !isCurrent}
                      onClick={() => {
                        if (canJump) {
                          onClearError();
                          onChangeBookingStep(st.key);
                        }
                      }}
                      className={`min-h-[38px] px-1.5 rounded-xl border text-[11px] font-extrabold flex items-center justify-center gap-1 transition-all whitespace-nowrap ${
                        isCurrent
                          ? `${theme.ctaText} border-transparent shadow-xs`
                          : isDone
                          ? `${theme.subCardBg} ${theme.headingText} ${theme.cardBorder}`
                          : `${theme.subCardBg} ${theme.mutedText} ${theme.cardBorder} opacity-50 cursor-not-allowed`
                      }`}
                      style={isCurrent ? { backgroundColor: tenant.accentColor } : undefined}
                    >
                      <span className="font-mono-num">
                        {isDone ? (
                          <Check className="w-3 h-3" style={{ color: tenant.accentColor }} />
                        ) : (
                          idx + 1
                        )}
                      </span>
                      <span className="truncate">{st.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Full-Screen Scrollable Transitional Step Content */}
          {isSchedulePaused ? (
            <div className="flex-1 min-h-0 overflow-y-auto p-6 flex flex-col items-center justify-center text-center space-y-4">
              <PauseCircle className="w-12 h-12 text-amber-500" />
              <div className="space-y-1.5 max-w-xs">
                <h4 className={`text-base font-extrabold ${theme.headingText}`}>
                  {tr(
                    'الحجوزات متوقفة مؤقتاً حالياً',
                    'Randevular Geçici Olarak Duraklatıldı',
                    'Bookings Temporarily Paused'
                  )}
                </h4>
                <p className={`text-xs leading-relaxed ${theme.mutedText}`}>
                  {tr(
                    'يمكنك مراسلتنا مباشرة عبر واتساب للاستفسار أو طلب موعد.',
                    'Bilgi almak için doğrudan WhatsApp üzerinden yazabilirsiniz.',
                    'Reach out directly via WhatsApp for inquiries.'
                  )}
                </p>
              </div>
              {generalWhatsappHref && (
                <a
                  href={generalWhatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`w-full max-w-xs min-h-[48px] rounded-xl text-sm font-extrabold inline-flex items-center justify-center gap-2 ${theme.ctaText}`}
                  style={{ backgroundColor: tenant.accentColor }}
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{tr('التواصل عبر واتساب', 'WhatsApp ile İletişim', 'Contact via WhatsApp')}</span>
                </a>
              )}
            </div>
          ) : receipt ? (
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-4">
              <BookingReceiptInvoice
                receipt={receipt.publicReceipt}
                receiptUrl={receipt.receiptUrl}
                lang={lang}
                isDark={theme.isDark}
                onReturnHome={() => handleQuickNav('top')}
                onBookAnother={onResetReceipt}
              />
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4">
              {/* STEP 1: SERVICE (Auto-advances to Day on tap) */}
              {effectiveStep === 'service' && activeServices.length > 0 && (
                <div key="step-service" className="sp-tab-enter space-y-4">
                  <div className="space-y-0.5">
                    <h4 className={`text-base font-extrabold ${theme.headingText}`}>
                      {tr('اختر الخدمة المطلوبة', 'İstediğiniz Hizmeti Seçin', 'Choose Your Service')}
                    </h4>
                    <p className={`text-xs ${theme.mutedText}`}>
                      {tr(
                        'بمجرد اختيار الخدمة سينتقل فوراً لاختيار اليوم.',
                        'Hizmeti seçtiğinizde anında gün seçimine geçer.',
                        'Tap a service to move straight to day selection.'
                      )}
                    </p>
                  </div>

                  {allowVisitTypes && (
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      {(
                        [
                          ['in_person', tr('في المكان', 'Yerinde', 'In-Person'), Building2],
                          ['online', tr('أونلاين', 'Online', 'Online'), Video],
                          ['home_visit', tr('منزلي', 'Evde', 'Home'), Home],
                        ] as [VisitType, string, React.ComponentType<{ className?: string }>][]
                      ).map(([vKey, vLabel, VIcon]) => {
                        const active = visitType === vKey;
                        return (
                          <button
                            key={vKey}
                            type="button"
                            onClick={() => onSelectVisitType(vKey)}
                            className={`min-h-[44px] px-2 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                              active ? `${theme.ctaText} border-transparent shadow-xs` : theme.slotIdle
                            }`}
                            style={active ? { backgroundColor: tenant.accentColor } : undefined}
                          >
                            <VIcon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{vLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {canShowStaff && (
                    <div className="space-y-2">
                      <p className={`text-xs font-bold flex items-center gap-1.5 ${theme.bodyText}`}>
                        <UserCheck className="w-4 h-4" style={{ color: tenant.accentColor }} />
                        <span>{tr('المختص (اختياري):', 'Uzman (İsteğe Bağlı):', 'Specialist (Optional):')}</span>
                      </p>
                      <div className="flex flex-wrap gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => onSelectStaff('')}
                          className={`min-h-[40px] px-3.5 rounded-xl border font-bold ${
                            !selectedStaffId
                              ? `${theme.ctaText} border-transparent`
                              : theme.slotIdle
                          }`}
                          style={!selectedStaffId ? { backgroundColor: tenant.accentColor } : undefined}
                        >
                          {tr('أي مختص', 'Fark Etmez', 'Any Staff')}
                        </button>
                        {activeStaff.map((member) => {
                          const active = selectedStaffId === member.id;
                          return (
                            <button
                              key={member.id}
                              type="button"
                              onClick={() => onSelectStaff(member.id)}
                              className={`min-h-[40px] px-3.5 rounded-xl border font-bold ${
                                active ? `${theme.ctaText} border-transparent` : theme.slotIdle
                              }`}
                              style={active ? { backgroundColor: tenant.accentColor } : undefined}
                            >
                              {member.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {activeServices.map((srv) => {
                      const active = selectedService?.id === srv.id;
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          onClick={() => {
                            onSelectService(srv.id);
                            onSelectTime('');
                            onClearError();
                            onChangeBookingStep('day');
                          }}
                          className={`w-full p-4 rounded-2xl border text-start transition-all flex items-center justify-between gap-3 active:scale-[0.99] shadow-2xs ${
                            active
                              ? `border-2 ${theme.cardBg}`
                              : `${theme.cardBorder} ${theme.cardBg}`
                          }`}
                          style={active ? { borderColor: tenant.accentColor } : undefined}
                        >
                          <div className="min-w-0 space-y-1">
                            <p className={`text-sm font-extrabold leading-snug ${theme.headingText}`}>
                              {srv.title}
                            </p>
                            {srv.description && (
                              <p className={`text-xs line-clamp-1 ${theme.mutedText}`}>
                                {srv.description}
                              </p>
                            )}
                            {srv.duration > 0 && (
                              <p className={`text-[11px] inline-flex items-center gap-1 ${theme.mutedText}`}>
                                <Clock className="w-3 h-3" style={{ color: tenant.accentColor }} />
                                <span>
                                  {tr(
                                    `${srv.duration} دقيقة`,
                                    `${srv.duration} dk`,
                                    `${srv.duration} min`
                                  )}
                                </span>
                              </p>
                            )}
                          </div>

                          {srv.priceTRY > 0 && (
                            <span
                              dir="ltr"
                              className="text-sm font-mono-num font-extrabold shrink-0"
                              style={{ color: tenant.accentColor }}
                            >
                              {fmtPrice(srv.priceTRY, srv.priceUSD)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 2: DAY (Auto-advances to Time on tap) */}
              {effectiveStep === 'day' && (
                <div key="step-day" className="sp-tab-enter space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className={`text-base font-extrabold ${theme.headingText}`}>
                        {tr('اختر اليوم المناسب', 'Uygun Günü Seçin', 'Select a Day')}
                      </h4>
                      <p className={`text-xs truncate ${theme.mutedText}`}>
                        {selectedService ? `${selectedService.title} · ` : ''}
                        {tr(
                          'اضغط على اليوم ليفتح الساعات فوراً',
                          'Günü seçince saatler açılır',
                          'Tap a day to open times immediately'
                        )}
                      </p>
                    </div>

                    {activeServices.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onChangeBookingStep('service')}
                        className={`min-h-[38px] px-3 rounded-xl border ${theme.cardBorder} ${theme.cardBg} ${theme.bodyText} text-xs font-bold inline-flex items-center gap-1 shrink-0`}
                      >
                        <BackArrow className="w-3.5 h-3.5" />
                        <span>{tr('الخدمة', 'Hizmet', 'Service')}</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    {upcomingDays.map((day) => {
                      const active = selectedDate === day.dateStr;
                      return (
                        <button
                          key={day.dateStr}
                          type="button"
                          disabled={day.isClosed}
                          onClick={() => {
                            onSelectDate(day.dateStr);
                            onSelectTime('');
                            onClearError();
                            onChangeBookingStep('time');
                          }}
                          className={`min-h-[68px] py-3 px-2 rounded-2xl border text-center transition-all flex flex-col items-center justify-center active:scale-[0.98] ${
                            day.isClosed
                              ? theme.slotBooked
                              : active
                              ? `${theme.ctaText} border-transparent font-extrabold shadow-sm`
                              : theme.slotIdle
                          }`}
                          style={
                            active && !day.isClosed
                              ? { backgroundColor: tenant.accentColor }
                              : undefined
                          }
                        >
                          <span className="text-xs opacity-85 whitespace-nowrap">
                            {day.dayLabel}
                          </span>
                          <span className="text-base font-mono-num font-extrabold mt-0.5 tabular-nums">
                            {day.dayNum}/{day.monthNum}
                          </span>
                          {day.isClosed && (
                            <span className="text-[10px] no-underline mt-0.5">
                              {tr('مغلق', 'Kapalı', 'Closed')}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 3: TIME SLOTS (Auto-advances to Details on tap) */}
              {effectiveStep === 'time' && (
                <div key="step-time" className="sp-tab-enter space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className={`text-base font-extrabold ${theme.headingText}`}>
                        {tr('اختر الساعة المتاحة', 'Uygun Saati Seçin', 'Select Available Time')}
                      </h4>
                      <p className={`text-xs truncate ${theme.mutedText}`}>
                        <span className="font-mono-num font-bold" style={{ color: tenant.accentColor }}>
                          {selectedDayObj ? `${selectedDayObj.dayName} ${selectedDate}` : selectedDate}
                        </span>
                        {' · '}
                        {tr(
                          `${availableSlots.length} ساعة متاحة`,
                          `${availableSlots.length} uygun saat`,
                          `${availableSlots.length} slots open`
                        )}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onChangeBookingStep('day')}
                      className={`min-h-[38px] px-3 rounded-xl border ${theme.cardBorder} ${theme.cardBg} ${theme.bodyText} text-xs font-bold inline-flex items-center gap-1 shrink-0`}
                    >
                      <BackArrow className="w-3.5 h-3.5" />
                      <span>{tr('تغيير اليوم', 'Günü Değiştir', 'Day')}</span>
                    </button>
                  </div>

                  {slots.length > 0 && availableSlots.length > 0 && (
                    <div className="flex items-center gap-2 text-xs">
                      {(
                        [
                          ['all', tr('الكل', 'Tümü', 'All')],
                          ['am', tr('صباحاً', 'Sabah', 'Morning')],
                          ['pm', tr('مساءً', 'Akşam', 'Evening')],
                        ] as const
                      ).map(([pKey, pLabel]) => (
                        <button
                          key={pKey}
                          type="button"
                          onClick={() => setPeriodFilter(pKey)}
                          className={`min-h-[38px] px-3.5 rounded-xl font-bold transition-colors ${
                            periodFilter === pKey
                              ? `${theme.ctaText}`
                              : `${theme.cardBg} ${theme.mutedText} border ${theme.cardBorder}`
                          }`}
                          style={
                            periodFilter === pKey
                              ? { backgroundColor: tenant.accentColor }
                              : undefined
                          }
                        >
                          {pLabel}
                        </button>
                      ))}
                    </div>
                  )}

                  {slots.length === 0 ? (
                    <div className={`p-6 rounded-2xl border ${theme.cardBorder} ${theme.cardBg} text-center space-y-3`}>
                      <p className={`text-sm ${theme.mutedText}`}>
                        {tr(
                          'هذا اليوم مغلق أو عطلة رسمية.',
                          'Bu gün kapalı veya resmi tatildir.',
                          'This day is closed.'
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => onChangeBookingStep('day')}
                        className={`min-h-[44px] px-5 rounded-xl text-xs font-extrabold ${theme.ctaText}`}
                        style={{ backgroundColor: tenant.accentColor }}
                      >
                        {tr('اختيار يوم آخر', 'Başka Gün Seç', 'Pick Another Day')}
                      </button>
                    </div>
                  ) : availableSlots.length === 0 ? (
                    <div className={`p-6 rounded-2xl border ${theme.cardBorder} ${theme.cardBg} text-center space-y-3`}>
                      <p className={`text-sm ${theme.mutedText}`}>
                        {tr(
                          'جميع الساعات في هذا اليوم محجوزة.',
                          'Bu gündeki tüm saatler dolu.',
                          'All slots for this day are booked.'
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => onChangeBookingStep('day')}
                        className={`min-h-[44px] px-5 rounded-xl text-xs font-extrabold ${theme.ctaText}`}
                        style={{ backgroundColor: tenant.accentColor }}
                      >
                        {tr('اختيار يوم آخر', 'Başka Gün Seç', 'Pick Another Day')}
                      </button>
                    </div>
                  ) : filteredSlots.length === 0 ? (
                    <div className={`p-5 rounded-2xl border ${theme.cardBorder} ${theme.cardBg} text-center text-xs ${theme.mutedText}`}>
                      {tr(
                        'لا توجد ساعات في هذه الفترة — اختر "الكل".',
                        'Bu aralıkta saat yok — "Tümü" seçin.',
                        'No slots in this period — tap "All".'
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2.5">
                      {filteredSlots.map((slot) => {
                        const active = selectedTime === slot.time;
                        return (
                          <button
                            key={slot.time}
                            type="button"
                            disabled={slot.booked}
                            onClick={() => {
                              onSelectTime(slot.time);
                              onClearError();
                              onChangeBookingStep('details');
                            }}
                            className={`min-h-[48px] px-2 py-3 rounded-2xl border text-xs font-mono-num font-bold tabular-nums transition-all flex items-center justify-center gap-1 active:scale-[0.98] ${
                              slot.booked
                                ? theme.slotBooked
                                : active
                                ? `${theme.ctaText} border-transparent shadow-sm`
                                : theme.slotIdle
                            }`}
                            style={
                              active && !slot.booked
                                ? { backgroundColor: tenant.accentColor }
                                : undefined
                            }
                          >
                            <span>{formatTimeByLang(slot.time, lang)}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* STEP 4: DETAILS + CONFIRMATION */}
              {effectiveStep === 'details' && (
                <form
                  key="step-details"
                  onSubmit={onSubmit}
                  className="sp-tab-enter space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className={`text-base font-extrabold ${theme.headingText}`}>
                      {tr('بياناتك لتأكيد الحجز', 'Onay İçin Bilgileriniz', 'Confirm Your Details')}
                    </h4>
                    <button
                      type="button"
                      onClick={() => onChangeBookingStep('time')}
                      className={`min-h-[38px] px-3 rounded-xl border ${theme.cardBorder} ${theme.cardBg} ${theme.bodyText} text-xs font-bold inline-flex items-center gap-1 shrink-0`}
                    >
                      <BackArrow className="w-3.5 h-3.5" />
                      <span>{tr('تغيير الساعة', 'Saati Değiştir', 'Time')}</span>
                    </button>
                  </div>

                  {/* Summary Card */}
                  <div
                    className={`p-3.5 rounded-2xl border ${theme.cardBorder} ${theme.cardBg} space-y-1.5 text-xs`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`font-extrabold ${theme.headingText}`}>
                        {selectedService?.title || tr('موعد', 'Randevu', 'Appointment')}
                      </span>
                      {selectedService && selectedService.priceTRY > 0 && (
                        <span
                          dir="ltr"
                          className="font-mono-num font-extrabold shrink-0"
                          style={{ color: tenant.accentColor }}
                        >
                          {fmtPrice(selectedService.priceTRY, selectedService.priceUSD)}
                        </span>
                      )}
                    </div>
                    <div className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] ${theme.mutedText}`}>
                      <span className="font-mono-num font-bold" style={{ color: tenant.accentColor }}>
                        {selectedDate} ·{' '}
                        {selectedTime ? formatTimeByLang(selectedTime, lang) : '—'}
                      </span>
                      {selectedStaff && (
                        <>
                          <span>·</span>
                          <span>{selectedStaff.name}</span>
                        </>
                      )}
                      {allowVisitTypes && (
                        <>
                          <span>·</span>
                          <span>{formatVisitType(visitType)}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-500">
                      {errorMsg}
                    </div>
                  )}

                  <div className="space-y-3">
                    <div>
                      <label className={`block text-xs font-bold mb-1.5 ${theme.bodyText}`}>
                        {tr('الاسم الكامل', 'Ad Soyad', 'Full Name')}
                      </label>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => onChangeCustomerName(e.target.value)}
                        placeholder={tr('اكتب اسمك الكامل', 'Adınız ve soyadınız', 'Your full name')}
                        className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${theme.inputBg}`}
                      />
                    </div>

                    <div>
                      <label className={`block text-xs font-bold mb-1.5 ${theme.bodyText}`}>
                        {tr('رقم الجوال / الواتساب', 'Telefon / WhatsApp', 'Phone / WhatsApp')}
                      </label>
                      <input
                        type="tel"
                        inputMode="tel"
                        required
                        dir="ltr"
                        value={customerPhone}
                        onChange={(e) => onChangeCustomerPhone(e.target.value)}
                        placeholder="+90 53X XXX XX XX"
                        className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border text-sm text-start font-mono-num focus:outline-none ${theme.inputBg}`}
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setShowNotesInput((v) => !v)}
                        className="text-xs font-bold hover:underline"
                        style={{ color: tenant.accentColor }}
                      >
                        {showNotesInput
                          ? tr('إخفاء الملاحظات', 'Notu Gizle', 'Hide Note')
                          : tr('+ إضافة ملاحظة (اختياري)', '+ Not Ekle', '+ Add Note')}
                      </button>
                    </div>

                    {showNotesInput && (
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => onChangeNotes(e.target.value)}
                        placeholder={tr('ملاحظة إضافية...', 'Ek not...', 'Optional note...')}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${theme.inputBg}`}
                      />
                    )}
                  </div>

                  {bookingChannel === 'platform' &&
                    !isPreview &&
                    !isSyntheticPreset &&
                    captchaConfig?.enabled && (
                      <div className="pt-1">
                        <BookingCaptchaWidget
                          config={captchaConfig}
                          lang={lang}
                          isDark={theme.isDark}
                          resetKey={captchaResetKey}
                          onTokenChange={(tok) => onCaptchaChange?.(tok)}
                        />
                      </div>
                    )}

                  <button
                    type="submit"
                    disabled={
                      !selectedTime ||
                      submittingBooking ||
                      (bookingChannel === 'platform' &&
                        !isPreview &&
                        !isSyntheticPreset &&
                        Boolean(captchaConfig?.enabled) &&
                        (!captchaConfig?.siteKey || !captchaToken))
                    }
                    className={`w-full min-h-[50px] px-4 rounded-xl text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-transform disabled:opacity-45 ${theme.ctaText}`}
                    style={{ backgroundColor: tenant.accentColor }}
                  >
                    {submittingBooking ? (
                      <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                    ) : bookingChannel === 'whatsapp' ? (
                      <MessageCircle className="w-4 h-4 shrink-0" />
                    ) : (
                      <Calendar className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {submittingBooking
                        ? tr('جارٍ تأكيد الحجز...', 'Randevu onaylanıyor...', 'Confirming booking...')
                        : bookingChannel === 'whatsapp'
                        ? tr(
                            'إرسال الحجز إلى واتساب',
                            'Randevuyu WhatsApp’a Gönder',
                            'Send Booking via WhatsApp'
                          )
                        : tr('تأكيد الموعد الآن', 'Randevuyu Onayla', 'Confirm Appointment')}
                    </span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      )}

      {/* 2. PERSISTENT MOBILE APP BOTTOM TAB BAR (Always visible at scrollY=0, zero overlap) */}
      <nav
        aria-label={tr('التنقل السريع', 'Hızlı Menü', 'Mobile Navigation')}
        style={dockSurfaceStyle}
        className={`pointer-events-auto shrink-0 border-t shadow-[0_-8px_24px_-8px_rgba(0,0,0,0.22)] pb-[env(safe-area-inset-bottom)] ${dockBgClass}`}
      >
        <div className="h-[60px] px-2.5 flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => handleQuickNav('top')}
            className={`min-w-[50px] min-h-[44px] px-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-opacity active:scale-95 ${
              !bookingOpen && activeTab === 'home' ? theme.headingText : theme.mutedText
            }`}
            style={!bookingOpen && activeTab === 'home' ? { color: tenant.accentColor } : undefined}
            aria-label={tr('الرئيسية', 'Ana Sayfa', 'Home')}
          >
            <Home className="w-[19px] h-[19px]" />
            <span className="text-[10px] font-bold leading-none whitespace-nowrap">
              {tr('الرئيسية', 'Ana Sayfa', 'Home')}
            </span>
          </button>

          {!isCustomHtml && activeServices.length > 0 && (
            <button
              type="button"
              onClick={() => handleQuickNav('services')}
              className={`min-w-[50px] min-h-[44px] px-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-opacity active:scale-95 ${
                !bookingOpen && activeTab === 'services' ? theme.headingText : theme.mutedText
              }`}
              style={
                !bookingOpen && activeTab === 'services'
                  ? { color: tenant.accentColor }
                  : undefined
              }
              aria-label={tr('الخدمات', 'Hizmetler', 'Services')}
            >
              <LayoutGrid className="w-[19px] h-[19px]" />
              <span className="text-[10px] font-bold leading-none whitespace-nowrap">
                {tr('الخدمات', 'Hizmetler', 'Services')}
              </span>
            </button>
          )}

          {generalWhatsappHref ? (
            <a
              href={generalWhatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className={`min-w-[50px] min-h-[44px] px-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-opacity hover:opacity-80 active:scale-95 ${theme.mutedText}`}
              aria-label={tr('واتساب', 'WhatsApp', 'WhatsApp')}
            >
              <MessageCircle className="w-[19px] h-[19px] text-emerald-500" />
              <span className="text-[10px] font-bold leading-none whitespace-nowrap">
                {tr('واتساب', 'WhatsApp', 'WhatsApp')}
              </span>
            </a>
          ) : tenant.phone ? (
            <a
              href={`tel:${tenant.phone}`}
              className={`min-w-[50px] min-h-[44px] px-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-opacity hover:opacity-80 active:scale-95 ${theme.mutedText}`}
              aria-label={tr('اتصال', 'Ara', 'Call')}
            >
              <Phone className="w-[19px] h-[19px]" style={{ color: tenant.accentColor }} />
              <span className="text-[10px] font-bold leading-none whitespace-nowrap">
                {tr('اتصال', 'Ara', 'Call')}
              </span>
            </a>
          ) : null}

          <button
            type="button"
            onClick={handleOpenBookingApp}
            className={`flex-1 min-h-[44px] px-3.5 rounded-xl font-extrabold text-xs inline-flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition-all whitespace-nowrap ${
              bookingOpen ? 'ring-2 ring-offset-1' : ''
            } ${theme.ctaText}`}
            style={{
              backgroundColor: tenant.accentColor,
              ...(bookingOpen ? { outlineColor: tenant.accentColor } : {}),
            }}
          >
            {receipt ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : bookingChannel === 'whatsapp' ? (
              <MessageCircle className="w-4 h-4 shrink-0" />
            ) : (
              <Calendar className="w-4 h-4 shrink-0" />
            )}
            <span className="truncate">
              {receipt
                ? tr('تم الحجز · التفاصيل', 'Randevu Detayı', 'Booked · View')
                : bookingOpen
                ? tr('شاشة الحجز', 'Randevu Ekranı', 'Booking Screen')
                : selectedTime
                ? tr(
                    `إتمام حجز ${formatTimeByLang(selectedTime, lang)}`,
                    `${formatTimeByLang(selectedTime, lang)} Onayla`,
                    `Book ${formatTimeByLang(selectedTime, lang)}`
                  )
                : tr('احجز باختصار', 'Hızlı Randevu', 'Quick Book')}
            </span>
          </button>
        </div>
      </nav>
    </div>
  );

  if (!isPreview && typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }

  return content;
};
