import { BookingTheme, SocialLinks, TenantCategory, WebsiteTemplate } from '../types';

export interface EditableHtmlText {
  index: number;
  tag: string;
  label: string;
  text: string;
}

export interface HtmlImageSlot {
  index: number;
  src: string;
  alt: string;
  status: 'ok' | 'broken_or_missing' | 'placeholder';
}

export interface RepairHtmlResult {
  html: string;
  fixes: string[];
}

export interface HtmlDesignIssue {
  id: 'fake_auth' | 'raw_template_vars' | 'broken_images';
  severity: 'error' | 'warning';
  title: string;
  detail: string;
}

export interface LocalExtractedHtmlMetadata {
  name: string;
  tagline: string;
  description: string;
  category: TenantCategory;
  templateId: WebsiteTemplate;
  theme: BookingTheme;
  accentColor: string;
  backgroundColor: string;
  phone: string;
  whatsapp: string;
  city: string;
  logoInitials: string;
  socialLinks: SocialLinks;
  services: Array<{ title: string; description: string; duration: number; priceTRY: number }>;
  offers: Array<{ title: string; badge: string; details: string }>;
  seoTitle: string;
  seoDescription: string;
}

const EXCLUDED_PARENTS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'PATH', 'TITLE', 'TEMPLATE']);

const TAG_LABELS: Record<string, string> = {
  H1: 'عنوان رئيسي',
  H2: 'عنوان فرعي',
  H3: 'عنوان قسم',
  H4: 'عنوان صغير',
  H5: 'عنوان',
  H6: 'عنوان',
  P: 'فقرة نصية',
  A: 'رابط / زر',
  BUTTON: 'زر',
  SPAN: 'نص',
  LI: 'عنصر قائمة',
  LABEL: 'تسمية',
  STRONG: 'نص عريض',
  EM: 'نص مميز',
  TH: 'عنوان جدول',
  TD: 'خلية جدول',
  SMALL: 'نص صغير',
  DIV: 'كتلة نص',
};

const STOCK_IMAGE_PATHS = [
  '/stock/barber-studio.webp',
  '/stock/barber-tools.webp',
  '/stock/clinic-medical.webp',
  '/stock/restaurant-lounge.webp',
  '/stock/consulting-office.webp',
  '/stock/boutique-showroom.webp',
  '/stock/agency-hero.webp',
  '/stock/sig-advisory.webp',
  '/stock/sig-cafe.webp',
  '/stock/sig-dental.webp',
  '/stock/sig-dental-mascot.webp',
  '/stock/sig-dental-clinic.webp',
  '/stock/sig-motors.webp',
  '/stock/sig-wellness.webp',
  '/stock/sig-energy.webp',
  '/stock/sig-arch.webp',
  '/stock/sig-cyberpunk.webp',
  '/stock/velvet/hero.webp',
  '/stock/lumiere/hero.webp',
  '/stock/dentocare/hero.webp',
  '/stock/syal/slider1.webp',
] as const;

export function normalizeStockAssetPath(rawPath: string): string {
  const trimmed = (rawPath || '').trim().toLowerCase();
  return /^\/stock\/[a-z0-9._\/-]+\.(?:jpe?g|png|webp)$/i.test(trimmed)
    ? trimmed.replace(/\.(?:jpe?g|png)$/i, '.webp')
    : trimmed;
}

const STOCK_PATH_SCAN_RX = /(?:https?:\/\/[^"'\s)]+)?(\/stock\/[a-z0-9._\/-]+\.(?:jpg|jpeg|png|webp))/gi;
const STOCK_DATA_URI_CACHE: Record<string, string> = {};
const STOCK_IN_FLIGHT = new Set<string>();
const STOCK_FAILED = new Set<string>();
const stockCacheListeners = new Set<() => void>();
let stockPreloadStarted = false;
let notifyTimer: number | null = null;

function scheduleNotifyStockListeners() {
  if (typeof window === 'undefined') return;
  if (notifyTimer !== null) window.clearTimeout(notifyTimer);
  notifyTimer = window.setTimeout(() => {
    notifyTimer = null;
    stockCacheListeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore listener errors
      }
    });
  }, 85);
}

function fallbackBlobToDataUri(blob: Blob, normalizedPath: string): void {
  const reader = new FileReader();
  reader.onloadend = () => {
    STOCK_IN_FLIGHT.delete(normalizedPath);
    if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
      STOCK_DATA_URI_CACHE[normalizedPath] = reader.result;
    } else {
      STOCK_FAILED.add(normalizedPath);
    }
    scheduleNotifyStockListeners();
  };
  reader.onerror = () => {
    STOCK_IN_FLIGHT.delete(normalizedPath);
    STOCK_FAILED.add(normalizedPath);
    scheduleNotifyStockListeners();
  };
  reader.readAsDataURL(blob);
}

function fetchSingleStockAsset(rawPath: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const normalizedPath = normalizeStockAssetPath(rawPath);
  if (!/^\/stock\/[a-z0-9._\/-]+\.webp$/i.test(normalizedPath)) return;
  if (STOCK_DATA_URI_CACHE[normalizedPath] || STOCK_IN_FLIGHT.has(normalizedPath) || STOCK_FAILED.has(normalizedPath)) {
    return;
  }
  STOCK_IN_FLIGHT.add(normalizedPath);

  fetch(normalizedPath, { credentials: 'same-origin' })
    .then((resp) => (resp.ok ? resp.blob() : null))
    .then((blob) => {
      if (!blob || !blob.type.startsWith('image/')) {
        STOCK_IN_FLIGHT.delete(normalizedPath);
        STOCK_FAILED.add(normalizedPath);
        scheduleNotifyStockListeners();
        return;
      }
      const preserveAlpha =
        rawPath.toLowerCase().endsWith('.png') ||
        blob.type === 'image/png' ||
        /\/(?:syal|darnokhba)\/.*(?:logo|wellness|slider|badge|trust)/i.test(normalizedPath);
      const objectUrl = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        let cachedViaCanvas = false;
        try {
          const maxDim = preserveAlpha ? 920 : 860;
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const dataUri = preserveAlpha
              ? canvas.toDataURL('image/png')
              : canvas.toDataURL('image/jpeg', 0.8);
            if (dataUri && dataUri.startsWith('data:image/')) {
              STOCK_DATA_URI_CACHE[normalizedPath] = dataUri;
              cachedViaCanvas = true;
            }
          }
        } catch {
          cachedViaCanvas = false;
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
        if (cachedViaCanvas) {
          STOCK_IN_FLIGHT.delete(normalizedPath);
          scheduleNotifyStockListeners();
        } else {
          fallbackBlobToDataUri(blob, normalizedPath);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        fallbackBlobToDataUri(blob, normalizedPath);
      };
      img.src = objectUrl;
    })
    .catch(() => {
      STOCK_IN_FLIGHT.delete(normalizedPath);
      STOCK_FAILED.add(normalizedPath);
      scheduleNotifyStockListeners();
    });
}

export function extractStockAssetPathsFromHtml(rawHtml: string): string[] {
  if (!rawHtml) return [];
  const seen = new Set<string>();
  STOCK_PATH_SCAN_RX.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = STOCK_PATH_SCAN_RX.exec(rawHtml)) !== null) {
    seen.add(normalizeStockAssetPath(m[1]));
  }
  return Array.from(seen);
}

export function ensureStockAssetsCached(htmlOrPaths: string | string[]): void {
  if (typeof window === 'undefined') return;
  const paths = Array.isArray(htmlOrPaths)
    ? htmlOrPaths.map((p) => normalizeStockAssetPath(p)).filter(Boolean)
    : extractStockAssetPathsFromHtml(htmlOrPaths);
  for (const p of paths) {
    fetchSingleStockAsset(p);
  }
}

export function areHtmlStockAssetsReady(rawHtml: string): boolean {
  const paths = extractStockAssetPathsFromHtml(rawHtml);
  if (paths.length === 0) return true;
  return paths.every((p) => Boolean(STOCK_DATA_URI_CACHE[p] || STOCK_FAILED.has(p)));
}

// Local font CSS + selective .woff2 base64 inliner so sandboxed srcDoc iframes
// render custom Arabic & Latin fonts reliably even behind Cloud Run IAP.
interface ParsedFontFaceRule {
  family: string;
  weight: string;
  filePath: string;
  rawBlock: string;
}

let parsedFontRules: ParsedFontFaceRule[] | null = null;
let localFontCssLoadPromise: Promise<void> | null = null;
const FONT_FILE_DATA_URI_CACHE: Record<string, string> = {};
const FONT_FILE_IN_FLIGHT = new Set<string>();
const FONT_FILE_FAILED = new Set<string>();

function loadLocalFontManifest(): void {
  if (typeof window === 'undefined' || localFontCssLoadPromise) return;
  localFontCssLoadPromise = fetch('/fonts/local-fonts.css', { credentials: 'same-origin' })
    .then((r) => (r.ok ? r.text() : ''))
    .then((cssText) => {
      if (!cssText) return;
      const rules: ParsedFontFaceRule[] = [];
      const blockRx = /@font-face\s*\{[^}]+\}/gi;
      let match: RegExpExecArray | null;
      while ((match = blockRx.exec(cssText)) !== null) {
        const block = match[0];
        const famMatch = block.match(/font-family:\s*['"]([^'"]+)['"]/i);
        const srcMatch = block.match(/url\(([^)]+\.woff2)\)/i);
        const weightMatch = block.match(/font-weight:\s*([0-9]+)/i);
        if (famMatch && srcMatch) {
          const cleanFile = srcMatch[1].replace(/['"]/g, '').replace(/^\.\//, '/fonts/');
          rules.push({
            family: famMatch[1].trim(),
            weight: weightMatch ? weightMatch[1] : '400',
            filePath: cleanFile.startsWith('/fonts/') ? cleanFile : `/fonts/${cleanFile}`,
            rawBlock: block,
          });
        }
      }
      parsedFontRules = rules;
      scheduleNotifyStockListeners();
    })
    .catch(() => {
      // non-fatal fallback uses standard link href
    });
}

function fetchFontFileAsDataUri(filePath: string): void {
  if (typeof window === 'undefined') return;
  if (FONT_FILE_DATA_URI_CACHE[filePath] || FONT_FILE_IN_FLIGHT.has(filePath) || FONT_FILE_FAILED.has(filePath)) {
    return;
  }
  FONT_FILE_IN_FLIGHT.add(filePath);
  fetch(filePath, { credentials: 'same-origin' })
    .then((r) => (r.ok ? r.blob() : null))
    .then((blob) => {
      if (!blob) {
        FONT_FILE_IN_FLIGHT.delete(filePath);
        FONT_FILE_FAILED.add(filePath);
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        FONT_FILE_IN_FLIGHT.delete(filePath);
        if (typeof reader.result === 'string' && reader.result.startsWith('data:')) {
          FONT_FILE_DATA_URI_CACHE[filePath] = reader.result.replace(/^data:[^;]+;/, 'data:font/woff2;');
          scheduleNotifyStockListeners();
        } else {
          FONT_FILE_FAILED.add(filePath);
        }
      };
      reader.onerror = () => {
        FONT_FILE_IN_FLIGHT.delete(filePath);
        FONT_FILE_FAILED.add(filePath);
      };
      reader.readAsDataURL(blob);
    })
    .catch(() => {
      FONT_FILE_IN_FLIGHT.delete(filePath);
      FONT_FILE_FAILED.add(filePath);
    });
}

const KNOWN_LOCAL_FONT_FAMILIES = [
  'Alexandria',
  'Bebas Neue',
  'Bricolage Grotesque',
  'Cairo',
  'Cormorant Garamond',
  'DM Sans',
  'Fraunces',
  'Fredoka',
  'IBM Plex Sans Arabic',
  'Inter',
  'Noto Sans Arabic',
  'OpetTRA',
  'Parkinsans',
  'Pinyon Script',
  'Playfair Display',
  'Poppins',
  'Rubik',
  'Space Grotesk',
  'Tajawal',
];

function detectRequestedFontFamilies(rawHtml: string, explicitFontFamily?: string): string[] {
  const found = new Set<string>();
  if (explicitFontFamily && explicitFontFamily.trim()) {
    found.add(explicitFontFamily.trim());
  }
  const lower = rawHtml.toLowerCase();
  for (const fam of KNOWN_LOCAL_FONT_FAMILIES) {
    const encoded = fam.toLowerCase().replace(/\s+/g, '+');
    if (lower.includes(fam.toLowerCase()) || lower.includes(encoded)) {
      found.add(fam);
    }
  }
  if (found.size === 0) {
    found.add('Cairo');
  }
  return Array.from(found);
}

export function ensureLocalFontsCachedForHtml(rawHtml: string, explicitFontFamily?: string): void {
  if (typeof window === 'undefined') return;
  loadLocalFontManifest();
  if (!parsedFontRules) return;
  const families = new Set(detectRequestedFontFamilies(rawHtml, explicitFontFamily).map((f) => f.toLowerCase()));
  for (const rule of parsedFontRules) {
    if (families.has(rule.family.toLowerCase())) {
      fetchFontFileAsDataUri(rule.filePath);
    }
  }
}

