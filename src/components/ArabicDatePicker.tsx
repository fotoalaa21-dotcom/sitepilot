import React, { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { AppLanguage } from '../types';

const MONTH_NAMES: Record<AppLanguage, string[]> = {
  ar: [
    'يناير',
    'فبراير',
    'مارس',
    'أبريل',
    'مايو',
    'يونيو',
    'يوليو',
    'أغسطس',
    'سبتمبر',
    'أكتوبر',
    'نوفمبر',
    'ديسمبر',
  ],
  tr: [
    'Ocak',
    'Şubat',
    'Mart',
    'Nisan',
    'Mayıs',
    'Haziran',
    'Temmuz',
    'Ağustos',
    'Eylül',
    'Ekim',
    'Kasım',
    'Aralık',
  ],
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
};

const WEEKDAY_SHORT: Record<AppLanguage, string[]> = {
  ar: ['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'],
  tr: ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'],
  en: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
};

function parseISO(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatReadableDate(iso: string, lang: AppLanguage = 'ar'): string {
  const d = parseISO(iso);
  if (!d) return '';
  const day = d.getDate();
  const month = MONTH_NAMES[lang][d.getMonth()];
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

interface ArabicDatePickerProps {
  value: string;
  onChange: (nextIso: string) => void;
  min?: string;
  placeholder?: string;
  lang?: AppLanguage;
  variant?: 'dark' | 'light';
  accentColor?: string;
  clearable?: boolean;
  className?: string;
}

export const ArabicDatePicker: React.FC<ArabicDatePickerProps> = ({
  value,
  onChange,
  min,
  placeholder,
  lang = 'ar',
  variant = 'dark',
  accentColor = '#f59e0b',
  clearable = false,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const initialDate = parseISO(value) || parseISO(min || '') || new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const parsed = parseISO(value);
    if (parsed) {
      setViewYear(parsed.getFullYear());
      setViewMonth(parsed.getMonth());
    }
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const todayStr = toISO(new Date());
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = toISO(tomorrow);

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(firstDayOfMonth).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const isLight = variant === 'light';
  const isLTR = lang === 'tr' || lang === 'en';
  const defaultPlaceholder =
    lang === 'tr' ? 'Tarih seçin' : lang === 'en' ? 'Select date' : 'اختر التاريخ';

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handlePick = (iso: string) => {
    if (min && iso < min) return;
    onChange(iso);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`} dir={isLTR ? 'ltr' : 'rtl'}>
      <div
        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer select-none ${
          isLight
            ? 'bg-white border-slate-300 text-slate-900 hover:border-slate-400'
            : 'bg-slate-950 border-slate-700 text-white hover:border-amber-500/60'
        }`}
        onClick={() => setOpen((o) => !o)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOpen((o) => !o);
          }
        }}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Calendar
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: accentColor }}
          />
          <span className={`font-semibold truncate font-mono-num ${!value ? 'opacity-60' : ''}`}>
            {value ? formatReadableDate(value, lang) : placeholder || defaultPlaceholder}
          </span>
        </span>
        {clearable && value && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            aria-label="مسح التاريخ"
            className="p-0.5 rounded hover:bg-slate-800/40 text-slate-400 hover:text-rose-400"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div
          className={`absolute z-50 mt-2 w-72 rounded-xl border p-3.5 shadow-2xl ${
            isLTR ? 'right-0' : 'left-0'
          } ${
            isLight
              ? 'bg-white border-slate-200 text-slate-900'
              : 'bg-slate-900 border-slate-700 text-slate-100'
          }`}
        >
          {/* Quick Pick Row */}
          <div className="flex items-center gap-1.5 mb-3 text-[11px] font-bold">
            <button
              type="button"
              disabled={Boolean(min && todayStr < min)}
              onClick={() => handlePick(todayStr)}
              className={`flex-1 py-1.5 rounded-md border transition-colors disabled:opacity-40 ${
                isLight
                  ? 'bg-slate-50 border-slate-200 hover:border-slate-400 text-slate-800'
                  : 'bg-slate-950 border-slate-800 hover:border-amber-500/60 text-slate-200'
              }`}
            >
              {lang === 'tr' ? 'Bugün' : lang === 'en' ? 'Today' : 'اليوم'}
            </button>
            <button
              type="button"
              disabled={Boolean(min && tomorrowStr < min)}
              onClick={() => handlePick(tomorrowStr)}
              className={`flex-1 py-1.5 rounded-md border transition-colors disabled:opacity-40 ${
                isLight
                  ? 'bg-slate-50 border-slate-200 hover:border-slate-400 text-slate-800'
                  : 'bg-slate-950 border-slate-800 hover:border-amber-500/60 text-slate-200'
              }`}
            >
              {lang === 'tr' ? 'Yarın' : lang === 'en' ? 'Tomorrow' : 'غداً'}
            </button>
          </div>

          {/* Month Header */}
          <div className="flex items-center justify-between mb-2.5">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="الشهر السابق"
              className={`p-1.5 rounded-md transition-colors ${
                isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-slate-800 text-slate-300'
              }`}
            >
              {isLTR ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
            <span className="text-xs font-extrabold font-mono-num">
              {MONTH_NAMES[lang][viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="الشهر التالي"
              className={`p-1.5 rounded-md transition-colors ${
                isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-slate-800 text-slate-300'
              }`}
            >
              {isLTR ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-1 mb-1 text-center text-[10px] font-bold opacity-60">
            {WEEKDAY_SHORT[lang].map((wd) => (
              <span key={wd} className="py-1">
                {wd}
              </span>
            ))}
          </div>

          {/* Day Grid */}
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-mono-num">
            {cells.map((day, idx) => {
              if (!day) return <span key={`empty-${idx}`} className="h-8" />;
              const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(
                day
              ).padStart(2, '0')}`;
              const disabled = Boolean(min && iso < min);
              const selected = value === iso;
              const isToday = iso === todayStr;

              return (
                <button
                  key={iso}
                  type="button"
                  disabled={disabled}
                  onClick={() => handlePick(iso)}
                  style={selected ? { backgroundColor: accentColor } : undefined}
                  className={`h-8 rounded-md font-bold transition-colors ${
                    disabled
                      ? 'opacity-25 cursor-not-allowed'
                      : selected
                      ? 'text-slate-950 font-extrabold shadow-sm'
                      : isToday
                      ? isLight
                        ? 'bg-amber-50 text-amber-700 border border-amber-300'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/40'
                      : isLight
                      ? 'hover:bg-slate-100 text-slate-800'
                      : 'hover:bg-slate-800 text-slate-200'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
