import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Laptop,
  MessageCircle,
  Send,
  Share,
  Smartphone,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Booking } from '../types';
import { formatTimeArabic } from '../store/platformStore';
import { formatIstanbulDate } from '../utils/formatters';
import {
  ClientNotificationItem,
  RegisteredPushDevice,
  buildOwnerWhatsappConfirmUrl,
  deleteOwnerPushDevice,
  disableOwnerMobilePush,
  enableOwnerMobilePush,
  fetchOwnerPushDevices,
  fetchPushServerConfig,
  fetchRecentNotifications,
  fetchSingleBookingFromCloud,
  getCurrentPushSubscription,
  getIOSPushContext,
  getNotificationPermission,
  isPushSupported,
  markNotificationsRead,
  playBookingChime,
  sendTestOwnerPush,
  subscribeLocalBookingBroadcast,
  subscribeToNotificationStream,
  syncExistingOwnerSubscription,
} from '../utils/notifications';
import { PWAInstallButton } from './PWAInstallButton';

interface PlatformNotificationBellProps {
  role: 'owner' | 'admin';
  tenantId?: string;
  tenantName?: string;
  bookings?: Booking[];
  isLight?: boolean;
  disabledPushControls?: boolean;
  onNewBookingReceived?: (booking: Booking) => void;
  onSelectNotification?: (item: ClientNotificationItem) => void;
  onNotify: (msg: string) => void;
}

const SOUND_PREF_KEY = 'sp_alert_sound_v1';

