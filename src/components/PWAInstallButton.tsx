import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../utils/pwa';
import { AppLanguage } from '../types';

interface PWAInstallButtonProps {
  lang?: AppLanguage;
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang = 'ar',
  compact = false,
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const tr = (ar: string, trText: string, enText: string) =>
    lang === 'tr' ? trText : lang === 'en' ? enText : ar;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${
          className ||
          'bg-[#1e2268] hover:bg-[#2a2f82] text-white shadow-sm'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>
          {compact
            ? tr('تثبيت التطبيق', 'Uygulamayı Kur', 'Install App')
            : tr('تثبيت كتطبيق على الموبايل', 'Telefona Uygulama Kur', 'Install Mobile App')}
        </span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold border whitespace-nowrap transition-colors ${
            className ||
            'border-slate-300 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Share className="w-3.5 h-3.5 shrink-0" />
          <span>{tr('تثبيت على آيفون', 'iOS Uygulama', 'Install on iOS')}</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          >
            <div className="w-full max-w-sm rounded-2xl bg-white text-slate-900 p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-extrabold">
                  {tr('تثبيت التطبيق على الآيفون', 'iPhone / iPad Kurulumu', 'Install on iPhone / iPad')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close"
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2 text-xs text-slate-600 leading-relaxed list-decimal list-inside">
                <li>
                  {tr(
                    'اضغط على زر المشاركة (Share) في شريط متصفح Safari.',
                    'Safari araç çubuğundaki Paylaş simgesine dokunun.',
                    'Tap the Share button in Safari.'
                  )}
                </li>
                <li>
                  {tr(
                    'اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen) لتصلك الإشعارات ويعمل كتطبيق مستقل.',
                    'Bildirimleri almak için «Ana Ekrana Ekle» seçeneğine dokunun.',
                    'Select «Add to Home Screen» to install and receive notifications.'
                  )}
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-[#1e2268] text-white text-xs font-extrabold"
              >
                {tr('فهمت', 'Anladım', 'Got it')}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
