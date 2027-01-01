import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookingTheme, Tenant } from '../types';
import { WEBSITE_TEMPLATE_META } from '../store/platformStore';
import { hexToRgba, isDarkHexColor } from '../utils/colorUtils';
import { isPromoBannerActive } from '../utils/tenantExtras';
import {
  areHtmlStockAssetsReady,
  ensureLocalFontsCachedForHtml,
  ensureStockAssetsCached,
  normalizeCustomHtmlDocument,
  resolveSiteFontStack,
  resolveStockPreviewSrc,
  subscribeStockCache,
} from '../utils/htmlDesignUtils';
import {
  Calendar,
  ExternalLink,
  Globe,
  Instagram,
  LayoutGrid,
  MapPin,
  MessageCircle,
  Monitor,
  Phone,
  Share2,
  Smartphone,
  Sparkles,
  Wifi,
} from 'lucide-react';

interface TenantLivePreviewProps {
  tenant: Tenant;
}

type PreviewLayoutStyle = 'classic' | 'grid' | 'editorial' | 'neon';
type PreviewSurfaceMode = 'website' | 'bio';

interface PreviewLinkItem {
  id: string;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  isPrimary?: boolean;
}

const PREVIEW_THEME_STYLES: Record<
  BookingTheme,
  {
    pageBgHex: string;
    cardBg: string;
    border: string;
    heading: string;
    body: string;
    muted: string;
    fontClass: string;
    defaultLayout: PreviewLayoutStyle;
    isDark: boolean;
  }
> = {
  'dark-luxury': {
    pageBgHex: '#0b1120',
    cardBg: 'bg-white/[0.06]',
    border: 'border-white/15',
    heading: 'text-white',
    body: 'text-slate-200',
    muted: 'text-slate-400',
    fontClass: "font-['Cairo',sans-serif]",
    defaultLayout: 'neon',
    isDark: true,
  },
  'light-clinic': {
    pageBgHex: '#f8fafc',
    cardBg: 'bg-white',
    border: 'border-slate-200',
    heading: 'text-slate-900',
    body: 'text-slate-700',
    muted: 'text-slate-500',
    fontClass: "font-['Tajawal',sans-serif]",
    defaultLayout: 'classic',
    isDark: false,
  },
  'emerald-modern': {
    pageBgHex: '#ecfdf5',
    cardBg: 'bg-white',
    border: 'border-emerald-200/80',
    heading: 'text-slate-950',
    body: 'text-slate-700',
    muted: 'text-slate-600',
    fontClass: "font-['Cairo',sans-serif]",
    defaultLayout: 'grid',
    isDark: false,
  },
  'royal-warm': {
    pageBgHex: '#faf7f2',
    cardBg: 'bg-white',
    border: 'border-stone-200',
    heading: 'text-stone-950',
    body: 'text-stone-700',
    muted: 'text-stone-500',
    fontClass: "font-['Tajawal',sans-serif]",
    defaultLayout: 'editorial',
    isDark: false,
  },
};

function sanitizeSafeUrl(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('tel:') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function getCleanInitials(rawInitials?: string, fallbackName?: string): string {
  const cleanText = (val?: string) =>
    (val || '')
      .replace(/[^\p{L}\p{N}\s]/gu, '')
      .replace(/\s+/g, ' ')
      .trim();

  const preferred = cleanText(rawInitials);
  if (preferred.length >= 1) {
    return preferred.slice(0, 2).toUpperCase();
  }

  const fromName = cleanText(fallbackName);
  if (fromName.length >= 1) {
    const parts = fromName.split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
    }
    return fromName.slice(0, 2).toUpperCase();
  }
  return 'MB';
}

const MOBILE_LOGICAL_WIDTH = 375;
const MOBILE_VIEWPORT_HEIGHT = 560;
const DESKTOP_LOGICAL_WIDTH = 1280;
const DESKTOP_LOGICAL_HEIGHT = 820;

