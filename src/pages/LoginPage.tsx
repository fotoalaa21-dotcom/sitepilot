import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { AppLanguage, AuthSession, PlatformState } from '../types';
import { MASTER_ADMIN_EMAIL } from '../store/platformStore';
import {
  consumePendingGoogleRedirect,
  isSuperAdminUser,
  translateFirebaseAuthError,
} from '../firebase';
import {
  resolveInitialLanguage,
  saveLanguagePreference,
  syncDocumentLocale,
} from '../utils/formatters';
import {
  buildDashboardBookingUrl,
  consumePostLoginRedirect,
  navigateTo,
} from '../utils/router';
import { AuthLoginPortal } from '../components/AuthLoginPortal';

interface LoginPageProps {
  state: PlatformState;
  session: AuthSession | null;
  authReady: boolean;
  onLogin: (session: AuthSession) => void;
  onEnsureAuthorizedData: (
    fbUser: User
  ) => Promise<{ isMaster: boolean; tenants: PlatformState['tenants'] }>;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  state,
  session,
  authReady,
  onLogin,
  onEnsureAuthorizedData,
}) => {
  const [lang, setLang] = useState<AppLanguage>(() =>
    resolveInitialLanguage('sp_platform_lang', ['ar', 'tr', 'en'], 'ar')
  );
  const [redirectError, setRedirectError] = useState('');
  const handlingAuthRef = useRef(false);
  const [ssoInitialEmail] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      const email = sessionStorage.getItem('sp_sso_prefill_email_v1') || '';
      if (email) sessionStorage.removeItem('sp_sso_prefill_email_v1');
      return email;
    } catch {
      return '';
    }
  });

  useEffect(() => {
    syncDocumentLocale(lang);
  }, [lang]);

  const handleLangChange = (nextLang: AppLanguage) => {
    setLang(nextLang);
    saveLanguagePreference('sp_platform_lang', nextLang);
    syncDocumentLocale(nextLang);
  };

  const navigateForTenant = useCallback(() => {
    const savedRedirect = consumePostLoginRedirect();
    if (savedRedirect && savedRedirect.startsWith('/dashboard')) {
      navigateTo(savedRedirect);
      return;
    }

    const searchParams =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const targetTab = searchParams?.get('tab');
    const targetBookingId = searchParams?.get('bookingId') || undefined;
    if (targetBookingId || targetTab === 'bookings') {
      navigateTo(buildDashboardBookingUrl(targetBookingId));
      return;
    }
    navigateTo(targetTab === 'subscription' ? '/dashboard?tab=subscription' : '/dashboard');
  }, []);

  const handleAuthenticated = useCallback(
    async (fbUser: User) => {
      if (handlingAuthRef.current) return;
      handlingAuthRef.current = true;
      setRedirectError('');
      try {
        const { isMaster, tenants } = await onEnsureAuthorizedData(fbUser);

        if (isMaster || isSuperAdminUser(fbUser)) {
          onLogin({
            role: 'master',
            uid: fbUser.uid,
            email: fbUser.email || MASTER_ADMIN_EMAIL,
            name: fbUser.displayName || 'مدير المنصة',
          });
          navigateTo('/master-admin');
          return;
        }

        const emailLower = (fbUser.email || '').toLowerCase();
        const searchPool = tenants.length > 0 ? tenants : state.tenants;
        const matchedTenant = searchPool.find(
          (t) =>
            t.ownerUid === fbUser.uid ||
            (emailLower && t.ownerEmail.toLowerCase() === emailLower)
        );

        if (matchedTenant) {
          onLogin({
            role: 'tenant',
            uid: fbUser.uid,
            email: fbUser.email || matchedTenant.ownerEmail,
            name: matchedTenant.name,
            tenantId: matchedTenant.id,
          });
          navigateForTenant();
          return;
        }

        onLogin({
          role: 'user',
          uid: fbUser.uid,
          email: fbUser.email || '',
          name: fbUser.displayName || fbUser.email?.split('@')[0] || 'مستخدم',
        });
        navigateTo('/?auth=register');
      } finally {
        handlingAuthRef.current = false;
      }
    },
    [navigateForTenant, onEnsureAuthorizedData, onLogin, state.tenants]
  );

  // Consume pending Google redirect result (if returning from redirect login on mobile/safari)
  useEffect(() => {
    let active = true;
    consumePendingGoogleRedirect()
      .then((res) => {
        if (!active) return;
        if (res.user) {
          void handleAuthenticated(res.user);
        } else if (res.error) {
          const msg = translateFirebaseAuthError(res.error);
          if (msg) setRedirectError(msg);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [handleAuthenticated]);

  // Auto-redirect already-signed-in users away from /login
  useEffect(() => {
    if (!authReady || !session || handlingAuthRef.current) return;
    if (session.role === 'master') {
      navigateTo('/master-admin', { replace: true });
    } else if (session.role === 'tenant') {
      navigateForTenant();
    }
  }, [authReady, navigateForTenant, session]);

  return (
    <div className="min-h-screen bg-white lg:bg-[#fff9f5] lg:flex lg:flex-col lg:py-8 lg:px-6">
      <AuthLoginPortal
        platformName={state.settings.platformName}
        lang={lang}
        onChangeLang={handleLangChange}
        onAuthenticated={handleAuthenticated}
        onSwitchToRegister={() => navigateTo('/?auth=register')}
        onClose={() => navigateTo('/')}
        initialEmail={ssoInitialEmail}
        externalError={redirectError}
      />
    </div>
  );
};