export function areHtmlLocalFontsReady(rawHtml: string, explicitFontFamily?: string): boolean {
  if (typeof window === 'undefined') return true;
  if (!parsedFontRules) return false;
  const families = new Set(detectRequestedFontFamilies(rawHtml, explicitFontFamily).map((f) => f.toLowerCase()));
  const matching = parsedFontRules.filter((r) => families.has(r.family.toLowerCase()));
  if (matching.length === 0) return true;
  return matching.every((r) => Boolean(FONT_FILE_DATA_URI_CACHE[r.filePath] || FONT_FILE_FAILED.has(r.filePath)));
}

function buildInlinedFontsStyleTag(rawHtml: string, explicitFontFamily?: string): string | null {
  if (!parsedFontRules || parsedFontRules.length === 0) return null;
  const families = new Set(detectRequestedFontFamilies(rawHtml, explicitFontFamily).map((f) => f.toLowerCase()));
  const chunks: string[] = [];
  for (const rule of parsedFontRules) {
    if (!families.has(rule.family.toLowerCase())) continue;
    const dataUri = FONT_FILE_DATA_URI_CACHE[rule.filePath];
    if (!dataUri) continue;
    chunks.push(rule.rawBlock.replace(/url\([^)]+\)/i, `url('${dataUri}')`));
  }
  if (chunks.length === 0) return null;
  return `<style id="__local_fonts_css">${chunks.join('\n')}</style>`;
}

/**
 * Preloads bundled /public/stock/*.jpg from the authenticated parent origin,
 * downscales cleanly in-memory to lightweight DataURIs, and caches
 * them so sandboxed <iframe srcDoc> (Origin: null) renders real photography 100% reliably.
 */
export function preloadStockPhotoDataUris(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined' || stockPreloadStarted) return;
  stockPreloadStarted = true;
  loadLocalFontManifest();
  for (const stockPath of STOCK_IMAGE_PATHS) {
    fetchSingleStockAsset(stockPath);
  }
}

export function subscribeStockCache(listener: () => void): () => void {
  loadLocalFontManifest();
  stockCacheListeners.add(listener);
  return () => {
    stockCacheListeners.delete(listener);
  };
}

export function resolveStockPreviewSrc(src: string): string {
  const trimmed = (src || '').trim();
  const match = trimmed.match(/(\/stock\/[a-z0-9._\/-]+\.(?:jpg|jpeg|png|webp))$/i);
  if (match) {
    const key = normalizeStockAssetPath(match[1]);
    if (STOCK_DATA_URI_CACHE[key]) {
      return STOCK_DATA_URI_CACHE[key];
    }
    fetchSingleStockAsset(key);
    return trimmed.replace(/(\/stock\/[a-z0-9._\/-]+)\.(?:jpe?g|png)$/i, '$1.webp');
  }
  return trimmed;
}

if (typeof window !== 'undefined') {
  loadLocalFontManifest();
}

export function resolveSiteFontStack(fontFamily?: string): string {
  switch ((fontFamily || '').trim()) {
    case 'Tajawal':
      return `'Tajawal', 'Cairo', system-ui, -apple-system, sans-serif`;
    case 'Alexandria':
      return `'Alexandria', 'Cairo', system-ui, -apple-system, sans-serif`;
    case 'Noto Sans Arabic':
      return `'Noto Sans Arabic', 'Cairo', system-ui, -apple-system, sans-serif`;
    case 'Rubik':
      return `'Rubik', 'Cairo', system-ui, -apple-system, sans-serif`;
    case 'Cairo':
    default:
      return `'Cairo', 'Tajawal', system-ui, -apple-system, sans-serif`;
  }
}

/**
 * Sanitizes custom HTML for sandboxed iframe rendering and ensures partial
 * HTML snippets (without <!DOCTYPE> or <html>) render cleanly with UTF-8 + RTL.
 */
export function normalizeCustomHtmlDocument(rawHtml: string, fontFamily?: string): string {
  const sanitized = (rawHtml || '')
    .replace(/<base\b[^>]*>/gi, '')
    .replace(/<meta[^>]+http-equiv=["']?refresh["']?[^>]*>/gi, '')
    .replace(/<link[^>]+fonts\.(?:googleapis|gstatic)\.com[^>]*>/gi, '');

  const trimmed = sanitized.trim();
  if (!trimmed) return '';

  // Trigger background caching for any /stock/... assets & local fonts needed by this HTML
  ensureStockAssetsCached(trimmed);
  ensureLocalFontsCachedForHtml(trimmed, fontFamily);

  const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
  const withResolvedStock = trimmed.replace(
    STOCK_PATH_SCAN_RX,
    (_full, stockPath: string) => {
      const normalizedPath = normalizeStockAssetPath(stockPath);
      if (STOCK_DATA_URI_CACHE[normalizedPath]) {
        return STOCK_DATA_URI_CACHE[normalizedPath];
      }
      return origin ? `${origin}${normalizedPath}` : normalizedPath;
    }
  );

  const fallbackImg =
    STOCK_DATA_URI_CACHE['/stock/boutique-showroom.webp'] ||
    STOCK_DATA_URI_CACHE['/stock/barber-studio.webp'] ||
    makeThemedFallbackSvg('صورة التصميم');
  const runtimeImgGuard = /__img_fallback_guard/.test(withResolvedStock)
    ? ''
    : `<script id="__img_fallback_guard">(function(){var fb=${JSON.stringify(
        fallbackImg
      )};function fix(t){if(t&&t.tagName==='IMG'&&!t.dataset.__fb){t.dataset.__fb='1';t.src=fb;}}document.addEventListener('error',function(e){fix(e.target);},true);document.addEventListener('DOMContentLoaded',function(){var imgs=document.querySelectorAll('img');for(var i=0;i<imgs.length;i++){if(imgs[i].complete&&imgs[i].naturalWidth===0){fix(imgs[i]);}}});})();</script>`;

  const inlinedFontsTag = buildInlinedFontsStyleTag(trimmed, fontFamily);
  const localFontsHref = origin ? `${origin}/fonts/local-fonts.css` : '/fonts/local-fonts.css';
  const localFontsTag = /__local_fonts_css/.test(withResolvedStock)
    ? ''
    : inlinedFontsTag || `<link id="__local_fonts_css" rel="stylesheet" href="${localFontsHref}" />`;

  const explicitFontTag =
    fontFamily && fontFamily.trim()
      ? `<style id="__tenant_font_override">html, body { font-family: ${resolveSiteFontStack(fontFamily)} !important; }</style>`
      : '';

  const hideScrollbarCss = `<style id="__preview_clean_scroll">html,body{overflow-x:hidden;max-width:100%;scrollbar-width:none;-ms-overflow-style:none;}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none;width:0;height:0;}</style>`;

  const hasFullDoc = /<!doctype\s+html/i.test(withResolvedStock) || /<html[\s>]/i.test(withResolvedStock);
  if (hasFullDoc) {
    let out = withResolvedStock;
    if (!/<meta[^>]+charset=/i.test(out) && /<head[\s>]/i.test(out)) {
      out = out.replace(/<head([^>]*)>/i, `<head$1><meta charset="utf-8" />`);
    }
    if (/<\/head>/i.test(out)) {
      out = out.replace(/<\/head>/i, `${localFontsTag}${explicitFontTag}${hideScrollbarCss}${runtimeImgGuard}</head>`);
    } else if (runtimeImgGuard) {
      out = `${runtimeImgGuard}${out}`;
    }
    return out;
  }

  const snippetStack = fontFamily && fontFamily.trim() ? resolveSiteFontStack(fontFamily) : `'Cairo', 'Tajawal', system-ui, -apple-system, sans-serif`;
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${localFontsTag}
  <style>
    html, body { margin: 0; padding: 0; font-family: ${snippetStack}; }
    img { max-width: 100%; }
  </style>
  ${explicitFontTag}
  ${hideScrollbarCss}
  ${runtimeImgGuard}
</head>
<body>
${withResolvedStock}
</body>
</html>`;
}

function collectEditableTextNodes(doc: Document): Array<{ node: Text; tag: string; text: string }> {
  const result: Array<{ node: Text; tag: string; text: string }> = [];
  const walker = doc.createTreeWalker(doc.body || doc.documentElement, NodeFilter.SHOW_TEXT);

  let current = walker.nextNode();
  while (current) {
    const textNode = current as Text;
    const parent = textNode.parentElement;
    if (parent) {
      let excluded = false;
      let cursor: HTMLElement | null = parent;
      while (cursor) {
        if (EXCLUDED_PARENTS.has(cursor.tagName.toUpperCase())) {
          excluded = true;
          break;
        }
        cursor = cursor.parentElement;
      }

      if (!excluded) {
        const trimmed = (textNode.nodeValue || '').replace(/\s+/g, ' ').trim();
        if (trimmed.length >= 2 && !/\{\{[\s\S]*\}\}/.test(trimmed)) {
          result.push({
            node: textNode,
            tag: parent.tagName.toUpperCase(),
            text: trimmed,
          });
        }
      }
    }
    current = walker.nextNode();
  }

  return result;
}

/**
 * Extracts all visible editable text nodes from custom HTML while skipping scripts,
 * styles, SVGs, and whitespace-only nodes.
 */
export function extractEditableHtmlTexts(rawHtml: string): EditableHtmlText[] {
  if (!rawHtml || !rawHtml.trim() || typeof DOMParser === 'undefined') return [];
  try {
    const normalized = normalizeCustomHtmlDocument(rawHtml);
    const parser = new DOMParser();
    const doc = parser.parseFromString(normalized, 'text/html');
    const nodes = collectEditableTextNodes(doc);
    return nodes.slice(0, 120).map((item, idx) => ({
      index: idx,
      tag: item.tag,
      label: TAG_LABELS[item.tag] || 'نص',
      text: item.text,
    }));
  } catch {
    return [];
  }
}

/**
 * Safely replaces a specific visible text node inside custom HTML while preserving
 * all CSS, classes, attributes, scripts, and structure intact.
 */
export function updateEditableHtmlText(
  rawHtml: string,
  targetIndex: number,
  newText: string
): string {
  if (!rawHtml || !rawHtml.trim() || typeof DOMParser === 'undefined') return rawHtml;
  try {
    const wasFullDoc = /<!doctype\s+html/i.test(rawHtml) || /<html[\s>]/i.test(rawHtml);
    const normalized = normalizeCustomHtmlDocument(rawHtml);
    const parser = new DOMParser();
    const doc = parser.parseFromString(normalized, 'text/html');
    const nodes = collectEditableTextNodes(doc);
    const entry = nodes[targetIndex];
    if (!entry) return rawHtml;

    const existing = entry.node.nodeValue || '';
    const leadingMatch = existing.match(/^\s*/);
    const trailingMatch = existing.match(/\s*$/);
    entry.node.nodeValue = `${leadingMatch ? leadingMatch[0] : ''}${newText}${
      trailingMatch ? trailingMatch[0] : ''
    }`;

    // Strip injected scrollbar helper before returning so user source stays clean
    doc.getElementById('__preview_clean_scroll')?.remove();

    if (wasFullDoc) {
      return `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
    }
    return doc.body.innerHTML.trim();
  } catch {
    return rawHtml;
  }
}

function detectCategoryAndTemplate(haystack: string): {
  category: TenantCategory;
  templateId: WebsiteTemplate;
} {
  const text = haystack.toLowerCase();
  if (/صالون|حلاقة|حلاق|كوافير|تجميل|عناية بالبشرة|اللحية|barber|salon|kuaför|grooming/.test(text)) {
    return { category: 'صالون وحلاقة', templateId: 'luxury-salon' };
  }
  if (/عيادة|طبيب|دكتور|أسنان|اسنان|تجميل طبي|مشفى|مستشفى|صحة|clinic|dental|doctor|diş|hastane/.test(text)) {
    return { category: 'عيادة وطب', templateId: 'medical-clinic' };
  }
  if (/مطعم|كافيه|قهوة|مقهى|مأكولات|مشاوي|برغر|بيتزا|restaurant|cafe|kahve|restoran/.test(text)) {
    return { category: 'مطعم وكافيه', templateId: 'hospitality-cafe' };
  }
  if (/عقار|عقارات|شقق|فيلا|مقاولات|بناء|تطوير عقاري|real estate|emlak|property/.test(text)) {
    return { category: 'عقارات ومقاولات', templateId: 'real-estate-pro' };
  }
  if (/مطبعة|دعاية|إعلان|طباعة|لوحات|تغليف|بروشور|print|reklam|ajans/.test(text)) {
    return { category: 'مطبعة ودعاية', templateId: 'print-studio' };
  }
  if (/محامي|محاماة|قانون|استشارات|تأسيس شركات|إقامة|lawyer|law|advisory|hukuk|danışmanlık/.test(text)) {
    return { category: 'استشارات ومحاماة', templateId: 'consulting-law' };
  }
  if (/نادي|جيم|لياقة|رياضة|تدريب|كروس فت|gym|fitness|sport/.test(text)) {
    return { category: 'لياقة ورياضة', templateId: 'corporate-store' };
  }
  if (/صيانة|تصليح|سيارات|كهرباء|سباكة|تكييف|service|maintenance|repair/.test(text)) {
    return { category: 'مركز خدمات وصيانة', templateId: 'corporate-store' };
  }
  return { category: 'متجر وشركة', templateId: 'corporate-store' };
}

