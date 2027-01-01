import React, { useEffect, useRef, useState } from 'react';
import { AppLanguage } from '../types';
import { Check, ChevronDown, Globe } from 'lucide-react';

interface LanguageDropdownProps {
  value: AppLanguage;
  onChange: (lang: AppLanguage) => void;
  languages?: AppLanguage[];
  variant?: 'dark' | 'light' | 'glass';
  ariaLabel?: string;
}

const LANG_META: Record<AppLanguage, { code: string; label: string }> = {
  ar: { code: 'AR', label: 'العربية' },
  tr: { code: 'TR', label: 'Türkçe' },
  en: { code: 'EN', label: 'English' },
};

export const LanguageDropdown: React.FC<LanguageDropdownProps> = ({
  value,
  onChange,
  languages = ['ar', 'tr', 'en'],
  variant = 'dark',
  ariaLabel = 'Language',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const current = LANG_META[value] || LANG_META.ar;
  const isLight = variant === 'light';
  const isGlass = variant === 'glass';

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`h-9 px-3 rounded-full border text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
          isGlass
            ? 'bg-white/15 border-white/40 text-white hover:bg-white/25 backdrop-blur-sm'
            : isLight
            ? 'bg-white border-slate-200 text-slate-800 hover:border-orange-300'
            : 'bg-slate-900 border-slate-800 text-slate-200 hover:border-slate-600'
        }`}
      >
        <Globe className={`w-3.5 h-3.5 shrink-0 ${isGlass ? 'text-white' : isLight ? 'text-[#f15a29]' : 'text-amber-500'}`} />
        <span className="font-mono-num tracking-wide">{current.code}</span>
        <ChevronDown
          className={`w-3 h-3 shrink-0 transition-transform ${open ? 'rotate-180' : ''} ${
            isGlass ? 'text-white/85' : isLight ? 'text-slate-500' : 'text-slate-400'
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`absolute top-full mt-1.5 end-0 z-50 min-w-[132px] rounded-xl border shadow-xl p-1 ${
            isLight || isGlass
              ? 'bg-white border-slate-200 text-slate-800'
              : 'bg-slate-900 border-slate-700 text-slate-100'
          }`}
        >
          {languages.map((code) => {
            const meta = LANG_META[code];
            const active = value === code;
            return (
              <button
                key={code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(code);
                  setOpen(false);
                }}
                className={`w-full px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : isLight
                    ? 'hover:bg-slate-100 text-slate-700'
                    : 'hover:bg-slate-800 text-slate-200'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="font-mono-num text-[10px] opacity-75">{meta.code}</span>
                  <span>{meta.label}</span>
                </span>
                {active && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