export const PlatformNotificationBell: React.FC<PlatformNotificationBellProps> = ({
  role,
  tenantId,
  tenantName,
  bookings = [],
  isLight = true,
  disabledPushControls = false,
  onNewBookingReceived,
  onSelectNotification,
  onNotify,
}) => {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<ClientNotificationItem[]>([]);
  const [devices, setDevices] = useState<RegisteredPushDevice[]>([]);
  const [devicesLoading, setDevicesLoading] = useState(false);
  const [showDevices, setShowDevices] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(() => getIOSPushContext().needsHomeScreenInstall);
  const [deletingDeviceId, setDeletingDeviceId] = useState<string | null>(null);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [testBusy, setTestBusy] = useState(false);
  const [vapidConfigured, setVapidConfigured] = useState<boolean | null>(null);
  const [vapidStatusMsg, setVapidStatusMsg] = useState<string>('');
  const [permState, setPermState] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermission()
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SOUND_PREF_KEY) !== 'off';
    } catch {
      return true;
    }
  });

  const iosCtx = getIOSPushContext();
  const pushSupported = isPushSupported();
  const targetId = role === 'admin' ? 'admin' : tenantId || '';

  const panelRef = useRef<HTMLDivElement | null>(null);
  const seenKeysRef = useRef<Set<string>>(new Set());
  const callbacksRef = useRef({
    onNewBookingReceived,
    onNotify,
    soundEnabled,
    role,
    tenantId,
  });

  useEffect(() => {
    callbacksRef.current = {
      onNewBookingReceived,
      onNotify,
      soundEnabled,
      role,
      tenantId,
    };
  }, [onNewBookingReceived, onNotify, soundEnabled, role, tenantId]);

  const refreshDevices = useCallback(async () => {
    if (!targetId || disabledPushControls) return;
    setDevicesLoading(true);
    try {
      const list = await fetchOwnerPushDevices({ tenantId: targetId, role });
      setDevices(list);
      if (list.some((d) => d.isCurrentDevice)) {
        setPushSubscribed(true);
      }
    } finally {
      setDevicesLoading(false);
    }
  }, [targetId, role, disabledPushControls]);

  // Close popover on outside click
  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  // Check cached server VAPID status when opening popover (ZERO Firestore reads!)
  useEffect(() => {
    if (!open || disabledPushControls) return;
    setPermState(getNotificationPermission());
    fetchPushServerConfig().then((cfg) => {
      setVapidConfigured(cfg.configured);
      setVapidStatusMsg(cfg.message || '');
    });
  }, [open, disabledPushControls]);

  // Lazy-load registered devices ONLY when user opens "إدارة الأجهزة المسجلة" (saves Firestore reads!)
  useEffect(() => {
    if (open && showDevices && !disabledPushControls) {
      void refreshDevices();
    }
  }, [open, showDevices, disabledPushControls, refreshDevices]);

  // Sync existing push subscription & load recent notifications on mount / tenant change
  useEffect(() => {
    let active = true;
    if (!targetId) return;

    fetchRecentNotifications({ tenantId: role === 'owner' ? tenantId : undefined, role }).then(
      (list) => {
        if (!active) return;
        for (const n of list) {
          seenKeysRef.current.add(n.id);
          if (n.bookingId) seenKeysRef.current.add(`bk:${n.bookingId}`);
        }
        setItems(list);
      }
    );

    if (!disabledPushControls && pushSupported) {
      setPermState(getNotificationPermission());
      getCurrentPushSubscription().then(async (sub) => {
        if (!active) return;
        if (sub && getNotificationPermission() === 'granted') {
          const synced = await syncExistingOwnerSubscription({
            tenantId: targetId,
            role,
          });
          if (active && synced) setPushSubscribed(true);
        } else {
          setPushSubscribed(false);
        }
      });
    }

    return () => {
      active = false;
    };
  }, [role, tenantId, targetId, disabledPushControls, pushSupported]);

  // Real-time SSE + BroadcastChannel listeners (ZERO polling)
  useEffect(() => {
    const scopeTenantId = role === 'owner' ? tenantId : undefined;
    if (role === 'owner' && !scopeTenantId) return;

    const handleLiveBooking = (booking: Booking, notif?: ClientNotificationItem) => {
      const dedupeKey = booking.id ? `bk:${booking.id}` : notif?.id || '';
      if (dedupeKey && seenKeysRef.current.has(dedupeKey)) return;
      if (dedupeKey) seenKeysRef.current.add(dedupeKey);
      if (notif?.id) seenKeysRef.current.add(notif.id);

      const entry: ClientNotificationItem = notif || {
        id: `local-${booking.id}-${Date.now()}`,
        tenantId: booking.tenantId,
        tenantName: tenantName || 'موقعك',
        targetAudience: role,
        type: 'new_booking',
        title: `حجز جديد — ${tenantName || 'موقعك'}`,
        body: `${booking.date} الساعة ${booking.time}${
          booking.referenceCode ? ` · ${booking.referenceCode}` : ''
        }`,
        bookingId: booking.id,
        referenceCode: booking.referenceCode,
        date: booking.date,
        time: booking.time,
        status: booking.status,
        url:
          role === 'admin'
            ? `/master-admin?tenantId=${encodeURIComponent(booking.tenantId)}&bookingId=${encodeURIComponent(booking.id)}`
            : `/dashboard?tab=bookings&bookingId=${encodeURIComponent(booking.id)}`,
        createdAt: booking.createdAt || new Date().toISOString(),
        read: false,
      };

      setItems((prev) => [entry, ...prev.filter((p) => p.id !== entry.id)].slice(0, 40));

      if (callbacksRef.current.soundEnabled) {
        playBookingChime();
      }
      callbacksRef.current.onNewBookingReceived?.(booking);
      callbacksRef.current.onNotify(entry.title);
    };

    const unsubSSE = subscribeToNotificationStream({
      tenantId: scopeTenantId,
      role,
      onConnectionStatus: (st) => {
        if (typeof st.webPushConfigured === 'boolean') {
          setVapidConfigured(st.webPushConfigured);
        }
      },
      onReadSync: (lastReadAt) => {
        const cutoffMs = Date.parse(lastReadAt);
        if (!Number.isFinite(cutoffMs)) return;
        setItems((prev) =>
          prev.map((item) => {
            const itemMs = Date.parse(item.createdAt || '');
            return !Number.isFinite(itemMs) || itemMs <= cutoffMs
              ? { ...item, read: true }
              : item;
          })
        );
      },
      onNotification: (notif) => {
        if (notif.id && seenKeysRef.current.has(notif.id)) return;
        if (notif.bookingId && seenKeysRef.current.has(`bk:${notif.bookingId}`)) return;

        if (notif.type === 'new_booking' && notif.bookingId) {
          seenKeysRef.current.add(`bk:${notif.bookingId}`);
          if (notif.id) seenKeysRef.current.add(notif.id);

          setItems((prev) => [notif, ...prev.filter((p) => p.id !== notif.id)].slice(0, 40));
          if (callbacksRef.current.soundEnabled) playBookingChime();
          callbacksRef.current.onNotify(notif.title);

          // Fetch the authoritative full booking record (1 single read) so dashboard & WhatsApp button have real data
          if (notif.tenantId) {
            fetchSingleBookingFromCloud(notif.tenantId, notif.bookingId).then((cloudBooking) => {
              if (cloudBooking) {
                callbacksRef.current.onNewBookingReceived?.(cloudBooking);
              }
            });
          }
        } else {
          if (notif.id) seenKeysRef.current.add(notif.id);
          setItems((prev) => [notif, ...prev.filter((p) => p.id !== notif.id)].slice(0, 40));
          if (callbacksRef.current.soundEnabled) playBookingChime();
          callbacksRef.current.onNotify(notif.title);
        }
      },
    });

    const unsubBC = subscribeLocalBookingBroadcast((bTenantId, booking) => {
      if (role === 'owner' && scopeTenantId && bTenantId !== scopeTenantId) return;
      handleLiveBooking(booking);
    });

    return () => {
      unsubSSE();
      unsubBC();
    };
  }, [role, tenantId, tenantName]);

  const unreadCount = items.filter((n) => !n.read).length;

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SOUND_PREF_KEY, next ? 'on' : 'off');
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  };

  const handleEnablePush = async () => {
    if (!targetId || pushBusy) return;
    setPushBusy(true);
    try {
      const res = await enableOwnerMobilePush({ tenantId: targetId, role });
      setPermState(getNotificationPermission());
      if (res.ok) {
        setPushSubscribed(true);
        await refreshDevices();
        onNotify('تم تفعيل الإشعارات بنجاح — ستصلك التنبيهات حتى لو كانت لوحة التحكم مغلقة.');
      } else if (res.reason === 'vapid_unconfigured') {
        setVapidConfigured(false);
        onNotify('إشعارات الخلفية (Web Push) غير مفعّلة حالياً حتى ضبط مفاتيح VAPID في السيرفر.');
      } else if (res.reason === 'ios_install_required') {
        setShowIOSGuide(true);
        onNotify('على iPhone يجب إضافة الموقع إلى الشاشة الرئيسية من Safari أولاً لتفعيل الإشعارات.');
      } else if (res.reason === 'denied') {
        onNotify('تم حظر الإشعارات في المتصفح — اسمح بالإشعارات من إعدادات الموقع أولاً.');
      } else if (res.reason === 'unsupported') {
        onNotify('هذا المتصفح لا يدعم إشعارات الويب (Web Push).');
      } else if (res.reason === 'unauthenticated') {
        onNotify('يرجى تسجيل الدخول أولاً لتفعيل الإشعارات.');
      } else {
        onNotify('تعذّر تفعيل الإشعارات حالياً. تحقق من الاتصال وحاول مجدداً.');
      }
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    if (!targetId || pushBusy) return;
    setPushBusy(true);
    try {
      await disableOwnerMobilePush(targetId, role);
      setPushSubscribed(false);
      await refreshDevices();
      onNotify('تم إيقاف الإشعارات لهذا الجهاز.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleDeleteDevice = async (device: RegisteredPushDevice) => {
    if (!targetId || deletingDeviceId) return;
    setDeletingDeviceId(device.id);
    try {
      const ok = await deleteOwnerPushDevice({
        tenantId: targetId,
        role,
        deviceId: device.id,
        isCurrentDevice: device.isCurrentDevice,
      });
      if (ok) {
        setDevices((prev) => prev.filter((d) => d.id !== device.id));
        if (device.isCurrentDevice) {
          setPushSubscribed(false);
        }
        onNotify(`تم حذف الجهاز (${device.deviceLabel}) من قائمة الإشعارات.`);
      } else {
        onNotify('تعذّر حذف الجهاز حالياً.');
      }
    } finally {
      setDeletingDeviceId(null);
    }
  };

  const handleTestPush = async () => {
    if (!targetId || testBusy) return;
    setTestBusy(true);
    try {
      const ok = await sendTestOwnerPush({ tenantId: targetId, role });
      if (ok) {
        onNotify('تم إرسال إشعار تجريبي إلى أجهزتك المشتركة بنجاح.');
      } else {
        onNotify('يرجى تفعيل الإشعارات أولاً ثم إعادة المحاولة.');
      }
    } finally {
      setTestBusy(false);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    const res = await markNotificationsRead({
      tenantId: role === 'owner' ? tenantId : undefined,
      role,
    });
    if (!res.ok) {
      callbacksRef.current.onNotify(
        res.error || 'تعذّر تحديث حالة قراءة الإشعارات سحابياً. حاول مرة أخرى.'
      );
      return;
    }
    const cutoffMs = res.lastReadAt ? Date.parse(res.lastReadAt) : Number.NaN;
    setItems((prev) =>
      prev.map((n) => {
        if (!Number.isFinite(cutoffMs)) return { ...n, read: true };
        const itemMs = Date.parse(n.createdAt || '');
        return !Number.isFinite(itemMs) || itemMs <= cutoffMs ? { ...n, read: true } : n;
      })
    );
  };

  const permissionBadge = (() => {
    if (vapidConfigured === false) {
      return {
        label: 'Web Push غير مفعّل (بانتظار مفاتيح VAPID)',
        cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
      };
    }
    if (iosCtx.needsHomeScreenInstall) {
      return {
        label: 'يتطلب تثبيت PWA على iPhone',
        cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
      };
    }
    if (!pushSupported || permState === 'unsupported') {
      return {
        label: 'غير مدعوم في هذا المتصفح',
        cls: 'bg-slate-500/15 text-slate-500 border-slate-500/30',
      };
    }
    if (permState === 'denied') {
      return {
        label: 'الإذن محظور',
        cls: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
      };
    }
    if (permState === 'granted' && pushSubscribed) {
      return {
        label: 'مفعّل ومشترك',
        cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
      };
    }
    if (permState === 'granted') {
      return {
        label: 'الإذن ممنوح — غير مسجّل بعد',
        cls: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
      };
    }
    return {
      label: 'بانتظار التفعيل',
      cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
    };
  })();

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="إشعارات الحجوزات"
        title="إشعارات الحجوزات والتنبيهات الفورية"
        className={`relative p-2 rounded-xl border transition-colors ${
          isLight
            ? 'border-[#e6ecf5] bg-[#f8f9fc] hover:border-[#f15a29]/50 hover:bg-[#fff5ef] text-[#1e2268]'
            : 'border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-200'
        }`}
      >
        {pushSubscribed ? (
          <BellRing className="w-4 h-4 text-emerald-500" />
        ) : (
          <Bell className="w-4 h-4" />
        )}
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -left-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-r from-[#ff723f] to-[#f15a29] text-white text-[10px] font-extrabold flex items-center justify-center font-mono-num shadow-sm">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          dir="rtl"
          className={`fixed sm:absolute left-3 right-3 sm:left-0 sm:right-auto top-16 sm:top-12 sm:w-[410px] rounded-2xl border shadow-2xl z-50 overflow-hidden ${
            isLight
              ? 'bg-white border-slate-200 text-slate-900'
              : 'bg-slate-900 border-slate-700 text-slate-100'
          }`}
        >
          {/* Header */}
          <div
            className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${
              isLight ? 'border-slate-100 bg-slate-50/70' : 'border-slate-800 bg-slate-950/60'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <BellRing className="w-4 h-4 text-[#f15a29] shrink-0" />
              <span className="text-xs font-extrabold truncate">إشعارات الحجوزات الفورية</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={toggleSound}
                title={soundEnabled ? 'كتم صوت التنبيه' : 'تفعيل صوت التنبيه'}
                className={`p-1.5 rounded-lg transition-colors ${
                  isLight ? 'hover:bg-slate-200/70 text-slate-600' : 'hover:bg-slate-800 text-slate-300'
                }`}
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void handleMarkAllRead()}
                  title="تحديد الكل كمقروء"
                  className={`p-1.5 rounded-lg transition-colors ${
                    isLight ? 'hover:bg-slate-200/70 text-emerald-600' : 'hover:bg-slate-800 text-emerald-400'
                  }`}
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق"
                className={`p-1.5 rounded-lg transition-colors ${
                  isLight ? 'hover:bg-slate-200/70 text-slate-400' : 'hover:bg-slate-800 text-slate-400'
                }`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Web Push Controls + Permission Status + Device Management + iPhone Guide */}
          {!disabledPushControls && (
            <div
              className={`px-4 py-3 border-b space-y-2.5 text-xs ${
                isLight ? 'border-slate-100 bg-[#fff9f5]' : 'border-slate-800 bg-slate-950/40'
              }`}
            >
              {/* Permission Status Row */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold opacity-75">حالة الإشعارات:</span>
                <span
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${permissionBadge.cls}`}
                >
                  {permissionBadge.label}
                </span>
              </div>

              {vapidConfigured === false && (
                <div
                  className={`rounded-xl p-2.5 border text-[11px] leading-relaxed ${
                    isLight
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-amber-950/30 border-amber-500/30 text-amber-200'
                  }`}
                >
                  <p className="font-bold">
                    {vapidStatusMsg ||
                      'إشعارات الخلفية (Web Push) غير مفعّلة حتى ضبط مفاتيح VAPID في متغيرات البيئة.'}
                  </p>
                  <p className="opacity-80 mt-0.5">
                    إشعارات لوحة التحكم الفورية (SSE) وعداد الحجوزات تعمل بشكل طبيعي.
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              {vapidConfigured === false ? null : pushSubscribed && permState === 'granted' ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={testBusy}
                      onClick={() => void handleTestPush()}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1e2268] hover:bg-[#2b3085] text-white text-[11px] font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <Send className="w-3 h-3" />
                      <span>{testBusy ? 'جارٍ الإرسال...' : 'إرسال إشعار تجريبي'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={pushBusy}
                      onClick={() => void handleDisablePush()}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-bold text-slate-500 hover:text-rose-500 hover:border-rose-400/50 transition-colors"
                    >
                      إيقاف هذا الجهاز
                    </button>
                    <PWAInstallButton compact />
                  </div>
                </div>
              ) : permState === 'denied' ? (
                <div className="flex items-start gap-2 text-[11px] text-rose-500 leading-relaxed">
                  <BellOff className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    إشعارات المتصفح محظورة على هذا الجهاز. افتح إعدادات الموقع من شريط العنوان واسمح بالإشعارات ثم أعد التفعيل.
                  </span>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-[11px] leading-relaxed opacity-85">
                    فعّل الإشعارات لتصلك تنبيهات الحجوزات الجديدة على الكمبيوتر أو Android أو iPhone حتى عندما تكون لوحة التحكم مغلقة.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={pushBusy}
                      onClick={() => void handleEnablePush()}
                      className="flex-1 min-h-[36px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#ff723f] to-[#f15a29] hover:from-[#ff8555] hover:to-[#e0481e] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-60"
                    >
                      <BellRing className="w-3.5 h-3.5" />
                      <span>{pushBusy ? 'جارٍ التفعيل...' : 'تفعيل الإشعارات'}</span>
                    </button>
                    {devices.length > 0 && (
                      <button
                        type="button"
                        disabled={testBusy}
                        onClick={() => void handleTestPush()}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#1e2268] hover:bg-[#2b3085] text-white text-[11px] font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                      >
                        <Send className="w-3 h-3" />
                        <span>اختبار</span>
                      </button>
                    )}
                    <PWAInstallButton compact />
                  </div>
                </div>
              )}

              {/* Sub-toggles: Registered Devices & iPhone Guide */}
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800/80">
                <button
                  type="button"
                  onClick={() => setShowDevices((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#1e2268] dark:text-slate-200 hover:text-[#f15a29] transition-colors"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>الأجهزة المشتركة ({devices.length})</span>
                  {showDevices ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-[#1e2268] dark:hover:text-white transition-colors"
                >
                  <Share className="w-3 h-3" />
                  <span>تعليمات iPhone</span>
                </button>
              </div>

              {/* iPhone / iPad PWA Activation Instructions */}
              {showIOSGuide && (
                <div
                  className={`p-2.5 rounded-xl border text-[11px] space-y-1.5 leading-relaxed ${
                    isLight
                      ? 'bg-sky-50 border-sky-200 text-slate-700'
                      : 'bg-sky-950/40 border-sky-800/60 text-slate-200'
                  }`}
                >
                  <p className="font-extrabold text-sky-700 dark:text-sky-300">
                    متطلبات تفعيل إشعارات iPhone / iPad (iOS 16.4+):
                  </p>
                  <ol className="list-decimal list-inside space-y-1">
                    <li>افتح الموقع من متصفح <strong>Safari</strong> (وليس متصفحاً داخلياً).</li>
                    <li>اضغط زر <strong>المشاركة (Share)</strong> ثم اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.</li>
                    <li>افتح التطبيق المثبّت من الشاشة الرئيسية وسجّل الدخول ثم اضغط <strong>تفعيل الإشعارات</strong>.</li>
                  </ol>
                </div>
              )}

              {/* Registered Devices Management List */}
              {showDevices && (
                <div
                  className={`rounded-xl border divide-y text-[11px] max-h-40 overflow-y-auto ${
                    isLight
                      ? 'bg-white border-slate-200 divide-slate-100'
                      : 'bg-slate-900 border-slate-800 divide-slate-800'
                  }`}
                >
                  {devicesLoading ? (
                    <div className="p-3 text-center opacity-60">جارٍ تحميل الأجهزة المسجّلة...</div>
                  ) : devices.length === 0 ? (
                    <div className="p-3 text-center opacity-60">
                      لا توجد أجهزة مشتركة في الإشعارات حالياً.
                    </div>
                  ) : (
                    devices.map((dev) => {
                      const isMobile = /iphone|ipad|android/i.test(dev.platform);
                      return (
                        <div
                          key={dev.id}
                          className="px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {isMobile ? (
                              <Smartphone className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            ) : (
                              <Laptop className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold truncate">{dev.deviceLabel}</span>
                                {dev.isCurrentDevice && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[9px] font-extrabold shrink-0">
                                    هذا الجهاز
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] opacity-55 font-mono-num" dir="ltr">
                                {formatIstanbulDate(dev.updatedAt, {
                                  day: '2-digit',
                                  month: '2-digit',
                                  year: 'numeric',
                                })}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={deletingDeviceId === dev.id}
                            onClick={() => void handleDeleteDevice(dev)}
                            title="حذف الجهاز"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {/* Notification Feed */}
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {items.length === 0 ? (
              <div className="p-6 text-center text-xs opacity-60">
                لا توجد إشعارات حجوزات جديدة حالياً.
              </div>
            ) : (
              items.map((item) => {
                // Resolve full booking locally inside authenticated dashboard so notifications stay lightweight & PII-free
                const matchedBooking = item.bookingId
                  ? bookings.find((b) => b.id === item.bookingId)
                  : undefined;

                const waConfirmUrl = buildOwnerWhatsappConfirmUrl({
                  customerPhone: matchedBooking?.customerPhone || item.customerPhone,
                  customerName: matchedBooking?.customerName || item.customerName,
                  tenantName: tenantName || item.tenantName || 'موقعنا',
                  serviceTitle: matchedBooking?.serviceTitle || item.serviceTitle,
                  date: matchedBooking?.date || item.date,
                  timeFormatted: (matchedBooking?.time || item.time)
                    ? formatTimeArabic((matchedBooking?.time || item.time)!)
                    : undefined,
                  referenceCode: matchedBooking?.referenceCode || item.referenceCode,
                });

                return (
                  <div
                    key={item.id}
                    className={`px-4 py-3 space-y-2 transition-colors ${
                      !item.read
                        ? isLight
                          ? 'bg-orange-50/70'
                          : 'bg-amber-500/10'
                        : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={async () => {
                        setOpen(false);
                        onSelectNotification?.(item);
                        if (item.read) return;
                        const res = await markNotificationsRead({
                          tenantId: role === 'owner' ? tenantId : undefined,
                          role,
                          ids: [item.id],
                        });
                        if (!res.ok) {
                          callbacksRef.current.onNotify(
                            res.error || 'تعذّر تحديث حالة قراءة الإشعارات سحابياً.'
                          );
                          return;
                        }
                        const cutoffMs = res.lastReadAt ? Date.parse(res.lastReadAt) : Number.NaN;
                        setItems((prev) =>
                          prev.map((x) => {
                            if (x.id === item.id) return { ...x, read: true };
                            if (!Number.isFinite(cutoffMs)) return x;
                            const itemMs = Date.parse(x.createdAt || '');
                            return !Number.isFinite(itemMs) || itemMs <= cutoffMs
                              ? { ...x, read: true }
                              : x;
                          })
                        );
                      }}
                      className="w-full text-start flex items-start gap-3"
                    >
                      <span
                        className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                          !item.read ? 'bg-[#f15a29]' : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-xs font-extrabold truncate">{item.title}</p>
                        <p className="text-[11px] opacity-75 line-clamp-2">{item.body}</p>
                        <p className="text-[10px] opacity-55 font-mono-num" dir="ltr">
                          {formatIstanbulDate(item.createdAt, {
                            hour: '2-digit',
                            minute: '2-digit',
                            day: '2-digit',
                            month: '2-digit',
                            hourCycle: 'h23',
                          })}
                        </p>
                      </div>
                    </button>

                    {waConfirmUrl && (
                      <div className="ps-5">
                        <a
                          href={waConfirmUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>إرسال رسالة تأكيد جاهزة عبر واتساب</span>
                        </a>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