function detectAccentAndTheme(rawHtml: string): {
  theme: BookingTheme;
  accentColor: string;
  backgroundColor: string;
} {
  const lower = rawHtml.toLowerCase();

  // Detect dark vs light background signals
  const darkSignals = [
    /bg-(?:slate|zinc|neutral|gray|stone)-9(?:00|50)/,
    /bg-black/,
    /background(?:-color)?\s*:\s*#0[0-9a-f]{5}/,
    /background(?:-color)?\s*:\s*#1[0-9a-f]{5}/,
    /background(?:-color)?\s*:\s*black/,
  ];
  const isDark = darkSignals.some((rx) => rx.test(lower));

  // Detect accent hex or Tailwind color keyword
  let accentColor = '#f59e0b';
  if (/amber-|yellow-500|#f59e0b|#eab308|#d97706|#facc15|#fbbf24/.test(lower)) {
    accentColor = '#f59e0b';
  } else if (/emerald-|#10b981|#059669/.test(lower)) {
    accentColor = '#059669';
  } else if (/teal-|#14b8a6|#0f766e|#0d9488/.test(lower)) {
    accentColor = '#0f766e';
  } else if (/sky-|blue-|#2563eb|#3b82f6|#0284c7/.test(lower)) {
    accentColor = '#2563eb';
  } else if (/rose-|red-|#dc2626|#e11d48|#ef4444/.test(lower)) {
    accentColor = '#dc2626';
  } else if (/purple-|violet-|#7c3aed|#8b5cf6/.test(lower)) {
    accentColor = '#7c3aed';
  } else if (/orange-|#ea580c|#f97316/.test(lower)) {
    accentColor = '#ea580c';
  } else {
    const hexMatch = rawHtml.match(/#([0-9a-fA-F]{6})\b/g) || [];
    const vibrant = hexMatch.find((h) => {
      const c = h.slice(1).toLowerCase();
      if (['000000', 'ffffff', 'f8fafc', '0f172a', '020617', '1e293b', '334155', 'e2e8f0'].includes(c)) {
        return false;
      }
      const r = parseInt(c.slice(0, 2), 16);
      const g = parseInt(c.slice(2, 4), 16);
      const b = parseInt(c.slice(4, 6), 16);
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      return max - min > 35;
    });
    if (vibrant) accentColor = vibrant;
  }

  let theme: BookingTheme = isDark ? 'dark-luxury' : 'light-clinic';
  if (!isDark && (accentColor === '#059669' || accentColor === '#0f766e')) {
    theme = 'emerald-modern';
  } else if (!isDark && (accentColor === '#f59e0b' || accentColor === '#ea580c')) {
    theme = 'royal-warm';
  }

  return {
    theme,
    accentColor,
    backgroundColor: '',
  };
}

function makeCleanInitialsFromName(name: string): string {
  const clean = name
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = clean.split(' ').filter((w) => w.length > 0);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase() || 'AR';
}

/**
 * Deterministic instant client-side extractor for uploaded HTML designs.
 * Guarantees tenant fields (name, category, theme, accent, tagline, description,
 * phone, social links, promo offer, sample services) are immediately populated
 * even before the user clicks AI analysis.
 */
export function extractLocalHtmlMetadata(rawHtml: string): LocalExtractedHtmlMetadata {
  const defaults: LocalExtractedHtmlMetadata = {
    name: 'تصميم موقع جديد',
    tagline: '',
    description: '',
    category: 'متجر وشركة',
    templateId: 'corporate-store',
    theme: 'dark-luxury',
    accentColor: '#f59e0b',
    backgroundColor: '',
    phone: '',
    whatsapp: '',
    city: 'إسطنبول',
    logoInitials: 'AR',
    socialLinks: {},
    services: [],
    offers: [],
    seoTitle: '',
    seoDescription: '',
  };

  if (!rawHtml || !rawHtml.trim() || typeof DOMParser === 'undefined') return defaults;

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, 'text/html');
    const cleanStr = (s?: string | null) => (s || '').replace(/\s+/g, ' ').trim();

    // 1. Name from header brand, cleaned <title>, or <h1>
    const rawTitle = cleanStr(doc.title);
    const cleanedTitle = rawTitle
      .split(/\s*(?:\||—|–|-)\s*/)[0]
      ?.replace(/[^\p{L}\p{N}\s&]/gu, '')
      .trim();

    const headerBrand = cleanStr(
      doc.querySelector('header h1, header h2, header strong, nav .brand, .logo')?.textContent
    );
    const h1Text = cleanStr(doc.querySelector('h1')?.textContent);

    const bestName =
      (cleanedTitle && cleanedTitle.length >= 2 && cleanedTitle.length <= 60 ? cleanedTitle : '') ||
      (headerBrand && headerBrand.length >= 2 && headerBrand.length <= 60 ? headerBrand : '') ||
      (h1Text && h1Text.length >= 2 && h1Text.length <= 60 ? h1Text : '') ||
      'تصميم موقع جديد';

    // 2. Tagline & description
    const metaDesc = cleanStr(
      doc.querySelector('meta[name="description"]')?.getAttribute('content')
    );
    const paragraphs = Array.from(doc.querySelectorAll('p'))
      .map((p) => cleanStr(p.textContent))
      .filter((t) => t.length >= 18 && t.length <= 280);

    const tagline =
      (h1Text && h1Text !== bestName && h1Text.length <= 120 ? h1Text : '') ||
      paragraphs[0]?.slice(0, 120) ||
      metaDesc.slice(0, 120) ||
      '';

    const description =
      metaDesc ||
      paragraphs.find((t) => t.length >= 35) ||
      paragraphs[0] ||
      '';

    // 3. Full text for keyword detection
    doc.querySelectorAll('script, style, noscript').forEach((el) => el.remove());
    const fullText = cleanStr(doc.body?.textContent || '');
    const { category, templateId } = detectCategoryAndTemplate(`${rawTitle} ${bestName} ${fullText}`);
    const { theme, accentColor, backgroundColor } = detectAccentAndTheme(rawHtml);

    // 4. Phone & WhatsApp
    let phone = '';
    let whatsapp = '';
    const waLink = Array.from(doc.querySelectorAll('a[href*="wa.me"], a[href*="whatsapp.com"]'))[0];
    if (waLink) {
      const m = (waLink.getAttribute('href') || '').match(/(\d{9,15})/);
      if (m) {
        whatsapp = m[1];
        phone = `+${m[1]}`;
      }
    }
    const telLink = doc.querySelector('a[href^="tel:"]');
    if (telLink && !phone) {
      phone = (telLink.getAttribute('href') || '').replace(/^tel:/i, '').trim();
      if (!whatsapp) whatsapp = phone.replace(/[^0-9]/g, '');
    }
    if (!phone) {
      const phoneMatch = fullText.match(/(?:\+?90|0)?\s*5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/);
      if (phoneMatch) {
        phone = phoneMatch[0].trim();
        whatsapp = phone.replace(/[^0-9]/g, '');
      }
    }

    // 5. City
    let city = 'إسطنبول';
    const cityCandidates = ['إسطنبول', 'اسطنبول', 'باشاك شهير', 'فاتح', 'أسنيورت', 'أنقرة', 'بورصة', 'غازي عنتاب', 'مرسين', 'دبي', 'الرياض', 'جدة', 'Istanbul', 'İstanbul', 'Ankara'];
    for (const c of cityCandidates) {
      if (fullText.includes(c)) {
        city = c === 'اسطنبول' || c === 'Istanbul' || c === 'İstanbul' ? 'إسطنبول' : c;
        break;
      }
    }

    // 6. Social links
    const socialLinks: SocialLinks = {};
    doc.querySelectorAll('a[href]').forEach((a) => {
      const href = (a.getAttribute('href') || '').trim();
      if (/instagram\.com/i.test(href) && !socialLinks.instagram) socialLinks.instagram = href;
      if (/facebook\.com/i.test(href) && !socialLinks.facebook) socialLinks.facebook = href;
      if (/tiktok\.com/i.test(href) && !socialLinks.tiktok) socialLinks.tiktok = href;
      if (/google\.com\/maps|goo\.gl\/maps|maps\.app\.goo/i.test(href) && !socialLinks.maps) {
        socialLinks.maps = href;
      }
    });

    // 7. Offers (top promo / discount banners)
    const offers: Array<{ title: string; badge: string; details: string }> = [];
    const promoCandidate = Array.from(doc.querySelectorAll('div, p, span, a'))
      .map((el) => cleanStr(el.textContent))
      .find((t) => t.length >= 12 && t.length <= 130 && /(خصم|عرض|باقة|%\s*\d+|\d+\s*%)/.test(t));
    if (promoCandidate) {
      offers.push({
        title: promoCandidate.slice(0, 80),
        badge: 'عرض خاص',
        details: promoCandidate,
      });
    }

    // 8. Services (headings inside cards/sections that look like services)
    const services: Array<{ title: string; description: string; duration: number; priceTRY: number }> = [];
    const seenTitles = new Set<string>();
    doc.querySelectorAll('h3, h4').forEach((heading) => {
      if (services.length >= 6) return;
      const t = cleanStr(heading.textContent);
      if (!t || t.length < 3 || t.length > 70 || seenTitles.has(t)) return;
      if (/تواصل|اتصل|معلومات|الأسئلة|موقعنا|احجز|حول|نبذة|معرض|آراء|شركاء/.test(t)) return;
      const parent = heading.parentElement;
      const descEl = parent?.querySelector('p');
      const desc = cleanStr(descEl?.textContent).slice(0, 200);
      const containerText = cleanStr(parent?.textContent);
      const priceMatch = containerText.match(/(\d{2,6})\s*(?:₺|TL|tl|ليرة)/);
      const priceTRY = priceMatch ? Number(priceMatch[1]) || 0 : 0;
      const durMatch = containerText.match(/(\d{2,3})\s*(?:دقيقة|دق|dk|min)/i);
      const duration = durMatch ? Number(durMatch[1]) || 30 : 30;
      seenTitles.add(t);
      services.push({ title: t, description: desc, duration, priceTRY });
    });

    return {
      name: bestName,
      tagline,
      description,
      category,
      templateId,
      theme,
      accentColor,
      backgroundColor,
      phone,
      whatsapp,
      city,
      logoInitials: makeCleanInitialsFromName(bestName),
      socialLinks,
      services,
      offers,
      seoTitle: rawTitle.slice(0, 120) || bestName,
      seoDescription: (metaDesc || description).slice(0, 260),
    };
  } catch {
    return defaults;
  }
}

/**
 * Detects whether custom HTML is a reactive SPA template (Vue 2/3, Petite-Vue, Alpine.js)
 * so mustache bindings like {{ siteSettings.announcementText }} and dynamic :src images
 * are preserved intact rather than stripped or overwritten.
 */
export function isReactiveTemplateHtml(rawHtml: string): boolean {
  if (!rawHtml) return false;
  return /Vue\.createApp|createApp\s*\(|petite-vue|unpkg\.com\/vue|cdn\.jsdelivr\.net\/npm\/vue|alpinejs|\bv-(?:if|else|for|show|model|bind:|on:)|\bx-(?:data|show|for|text|model|bind:|on:)\b|@click(?:\.[a-z]+)*=|:(?:src|class|style|href)=/i.test(
    rawHtml
  );
}

/**
 * Compacts HTML safely within storage limits without ever slicing off closing
 * <script> tags or </body></html>.
 */
export function compactHtmlSafely(html: string, maxLen = 380000): string {
  if (!html || html.length <= maxLen) return html;
  let compact = html.replace(/<!--[\s\S]*?-->/g, '');
  if (compact.length <= maxLen) return compact;

  compact = compact.replace(/>\s{2,}</g, '><').replace(/\n[ \t]+/g, '\n');
  if (compact.length <= maxLen) return compact;

  // Replace oversized inline base64 images (> 75KB) with a real studio photo path
  // rather than truncating closing <script> tags at the bottom of the document.
  compact = compact.replace(
    /data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]{75000,}/gi,
    '/stock/boutique-showroom.webp'
  );
  if (compact.length <= maxLen) return compact;

  return compact;
}

function isDynamicImageElement(img: Element): boolean {
  const src = (img.getAttribute('src') || '').trim();
  if (/\{\{[\s\S]*?\}\}/.test(src)) return true;
  return (
    img.hasAttribute(':src') ||
    img.hasAttribute('v-bind:src') ||
    img.hasAttribute('x-bind:src') ||
    img.hasAttribute('data-bind-src')
  );
}

const CATEGORY_STOCK_POOL: Record<TenantCategory, string[]> = {
  'صالون وحلاقة': ['/stock/barber-studio.webp', '/stock/barber-tools.webp'],
  'عيادة وطب': ['/stock/clinic-medical.webp', '/stock/consulting-office.webp'],
  'مطعم وكافيه': ['/stock/restaurant-lounge.webp', '/stock/boutique-showroom.webp'],
  'عقارات ومقاولات': ['/stock/consulting-office.webp', '/stock/boutique-showroom.webp'],
  'استشارات ومحاماة': ['/stock/consulting-office.webp', '/stock/agency-hero.webp'],
  'مطبعة ودعاية': ['/stock/agency-hero.webp', '/stock/boutique-showroom.webp'],
  'لياقة ورياضة': ['/stock/barber-studio.webp', '/stock/agency-hero.webp'],
  'مركز خدمات وصيانة': ['/stock/consulting-office.webp', '/stock/barber-tools.webp'],
  'متجر وشركة': ['/stock/boutique-showroom.webp', '/stock/agency-hero.webp'],
};

