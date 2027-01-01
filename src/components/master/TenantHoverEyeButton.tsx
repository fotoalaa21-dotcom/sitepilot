import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PlatformState, Tenant } from '../../types';
import { WEBSITE_TEMPLATE_META } from '../../store/platformStore';
import { buildBookingUrl } from '../../utils/router';
import { PreviewViewportIframe } from './PreviewViewportIframe';
import { CustomerBookingPage } from '../../pages/CustomerBookingPage';
import { normalizeCustomHtmlDocument, subscribeStockCache } from '../../utils/htmlDesignUtils';
import { ExternalLink, Eye, Globe } from 'lucide-react';

interface TenantHoverEyeButtonProps {
  tenant: Tenant;
  state: PlatformState;
  label?: string;
  compact?: boolean;
  iconOnly?: boolean;
  isLight?: boolean;
  variant?: 'primary' | 'subtle';
}

const CARD_W = 420;
const VIEWPORT_H = 258;
const LOGICAL_W = 1200;
const SCALE = CARD_W / LOGICAL_W;
const LOGICAL_H = Math.round(VIEWPORT_H / SCALE);
const TOTAL_CARD_H = VIEWPORT_H + 54;

export const TenantHoverEyeButton: React.FC<TenantHoverEyeButtonProps> = ({
  tenant,
  state,
  label = 'الموقع',
  compact = false,
  iconOnly = false,
  isLight = false,
  variant = 'primary',
}) => {
  const triggerRef = useRef<HTMLAnchorElement | null>(null);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [tipOpen, setTipOpen] = useState(false);
  const [tipCoords, setTipCoords] = useState<{ top: number; left: number; below: boolean }>({
    top: 0,
    left: 0,
    below: false,
  });
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const liveUrl = buildBookingUrl(tenant.slug);
  const displayUrl = tenant.customDomain || `/${tenant.slug}`;
  const templateLabel = WEBSITE_TEMPLATE_META[tenant.templateId]?.label || tenant.templateId;

  const clearTimers = () => {
    if (openTimerRef.current) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const [stockVer, setStockVer] = useState(0);

  useEffect(() => {
    const unsub = subscribeStockCache(() => setStockVer((v) => v + 1));
    return () => {
      clearTimers();
      unsub();
    };
  }, []);

  const computeCoords = () => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;

    // Prefer opening above or below aligned with button, staying strictly inside viewport
    let left = rect.right - CARD_W;
    if (left < margin) left = rect.left;
    if (left + CARD_W > vw - margin) left = Math.max(margin, vw - CARD_W - margin);

    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    let top: number;
    if (spaceBelow >= TOTAL_CARD_H || spaceBelow >= spaceAbove) {
      top = Math.min(rect.bottom + 10, vh - TOTAL_CARD_H - margin);
    } else {
      top = Math.max(margin, rect.top - TOTAL_CARD_H - 10);
    }
    setCoords({ top: Math.max(margin, top), left });
  };

  const computeTipCoords = () => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const below = rect.top < 48;
    setTipCoords({
      top: below ? rect.bottom + 8 : rect.top - 8,
      left: rect.left + rect.width / 2,
      below,
    });
  };

  const handleEnter = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (iconOnly && !open) {
      computeTipCoords();
      setTipOpen(true);
    }
    if (open) return;
    openTimerRef.current = window.setTimeout(() => {
      computeCoords();
      setTipOpen(false);
      setOpen(true);
    }, iconOnly ? 260 : 130);
  };

  const handleLeave = () => {
    if (openTimerRef.current) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    setTipOpen(false);
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 180);
  };

  const btnClasses = iconOnly
    ? isLight
      ? 'h-8 w-8 rounded-lg bg-white hover:bg-sky-50 text-sky-700 hover:text-sky-800 border border-slate-200 hover:border-sky-300 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0'
      : 'h-8 w-8 rounded-lg bg-slate-900 hover:bg-sky-500/20 text-sky-400 hover:text-sky-300 border border-slate-700 hover:border-sky-500/50 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0'
    : variant === 'subtle'
    ? isLight
      ? 'h-8 px-2.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-950 border border-slate-200 hover:border-slate-300 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0'
      : 'h-8 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 hover:text-white border border-slate-700 hover:border-slate-600 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0'
    : compact
    ? isLight
      ? 'h-8 px-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0'
      : 'h-8 px-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0'
    : isLight
    ? 'h-8 px-3 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0'
    : 'h-8 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0';

  return (
    <>
      <a
        ref={triggerRef}
        href={liveUrl}
        target="_blank"
        rel="noopener noreferrer"
        onMouseEnter={handleEnter}
        onMouseLeave={handleLeave}
        onFocus={handleEnter}
        onBlur={handleLeave}
        aria-label={`فتح الموقع المباشر (${displayUrl})`}
        className={btnClasses}
      >
        <Eye className={iconOnly ? 'w-4 h-4 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
        {!iconOnly && label && <span>{label}</span>}
      </a>

      {iconOnly &&
        tipOpen &&
        !open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            dir="rtl"
            role="tooltip"
            style={{
              position: 'fixed',
              top: `${tipCoords.top}px`,
              left: `${tipCoords.left}px`,
              transform: tipCoords.below ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
              zIndex: 9999,
            }}
            className={`editor-isolated pointer-events-none px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap shadow-lg ${
              isLight
                ? 'bg-[#1e2268] text-white'
                : 'bg-slate-800 text-white border border-slate-700'
            }`}
          >
            فتح الموقع المباشر (معاينة سريعة)
          </div>,
          document.body
        )}

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            dir="rtl"
            onMouseEnter={handleEnter}
            onMouseLeave={handleLeave}
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${CARD_W}px`,
              zIndex: 9999,
            }}
            className="editor-isolated animate-toast-pop rounded-2xl overflow-hidden border border-slate-700/90 bg-slate-950 shadow-[0_24px_65px_-12px_rgba(0,0,0,0.75)]"
          >
            {/* Mini Browser Header */}
            <div className="h-[54px] px-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex items-center gap-1 shrink-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-white truncate">{tenant.name}</p>
                  <p className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                    <Globe className="w-2.5 h-2.5 text-sky-400 shrink-0" />
                    <span dir="ltr" className="font-mono-num truncate">
                      {displayUrl}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="truncate text-amber-400">{templateLabel}</span>
                  </p>
                </div>
              </div>

              <a
                href={liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 transition-colors"
              >
                <span>فتح</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {/* Live Scaled Website Preview Viewport */}
            <a
              href={liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              style={{ width: `${CARD_W}px`, height: `${VIEWPORT_H}px` }}
              className="block relative overflow-hidden bg-slate-950 group"
              title="اضغط لفتح الموقع في تبويب جديد"
            >
              <div
                dir="rtl"
                style={{
                  width: `${LOGICAL_W}px`,
                  height: `${LOGICAL_H}px`,
                  transform: `scale(${SCALE})`,
                  transformOrigin: 'top left',
                }}
                className="pointer-events-none select-none overflow-hidden bg-slate-950"
              >
                {tenant.useCustomHtml && tenant.customHtml && tenant.customHtml.trim().length > 0 ? (
                  <iframe
                    key={`hover-eye-html-${tenant.id}-${stockVer}`}
                    title={`معاينة سريعة — ${tenant.name}`}
                    srcDoc={normalizeCustomHtmlDocument(tenant.customHtml, tenant.fontFamily)}
                    sandbox="allow-scripts"
                    className="w-full h-full border-0 block bg-white"
                  />
                ) : (
                  <PreviewViewportIframe
                    key={`hover-eye-${tenant.id}-${tenant.templateId}-${tenant.theme}`}
                    title={`معاينة سريعة — ${tenant.name}`}
                    className="w-full h-full border-0 block"
                  >
                    <CustomerBookingPage
                      slug={tenant.slug}
                      state={state}
                      previewTenant={tenant}
                      isPreview
                      onUpdateState={() => {}}
                      onRecordVisit={() => {}}
                    />
                  </PreviewViewportIframe>
                )}
              </div>
              <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent flex items-end justify-center pb-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <span className="px-3 py-1 rounded-full bg-slate-900/95 border border-sky-500/50 text-[11px] font-bold text-sky-300 inline-flex items-center gap-1.5 shadow-lg">
                  <ExternalLink className="w-3 h-3" />
                  <span>اضغط لفتح الموقع المباشر</span>
                </span>
              </div>
            </a>
          </div>,
          document.body
        )}
    </>
  );
};
