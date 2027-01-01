import React, { useState } from 'react';
import { Tenant } from '../types';
import { buildServiceWhatsAppUrl } from '../utils/tenantExtras';
import { X } from 'lucide-react';

interface SmartWhatsAppWidgetProps {
  tenant: Tenant;
  pageUrl?: string;
}

const WhatsAppGlyph: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
    <path d="M16.02 3C8.84 3 3.02 8.82 3.02 16c0 2.58.75 4.98 2.04 7.01L3.3 29.15l6.31-1.66A12.93 12.93 0 0 0 16.02 29c7.18 0 13-5.82 13-13S23.2 3 16.02 3Zm7.57 18.35c-.32.9-1.86 1.72-2.57 1.83-.66.1-1.5.14-2.42-.15-.56-.18-1.28-.42-2.2-.82-3.87-1.67-6.4-5.56-6.59-5.82-.19-.26-1.57-2.09-1.57-3.98 0-1.9.99-2.83 1.34-3.22.35-.39.77-.49 1.03-.49.25 0 .51 0 .73.01.24.01.55-.09.86.66.32.77 1.09 2.66 1.19 2.86.1.19.16.42.03.68-.13.26-.19.42-.39.65-.19.23-.41.51-.58.69-.19.19-.39.4-.17.79.23.39 1 1.65 2.15 2.67 1.48 1.32 2.72 1.73 3.11 1.92.39.19.61.16.84-.1.23-.26.97-1.13 1.23-1.52.26-.39.52-.32.87-.19.35.13 2.25 1.06 2.63 1.26.39.19.64.29.74.45.1.16.1.94-.22 1.84Z" />
  </svg>
);

export const SmartWhatsAppWidget: React.FC<SmartWhatsAppWidgetProps> = ({ tenant, pageUrl }) => {
  const [open, setOpen] = useState(false);
  const digits = (tenant.whatsapp || tenant.phone || '').replace(/[^0-9]/g, '');
  if (!digits) return null;

  const activeServices = (tenant.services || []).filter((s) => s.active).slice(0, 8);

  if (activeServices.length === 0) {
    return (
      <div className="fixed bottom-4 left-4 sm:bottom-5 sm:left-5 z-50 group">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-emerald-400/50 animate-ping pointer-events-none"
        />
        <a
          href={buildServiceWhatsAppUrl(tenant, null, pageUrl)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="تواصل عبر واتساب"
          title="تواصل عبر واتساب"
          className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600 text-white border border-emerald-200/60 shadow-[0_0_24px_rgba(16,185,129,0.65)] hover:shadow-[0_0_32px_rgba(16,185,129,0.9)] flex items-center justify-center animate-bounce group-hover:animate-none transition-transform hover:scale-110"
        >
          <WhatsAppGlyph className="w-6 h-6 sm:w-7 sm:h-7" />
        </a>
      </div>
    );
  }

  return (
    <div dir="rtl" className="fixed bottom-4 left-4 sm:bottom-5 sm:left-5 z-50 flex flex-col items-start gap-3">
      {open && (
        <div className="w-72 max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden text-slate-900">
          <div className="px-4 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-extrabold truncate">طلب وحجز عبر واتساب</p>
              <p className="text-[10px] opacity-90">اختر الخدمة لتجهيز الرسالة تلقائياً</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="إغلاق"
              className="p-1 rounded-full hover:bg-white/20 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-2.5 max-h-64 overflow-y-auto space-y-1.5">
            {activeServices.map((srv) => (
              <a
                key={srv.id}
                href={buildServiceWhatsAppUrl(tenant, srv, pageUrl)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="w-full p-2.5 rounded-xl border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50 flex items-center justify-between gap-2 text-xs transition-colors"
              >
                <span className="font-bold text-slate-800 truncate">{srv.title}</span>
                <span className="text-[10px] font-bold text-emerald-700 shrink-0">
                  {srv.priceUSD && srv.priceUSD > 0
                    ? `$${srv.priceUSD}`
                    : srv.priceTRY > 0
                    ? `${srv.priceTRY} ₺`
                    : 'استفسار'}
                </span>
              </a>
            ))}
            <a
              href={buildServiceWhatsAppUrl(tenant, null, pageUrl)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="w-full p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold text-center block transition-colors"
            >
              استفسار عام آخر
            </a>
          </div>
        </div>
      )}

      <div className="relative group">
        {!open && (
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-emerald-400/50 animate-ping pointer-events-none"
          />
        )}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? 'إغلاق قائمة واتساب' : 'تواصل عبر واتساب'}
          title={open ? 'إغلاق' : 'تواصل أو احجز عبر واتساب'}
          className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600 text-white border border-emerald-200/60 shadow-[0_0_24px_rgba(16,185,129,0.65)] hover:shadow-[0_0_32px_rgba(16,185,129,0.9)] flex items-center justify-center transition-transform hover:scale-110 cursor-pointer ${
            open ? '' : 'animate-bounce group-hover:animate-none'
          }`}
        >
          {open ? <X className="w-5 h-5 sm:w-6 sm:h-6" /> : <WhatsAppGlyph className="w-6 h-6 sm:w-7 sm:h-7" />}
        </button>
      </div>
    </div>
  );
};