/**
 * Selects a real high-resolution studio photograph matching the tenant's business category
 * and optional alt/hint keywords so missing or placeholder images are completed automatically.
 */
export function pickSmartStockPhoto(
  category: TenantCategory,
  hintText = '',
  slotIndex = 0
): string {
  const hint = hintText.toLowerCase();
  if (/أدوات|مقص|ماكينة|شفرة|tools|razor|scissors/.test(hint)) {
    return '/stock/barber-tools.webp';
  }
  if (/حلاق|صالون|لحية|شعر|تجميل|barber|salon/.test(hint)) {
    return slotIndex % 2 === 0 ? '/stock/barber-studio.webp' : '/stock/barber-tools.webp';
  }
  if (/عيادة|طبيب|أسنان|اسنان|clinic|dental|doctor|medical/.test(hint)) {
    return '/stock/clinic-medical.webp';
  }
  if (/مطعم|كافيه|قهوة|وجبة|طعام|restaurant|cafe|food/.test(hint)) {
    return '/stock/restaurant-lounge.webp';
  }
  if (/مكتب|استشارات|عقار|محام|office|consulting|real estate/.test(hint)) {
    return '/stock/consulting-office.webp';
  }
  const pool = CATEGORY_STOCK_POOL[category] || CATEGORY_STOCK_POOL['متجر وشركة'];
  return pool[Math.abs(slotIndex) % pool.length];
}

function classifyImageSrc(src: string): 'ok' | 'broken_or_missing' | 'placeholder' {
  const trimmed = (src || '').trim();
  if (!trimmed || trimmed === '#' || /^javascript:/i.test(trimmed)) {
    return 'broken_or_missing';
  }
  if (/^\/stock\/[a-z0-9._\/-]+\.(?:jpg|jpeg|png|webp)$/i.test(trimmed)) {
    return 'ok';
  }
  if (/^data:image\//i.test(trimmed)) {
    return 'ok';
  }
  if (/via\.placeholder|placehold\.co|placeholder\.com|dummyimage\.com|picsum\.photos|loremflickr/i.test(trimmed)) {
    return 'placeholder';
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return 'ok';
  }
  // Relative local paths (e.g. ./img/hero.jpg or /images/1.png) break inside srcDoc custom HTML
  return 'broken_or_missing';
}

function makeThemedFallbackSvg(label: string, accentColor = '#f59e0b'): string {
  const safeAccent = /^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : '#f59e0b';
  const safeLabel = (label || 'صورة التصميم')
    .replace(/[<>&"']/g, '')
    .trim()
    .slice(0, 28);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0f172a"/>
        <stop offset="100%" stop-color="#1e293b"/>
      </linearGradient>
    </defs>
    <rect width="800" height="500" fill="url(#g)"/>
    <circle cx="400" cy="215" r="46" fill="${safeAccent}" fill-opacity="0.16" stroke="${safeAccent}" stroke-opacity="0.55" stroke-width="2"/>
    <path d="M380 227l14-18 11 13 8-10 15 15z" fill="${safeAccent}"/>
    <circle cx="412" cy="204" r="5" fill="${safeAccent}"/>
    <text x="400" y="295" text-anchor="middle" fill="#e2e8f0" font-family="Cairo, system-ui, sans-serif" font-size="22" font-weight="700">${safeLabel}</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

const SCRIPT_IMAGE_PROP_RX =
  /\b(image|img|photo|avatar|cover|banner|thumbnail|thumb|heroImage|galleryUrl|url)\s*:\s*(['"])([^'"\n]{0,300})\2/gi;

function isCandidateScriptImageValue(key: string, val: string): boolean {
  const lowerKey = key.toLowerCase();
  const trimmed = (val || '').trim();
  if (/^(?:https?:\/\/)?(?:www\.)?(?:wa\.me|whatsapp\.com|instagram\.com|facebook\.com|tiktok\.com|youtube\.com|twitter\.com|x\.com|google\.com\/maps|goo\.gl\/maps)/i.test(trimmed)) {
    return false;
  }
  if (/^data:image\//i.test(trimmed) || /^\/stock\//i.test(trimmed)) return true;
  if (lowerKey !== 'url') return true;
  return (
    trimmed === '' ||
    trimmed === '#' ||
    /\.(?:jpg|jpeg|png|webp|gif|svg)(?:\?|$)/i.test(trimmed) ||
    /unsplash|pexels|cloudinary|pixabay|placeholder|placehold|picsum|dummyimage/i.test(trimmed)
  );
}

/**
 * Lists every static <img> inside custom HTML AND any image properties in <script> data
 * (Vue/Alpine arrays) along with whether src is missing/relative/placeholder.
 */
export function extractHtmlImages(rawHtml: string): HtmlImageSlot[] {
  if (!rawHtml || !rawHtml.trim() || typeof DOMParser === 'undefined') return [];
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, 'text/html');
    const imgs = Array.from(doc.querySelectorAll('img'));
    const slots: HtmlImageSlot[] = [];
    imgs.forEach((img, index) => {
      if (isDynamicImageElement(img) || slots.length >= 40) return;
      const src = (img.getAttribute('src') || '').trim();
      const alt = (img.getAttribute('alt') || '').trim();
      slots.push({
        index,
        src,
        alt,
        status: classifyImageSrc(src),
      });
    });

    // Also scan <script> tags for Vue/Alpine data image fields (skipping helper guard scripts)
    let scriptSlotNum = 0;
    doc.querySelectorAll('script').forEach((sc) => {
      if (sc.id === '__img_fallback_guard' || sc.id === '__auto_lucide_init') return;
      const body = sc.textContent || '';
      if (!body.trim()) return;
      SCRIPT_IMAGE_PROP_RX.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = SCRIPT_IMAGE_PROP_RX.exec(body)) !== null) {
        if (slots.length >= 40) break;
        const propName = match[1];
        const val = match[3];
        if (!isCandidateScriptImageValue(propName, val)) continue;
        slots.push({
          index: -1 - scriptSlotNum,
          src: val.trim(),
          alt: `صورة ديناميكية (${propName}) #${scriptSlotNum + 1}`,
          status: classifyImageSrc(val),
        });
        scriptSlotNum++;
      }
    });

    return slots;
  } catch {
    return [];
  }
}

function isSafeReplacementImageUrl(rawUrl: string): boolean {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return false;
  const compact = trimmed.replace(/[\u0000-\u0020\u007f]+/g, '');
  if (/^(javascript|vbscript|file):/i.test(compact)) return false;
  if (/^data:/i.test(compact)) {
    return /^data:image\/(?:png|jpeg|jpg|webp|gif|avif|bmp)(?:;charset=[^;,]+)?;base64,[a-z0-9+/=]+$/i.test(
      compact
    );
  }
  if (
    compact.startsWith('/') ||
    compact.startsWith('./') ||
    compact.startsWith('../') ||
    /^https?:\/\//i.test(compact) ||
    /^blob:/i.test(compact)
  ) {
    return true;
  }
  return false;
}

/**
 * Replaces the src (and optionally alt) of a specific <img> (index >= 0) or
 * <script> image property (index < 0) inside custom HTML while preserving structure.
 */
export function replaceHtmlImageSrc(
  rawHtml: string,
  imageIndex: number,
  newSrc: string,
  newAlt?: string
): string {
  if (!rawHtml || !rawHtml.trim() || typeof DOMParser === 'undefined') return rawHtml;
  const trimmedSrc = newSrc.trim();
  if (!isSafeReplacementImageUrl(trimmedSrc)) return rawHtml;

  try {
    const wasFullDoc = /<!doctype\s+html/i.test(rawHtml) || /<html[\s>]/i.test(rawHtml);
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, 'text/html');

    if (imageIndex < 0) {
      const targetScriptSlot = -1 - imageIndex;
      let currentIdx = 0;
      let replaced = false;
      doc.querySelectorAll('script').forEach((sc) => {
        if (replaced || sc.id === '__img_fallback_guard' || sc.id === '__auto_lucide_init') return;
        const body = sc.textContent || '';
        if (!body.trim()) return;
        SCRIPT_IMAGE_PROP_RX.lastIndex = 0;
        const nextBody = body.replace(SCRIPT_IMAGE_PROP_RX, (full, propName: string, quote: string, val: string) => {
          if (!isCandidateScriptImageValue(propName, val)) return full;
          if (currentIdx === targetScriptSlot && !replaced) {
            replaced = true;
            currentIdx++;
            return `${propName}: ${quote}${trimmedSrc}${quote}`;
          }
          currentIdx++;
          return full;
        });
        if (replaced) sc.textContent = nextBody;
      });
      if (!replaced) return rawHtml;
      doc.getElementById('__preview_clean_scroll')?.remove();
      return wasFullDoc ? `<!DOCTYPE html>\n${doc.documentElement.outerHTML}` : doc.body.innerHTML.trim();
    }

    const imgs = doc.querySelectorAll('img');
    const target = imgs[imageIndex];
    if (!target) return rawHtml;

    target.setAttribute('src', trimmedSrc);
    if (typeof newAlt === 'string') {
      target.setAttribute('alt', newAlt);
    }

    doc.getElementById('__preview_clean_scroll')?.remove();
    if (wasFullDoc) {
      return `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
    }
    return doc.body.innerHTML.trim();
  } catch {
    return rawHtml;
  }
}

function isFakeAuthTriggerElement(el: Element): boolean {
  const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
  const attrs = [
    el.getAttribute('title'),
    el.getAttribute('aria-label'),
    el.getAttribute('onclick'),
    el.getAttribute('@click'),
    el.getAttribute('v-on:click'),
    el.getAttribute('x-on:click'),
    el.getAttribute('href'),
    el.getAttribute('id'),
  ]
    .filter(Boolean)
    .join(' ');

  // Never touch genuine customer booking, WhatsApp, menu, language, or dark-mode toggles
  const isBookingOrUtility =
    /احجز|حجز|موعد|booking|bookNow|openBooking|whatsapp|wa\.me|tel:|menuOpen|mobileMenu|toggleMenu|darkMode|toggleTheme|lang/i.test(
      `${txt} ${attrs}`
    ) && !/login|admin|auth|password|كلمة\s*المرور|تسجيل\s*الدخول|دخول\s*الإدارة/i.test(`${txt} ${attrs}`);
  if (isBookingOrUtility) return false;

  if (
    /^(?:تسجيل\s*الدخول|تسجيل\s*دخول|دخول\s*(?:المدير|الإدارة|المسؤول|المالك|الموظف)|لوحة\s*(?:الإدارة|التحكم)|admin\s*login|login|sign\s*in)$/i.test(
      txt
    )
  ) {
    return true;
  }

  if (
    /\b(?:showLogin\w*|loginModal\w*|adminModal\w*|authModal\w*|openLogin\w*|openAdmin\w*|showAdmin\w*|isLogin\w*|toggleLogin\w*|handleLogin|doLogin|adminLogin)\b|تسجيل\s*(?:الدخول|دخول)|دخول\s*(?:المدير|الإدارة|المسؤول)|كلمة\s*(?:المرور|السر)|admin\s*login/i.test(
      `${txt} ${attrs}`
    )
  ) {
    return true;
  }

  // Icon-only navbar login/admin lock button (e.g., Lucide user-lock / log-in / FontAwesome fa-user-lock)
  if (txt.length < 24 && el.closest('header, nav')) {
    const inner = el.innerHTML || '';
    if (
      /user-lock|user-cog|user-shield|fa-user-lock|fa-user-shield|fa-sign-in|fa-right-to-bracket|data-lucide=["'](?:user-lock|log-in|shield-check|lock)["']/i.test(
        inner
      )
    ) {
      return true;
    }
  }

  return false;
}

function isFakeAuthModalContainer(el: Element): boolean {
  if (el.tagName === 'BODY' || el.tagName === 'HTML' || el.id === 'app') return false;
  if (el.querySelector('header, main, footer, nav')) return false;
  const sig = [
    el.id,
    el.getAttribute('class'),
    el.getAttribute('v-if'),
    el.getAttribute('v-show'),
    el.getAttribute('x-show'),
  ]
    .filter(Boolean)
    .join(' ');
  return /\b(?:loginModal\w*|showLogin\w*|adminLogin\w*|adminModal\w*|authModal\w*|isLoginOpen|loginOpen|showAuth\w*)\b/i.test(
    sig
  );
}

/**
 * Automatically repairs common issues in AI-generated / pasted HTML designs:
 * - Removes fake login/password forms & navbar login buttons while keeping Vue/Alpine {{...}} intact
 * - Removes unsafe <base> and meta-refresh tags
 * - Guarantees <!DOCTYPE html>, lang="ar" dir="rtl", UTF-8, and mobile viewport
 * - Loads Cairo Arabic font if missing
 * - Loads Tailwind / Lucide CDNs automatically if used without scripts
 * - Protects static broken/relative <img> sources (while skipping dynamic :src bindings)
 * - Wires dead href="#" WhatsApp/call buttons to the extracted/provided phone number
 */
export function repairCustomHtmlDesign(
  rawHtml: string,
  opts?: { phone?: string; whatsapp?: string; accentColor?: string; companyName?: string }
): RepairHtmlResult {
  const baseCleaned = (rawHtml || '')
    .replace(/<base\b[^>]*>/gi, '')
    .replace(/<meta[^>]+http-equiv=["']?refresh["']?[^>]*>/gi, '')
    .trim();

  if (!baseCleaned || typeof DOMParser === 'undefined') {
    return { html: baseCleaned, fixes: [] };
  }

  const fixes: string[] = [];
  const authStripResult = stripFakeAuthFromHtml(baseCleaned);
  const cleanedRaw = authStripResult.html;
  if (authStripResult.removedCount > 0) {
    fixes.push('إزالة تسجيل الدخول الوهمي وأزرار كلمة السر');
  }

  const meta = extractLocalHtmlMetadata(cleanedRaw);
  const cleanPhone = (opts?.phone || meta.phone || '').trim();
  const cleanWa = (opts?.whatsapp || meta.whatsapp || cleanPhone).replace(/[^0-9]/g, '');

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(cleanedRaw, 'text/html');
    const htmlEl = doc.documentElement;

    if (!htmlEl.getAttribute('lang')) {
      htmlEl.setAttribute('lang', 'ar');
    }
    if (!htmlEl.getAttribute('dir')) {
      htmlEl.setAttribute('dir', 'rtl');
      fixes.push('ضبط الاتجاه العربي (RTL)');
    }

    if (!doc.head.querySelector('meta[charset]')) {
      const m = doc.createElement('meta');
      m.setAttribute('charset', 'utf-8');
      doc.head.prepend(m);
    }

    if (!doc.head.querySelector('meta[name="viewport"]')) {
      const vp = doc.createElement('meta');
      vp.setAttribute('name', 'viewport');
      vp.setAttribute('content', 'width=device-width, initial-scale=1.0');
      doc.head.appendChild(vp);
      fixes.push('تأمين التجاوب للجوال');
    }

    const headHtml = doc.head.innerHTML;
    const allCssAndHead = `${headHtml} ${cleanedRaw}`;
    const hasFontDeclared =
      /local-fonts\.css|fonts\.googleapis\.com|fonts\.gstatic\.com|@font-face/i.test(allCssAndHead);
    if (!hasFontDeclared) {
      const fontLink = doc.createElement('link');
      fontLink.setAttribute('rel', 'stylesheet');
      fontLink.setAttribute('href', '/fonts/local-fonts.css');
      doc.head.appendChild(fontLink);
      fixes.push('ربط حزمة الخطوط المحلية (Cairo & Arabic Fonts)');
    }

    // If Tailwind utility classes appear without Tailwind CDN script, inject Play CDN
    const usesTailwind =
      /\b(?:bg-slate-|bg-zinc-|bg-amber-|text-amber-|rounded-2xl|rounded-xl|grid-cols-|backdrop-blur|sm:grid|md:flex|lg:grid|max-w-7xl)\b/.test(
        cleanedRaw
      );
    const hasTailwindScript =
      /cdn\.tailwindcss\.com|tailwindcss/i.test(doc.head.innerHTML) ||
      /cdn\.tailwindcss\.com/i.test(cleanedRaw);
    if (usesTailwind && !hasTailwindScript) {
      const tw = doc.createElement('script');
      tw.setAttribute('src', 'https://cdn.tailwindcss.com');
      doc.head.appendChild(tw);
      fixes.push('ربط تنسيقات Tailwind تلقائياً');
    }

    // Ensure Lucide icons library is loaded if data-lucide attributes exist without it
    const usesLucide = /data-lucide\s*=/i.test(cleanedRaw);
    const hasLucideScript = /lucide/i.test(doc.head.innerHTML) || /unpkg\.com\/lucide|cdn\.jsdelivr\.net\/npm\/lucide/i.test(cleanedRaw);
    if (usesLucide && !hasLucideScript) {
      const lucideScript = doc.createElement('script');
      lucideScript.setAttribute('src', 'https://unpkg.com/lucide@latest');
      doc.head.appendChild(lucideScript);
      const initScript = doc.createElement('script');
      initScript.id = '__auto_lucide_init';
      initScript.textContent = `window.addEventListener('DOMContentLoaded',function(){if(window.lucide&&window.lucide.createIcons){window.lucide.createIcons();}});`;
      doc.body.appendChild(initScript);
      fixes.push('تفعيل مكتبة الأيقونات (Lucide)');
    }

    // Responsive base safety stylesheet (uses low-specificity :where so template fonts stay intact)
    if (!doc.getElementById('__auto_repair_css')) {
      const styleEl = doc.createElement('style');
      styleEl.id = '__auto_repair_css';
      const hasBodyFont = /font-family\s*:/i.test(cleanedRaw);
      styleEl.textContent = hasBodyFont
        ? `
        html, body { max-width: 100%; overflow-x: hidden; }
        img { max-width: 100%; }
      `
        : `
        html, body { max-width: 100%; overflow-x: hidden; }
        :where(html, body) { font-family: 'Cairo', 'Tajawal', system-ui, sans-serif; }
        img { max-width: 100%; }
      `;
      doc.head.appendChild(styleEl);
    }

    // Complete missing, relative, or placeholder static images AND script image properties automatically
    let filledImagesCount = 0;
    let staticImgsCount = 0;
    doc.querySelectorAll('img').forEach((img) => {
      if (isDynamicImageElement(img)) return;
      staticImgsCount++;
      const src = (img.getAttribute('src') || '').trim();
      const status = classifyImageSrc(src);
      if (status !== 'ok') {
        const hint = `${img.getAttribute('alt') || ''} ${opts?.companyName || meta.name || ''}`;
        const stockUrl = pickSmartStockPhoto(meta.category, hint, filledImagesCount);
        img.setAttribute('src', stockUrl);
        if (!img.getAttribute('alt')) {
          img.setAttribute('alt', opts?.companyName || meta.name || 'صورة التصميم');
        }
        filledImagesCount++;
      }
      if (!img.getAttribute('loading')) {
        img.setAttribute('loading', 'lazy');
      }
    });

    doc.querySelectorAll('script').forEach((sc) => {
      if (sc.id === '__img_fallback_guard' || sc.id === '__auto_lucide_init') return;
      const body = sc.textContent || '';
      if (!body.trim()) return;
      SCRIPT_IMAGE_PROP_RX.lastIndex = 0;
      const updatedBody = body.replace(SCRIPT_IMAGE_PROP_RX, (full, propName: string, quote: string, val: string) => {
        if (!isCandidateScriptImageValue(propName, val)) return full;
        if (classifyImageSrc(val) !== 'ok') {
          const stockUrl = pickSmartStockPhoto(meta.category, `${propName} ${opts?.companyName || meta.name || ''}`, filledImagesCount);
          filledImagesCount++;
          return `${propName}: ${quote}${stockUrl}${quote}`;
        }
        return full;
      });
      if (updatedBody !== body) {
        sc.textContent = updatedBody;
      }
    });

    if (filledImagesCount > 0) {
      fixes.push(`توليد وتعبئة ${filledImagesCount} صورة احترافية مطابقة للنشاط تلقائياً`);
    }

    // Always refresh runtime fallback guard so failed external images swap to a working real studio photo
    doc.getElementById('__img_fallback_guard')?.remove();
    if (staticImgsCount > 0 || doc.querySelectorAll('img').length > 0) {
      const stockFallback = pickSmartStockPhoto(meta.category, opts?.companyName || meta.name || '', 0);
      const guard = doc.createElement('script');
      guard.id = '__img_fallback_guard';
      guard.textContent = `document.addEventListener('error',function(e){var t=e.target;if(t&&t.tagName==='IMG'&&!t.dataset.__fb&&t.getAttribute('src')){t.dataset.__fb='1';t.src=${JSON.stringify(
        stockFallback
      )};}},true);`;
      doc.body.appendChild(guard);
    }

    // WhatsApp-only contact policy: convert tel: and dead contact/call links directly to WhatsApp
    let linkedButtons = 0;
    if (cleanWa) {
      doc.querySelectorAll('a[href^="tel:"]').forEach((a) => {
        a.setAttribute('href', `https://wa.me/${cleanWa}`);
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
        linkedButtons++;
      });
      doc.querySelectorAll('a[href="#"], a[href=""], a[href^="javascript:"]').forEach((a) => {
        const txt = (a.textContent || '').toLowerCase();
        if (/واتساب|واتس|whatsapp|احجز|حجز|تواصل|اتصل|هاتف|call/.test(txt)) {
          a.setAttribute('href', `https://wa.me/${cleanWa}`);
          a.setAttribute('target', '_blank');
          a.setAttribute('rel', 'noopener noreferrer');
          linkedButtons++;
        }
      });
    }
    if (linkedButtons > 0) {
      fixes.push(`ربط ${linkedButtons} زر تواصل/حجز عبر واتساب فقط`);
    }

    doc.getElementById('__preview_clean_scroll')?.remove();
    return {
      html: `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`,
      fixes: fixes.length > 0 ? fixes : ['الكود سليم ومجهّز للعرض والنشر بدون أخطاء'],
    };
  } catch {
    return { html: cleanedRaw, fixes };
  }
}

