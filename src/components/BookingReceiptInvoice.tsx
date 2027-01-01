import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { AppLanguage, PublicBookingReceipt } from '../types';
import {
  buildBookingSummaryText,
  buildOptionalWhatsappShareUrl,
  exportReceiptAsPdf,
  exportReceiptAsPng,
  formatReceiptPrice,
  formatReceiptVisitType,
  getBookingStatusPresentation,
} from '../utils/receiptExport';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileDown,
  Home,
  ImageDown,
  Link2,
  Loader2,
  MessageCircle,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react';

interface BookingReceiptInvoiceProps {
  receipt: PublicBookingReceipt;
  receiptUrl?: string;
  lang?: AppLanguage;
  isDark?: boolean;
  onReturnHome: () => void;
  onBookAnother?: () => void;
  onRefreshStatus?: () => void;
  refreshing?: boolean;
}

export const BookingReceiptInvoice: React.FC<BookingReceiptInvoiceProps> = ({
  receipt,
  receiptUrl,
  lang = 'ar',
  isDark = true,
  onReturnHome,
  onBookAnother,
  onRefreshStatus,
  refreshing = false,
}) => {
  const [copiedDetails, setCopiedDetails] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [exportError, setExportError] = useState('');

  const isLTR = lang === 'en' || lang === 'tr';
  const tr = (ar: string, trText: string, enText: string) =>
    lang === 'tr' ? trText : lang === 'en' ? enText : ar;

  const statusMeta = getBookingStatusPresentation(receipt.status, lang);
  const accent = receipt.tenantAccentColor || '#059669';
  const optionalWhatsappHref = buildOptionalWhatsappShareUrl(
    receipt.tenantWhatsapp,
    receipt,
    receiptUrl,
    lang
  );

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const subSurface = isDark
    ? 'bg-slate-950/70 border-slate-800'
    : 'bg-slate-50 border-slate-200';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';
  const borderCol = isDark ? 'border-slate-800' : 'border-slate-200';

  const handleDownloadPdf = async () => {
    setExportError('');
    setExportingPdf(true);
    try {
      await exportReceiptAsPdf(receipt, receiptUrl, lang);
    } catch {
      setExportError(
        tr('تعذّر تحميل ملف PDF، حاول مجدداً.', 'PDF indirilemedi.', 'Failed to export PDF.')
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handleDownloadPng = async () => {
    setExportError('');
    setExportingPng(true);
    try {
      await exportReceiptAsPng(receipt, receiptUrl, lang);
    } catch {
      setExportError(
        tr('تعذّر حفظ صورة PNG، حاول مجدداً.', 'PNG kaydedilemedi.', 'Failed to export PNG.')
      );
    } finally {
      setExportingPng(false);
    }
  };

  const handleCopyDetails = async () => {
    const text = buildBookingSummaryText(receipt, receiptUrl, lang);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDetails(true);
      window.setTimeout(() => setCopiedDetails(false), 2400);
    } catch {
      setExportError(tr('تعذّر النسخ تلقائياً.', 'Kopyalanamadı.', 'Copy failed.'));
    }
  };

  const handleCopyLink = async () => {
    if (!receiptUrl) return;
    try {
      await navigator.clipboard.writeText(receiptUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      dir={isLTR ? 'ltr' : 'rtl'}
      className={`max-w-2xl mx-auto rounded-2xl border overflow-hidden shadow-2xl ${cardSurface}`}
    >
      {/* Invoice Header with Site Logo & Accent Bar */}
      <div className="relative bg-slate-950 text-white px-6 sm:px-8 pt-6 pb-7">
        <div className="absolute inset-x-0 top-0 h-1.5" style={{ backgroundColor: accent }} />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {receipt.tenantCoverImage ? (
              <img
                src={receipt.tenantCoverImage}
                alt={receipt.tenantName}
                loading="lazy"
                decoding="async"
                className="w-12 h-12 rounded-xl object-cover border border-white/15 shrink-0"
              />
            ) : (
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-black text-lg shrink-0 shadow-lg"
                style={{ backgroundColor: accent }}
              >
                {(receipt.tenantLogoInitials || receipt.tenantName.slice(0, 2)).slice(0, 3)}
              </div>
            )}
            <div>
              <h3 className="text-base sm:text-lg font-extrabold leading-tight">
                {receipt.tenantName}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {tr('فاتورة وتأكيد حجز إلكتروني', 'Resmi Randevu Faturası', 'Official Booking Invoice')}
                {receipt.tenantCity ? ` · ${receipt.tenantCity}` : ''}
              </p>
            </div>
          </div>

          <div className="text-end">
            <p className="text-[11px] text-slate-400">
              {tr('رقم الحجز', 'Referans No', 'Booking Ref')}
            </p>
            <p className="font-mono-num text-base font-black tracking-wide text-amber-400">
              {receipt.referenceCode}
            </p>
          </div>
        </div>
      </div>

      {/* Real Booking Status Banner (pending vs confirmed vs completed vs cancelled) */}
      <div className="px-6 sm:px-8 pt-6">
        <div
          className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 ${statusMeta.badgeBg}`}
        >
          <div className="flex items-center gap-3">
            {receipt.status === 'confirmed' || receipt.status === 'completed' ? (
              <CheckCircle2 className={`w-6 h-6 shrink-0 ${statusMeta.badgeText}`} />
            ) : receipt.status === 'cancelled' ? (
              <XCircle className={`w-6 h-6 shrink-0 ${statusMeta.badgeText}`} />
            ) : (
              <Clock className={`w-6 h-6 shrink-0 ${statusMeta.badgeText}`} />
            )}
            <div>
              <p className={`text-sm sm:text-base font-extrabold ${statusMeta.badgeText}`}>
                {statusMeta.title}
              </p>
              <p className={`text-xs mt-0.5 ${mutedText}`}>{statusMeta.subtitle}</p>
            </div>
          </div>

          {onRefreshStatus && (
            <button
              type="button"
              disabled={refreshing}
              onClick={onRefreshStatus}
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 ${borderCol}`}
            >
              {refreshing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{tr('تحديث الحالة', 'Durumu Yenile', 'Refresh Status')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Invoice Structured Line Items (All 12 Required Fields) */}
      <div className="px-6 sm:px-8 py-6 space-y-5">
        <dl className={`divide-y ${borderCol} rounded-xl border ${subSurface} overflow-hidden text-xs sm:text-sm`}>
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <dt className={mutedText}>{tr('رقم الحجز', 'Randevu Kodu', 'Booking Number')}</dt>
            <dd className="font-mono-num font-extrabold">{receipt.referenceCode}</dd>
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <dt className={mutedText}>{tr('اسم العميل', 'Müşteri Adı', 'Customer Name')}</dt>
            <dd className="font-bold">{receipt.customerDisplayName}</dd>
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <dt className={mutedText}>{tr('الخدمة', 'Hizmet', 'Service')}</dt>
            <dd className="font-extrabold">{receipt.serviceTitle}</dd>
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <dt className={mutedText}>{tr('المختص', 'Uzman', 'Specialist')}</dt>
            <dd className="font-semibold inline-flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-amber-500" />
              <span>
                {receipt.staffMemberName ||
                  tr('أقرب مختص متاح', 'Müsait Uzman', 'Any Available Specialist')}
              </span>
            </dd>
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <dt className={mutedText}>{tr('نوع الزيارة', 'Görüşme Türü', 'Visit Type')}</dt>
            <dd className="font-semibold">{formatReceiptVisitType(receipt.visitType, lang)}</dd>
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <dt className={mutedText}>{tr('التاريخ', 'Tarih', 'Date')}</dt>
            <dd className="font-mono-num font-extrabold">{receipt.date}</dd>
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <dt className={mutedText}>{tr('الساعة', 'Saat', 'Time')}</dt>
            <dd className="font-mono-num font-extrabold">{receipt.time}</dd>
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <dt className={mutedText}>{tr('مدة الخدمة', 'Hizmet Süresi', 'Duration')}</dt>
            <dd className="font-mono-num font-bold">
              {receipt.serviceDuration} {tr('دقيقة', 'dk', 'min')}
            </dd>
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <dt className={mutedText}>{tr('السعر', 'Ücret', 'Price')}</dt>
            <dd dir="ltr" className="font-mono-num font-black text-base" style={{ color: accent }}>
              {formatReceiptPrice(receipt, lang)}
            </dd>
          </div>
          <div className="px-4 py-3 flex items-start justify-between gap-4">
            <dt className={`${mutedText} shrink-0`}>{tr('الملاحظات', 'Notlar', 'Notes')}</dt>
            <dd className="font-medium leading-relaxed">
              {receipt.notes || tr('لا توجد ملاحظات إضافية', 'Ek not yok', 'No additional notes')}
            </dd>
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <dt className={mutedText}>{tr('حالة الحجز الحقيقية', 'Güncel Durum', 'Live Status')}</dt>
            <dd className={`font-extrabold ${statusMeta.badgeText}`}>{statusMeta.title}</dd>
          </div>
        </dl>

        {/* Secure Receipt Verification Link & QR */}
        {receiptUrl && (
          <div className={`rounded-xl border p-4 flex flex-col sm:flex-row items-center justify-between gap-4 ${subSurface}`}>
            <div className="space-y-1.5 text-xs flex-1 min-w-0 w-full">
              <div className="flex items-center gap-1.5 font-extrabold">
                <Link2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>
                  {tr(
                    'رابط إيصال التأكيد الآمن (يتحدث تلقائياً عند تأكيد الموعد)',
                    'Güvenli Randevu Doğrulama Bağlantısı',
                    'Secure Live Receipt Link'
                  )}
                </span>
              </div>
              <p className={`font-mono-num text-[11px] truncate ${mutedText}`}>{receiptUrl}</p>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-500 hover:underline"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>
                  {copiedLink
                    ? tr('تم نسخ الرابط الآمن', 'Bağlantı kopyalandı', 'Link Copied')
                    : tr('نسخ رابط الإيصال لمتابعة الحالة لاحقاً', 'Bağlantıyı Kopyala', 'Copy Receipt Link')}
                </span>
              </button>
            </div>
            <div className="p-2 rounded-lg bg-white shrink-0 border border-slate-200">
              <QRCodeSVG value={receiptUrl} size={74} level="M" />
            </div>
          </div>
        )}

        {exportError && (
          <p className="text-xs text-rose-500 font-bold text-center">{exportError}</p>
        )}

        {/* Primary Invoice Export & Share Buttons (Zero Auto-WhatsApp) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <button
            type="button"
            disabled={exportingPdf}
            onClick={handleDownloadPdf}
            className="py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-white border border-slate-700 font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {exportingPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4 text-rose-400" />}
            <span>{tr('تحميل PDF', 'PDF İndir', 'Download PDF')}</span>
          </button>

          <button
            type="button"
            disabled={exportingPng}
            onClick={handleDownloadPng}
            className="py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-white border border-slate-700 font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {exportingPng ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageDown className="w-4 h-4 text-sky-400" />}
            <span>{tr('حفظ PNG', 'PNG Kaydet', 'Save PNG')}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyDetails}
            className={`py-2.5 px-3 rounded-xl border font-extrabold inline-flex items-center justify-center gap-1.5 ${borderCol}`}
          >
            {copiedDetails ? (
              <Check className="w-4 h-4 text-emerald-500" />
            ) : (
              <Copy className="w-4 h-4 text-amber-500" />
            )}
            <span>
              {copiedDetails
                ? tr('تم النسخ!', 'Kopyalandı!', 'Copied!')
                : tr('نسخ التفاصيل', 'Detayları Kopyala', 'Copy Details')}
            </span>
          </button>

          <a
            href={optionalWhatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold inline-flex items-center justify-center gap-1.5"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{tr('مشاركة واتساب', 'WhatsApp Paylaş', 'Share WhatsApp')}</span>
          </a>
        </div>

        {/* Footer Navigation Buttons */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1 text-xs">
          <button
            type="button"
            onClick={onReturnHome}
            className="flex-1 py-3 px-4 rounded-xl text-white font-extrabold inline-flex items-center justify-center gap-2"
            style={{ backgroundColor: accent }}
          >
            <Home className="w-4 h-4" />
            <span>{tr('العودة للصفحة الرئيسية', 'Ana Sayfaya Dön', 'Return to Home')}</span>
          </button>

          {onBookAnother && (
            <button
              type="button"
              onClick={onBookAnother}
              className={`py-3 px-5 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 ${borderCol}`}
            >
              <Calendar className="w-4 h-4" />
              <span>{tr('حجز موعد آخر', 'Yeni Randevu', 'Book Another')}</span>
            </button>
          )}
        </div>

        <p className={`text-[11px] text-center flex items-center justify-center gap-1.5 ${mutedText}`}>
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>
            {tr(
              'مشاركة واتساب اختيارية بالكامل — تم حفظ حجزك سحابياً بنجاح.',
              'WhatsApp paylaşımı isteğe bağlıdır — randevunuz güvenle kaydedildi.',
              'WhatsApp sharing is completely optional — your booking is safely saved.'
            )}
          </span>
        </p>
      </div>
    </div>
  );
};
