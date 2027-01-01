import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  X,
} from 'lucide-react';
import { AppLanguage } from '../types';
import { BrandEmblem } from './BrandEmblem';
import { LanguageDropdown } from './LanguageDropdown';
import {
  resetPasswordUnified,
  signInWithEmailUnified,
  signInWithGoogleUnified,
  translateFirebaseAuthError,
} from '../firebase';
import { clearBiometricProfile } from '../utils/biometricAuth';

interface AuthLoginPortalProps {
  platformName: string;
  lang: AppLanguage;
  onChangeLang: (next: AppLanguage) => void;
  onAuthenticated: (user: User) => void | Promise<void>;
  onSwitchToRegister: () => void;
  onClose?: () => void;
  initialEmail?: string;
  externalError?: string;
}

export const AuthLoginPortal: React.FC<AuthLoginPortalProps> = ({
  platformName,
  lang,
  onChangeLang,
  onAuthenticated,
  onSwitchToRegister,
  onClose,
  initialEmail = '',
  externalError = '',
}) => {
  const isLTR = lang === 'tr' || lang === 'en';
  const tr = (ar: string, trText: string, enText: string) =>
    lang === 'tr' ? trText : lang === 'en' ? enText : ar;

  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [formError, setFormError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [busyProvider, setBusyProvider] = useState<
    null | 'email' | 'google' | 'reset'
  >(null);

  const [forgotMode, setForgotMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    if (externalError) {
      setFormError(externalError);
    }
  }, [externalError]);

  // Clear legacy client-only biometric profiles until server-verified WebAuthn is implemented
  useEffect(() => {
    clearBiometricProfile();
  }, []);

  useEffect(() => {
    if (!onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const validateEmailFormat = (val: string): boolean => {
    const clean = val.trim();
    if (!clean) {
      setEmailError(
        tr(
          'يرجى إدخال البريد الإلكتروني.',
          'Lütfen e-posta adresinizi girin.',
          'Please enter your email address.'
        )
      );
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setEmailError(
        tr(
          'صيغة البريد الإلكتروني غير صحيحة.',
          'Geçerli bir e-posta adresi girin.',
          'Please enter a valid email address.'
        )
      );
      return false;
    }
    setEmailError('');
    return true;
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setInfoMsg('');

    const validEmail = validateEmailFormat(email);
    let validPass = true;
    if (!password) {
      setPasswordError(
        tr('يرجى إدخال كلمة المرور.', 'Lütfen şifrenizi girin.', 'Please enter your password.')
      );
      validPass = false;
    } else if (password.length < 6) {
      setPasswordError(
        tr(
          'كلمة المرور يجب أن تكون 6 أحرف على الأقل.',
          'Şifre en az 6 karakter olmalıdır.',
          'Password must be at least 6 characters.'
        )
      );
      validPass = false;
    } else {
      setPasswordError('');
    }

    if (!validEmail || !validPass) return;

    setBusyProvider('email');
    try {
      const fbUser = await signInWithEmailUnified(email, password);
      onAuthenticated(fbUser);
    } catch (err) {
      const msg = translateFirebaseAuthError(err);
      if (msg) setFormError(msg);
    } finally {
      setBusyProvider(null);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setInfoMsg('');
    if (!validateEmailFormat(email)) return;

    setBusyProvider('reset');
    try {
      await resetPasswordUnified(email);
      setResetSent(true);
      setInfoMsg(
        tr(
          `تم إرسال رابط إعادة تعيين كلمة المرور إلى ${email.trim()}. تفقد بريدك الوارد.`,
          `Şifre sıfırlama bağlantısı ${email.trim()} adresine gönderildi.`,
          `A password reset link has been sent to ${email.trim()}.`
        )
      );
    } catch (err) {
      const msg = translateFirebaseAuthError(err);
      if (msg) setFormError(msg);
    } finally {
      setBusyProvider(null);
    }
  };

  const handleGoogleLogin = async () => {
    setFormError('');
    setInfoMsg('');
    setBusyProvider('google');
    try {
      const fbUser = await signInWithGoogleUnified();
      onAuthenticated(fbUser);
    } catch (err) {
      const msg = translateFirebaseAuthError(err);
      if (msg) setFormError(msg);
    } finally {
      setBusyProvider(null);
    }
  };

  const isBusy = busyProvider !== null;

  return (
    <div
      dir={isLTR ? 'ltr' : 'rtl'}
      className="min-h-screen lg:min-h-0 w-full lg:max-w-4xl xl:max-w-[940px] lg:mx-auto lg:my-auto bg-white text-[#1e2268] overflow-hidden flex flex-col lg:grid lg:grid-cols-12 lg:rounded-3xl lg:shadow-2xl lg:shadow-[#1e2268]/25 lg:border lg:border-orange-100/80"
    >
      {/* Top Wavy Brand Header (Mobile Portrait) & Split Showcase Panel (Desktop Landscape) */}
      <section className="relative bg-[#1e2268] text-white overflow-hidden lg:col-span-5 flex flex-col justify-between pt-5 pb-14 px-6 sm:px-8 lg:px-9 lg:pe-14 lg:py-8">
        {/* Clean Layered SVG Waves strictly derived from Brand Palette (#1e2268 + #2c338f + #ff723f + #ffa75b) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 800 500"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          <defs>
            <linearGradient id="spWaveIndigo" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1b1f5e" />
              <stop offset="100%" stopColor="#262c7d" />
            </linearGradient>
            <linearGradient id="spWaveCoral" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ff723f" stopOpacity="0.82" />
              <stop offset="60%" stopColor="#ff8d4a" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#ffa75b" stopOpacity="0.34" />
            </linearGradient>
          </defs>
          <rect width="800" height="500" fill="url(#spWaveIndigo)" />
          <path
            d="M-40,105 C170,35 340,175 560,105 C690,65 770,95 840,65 L840,0 L-40,0 Z"
            fill="#282f84"
            opacity="0.8"
          />
          <path
            d="M-40,165 C150,95 360,215 580,130 C705,85 775,115 840,95 L840,195 C700,220 530,170 360,215 C195,258 75,210 -40,240 Z"
            fill="url(#spWaveCoral)"
          />
          <path
            d="M-40,220 C170,170 360,255 580,185 C710,145 780,165 840,150 L840,245 C680,260 510,220 330,260 C170,295 60,255 -40,275 Z"
            fill="#f15a29"
            opacity="0.22"
          />
        </svg>

        {/* Subtle Indigo Scrim at Bottom of Panel so White Headline Always Has >7:1 Contrast */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-[#1a1e5c]/95 via-[#1a1e5c]/55 to-transparent"
        />

        {/* Top Bar inside Brand Panel (Logo + Mobile Close/Language Controls) */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center border border-white/20 shrink-0">
              <BrandEmblem inverted className="w-6 h-5" />
            </div>
            <span className="text-base font-extrabold tracking-tight text-white truncate">
              {platformName}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0 lg:hidden">
            <LanguageDropdown
              value={lang}
              onChange={onChangeLang}
              variant="glass"
              ariaLabel={tr('اللغة', 'Dil', 'Language')}
            />
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label={tr('إغلاق والعودة للرئيسية', 'Kapat', 'Close')}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors backdrop-blur-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Welcome Headline & Short Subtitle */}
        <div className="relative z-10 mt-7 mb-2 lg:my-auto lg:py-6 space-y-2.5 max-w-sm">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-snug [text-wrap:balance]">
            {tr('أهلاً بعودتك', 'Tekrar Hoş Geldiniz', 'Welcome Back')}
          </h1>
          <p className="text-xs sm:text-sm text-white/90 leading-relaxed font-medium">
            {tr(
              'أكمل من حيث توقفت وأدر موقعك وحجوزاتك من مكان واحد بسهولة وأمان.',
              'Kaldığınız yerden devam edin; sitenizi ve randevularınızı tek yerden yönetin.',
              'Pick up right where you left off and manage your site and bookings effortlessly.'
            )}
          </p>
        </div>

        {/* Desktop-only Quiet Platform Highlights (Zero Pills, Pure Typography) */}
        <div className="hidden lg:block relative z-10 pt-5 border-t border-white/15 space-y-2 text-xs text-white/85">
          <p className="font-bold text-white">
            {tr(
              'دخول آمن ومباشر إلى لوحة التحكم',
              'Yönetim panelinize güvenli erişim',
              'Secure direct workspace access'
            )}
          </p>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-white/80">
            <span>{tr('حساب Google الموحّد', 'Google ile giriş', 'Google Sign-In')}</span>
            <span aria-hidden="true">·</span>
            <span>{tr('3 لغات', '3 Dil', '3 Languages')}</span>
          </div>
        </div>

        {/* Mobile Bottom Curved White Wave Divider */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 110"
          preserveAspectRatio="none"
          className="lg:hidden pointer-events-none absolute -bottom-px left-0 right-0 w-full h-11 sm:h-13"
        >
          <path d="M0,46 C360,104 980,-10 1440,54 L1440,110 L0,110 Z" fill="#ffffff" />
        </svg>

        {/* Desktop Vertical Curved White Wave Seam on the Inner Edge */}
        <svg
          aria-hidden="true"
          viewBox="0 0 60 800"
          preserveAspectRatio="none"
          className={`hidden lg:block pointer-events-none absolute top-0 bottom-0 h-full w-10 ${
            isLTR ? '-right-px' : '-left-px rotate-180'
          }`}
        >
          <path
            d="M60,0 L60,800 L22,800 C48,610 2,420 28,210 C44,95 36,40 22,0 Z"
            fill="#ffffff"
          />
        </svg>
      </section>

      {/* Main White Form Surface */}
      <main id="main-content" className="flex-1 lg:col-span-7 bg-white flex flex-col justify-between px-5 sm:px-8 lg:px-9 xl:px-11 pt-2 pb-6 lg:py-6">
        {/* Desktop Top Utility Row (Language Switcher + Prominent X Close Button) */}
        <div className="hidden lg:flex items-center justify-between gap-4 pb-2">
          <LanguageDropdown
            value={lang}
            onChange={onChangeLang}
            variant="light"
            ariaLabel={tr('اللغة', 'Dil', 'Language')}
          />

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('إغلاق', 'Kapat', 'Close')}
              title={tr('إغلاق', 'Kapat', 'Close')}
              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1e2268]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Centered Form Wrapper */}
        <div className="w-full max-w-[400px] mx-auto my-auto py-1">
          <div className="hidden lg:block mb-4">
            <h2 className="text-xl font-extrabold text-[#1e2268] tracking-tight">
              {forgotMode
                ? tr('استعادة كلمة المرور', 'Şifre Sıfırlama', 'Reset Password')
                : tr('تسجيل الدخول', 'Giriş Yap', 'Sign In')}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {forgotMode
                ? tr(
                    'أدخل بريدك الإلكتروني وسنرسل لك رابطاً آمناً لتعيين كلمة مرور جديدة.',
                    'Yeni şifre oluşturma bağlantısı için e-posta adresinizi girin.',
                    'Enter your email and we will send you a secure password reset link.'
                  )
                : tr(
                    'أدخل بيانات حسابك أو استخدم طريقة الدخول المتاحة لك.',
                    'Hesap bilgilerinizi girin veya hızlı giriş yöntemini kullanın.',
                    'Enter your credentials or choose your quick sign-in method.'
                  )}
            </p>
          </div>

          {/* Accessible Alert / Info Feedback */}
          {formError && (
            <div
              role="alert"
              className="mb-3.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2 leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="mb-3.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-start gap-2 leading-relaxed"
            >
              <CheckCircle2
                className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{infoMsg}</span>
            </div>
          )}

          {forgotMode ? (
            <form onSubmit={handlePasswordReset} noValidate className="space-y-3.5">
              <div>
                <label
                  htmlFor="login-reset-email"
                  className="block text-xs font-bold text-[#1e2268] mb-1"
                >
                  {tr('البريد الإلكتروني', 'E-posta Adresi', 'Email Address')}
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-[#f15a29] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="login-reset-email"
                    type="email"
                    autoComplete="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (emailError) validateEmailFormat(e.target.value);
                    }}
                    placeholder="name@business.com"
                    className={`w-full min-h-[44px] ps-10 pe-4 py-2.5 text-sm bg-[#fff9f5]/50 border rounded-xl text-[#1e2268] placeholder:text-slate-400 font-mono-num text-start transition-all duration-200 focus:outline-none focus:bg-white focus:ring-2 ${
                      emailError
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                        : 'border-slate-200 hover:border-slate-300 focus:border-[#f15a29] focus:ring-[#f15a29]/20'
                    }`}
                  />
                </div>
                {emailError && (
                  <p className="mt-1 text-xs font-semibold text-rose-700">{emailError}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={isBusy}
                className="w-full min-h-[46px] py-2.5 px-6 rounded-xl text-white text-sm font-extrabold transition-all duration-200 shadow-lg shadow-[#f15a29]/25 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 disabled:pointer-events-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1e2268]"
                style={{
                  background: 'linear-gradient(135deg, #e8511f 0%, #d43e10 100%)',
                }}
              >
                {busyProvider === 'reset'
                  ? tr('جارٍ إرسال الرابط...', 'Bağlantı gönderiliyor...', 'Sending reset link...')
                  : resetSent
                  ? tr('إعادة إرسال الرابط', 'Bağlantıyı Tekrar Gönder', 'Resend Reset Link')
                  : tr('إرسال رابط الاستعادة', 'Sıfırlama Bağlantısı Gönder', 'Send Reset Link')}
              </button>

              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setResetSent(false);
                  setFormError('');
                  setInfoMsg('');
                }}
                className="w-full min-h-[40px] text-xs font-bold text-[#1e2268] hover:text-[#d43e10] transition-colors cursor-pointer"
              >
                {tr('العودة إلى تسجيل الدخول', 'Giriş ekranına dön', 'Back to Sign In')}
              </button>
            </form>
          ) : (
            <>
              <form onSubmit={handleEmailSubmit} noValidate className="space-y-3.5">
                {/* Email Field with Internal Icon */}
                <div>
                  <label
                    htmlFor="login-email-input"
                    className="block text-xs font-bold text-[#1e2268] mb-1"
                  >
                    {tr('البريد الإلكتروني', 'E-posta Adresi', 'Email')}
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-[#f15a29] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="login-email-input"
                      type="email"
                      autoComplete="username"
                      dir="ltr"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (emailError) validateEmailFormat(e.target.value);
                      }}
                      placeholder="name@business.com"
                      aria-invalid={Boolean(emailError)}
                      className={`w-full min-h-[46px] ps-10 pe-4 py-2.5 text-sm bg-[#fff9f5]/50 border rounded-xl text-[#1e2268] placeholder:text-slate-400 font-mono-num text-start transition-all duration-200 focus:outline-none focus:bg-white focus:ring-2 ${
                        emailError
                          ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                          : 'border-slate-200 hover:border-slate-300 focus:border-[#f15a29] focus:ring-[#f15a29]/20'
                      }`}
                    />
                  </div>
                  {emailError && (
                    <p className="mt-1 text-xs font-semibold text-rose-700">{emailError}</p>
                  )}
                </div>

                {/* Password Field with Internal Lock Icon & Eye Toggle */}
                <div>
                  <label
                    htmlFor="login-password-input"
                    className="block text-xs font-bold text-[#1e2268] mb-1"
                  >
                    {tr('كلمة المرور', 'Şifre', 'Password')}
                  </label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-[#f15a29] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="login-password-input"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      dir="ltr"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (passwordError && e.target.value.length >= 6) {
                          setPasswordError('');
                        }
                      }}
                      placeholder="••••••••"
                      aria-invalid={Boolean(passwordError)}
                      className={`w-full min-h-[46px] ps-10 pe-11 py-2.5 text-sm bg-[#fff9f5]/50 border rounded-xl text-[#1e2268] placeholder:text-slate-400 text-start transition-all duration-200 focus:outline-none focus:bg-white focus:ring-2 ${
                        passwordError
                          ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                          : 'border-slate-200 hover:border-slate-300 focus:border-[#f15a29] focus:ring-[#f15a29]/20'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? tr('إخفاء كلمة المرور', 'Şifreyi gizle', 'Hide password')
                          : tr('إظهار كلمة المرور', 'Şifreyi göster', 'Show password')
                      }
                      className="absolute top-1/2 -translate-y-1/2 end-1.5 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-[#1e2268] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1e2268]"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {passwordError && (
                    <p className="mt-1 text-xs font-semibold text-rose-700">{passwordError}</p>
                  )}
                </div>

                {/* Forgot Password Link (Aligned End in RTL/LTR) */}
                <div className="flex items-center justify-end gap-2">

                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(true);
                      setResetSent(false);
                      setFormError('');
                      setInfoMsg('');
                    }}
                    className="ms-auto text-xs font-bold text-[#d43e10] hover:text-[#1e2268] transition-colors py-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1e2268] rounded"
                  >
                    {tr('نسيت كلمة المرور؟', 'Şifremi unuttum?', 'Forgot password?')}
                  </button>
                </div>

                {/* Dominant Primary CTA Button */}
                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full min-h-[46px] py-2.5 px-6 rounded-xl text-white text-sm font-extrabold transition-all duration-200 shadow-lg shadow-[#f15a29]/25 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 disabled:pointer-events-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1e2268]"
                  style={{
                    background: 'linear-gradient(135deg, #e8511f 0%, #d43e10 100%)',
                  }}
                >
                  {busyProvider === 'email'
                    ? tr('جارٍ تسجيل الدخول...', 'Giriş yapılıyor...', 'Signing in...')
                    : tr('تسجيل الدخول', 'Giriş Yap', 'Log in')}
                </button>
              </form>

              {/* Divider */}
              <div className="relative flex items-center my-4">
                <div className="flex-grow border-t border-slate-200" />
                <span className="shrink mx-3 text-xs font-medium text-slate-500">
                  {tr('أو المتابعة عبر', 'veya şununla devam et', 'or continue with')}
                </span>
                <div className="flex-grow border-t border-slate-200" />
              </div>

              {/* Single Supported Social Provider: Google */}
              <button
                type="button"
                disabled={isBusy}
                onClick={handleGoogleLogin}
                className="w-full min-h-[46px] py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-[#fff9f5] hover:border-slate-300 text-[#1e2268] text-sm font-bold transition-all duration-200 flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1e2268]"
              >
                {busyProvider === 'google' ? (
                  <span className="w-4 h-4 border-2 border-[#f15a29] border-t-transparent rounded-full animate-spin" />
                ) : (
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                )}
                <span>
                  {busyProvider === 'google'
                    ? tr('جارٍ الاتصال بـ Google...', 'Google’a bağlanılıyor...', 'Connecting to Google...')
                    : tr('المتابعة بحساب Google', 'Google ile Devam Et', 'Continue with Google')}
                </span>
              </button>

              {/* Bottom Create Account Link */}
              <div className="mt-5 text-center text-xs sm:text-sm text-slate-600">
                <span>{tr('جديد هنا؟', 'Burada yeni misiniz?', 'New here?')}</span>{' '}
                <button
                  type="button"
                  onClick={onSwitchToRegister}
                  className="font-extrabold text-[#d43e10] hover:text-[#1e2268] underline-offset-4 hover:underline transition-colors cursor-pointer py-1 px-1 rounded focus-visible:outline-2 focus-visible:outline-[#1e2268]"
                >
                  {tr('إنشاء حساب جديد', 'Yeni hesap oluştur', 'Create an account')}
                </button>
              </div>
            </>
          )}
        </div>

        {/* Quiet Copyright Footer on Desktop */}
        <div className="hidden lg:flex items-center justify-between text-[11px] text-slate-500 pt-2">
          <span>{platformName}</span>
          <span>© {new Date().getFullYear()}</span>
        </div>
      </main>
    </div>
  );
};