/**
 * Extracts a lean, noise-free plain-text summary (<= 3,500 chars) from HTML so
 * server-side Gemini translation & enrichment finishes in ~1-2 seconds.
 */
export function extractCompactTextForAi(rawHtml: string): string {
  if (!rawHtml || !rawHtml.trim() || typeof DOMParser === 'undefined') {
    return (rawHtml || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 3500);
  }
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, 'text/html');
    const title = (doc.title || '').trim();
    const metaDesc = (doc.querySelector('meta[name="description"]')?.getAttribute('content') || '').trim();
    doc.querySelectorAll('script, style, noscript, svg, path, template').forEach((el) => el.remove());

    const lines: string[] = [];
    if (title) lines.push(`Title: ${title}`);
    if (metaDesc) lines.push(`Meta: ${metaDesc}`);

    const seen = new Set<string>();
    doc.querySelectorAll('h1,h2,h3,h4,p,li,a,button').forEach((el) => {
      if (lines.length >= 65) return;
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (t.length < 3 || t.length > 220 || seen.has(t) || /\{\{[\s\S]*\}\}/.test(t)) return;
      seen.add(t);
      const tag = el.tagName.toLowerCase();
      lines.push(`[${tag}] ${t}`);
    });

    return lines.join('\n').slice(0, 3500);
  } catch {
    return rawHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 3500);
  }
}

/**
 * Inspects custom HTML for genuine visible design bugs while ignoring <script>/<style>
 * source code and respecting valid Vue/Alpine reactive {{ ... }} bindings & :src images.
 */
export function detectHtmlDesignIssues(rawHtml: string): HtmlDesignIssue[] {
  if (!rawHtml || !rawHtml.trim() || typeof DOMParser === 'undefined') return [];
  const issues: HtmlDesignIssue[] = [];
  const isReactive = isReactiveTemplateHtml(rawHtml);

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, 'text/html');

    // Inspect ONLY visible DOM (strip scripts/styles so JS strings don't raise false alarms)
    doc.querySelectorAll('script, style, noscript').forEach((el) => el.remove());

    const pwInputs = doc.querySelectorAll('input[type="password"]');
    const authButtons = Array.from(doc.querySelectorAll('button, a')).filter(isFakeAuthTriggerElement);
    const authModals = Array.from(doc.querySelectorAll('div, section')).filter(isFakeAuthModalContainer);
    const visibleText = (doc.body?.textContent || '').replace(/\s+/g, ' ');
    const hasVisibleFakeAuthText =
      /كلمة\s*(?:المرور|السر)|تسجيل\s*دخول\s*(?:المدير|الإدارة|المسؤول)|admin\s*login|sign\s*in\s*with\s*password/i.test(
        visibleText
      );

    const authCount = pwInputs.length + authButtons.length + authModals.length;
    if (authCount > 0 || hasVisibleFakeAuthText) {
      issues.push({
        id: 'fake_auth',
        severity: 'error',
        title: `يوجد دخول / كلمة سر وهمية داخل التصميم (${Math.max(1, authCount)})`,
        detail:
          'منصتنا توفّر دخول Google ولوحة تحكم حقيقية للعميل. سيتم حذف نافذة كلمة السر وزر الدخول الوهمي من التصميم تلقائياً.',
      });
    }

    // Only flag uncompiled {{ ... }} when the document is NOT a live Vue/Alpine app
    if (!isReactive) {
      const mustacheMatches = visibleText.match(/\{\{[^}]{1,80}\}\}/g) || [];
      if (mustacheMatches.length > 0) {
        issues.push({
          id: 'raw_template_vars',
          severity: 'warning',
          title: `تم اكتشاف أكواد برمجية ظاهرة للمستخدم (${mustacheMatches.length})`,
          detail: `أمثلة: ${mustacheMatches.slice(0, 2).join(' ، ')} — يُنصح بإزالتها أو استبدالها بنصوص عربية واضحة.`,
        });
      }
    }

    const imgs = extractHtmlImages(rawHtml);
    const badImgs = imgs.filter((i) => i.status !== 'ok').length;
    if (badImgs > 0) {
      issues.push({
        id: 'broken_images',
        severity: 'warning',
        title: `يوجد ${badImgs} صورة ناقصة أو مؤقتة`,
        detail: 'افتح تبويب الصور واسحب وأفلت الصور الحقيقية لاستبدالها فوراً.',
      });
    }
  } catch {
    // ignore parse errors
  }
  return issues;
}

