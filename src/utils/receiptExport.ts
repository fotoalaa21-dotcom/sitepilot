import { AppLanguage, BookingStatus, PublicBookingReceipt, VisitType } from '../types';

export interface ReceiptStatusMeta {
  title: string;
  subtitle: string;
  badgeBg: string;
  badgeText: string;
  canvasAccent: string;
}

export function getBookingStatusPresentation(
  status: BookingStatus,
  lang: AppLanguage = 'ar'
): ReceiptStatusMeta {
  if (status === 'confirmed') {
    return {
      title:
        lang === 'tr'
          ? 'Randevunuz Onaylandı ✅'
          : lang === 'en'
          ? 'Booking Confirmed ✅'
          : 'تم تأكيد الحجز ✅',
      subtitle:
        lang === 'tr'
          ? 'Randevunuz işletme tarafından onaylanmıştır.'
          : lang === 'en'
          ? 'Your appointment has been officially confirmed.'
          : 'تم اعتماد وتأكيد موعدك بنجاح. نتطلع لاستقبالك.',
      badgeBg: 'bg-emerald-500/15 border-emerald-500/40',
      badgeText: 'text-emerald-500',
      canvasAccent: '#059669',
    };
  }
  if (status === 'completed') {
    return {
      title:
        lang === 'tr'
          ? 'Randevu Tamamlandı'
          : lang === 'en'
          ? 'Appointment Completed'
          : 'تم إكمال الموعد',
      subtitle:
        lang === 'tr'
          ? 'Ziyaretiniz için teşekkür ederiz.'
          : lang === 'en'
          ? 'Thank you for your visit.'
          : 'شكراً لزيارتكم، تم إكمال هذا الموعد بنجاح.',
      badgeBg: 'bg-sky-500/15 border-sky-500/40',
      badgeText: 'text-sky-500',
      canvasAccent: '#0284c7',
    };
  }
  if (status === 'cancelled') {
    return {
      title:
        lang === 'tr'
          ? 'Randevu İptal Edildi'
          : lang === 'en'
          ? 'Booking Cancelled'
          : 'تم إلغاء الحجز',
      subtitle:
        lang === 'tr'
          ? 'Bu randevu iptal edilmiş ve saat tekrar açılmıştır.'
          : lang === 'en'
          ? 'This appointment has been cancelled and the slot is released.'
          : 'تم إلغاء هذا الحجز وإعادة إتاحة الموعد.',
      badgeBg: 'bg-rose-500/15 border-rose-500/40',
      badgeText: 'text-rose-500',
      canvasAccent: '#e11d48',
    };
  }
  // Default: pending
  return {
    title:
      lang === 'tr'
        ? 'Randevu Talebiniz Alındı'
        : lang === 'en'
        ? 'Booking Request Received'
        : 'تم استلام طلب الحجز',
    subtitle:
      lang === 'tr'
        ? 'Talebiniz kaydedildi; işletme onayı bekleniyor.'
        : lang === 'en'
        ? 'Your request is saved and awaiting business confirmation.'
        : 'تم حفظ طلبك بنجاح وبانتظار مراجعة وتأكيد صاحب الموقع.',
    badgeBg: 'bg-amber-500/15 border-amber-500/40',
    badgeText: 'text-amber-500',
    canvasAccent: '#d97706',
  };
}

export function formatReceiptVisitType(visitType?: VisitType, lang: AppLanguage = 'ar'): string {
  if (!visitType) {
    return lang === 'tr' ? 'Yerinde Ziyaret' : lang === 'en' ? 'In-Person' : 'حضوري في المقر';
  }
  if (lang === 'tr') {
    if (visitType === 'online') return 'Online Görüşme';
    if (visitType === 'home_visit') return 'Adrese Ziyaret';
    return 'Yerinde Ziyaret';
  }
  if (lang === 'en') {
    if (visitType === 'online') return 'Online Session';
    if (visitType === 'home_visit') return 'Home Visit';
    return 'In-Person';
  }
  if (visitType === 'online') return 'جلسة أونلاين';
  if (visitType === 'home_visit') return 'زيارة منزلية';
  return 'حضوري في المقر';
}