export const TenantLivePreview: React.FC<TenantLivePreviewProps> = ({ tenant }) => {
  const hasCustomHtml = Boolean(
    tenant.useCustomHtml && tenant.customHtml && tenant.customHtml.trim().length > 0
  );
  const [device, setDevice] = useState<'mobile' | 'desktop'>('mobile');
  const [surfaceMode, setSurfaceMode] = useState<PreviewSurfaceMode>(
    hasCustomHtml ? 'website' : 'bio'
  );
  const [layoutOverride, setLayoutOverride] = useState<PreviewLayoutStyle | 'auto'>('auto');
  const [showQuickBar, setShowQuickBar] = useState(true);
  const [coverFailed, setCoverFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [stockVersion, setStockVersion] = useState(0);
  const [forceIframeMount, setForceIframeMount] = useState(false);

  const mobileStageRef = useRef<HTMLDivElement | null>(null);
  const desktopStageRef = useRef<HTMLDivElement | null>(null);
  const [mobileScale, setMobileScale] = useState(0.84);
  const [desktopScale, setDesktopScale] = useState(0.32);

  useEffect(() => {
    setSurfaceMode(hasCustomHtml ? 'website' : 'bio');
    setForceIframeMount(false);
  }, [tenant.id, hasCustomHtml]);

  useEffect(() => subscribeStockCache(() => setStockVersion((v) => v + 1)), []);

  useEffect(() => {
    if (hasCustomHtml && tenant.customHtml) {
      ensureStockAssetsCached(tenant.customHtml);
      ensureLocalFontsCachedForHtml(tenant.customHtml, tenant.fontFamily);
    } else if (tenant.coverImage?.startsWith('/stock/')) {
      ensureStockAssetsCached([tenant.coverImage]);
    }
  }, [hasCustomHtml, tenant.customHtml, tenant.fontFamily, tenant.coverImage]);

  const assetsReady = useMemo(() => {
    if (!hasCustomHtml || !tenant.customHtml) return true;
    void stockVersion;
    return areHtmlStockAssetsReady(tenant.customHtml);
  }, [hasCustomHtml, tenant.customHtml, stockVersion]);

  useEffect(() => {
    if (!hasCustomHtml || assetsReady || forceIframeMount) return;
    const timer = window.setTimeout(() => setForceIframeMount(true), 1800);
    return () => window.clearTimeout(timer);
  }, [hasCustomHtml, assetsReady, forceIframeMount]);

  const [debouncedCustomHtml, setDebouncedCustomHtml] = useState(tenant.customHtml || '');
  useEffect(() => {
    const nextHtml = tenant.customHtml || '';
    if (nextHtml === debouncedCustomHtml) return;
    const timer = window.setTimeout(() => setDebouncedCustomHtml(nextHtml), 350);
    return () => window.clearTimeout(timer);
  }, [tenant.customHtml, debouncedCustomHtml]);

  const canMountWebsiteIframe = hasCustomHtml && (assetsReady || forceIframeMount);

  const normalizedWebsiteSrcDoc = useMemo(() => {
    if (!canMountWebsiteIframe || !debouncedCustomHtml) return '';
    void stockVersion;
    return normalizeCustomHtmlDocument(debouncedCustomHtml, tenant.fontFamily);
  }, [canMountWebsiteIframe, debouncedCustomHtml, tenant.fontFamily, stockVersion]);

  useEffect(() => {
    const el = device === 'mobile' ? mobileStageRef.current : desktopStageRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.getBoundingClientRect().width || el.clientWidth;
      if (w > 40) {
        if (device === 'mobile') {
          setMobileScale(Math.min(1, w / MOBILE_LOGICAL_WIDTH));
        } else {
          setDesktopScale(w / DESKTOP_LOGICAL_WIDTH);
        }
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
  }, [device, surfaceMode]);

  const rawCoverUrl = sanitizeSafeUrl(tenant.coverImage);
  const coverUrl = useMemo(() => {
    void stockVersion;
    return rawCoverUrl.startsWith('/stock/') ? resolveStockPreviewSrc(rawCoverUrl) : rawCoverUrl;
  }, [rawCoverUrl, stockVersion]);
  const avatarUrl = '';

  useEffect(() => {
    setCoverFailed(false);
  }, [tenant.coverImage]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  const baseTheme = PREVIEW_THEME_STYLES[tenant.theme || 'dark-luxury'];
  const customBg = tenant.backgroundColor?.trim() || '';
  const effectiveBgHex = customBg || baseTheme.pageBgHex;
  const pageIsDark = customBg ? isDarkHexColor(customBg) : baseTheme.isDark;
  const accent =
    tenant.accentColor && /^#[0-9a-fA-F]{3,6}$/.test(tenant.accentColor.trim())
      ? tenant.accentColor.trim()
      : '#f59e0b';
  const accentTextColor = isDarkHexColor(accent) ? '#FFFFFF' : '#0F172A';

  const activeLayout: PreviewLayoutStyle =
    layoutOverride === 'auto' ? baseTheme.defaultLayout : layoutOverride;

  const hasBooking = (tenant.permissions?.bookingChannel || 'none') !== 'none';
  const templateMeta =
    WEBSITE_TEMPLATE_META[tenant.templateId || 'corporate-store'] ||
    WEBSITE_TEMPLATE_META['corporate-store'];

  const cleanInitials = useMemo(
    () => getCleanInitials(tenant.logoInitials, tenant.name),
    [tenant.logoInitials, tenant.name]
  );

  const whatsappDigits = (tenant.whatsapp || tenant.phone || '').replace(/[^0-9]/g, '');
  const whatsappHref = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(`مرحباً ${tenant.name}`)}`
    : '';
  const telHref = '';

  const socialItems = useMemo(() => {
    const items: Array<{ id: string; label: string; href: string; icon: React.ComponentType<{ className?: string }> }> = [];
    const links = tenant.socialLinks || {};
    const ig = sanitizeSafeUrl(links.instagram);
    const fb = sanitizeSafeUrl(links.facebook);
    const tt = sanitizeSafeUrl(links.tiktok);
    const web = sanitizeSafeUrl(links.website || tenant.socialUrl);
    const maps = sanitizeSafeUrl(links.maps);
    if (ig) items.push({ id: 'instagram', label: 'Instagram', href: ig, icon: Instagram });
    if (fb) items.push({ id: 'facebook', label: 'Facebook', href: fb, icon: Share2 });
    if (tt) items.push({ id: 'tiktok', label: 'TikTok', href: tt, icon: Sparkles });
    if (web) items.push({ id: 'website', label: 'الموقع الإلكتروني', href: web, icon: Globe });
    if (maps) items.push({ id: 'maps', label: 'الموقع على الخريطة', href: maps, icon: MapPin });
    if (whatsappHref) items.push({ id: 'whatsapp', label: 'واتساب', href: whatsappHref, icon: MessageCircle });
    return items;
  }, [tenant.socialLinks, tenant.socialUrl, whatsappHref]);

  const linkButtons = useMemo<PreviewLinkItem[]>(() => {
    const list: PreviewLinkItem[] = [];
    if (hasBooking && whatsappHref) {
      list.push({
        id: 'book-main',
        label: 'احجز موعدك الآن',
        href: whatsappHref,
        icon: Calendar,
        isPrimary: true,
      });
    } else if (whatsappHref) {
      list.push({
        id: 'wa-main',
        label: 'تواصل عبر واتساب',
        href: whatsappHref,
        icon: MessageCircle,
        isPrimary: true,
      });
    }
    const mapsHref = sanitizeSafeUrl(tenant.socialLinks?.maps);
    if (mapsHref) {
      list.push({
        id: 'maps',
        label: 'موقعنا على الخريطة',
        href: mapsHref,
        icon: MapPin,
      });
    }
    const igHref = sanitizeSafeUrl(tenant.socialLinks?.instagram);
    if (igHref) {
      list.push({
        id: 'ig',
        label: 'حساب إنستغرام',
        href: igHref,
        icon: Instagram,
      });
    }
    const webHref = sanitizeSafeUrl(tenant.socialLinks?.website || tenant.socialUrl);
    if (webHref) {
      list.push({
        id: 'web',
        label: 'زيارة الموقع الرسمي',
        href: webHref,
        icon: ExternalLink,
      });
    }
    if (list.length === 0) {
      list.push({
        id: 'placeholder-cta',
        label: hasBooking ? 'احجز موعدك الآن' : 'تواصل معنا',
        href: '',
        icon: hasBooking ? Calendar : MessageCircle,
        isPrimary: true,
      });
    }
    return list.slice(0, 5);
  }, [hasBooking, whatsappHref, tenant.socialLinks, tenant.socialUrl]);

  const sampleServices = (tenant.services || []).filter((s) => s.active).slice(0, 2);

  const headingCls = pageIsDark ? 'text-white' : 'text-slate-950';
  const bodyCls = pageIsDark ? 'text-slate-200' : 'text-slate-700';
  const mutedCls = pageIsDark ? 'text-slate-400' : 'text-slate-500';
  const dividerCls = pageIsDark ? 'border-white/10' : 'border-black/10';
  const cardSurfaceCls = pageIsDark ? 'bg-white/[0.06] border-white/12' : 'bg-white border-black/10';
  const showFreeBrandFooter = tenant.planId === 'starter';

  const getButtonStyle = (item: PreviewLinkItem): React.CSSProperties => {
    if (activeLayout === 'neon') {
      return {
        backgroundColor: item.isPrimary ? hexToRgba(accent, 0.22) : hexToRgba(accent, 0.08),
        borderColor: item.isPrimary ? accent : hexToRgba(accent, 0.45),
        boxShadow: item.isPrimary
          ? `0 0 18px ${hexToRgba(accent, 0.35)}`
          : `0 0 10px ${hexToRgba(accent, 0.14)}`,
        color: pageIsDark ? '#ffffff' : '#0f172a',
      };
    }
    if (activeLayout === 'editorial') {
      return {
        backgroundColor: item.isPrimary ? accent : 'transparent',
        borderColor: item.isPrimary ? accent : pageIsDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)',
        color: item.isPrimary ? accentTextColor : pageIsDark ? '#f8fafc' : '#0f172a',
      };
    }
    if (activeLayout === 'grid') {
      return {
        backgroundColor: item.isPrimary ? accent : pageIsDark ? 'rgba(255,255,255,0.06)' : '#ffffff',
        borderColor: item.isPrimary ? accent : pageIsDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.1)',
        color: item.isPrimary ? accentTextColor : pageIsDark ? '#f8fafc' : '#0f172a',
      };
    }
    return {
      backgroundColor: item.isPrimary ? accent : hexToRgba(accent, pageIsDark ? 0.18 : 0.12),
      borderColor: item.isPrimary ? accent : hexToRgba(accent, 0.38),
      color: item.isPrimary ? accentTextColor : pageIsDark ? '#f8fafc' : '#0f172a',
    };
  };

  const buttonRadiusClass =
    activeLayout === 'classic'
      ? 'rounded-full'
      : activeLayout === 'editorial'
      ? 'rounded-md'
      : activeLayout === 'neon'
      ? 'rounded-2xl'
      : 'rounded-xl';

  const promoBannerPreview = isPromoBannerActive(tenant) ? (
    <div
      style={{
        backgroundColor: /^#[0-9a-fA-F]{6}$/.test(tenant.promoBannerBg || '')
          ? tenant.promoBannerBg!
          : accent,
        color: isDarkHexColor(
          /^#[0-9a-fA-F]{6}$/.test(tenant.promoBannerBg || '')
            ? tenant.promoBannerBg!
            : accent
        )
          ? '#ffffff'
          : '#0f172a',
      }}
      className="px-3 py-1.5 text-center text-[10px] font-bold truncate shrink-0"
    >
      {tenant.promoBannerText}
    </div>
  ) : null;

  const renderBioScreenContent = () => (
    <div
      className={`min-h-[540px] flex flex-col justify-between transition-colors duration-300 ${baseTheme.fontClass}`}
      style={{
        backgroundColor: effectiveBgHex,
        fontFamily: resolveSiteFontStack(tenant.fontFamily),
      }}
    >
      <div>
        {promoBannerPreview}
        <div className="relative h-36 w-full overflow-hidden">
          {coverUrl && !coverFailed ? (
            <img
              src={coverUrl}
              alt={tenant.name}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setCoverFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div
              className="w-full h-full"
              style={{
                background: `linear-gradient(135deg, ${accent} 0%, ${hexToRgba(
                  accent,
                  0.65
                )} 45%, ${pageIsDark ? '#0f172a' : '#1e293b'} 100%)`,
              }}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/10 to-black/50" />
        </div>

        <div className="relative px-5 -mt-11 flex flex-col items-center text-center">
          <div
            className="w-[84px] h-[84px] rounded-full flex items-center justify-center font-extrabold text-2xl select-none shadow-[0_12px_28px_-6px_rgba(0,0,0,0.45)] overflow-hidden transition-all duration-300"
            style={{
              backgroundColor: accent,
              color: accentTextColor,
              borderWidth: '4px',
              borderStyle: 'solid',
              borderColor: effectiveBgHex,
            }}
          >
            {avatarUrl && !avatarFailed ? (
              <img
                src={avatarUrl}
                alt={tenant.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="tracking-tight">{cleanInitials}</span>
            )}
          </div>

          <div className="mt-3 space-y-1 max-w-[92%]">
            <h4 className={`text-base font-extrabold leading-snug ${headingCls}`}>
              {tenant.name || 'اسم النشاط التجاري'}
            </h4>
            <p className={`text-[11px] font-semibold flex items-center justify-center gap-1 ${mutedCls}`}>
              <MapPin className="w-3 h-3 shrink-0" style={{ color: accent }} />
              <span className="truncate">
                {tenant.category} · {tenant.city || 'إسطنبول'}
              </span>
            </p>
            <p className={`text-xs leading-relaxed pt-0.5 line-clamp-2 ${bodyCls}`}>
              {tenant.tagline || tenant.description || 'أضف وصفاً مختصراً يظهر هنا لزبائنك.'}
            </p>
          </div>
        </div>

        <div className="px-4 pt-5 space-y-2.5">
          {activeLayout === 'grid' ? (
            <div className="grid grid-cols-2 gap-2.5">
              {linkButtons.map((item) => {
                const Icon = item.icon;
                const styles = getButtonStyle(item);
                return (
                  <a
                    key={item.id}
                    href={item.href || undefined}
                    target={item.href?.startsWith('http') ? '_blank' : undefined}
                    rel={item.href?.startsWith('http') ? 'noopener noreferrer' : undefined}
                    onClick={(e) => {
                      if (!item.href) e.preventDefault();
                    }}
                    style={styles}
                    className={`border p-3 flex flex-col items-center justify-center gap-1.5 text-center transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.97] ${buttonRadiusClass} ${
                      item.isPrimary ? 'col-span-2 py-3 flex-row gap-2' : ''
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: item.isPrimary
                          ? hexToRgba(accentTextColor, 0.14)
                          : hexToRgba(accent, 0.16),
                      }}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-extrabold leading-tight line-clamp-1">
                      {item.label}
                    </span>
                  </a>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2.5">
              {linkButtons.map((item) => {
                const Icon = item.icon;
                const styles = getButtonStyle(item);
                return (
                  <a
                    key={item.id}
                    href={item.href || undefined}
                    target={item.href?.startsWith('http') ? '_blank' : undefined}
                    rel={item.href?.startsWith('http') ? 'noopener noreferrer' : undefined}
                    onClick={(e) => {
                      if (!item.href) e.preventDefault();
                    }}
                    style={styles}
                    className={`w-full border px-2 py-1.5 flex items-center justify-between gap-2 transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] ${buttonRadiusClass}`}
                  >
                    <span
                      className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor:
                          item.isPrimary && activeLayout !== 'neon'
                            ? hexToRgba(accentTextColor, 0.16)
                            : hexToRgba(accent, 0.2),
                      }}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="flex-1 text-center text-xs font-extrabold truncate px-1">
                      {item.label}
                    </span>
                    <span aria-hidden="true" className="w-8 h-8 shrink-0 opacity-0 pointer-events-none" />
                  </a>
                );
              })}
            </div>
          )}

          {sampleServices.length > 0 && (
            <div className="pt-2 space-y-1.5">
              <p className={`text-[10px] font-bold text-center ${mutedCls}`}>أبرز الخدمات</p>
              <div className="space-y-1.5">
                {sampleServices.map((srv) => (
                  <div
                    key={srv.id}
                    className={`px-3 py-2 border rounded-xl flex items-center justify-between gap-2 text-[11px] ${cardSurfaceCls}`}
                  >
                    <span className={`font-bold truncate ${headingCls}`}>{srv.title}</span>
                    <span
                      className="font-mono-num font-extrabold shrink-0 text-[10px]"
                      style={{ color: accent }}
                    >
                      {srv.duration > 0 ? `${srv.duration} د` : 'متوفر'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="px-4 pt-5 pb-4 space-y-3">
        {socialItems.length > 0 && (
          <div className={`border-t pt-3.5 ${dividerCls}`}>
            <div className="flex items-center justify-center flex-wrap gap-2">
              {socialItems.map((s) => {
                const Icon = s.icon;
                return (
                  <a
                    key={s.id}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={s.label}
                    aria-label={s.label}
                    className="w-9 h-9 rounded-full flex items-center justify-center border transition-transform duration-150 hover:scale-110 active:scale-95"
                    style={{
                      backgroundColor: hexToRgba(accent, pageIsDark ? 0.16 : 0.12),
                      borderColor: hexToRgba(accent, 0.35),
                      color: pageIsDark ? '#ffffff' : accent,
                    }}
                  >
                    <Icon className="w-4 h-4" />
                  </a>
                );
              })}
            </div>
          </div>
        )}

        {showQuickBar && (telHref || whatsappHref) && (
          <div className={`grid grid-cols-2 gap-2 p-1.5 rounded-2xl border ${cardSurfaceCls}`}>
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 transition-opacity hover:opacity-90"
                style={{ backgroundColor: accent, color: accentTextColor }}
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>واتساب</span>
              </a>
            )}
            {telHref && (
              <a
                href={telHref}
                className={`py-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 border ${dividerCls} ${headingCls}`}
              >
                <Phone className="w-3.5 h-3.5" style={{ color: accent }} />
                <span>اتصال</span>
              </a>
            )}
          </div>
        )}

        {showFreeBrandFooter && (
          <p className={`text-center text-[10px] font-semibold tracking-wide ${mutedCls}`}>
            مدعوم عبر منصة <span style={{ color: accent }} className="font-extrabold">SitePilot</span>
          </p>
        )}
      </div>
    </div>
  );

  const renderWebsiteMobileViewport = () => {
    const iframeHeight = Math.round(MOBILE_VIEWPORT_HEIGHT / Math.max(0.5, mobileScale));
    return (
      <div
        ref={mobileStageRef}
        dir="ltr"
        style={{ height: `${MOBILE_VIEWPORT_HEIGHT}px` }}
        className="w-full relative overflow-hidden bg-slate-950"
      >
        {canMountWebsiteIframe ? (
          <div
            style={{
              width: `${MOBILE_LOGICAL_WIDTH}px`,
              height: `${iframeHeight}px`,
              transform: `scale(${mobileScale})`,
              transformOrigin: 'top left',
            }}
            className="absolute top-0 left-0 flex flex-col bg-slate-950"
          >
            {promoBannerPreview}
            <iframe
              key={`tenant-live-mobile-${tenant.id}-${assetsReady ? 'ready' : 'fb'}-${stockVersion}-${tenant.fontFamily || 'default'}`}
              title={`معاينة جوال ${tenant.name}`}
              srcDoc={normalizedWebsiteSrcDoc}
              sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
              className="w-full flex-1 border-0 block bg-slate-950"
            />
          </div>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-400 text-xs">
            <div className="w-7 h-7 rounded-full border-2 border-slate-700 border-t-amber-400 animate-spin" />
            <span>جاري تجهيز المعاينة الحية...</span>
          </div>
        )}
      </div>
    );
  };

  const renderWebsiteDesktopViewport = () => {
    const boxHeight = Math.round(DESKTOP_LOGICAL_HEIGHT * desktopScale);
    return (
      <div
        ref={desktopStageRef}
        dir="ltr"
        style={{ height: `${Math.max(240, boxHeight)}px` }}
        className="w-full relative overflow-hidden bg-slate-950"
      >
        {canMountWebsiteIframe ? (
          <div
            style={{
              width: `${DESKTOP_LOGICAL_WIDTH}px`,
              height: `${DESKTOP_LOGICAL_HEIGHT}px`,
              transform: `scale(${desktopScale})`,
              transformOrigin: 'top left',
            }}
            className="absolute top-0 left-0 flex flex-col bg-slate-950"
          >
            {promoBannerPreview}
            <iframe
              key={`tenant-live-desktop-${tenant.id}-${assetsReady ? 'ready' : 'fb'}-${stockVersion}-${tenant.fontFamily || 'default'}`}
              title={`معاينة كمبيوتر ${tenant.name}`}
              srcDoc={normalizedWebsiteSrcDoc}
              sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
              className="w-full flex-1 border-0 block bg-slate-950"
            />
          </div>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-400 text-xs">
            <div className="w-7 h-7 rounded-full border-2 border-slate-700 border-t-amber-400 animate-spin" />
            <span>جاري تجهيز المعاينة الحية...</span>
          </div>
        )}
      </div>
    );
  };

  const publicHref = `/booking-view/?slug=${encodeURIComponent(tenant.slug)}`;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3.5 sticky top-20">
      {/* Header & Device Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-bold text-white">معاينة حية فورية لموقعك</h3>
            <a
              href={publicHref}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] font-bold text-amber-400 hover:text-amber-300 inline-flex items-center gap-1"
            >
              <span>فتح</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5 truncate">
            {templateMeta.label} · العرض الحقيقي كما يراه الزبون
          </p>
        </div>

        <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setDevice('mobile')}
            className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 transition-colors ${
              device === 'mobile'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>جوال</span>
          </button>
          <button
            type="button"
            onClick={() => setDevice('desktop')}
            className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 transition-colors ${
              device === 'desktop'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>كمبيوتر</span>
          </button>
        </div>
      </div>

      {/* Surface / Layout Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
        {hasCustomHtml ? (
          <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-950 border border-slate-800 font-bold">
            <button
              type="button"
              onClick={() => setSurfaceMode('website')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                surfaceMode === 'website'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              الموقع الفعلي
            </button>
            <button
              type="button"
              onClick={() => setSurfaceMode('bio')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                surfaceMode === 'bio'
                  ? 'bg-slate-800 text-amber-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              بطاقة الروابط السريعة
            </button>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-950 border border-slate-800 font-bold">
            <LayoutGrid className="w-3 h-3 text-slate-500 me-1" />
            {(
              [
                ['auto', 'تلقائي'],
                ['classic', 'دائري'],
                ['grid', 'شبكة'],
                ['editorial', 'مجلة'],
                ['neon', 'نيون'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setLayoutOverride(id)}
                className={`px-2 py-1 rounded-md transition-colors ${
                  layoutOverride === id
                    ? 'bg-slate-800 text-amber-400'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {surfaceMode === 'bio' && (
          <label className="inline-flex items-center gap-1.5 text-slate-400 font-bold cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showQuickBar}
              onChange={(e) => setShowQuickBar(e.target.checked)}
              className="accent-amber-500"
            />
            <span>شريط اتصال</span>
          </label>
        )}
      </div>

      {/* Preview Stage */}
      <div className="flex justify-center bg-slate-950/75 rounded-2xl p-3 sm:p-4 border border-slate-800/80 overflow-hidden">
        {device === 'mobile' ? (
          <div className="relative w-[332px] max-w-full rounded-[40px] p-[10px] bg-gradient-to-b from-slate-700 via-slate-900 to-slate-950 border border-slate-600/60 shadow-[0_28px_65px_-16px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.06)_inset]">
            <div className="hidden sm:block absolute -right-[3px] top-24 w-[3px] h-14 rounded-r bg-slate-700" />
            <div className="hidden sm:block absolute -left-[3px] top-20 w-[3px] h-8 rounded-l bg-slate-700" />
            <div className="hidden sm:block absolute -left-[3px] top-32 w-[3px] h-12 rounded-l bg-slate-700" />

            <div className="relative rounded-[30px] overflow-hidden border border-black/80 bg-slate-950 flex flex-col">
              {/* Dedicated Status Bar with Dynamic Island (never covers site navbar) */}
              <div
                dir="ltr"
                className="relative h-8 px-4 bg-slate-950 border-b border-white/5 flex items-center justify-between text-[10px] font-bold text-white/90 shrink-0 select-none"
              >
                <span className="font-mono-num">9:41</span>
                <div
                  aria-hidden="true"
                  className="h-[18px] w-[86px] rounded-full bg-black border border-white/10 flex items-center justify-center gap-2"
                >
                  <span className="w-7 h-[3px] rounded-full bg-slate-800" />
                  <span className="w-2 h-2 rounded-full bg-slate-900 border border-slate-700/80 flex items-center justify-center">
                    <span className="w-1 h-1 rounded-full bg-sky-400/50" />
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Wifi className="w-3 h-3" />
                  <div className="w-4 h-2 rounded-[2px] border border-white/75 p-[1px] flex items-center">
                    <div className="w-2.5 h-full rounded-[1px] bg-white" />
                  </div>
                </div>
              </div>

              {surfaceMode === 'website' && hasCustomHtml
                ? renderWebsiteMobileViewport()
                : renderBioScreenContent()}

              {/* Realistic Home Bar */}
              <div className="py-1.5 bg-slate-950/95 border-t border-white/5 flex justify-center shrink-0">
                <div className="w-24 h-1 rounded-full bg-white/30" />
              </div>
            </div>
          </div>
        ) : (
          <div className="w-full rounded-xl overflow-hidden border border-slate-700/80 shadow-2xl bg-slate-950">
            <div className="h-7 px-3 bg-slate-900 border-b border-slate-800 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/75" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500/75" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/75" />
              <span
                dir="ltr"
                className="mx-auto text-[10px] font-mono-num text-slate-400 truncate max-w-[200px]"
              >
                /{tenant.slug}
              </span>
            </div>
            {surfaceMode === 'website' && hasCustomHtml
              ? renderWebsiteDesktopViewport()
              : renderBioScreenContent()}
          </div>
        )}
      </div>
    </div>
  );
};
