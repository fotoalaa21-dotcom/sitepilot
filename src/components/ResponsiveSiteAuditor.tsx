import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Monitor,
  Play,
  RefreshCw,
  Smartphone,
} from 'lucide-react';
import { formatIstanbulDate } from '../utils/formatters';

interface ViewportAuditMetrics {
  width: number;
  scrollWidth: number;
  clientWidth: number;
  hasHorizontalOverflow: boolean;
  brokenImagesCount: number;
  totalImagesCount: number;
  smallTouchTargetsCount: number;
  hasMainHeading: boolean;
  hasViewportMeta: boolean;
}

interface ResponsiveAuditResult {
  checkedAt: string;
  mobile: ViewportAuditMetrics;
  desktop: ViewportAuditMetrics;
}

interface ResponsiveSiteAuditorProps {
  tenantSlug: string;
  mode: 'light' | 'dark';
}

function measureIframeDocument(doc: Document, targetWidth: number): ViewportAuditMetrics {
  const docEl = doc.documentElement;
  const scrollWidth = Math.max(docEl?.scrollWidth || 0, doc.body?.scrollWidth || 0);
  const clientWidth = docEl?.clientWidth || targetWidth;
  const hasHorizontalOverflow = scrollWidth > clientWidth + 3;

  const imgs = Array.from(doc.querySelectorAll('img'));
  let brokenImagesCount = 0;
  for (const img of imgs) {
    const style = doc.defaultView?.getComputedStyle(img);
    if (style && style.display === 'none') continue;
    if (img.complete && img.naturalWidth === 0) {
      brokenImagesCount += 1;
    }
  }

  let smallTouchTargetsCount = 0;
  if (targetWidth <= 480) {
    const interactives = Array.from(doc.querySelectorAll('button, a'));
    for (const el of interactives) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.height < 34 && rect.width < 120) {
        smallTouchTargetsCount += 1;
      }
    }
  }

  const hasMainHeading = Boolean(doc.querySelector('h1, h2'));
  const hasViewportMeta = Boolean(doc.querySelector('meta[name="viewport"]'));

  return {
    width: targetWidth,
    scrollWidth,
    clientWidth,
    hasHorizontalOverflow,
    brokenImagesCount,
    totalImagesCount: imgs.length,
    smallTouchTargetsCount,
    hasMainHeading,
    hasViewportMeta,
  };
}

