import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import type { AppLanguage } from '../types';
import type { BookingCaptchaConfig } from '../utils/bookingEngine';

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: 'light' | 'dark' | 'auto';
      language?: string;
      callback?: (token: string) => void;
      'expired-callback'?: () => void;
      'error-callback'?: () => void;
    }
  ) => string;
  reset: (widgetId?: string) => void;
  remove?: (widgetId: string) => void;
}

interface RecaptchaApi {
  ready?: (cb: () => void) => void;
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: 'light' | 'dark';
      callback?: (token: string) => void;
      'expired-callback'?: () => void;
      'error-callback'?: () => void;
    }
  ) => number;
  reset: (widgetId?: number) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
    grecaptcha?: RecaptchaApi;
  }
}

const scriptLoadPromises = new Map<string, Promise<void>>();

function loadExternalScript(src: string, dataAttr: string): Promise<void> {
  const existingPromise = scriptLoadPromises.get(src);
  if (existingPromise) return existingPromise;

  const promise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector(`script[data-captcha-script="${dataAttr}"]`) as HTMLScriptElement | null;
    if (existing) {
      if (existing.getAttribute('data-loaded') === 'true') {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load verification script')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.defer = true;
    script.setAttribute('data-captcha-script', dataAttr);
    script.addEventListener(
      'load',
      () => {
        script.setAttribute('data-loaded', 'true');
        resolve();
      },
      { once: true }
    );
    script.addEventListener(
      'error',
      () => {
        scriptLoadPromises.delete(src);
        reject(new Error('Failed to load verification script'));
      },
      { once: true }
    );
    document.head.appendChild(script);
  });

  scriptLoadPromises.set(src, promise);
  return promise;
}

function localize(lang: AppLanguage, ar: string, tr: string, en: string): string {
  if (lang === 'tr') return tr;
  if (lang === 'en') return en;
  return ar;
}

interface BookingCaptchaWidgetProps {
  config: BookingCaptchaConfig;
  lang: AppLanguage;
  isDark: boolean;
  resetKey: number;
  onTokenChange: (token: string) => void;
}

export const BookingCaptchaWidget: React.FC<BookingCaptchaWidgetProps> = ({
  config,
  lang,
  isDark,
  resetKey,
  onTokenChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);
  const recaptchaWidgetIdRef = useRef<number | null>(null);
  const onTokenChangeRef = useRef(onTokenChange);
  onTokenChangeRef.current = onTokenChange;

  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!config.enabled || !config.siteKeyConfigured || !config.siteKey || !config.provider) {
      return;
    }

    let cancelled = false;
    setLoadError(false);

    const mountWidget = async () => {
      try {
        if (config.provider === 'turnstile') {
          await loadExternalScript(
            'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
            'turnstile'
          );
          if (cancelled || !containerRef.current || !window.turnstile) return;
          containerRef.current.innerHTML = '';
          const id = window.turnstile.render(containerRef.current, {
            sitekey: config.siteKey!,
            theme: isDark ? 'dark' : 'light',
            language: lang,
            callback: (token: string) => {
              if (!cancelled) onTokenChangeRef.current(token);
            },
            'expired-callback': () => {
              if (!cancelled) onTokenChangeRef.current('');
            },
            'error-callback': () => {
              if (!cancelled) {
                onTokenChangeRef.current('');
                setLoadError(true);
              }
            },
          });
          turnstileWidgetIdRef.current = id;
          return;
        }

        if (config.provider === 'recaptcha') {
          await loadExternalScript(
            `https://www.google.com/recaptcha/api.js?render=explicit&hl=${encodeURIComponent(lang)}`,
            `recaptcha-${lang}`
          );
          if (cancelled || !containerRef.current || !window.grecaptcha) return;

          const renderRecaptcha = () => {
            if (cancelled || !containerRef.current || !window.grecaptcha) return;
            containerRef.current.innerHTML = '';
            const id = window.grecaptcha.render(containerRef.current, {
              sitekey: config.siteKey!,
              theme: isDark ? 'dark' : 'light',
              callback: (token: string) => {
                if (!cancelled) onTokenChangeRef.current(token);
              },
              'expired-callback': () => {
                if (!cancelled) onTokenChangeRef.current('');
              },
              'error-callback': () => {
                if (!cancelled) {
                  onTokenChangeRef.current('');
                  setLoadError(true);
                }
              },
            });
            recaptchaWidgetIdRef.current = id;
          };

          if (typeof window.grecaptcha.ready === 'function') {
            window.grecaptcha.ready(renderRecaptcha);
          } else {
            renderRecaptcha();
          }
        }
      } catch {
        if (!cancelled) {
          setLoadError(true);
          onTokenChangeRef.current('');
        }
      }
    };

    void mountWidget();

    return () => {
      cancelled = true;
      if (config.provider === 'turnstile' && turnstileWidgetIdRef.current && window.turnstile?.remove) {
        try {
          window.turnstile.remove(turnstileWidgetIdRef.current);
        } catch {
          // Ignore widget cleanup errors on unmount
        }
        turnstileWidgetIdRef.current = null;
      }
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
      recaptchaWidgetIdRef.current = null;
      onTokenChangeRef.current('');
    };
  }, [config.enabled, config.provider, config.siteKey, config.siteKeyConfigured, isDark, lang]);

  useEffect(() => {
    if (resetKey === 0) return;
    onTokenChangeRef.current('');
    if (config.provider === 'turnstile' && turnstileWidgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(turnstileWidgetIdRef.current);
      } catch {
        // Ignore reset failures
      }
    }
    if (config.provider === 'recaptcha' && recaptchaWidgetIdRef.current !== null && window.grecaptcha) {
      try {
        window.grecaptcha.reset(recaptchaWidgetIdRef.current);
      } catch {
        // Ignore reset failures
      }
    }
  }, [config.provider, resetKey]);

  if (!config.enabled) return null;

  if (!config.siteKeyConfigured || !config.siteKey || !config.provider) {
    return (
      <div
        role="alert"
        className={`rounded-xl border p-3 text-xs leading-relaxed flex items-start gap-2 ${
          isDark
            ? 'border-amber-500/40 bg-amber-950/40 text-amber-200'
            : 'border-amber-300 bg-amber-50 text-amber-900'
        }`}
      >
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          {localize(
            lang,
            'التحقق الأمني للحجز الإلكتروني قيد الإعداد حالياً. يرجى التواصل مع إدارة الموقع أو المحاولة لاحقاً.',
            'Çevrimiçi rezervasyon güvenlik doğrulaması şu anda yapılandırılıyor. Lütfen daha sonra tekrar deneyin.',
            'Online booking security verification is currently being configured. Please try again later.'
          )}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div
        className={`flex items-center gap-1.5 text-[11px] font-bold ${
          isDark ? 'text-slate-300' : 'text-slate-600'
        }`}
      >
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
        <span>
          {localize(
            lang,
            'التحقق الأمني لحماية الحجز',
            'Rezervasyon güvenlik doğrulaması',
            'Security verification'
          )}
        </span>
      </div>
      <div
        ref={containerRef}
        className="min-h-[65px] flex items-center justify-center overflow-x-auto"
      />
      {loadError && (
        <p className={`text-[11px] font-medium ${isDark ? 'text-rose-300' : 'text-rose-600'}`}>
          {localize(
            lang,
            'تعذّر تحميل أداة التحقق الأمني. تأكد من الاتصال بالإنترنت وأعد المحاولة.',
            'Güvenlik doğrulama aracı yüklenemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.',
            'Could not load the security verification widget. Please check your connection and try again.'
          )}
        </p>
      )}
    </div>
  );
};