/**
 * Safely strips fake login forms, password inputs, fake auth modals, and navbar login/lock
 * buttons from custom HTML while preserving reactive Vue/Alpine {{ ... }} expressions intact.
 */
export function stripFakeAuthFromHtml(rawHtml: string): { html: string; removedCount: number } {
  if (!rawHtml || !rawHtml.trim() || typeof DOMParser === 'undefined') {
    return { html: rawHtml, removedCount: 0 };
  }
  let removedCount = 0;
  const isReactive = isReactiveTemplateHtml(rawHtml);

  try {
    const wasFullDoc = /<!doctype\s+html/i.test(rawHtml) || /<html[\s>]/i.test(rawHtml);
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, 'text/html');

    // 1. Remove forms containing password inputs (+ safe modal wrapper if it encloses only auth)
    doc.querySelectorAll('form').forEach((form) => {
      if (!form.querySelector('input[type="password"]')) return;
      const modalWrapper = form.closest('[id*="login" i], [id*="auth" i], [v-if*="login" i], [v-show*="login" i], [x-show*="login" i], .fixed.inset-0');
      if (
        modalWrapper &&
        modalWrapper !== doc.body &&
        modalWrapper.id !== 'app' &&
        !modalWrapper.querySelector('header, main, footer, nav') &&
        (modalWrapper.textContent || '').length < 3500
      ) {
        modalWrapper.remove();
      } else {
        form.remove();
      }
      removedCount++;
    });

    // 2. Remove any remaining standalone password inputs
    doc.querySelectorAll('input[type="password"]').forEach((inp) => {
      const container =
        inp.closest('[id*="login" i], [id*="auth" i], [class*="login" i], [v-if*="login" i], [x-show*="login" i]') ||
        inp.parentElement;
      if (
        container &&
        container !== doc.body &&
        container.id !== 'app' &&
        !container.querySelector('header, main, footer, nav') &&
        (container.textContent || '').length < 1800
      ) {
        container.remove();
      } else {
        inp.remove();
      }
      removedCount++;
    });

    // 3. Remove any explicit fake login modal shells left over
    doc.querySelectorAll('div, section').forEach((el) => {
      if (isFakeAuthModalContainer(el)) {
        el.remove();
        removedCount++;
      }
    });

    // 4. Remove fake login / admin buttons & icon-only lock triggers in navbar/page
    doc.querySelectorAll('a, button').forEach((el) => {
      if (isFakeAuthTriggerElement(el)) {
        el.remove();
        removedCount++;
      }
    });

    // 5. ONLY clean stray mustache {{ ... }} text nodes if this is NOT a reactive Vue/Alpine template
    let strippedMustache = 0;
    if (!isReactive) {
      const walker = doc.createTreeWalker(doc.body || doc.documentElement, NodeFilter.SHOW_TEXT);
      const badTextNodes: Text[] = [];
      let cur = walker.nextNode();
      while (cur) {
        const t = cur as Text;
        if (t.parentElement && !EXCLUDED_PARENTS.has(t.parentElement.tagName.toUpperCase())) {
          if (/\{\{[\s\S]*?\}\}/.test(t.nodeValue || '')) {
            badTextNodes.push(t);
          }
        }
        cur = walker.nextNode();
      }
      badTextNodes.forEach((t) => {
        t.nodeValue = (t.nodeValue || '').replace(/\{\{[\s\S]*?\}\}/g, '').trim();
        strippedMustache++;
      });
    }

    doc.getElementById('__preview_clean_scroll')?.remove();
    const out = wasFullDoc ? `<!DOCTYPE html>\n${doc.documentElement.outerHTML}` : doc.body.innerHTML.trim();
    return { html: out, removedCount: Math.max(removedCount, strippedMustache > 0 ? 1 : 0) };
  } catch {
    return { html: rawHtml, removedCount: 0 };
  }
}

export interface ElementMatchHint {
  tag?: string;
  text?: string;
  icon?: string;
  href?: string;
  src?: string;
  clickAttr?: string;
  className?: string;
}

export interface SelectedLiveElement {
  targetId: number | null;
  hasParent: boolean;
  tag: string;
  label: string;
  humanTitle: string;
  locationLabel?: string;
  text: string;
  src?: string;
  href?: string;
  icon?: string;
  clickAttr?: string;
  className?: string;
  computedFontSize?: number;
  computedColor?: string;
  computedBgColor?: string;
  outerHtmlSnippet: string;
  parentContext: string;
}

export interface DomEditOperation {
  action:
    | 'remove'
    | 'set_text'
    | 'set_image'
    | 'set_attr'
    | 'set_style'
    | 'insert_html'
    | 'replace_html'
    | 'replace_full_html';
  targetId?: number;
  selector?: string;
  matchHint?: ElementMatchHint;
  position?: 'beforebegin' | 'afterbegin' | 'beforeend' | 'afterend';
  attrName?: string;
  value?: string;
  html?: string;
}

function getIndexableElements(doc: Document): Element[] {
  if (!doc.body) return [];
  const out: Element[] = [];
  const collectFromRoot = (root: ParentNode) => {
    root
      .querySelectorAll(
        'header, nav, main, section, footer, aside, form, article, ul, ol, h1, h2, h3, h4, h5, h6, p, a, button, img, span, div'
      )
      .forEach((el) => {
        if (!el.closest('script, style, svg')) {
          out.push(el);
        }
      });
    root.querySelectorAll('template').forEach((tpl) => {
      const content = (tpl as HTMLTemplateElement).content;
      if (content) collectFromRoot(content);
    });
  };
  collectFromRoot(doc.body);
  return out;
}

/**
 * Prepares an ephemeral preview copy of custom HTML with deterministic [data-ed-idx]
 * markers and an interactive postMessage hover/click element picker so the studio user
 * can click directly on any element in the Live Screen and edit or instruct AI about it.
 */