export const ResponsiveSiteAuditor: React.FC<ResponsiveSiteAuditorProps> = ({
  tenantSlug,
  mode,
}) => {
  const [running, setRunning] = useState(false);
  const [phaseLabel, setPhaseLabel] = useState('');
  const [auditError, setAuditError] = useState('');
  const [result, setResult] = useState<ResponsiveAuditResult | null>(null);
  const [auditRunKey, setAuditRunKey] = useState(0);
  const [frameWidth, setFrameWidth] = useState<number>(375);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const timersRef = useRef<number[]>([]);

  const isLight = mode === 'light';
  const cardBg = isLight
    ? 'bg-white border-slate-200 text-[#1e2268]'
    : 'bg-slate-900 border-slate-800 text-slate-100';
  const subCardBg = isLight
    ? 'bg-[#f8f9fc] border-slate-200'
    : 'bg-slate-950 border-slate-800';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const startAudit = () => {
    if (running || !tenantSlug) return;
    clearTimers();
    setAuditError('');
    setRunning(true);
    setFrameWidth(375);
    setPhaseLabel('جارٍ تحميل الصفحة على مقاس الموبايل (375px)...');
    setAuditRunKey((k) => k + 1);
  };

  const handleFrameLoad = () => {
    if (!running || auditRunKey === 0) return;

    const t1 = window.setTimeout(() => {
      try {
        const frame = iframeRef.current;
        const doc = frame?.contentDocument;
        if (!doc) {
          setAuditError('تعذّرت قراءة محتوى المعاينة — تأكد من نشر الصفحة.');
          setRunning(false);
          return;
        }
        const mobileMetrics = measureIframeDocument(doc, 375);

        setPhaseLabel('جارٍ فحص التخطيط على مقاس الحاسوب (1280px)...');
        setFrameWidth(1280);

        const t2 = window.setTimeout(() => {
          try {
            const d2 = iframeRef.current?.contentDocument;
            if (!d2) {
              setAuditError('تعذّر إكمال فحص الحاسوب.');
              setRunning(false);
              return;
            }
            const desktopMetrics = measureIframeDocument(d2, 1280);
            setResult({
              checkedAt: formatIstanbulDate(new Date(), {
                hour: '2-digit',
                minute: '2-digit',
                hourCycle: 'h23',
              }),
              mobile: mobileMetrics,
              desktop: desktopMetrics,
            });
          } catch {
            setAuditError('حدث خطأ غير متوقع أثناء فحص مقاس الحاسوب.');
          } finally {
            setRunning(false);
            setPhaseLabel('');
          }
        }, 420);
        timersRef.current.push(t2);
      } catch {
        setAuditError('تعذّر فحص الصفحة تلقائياً.');
        setRunning(false);
        setPhaseLabel('');
      }
    }, 650);
    timersRef.current.push(t1);
  };

  const renderViewportCard = (
    title: string,
    Icon: React.ComponentType<{ className?: string }>,
    m: ViewportAuditMetrics,
    isMobile: boolean
  ) => {
    const checks = [
      {
        label: 'خلوّ الشاشة من التمرير الأفقي',
        ok: !m.hasHorizontalOverflow,
        detail: !m.hasHorizontalOverflow
          ? `العرض منضبط (${m.clientWidth}px)`
          : `يوجد خروج أفقي بمقدار ${m.scrollWidth - m.clientWidth}px يسبب تمرير جانبي مزعج.`,
      },
      {
        label: 'سلامة تحميل الصور',
        ok: m.brokenImagesCount === 0,
        detail:
          m.brokenImagesCount === 0
            ? m.totalImagesCount > 0
              ? `جميع الصور (${m.totalImagesCount}) تعمل بشكل سليم`
              : 'لا توجد صور مكسورة'
            : `يوجد ${m.brokenImagesCount} صورة لم تتحمل — يُنصح باستبدالها.`,
      },
      {
        label: 'وجود عنوان رئيسي واضح',
        ok: m.hasMainHeading,
        detail: m.hasMainHeading
          ? 'العنوان الرئيسي ظاهر ومقروء'
          : 'لم يُعثر على عنوان رئيسي واضح (H1/H2).',
      },
      ...(isMobile
        ? [
            {
              label: 'أزرار لمس مريحة للإصبع',
              ok: m.smallTouchTargetsCount === 0,
              detail:
                m.smallTouchTargetsCount === 0
                  ? 'أحجام الأزرار مناسبة للمس على الهاتف'
                  : `يوجد ${m.smallTouchTargetsCount} زر صغير الارتفاع على الموبايل.`,
            },
          ]
        : []),
    ];

    return (
      <div className={`border rounded-xl p-4 space-y-3 ${subCardBg}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Icon className="w-4 h-4 text-[#ff6c4c]" />
            <h3 className="text-xs sm:text-sm font-extrabold">{title}</h3>
          </div>
          <span className={`text-[11px] font-mono-num ${mutedText}`} dir="ltr">
            {m.width}px
          </span>
        </div>

        <div className="space-y-2">
          {checks.map((chk) => (
            <div key={chk.label} className="flex items-start gap-2 text-xs">
              {chk.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <p className="font-bold">{chk.label}</p>
                <p className={`text-[11px] ${mutedText}`}>{chk.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className={`border rounded-2xl p-6 space-y-4 ${cardBg}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-[#ff6c4c]" />
            <h2 className="text-base font-extrabold">
              فحص التجاوب المباشر على الموبايل والحاسوب
            </h2>
          </div>
          <p className={`text-xs ${mutedText} leading-relaxed`}>
            يفتح موقعك المنشور فعلياً على مقاس الهاتف (375px) والحاسوب (1280px) مجاناً للتأكد من عدم وجود قص أو تمرير أفقي أو صور معطّلة.
          </p>
        </div>

        <button
          type="button"
          onClick={startAudit}
          disabled={running || !tenantSlug}
          className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-60 ${
            isLight
              ? 'bg-[#1e2268] hover:bg-[#ff6c4c] text-white'
              : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
          }`}
        >
          {running ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جارٍ الفحص...</span>
            </>
          ) : result ? (
            <>
              <RefreshCw className="w-4 h-4" />
              <span>إعادة فحص الشاشات</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              <span>فحص الموبايل والحاسوب</span>
            </>
          )}
        </button>
      </div>

      {running && phaseLabel && (
        <p className={`text-xs font-semibold ${mutedText}`}>{phaseLabel}</p>
      )}

      {auditError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
          {auditError}
        </div>
      )}

      {result && (
        <div className="space-y-3 pt-1">
          <div className="grid md:grid-cols-2 gap-4">
            {renderViewportCard('توافق شاشة الموبايل', Smartphone, result.mobile, true)}
            {renderViewportCard('توافق شاشة الحاسوب', Monitor, result.desktop, false)}
          </div>
          <p className={`text-[11px] ${mutedText}`}>
            آخر فحص مباشر: {result.checkedAt} (تم الفحص دون احتساب زيارة إضافية في الإحصائيات).
          </p>
        </div>
      )}

      {/* Off-screen same-origin sandbox iframe used strictly during active audit */}
      {auditRunKey > 0 && running && (
        <iframe
          key={auditRunKey}
          ref={iframeRef}
          title="معاينة الفحص المتجاوب"
          src={`/booking-view/?slug=${encodeURIComponent(tenantSlug)}&audit=1`}
          onLoad={handleFrameLoad}
          aria-hidden="true"
          tabIndex={-1}
          style={{
            position: 'fixed',
            left: '-12000px',
            top: 0,
            width: `${frameWidth}px`,
            height: '800px',
            opacity: 0,
            pointerEvents: 'none',
            border: 0,
          }}
        />
      )}
    </div>
  );
};
