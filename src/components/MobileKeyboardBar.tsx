import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Check } from 'lucide-react';

function isNavigableField(el: Element): el is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement {
  if (
    !(el instanceof HTMLInputElement) &&
    !(el instanceof HTMLTextAreaElement) &&
    !(el instanceof HTMLSelectElement)
  ) {
    return false;
  }
  if (el.disabled || el.getAttribute('aria-hidden') === 'true') return false;
  if (el instanceof HTMLInputElement) {
    const type = (el.type || 'text').toLowerCase();
    if (['hidden', 'checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'color', 'range'].includes(type)) {
      return false;
    }
    if (el.readOnly) return false;
  }
  if (el instanceof HTMLTextAreaElement && el.readOnly) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden') return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function getFieldsInScope(activeEl: HTMLElement): Array<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement> {
  const scope =
    activeEl.closest('form, [role="dialog"]') || document.body;
  return Array.from(scope.querySelectorAll('input, textarea, select')).filter(isNavigableField);
}

function applySmartInputHints(el: HTMLElement): void {
  if (!(el instanceof HTMLInputElement)) return;
  const type = (el.type || 'text').toLowerCase();
  if (!el.getAttribute('inputmode')) {
    if (type === 'tel') el.setAttribute('inputmode', 'tel');
    else if (type === 'email') el.setAttribute('inputmode', 'email');
    else if (type === 'url') el.setAttribute('inputmode', 'url');
    else if (type === 'number') el.setAttribute('inputmode', 'decimal');
    else if (type === 'search') el.setAttribute('inputmode', 'search');
  }
  if (!el.getAttribute('enterkeyhint')) {
    if (type === 'search') el.setAttribute('enterkeyhint', 'search');
    else el.setAttribute('enterkeyhint', 'next');
  }
}

function resolveKeyboardLang(): 'ar' | 'tr' | 'en' {
  if (typeof document !== 'undefined') {
    const docLang = (document.documentElement.lang || '').toLowerCase();
    if (docLang.startsWith('tr')) return 'tr';
    if (docLang.startsWith('en')) return 'en';
    if (docLang.startsWith('ar')) return 'ar';
  }
  try {
    const saved = localStorage.getItem('sp_platform_lang');
    if (saved === 'tr' || saved === 'en' || saved === 'ar') return saved;
  } catch {
    // ignore storage errors
  }
  return 'ar';
}

/**
 * Mobile virtual keyboard accessory bar (md:hidden):
 * - Appears ONLY on small screens when a text/number/select field is focused AND the virtual keyboard is genuinely open (keyboardHeight > 90).
 * - Provides Previous / Next / Done navigation and a Latin-digit field counter (e.g. 2 / 5).
 * - Automatically adds non-destructive inputMode & enterKeyHint hints to focused inputs.
 */
export const MobileKeyboardBar: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [bottomOffset, setBottomOffset] = useState(0);
  const [index, setIndex] = useState(0);
  const [total, setTotal] = useState(0);
  const [lang, setLang] = useState<'ar' | 'tr' | 'en'>(() =>
    typeof window !== 'undefined' ? resolveKeyboardLang() : 'ar'
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const isSmallScreen = () => window.innerWidth < 768;

    const sync = () => {
      setLang(resolveKeyboardLang());
      if (!isSmallScreen()) {
        setVisible(false);
        return;
      }
      const active = document.activeElement;
      if (!(active instanceof HTMLElement) || !isNavigableField(active)) {
        setVisible(false);
        return;
      }

      applySmartInputHints(active);
      const fields = getFieldsInScope(active);
      const idx = fields.indexOf(active);
      setIndex(idx >= 0 ? idx : 0);
      setTotal(fields.length);

      const vv = window.visualViewport;
      if (vv) {
        const keyboardHeight = Math.max(0, window.innerHeight - (vv.height + vv.offsetTop));
        // Show only when virtual keyboard is genuinely open
        const shouldShow = keyboardHeight > 90;
        setBottomOffset(keyboardHeight);
        setVisible(shouldShow && fields.length > 0);
      } else {
        setBottomOffset(0);
        setVisible(false);
      }
    };

    const onFocusIn = (e: FocusEvent) => {
      if (e.target instanceof HTMLElement && isNavigableField(e.target)) {
        applySmartInputHints(e.target);
        window.setTimeout(sync, 60);
      }
    };

    const onFocusOut = () => {
      window.setTimeout(sync, 120);
    };

    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    window.addEventListener('resize', sync);
    const vv = window.visualViewport;
    vv?.addEventListener('resize', sync);
    vv?.addEventListener('scroll', sync);

    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      window.removeEventListener('resize', sync);
      vv?.removeEventListener('resize', sync);
      vv?.removeEventListener('scroll', sync);
    };
  }, []);

  if (!visible) return null;

  const isLTR = lang === 'tr' || lang === 'en';
  const kText = (ar: string, tr: string, en: string) =>
    lang === 'tr' ? tr : lang === 'en' ? en : ar;

  const moveFocus = (delta: -1 | 1) => {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement)) return;
    const fields = getFieldsInScope(active);
    const currentIdx = fields.indexOf(active as HTMLInputElement);
    const target = fields[currentIdx + delta];
    if (target) {
      target.focus({ preventScroll: false });
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleDone = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setVisible(false);
  };

  return (
    <div
      dir={isLTR ? 'ltr' : 'rtl'}
      role="toolbar"
      aria-label={kText('أدوات التنقل بين حقول النموذج', 'Form alanları arasında gezinme', 'Form field navigation')}
      style={{ bottom: `${bottomOffset}px`, zIndex: 10002 }}
      className="no-print md:hidden fixed inset-x-0 bg-[#1e2268]/95 backdrop-blur-md text-white border-t border-white/15 px-3 py-2 flex items-center justify-between gap-2 shadow-[0_-8px_24px_rgba(15,23,42,0.35)] pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => moveFocus(-1)}
          disabled={index <= 0}
          aria-label={kText('الحقل السابق', 'Önceki alan', 'Previous field')}
          className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <ChevronUp className="w-3.5 h-3.5" />
          <span>{kText('السابق', 'Önceki', 'Prev')}</span>
        </button>
        <button
          type="button"
          onClick={() => moveFocus(1)}
          disabled={index >= total - 1}
          aria-label={kText('الحقل التالي', 'Sonraki alan', 'Next field')}
          className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <ChevronDown className="w-3.5 h-3.5" />
          <span>{kText('التالي', 'Sonraki', 'Next')}</span>
        </button>
      </div>

      <span className="font-mono-num text-[11px] font-bold text-white/80" dir="ltr">
        {index + 1} / {total}
      </span>

      <button
        type="button"
        onClick={handleDone}
        className="px-3.5 py-1.5 rounded-lg bg-[#f15a29] hover:bg-[#e0481e] text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
      >
        <Check className="w-3.5 h-3.5" />
        <span>{kText('تم', 'Bitti', 'Done')}</span>
      </button>
    </div>
  );
};
