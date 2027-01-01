import React from 'react';
import { Tenant } from '../types';
import { buildBookingUrl } from '../utils/router';
import {
  buildBioCardUrl,
  buildServiceWhatsAppUrl,
  downloadTenantVCard,
} from '../utils/tenantExtras';
import {
  ExternalLink,
  Globe,
  MapPin,
  MessageCircle,
  Phone,
  Share2,
  UserPlus,
} from 'lucide-react';

interface TenantBioCardProps {
  tenant: Tenant;
}

function safeExternalUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const u = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
  } catch {
    return '';
  }
}

export const TenantBioCard: React.FC<TenantBioCardProps> = ({ tenant }) => {
  const accent = /^#[0-9a-fA-F]{6}$/.test(tenant.accentColor || '') ? tenant.accentColor : '#ff6c4c';
  const websiteUrl = tenant.customDomain
    ? `https://${tenant.customDomain}`
    : buildBookingUrl(tenant.slug);
  const bioUrl = buildBioCardUrl(tenant.slug, tenant.customDomain);
  const phoneDigits = (tenant.phone || tenant.whatsapp || '').replace(/[^\d+]/g, '');
  const activeServices = (tenant.services || []).filter((s) => s.active).slice(0, 6);

  const socialItems = [
    { label: 'إنستغرام', url: safeExternalUrl(tenant.socialLinks?.instagram) },
    { label: 'تيك توك', url: safeExternalUrl(tenant.socialLinks?.tiktok) },
    { label: 'فيسبوك', url: safeExternalUrl(tenant.socialLinks?.facebook) },
    { label: 'الموقع على الخريطة', url: safeExternalUrl(tenant.socialLinks?.maps) },
    { label: 'رابط إضافي', url: safeExternalUrl(tenant.socialLinks?.website) },
    { label: 'رابط التواصل', url: safeExternalUrl(tenant.socialUrl) },
  ].filter((item) => Boolean(item.url));

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: tenant.name, url: bioUrl });
      } else {
        await navigator.clipboard.writeText(bioUrl);
      }
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen w-full flex flex-col items-center justify-start px-4 py-8 sm:py-12"
      style={{
        background: `linear-gradient(160deg, ${accent}18 0%, #fffaf6 48%, #f8f9fc 100%)`,
      }}
    >
      <div className="w-full max-w-md bg-white border border-slate-200/80 rounded-3xl overflow-hidden shadow-xl shadow-slate-900/10">
        {/* Cover Header */}
        <div className="relative h-36 w-full overflow-hidden" style={{ backgroundColor: accent }}>
          {tenant.coverImage && (
            <img
              src={tenant.coverImage}
              alt={tenant.name}
              width={800}
              height={450}
              fetchPriority="high"
              decoding="async"
              className="w-full h-full object-cover opacity-85"
              referrerPolicy="no-referrer"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
          <button
            type="button"
            onClick={handleShare}
            aria-label="مشاركة البطاقة"
            className="absolute top-3 end-3 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-900 flex items-center justify-center shadow cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>

        {/* Avatar + Brand Info */}
        <div className="px-6 pb-6 -mt-10 relative z-10 text-center space-y-4">
          <div
            className="w-20 h-20 mx-auto rounded-2xl border-4 border-white shadow-lg flex items-center justify-center text-white text-2xl font-extrabold"
            style={{ backgroundColor: accent }}
          >
            {tenant.logoInitials || tenant.name.slice(0, 2)}
          </div>

          <div className="space-y-1">
            <h1 className="text-xl font-extrabold text-slate-900">{tenant.name}</h1>
            <p className="text-xs font-semibold text-slate-500">{tenant.category}</p>
            {(tenant.tagline || tenant.description) && (
              <p className="text-xs text-slate-600 leading-relaxed pt-1">
                {tenant.tagline || tenant.description.slice(0, 140)}
              </p>
            )}
            {(tenant.city || tenant.address) && (
              <p className="text-[11px] text-slate-500 inline-flex items-center justify-center gap-1 pt-1">
                <MapPin className="w-3.5 h-3.5" style={{ color: accent }} />
                <span>{[tenant.city, tenant.address].filter(Boolean).join(' — ')}</span>
              </p>
            )}
          </div>

          {/* Primary Actions */}
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => downloadTenantVCard(tenant, websiteUrl, bioUrl)}
              className="w-full py-3.5 px-4 rounded-2xl text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-md transition-transform active:scale-[0.99] cursor-pointer"
              style={{ backgroundColor: accent }}
            >
              <UserPlus className="w-4 h-4" />
              <span>حفظ جهة الاتصال (vCard)</span>
            </button>

            <a
              href={buildServiceWhatsAppUrl(tenant, null, websiteUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>تواصل مباشر عبر واتساب</span>
            </a>

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={websiteUrl}
                className="py-3 px-3 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Globe className="w-4 h-4" style={{ color: accent }} />
                <span>الموقع الكامل</span>
              </a>

              {phoneDigits ? (
                <a
                  href={`tel:${phoneDigits}`}
                  className="py-3 px-3 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Phone className="w-4 h-4 text-emerald-600" />
                  <span>اتصال هاتفي</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={handleShare}
                  className="py-3 px-3 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Share2 className="w-4 h-4 text-slate-600" />
                  <span>مشاركة البطاقة</span>
                </button>
              )}
            </div>
          </div>

          {/* Quick Services to WhatsApp */}
          {activeServices.length > 0 && (
            <div className="pt-4 border-t border-slate-200/80 text-start space-y-2.5">
              <p className="text-xs font-extrabold text-slate-700">اطلب خدمة مباشرة عبر واتساب:</p>
              <div className="space-y-1.5">
                {activeServices.map((srv) => (
                  <a
                    key={srv.id}
                    href={buildServiceWhatsAppUrl(tenant, srv, websiteUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full p-3 rounded-xl border border-slate-200 hover:border-emerald-400 bg-slate-50 hover:bg-emerald-50/50 flex items-center justify-between gap-2 transition-colors"
                  >
                    <span className="text-xs font-bold text-slate-800 truncate">{srv.title}</span>
                    <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Social Links */}
          {socialItems.length > 0 && (
            <div className="pt-4 border-t border-slate-200/80 space-y-2">
              <p className="text-xs font-extrabold text-slate-700">حسابات التواصل:</p>
              <div className="grid grid-cols-2 gap-2">
                {socialItems.map((s) => (
                  <a
                    key={s.label}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span className="truncate">{s.label}</span>
                    <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
