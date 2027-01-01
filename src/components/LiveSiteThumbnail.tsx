import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { PlatformState, Tenant } from '../types';
import { loadPlatformState } from '../store/platformStore';
import { PreviewViewportIframe } from './master/PreviewViewportIframe';
import { lazyWithRetry } from '../utils/lazyWithRetry';

const LazyCustomerBookingPage = lazyWithRetry(() =>
  import('../pages/CustomerBookingPage').then((m) => ({ default: m.CustomerBookingPage }))
);
import {
  areHtmlLocalFontsReady,
  areHtmlStockAssetsReady,
  ensureLocalFontsCachedForHtml,
  ensureStockAssetsCached,
  normalizeCustomHtmlDocument,
  preloadStockPhotoDataUris,
  subscribeStockCache,
} from '../utils/htmlDesignUtils';

interface LiveSiteThumbnailProps {
  tenant: Tenant;
  state?: PlatformState;
  aspectClass?: string;
  showBrowserBar?: boolean;
  eager?: boolean;
  className?: string;
}

const LOGICAL_WIDTH = 1280;

const THUMBNAIL_REVEAL_CSS = `<style id="__thumb_reveal">
html, body { overflow: hidden !important; pointer-events: none !important; user-select: none !important; }
.reveal, [data-reveal] { opacity: 1 !important; transform: none !important; transition: none !important; }
.intro[data-phase], .page-curtain, #preloader, .preloader { display: none !important; opacity: 0 !important; pointer-events: none !important; }
</style>`;

function injectThumbnailCss(htmlDoc: string): string {
  if (!htmlDoc) return '';
  if (/<\/head>/i.test(htmlDoc)) {
    return htmlDoc.replace(/<\/head>/i, `${THUMBNAIL_REVEAL_CSS}</head>`);
  }
  return `${THUMBNAIL_REVEAL_CSS}${htmlDoc}`;
}

/**
 * Renders an authentic miniature of the website's actual homepage (navbar + hero +
 * typography + palette) inside a scaled 1280px viewport for every site & template
 * (both React templates and Custom HTML / AI-generated / future websites),
 * using IntersectionObserver lazy-mounting so grids stay fast and responsive.
 */