export function prepareInteractivePreviewHtml(
  rawHtml: string,
  opts: { pickMode: boolean; selectedTargetId: number | null; fontFamily?: string }
): string {
  const normalized = normalizeCustomHtmlDocument(rawHtml, opts.fontFamily);
  if (!normalized || typeof DOMParser === 'undefined') return normalized;

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(normalized, 'text/html');
    const indexable = getIndexableElements(doc);
    indexable.forEach((el, idx) => {
      el.setAttribute('data-ed-idx', String(idx));
    });

    const pickerStyle = doc.createElement('style');
    pickerStyle.id = '__live_picker_style';
    pickerStyle.textContent = `
      body[data-ed-picking="1"], body[data-ed-picking="1"] * {
        cursor: crosshair !important;
      }
      #__ed_hover_box, #__ed_selected_box {
        position: fixed;
        pointer-events: none;
        z-index: 2147483646;
        border-radius: 6px;
        transition: all 60ms ease-out;
        display: none;
      }
      #__ed_hover_box {
        border: 2px dashed #f59e0b;
        background: rgba(245, 158, 11, 0.13);
        box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.5);
      }
      #__ed_selected_box {
        border: 2px solid #10b981;
        background: rgba(16, 185, 129, 0.12);
        box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.25);
      }
      #__ed_hover_badge {
        position: fixed;
        pointer-events: none;
        z-index: 2147483647;
        background: #0f172a;
        color: #fbbf24;
        border: 1px solid rgba(245, 158, 11, 0.65);
        font-family: 'Cairo', system-ui, sans-serif;
        font-size: 11px;
        font-weight: 800;
        padding: 3px 8px;
        border-radius: 6px;
        max-width: 260px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
        display: none;
        direction: rtl;
      }
    `;
    doc.head.appendChild(pickerStyle);

    const pickerScript = doc.createElement('script');
    pickerScript.id = '__live_picker_script';
    pickerScript.textContent = `(function(){
      var pickMode = ${opts.pickMode ? 'true' : 'false'};
      var selectedIdx = ${typeof opts.selectedTargetId === 'number' ? opts.selectedTargetId : 'null'};
      var selectedEl = null;
      var hoverEl = null;
      var hoverBox = null, selectedBox = null, hoverBadge = null;

      var TAG_AR = {
        H1:'عنوان رئيسي', H2:'عنوان فرعي', H3:'عنوان قسم', H4:'عنوان صغير',
        P:'فقرة نصية', A:'رابط / زر', BUTTON:'زر', IMG:'صورة',
        HEADER:'الشريط العلوي', NAV:'شريط القائمة', SECTION:'قسم', FOOTER:'التذييل',
        SPAN:'نص', DIV:'بطاقة / عنصر', FORM:'نموذج'
      };

      function ensureOverlays(){
        if (!document.body) return;
        if (!hoverBox) {
          hoverBox = document.createElement('div');
          hoverBox.id = '__ed_hover_box';
          document.body.appendChild(hoverBox);
        }
        if (!selectedBox) {
          selectedBox = document.createElement('div');
          selectedBox.id = '__ed_selected_box';
          document.body.appendChild(selectedBox);
        }
        if (!hoverBadge) {
          hoverBadge = document.createElement('div');
          hoverBadge.id = '__ed_hover_badge';
          document.body.appendChild(hoverBadge);
        }
      }

      function isOverlay(el){
        return !el || el.id === '__ed_hover_box' || el.id === '__ed_selected_box' || el.id === '__ed_hover_badge';
      }

      function resolveEditableTarget(raw, clientX, clientY){
        if (!raw || raw.nodeType !== 1) return null;
        if (isOverlay(raw)) return null;
        if (raw === document.body || raw === document.documentElement) return null;

        // 1. If cursor is inside an SVG graphic, jump ONLY to its enclosing button/link/label (or the SVG itself), NEVER to a multi-button parent div
        var svgAncestor = raw.closest ? raw.closest('svg') : null;
        if (svgAncestor) {
          var interactiveParent = svgAncestor.closest ? svgAncestor.closest('button, a, label') : null;
          if (interactiveParent && document.body.contains(interactiveParent)) return interactiveParent;
          return svgAncestor.parentElement && svgAncestor.parentElement.children.length === 1
            ? svgAncestor.parentElement
            : svgAncestor;
        }

        // 2. If cursor is on inline icon/text decoration inside a button/link/heading/paragraph, snap strictly to that single control
        var tag = (raw.tagName || '').toUpperCase();
        if (tag === 'I' || tag === 'PATH' || tag === 'STRONG' || tag === 'EM' || tag === 'B' || tag === 'SMALL' || tag === 'SPAN') {
          var singleOwner = raw.closest ? raw.closest('button, a, h1, h2, h3, h4, h5, h6, p, li, label') : null;
          if (singleOwner && document.body.contains(singleOwner)) return singleOwner;
        }

        // 3. If raw is a single button, link, image, heading, or paragraph, keep it exact (do NOT climb to parent div!)
        if (tag === 'BUTTON' || tag === 'A' || tag === 'IMG' || tag === 'H1' || tag === 'H2' || tag === 'H3' || tag === 'H4' || tag === 'P' || tag === 'LI') {
          return raw;
        }

        // 4. If raw is a wrapper container (DIV/NAV/HEADER) and cursor is in a tiny gap near a child button/link/img, snap to nearest leaf child within 10px
        if ((tag === 'DIV' || tag === 'NAV' || tag === 'HEADER') && typeof clientX === 'number' && typeof clientY === 'number') {
          var children = raw.querySelectorAll ? raw.querySelectorAll('button, a, img, h1, h2, h3, h4, p') : [];
          var bestChild = null;
          var bestDist = 11;
          for (var i = 0; i < children.length && i < 40; i++) {
            var ch = children[i];
            if (!ch.getBoundingClientRect) continue;
            var r = ch.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            var dx = Math.max(r.left - clientX, 0, clientX - r.right);
            var dy = Math.max(r.top - clientY, 0, clientY - r.bottom);
            var dist = Math.hypot(dx, dy);
            if (dist < bestDist) {
              bestDist = dist;
              bestChild = ch;
            }
          }
          if (bestChild) return bestChild;
        }

        return raw;
      }

      function getLabel(el){
        var tag = (el.tagName || '').toUpperCase();
        var txt = (el.textContent || '').replace(/\\s+/g,' ').trim();
        if (tag === 'BUTTON' || tag === 'A') {
          if (!txt && (el.querySelector('svg, i, [data-lucide]') || tag === 'BUTTON')) return 'زر أيقونة';
          return tag === 'BUTTON' ? 'زر' : 'رابط / زر';
        }
        if (tag === 'SVG' || tag === 'I') return 'أيقونة';
        return TAG_AR[tag] || 'عنصر';
      }

      function positionBox(box, el){
        if (!box || !el || !el.getBoundingClientRect) { if (box) box.style.display='none'; return; }
        var r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) { box.style.display='none'; return; }
        box.style.display = 'block';
        box.style.top = Math.max(0, r.top) + 'px';
        box.style.left = Math.max(0, r.left) + 'px';
        box.style.width = Math.max(12, r.width) + 'px';
        box.style.height = Math.max(12, r.height) + 'px';
      }

      function syncSelectionBox(){
        ensureOverlays();
        if (!selectedBox) return;
        if (!selectedEl && typeof selectedIdx === 'number') {
          selectedEl = document.querySelector('[data-ed-idx="' + selectedIdx + '"]');
        }
        if (selectedEl && document.body.contains(selectedEl)) {
          positionBox(selectedBox, selectedEl);
        } else {
          selectedBox.style.display = 'none';
        }
      }

      function applyPickModeState(){
        if (!document.body) return;
        ensureOverlays();
        if (pickMode) {
          document.body.setAttribute('data-ed-picking', '1');
        } else {
          document.body.removeAttribute('data-ed-picking');
          if (hoverBox) hoverBox.style.display = 'none';
          if (hoverBadge) hoverBadge.style.display = 'none';
        }
        syncSelectionBox();
      }

      function extractIconHint(el){
        if (!el) return '';
        var lucideSelf = el.getAttribute && el.getAttribute('data-lucide');
        if (lucideSelf) return lucideSelf;
        var lucideChild = el.querySelector ? el.querySelector('[data-lucide], svg[data-lucide]') : null;
        if (lucideChild) return lucideChild.getAttribute('data-lucide') || '';
        var faDataIcon = el.getAttribute && el.getAttribute('data-icon');
        if (faDataIcon) return 'fa-' + faDataIcon;
        var svgDataChild = el.querySelector ? el.querySelector('svg[data-icon]') : null;
        if (svgDataChild) return 'fa-' + (svgDataChild.getAttribute('data-icon') || '');
        var iChild = el.querySelector ? el.querySelector('i[class]') : null;
        if (iChild) return iChild.getAttribute('class') || '';
        var svgEl = (el.tagName === 'SVG') ? el : (el.querySelector ? el.querySelector('svg') : null);
        if (svgEl && typeof svgEl.className === 'object' && svgEl.className && svgEl.className.baseVal) {
          return svgEl.className.baseVal;
        }
        return '';
      }

      function describeHumanArabic(el, iconName, clickAttr){
        var tag = (el.tagName || '').toUpperCase();
        var txt = (el.textContent || '').replace(/\\s+/g,' ').trim();
        var aria = (el.getAttribute && (el.getAttribute('aria-label') || el.getAttribute('title'))) || '';
        var href = (el.getAttribute && el.getAttribute('href')) || '';
        var sig = (iconName + ' ' + clickAttr + ' ' + aria + ' ' + href).toLowerCase();

        if (tag === 'IMG') {
          var alt = (el.getAttribute && el.getAttribute('alt')) || '';
          return alt ? ('صورة: ' + alt) : 'صورة داخل التصميم';
        }
        if (/user-lock|lock|login|auth|admin/i.test(sig)) {
          return 'زر أيقونة القفل / تسجيل الدخول' + (txt ? (' (' + txt + ')') : '');
        }
        if (/fa-bars|menu|mobilemenu|hamburger/i.test(sig)) {
          return 'زر القائمة الجانبية (☰)';
        }
        if (/whatsapp|wa\\.me/i.test(sig)) {
          return 'زر واتساب للتواصل' + (txt ? (' (' + txt + ')') : '');
        }
        if (/scissors|cut/i.test(sig)) {
          return 'أيقونة المقص / شعار الصالون';
        }
        if (/moon|sun|theme|darkmode/i.test(sig)) {
          return 'زر تبديل المظهر (فاتح / داكن)';
        }
        if (/xmark|times|closemodal|close/i.test(sig) && !txt) {
          return 'زر الإغلاق (×)';
        }
        var isInteractive = (tag === 'BUTTON' || tag === 'A' || Boolean(clickAttr));
        if (isInteractive && /calendar|book|احجز|حجز/i.test(sig + ' ' + txt)) {
          return txt ? ('زر حجز: «' + txt.slice(0, 45) + '»') : 'زر حجز الموعد';
        }
        if (/phone|tel:/i.test(sig)) {
          return 'زر اتصال / هاتف' + (txt ? (' (' + txt + ')') : '');
        }
        if (txt) {
          return getLabel(el) + ': «' + txt.slice(0, 60) + '»';
        }
        if (aria) {
          return getLabel(el) + ': ' + aria;
        }
        return getLabel(el);
      }

      function rgbToHexSafe(rgbStr){
        if (!rgbStr || rgbStr === 'transparent' || rgbStr === 'rgba(0, 0, 0, 0)') return '';
        var m = String(rgbStr).match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/i);
        if (!m) return '';
        if (m[4] !== undefined && parseFloat(m[4]) === 0) return '';
        var toHex = function(n){ var h = Math.max(0, Math.min(255, parseInt(n, 10))).toString(16); return h.length === 1 ? '0' + h : h; };
        return '#' + toHex(m[1]) + toHex(m[2]) + toHex(m[3]);
      }

      function getLocationArabic(el){
        if (!el || !el.closest) return 'محتوى الصفحة';
        if (el.closest('header, nav')) return 'في الشريط العلوي';
        if (el.closest('footer')) return 'في أسفل الصفحة (التذييل)';
        if (el.closest('form')) return 'داخل نموذج';
        var sec = el.closest('section');
        if (sec) {
          var h = sec.querySelector('h1, h2, h3');
          if (h && h.textContent) return 'داخل قسم: ' + h.textContent.replace(/\\s+/g,' ').trim().slice(0, 35);
          return 'داخل أحد أقسام الصفحة';
        }
        return 'في الصفحة';
      }

      function emitSelectedElement(el){
        if (!el || el === document.body || el === document.documentElement) return;
        selectedEl = el;
        var rawIdx = el.getAttribute ? el.getAttribute('data-ed-idx') : null;
        selectedIdx = rawIdx !== null ? parseInt(rawIdx, 10) : null;
        syncSelectionBox();

        var clone = el.cloneNode(true);
        try {
          if (clone.removeAttribute) clone.removeAttribute('data-ed-idx');
          if (clone.querySelectorAll) {
            clone.querySelectorAll('[data-ed-idx]').forEach(function(n){ n.removeAttribute('data-ed-idx'); });
          }
        } catch(err){}

        var parent = el.parentElement;
        var hasParent = Boolean(parent && parent !== document.body && parent !== document.documentElement);
        var parentText = parent ? (parent.textContent || '').replace(/\\s+/g,' ').trim().slice(0, 120) : '';
        var iconName = extractIconHint(el);
        var clickAttr = (el.getAttribute && (
          el.getAttribute('@click') ||
          el.getAttribute('v-on:click') ||
          el.getAttribute('onclick') ||
          el.getAttribute('x-on:click')
        )) || '';
        var imgEl = el.tagName === 'IMG' ? el : (el.querySelector ? el.querySelector('img') : null);
        var clsStr = typeof el.className === 'string' ? el.className : (el.className && el.className.baseVal ? el.className.baseVal : '');
        var humanTitle = describeHumanArabic(el, String(iconName || ''), String(clickAttr || ''));
        var locationLabel = getLocationArabic(el);

        var cs = null;
        try { cs = window.getComputedStyle(el); } catch(err){}
        var computedFontSize = cs && cs.fontSize ? Math.round(parseFloat(cs.fontSize)) : undefined;
        var computedColor = cs && cs.color ? rgbToHexSafe(cs.color) : '';
        var computedBgColor = cs && cs.backgroundColor ? rgbToHexSafe(cs.backgroundColor) : '';

        window.parent.postMessage({
          type: '__editor_element_selected',
          element: {
            targetId: typeof selectedIdx === 'number' && !isNaN(selectedIdx) ? selectedIdx : null,
            hasParent: hasParent,
            tag: (el.tagName || '').toLowerCase(),
            label: getLabel(el),
            humanTitle: humanTitle,
            locationLabel: locationLabel,
            text: (el.textContent || '').replace(/\\s+/g,' ').trim().slice(0, 180),
            src: imgEl ? (imgEl.getAttribute('src') || '') : '',
            href: (el.getAttribute && el.getAttribute('href')) || '',
            icon: String(iconName || '').slice(0, 80),
            clickAttr: String(clickAttr || '').slice(0, 120),
            className: String(clsStr || '').slice(0, 180),
            computedFontSize: isFinite(computedFontSize) ? computedFontSize : undefined,
            computedColor: computedColor || undefined,
            computedBgColor: computedBgColor || undefined,
            outerHtmlSnippet: (clone.outerHTML || '').slice(0, 480),
            parentContext: parentText
          }
        }, '*');
      }

      document.addEventListener('pointermove', function(e){
        if (!pickMode) return;
        ensureOverlays();
        var el = resolveEditableTarget(e.target, e.clientX, e.clientY);
        if (!el) {
          if (hoverBox) hoverBox.style.display = 'none';
          if (hoverBadge) hoverBadge.style.display = 'none';
          hoverEl = null;
          return;
        }
        if (hoverEl !== el) {
          hoverEl = el;
          positionBox(hoverBox, el);
          var ic = extractIconHint(el);
          var clk = (el.getAttribute && (el.getAttribute('@click') || el.getAttribute('onclick'))) || '';
          var human = describeHumanArabic(el, String(ic || ''), String(clk || ''));
          var r = el.getBoundingClientRect();
          if (hoverBadge) {
            hoverBadge.textContent = human;
            hoverBadge.style.display = 'block';
            hoverBadge.style.top = Math.max(4, r.top > 30 ? r.top - 26 : r.bottom + 4) + 'px';
            hoverBadge.style.left = Math.min(window.innerWidth - 240, Math.max(4, r.left)) + 'px';
          }
        }
      }, true);

      document.addEventListener('click', function(e){
        if (!pickMode) return;
        var el = resolveEditableTarget(e.target, e.clientX, e.clientY);
        if (!el) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        emitSelectedElement(el);
      }, true);

      window.addEventListener('scroll', syncSelectionBox, true);
      window.addEventListener('resize', syncSelectionBox, true);
      window.addEventListener('message', function(ev){
        if (ev.source !== window.parent) return;
        var d = ev && ev.data;
        if (!d || typeof d !== 'object') return;
        if (d.type === '__editor_sync_picker') {
          pickMode = Boolean(d.pickMode);
          if (d.selectedTargetId === null) {
            selectedIdx = null;
            selectedEl = null;
          } else if (typeof d.selectedTargetId === 'number') {
            selectedIdx = d.selectedTargetId;
            selectedEl = document.querySelector('[data-ed-idx="' + selectedIdx + '"]');
          }
          applyPickModeState();
        }
        if (d.type === '__editor_select_parent' && selectedEl && selectedEl.parentElement) {
          var p = selectedEl.parentElement;
          if (p !== document.body && p !== document.documentElement) {
            emitSelectedElement(p);
          }
        }
      });

      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', applyPickModeState);
      } else {
        applyPickModeState();
      }
    })();`;
    doc.body.appendChild(pickerScript);

    return `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
  } catch {
    return normalized;
  }
}

function describeElementShort(el: Element, idx: number): string {
  const tag = el.tagName.toLowerCase();
  const idAttr = el.id ? ` id="${el.id}"` : '';
  const aria = el.getAttribute('aria-label') || el.getAttribute('title') || '';
  const clickAttr =
    el.getAttribute('@click') ||
    el.getAttribute('v-on:click') ||
    el.getAttribute('onclick') ||
    el.getAttribute('x-on:click') ||
    '';
  const hrefAttr = el.getAttribute('href') || '';
  const lucide =
    el.getAttribute('data-lucide') ||
    el.querySelector('[data-lucide]')?.getAttribute('data-lucide') ||
    '';
  const iconClass =
    el.querySelector('i[class*="fa-"], i[class*="ri-"], i[class*="bi-"]')?.getAttribute('class') ||
    '';
  const hasSvg = !lucide && !iconClass && Boolean(el.querySelector('svg'));

  const directText = (el.textContent || '').replace(/\s+/g, ' ').trim();
  const shortText = directText.slice(0, 75);

  const parts: string[] = [`[#${idx}] <${tag}${idAttr}>`];
  if (tag === 'img') {
    const src = (el.getAttribute('src') || '').slice(0, 80);
    const alt = (el.getAttribute('alt') || '').slice(0, 40);
    parts.push(`src="${src}"`);
    if (alt) parts.push(`alt="${alt}"`);
    return parts.join(' ');
  }
  if (hrefAttr) parts.push(`href="${hrefAttr.slice(0, 60)}"`);
  if (clickAttr) parts.push(`click="${clickAttr.slice(0, 50)}"`);
  if (aria) parts.push(`label="${aria.slice(0, 40)}"`);
  if (lucide) parts.push(`icon="${lucide}"`);
  else if (iconClass) parts.push(`iconClass="${iconClass.slice(0, 40)}"`);
  else if (hasSvg && shortText.length < 25) parts.push('hasIconSVG');
  if (shortText) parts.push(`text="${shortText}"`);
  else if (tag === 'button' || tag === 'a') parts.push('(icon-only)');

  return parts.join(' ');
}

/**
 * Builds a concise indexed DOM outline (~4-6KB) of custom HTML so server-side AI
 * identifies exact target elements in ~1-2 seconds without regenerating full HTML.
 */
export function buildCompactDomOutline(rawHtml: string): string {
  if (!rawHtml || !rawHtml.trim() || typeof DOMParser === 'undefined') return '';
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, 'text/html');
    const elements = getIndexableElements(doc);
    const lines: string[] = [];
    let totalChars = 0;

    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      const tag = el.tagName.toLowerCase();
      const inHeader = Boolean(el.closest('header, nav'));
      const isKey =
        tag === 'header' ||
        tag === 'nav' ||
        tag === 'section' ||
        tag === 'footer' ||
        tag === 'form' ||
        tag === 'h1' ||
        tag === 'h2' ||
        tag === 'h3' ||
        tag === 'button' ||
        tag === 'a' ||
        tag === 'img' ||
        Boolean(el.id) ||
        inHeader;

      if (!isKey) {
        const txtLen = (el.textContent || '').trim().length;
        if (tag === 'p' && txtLen > 8 && txtLen < 220) {
          // include concise paragraphs
        } else {
          continue;
        }
      }

      const line = describeElementShort(el, i);
      if (totalChars + line.length > 6200) break;
      lines.push(line);
      totalChars += line.length + 1;
    }

    return lines.join('\n');
  } catch {
    return '';
  }
}

