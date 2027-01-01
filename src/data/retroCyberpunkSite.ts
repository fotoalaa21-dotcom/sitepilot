import { SignatureSiteContext, sharedRuntimeScript } from './signatureSitesPart1';

function esc(val: string): string {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Retro Cyberpunk Arena & Tech Studio Template
 * Features chamfered geometry, subtle scanline grid canvas, focused cyan + amber accents,
 * full AR / TR / EN runtime translation, interactive zone tabs, and direct reservation form.
 * Marker: retro-cyberpunk-v3
 */
export function buildRetroCyberpunkHtml(ctx: SignatureSiteContext): string {
  const heroImg = esc(ctx.coverImage || '/stock/sig-cyberpunk.webp');
  const waDigits = (ctx.whatsapp || ctx.phone || '').replace(/[^0-9]/g, '') || '905348881234';
  const i18n = {
    ar: {
      brand: ctx.nameAR,
      navZones: 'المناطق',
      navPasses: 'الباقات',
      navEvents: 'البطولات',
      navReserve: 'الحجز',
      ctaTop: 'احجز محطتك',
      kicker: `صالة ألعاب وبث احترافي · ${ctx.city || 'إسطنبول'}`,
      heroTitle: 'محطات لعب فائقة السرعة بتجربة نيون ريترو متكاملة',
      heroDesc:
        'تجهيزات RTX عالية الأداء، شاشات 240Hz، كبائن فرق خاصة، واستوديوهات بث مجهزة لعشاق الألعاب والرياضات الإلكترونية.',
      heroBtnPrimary: 'احجز جلسة الآن',
      heroBtnSecondary: 'استفسار عبر واتساب',
      spec1Val: '240Hz',
      spec1Lbl: 'شاشات OLED احترافية',
      spec2Val: 'RTX 4080',
      spec2Lbl: 'بطاقات رسومية فائقة',
      spec3Val: '10 Gbps',
      spec3Lbl: 'ألياف ضوئية بزمن منخفض',
      spec4Val: '6 غرف VIP',
      spec4Lbl: 'كبائن فرق وبث مغلقة',
      tabsTitle: 'مناطق وتجهيزات الصالة',
      tabsSub: 'اختر القسم لاستعراض المواصفات والخدمات المتوفرة داخل الصالة.',
      tab1: 'محطات اللعب',
      tab2: 'بطولات الأسبوع',
      tab3: 'استوديو البث',
      p1Title: 'صالة المحطات الرئيسية (32 جهازاً)',
      p1Body:
        'مساحة رحبة مع مقاعد إرجونوميك مخصصة لجلسات اللعب الطويلة، لوحات مفاتيح ميكانيكية، وعزل صوتي متوازن.',
      p1Item1: 'معالجات جيل حديث وتبريد هادئ',
      p1Item2: 'ضبط مسبق لأشهر ألعاب المنافسة الجماعية',
      p1Item3: 'خدمة مشروبات وسناكس مباشرة إلى المقعد',
      p2Title: 'دوري الفرق الأسبوعي وجوائز نقدية',
      p2Body:
        'تنظيم بطولات أسبوعية للفرق الخماسية والألعاب القتالية بنظام تصفيات واضح وجدولة مباشرة.',
      p2Item1: 'بطولات كل جمعة وسبت الساعة 8:00 مساءً',
      p2Item2: 'تحكيم تنظيمي وبث مباشر على شاشة الصالة',
      p2Item3: 'رصيد ساعات مجاني وجوائز للفرق الفائزة',
      p3Title: 'غرف البث وصناعة المحتوى (4K)',
      p3Body:
        'كبائن معزولة صوتياً مزودة بكاميرات احترافية، إضاءة نيون قابلة للتخصيص، وميكروفونات بودكاست.',
      p3Item1: 'إضاءة RGB متزامنة قابلة للتعديل بلون علامتك',
      p3Item2: 'ميكسر صوت احترافي واتصال رفع فوري مستقر',
      p3Item3: 'حجز بالساعة لصناع المحتوى والفرق الإعلامية',
      passesEyebrow: 'الباقات والأسعار',
      passesTitle: 'باقات مرنة بالساعة أو لليوم الكامل',
      pass1Tag: 'دخول قياسي',
      pass1Name: 'تذكرة ساعة واحدة — المحطة المفتوحة',
      pass1Desc: 'مناسبة للعب السريع أو التجربة الفردية على أجهزة 240Hz كاملة.',
      pass1Price: '140 ₺ / ساعة',
      pass2Tag: 'الأكثر طلباً',
      pass2Name: 'باقة الليلة الكاملة (6 ساعات)',
      pass2Desc: 'لعب متواصل مع مشروب مجاني وأولوية اختيار المقعد في المنطقة الرئيسية.',
      pass2Price: '590 ₺ / باقة',
      pass3Tag: 'كبار الشخصيات',
      pass3Name: 'غرفة VIP خاصة (5 لاعبين)',
      pass3Desc: 'مقصورة مغلقة مجهزة لتدريب الفرق، السهرات الخاصة، أو البث المشترك.',
      pass3Price: '1,450 ₺ / ساعتان',
      passBtn: 'احجز الباقة',
      formTitle: 'حجز سريع لمحطتك أو غرفتك الخاصة',
      formSub: 'أدخل بياناتك واختر الباقة وسنؤكد لك التوافر فوراً.',
      lblName: 'الاسم الكامل',
      lblPhone: 'رقم الهاتف أو الواتساب',
      lblZone: 'الباقة المطلوبة',
      btnSubmit: 'تأكيد الحجز السريع',
      btnWaInline: 'أو تواصل واحجز مباشرة عبر واتساب',
      formSuccess: 'تم استلام طلب حجزك المبدئي بنجاح! يمكنك المتابعة عبر واتساب للتأكيد الفوري.',
      footerNote: `${ctx.city || 'إسطنبول'} · ${ctx.phone || '+90 534 888 1234'}`,
      footerBrand: 'مشغّل بواسطة منصة SitePilot',
    },
    tr: {
      brand: ctx.nameTR || ctx.nameEN,
      navZones: 'Alanlar',
      navPasses: 'Paketler',
      navEvents: 'Turnuvalar',
      navReserve: 'Rezervasyon',
      ctaTop: 'İstasyon Ayırt',
      kicker: `Espor ve Yayın Arenası · ${ctx.city || 'İstanbul'}`,
      heroTitle: 'Retro Cyberpunk Atmosferinde Yüksek Hızlı Oyun İstasyonları',
      heroDesc:
        'RTX 4080 sistemler, 240Hz OLED ekranlar, özel takım kabinleri ve içerik üreticileri için yayın odaları tek çatı altında.',
      heroBtnPrimary: 'Hemen Rezervasyon Yap',
      heroBtnSecondary: 'WhatsApp ile Sor',
      spec1Val: '240Hz',
      spec1Lbl: 'OLED Espor Ekranları',
      spec2Val: 'RTX 4080',
      spec2Lbl: 'Yüksek Performans GPU',
      spec3Val: '10 Gbps',
      spec3Lbl: 'Düşük Gecikmeli Fiber',
      spec4Val: '6 VIP Oda',
      spec4Lbl: 'Özel Takım & Yayın Alanı',
      tabsTitle: 'Arena Alanları ve Donanım',
      tabsSub: 'İhtiyacınıza uygun bölümü seçerek teknik detayları inceleyin.',
      tab1: 'Oyun İstasyonları',
      tab2: 'Haftalık Turnuva',
      tab3: 'Yayın Stüdyosu',
      p1Title: 'Ana Espor Salonu (32 İstasyon)',
      p1Body:
        'Uzun oyun seansları için ergonomik koltuklar, mekanik klavyeler ve dengeli akustik yalıtım.',
      p1Item1: 'Yeni nesil işlemciler ve sessiz soğutma',
      p1Item2: 'Popüler rekabetçi oyunlar hazır kurulu',
      p1Item3: 'Masaya doğrudan içecek ve atıştırmalık servisi',
      p2Title: 'Hafta Sonu Takım Ligleri ve Ödüller',
      p2Body:
        'Her hafta düzenlenen 5v5 ve bireysel turnuvalarda net eleme takvimi ve ödül havuzu.',
      p2Item1: 'Cuma & Cumartesi 20:00 başlangıç saati',
      p2Item2: 'Canlı skor takibi ve ana ekran yayını',
      p2Item3: 'Kazananlara ücretsiz oyun kredisi ve ödüller',
      p3Title: '4K Yayın ve İçerik Kabinleri',
      p3Body:
        'Ses yalıtımlı odalarda profesyonel kamera, ayarlanabilir neon ışık ve stüdyo mikrofonları.',
      p3Item1: 'Marka renginize göre özelleştirilebilir RGB ışık',
      p3Item2: 'Profesyonel ses mikseri ve yüksek upload hızı',
      p3Item3: 'İçerik üreticileri için saatlik esnek kiralama',
      passesEyebrow: 'Paketler & Fiyatlar',
      passesTitle: 'Saatlik ve Tam Gün Esnek Paketler',
      pass1Tag: 'Standart Giriş',
      pass1Name: '1 Saatlik Açık Alan Bileti',
      pass1Desc: '240Hz yüksek performans istasyonlarında hızlı oyun deneyimi.',
      pass1Price: '140 ₺ / Saat',
      pass2Tag: 'En Popüler',
      pass2Name: 'Gece Maratonu (6 Saat)',
      pass2Desc: 'Kesintisiz oyun keyfi, ikram içecek ve öncelikli koltuk seçimi.',
      pass2Price: '590 ₺ / Paket',
      pass3Tag: 'VIP Deneyim',
      pass3Name: 'Özel VIP Takım Odası (5 Kişi)',
      pass3Desc: 'Takım antrenmanı, özel buluşmalar ve yayınlar için kapalı oda.',
      pass3Price: '1.450 ₺ / 2 Saat',
      passBtn: 'Paketi Seç',
      formTitle: 'Hızlı İstasyon veya VIP Oda Talebi',
      formSub: 'Bilgilerinizi bırakın, müsaitliği anında onaylayalım.',
      lblName: 'Ad Soyad',
      lblPhone: 'Telefon / WhatsApp',
      lblZone: 'Tercih Edilen Paket',
      btnSubmit: 'Rezervasyon Talebi Gönder',
      btnWaInline: 'Veya WhatsApp ile Doğrudan Ayırt',
      formSuccess: 'Talebiniz alındı! Anında onay için WhatsApp üzerinden devam edebilirsiniz.',
      footerNote: `${ctx.city || 'İstanbul'} · ${ctx.phone || '+90 534 888 1234'}`,
      footerBrand: 'SitePilot altyapısı ile çalışır',
    },
    en: {
      brand: ctx.nameEN,
      navZones: 'Zones',
      navPasses: 'Passes',
      navEvents: 'Tournaments',
      navReserve: 'Reserve',
      ctaTop: 'Book Station',
      kicker: `Esports & Creator Arena · ${ctx.city || 'Istanbul'}`,
      heroTitle: 'High-Refresh Gaming Stations in a Retro Cyberpunk Arena',
      heroDesc:
        'RTX 4080 battle stations, 240Hz OLED displays, soundproof VIP team pods, and creator streaming booths built for competitive play.',
      heroBtnPrimary: 'Reserve Your Rig',
      heroBtnSecondary: 'Ask on WhatsApp',
      spec1Val: '240Hz',
      spec1Lbl: 'OLED Pro Displays',
      spec2Val: 'RTX 4080',
      spec2Lbl: 'Desktop Graphics Rigs',
      spec3Val: '10 Gbps',
      spec3Lbl: 'Low-Latency Fiber',
      spec4Val: '6 VIP Pods',
      spec4Lbl: 'Private Team & Stream Suites',
      tabsTitle: 'Arena Zones & Hardware',
      tabsSub: 'Switch between zones to inspect specs, schedules, and studio gear.',
      tab1: 'Gaming Floor',
      tab2: 'Weekly Leagues',
      tab3: 'Stream Studio',
      p1Title: 'Main Competitive Floor (32 Rigs)',
      p1Body:
        'Spacious chamfered stations with ergonomic seating, tactile mechanical keyboards, and balanced room acoustics.',
      p1Item1: 'Latest-gen processors with silent thermal tuning',
      p1Item2: 'Top competitive titles pre-patched daily',
      p1Item3: 'Direct drink and snack delivery to your desk',
      p2Title: 'Weekend Squad Cups & Prizes',
      p2Body:
        'Structured Friday & Saturday brackets for 5v5 tactical shooters and fighting titles.',
      p2Item1: 'Weekly kickoffs Friday & Saturday at 20:00',
      p2Item2: 'Dedicated refereeing and live arena broadcast',
      p2Item3: 'Free play hours and prize pools for top teams',
      p3Title: '4K Creator & Podcast Booths',
      p3Body:
        'Acoustic suites equipped with cinema cameras, programmable neon key lighting, and broadcast mics.',
      p3Item1: 'Custom cyan/amber or brand-matched ambient lighting',
      p3Item2: 'Hardware audio mixer with redundant upload fiber',
      p3Item3: 'Flexible hourly booking for streamers and hosts',
      passesEyebrow: 'Passes & Pricing',
      passesTitle: 'Flexible Hourly & Full-Session Passes',
      pass1Tag: 'Standard',
      pass1Name: '1-Hour Open Arena Pass',
      pass1Desc: 'Drop-in access on full 240Hz RTX competitive rigs.',
      pass1Price: '140 ₺ / hr',
      pass2Tag: 'Most Popular',
      pass2Name: 'Night Marathon Pass (6 Hours)',
      pass2Desc: 'Extended uninterrupted play with complimentary drink and priority seating.',
      pass2Price: '590 ₺ / pass',
      pass3Tag: 'Private Pod',
      pass3Name: 'VIP Team Booth (5 Players)',
      pass3Desc: 'Enclosed soundproof pod built for scrims, squad nights, or live streams.',
      pass3Price: '1,450 ₺ / 2 hrs',
      passBtn: 'Book Pass',
      formTitle: 'Quick Station or VIP Pod Booking',
      formSub: 'Enter your details and choose a pass for instant confirmation.',
      lblName: 'Full Name',
      lblPhone: 'Phone / WhatsApp',
      lblZone: 'Selected Pass',
      btnSubmit: 'Confirm Quick Booking',
      btnWaInline: 'Or Book Directly on WhatsApp',
      formSuccess: 'Request received! You can continue on WhatsApp for instant seat confirmation.',
      footerNote: `${ctx.city || 'Istanbul'} · ${ctx.phone || '+90 534 888 1234'}`,
      footerBrand: 'Powered by SitePilot',
    },
  };

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(ctx.nameAR)} — Retro Cyberpunk Arena</title>
  <style>
    :root {
      --bg: #080a0f;
      --surface: #10141f;
      --surface-alt: #151b2a;
      --border: #1e293b;
      --text: #f8fafc;
      --muted: #94a3b8;
      --cyan: #22d3ee;
      --amber: #f59e0b;
    }
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    html { scroll-behavior: smooth; }
    body {
      background-color: var(--bg);
      background-image:
        linear-gradient(rgba(34, 211, 238, 0.03) 1px, transparent 1px),
        linear-gradient(90deg, rgba(34, 211, 238, 0.03) 1px, transparent 1px);
      background-size: 40px 40px;
      color: var(--text);
      font-family: 'Cairo', 'Space Grotesk', system-ui, sans-serif;
      line-height: 1.65;
      overflow-x: hidden;
    }
    a { color: inherit; text-decoration: none; }
    .container { max-width: 1180px; margin: 0 auto; padding: 0 24px; }
    .chamfer {
      clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 14px 100%, 0 calc(100% - 14px));
    }
    .chamfer-sm {
      clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px));
    }
    .num { font-family: 'Space Grotesk', 'Bebas Neue', monospace; font-variant-numeric: tabular-nums; }
    /* Top Bar Contract: 3 zones */
    .topbar {
      position: sticky; top: 0; z-index: 40;
      background: rgba(8, 10, 15, 0.9);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--border);
    }
    .topbar-inner {
      display: flex; align-items: center; justify-content: space-between; gap: 24px;
      min-height: 70px;
    }
    .brand {
      font-size: 1.15rem; font-weight: 800; color: var(--text);
      white-space: nowrap; flex-shrink: 0; letter-spacing: 0.01em;
    }
    .nav { display: flex; align-items: center; gap: 24px; }
    .nav a {
      font-size: 0.9rem; font-weight: 600; color: var(--muted);
      white-space: nowrap; transition: color 0.18s ease;
    }
    .nav a:hover { color: var(--cyan); }
    .top-actions { display: flex; align-items: center; gap: 12px; flex-shrink: 0; }
    .lang-group {
      display: inline-flex; background: var(--surface); border: 1px solid var(--border);
      padding: 3px; border-radius: 6px; gap: 2px;
    }
    .lang-btn {
      border: 0; background: transparent; color: var(--muted);
      padding: 5px 10px; font-size: 0.75rem; font-weight: 700; cursor: pointer;
      border-radius: 4px; transition: background 0.15s ease, color 0.15s ease;
    }
    .lang-btn[data-active="1"] { background: var(--cyan); color: #05070b; }
    .btn-primary {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      background: var(--cyan); color: #04070d; font-weight: 800; font-size: 0.875rem;
      padding: 11px 22px; border: 0; cursor: pointer; white-space: nowrap;
      transition: transform 0.18s ease, background 0.18s ease;
    }
    .btn-primary:hover { background: #67e8f9; transform: translateY(-1px); }
    .btn-secondary {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      background: var(--surface); color: var(--text); font-weight: 700; font-size: 0.875rem;
      padding: 11px 22px; border: 1px solid var(--border); cursor: pointer; white-space: nowrap;
      transition: border-color 0.18s ease, color 0.18s ease;
    }
    .btn-secondary:hover { border-color: var(--amber); color: var(--amber); }
    .btn-wa {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      background: linear-gradient(135deg, #10b981, #059669); color: #ffffff;
      font-weight: 800; font-size: 0.875rem; padding: 11px 20px; border: 0;
      cursor: pointer; white-space: nowrap;
      box-shadow: 0 0 18px rgba(16, 185, 129, 0.28);
      transition: transform 0.18s ease, filter 0.18s ease;
    }
    .btn-wa:hover { filter: brightness(1.08); transform: translateY(-1px); }

    /* Hero */
    .hero { padding: 56px 0 40px; }
    .hero-grid {
      display: grid; grid-template-columns: 1.05fr 1fr; gap: 40px; align-items: stretch;
    }
    .hero-copy { display: flex; flex-direction: column; justify-content: center; gap: 20px; }
    .kicker { font-size: 0.82rem; font-weight: 700; color: var(--cyan); letter-spacing: 0.03em; }
    .hero-title {
      font-size: clamp(2.1rem, 4vw, 3.35rem); font-weight: 900; line-height: 1.14;
      color: var(--text); text-wrap: balance;
    }
    .hero-desc { font-size: 1.02rem; color: var(--muted); max-width: 58ch; }
    .hero-actions { display: flex; flex-wrap: wrap; gap: 12px; padding-top: 6px; }
    .hero-media {
      position: relative; background: var(--surface); border: 1px solid var(--border);
      overflow: hidden; min-height: 320px;
    }
    .hero-media img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .hero-media::after {
      content: ''; position: absolute; inset: 0;
      background: linear-gradient(180deg, transparent 55%, rgba(8, 10, 15, 0.72) 100%);
      pointer-events: none;
    }

    /* 4-column Hardware Strip */
    .specs-row {
      margin-top: 36px; display: grid; grid-template-columns: repeat(4, 1fr);
      gap: 1px; background: var(--border); border: 1px solid var(--border);
    }
    .spec-cell { background: var(--surface); padding: 20px 22px; }
    .spec-val { font-size: 1.45rem; font-weight: 800; color: var(--cyan); }
    .spec-lbl { font-size: 0.82rem; color: var(--muted); margin-top: 4px; }

    /* Sections */
    .section { padding: 64px 0; border-top: 1px solid var(--border); }
    .sec-head { max-width: 680px; margin-bottom: 32px; }
    .sec-eyebrow { font-size: 0.82rem; font-weight: 700; color: var(--amber); margin-bottom: 6px; }
    .sec-title { font-size: clamp(1.6rem, 3vw, 2.3rem); font-weight: 800; line-height: 1.25; text-wrap: balance; }
    .sec-sub { font-size: 0.95rem; color: var(--muted); margin-top: 8px; }

    /* Interactive Tabs */
    .tabs-bar {
      display: inline-flex; flex-wrap: wrap; gap: 6px; padding: 5px;
      background: var(--surface); border: 1px solid var(--border); margin-bottom: 24px;
    }
    .tab-btn {
      border: 0; background: transparent; color: var(--muted); font-family: inherit;
      font-size: 0.88rem; font-weight: 700; padding: 10px 18px; cursor: pointer;
      white-space: nowrap; transition: background 0.16s ease, color 0.16s ease;
    }
    .tab-btn[data-active="1"] { background: var(--surface-alt); color: var(--cyan); box-shadow: inset 0 -2px 0 var(--cyan); }
    .tab-panel {
      background: var(--surface); border: 1px solid var(--border); padding: 32px;
      display: grid; grid-template-columns: 1.2fr 1fr; gap: 32px; align-items: center;
    }
    .tab-panel h3 { font-size: 1.35rem; font-weight: 800; margin-bottom: 10px; }
    .tab-panel p { color: var(--muted); font-size: 0.95rem; }
    .feat-list { list-style: none; display: grid; gap: 12px; }
    .feat-list li {
      background: var(--surface-alt); border: 1px solid var(--border);
      padding: 12px 16px; font-size: 0.9rem; font-weight: 600; color: var(--text);
    }

    /* Bento Passes Grid */
    .passes-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
    .pass-card {
      background: var(--surface); border: 1px solid var(--border); padding: 28px;
      display: flex; flex-direction: column; justify-content: space-between; gap: 20px;
      transition: transform 0.18s ease, border-color 0.18s ease;
    }
    .pass-card:hover { transform: translateY(-2px); border-color: var(--cyan); }
    .pass-card.featured { background: var(--surface-alt); border-color: var(--amber); }
    .pass-tag { font-size: 0.78rem; font-weight: 700; color: var(--amber); }
    .pass-name { font-size: 1.2rem; font-weight: 800; margin: 8px 0; }
    .pass-desc { font-size: 0.9rem; color: var(--muted); }
    .pass-foot {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding-top: 16px; border-top: 1px solid var(--border);
    }
    .pass-price { font-size: 1.25rem; font-weight: 800; color: var(--cyan); }

    /* Quick Form */
    .booking-box {
      background: var(--surface); border: 1px solid var(--border); padding: 36px;
      display: grid; grid-template-columns: 1fr 1.15fr; gap: 36px; align-items: start;
    }
    .form-grid { display: grid; gap: 14px; }
    .field label { display: block; font-size: 0.82rem; font-weight: 700; color: var(--muted); margin-bottom: 6px; }
    .field input, .field select {
      width: 100%; background: var(--bg); color: var(--text); border: 1px solid var(--border);
      padding: 12px 14px; font-family: inherit; font-size: 0.92rem;
    }
    .field input:focus, .field select:focus { outline: 2px solid var(--cyan); outline-offset: 1px; }
    .form-ok {
      display: none; margin-top: 12px; padding: 14px 16px;
      background: rgba(34, 211, 238, 0.08); border: 1px solid var(--cyan);
      color: var(--cyan); font-size: 0.88rem; font-weight: 700;
    }

    footer {
      border-top: 1px solid var(--border); padding: 28px 0 72px; color: var(--muted); font-size: 0.84rem;
    }
    .footer-inner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; }

    .reveal { opacity: 0; transform: translateY(14px); transition: opacity 0.45s ease, transform 0.45s ease; }
    .reveal.is-in { opacity: 1; transform: none; }
    @media (prefers-reduced-motion: reduce) {
      .reveal { opacity: 1; transform: none; transition: none; }
    }
    @media (max-width: 900px) {
      .nav { display: none; }
      .hero { padding: 28px 0 32px; }
      .hero-grid { grid-template-columns: 1fr; gap: 22px; }
      .hero-media { order: -1; min-height: 210px; max-height: 280px; aspect-ratio: 16 / 9; }
      .tab-panel, .passes-grid, .booking-box { grid-template-columns: 1fr; gap: 20px; }
      .specs-row { grid-template-columns: repeat(2, 1fr); margin-top: 24px; }
    }
    @media (max-width: 640px) {
      .container { padding: 0 16px; }
      .topbar-inner { min-height: 58px; gap: 10px; }
      .brand { font-size: 0.96rem; max-width: 42vw; overflow: hidden; text-overflow: ellipsis; }
      .top-actions { gap: 8px; }
      .lang-group { padding: 2px; }
      .lang-btn { padding: 4px 7px; font-size: 0.68rem; }
      .topbar .btn-primary { padding: 8px 12px; font-size: 0.75rem; }
      .hero { padding: 20px 0 26px; }
      .hero-copy { gap: 12px; }
      .kicker { font-size: 0.75rem; }
      .hero-title { font-size: clamp(1.55rem, 6.2vw, 2.05rem); line-height: 1.22; }
      .hero-desc { font-size: 0.9rem; line-height: 1.6; }
      .hero-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding-top: 4px; }
      .hero-actions .btn-primary,
      .hero-actions .btn-wa { width: 100%; padding: 11px 10px; font-size: 0.8rem; min-height: 44px; }
      .hero-media { min-height: 185px; max-height: 225px; }
      .spec-cell { padding: 14px 12px; }
      .spec-val { font-size: 1.18rem; }
      .spec-lbl { font-size: 0.74rem; }
      .section { padding: 42px 0; }
      .sec-head { margin-bottom: 20px; }
      .sec-title { font-size: 1.45rem; }
      .tabs-bar { display: flex; width: 100%; overflow-x: auto; flex-wrap: nowrap; scrollbar-width: none; }
      .tabs-bar::-webkit-scrollbar { display: none; }
      .tab-btn { flex: 1 0 auto; padding: 9px 12px; font-size: 0.8rem; text-align: center; }
      .tab-panel, .pass-card, .booking-box { padding: 20px 16px; }
      .pass-foot { flex-wrap: wrap; }
      footer { padding: 24px 0 92px; text-align: center; }
      .footer-inner { flex-direction: column; justify-content: center; gap: 8px; }
    }
    @media (max-width: 360px) {
      .hero-actions { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body data-template-marker="retro-cyberpunk-v3">
  <header class="topbar">
    <div class="container topbar-inner">
      <a href="#" class="brand" data-i18n="brand">${esc(ctx.nameAR)}</a>
      <nav class="nav">
        <a href="#zones" data-i18n="navZones">المناطق</a>
        <a href="#passes" data-i18n="navPasses">الباقات</a>
        <a href="#zones" data-i18n="navEvents">البطولات</a>
        <a href="#reserve" data-i18n="navReserve">الحجز</a>
      </nav>
      <div class="top-actions">
        <div class="lang-group">
          <button type="button" class="lang-btn" data-lang-btn="ar" data-active="1">AR</button>
          <button type="button" class="lang-btn" data-lang-btn="tr" data-active="0">TR</button>
          <button type="button" class="lang-btn" data-lang-btn="en" data-active="0">EN</button>
        </div>
        <a href="#reserve" class="btn-primary chamfer-sm" data-i18n="ctaTop">احجز محطتك</a>
      </div>
    </div>
  </header>

  <main>
    <section class="hero">
      <div class="container">
        <div class="hero-grid">
          <div class="hero-copy">
            <p class="kicker" data-i18n="kicker">صالة ألعاب وبث احترافي · ${esc(ctx.city || 'إسطنبول')}</p>
            <h1 class="hero-title" data-i18n="heroTitle">محطات لعب فائقة السرعة بتجربة نيون ريترو متكاملة</h1>
            <p class="hero-desc" data-i18n="heroDesc">تجهيزات RTX عالية الأداء، شاشات 240Hz، كبائن فرق خاصة، واستوديوهات بث مجهزة لعشاق الألعاب والرياضات الإلكترونية.</p>
            <div class="hero-actions">
              <a href="#reserve" class="btn-primary chamfer-sm" data-i18n="heroBtnPrimary">احجز جلسة الآن</a>
              <a href="https://wa.me/${esc(waDigits)}" target="_blank" rel="noopener noreferrer" class="btn-wa chamfer-sm">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12.02 2C6.49 2 2 6.49 2 12.02c0 1.98.58 3.83 1.57 5.39L2.21 22l4.74-1.24a9.97 9.97 0 0 0 5.07 1.38c5.53 0 10.02-4.49 10.02-10.02S17.55 2 12.02 2Zm5.82 14.11c-.25.7-1.43 1.32-1.98 1.41-.51.08-1.16.11-1.87-.12-.43-.14-.98-.32-1.7-.63-2.98-1.29-4.93-4.29-5.08-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.59-.38.79-.38h.56c.18 0 .42-.07.66.51.25.59.84 2.05.91 2.2.08.15.12.32.02.52-.1.2-.15.32-.3.5-.15.18-.32.39-.45.53-.15.15-.3.31-.13.61.18.3.77 1.27 1.66 2.06 1.14 1.02 2.1 1.33 2.4 1.48.3.15.47.12.65-.08.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.35.08.12.08.72-.17 1.42Z"/></svg>
                <span data-i18n="heroBtnSecondary">استفسار عبر واتساب</span>
              </a>
            </div>
          </div>
          <div class="hero-media chamfer">
            <img src="${heroImg}" alt="${esc(ctx.nameAR)}" referrerPolicy="no-referrer" />
          </div>
        </div>

        <div class="specs-row reveal">
          <div class="spec-cell">
            <div class="spec-val num" data-i18n="spec1Val">240Hz</div>
            <div class="spec-lbl" data-i18n="spec1Lbl">شاشات OLED احترافية</div>
          </div>
          <div class="spec-cell">
            <div class="spec-val num" data-i18n="spec2Val">RTX 4080</div>
            <div class="spec-lbl" data-i18n="spec2Lbl">بطاقات رسومية فائقة</div>
          </div>
          <div class="spec-cell">
            <div class="spec-val num" data-i18n="spec3Val">10 Gbps</div>
            <div class="spec-lbl" data-i18n="spec3Lbl">ألياف ضوئية بزمن منخفض</div>
          </div>
          <div class="spec-cell">
            <div class="spec-val num" data-i18n="spec4Val">6 غرف VIP</div>
            <div class="spec-lbl" data-i18n="spec4Lbl">كبائن فرق وبث مغلقة</div>
          </div>
        </div>
      </div>
    </section>

    <section id="zones" class="section">
      <div class="container">
        <div class="sec-head reveal">
          <p class="sec-eyebrow">01 · المواصفات والمناطق</p>
          <h2 class="sec-title" data-i18n="tabsTitle">مناطق وتجهيزات الصالة</h2>
          <p class="sec-sub" data-i18n="tabsSub">اختر القسم لاستعراض المواصفات والخدمات المتوفرة داخل الصالة.</p>
        </div>

        <div class="tabs-bar">
          <button type="button" class="tab-btn" data-tab-group="arena" data-tab-target="floor" data-active="1" data-i18n="tab1">محطات اللعب</button>
          <button type="button" class="tab-btn" data-tab-group="arena" data-tab-target="events" data-active="0" data-i18n="tab2">بطولات الأسبوع</button>
          <button type="button" class="tab-btn" data-tab-group="arena" data-tab-target="studio" data-active="0" data-i18n="tab3">استوديو البث</button>
        </div>

        <div class="tab-panel chamfer" data-tab-panel="arena" data-tab-id="floor">
          <div>
            <h3 data-i18n="p1Title">صالة المحطات الرئيسية (32 جهازاً)</h3>
            <p data-i18n="p1Body">مساحة رحبة مع مقاعد إرجونوميك مخصصة لجلسات اللعب الطويلة، لوحات مفاتيح ميكانيكية، وعزل صوتي متوازن.</p>
          </div>
          <ul class="feat-list">
            <li data-i18n="p1Item1">معالجات جيل حديث وتبريد هادئ</li>
            <li data-i18n="p1Item2">ضبط مسبق لأشهر ألعاب المنافسة الجماعية</li>
            <li data-i18n="p1Item3">خدمة مشروبات وسناكس مباشرة إلى المقعد</li>
          </ul>
        </div>

        <div class="tab-panel chamfer" data-tab-panel="arena" data-tab-id="events" style="display:none;">
          <div>
            <h3 data-i18n="p2Title">دوري الفرق الأسبوعي وجوائز نقدية</h3>
            <p data-i18n="p2Body">تنظيم بطولات أسبوعية للفرق الخماسية والألعاب القتالية بنظام تصفيات واضح وجدولة مباشرة.</p>
          </div>
          <ul class="feat-list">
            <li data-i18n="p2Item1">بطولات كل جمعة وسبت الساعة 8:00 مساءً</li>
            <li data-i18n="p2Item2">تحكيم تنظيمي وبث مباشر على شاشة الصالة</li>
            <li data-i18n="p2Item3">رصيد ساعات مجاني وجوائز للفرق الفائزة</li>
          </ul>
        </div>

        <div class="tab-panel chamfer" data-tab-panel="arena" data-tab-id="studio" style="display:none;">
          <div>
            <h3 data-i18n="p3Title">غرف البث وصناعة المحتوى (4K)</h3>
            <p data-i18n="p3Body">كبائن معزولة صوتياً مزودة بكاميرات احترافية، إضاءة نيون قابلة للتخصيص، وميكروفونات بودكاست.</p>
          </div>
          <ul class="feat-list">
            <li data-i18n="p3Item1">إضاءة RGB متزامنة قابلة للتعديل بلون علامتك</li>
            <li data-i18n="p3Item2">ميكسر صوت احترافي واتصال رفع فوري مستقر</li>
            <li data-i18n="p3Item3">حجز بالساعة لصناع المحتوى والفرق الإعلامية</li>
          </ul>
        </div>
      </div>
    </section>

    <section id="passes" class="section">
      <div class="container">
        <div class="sec-head reveal">
          <p class="sec-eyebrow" data-i18n="passesEyebrow">الباقات والأسعار</p>
          <h2 class="sec-title" data-i18n="passesTitle">باقات مرنة بالساعة أو لليوم الكامل</h2>
        </div>

        <div class="passes-grid reveal">
          <article class="pass-card chamfer">
            <div>
              <p class="pass-tag" data-i18n="pass1Tag">دخول قياسي</p>
              <h3 class="pass-name" data-i18n="pass1Name">تذكرة ساعة واحدة — المحطة المفتوحة</h3>
              <p class="pass-desc" data-i18n="pass1Desc">مناسبة للعب السريع أو التجربة الفردية على أجهزة 240Hz كاملة.</p>
            </div>
            <div class="pass-foot">
              <span class="pass-price num" data-i18n="pass1Price">140 ₺ / ساعة</span>
              <a href="#reserve" class="btn-secondary chamfer-sm" data-i18n="passBtn">احجز الباقة</a>
            </div>
          </article>

          <article class="pass-card featured chamfer">
            <div>
              <p class="pass-tag" data-i18n="pass2Tag">الأكثر طلباً</p>
              <h3 class="pass-name" data-i18n="pass2Name">باقة الليلة الكاملة (6 ساعات)</h3>
              <p class="pass-desc" data-i18n="pass2Desc">لعب متواصل مع مشروب مجاني وأولوية اختيار المقعد في المنطقة الرئيسية.</p>
            </div>
            <div class="pass-foot">
              <span class="pass-price num" data-i18n="pass2Price">590 ₺ / باقة</span>
              <a href="#reserve" class="btn-primary chamfer-sm" data-i18n="passBtn">احجز الباقة</a>
            </div>
          </article>

          <article class="pass-card chamfer">
            <div>
              <p class="pass-tag" data-i18n="pass3Tag">كبار الشخصيات</p>
              <h3 class="pass-name" data-i18n="pass3Name">غرفة VIP خاصة (5 لاعبين)</h3>
              <p class="pass-desc" data-i18n="pass3Desc">مقصورة مغلقة مجهزة لتدريب الفرق، السهرات الخاصة، أو البث المشترك.</p>
            </div>
            <div class="pass-foot">
              <span class="pass-price num" data-i18n="pass3Price">1,450 ₺ / ساعتان</span>
              <a href="#reserve" class="btn-secondary chamfer-sm" data-i18n="passBtn">احجز الباقة</a>
            </div>
          </article>
        </div>
      </div>
    </section>

    <section id="reserve" class="section">
      <div class="container">
        <div class="booking-box chamfer reveal">
          <div>
            <p class="sec-eyebrow">03 · الحجز المباشر</p>
            <h2 class="sec-title" data-i18n="formTitle">حجز سريع لمحطتك أو غرفتك الخاصة</h2>
            <p class="sec-sub" data-i18n="formSub">أدخل بياناتك واختر الباقة وسنؤكد لك التوافر فوراً.</p>
          </div>
          <form id="cyber-reserve-form" class="form-grid" onsubmit="event.preventDefault(); var ok=document.getElementById('cyber-form-ok'); if(ok){ok.style.display='block';}">
            <div class="field">
              <label for="c-name" data-i18n="lblName">الاسم الكامل</label>
              <input id="c-name" type="text" required placeholder="محمد العلي" />
            </div>
            <div class="field">
              <label for="c-phone" data-i18n="lblPhone">رقم الهاتف أو الواتساب</label>
              <input id="c-phone" type="tel" required placeholder="+90 5xx xxx xx xx" />
            </div>
            <div class="field">
              <label for="c-zone" data-i18n="lblZone">الباقة المطلوبة</label>
              <select id="c-zone">
                <option value="open">140 ₺ — تذكرة ساعة واحدة (المحطة المفتوحة)</option>
                <option value="night">590 ₺ — باقة الليلة الكاملة (6 ساعات)</option>
                <option value="vip">1,450 ₺ — غرفة VIP خاصة (5 لاعبين)</option>
              </select>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:10px;">
              <button type="submit" class="btn-primary chamfer-sm" style="flex:1 1 180px;" data-i18n="btnSubmit">تأكيد الحجز السريع</button>
              <a href="https://wa.me/${esc(waDigits)}" target="_blank" rel="noopener noreferrer" class="btn-wa chamfer-sm" style="flex:1 1 200px;" onclick="var n=(document.getElementById('c-name')||{}).value||''; var p=(document.getElementById('c-phone')||{}).value||''; var z=document.getElementById('c-zone'); var zt=z&&z.options[z.selectedIndex]?z.options[z.selectedIndex].text:''; this.href='https://wa.me/${esc(waDigits)}?text='+encodeURIComponent('${esc(ctx.nameAR)}\\n'+(n?n+'\\n':'')+(p?p+'\\n':'')+zt);">
                <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M12.02 2C6.49 2 2 6.49 2 12.02c0 1.98.58 3.83 1.57 5.39L2.21 22l4.74-1.24a9.97 9.97 0 0 0 5.07 1.38c5.53 0 10.02-4.49 10.02-10.02S17.55 2 12.02 2Zm5.82 14.11c-.25.7-1.43 1.32-1.98 1.41-.51.08-1.16.11-1.87-.12-.43-.14-.98-.32-1.7-.63-2.98-1.29-4.93-4.29-5.08-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.59-.38.79-.38h.56c.18 0 .42-.07.66.51.25.59.84 2.05.91 2.2.08.15.12.32.02.52-.1.2-.15.32-.3.5-.15.18-.32.39-.45.53-.15.15-.3.31-.13.61.18.3.77 1.27 1.66 2.06 1.14 1.02 2.1 1.33 2.4 1.48.3.15.47.12.65-.08.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.35.08.12.08.72-.17 1.42Z"/></svg>
                <span data-i18n="btnWaInline">أو تواصل واحجز مباشرة عبر واتساب</span>
              </a>
            </div>
            <div id="cyber-form-ok" class="form-ok" data-i18n="formSuccess">
              تم استلام طلب حجزك المبدئي بنجاح! يمكنك المتابعة عبر واتساب للتأكيد الفوري.
            </div>
          </form>
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="container footer-inner">
      <span data-i18n="footerNote">${esc(ctx.city || 'إسطنبول')} · ${esc(ctx.phone || '+90 534 888 1234')}</span>
      <span data-i18n="footerBrand">مشغّل بواسطة منصة SitePilot</span>
    </div>
  </footer>

  ${sharedRuntimeScript(JSON.stringify(i18n))}
</body>
</html>`;
}