export const LiveSiteThumbnail: React.FC<LiveSiteThumbnailProps> = ({
  tenant,
  state,
  aspectClass = 'aspect-[16/10]',
  showBrowserBar = false,
  eager = false,
  className = '',
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [boxSize, setBoxSize] = useState({ width: 380, height: 214 });
  const [hasEntered, setHasEntered] = useState(eager);
  const [stockVersion, setStockVersion] = useState(0);
  const [forceCustomMount, setForceCustomMount] = useState(false);

  const hasCustomHtml = Boolean(
    tenant.useCustomHtml && tenant.customHtml && tenant.customHtml.trim().length > 0
  );
  const customHtmlRaw = hasCustomHtml ? tenant.customHtml || '' : '';

  const effectiveState = useMemo(() => state || loadPlatformState(), [state]);

  useEffect(() => {
    if (!hasEntered) return;
    preloadStockPhotoDataUris();
  }, [hasEntered]);

  useEffect(() => subscribeStockCache(() => setStockVersion((v) => v + 1)), []);

  useEffect(() => {
    if (eager) {
      setHasEntered(true);
      return;
    }
    const el = stageRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setHasEntered(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setHasEntered(true);
          io.disconnect();
        }
      },
      { rootMargin: '320px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [eager]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 20 && r.height > 20) {
        setBoxSize({ width: r.width, height: r.height });
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  useEffect(() => {
    if (!hasEntered || !hasCustomHtml || !customHtmlRaw) return;
    ensureStockAssetsCached(customHtmlRaw);
    ensureLocalFontsCachedForHtml(customHtmlRaw, tenant.fontFamily);
  }, [hasEntered, hasCustomHtml, customHtmlRaw, tenant.fontFamily, stockVersion]);

  const customAssetsReady = useMemo(() => {
    if (!hasEntered || !hasCustomHtml || !customHtmlRaw) return true;
    void stockVersion;
    return (
      areHtmlStockAssetsReady(customHtmlRaw) &&
      areHtmlLocalFontsReady(customHtmlRaw, tenant.fontFamily)
    );
  }, [hasEntered, hasCustomHtml, customHtmlRaw, tenant.fontFamily, stockVersion]);

  useEffect(() => {
    if (!hasEntered || !hasCustomHtml || customAssetsReady || forceCustomMount) return;
    const timer = window.setTimeout(() => setForceCustomMount(true), 850);
    return () => window.clearTimeout(timer);
  }, [hasEntered, hasCustomHtml, customAssetsReady, forceCustomMount]);

  const canMountCustomHtml = hasEntered && hasCustomHtml && (customAssetsReady || forceCustomMount);

  const thumbSrcDoc = useMemo(() => {
    if (!canMountCustomHtml || !customHtmlRaw) return '';
    void stockVersion;
    return injectThumbnailCss(normalizeCustomHtmlDocument(customHtmlRaw, tenant.fontFamily));
  }, [canMountCustomHtml, customHtmlRaw, tenant.fontFamily, stockVersion]);

  const scale = Math.max(0.08, boxSize.width / LOGICAL_WIDTH);
  const logicalHeight = Math.max(680, Math.round(boxSize.height / scale));
  const accent = tenant.accentColor || '#f15a29';
  const bgTone = tenant.backgroundColor || '#0f172a';

  return (
    <div
      style={{ backgroundColor: bgTone }}
      className={`preview-isolated w-full flex flex-col overflow-hidden select-none ${className}`}
    >
      {showBrowserBar && (
        <div
          dir="ltr"
          className="h-4 px-2 bg-slate-100 border-b border-slate-200/90 flex items-center gap-1.5 shrink-0"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-rose-400/90 shrink-0" />
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400/90 shrink-0" />
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/90 shrink-0" />
        </div>
      )}

      <div
        ref={stageRef}
        dir="ltr"
        className={`${aspectClass} w-full relative overflow-hidden`}
        style={{ backgroundColor: bgTone }}
      >
        {!hasEntered || (hasCustomHtml && !canMountCustomHtml) ? (
          <div
            dir="rtl"
            className="w-full h-full p-4 flex flex-col justify-between text-white"
            style={{
              background: `linear-gradient(135deg, ${bgTone} 0%, #1e293b 100%)`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-extrabold text-white shrink-0"
                  style={{ backgroundColor: accent }}
                >
                  {tenant.logoInitials || tenant.name.slice(0, 2)}
                </span>
                <span className="text-xs font-extrabold truncate text-white/90">{tenant.name}</span>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white/10 text-white/75 shrink-0">
                معاينة الصفحة
              </span>
            </div>

            <div className="space-y-2 max-w-[85%]">
              <div className="h-3 w-2/3 rounded bg-white/15 animate-pulse" />
              <div className="h-2.5 w-1/2 rounded bg-white/10 animate-pulse" />
              <div
                className="h-5 w-24 rounded-md opacity-80"
                style={{ backgroundColor: accent }}
              />
            </div>
          </div>
        ) : (
          <div
            dir="rtl"
            style={{
              width: `${LOGICAL_WIDTH}px`,
              height: `${logicalHeight}px`,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
            className="pointer-events-none select-none overflow-hidden"
          >
            {hasCustomHtml ? (
              <iframe
                key={`thumb-html-${tenant.id}-${customAssetsReady ? 'ready' : 'fb'}-${tenant.fontFamily || 'default'}`}
                title={`معاينة الصفحة الرئيسية — ${tenant.name}`}
                srcDoc={thumbSrcDoc}
                sandbox="allow-scripts"
                className="w-full h-full border-0 block bg-white"
              />
            ) : (
              <PreviewViewportIframe
                key={`thumb-react-${tenant.id}-${tenant.templateId}-${tenant.theme}-${tenant.accentColor}`}
                title={`معاينة الصفحة الرئيسية — ${tenant.name}`}
                className="w-full h-full border-0 block"
              >
                <Suspense fallback={null}>
                  <LazyCustomerBookingPage
                    slug={tenant.slug}
                    state={effectiveState}
                    previewTenant={tenant}
                    isPreview
                    thumbnailOnly
                    onUpdateState={() => {}}
                    onRecordVisit={() => {}}
                  />
                </Suspense>
              </PreviewViewportIframe>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
