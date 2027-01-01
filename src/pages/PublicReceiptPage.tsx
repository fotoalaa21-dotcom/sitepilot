import React, { useCallback, useEffect, useState } from 'react';
import { PublicBookingReceipt } from '../types';
import { fetchPublicBookingReceipt } from '../utils/bookingEngine';
import { buildBookingUrl, buildReceiptUrl, navigateTo } from '../utils/router';
import { BookingReceiptInvoice } from '../components/BookingReceiptInvoice';
import { Home, Loader2, ShieldAlert } from 'lucide-react';

interface PublicReceiptPageProps {
  token: string;
}

export const PublicReceiptPage: React.FC<PublicReceiptPageProps> = ({ token }) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [receipt, setReceipt] = useState<PublicBookingReceipt | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [errorReason, setErrorReason] = useState<'invalid_token' | 'not_found' | 'revoked' | 'error' | null>(null);

  const loadReceipt = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg('');
      setErrorReason(null);

      // Single Firestore getDoc read — zero polling, zero list queries
      const res = await fetchPublicBookingReceipt(token);
      if (res.ok) {
        setReceipt(res.receipt);
      } else {
        setReceipt(null);
        setErrorMsg(res.error);
        setErrorReason(res.reason);
      }

      setLoading(false);
      setRefreshing(false);
    },
    [token]
  );

  useEffect(() => {
    void loadReceipt(false);
  }, [loadReceipt]);

  const handleReturnHome = () => {
    if (receipt?.tenantSlug) {
      navigateTo(buildBookingUrl(receipt.tenantSlug));
    } else {
      navigateTo('/');
    }
  };

  return (
    <main id="main-content" dir="rtl" className="min-h-screen bg-slate-950 text-slate-100 py-10 px-4">
      {loading ? (
        <div className="max-w-md mx-auto mt-20 rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center space-y-3">
          <Loader2 className="w-8 h-8 mx-auto text-emerald-500 animate-spin" />
          <p className="text-sm font-bold text-slate-200">جاري التحقق من إيصال الحجز الآمن...</p>
        </div>
      ) : receipt ? (
        <BookingReceiptInvoice
          receipt={receipt}
          receiptUrl={buildReceiptUrl(receipt.token)}
          lang="ar"
          isDark
          onReturnHome={handleReturnHome}
          onRefreshStatus={() => void loadReceipt(true)}
          refreshing={refreshing}
        />
      ) : (
        <div className="max-w-md mx-auto mt-16 rounded-2xl border border-rose-500/30 bg-slate-900 p-8 text-center space-y-4 shadow-2xl">
          <ShieldAlert className="w-12 h-12 mx-auto text-rose-500" />
          <h1 className="text-lg font-extrabold text-white">
            {errorReason === 'revoked'
              ? 'رابط الإيصال ملغى'
              : 'تعذّر عرض إيصال الحجز'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            {errorMsg || 'تأكد من صحة رابط التأكيد المرسل إليك.'}
          </p>
          <button
            type="button"
            onClick={() => navigateTo('/')}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold"
          >
            <Home className="w-4 h-4" />
            <span>العودة للصفحة الرئيسية</span>
          </button>
        </div>
      )}
    </main>
  );
};
