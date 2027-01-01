import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { AppLanguage, AuthSession, PlatformState } from '../types';
import { MASTER_ADMIN_EMAIL } from '../store/platformStore';
import { isSuperAdminUser } from '../firebase';
import { resolveInitialLanguage, saveLanguagePreference } from '../utils/formatters';
import {
  buildDashboardBookingUrl,
  consumePostLoginRedirect,
  navigateTo,
} from '../utils/router';
import { AuthLoginPortal } from '../components/AuthLoginPortal';

interface LoginPageProps {
  state: PlatformState;
  onLogin: (session: AuthSession) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ state, onLogin }) => {
  const [lang, setLang] = useState<AppLanguage>(() =>
    resolveInitialLanguage('sp_platform_lang', ['ar', 'tr', 'en'], 'ar')
  );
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

  const handleLangChange = (nextLang: AppLanguage) => {
    setLang(nextLang);
    saveLanguagePreference('sp_platform_lang', nextLang);
  };

  const handleAuthenticated = (fbUser: User) => {
    if (isSuperAdminUser(fbUser)) {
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
    const matchedTenant = state.tenants.find(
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
      return;
    }

    onLogin({
      role: 'user',
      uid: fbUser.uid,
      email: fbUser.email || '',
      name: fbUser.displayName || fbUser.email?.split('@')[0] || 'مستخدم',
    });
    navigateTo('/?auth=register');
  };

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
      />
    </div>
  );
};