export function formatReceiptPrice(receipt: PublicBookingReceipt, lang: AppLanguage = 'ar'): string {
  if (receipt.priceTRY > 0) {
    return receipt.priceUSD > 0
      ? `${receipt.priceTRY} TRY ($${receipt.priceUSD})`
      : `${receipt.priceTRY} TRY`;
  }
  if (receipt.priceUSD > 0) {
    return `$${receipt.priceUSD}`;
  }
  return lang === 'tr' ? 'Ücretsiz / Belirtilmedi' : lang === 'en' ? 'Free / On-site' : 'حسب التقييم / مجاني';
}

export function buildBookingSummaryText(
  receipt: PublicBookingReceipt,
  receiptUrl?: string,
  lang: AppLanguage = 'ar'
): string {
  const statusMeta = getBookingStatusPresentation(receipt.status, lang);
  const priceText = formatReceiptPrice(receipt, lang);
  const visitText = formatReceiptVisitType(receipt.visitType, lang);

  if (lang === 'en') {
    return [
      `Booking Receipt — ${receipt.tenantName}`,
      `Status: ${statusMeta.title}`,
      `Reference: ${receipt.referenceCode}`,
      `Customer: ${receipt.customerDisplayName}`,
      `Service: ${receipt.serviceTitle}`,
      receipt.staffMemberName ? `Specialist: ${receipt.staffMemberName}` : '',
      `Visit Type: ${visitText}`,
      `Date: ${receipt.date}`,
      `Time: ${receipt.time}`,
      `Duration: ${receipt.serviceDuration} min`,
      `Price: ${priceText}`,
      receipt.notes ? `Notes: ${receipt.notes}` : '',
      receiptUrl ? `Receipt Link: ${receiptUrl}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `إيصال حجز — ${receipt.tenantName}`,
    `الحالة: ${statusMeta.title}`,
    `رقم الحجز: ${receipt.referenceCode}`,
    `اسم العميل: ${receipt.customerDisplayName}`,
    `الخدمة: ${receipt.serviceTitle}`,
    receipt.staffMemberName ? `المختص: ${receipt.staffMemberName}` : '',
    `نوع الزيارة: ${visitText}`,
    `التاريخ: ${receipt.date}`,
    `الساعة: ${receipt.time}`,
    `مدة الخدمة: ${receipt.serviceDuration} دقيقة`,
    `السعر: ${priceText}`,
    receipt.notes ? `الملاحظات: ${receipt.notes}` : '',
    receiptUrl ? `رابط الإيصال الآمن: ${receiptUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Builds an optional WhatsApp share link ONLY for explicit user clicks (never auto-sent).
 */
export function buildOptionalWhatsappShareUrl(
  whatsappNumber: string | undefined,
  receipt: PublicBookingReceipt,
  receiptUrl?: string,
  lang: AppLanguage = 'ar'
): string {
  const summary = buildBookingSummaryText(receipt, receiptUrl, lang);
  const cleanDigits = (whatsappNumber || '').replace(/[^0-9]/g, '');
  if (cleanDigits.length >= 7) {
    return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(summary)}`;
  }
  return `https://wa.me/?text=${encodeURIComponent(summary)}`;
}

/**
 * Wraps raw JPEG bytes into a standards-compliant single-page PDF 1.4 binary.
 * Guarantees crisp Arabic/RTL typography via Canvas 2D without external font-embedding glitches.
 */
export function buildSinglePagePdfFromJpeg(
  jpegBytes: Uint8Array,
  imageWidthPx: number,
  imageHeightPx: number
): Uint8Array {
  const enc = new TextEncoder();
  // Fit neatly onto A4 portrait (595.28 x 841.89 pt) with 24pt margin
  const pageW = 595.28;
  const pageH = 841.89;
  const margin = 24;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2;
  const scale = Math.min(maxW / imageWidthPx, maxH / imageHeightPx);
  const drawW = (imageWidthPx * scale).toFixed(2);
  const drawH = (imageHeightPx * scale).toFixed(2);
  const drawX = ((pageW - Number(drawW)) / 2).toFixed(2);
  const drawY = ((pageH - Number(drawH)) / 2).toFixed(2);

  const contentStream = `q\n${drawW} 0 0 ${drawH} ${drawX} ${drawY} cm\n/Im0 Do\nQ\n`;
  const contentBytes = enc.encode(contentStream);

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let byteOffset = 0;

  const pushStr = (s: string) => {
    const b = enc.encode(s);
    chunks.push(b);
    byteOffset += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    byteOffset += b.length;
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // Obj 1: Catalog
  offsets.push(byteOffset);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Obj 2: Pages
  offsets.push(byteOffset);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // Obj 3: Page
  offsets.push(byteOffset);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // Obj 4: Image XObject (DCTDecode / JPEG)
  offsets.push(byteOffset);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imageWidthPx} /Height ${imageHeightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  // Obj 5: Content Stream
  offsets.push(byteOffset);
  pushStr(`5 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
  pushBytes(contentBytes);
  pushStr('endstream\nendobj\n');

  const xrefOffset = byteOffset;
  pushStr(`xref\n0 ${offsets.length}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i += 1) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  const out = new Uint8Array(byteOffset);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function renderReceiptToCanvas(
  receipt: PublicBookingReceipt,
  receiptUrl?: string,
  lang: AppLanguage = 'ar'
): HTMLCanvasElement {
  const width = 1000;
  const height = 1420;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const isLTR = lang === 'en' || lang === 'tr';
  const statusMeta = getBookingStatusPresentation(receipt.status, lang);
  const accent = receipt.tenantAccentColor || '#059669';
  const fontStack = 'Cairo, Tajawal, system-ui, -apple-system, sans-serif';

  // Background
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  // Outer Invoice Sheet
  drawRoundedRect(ctx, 44, 44, width - 88, height - 88, 28);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#e2e8f0';
  ctx.stroke();

  // Top Accent Header Bar
  ctx.save();
  drawRoundedRect(ctx, 44, 44, width - 88, 210, 28);
  ctx.clip();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(44, 44, width - 88, 210);
  ctx.fillStyle = accent;
  ctx.fillRect(44, 44, width - 88, 12);
  ctx.restore();

  // Logo badge
  const logoX = isLTR ? 88 : width - 178;
  drawRoundedRect(ctx, logoX, 92, 90, 90, 20);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 34px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((receipt.tenantLogoInitials || 'AR').slice(0, 3), logoX + 45, 138);

  // Site name & subtitle
  ctx.direction = isLTR ? 'ltr' : 'rtl';
  ctx.textAlign = isLTR ? 'left' : 'right';
  const headerTextX = isLTR ? 202 : width - 202;
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 34px ${fontStack}`;
  ctx.fillText(receipt.tenantName, headerTextX, 118);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `600 20px ${fontStack}`;
  ctx.fillText(
    `${lang === 'en' ? 'Official Booking Invoice' : 'فاتورة وتأكيد حجز رسمي'}${receipt.tenantCity ? ` · ${receipt.tenantCity}` : ''}`,
    headerTextX,
    160
  );

  // Reference pill in header
  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 18px monospace`;
  ctx.fillText(`# ${receipt.referenceCode}`, headerTextX, 198);

  // Status Banner
  drawRoundedRect(ctx, 88, 286, width - 176, 114, 18);
  ctx.fillStyle = `${statusMeta.canvasAccent}14`;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = `${statusMeta.canvasAccent}55`;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = statusMeta.canvasAccent;
  ctx.font = `800 30px ${fontStack}`;
  ctx.fillText(statusMeta.title, width / 2, 326);
  ctx.fillStyle = '#475569';
  ctx.font = `600 19px ${fontStack}`;
  ctx.fillText(statusMeta.subtitle, width / 2, 368);

  // Invoice Details Rows
  const rows: Array<[string, string]> = [
    [lang === 'en' ? 'Booking Reference' : 'رقم الحجز', receipt.referenceCode],
    [lang === 'en' ? 'Customer Name' : 'اسم العميل', receipt.customerDisplayName],
    [lang === 'en' ? 'Service' : 'الخدمة', receipt.serviceTitle],
    [
      lang === 'en' ? 'Specialist' : 'المختص',
      receipt.staffMemberName || (lang === 'en' ? 'Any Available Specialist' : 'أقرب مختص متاح'),
    ],
    [lang === 'en' ? 'Visit Type' : 'نوع الزيارة', formatReceiptVisitType(receipt.visitType, lang)],
    [lang === 'en' ? 'Date' : 'التاريخ', receipt.date],
    [lang === 'en' ? 'Time' : 'الساعة', receipt.time],
    [
      lang === 'en' ? 'Service Duration' : 'مدة الخدمة',
      `${receipt.serviceDuration} ${lang === 'en' ? 'minutes' : 'دقيقة'}`,
    ],
    [lang === 'en' ? 'Price' : 'السعر', formatReceiptPrice(receipt, lang)],
    [
      lang === 'en' ? 'Notes' : 'الملاحظات',
      receipt.notes || (lang === 'en' ? 'No additional notes' : 'لا توجد ملاحظات إضافية'),
    ],
  ];

  let y = 446;
  const rowH = 74;
  const labelX = isLTR ? 110 : width - 110;
  const valueX = isLTR ? width - 110 : 110;

  rows.forEach(([label, value], idx) => {
    if (idx % 2 === 0) {
      drawRoundedRect(ctx, 88, y - 26, width - 176, rowH - 8, 12);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
    }

    ctx.direction = isLTR ? 'ltr' : 'rtl';
    ctx.textAlign = isLTR ? 'left' : 'right';
    ctx.fillStyle = '#64748b';
    ctx.font = `700 21px ${fontStack}`;
    ctx.fillText(label, labelX, y + 8);

    ctx.textAlign = isLTR ? 'right' : 'left';
    ctx.fillStyle = label.includes('السعر') || label.includes('Price') ? accent : '#0f172a';
    ctx.font = `800 22px ${fontStack}`;
    const trimmedVal = value.length > 46 ? `${value.slice(0, 45)}…` : value;
    ctx.fillText(trimmedVal, valueX, y + 8);

    y += rowH;
  });

  // Footer Separator & Verification Info
  ctx.strokeStyle = '#cbd5e1';
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(88, 1218);
  ctx.lineTo(width - 88, 1218);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748b';
  ctx.font = `600 18px ${fontStack}`;
  ctx.fillText(
    lang === 'en'
      ? `Issued on ${receipt.createdAt} · Verified Electronic Receipt`
      : `تاريخ الإصدار: ${receipt.createdAt} · إيصال حجز إلكتروني موثّق`,
    width / 2,
    1262
  );

  if (receiptUrl) {
    ctx.fillStyle = '#0f172a';
    ctx.font = `600 15px monospace`;
    const shortUrl = receiptUrl.length > 78 ? `${receiptUrl.slice(0, 77)}…` : receiptUrl;
    ctx.fillText(shortUrl, width / 2, 1304);
  }

  return canvas;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportReceiptAsPng(
  receipt: PublicBookingReceipt,
  receiptUrl?: string,
  lang: AppLanguage = 'ar'
): Promise<Blob> {
  const canvas = renderReceiptToCanvas(receipt, receiptUrl, lang);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('PNG export failed'));
    }, 'image/png');
  });
  triggerBlobDownload(blob, `booking-receipt-${receipt.referenceCode || 'receipt'}.png`);
  return blob;
}

export async function exportReceiptAsPdf(
  receipt: PublicBookingReceipt,
  receiptUrl?: string,
  lang: AppLanguage = 'ar'
): Promise<Blob> {
  const canvas = renderReceiptToCanvas(receipt, receiptUrl, lang);
  const jpegBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('JPEG rendering for PDF failed'));
      },
      'image/jpeg',
      0.94
    );
  });
  const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
  const pdfBytes = buildSinglePagePdfFromJpeg(jpegBytes, canvas.width, canvas.height);
  const pdfBuffer = pdfBytes.buffer.slice(
    pdfBytes.byteOffset,
    pdfBytes.byteOffset + pdfBytes.byteLength
  ) as ArrayBuffer;
  const pdfBlob = new Blob([pdfBuffer], { type: 'application/pdf' });
  triggerBlobDownload(pdfBlob, `booking-receipt-${receipt.referenceCode || 'receipt'}.pdf`);
  return pdfBlob;
}
