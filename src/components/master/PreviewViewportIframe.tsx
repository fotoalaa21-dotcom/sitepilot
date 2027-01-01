import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { SelectedLiveElement } from '../../utils/htmlDesignUtils';

interface PreviewViewportIframeProps {
  title: string;
  className?: string;
  pickMode?: boolean;
  onSelectElement?: (el: SelectedLiveElement) => void;
  children: React.ReactNode;
}

const TAG_AR: Record<string, string> = {
  H1: 'عنوان رئيسي',
  H2: 'عنوان فرعي',
  H3: 'عنوان قسم',
  H4: 'عنوان صغير',
  P: 'فقرة نصية',
  A: 'رابط / زر',
  BUTTON: 'زر',
  IMG: 'صورة',
  HEADER: 'الشريط العلوي',
  NAV: 'شريط القائمة',
  SECTION: 'قسم',
  FOOTER: 'التذييل',
  SPAN: 'نص',
  DIV: 'بطاقة / عنصر',
  FORM: 'نموذج',
};

/**
 * Renders React storefront previews inside an isolated same-origin iframe so
 * Tailwind responsive breakpoints (sm/md/lg), sticky headers, and fixed CTAs
 * evaluate against the true simulated device width (e.g. 375px phone) instead
 * of the outer desktop browser window.
 */