/**
 * Applies structured DOM operations returned by the fast AI editor (or instant
 * click-to-edit studio actions) directly onto custom HTML, preserving Vue/Alpine
 * bindings, <script> blocks, and CSS intact.
 */
export function applyDomEditOperations(
  rawHtml: string,
  ops: DomEditOperation[]
): { html: string; appliedCount: number } {
  if (!Array.isArray(ops) || ops.length === 0) {
    return { html: rawHtml, appliedCount: 0 };
  }

  const fullDocOp = ops.find((o) => o.action === 'replace_full_html' && o.html?.trim());
  if (fullDocOp?.html && (!rawHtml || rawHtml.trim().length < 20)) {
    return { html: fullDocOp.html.trim(), appliedCount: 1 };
  }

  if (!rawHtml || !rawHtml.trim() || typeof DOMParser === 'undefined') {
    if (fullDocOp?.html) return { html: fullDocOp.html.trim(), appliedCount: 1 };
    return { html: rawHtml, appliedCount: 0 };
  }

  try {
    const wasFullDoc = /<!doctype\s+html/i.test(rawHtml) || /<html[\s>]/i.test(rawHtml);
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, 'text/html');
    const snapshot = getIndexableElements(doc);
    let appliedCount = 0;

    const GENERIC_ICON_TOKENS = new Set([
      'fa', 'fas', 'far', 'fal', 'fat', 'fad', 'fab', 'fa-solid', 'fa-regular',
      'fa-light', 'fa-thin', 'fa-duotone', 'fa-brands', 'fa-fw', 'fa-lg', 'fa-xl',
      'fa-sm', 'fa-xs', 'fa-2x', 'fa-3x', 'lucide', 'text-lg', 'text-xl', 'text-sm',
      'w-4', 'w-5', 'w-6', 'h-4', 'h-5', 'h-6'
    ]);

    const extractSpecificIconTokens = (iconStr: string): string[] =>
      iconStr
        .split(/\s+/)
        .map((w) => w.trim().toLowerCase())
        .filter((w) => w.length > 2 && !GENERIC_ICON_TOKENS.has(w));

    const elementMatchesHintStrictly = (el: Element, hint?: ElementMatchHint): boolean => {
      if (!hint) return true;
      if (hint.tag && el.tagName.toLowerCase() !== hint.tag.toLowerCase()) return false;
      if (hint.clickAttr && hint.clickAttr.trim()) {
        const elClick =
          el.getAttribute('@click') ||
          el.getAttribute('v-on:click') ||
          el.getAttribute('onclick') ||
          el.getAttribute('x-on:click') ||
          '';
        if (elClick && elClick.trim() !== hint.clickAttr.trim()) return false;
      }
      const specIcons = extractSpecificIconTokens(hint.icon || '');
      if (specIcons.length > 0) {
        const inner = (el.innerHTML || '').toLowerCase();
        if (!specIcons.some((tok) => inner.includes(tok))) return false;
      }
      const elText = (el.textContent || '').replace(/\s+/g, ' ').trim();
      const hasTemplateBinding = /\{\{[\s\S]*?\}\}/.test(elText);
      if (hint.text && hint.text.trim().length > 2) {
        if (!hasTemplateBinding && !elText.includes(hint.text.trim().slice(0, 24))) return false;
      } else if (hint.text === '' && (hint.tag === 'button' || hint.tag === 'a') && elText.length > 6 && !hasTemplateBinding) {
        return false;
      }
      return true;
    };

    const findElementByHint = (hint?: ElementMatchHint): Element | null => {
      if (!hint) return null;
      const roots: Array<ParentNode> = [doc.body];
      doc.querySelectorAll('template').forEach((tpl) => {
        if (tpl.content) roots.push(tpl.content);
      });

      const targetTag = (hint.tag || '').toLowerCase();
      const targetText = (hint.text || '').replace(/\s+/g, ' ').trim();
      const specificIcons = extractSpecificIconTokens(hint.icon || '');
      const targetClick = (hint.clickAttr || '').trim();
      const targetHref = (hint.href || '').trim();
      const targetSrc = (hint.src || '').trim();
      const targetClasses = (hint.className || '')
        .split(/\s+/)
        .map((c) => c.trim())
        .filter((c) => c && !c.startsWith('lucide') && !c.startsWith('fa'));

      let bestEl: Element | null = null;
      let bestScore = 0;

      for (const root of roots) {
        const queryTag = targetTag || 'button, a, img, h1, h2, h3, h4, p, span, div';
        const candidates = Array.from(root.querySelectorAll(queryTag));
        for (const el of candidates) {
          let score = 0;
          const elText = (el.textContent || '').replace(/\s+/g, ' ').trim();
          const innerLower = (el.innerHTML || '').toLowerCase();

          // Strongest signal: exact @click / onclick handler
          if (targetClick) {
            const elClick =
              el.getAttribute('@click') ||
              el.getAttribute('v-on:click') ||
              el.getAttribute('onclick') ||
              el.getAttribute('x-on:click') ||
              '';
            if (elClick === targetClick) score += 14;
            else if (elClick && elClick !== targetClick) score -= 8;
          }

          // Strongest signal for icon buttons: specific icon name (e.g. fa-user-lock vs fa-bars)
          if (specificIcons.length > 0) {
            const matchedIcons = specificIcons.filter((tok) => innerLower.includes(tok));
            if (matchedIcons.length > 0) {
              score += 12 * matchedIcons.length;
            } else {
              // Explicitly penalize elements with a DIFFERENT icon so we never delete fa-bars instead of fa-user-lock!
              score -= 15;
            }
          }

          if (targetText) {
            if (elText === targetText) score += 10;
            else if (targetText.length > 3 && elText.includes(targetText)) score += 5;
            else score -= 6;
          } else if (elText.length > 6) {
            // Selected element had no text (icon-only), penalize text buttons like "احجز موعدك الملكي"
            score -= 8;
          }

          if (targetHref && el.getAttribute('href') === targetHref) score += 6;
          if (targetSrc && el.getAttribute('src') === targetSrc) score += 10;

          if (targetClasses.length > 0 && typeof el.className === 'string') {
            const elClasses = new Set(el.className.split(/\s+/));
            let matched = 0;
            targetClasses.forEach((c) => {
              if (elClasses.has(c)) matched++;
            });
            if (matched >= 2) score += Math.min(3, matched);
          }

          if (score > bestScore && score >= 5) {
            bestScore = score;
            bestEl = el;
          }
        }
      }

      return bestEl;
    };

    const resolveTarget = (op: DomEditOperation): Element | null => {
      if (typeof op.targetId === 'number' && snapshot[op.targetId]) {
        const candidate = snapshot[op.targetId];
        if (!op.matchHint || elementMatchesHintStrictly(candidate, op.matchHint)) {
          return candidate;
        }
      }
      if (op.selector) {
        try {
          const found = doc.body.querySelector(op.selector);
          if (found && (!op.matchHint || elementMatchesHintStrictly(found, op.matchHint))) {
            return found;
          }
        } catch {
          // fall through to matchHint
        }
      }
      if (op.matchHint) {
        return findElementByHint(op.matchHint);
      }
      return null;
    };

    const isSafeAttrUrl = (rawVal: string, allowRasterDataImage: boolean): boolean => {
      const cleaned = rawVal.replace(/[\u0000-\u0020]+/g, '').trim().toLowerCase();
      if (!cleaned) return false;
      if (cleaned.startsWith('javascript:') || cleaned.startsWith('vbscript:')) return false;
      if (cleaned.startsWith('data:')) {
        if (!allowRasterDataImage) return false;
        return /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,/i.test(rawVal.trim());
      }
      return true;
    };

    const sanitizeAiHtmlFragment = (rawFragment: string): string => {
      const tmpDoc = new DOMParser().parseFromString(`<body>${rawFragment}</body>`, 'text/html');
      tmpDoc.querySelectorAll('script, iframe, object, embed, base, meta[http-equiv="refresh" i]').forEach((el) => el.remove());
      tmpDoc.querySelectorAll('*').forEach((el) => {
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          if (name.startsWith('on') || name === 'srcdoc' || name === 'formaction') {
            el.removeAttribute(attr.name);
            continue;
          }
          if (name === 'href' || name === 'src' || name === 'xlink:href' || name === 'action') {
            if (!isSafeAttrUrl(attr.value, name === 'src')) {
              el.removeAttribute(attr.name);
            }
          }
        }
      });
      return tmpDoc.body.innerHTML.trim();
    };

    for (const op of ops) {
      if (op.action === 'replace_full_html' && op.html?.trim()) {
        return { html: op.html.trim(), appliedCount: 1 };
      }

      const target = resolveTarget(op);

      if (op.action === 'remove') {
        if (target && target !== doc.body && target !== doc.documentElement) {
          target.remove();
          appliedCount++;
        }
        continue;
      }

      if (op.action === 'set_text' && target && typeof op.value === 'string') {
        const cleanVal = op.value.trim();
        const textNode = Array.from(target.childNodes).find(
          (n) => n.nodeType === Node.TEXT_NODE && (n.nodeValue || '').trim().length > 0
        );
        if (textNode) {
          textNode.nodeValue = cleanVal;
        } else if (!target.querySelector('svg, i')) {
          target.textContent = cleanVal;
        } else {
          const span = target.querySelector('span');
          if (span) span.textContent = cleanVal;
          else target.appendChild(doc.createTextNode(` ${cleanVal}`));
        }
        appliedCount++;
        continue;
      }

      if (op.action === 'set_image' && typeof op.value === 'string') {
        const safeSrc = op.value.trim();
        if (!isSafeAttrUrl(safeSrc, true)) continue;
        if (target?.tagName === 'IMG') {
          target.setAttribute('src', safeSrc);
          appliedCount++;
        } else if (target) {
          const nestedImg = target.querySelector('img');
          if (nestedImg) {
            nestedImg.setAttribute('src', safeSrc);
          } else {
            const img = doc.createElement('img');
            img.setAttribute('src', safeSrc);
            img.setAttribute('alt', 'صورة مضافة');
            img.setAttribute('class', 'w-full h-56 object-cover rounded-xl my-3');
            target.prepend(img);
          }
          appliedCount++;
        }
        continue;
      }

      if (op.action === 'set_attr' && target && op.attrName && typeof op.value === 'string') {
        const attr = op.attrName.toLowerCase();
        if (attr.startsWith('on') || attr === 'srcdoc' || attr === 'formaction') continue;
        if (
          (attr === 'href' || attr === 'src' || attr === 'xlink:href' || attr === 'action') &&
          !isSafeAttrUrl(op.value, attr === 'src')
        ) {
          continue;
        }
        target.setAttribute(op.attrName, op.value);
        appliedCount++;
        continue;
      }

      if (op.action === 'set_style' && target && typeof op.value === 'string') {
        const rawVal = op.value.trim();
        if (rawVal === '__reset__') {
          target.removeAttribute('style');
          appliedCount++;
          continue;
        }
        const styleMap = new Map<string, string>();
        const parseDecls = (cssText: string) => {
          cssText.split(';').forEach((decl) => {
            const idx = decl.indexOf(':');
            if (idx <= 0) return;
            const prop = decl.slice(0, idx).trim().toLowerCase();
            const val = decl.slice(idx + 1).trim();
            if (!prop) return;
            if (!val || val === '__unset__') {
              styleMap.delete(prop);
            } else {
              styleMap.set(prop, val);
            }
          });
        };
        parseDecls(target.getAttribute('style') || '');
        parseDecls(rawVal);
        const merged = Array.from(styleMap.entries())
          .map(([k, v]) => `${k}: ${v}`)
          .join('; ');
        if (merged) target.setAttribute('style', `${merged};`);
        else target.removeAttribute('style');
        appliedCount++;
        continue;
      }

      if (op.action === 'replace_html' && target && op.html?.trim()) {
        const cleanFrag = sanitizeAiHtmlFragment(op.html.trim());
        if (!cleanFrag) continue;
        target.outerHTML = cleanFrag;
        appliedCount++;
        continue;
      }

      if (op.action === 'insert_html' && op.html?.trim()) {
        const cleanFrag = sanitizeAiHtmlFragment(op.html.trim());
        if (!cleanFrag) continue;
        const container = target || doc.body;
        const pos = op.position || (target ? 'afterend' : 'beforeend');
        container.insertAdjacentHTML(pos, cleanFrag);
        appliedCount++;
      }
    }

    if (appliedCount === 0) return { html: rawHtml, appliedCount: 0 };

    doc.getElementById('__preview_clean_scroll')?.remove();
    doc.getElementById('__live_picker_style')?.remove();
    doc.getElementById('__live_picker_script')?.remove();
    const out = wasFullDoc ? `<!DOCTYPE html>\n${doc.documentElement.outerHTML}` : doc.body.innerHTML.trim();
    return { html: out, appliedCount };
  } catch {
    return { html: rawHtml, appliedCount: 0 };
  }
}
