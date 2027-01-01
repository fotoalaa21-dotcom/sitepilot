import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import type { AppLanguage } from '../types';
import {
  forceHardReload,
  isDynamicImportError,
  isReactDispatcherError,
  triggerGuardedHardReload,
} from '../utils/lazyWithRetry';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  lang?: AppLanguage;
  compact?: boolean;
  resetKey?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

function resolveBoundaryLang(explicit?: AppLanguage): AppLanguage {
  if (explicit === 'ar' || explicit === 'tr' || explicit === 'en') return explicit;
  if (typeof document !== 'undefined') {
    const docLang = (document.documentElement.lang || '').toLowerCase();
    if (docLang.startsWith('tr')) return 'tr';
    if (docLang.startsWith('en')) return 'en';
  }
  try {
    const saved = localStorage.getItem('sp_platform_lang');
    if (saved === 'tr' || saved === 'en' || saved === 'ar') return saved;
  } catch {
    // ignore storage errors
  }
  return 'ar';
}

function bText(lang: AppLanguage, ar: string, tr: string, en: string): string {
  if (lang === 'tr') return tr;
  if (lang === 'en') return en;
  return ar;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    if (isDynamicImportError(error) || isReactDispatcherError(error)) {
      return {
        hasError: true,
        message: 'CHUNK_UPDATE',
      };
    }

    let readable = '';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.includes('Missing or insufficient permissions')) {
          readable = 'PERM_DENIED';
        } else if (parsed.error.includes('Quota exceeded')) {
          readable = 'QUOTA_EXCEEDED';
        } else {
          readable = parsed.error;
        }
      }
    } catch {
      if (error.message) readable = error.message;
    }
    return { hasError: true, message: readable };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && this.props.resetKey !== prevProps.resetKey) {
      this.setState({ hasError: false, message: '' });
    }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
    if (isDynamicImportError(error) || isReactDispatcherError(error)) {
      triggerGuardedHardReload();
    }
  }

  render() {
    if (this.state.hasError) {
      const lang = resolveBoundaryLang(this.props.lang);
      const isLTR = lang === 'tr' || lang === 'en';
      const msg =
        this.state.message === 'CHUNK_UPDATE'
          ? bText(
              lang,
              'تم تحديث ملفات المنصة أو تعذّر تحميل الصفحة مؤقتاً. يرجى الضغط على إعادة التحميل للمتابعة.',
              'Platform dosyaları güncellendi veya sayfa geçici olarak yüklenemedi. Devam etmek için sayfayı yenileyin.',
              'Platform files were updated or this section failed to load temporarily. Please reload to continue.'
            )
          : this.state.message === 'PERM_DENIED'
          ? bText(
              lang,
              'عذراً، ليس لديك الصلاحية الكافية لتنفيذ هذه العملية في قاعدة البيانات.',
              'Üzgünüz, veritabanında bu işlemi gerçekleştirmek için yeterli yetkiniz yok.',
              'Sorry, you do not have sufficient permissions to perform this database operation.'
            )
          : this.state.message === 'QUOTA_EXCEEDED'
          ? bText(
              lang,
              'تم بلوغ الحد اليومي المجاني لقاعدة البيانات، سيتم إعادة التعيين تلقائياً غداً.',
              'Günlük ücretsiz veritabanı sınırına ulaşıldı. Yarın otomatik olarak sıfırlanacaktır.',
              'Daily database quota reached. It will reset automatically tomorrow.'
            )
          : this.state.message ||
            bText(
              lang,
              'حدث خطأ غير متوقع أثناء تحميل هذا القسم.',
              'Bu bölüm yüklenirken beklenmeyen bir hata oluştu.',
              'An unexpected error occurred while loading this section.'
            );

      const card = (
        <div
          dir={isLTR ? 'ltr' : 'rtl'}
          className={`w-full bg-slate-900 border border-slate-800 rounded-2xl text-center space-y-4 shadow-2xl ${
            this.props.compact ? 'p-6' : 'max-w-md p-7'
          }`}
        >
          <div className="w-12 h-12 mx-auto rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-rose-400" />
          </div>
          <h2 className="text-lg font-extrabold text-white">
            {bText(lang, 'تنبيه في النظام', 'Sistem Uyarısı', 'System Notice')}
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">{msg}</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {this.props.compact && (
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold cursor-pointer"
              >
                {bText(lang, 'المحاولة مجدداً', 'Tekrar Dene', 'Try Again')}
              </button>
            )}
            <button
              type="button"
              onClick={() => forceHardReload()}
              className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{bText(lang, 'إعادة تحميل الصفحة', 'Sayfayı Yenile', 'Reload Page')}</span>
            </button>
          </div>
        </div>
      );

      if (this.props.compact) {
        return <div className="w-full py-4">{card}</div>;
      }

      return (
        <div
          dir={isLTR ? 'ltr' : 'rtl'}
          className="min-h-screen bg-[#f8f9fc] text-[#1e2268] flex items-center justify-center p-6"
        >
          {card}
        </div>
      );
    }

    return this.props.children;
  }
}
