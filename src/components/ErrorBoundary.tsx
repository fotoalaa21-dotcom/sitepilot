import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

import { isDynamicImportError } from '../utils/lazyWithRetry';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    if (isDynamicImportError(error)) {
      return {
        hasError: true,
        message: 'تم تحديث ملفات المنصة أو تعذّر تحميل الصفحة مؤقتاً. يرجى الضغط على إعادة التحميل للمتابعة.',
      };
    }

    let readable = 'حدث خطأ غير متوقع أثناء تحميل التطبيق.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.includes('Missing or insufficient permissions')) {
          readable = 'عذراً، ليس لديك الصلاحية الكافية لتنفيذ هذه العملية في قاعدة البيانات.';
        } else if (parsed.error.includes('Quota exceeded')) {
          readable = 'تم بلوغ الحد اليومي المجاني لقاعدة البيانات، سيتم إعادة التعيين تلقائياً غداً.';
        } else {
          readable = parsed.error;
        }
      }
    } catch {
      if (error.message) readable = error.message;
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-7 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 mx-auto rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-rose-400" />
            </div>
            <h1 className="text-lg font-extrabold text-white">تنبيه في النظام</h1>
            <p className="text-xs text-slate-300 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>إعادة تحميل الصفحة</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