export const PreviewViewportIframe: React.FC<PreviewViewportIframeProps> = ({
  title,
  className = 'w-full h-full border-0 block',
  pickMode = false,
  onSelectElement,
  children,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const onSelectRef = useRef(onSelectElement);
  onSelectRef.current = onSelectElement;

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    const setupIframeDoc = () => {
      const doc = iframe.contentDocument;
      if (!doc) return;

      const baseOrigin =
        typeof window !== 'undefined' && window.location?.origin
          ? `${window.location.origin.replace(/["<>]/g, '')}/`
          : '/';
      doc.open();
      doc.write(
        `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><base href="${baseOrigin}" /></head><body class="font-['Cairo',sans-serif] antialiased m-0 p-0"></body></html>`
      );
      doc.close();

      // Copy loaded stylesheets & Vite/Tailwind style tags from parent head
      const headNodes = document.head.querySelectorAll('link[rel="stylesheet"], style');
      headNodes.forEach((node) => {
        try {
          doc.head.appendChild(node.cloneNode(true));
        } catch {
          // ignore cross-origin restrictions
        }
      });

      // Keep phone preview scrollbars clean and sleek
      const cleanStyle = doc.createElement('style');
      cleanStyle.textContent = `
        html, body {
          margin: 0;
          padding: 0;
          overflow-x: hidden;
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        html::-webkit-scrollbar, body::-webkit-scrollbar {
          display: none;
          width: 0;
          height: 0;
        }
        body[data-ed-picking="1"], body[data-ed-picking="1"] * {
          cursor: crosshair !important;
        }
      `;
      doc.head.appendChild(cleanStyle);

      setMountNode(doc.body);
    };

    setupIframeDoc();

    return () => {
      setMountNode(null);
    };
  }, []);

  useEffect(() => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc || !doc.body) return;

    if (!pickMode) {
      doc.body.removeAttribute('data-ed-picking');
      doc.getElementById('__std_hover_box')?.remove();
      doc.getElementById('__std_hover_badge')?.remove();
      return;
    }

    doc.body.setAttribute('data-ed-picking', '1');

    const hoverBox = doc.createElement('div');
    hoverBox.id = '__std_hover_box';
    hoverBox.style.cssText =
      'position:fixed;pointer-events:none;z-index:2147483646;border:2px dashed #f59e0b;background:rgba(245,158,11,0.13);border-radius:6px;display:none;transition:all 60ms ease-out;';
    doc.body.appendChild(hoverBox);

    const hoverBadge = doc.createElement('div');
    hoverBadge.id = '__std_hover_badge';
    hoverBadge.style.cssText =
      'position:fixed;pointer-events:none;z-index:2147483647;background:#0f172a;color:#fbbf24;border:1px solid rgba(245,158,11,0.65);font-family:Cairo,system-ui,sans-serif;font-size:11px;font-weight:800;padding:3px 8px;border-radius:6px;max-width:250px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:none;direction:rtl;';
    doc.body.appendChild(hoverBadge);

    const resolveTarget = (raw: EventTarget | null, clientX?: number, clientY?: number): Element | null => {
      if (!raw || !(raw as Node).nodeType || (raw as Node).nodeType !== 1) return null;
      let el = raw as Element;
      if (
        el.id === '__std_hover_box' ||
        el.id === '__std_hover_badge' ||
        el === doc.body ||
        el === doc.documentElement
      ) {
        return null;
      }
      const svg = el.closest('svg');
      if (svg) {
        const owner = svg.closest('button, a, label');
        if (owner && doc.body.contains(owner)) return owner;
        return svg.parentElement && svg.parentElement.children.length === 1 ? svg.parentElement : svg;
      }
      const tag = el.tagName.toUpperCase();
      if (['I', 'PATH', 'STRONG', 'EM', 'B', 'SMALL', 'SPAN'].includes(tag)) {
        const owner = el.closest('button, a, h1, h2, h3, h4, h5, h6, p, li, label');
        if (owner && doc.body.contains(owner)) return owner;
      }
      if (['BUTTON', 'A', 'IMG', 'H1', 'H2', 'H3', 'H4', 'P', 'LI'].includes(tag)) {
        return el;
      }
      if ((tag === 'DIV' || tag === 'NAV' || tag === 'HEADER') && typeof clientX === 'number' && typeof clientY === 'number') {
        const children = Array.from(el.querySelectorAll('button, a, img, h1, h2, h3, h4, p')).slice(0, 40);
        let best: Element | null = null;
        let bestDist = 11;
        for (const ch of children) {
          const r = ch.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          const dx = Math.max(r.left - clientX, 0, clientX - r.right);
          const dy = Math.max(r.top - clientY, 0, clientY - r.bottom);
          const dist = Math.hypot(dx, dy);
          if (dist < bestDist) {
            bestDist = dist;
            best = ch;
          }
        }
        if (best) return best;
      }
      return el;
    };

    const describeStandardHumanArabic = (el: Element): string => {
      const tag = el.tagName.toUpperCase();
      const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      const aria = el.getAttribute('aria-label') || el.getAttribute('title') || '';
      const href = el.getAttribute('href') || '';
      if (tag === 'IMG') {
        const alt = el.getAttribute('alt') || '';
        return alt ? `صورة: ${alt}` : 'صورة داخل التصميم';
      }
      const lbl = TAG_AR[tag] || 'عنصر';
      if (txt) return `${lbl}: «${txt.slice(0, 50)}»`;
      if (aria) return `${lbl}: ${aria}`;
      if (/wa\.me|whatsapp/i.test(href)) return 'زر واتساب للتواصل';
      if (!txt && (tag === 'BUTTON' || tag === 'A') && el.querySelector('svg, i')) {
        return 'زر أيقونة';
      }
      return lbl;
    };

    const getStandardLocationArabic = (el: Element): string => {
      if (el.closest('header, nav')) return 'في الشريط العلوي';
      if (el.closest('footer')) return 'في أسفل الصفحة (التذييل)';
      if (el.closest('form')) return 'داخل نموذج الحجز';
      const sec = el.closest('section');
      if (sec) {
        const h = sec.querySelector('h1, h2, h3');
        if (h?.textContent) return `داخل قسم: ${h.textContent.replace(/\s+/g, ' ').trim().slice(0, 35)}`;
        return 'داخل أحد أقسام الصفحة';
      }
      return 'في الصفحة';
    };

    const handleMove = (e: PointerEvent) => {
      const el = resolveTarget(e.target, e.clientX, e.clientY);
      if (!el) {
        hoverBox.style.display = 'none';
        hoverBadge.style.display = 'none';
        return;
      }
      const r = el.getBoundingClientRect();
      hoverBox.style.display = 'block';
      hoverBox.style.top = `${Math.max(0, r.top)}px`;
      hoverBox.style.left = `${Math.max(0, r.left)}px`;
      hoverBox.style.width = `${Math.max(12, r.width)}px`;
      hoverBox.style.height = `${Math.max(12, r.height)}px`;

      hoverBadge.textContent = describeStandardHumanArabic(el);
      hoverBadge.style.display = 'block';
      hoverBadge.style.top = `${Math.max(4, r.top > 30 ? r.top - 26 : r.bottom + 4)}px`;
      hoverBadge.style.left = `${Math.min((doc.defaultView?.innerWidth || 800) - 220, Math.max(4, r.left))}px`;
    };

    const handleClick = (e: MouseEvent) => {
      const el = resolveTarget(e.target, e.clientX, e.clientY);
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      const rgbToHex = (rgbStr: string): string | undefined => {
        if (!rgbStr || rgbStr === 'transparent' || rgbStr === 'rgba(0, 0, 0, 0)') return undefined;
        const m = rgbStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
        if (!m) return undefined;
        if (m[4] !== undefined && parseFloat(m[4]) === 0) return undefined;
        const toHex = (n: string) => Math.max(0, Math.min(255, parseInt(n, 10))).toString(16).padStart(2, '0');
        return `#${toHex(m[1])}${toHex(m[2])}${toHex(m[3])}`;
      };

      const imgEl = el.tagName === 'IMG' ? el : el.querySelector('img');
      const parentText = (el.parentElement?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120);
      const clickAttr = el.getAttribute('onclick') || '';
      let computedFontSize: number | undefined;
      let computedColor: string | undefined;
      let computedBgColor: string | undefined;
      try {
        const cs = doc.defaultView?.getComputedStyle(el);
        if (cs) {
          const fs = Math.round(parseFloat(cs.fontSize));
          if (Number.isFinite(fs)) computedFontSize = fs;
          computedColor = rgbToHex(cs.color);
          computedBgColor = rgbToHex(cs.backgroundColor);
        }
      } catch {
        // ignore style read errors
      }
      onSelectRef.current?.({
        targetId: null,
        hasParent: Boolean(el.parentElement && el.parentElement !== doc.body && el.parentElement !== doc.documentElement),
        tag: el.tagName.toLowerCase(),
        label: TAG_AR[el.tagName.toUpperCase()] || 'عنصر',
        humanTitle: describeStandardHumanArabic(el),
        locationLabel: getStandardLocationArabic(el),
        text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 180),
        src: imgEl?.getAttribute('src') || '',
        href: el.getAttribute('href') || '',
        clickAttr,
        className: typeof el.className === 'string' ? el.className.slice(0, 180) : '',
        computedFontSize,
        computedColor,
        computedBgColor,
        outerHtmlSnippet: (el.outerHTML || '').slice(0, 400),
        parentContext: parentText,
      });
    };

    doc.addEventListener('pointermove', handleMove, true);
    doc.addEventListener('click', handleClick, true);

    return () => {
      doc.removeEventListener('pointermove', handleMove, true);
      doc.removeEventListener('click', handleClick, true);
      doc.body.removeAttribute('data-ed-picking');
      hoverBox.remove();
      hoverBadge.remove();
    };
  }, [pickMode, mountNode]);

  return (
    <>
      <iframe ref={iframeRef} title={title} className={className} />
      {mountNode && createPortal(children, mountNode)}
    </>
  );
};
