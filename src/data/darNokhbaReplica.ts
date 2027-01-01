export interface DarNokhbaCatalogItem {
  id: string;
  category: string;
  title: string;
  description: string;
  priceLabel: string;
  imageUrl?: string;
}

export interface DarNokhbaReview {
  id?: string;
  author: string;
  rating: number;
  comment: string;
  date?: string;
  source?: string;
}

export interface DarNokhbaFaq {
  id?: string;
  question: string;
  answer: string;
}

export interface DarNokhbaDesignContext {
  nameAR: string;
  nameEN?: string;
  nameTR?: string;
  taglineAR?: string;
  taglineEN?: string;
  taglineTR?: string;
  descriptionAR?: string;
  descriptionEN?: string;
  descriptionTR?: string;
  city?: string;
  address?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  logoInitials?: string;
  coverImage?: string;
  accentColor?: string;
  items?: DarNokhbaCatalogItem[];
  gallery?: { id: string; title: string; imageUrl: string }[];
  reviews?: DarNokhbaReview[];
  faqs?: DarNokhbaFaq[];
}

function esc(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * 1:1 faithful multi-page replica of https://darnokhba.com/ — all 6 top-level routes
 * (الرئيسية, اللقاءات + تفاصيل اللقاء, المقالات, المجلة, الإعلانات, تواصل معنا),
 * zero raw hash navigation inside sandboxed srcDoc, instant rock-solid page transitions
 * with guaranteed curtain cleanup, and ALL 14 signature animations + local IBM Plex Sans Arabic font.
 * Zero WhatsApp widgets/buttons. Swaps ONLY the site/brand name from ctx.nameAR.
 */
export function buildDarNokhbaReplicaHtml(ctx: DarNokhbaDesignContext): string {
  const brand = esc(ctx.nameAR || 'دار النخبة الثقافية');
  const brandWords = (ctx.nameAR || 'دار النخبة الثقافية').trim().split(/\s+/).filter(Boolean);
  const shortBrand = esc(brandWords.slice(0, 2).join(' ') || 'دار النخبة');
  const wordFirst = esc(brandWords[0] || 'دار');
  const wordHighlight = esc(brandWords[1] || 'النخبة');
  const wordRest = esc(brandWords.slice(2).join(' '));
  const year = new Date().getFullYear();

  const meetings = [
    {
      id: 7,
      title: 'حياة بدون بروفة',
      dateIso: '2026-12-21T17:30:00Z',
      dateLabel: '٢١ ديسمبر ٢٠٢٦',
      weekday: 'الاثنين',
      dayNum: '21',
      monthYear: 'ديسمبر 2026',
      timeLabel: '٨:٣٠ م',
      location: 'بسكوتة كافي، جدة',
      capacity: 110,
      registered: 110,
      status: 'منتهي',
      isUpcoming: false,
      imageUrl: '/stock/darnokhba/meeting-7.webp',
      speakers: 'د. شذى أبوعوف · أ. عبير الفضل',
      description:
        'لقاء حواري مع د.شذى أبوعوف وأ.عبير الفضل، عن دخول سنة جديدة بروح أخف. بدون قوائم أهداف ولا خطط محفوظة: نتخفف من اللي استنزفنا، ونشحن طاقتنا، ونفتح خيالنا لحياة ما تخيلناها.',
    },
    {
      id: 5,
      title: 'كم عمرك فعلًا؟',
      dateIso: '2026-12-07T17:30:00Z',
      dateLabel: '٧ ديسمبر ٢٠٢٦',
      weekday: 'الاثنين',
      dayNum: '7',
      monthYear: 'ديسمبر 2026',
      timeLabel: '٨:٣٠ م',
      location: 'مشكاة لاونج روف توب - جدة',
      capacity: 177,
      registered: 177,
      status: 'منتهي',
      isUpcoming: false,
      imageUrl: '/stock/darnokhba/meeting-5.webp',
      speakers: 'د. شذى أبوعوف',
      description:
        '«كم عمرك فعلًا؟» وما هي أسرار العمر البيولوجي وتأخير الشيخوخة. يتطلع هذا اللقاء لمناقشة أسرار العمر البيولوجي، ورحلتنا بين المجتمعات الأطول عمرًا، واستشراق مستقبل الطب والعافية والوقاية من الشيخوخة المبكرة.',
    },
  ];

  const introStatement = `${ctx.nameAR || 'دار النخبة'} منصة فكرية وثقافية في جدة، تجمع نخبة المفكرين والمثقفين في لقاءات حوارية تثري المشهد المعرفي العربي.`;

  const founderPhotos = [
    '/stock/darnokhba/founder-1.webp',
    '/stock/darnokhba/founder-2.webp',
    '/stock/darnokhba/founder-3.webp',
    '/stock/darnokhba/founder-4.webp',
    '/stock/darnokhba/founder-5.webp',
    '/stock/darnokhba/founder-6.webp',
    '/stock/darnokhba/founder-7.webp',
    '/stock/darnokhba/founder-8.webp',
  ];

  const topics = ['الفكر', 'الأدب', 'الثقافة', 'المعرفة', 'المستقبل'];
  const marqueeItems = [...topics, 'الحوار', ...topics, 'الحوار'];

  const wellnessPetals = [
    { label: 'العمر البيولوجي', color: '#A855F7' },
    { label: 'النوم', color: '#22A7DE' },
    { label: 'التغذية', color: '#7CC25B' },
    { label: 'المناعة', color: '#F2994A' },
    { label: 'الصحة النفسية', color: '#E05AA8' },
    { label: 'اللياقة', color: '#2BB5A0' },
    { label: 'نمط الحياة', color: '#F2C94C' },
  ];

  const arrowLeftSvg = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>`;
  const arrowRightSvg = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 5 7 7-7 7"/><path d="M5 12h14"/></svg>`;
  const arrowUpLeftSvg = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 17 7 7"/><path d="M17 7H7v10"/></svg>`;
  const igSvg = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>`;
  const ttSvg = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/></svg>`;
  const xSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`;
  const calSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>`;
  const pinSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`;
  const usersSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
  const clockSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`;

  const wellnessPetalsSvg = wellnessPetals
    .map((p, idx) => {
      const step = 360 / wellnessPetals.length;
      const deg = idx * step;
      return `<g transform="rotate(${deg.toFixed(3)})"><g class="wellness-petal" style="animation-delay:${idx * 90}ms"><path d="M0 -8 C 34 -46, 34 -112, 0 -150 C -34 -112, -34 -46, 0 -8 Z" fill="${p.color}" fill-opacity="0.16" stroke="${p.color}" stroke-width="5" stroke-linejoin="round"/></g></g>`;
    })
    .join('');

  const wellnessLabelsSvg = wellnessPetals
    .map((p, idx) => {
      const step = 360 / wellnessPetals.length;
      const rad = ((idx * step - 90) * Math.PI) / 180;
      const r = 182;
      const x = (Math.cos(rad) * r).toFixed(2);
      const y = (Math.sin(rad) * r).toFixed(2);
      return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" class="wellness-label" fill="rgba(255,255,255,.82)" font-size="17" font-weight="600">${p.label}</text>`;
    })
    .join('');

  const meetingsJson = JSON.stringify(meetings).replace(/</g, '\\u003c');

  const meetingCardHtml = (m: (typeof meetings)[number], idx: number) => `
    <div class="ze" style="transition-delay:${idx * 80}ms" data-meeting-card-wrap="${m.isUpcoming ? 'upcoming' : 'past'}" data-meeting-ts="${Date.parse(m.dateIso)}">
      <div class="media-card" role="button" tabindex="0" data-open-meeting="${m.id}" data-cursor="افتح">
        <div class="media-frame">
          <img src="${m.imageUrl}" alt="${esc(m.title)}" loading="lazy" />
          <div class="media-badges-top">
            <span class="chip ${m.isUpcoming ? 'chip-live' : 'chip-solid'}">${m.status}</span>
          </div>
          <div class="media-badges-bot">
            <span class="chip chip-solid">${calSvg} ${esc(m.dateLabel)}</span>
          </div>
        </div>
        <div class="media-meta">
          <h3 class="media-title">${esc(m.title)}</h3>
          <p class="media-desc">${esc(m.description)}</p>
          <div class="media-info">
            <span>${pinSvg} ${esc(m.location)}</span>
            <span>${usersSvg} ${m.capacity} مقعد</span>
          </div>
        </div>
      </div>
    </div>
  `;

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5" />
<meta name="theme-color" content="#f3f0f9" />
<title>${brand} | لقاءات فكرية وثقافية في جدة</title>
<style>
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
  :root{
    --ink:28 16 51;
    --inv:255 255 255;
    --page:243 240 249;
    --panel:255 255 255;
    --brand:268 83% 56%;
  }
  .theme-dark{
    --ink:255 255 255;
    --inv:10 6 18;
    --panel:10 6 18;
    --brand:268 90% 76%;
    color:#fff;
  }
  html{scroll-behavior:smooth;overflow-x:clip}
  body{
    font-family:'IBM Plex Sans Arabic',system-ui,-apple-system,sans-serif;
    background:rgb(var(--page));
    color:rgb(var(--ink));
    line-height:1.65;
    overflow-x:clip;
    -webkit-font-smoothing:antialiased;
  }
  a{color:inherit;text-decoration:none}
  button{font-family:inherit;background:none;border:0;color:inherit;cursor:pointer}
  img{display:block;max-width:100%}
  ul{list-style:none}

  /* Custom interactive cursor */
  .cursor-dot,.cursor-ring{
    position:fixed;top:0;left:0;z-index:100000;pointer-events:none;
    opacity:0;transition:opacity .25s ease;will-change:transform;
  }
  .cursor-dot.is-on,.cursor-ring.is-on{opacity:1}
  .cursor-dot.is-hidden,.cursor-ring.is-hidden{opacity:0}
  .cursor-dot::before{
    content:"";position:absolute;width:6px;height:6px;margin:-3px 0 0 -3px;
    border-radius:50%;background:#7c3aed;
  }
  .cursor-ring::before{
    content:"";position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px;
    border-radius:50%;border:1.5px solid rgba(124,58,237,.55);background:#7c3aed00;
    transition:width .3s cubic-bezier(.22,1,.36,1),height .3s cubic-bezier(.22,1,.36,1),margin .3s cubic-bezier(.22,1,.36,1),background-color .3s,border-color .3s;
  }
  .cursor-ring.is-active::before{width:56px;height:56px;margin:-28px 0 0 -28px;background:#7c3aed1f;border-color:#7c3aed59}
  .cursor-ring.is-down::before{width:26px;height:26px;margin:-13px 0 0 -13px}
  .cursor-ring.is-label::before{
    width:78px;height:78px;margin:-39px 0 0 -39px;
    background:#6d28d9eb;border-color:transparent;box-shadow:0 14px 40px -12px #6d28d9cc;
  }
  .cursor-ring span{
    position:absolute;width:78px;margin:-.7em 0 0 -39px;text-align:center;
    font-size:.85rem;font-weight:600;line-height:1.4;color:#fff;
    opacity:0;transform:scale(.6);transition:opacity .2s,transform .3s cubic-bezier(.22,1,.36,1);
  }
  .cursor-ring.is-label span{opacity:1;transform:scale(1)}

  /* Split-curtain intro preloader */
  .intro{position:fixed;inset:0;z-index:99999;overflow:hidden;cursor:pointer}
  .intro[data-phase=open]{pointer-events:none}
  .intro[data-phase=done]{display:none}
  .intro-half{
    position:absolute;top:0;bottom:0;width:50.5%;background:#0b0616;
    transition:transform .95s cubic-bezier(.77,0,.18,1);will-change:transform;
  }
  .intro-half-r{right:0;background-image:radial-gradient(90% 70% at 0% 50%,rgba(124,58,237,.28),transparent 70%)}
  .intro-half-l{left:0;background-image:radial-gradient(90% 70% at 100% 50%,rgba(124,58,237,.28),transparent 70%)}
  .intro[data-phase=open] .intro-half-r{transform:translate(101%)}
  .intro[data-phase=open] .intro-half-l{transform:translate(-101%)}
  .intro-center{
    position:absolute;inset:0;display:grid;place-items:center;
    transition:opacity .35s ease,transform .6s ease;
  }
  .intro-center>*{grid-area:1 / 1}
  .intro[data-phase=open] .intro-center{opacity:0;transform:scale(1.06)}
  .intro-tagline{
    color:#ffffffe6;font-size:clamp(1.25rem,.9rem + 1.8vw,2rem);font-weight:300;
    white-space:nowrap;opacity:0;transform:translateY(10px);
    transition:opacity .5s ease,transform .6s ease;
  }
  .intro[data-phase=tagline] .intro-tagline{opacity:1;transform:none}
  .intro-line{
    width:min(70vw,520px);height:1px;margin-top:clamp(4.5rem,9vw,6.5rem);
    background:linear-gradient(90deg,transparent,#a78bfa,#f0abfc,#a78bfa,transparent);
    transform:scaleX(0);opacity:0;
    transition:transform .9s cubic-bezier(.22,1,.36,1) .25s,opacity .4s ease;
  }
  .intro[data-phase=tagline] .intro-line{transform:scaleX(1);opacity:1}
  .intro[data-phase=logo] .intro-line{transform:scaleX(1);opacity:0}
  .intro-logo{
    width:clamp(130px,16vw,210px);height:auto;opacity:0;
    transform:scale(.9);filter:blur(6px);
    transition:opacity .7s cubic-bezier(.22,1,.36,1),transform .9s cubic-bezier(.22,1,.36,1),filter .7s ease;
  }
  .intro[data-phase=logo] .intro-logo,.intro[data-phase=open] .intro-logo{opacity:1;transform:none;filter:none}

  /* Page transition curtain (always pointer-events:none + guaranteed timeout cleanup) */
  .page-curtain{
    position:fixed;inset:0;z-index:99990;display:grid;place-items:center;
    background:linear-gradient(160deg,#2a1259,#0b0616);pointer-events:none;
    animation:curtainUp .68s cubic-bezier(.76,0,.24,1) .06s both;
  }
  .page-curtain img{height:64px;width:auto;animation:curtainLogo .52s ease both}
  @keyframes curtainUp{0%{clip-path:inset(0 0 0 0)}to{clip-path:inset(0 0 100% 0)}}
  @keyframes curtainLogo{0%{opacity:1;transform:none}to{opacity:0;transform:translateY(-30px)}}

  .confetti-canvas{position:fixed;inset:0;width:100%;height:100%;z-index:99980;pointer-events:none}

  /* Reading progress bar on Magazine page */
  .read-progress{position:fixed;top:68px;inset-inline:0;height:3px;z-index:48;pointer-events:none;display:none}
  .read-progress.is-show{display:block}
  .read-progress span{display:block;height:100%;width:100%;background:linear-gradient(90deg,#c084fc,#7c3aed);transform-origin:right center;transform:scaleX(0)}

  /* Multi-page container */
  .dn-page{display:none}
  .dn-page.is-active{display:block}

  /* Layout shell & panels */
  .site-shell{padding-inline:clamp(8px,1.2vw,18px);max-width:1760px;margin-inline:auto;width:100%}
  .inner-page-shell{padding-top:84px}
  .panel{
    position:relative;isolation:isolate;overflow:hidden;
    border-radius:clamp(20px,2.2vw,32px);
    border:1px solid rgb(var(--ink) / .08);
    background:linear-gradient(180deg,rgb(var(--ink) / .025),rgb(var(--ink) / 0) 40%),rgb(var(--panel));
    box-shadow:0 1px 2px rgb(var(--ink) / .04),0 24px 60px -40px rgb(var(--ink) / .25);
    margin-bottom:clamp(8px,1.2vw,16px);
  }
  .panel-glow::before{
    content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;
    background:radial-gradient(60% 55% at 85% 0%,rgba(139,92,246,.16),transparent 70%),
               radial-gradient(45% 50% at 5% 100%,rgba(168,85,247,.1),transparent 70%);
  }
  .panel-pad{padding:clamp(28px,5vw,76px) clamp(16px,4vw,60px)}
  .panel-inner{max-width:1320px;margin-inline:auto}

  /* Typography */
  .h-display{font-size:clamp(1.7rem,1.1rem + 2.9vw,3.6rem);font-weight:600;line-height:1.3;color:rgb(var(--ink));text-wrap:balance}
  .h-display .muted{background:linear-gradient(120deg,#6d28d9,#9333ea 55%,#c026d3);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
  .theme-dark .h-display .muted{background-image:linear-gradient(120deg,#c4b5fd,#d8b4fe,#f0abfc)}
  .text-grad{background:linear-gradient(120deg,#5b21b6,#9333ea,#c026d3);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
  .theme-dark .text-grad{background-image:linear-gradient(120deg,#e9d5ff,#c084fc 45%,#f0abfc)}
  .lead{color:rgb(var(--ink) / .6);font-size:clamp(.95rem,.85rem + .4vw,1.15rem);line-height:1.9;max-width:44rem}
  .eyebrow{
    display:inline-flex;align-items:center;gap:.5rem;padding:.35rem .85rem;border-radius:999px;
    font-size:.75rem;font-weight:500;color:hsl(var(--brand));
    border:1px solid rgba(139,92,246,.25);background:#8b5cf61a;margin-bottom:1rem;
  }
  .eyebrow-dot{width:6px;height:6px;border-radius:50%;background:#c084fc;box-shadow:0 0 10px #c084fc;animation:badgePulse 2.5s ease-in-out infinite}

  /* Chips & Segmented Controls */
  .chip{
    display:inline-flex;align-items:center;gap:.4rem;padding:.35rem .8rem;border-radius:999px;
    font-size:.78rem;line-height:1.4;color:rgb(var(--ink) / .75);
    border:1px solid rgb(var(--ink) / .1);background:rgb(var(--ink) / .04);white-space:nowrap;
  }
  .chip-solid{background:#0a0612b8;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:#fff;border-color:#ffffff24}
  .chip-live{color:#fff;border-color:#c084fc80;background:#7c3aedd9}
  .seg{
    display:inline-flex;padding:4px;gap:2px;border-radius:999px;
    border:1px solid rgb(var(--ink) / .1);background:rgb(var(--ink) / .04);max-width:100%;
  }
  .seg button{
    padding:.45rem 1rem;border-radius:999px;font-size:.85rem;color:rgb(var(--ink) / .65);
    white-space:nowrap;transition:background-color .2s,color .2s;
  }
  .seg button:hover{color:rgb(var(--ink))}
  .seg button[aria-pressed=true]{background:rgb(var(--ink));color:rgb(var(--inv));font-weight:500}

  /* Magnetic Pills */
  .pill{
    display:inline-flex;align-items:center;justify-content:space-between;gap:.9rem;
    min-height:48px;padding-block:6px;padding-inline-start:1.35rem;padding-inline-end:6px;
    border-radius:999px;font-size:.95rem;font-weight:500;white-space:nowrap;cursor:pointer;
    translate:var(--mx,0) var(--my,0);
    transition:transform .25s ease,translate .35s cubic-bezier(.22,1,.36,1),background-color .25s ease,border-color .25s ease,box-shadow .25s ease,opacity .25s ease;
    -webkit-tap-highlight-color:transparent;
  }
  .pill:active{transform:scale(.98)}
  .pill-arrow{
    display:grid;place-items:center;width:36px;height:36px;flex:none;border-radius:50%;
    transition:transform .3s cubic-bezier(.22,1,.36,1);
  }
  .pill:hover .pill-arrow{transform:translate(-3px)}
  .pill-light{background:rgb(var(--ink));color:rgb(var(--inv));box-shadow:0 10px 40px -10px #a855f78c}
  .pill-light .pill-arrow{background:rgb(var(--inv));color:rgb(var(--ink))}
  .pill-light:hover{opacity:.9}
  .pill-ghost{
    background:rgb(var(--ink) / .05);color:rgb(var(--ink));
    border:1px solid rgb(var(--ink) / .14);
    -webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);
  }
  .pill-ghost .pill-arrow{background:rgb(var(--ink));color:rgb(var(--inv))}
  .pill-ghost:hover{background:rgb(var(--ink) / .1);border-color:rgb(var(--ink) / .24)}
  .pill-brand{
    background:linear-gradient(135deg,#8b5cf6,#6d28d9);color:#fff;
    box-shadow:0 10px 36px -10px #8b5cf6b3,inset 0 1px #ffffff2e;
  }
  .pill-brand .pill-arrow{background:#fff;color:#4c1d95}
  .pill-brand:hover{filter:brightness(1.06)}
  .pill-sm{min-height:40px;font-size:.85rem;padding-inline-start:1rem;padding-inline-end:5px;padding-block:5px;gap:.6rem}
  .pill-sm .pill-arrow{width:30px;height:30px}
  .pill-block{width:100%}

  /* Adaptive Sticky Header (exact bD) */
  .dn-header{
    position:fixed;top:0;inset-inline:0;z-index:50;
    transition:background-color .3s ease,border-color .3s ease,color .3s ease;
    border-bottom:1px solid transparent;background:transparent;
  }
  .dn-header.is-scrolled{
    background:rgb(var(--page) / .84);
    -webkit-backdrop-filter:blur(24px);backdrop-filter:blur(24px);
    border-bottom-color:rgb(var(--ink) / .07);
  }
  .dn-header-grid{
    display:grid;grid-template-columns:1fr auto 1fr;align-items:center;
    gap:.75rem;height:68px;padding-inline:1.25rem;
  }
  .dn-logo-link{justify-self:start;display:inline-flex;align-items:center}
  .dn-logo-img{height:48px;width:auto;object-fit:contain;transition:opacity .25s}
  .dn-nav{
    display:flex;align-items:center;gap:2px;padding:4px;border-radius:999px;
    border:1px solid rgb(var(--ink) / .1);background:rgb(var(--ink) / .04);
    -webkit-backdrop-filter:blur(24px);backdrop-filter:blur(24px);
  }
  .dn-nav button{
    padding:.42rem .95rem;border-radius:999px;font-size:.86rem;font-weight:500;
    color:rgb(var(--ink) / .72);transition:background-color .2s,color .2s;white-space:nowrap;
  }
  .dn-nav button:hover{color:rgb(var(--ink))}
  .dn-nav button.is-active{background:rgb(var(--ink));color:rgb(var(--inv))}
  .dn-head-end{justify-self:end;display:flex;align-items:center;gap:.5rem}
  .dn-socials{display:flex;align-items:center;gap:.2rem}
  .dn-social-btn{
    display:grid;place-items:center;width:36px;height:36px;border-radius:50%;
    color:rgb(var(--ink) / .6);transition:color .2s,background-color .2s;
  }
  .dn-social-btn:hover{color:rgb(var(--ink));background:rgb(var(--ink) / .06)}
  .dn-burger{
    display:none;place-items:center;width:44px;height:44px;border-radius:50%;
    border:1px solid rgb(var(--ink) / .1);background:rgb(var(--ink) / .05);color:rgb(var(--ink));
  }
  .dn-drawer-backdrop{
    position:fixed;inset:0;z-index:90;background:rgba(6,3,14,.65);
    -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);
    opacity:0;pointer-events:none;transition:opacity .3s;
  }
  .dn-drawer-backdrop.open{opacity:1;pointer-events:auto}
  .dn-drawer{
    position:fixed;top:0;bottom:0;right:0;z-index:91;width:min(20rem,88vw);
    background:#0a0612;border-left:1px solid rgba(255,255,255,.1);
    padding:20px;display:flex;flex-direction:column;
    transform:translateX(100%);transition:transform .35s cubic-bezier(.22,1,.36,1);
  }
  .dn-drawer.open{transform:translateX(0)}
  .dn-drawer-links{display:flex;flex-direction:column;gap:4px;margin-top:24px;flex:1;overflow-y:auto}
  .dn-drawer-links button{
    display:block;width:100%;text-align:right;padding:14px 16px;border-radius:16px;font-size:1rem;
    color:rgba(255,255,255,.75);transition:background-color .2s,color .2s;
  }
  .dn-drawer-links button.is-active{background:#fff;color:#0a0612;font-weight:500}
  .dn-drawer-links button:hover:not(.is-active){background:rgba(255,255,255,.06)}

  /* HERO (exact WD) */
  .hero-premium{
    position:relative;min-height:max(620px,100svh);
    display:flex;align-items:center;justify-content:center;
    overflow:hidden;background:#0b0616;
    border:0;border-radius:0;box-shadow:none;margin-bottom:0;
    padding-top:calc(72px + clamp(24px,4vw,56px));
    padding-bottom:clamp(104px,9vw,120px);
  }
  .hero-gradient-bg{
    position:absolute;inset:-10px;
    background:
      radial-gradient(ellipse 80% 60% at 50% 40%,rgba(76,29,117,.5) 0%,transparent 70%),
      radial-gradient(ellipse 60% 50% at 20% 60%,rgba(42,15,68,.6) 0%,transparent 60%),
      radial-gradient(ellipse 50% 40% at 80% 30%,rgba(76,29,117,.35) 0%,transparent 60%),
      linear-gradient(180deg,#140821,#1a0b30 40%,#2a0f44,#140821);
    animation:heroGradientShift 18s ease-in-out infinite alternate;
    transition:transform .4s ease-out;will-change:transform;
  }
  @keyframes heroGradientShift{0%{filter:brightness(1) hue-rotate(0deg)}50%{filter:brightness(1.05) hue-rotate(3deg)}to{filter:brightness(1) hue-rotate(-3deg)}}
  .hero-glow{position:absolute;border-radius:50%;filter:blur(80px);pointer-events:none}
  .hero-glow-1{width:500px;height:500px;top:20%;left:30%;background:#4c1d754d;animation:heroFloat1 16s ease-in-out infinite}
  .hero-glow-2{width:400px;height:400px;top:50%;right:20%;background:#6432a033;animation:heroFloat2 20s ease-in-out infinite}
  .hero-glow-3{width:300px;height:300px;bottom:20%;left:50%;background:#3c146426;animation:heroFloat3 14s ease-in-out infinite}
  @keyframes heroFloat1{0%,to{transform:translate(0) scale(1)}33%{transform:translate(30px,-20px) scale(1.05)}66%{transform:translate(-20px,15px) scale(.95)}}
  @keyframes heroFloat2{0%,to{transform:translate(0) scale(1)}50%{transform:translate(-25px,20px) scale(1.08)}}
  @keyframes heroFloat3{0%,to{transform:translate(0)}50%{transform:translate(20px,-15px)}}
  .hero-canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0}
  .hero-energy-wave{
    position:absolute;inset:0;
    background:linear-gradient(90deg,transparent 0%,rgba(120,60,200,.1) 25%,rgba(80,40,160,.08) 50%,rgba(120,60,200,.1) 75%,transparent 100%);
    background-size:200% 100%;animation:energyWaveFlow 20s linear infinite;
    mix-blend-mode:soft-light;pointer-events:none;z-index:1;
  }
  @keyframes energyWaveFlow{0%{background-position:200% 0}to{background-position:-200% 0}}
  .hero-grid{
    position:absolute;inset:-20px;
    background-image:linear-gradient(rgba(255,255,255,.04) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.04) 1px,transparent 1px);
    background-size:60px 60px;pointer-events:none;
    transition:transform .4s ease-out;will-change:transform;z-index:2;
    mask-image:radial-gradient(ellipse 70% 60% at 50% 50%,black 20%,transparent 70%);
    -webkit-mask-image:radial-gradient(ellipse 70% 60% at 50% 50%,black 20%,transparent 70%);
  }
  .hero-spotlight{
    position:absolute;width:500px;height:500px;top:50%;left:50%;
    transform:translate(-50%,-55%);
    background:radial-gradient(circle,rgba(100,50,180,.16) 0%,rgba(100,50,180,.05) 40%,transparent 65%);
    filter:blur(50px);pointer-events:none;z-index:3;
    animation:spotlightPulse 8s ease-in-out infinite;
  }
  @keyframes spotlightPulse{0%,to{opacity:.7;transform:translate(-50%,-55%) scale(1)}50%{opacity:1;transform:translate(-50%,-55%) scale(1.04)}}
  .hero-title-halo{
    position:absolute;width:900px;height:300px;top:50%;left:50%;
    transform:translate(-50%,-60%);
    background:radial-gradient(ellipse 100% 100% at 50% 50%,rgba(100,50,180,.25) 0%,rgba(80,40,150,.12) 35%,rgba(60,25,120,.04) 60%,transparent 80%);
    pointer-events:none;z-index:4;filter:blur(30px);
    animation:haloPulse 10s ease-in-out infinite;
  }
  @keyframes haloPulse{0%,to{opacity:.8}50%{opacity:1}}
  .hero-content{position:relative;z-index:10;max-width:56rem;width:100%;margin:0 auto;padding-inline:clamp(14px,3vw,24px);text-align:center}
  .hero-badge{
    display:inline-flex;align-items:center;gap:.5rem;font-size:.75rem;font-weight:500;
    letter-spacing:.08em;padding:.5rem 1.25rem;border-radius:9999px;margin-bottom:2.25rem;
    color:#c8b4dce6;border:1px solid rgba(180,160,220,.15);background:#8c64c814;
    -webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);
    opacity:0;animation:heroFade .6s ease-out .4s forwards;
  }
  .hero-badge-dot{width:6px;height:6px;border-radius:50%;background:#a882e6cc;animation:badgePulse 2.5s ease-in-out infinite}
  @keyframes badgePulse{0%,to{opacity:.5}50%{opacity:1}}
  .hero-title{font-size:clamp(2.1rem,1.2rem + 5vw,5.2rem);font-weight:600;line-height:1.25;margin-bottom:1.25rem;color:#fff;display:block}
  .hero-title-line1{display:block;opacity:0;transform:translateY(30px);animation:heroUp .8s cubic-bezier(.22,1,.36,1) .6s forwards}
  .hero-title-line2{
    display:block;opacity:0;transform:translateY(30px);animation:heroUp .8s cubic-bezier(.22,1,.36,1) .8s forwards;
    background:linear-gradient(120deg,#fff,#ddd6fe 45%,#c4b5fd);
    -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;
  }
  .hero-title-highlight-wrap{display:inline-block;position:relative}
  .hero-word-spotlight{
    position:absolute;top:50%;left:50%;width:220%;height:300%;transform:translate(-50%,-50%);
    background:radial-gradient(ellipse 50% 40% at 50% 50%,rgba(140,80,220,.2) 0%,transparent 70%);
    mix-blend-mode:soft-light;pointer-events:none;
    animation:wordSpotlightFloat 15s ease-in-out infinite;filter:blur(12px);
  }
  @keyframes wordSpotlightFloat{0%,to{transform:translate(-50%,-50%) translate(0)}50%{transform:translate(-50%,-50%) translate(6px)}}
  .hero-title-highlight{
    display:inline-block;
    background:linear-gradient(135deg,#c084fc,#a855f7,#c084fc,#b87aed,#c9a0f7);
    background-size:300% 100%;
    -webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;
    animation:titleGradientShift 13s ease-in-out infinite;
    filter:drop-shadow(0 0 25px rgba(168,85,247,.2));
  }
  @keyframes titleGradientShift{0%{background-position:0% 50%}50%{background-position:100% 50%}to{background-position:0% 50%}}
  .hero-subtitle{
    font-size:clamp(.95rem,.85rem + .5vw,1.2rem);color:#ffffff8c;
    max-width:40rem;margin:0 auto 2.25rem;line-height:1.8;
    opacity:0;transform:translateY(20px);animation:heroUp .8s ease-out 1s forwards;
  }
  .hero-buttons{
    display:flex;align-items:center;justify-content:center;gap:1rem;flex-wrap:wrap;
    opacity:0;transform:translateY(20px);animation:heroUp .8s cubic-bezier(.22,1,.36,1) 1.2s forwards;
  }
  .hero-topics{
    margin-top:2.25rem;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:.5rem;
    opacity:0;animation:heroFade .8s ease-out 1.5s forwards;
  }
  .hero-topics-label{font-size:.75rem;color:rgba(255,255,255,.4);margin-inline-end:.25rem}
  @keyframes heroFade{to{opacity:1}}
  @keyframes heroUp{to{opacity:1;transform:none}}
  .hero-scroll{
    position:absolute;bottom:clamp(14px,2.4vw,28px);left:50%;transform:translate(-50%);
    z-index:10;display:flex;flex-direction:column;align-items:center;gap:6px;
    padding:6px 12px;font-size:.7rem;color:#ffffff8c;transition:color .25s;
  }
  .hero-scroll:hover{color:#fff}
  .hero-scroll-mouse{display:block;width:22px;height:34px;border-radius:999px;border:1.5px solid currentColor;position:relative}
  .hero-scroll-dot{
    position:absolute;top:6px;left:50%;width:4px;height:7px;margin-left:-2px;
    border-radius:999px;background:#c084fc;
    animation:heroScrollDot 1.8s cubic-bezier(.65,0,.35,1) infinite;
  }
  @keyframes heroScrollDot{0%{transform:translateY(0);opacity:1}70%{transform:translateY(12px);opacity:.15}to{transform:translateY(0);opacity:1}}

  /* Scroll Reveal (exact Ze) */
  .ze{opacity:0;transform:translateY(24px);transition:opacity .7s cubic-bezier(.22,1,.36,1),transform .7s cubic-bezier(.22,1,.36,1)}
  .ze.is-in{opacity:1;transform:none}

  /* Intro Statement (exact KD) */
  .intro-statement{font-size:clamp(1.45rem,.9rem + 2.7vw,3.2rem);font-weight:600;line-height:1.55;color:rgb(var(--ink));max-width:22em;text-wrap:pretty}
  .intro-w{opacity:.16;transition:opacity .12s linear}
  .intro-points{margin-top:clamp(2rem,3vw,3rem);display:grid;gap:1rem;grid-template-columns:repeat(3,minmax(0,1fr))}
  .intro-point-card{
    display:flex;align-items:center;gap:.9rem;padding:1rem;height:100%;
    border-radius:1rem;border:1px solid rgb(var(--ink) / .08);background:rgb(var(--ink) / .02);
  }
  .intro-more-btn{
    margin-top:1.75rem;display:inline-flex;align-items:center;gap:.5rem;
    font-size:.875rem;font-weight:500;color:hsl(var(--brand));transition:opacity .2s;
  }
  .intro-more-btn:hover{opacity:.8}

  /* Section Header */
  .sec-head{display:flex;flex-direction:column;gap:1.25rem;margin-bottom:clamp(2rem,3vw,3rem)}
  @media(min-width:768px){.sec-head{flex-direction:row;align-items:flex-end;justify-content:space-between}}

  /* Media Cards with 3D tilt + specular sheen */
  .meetings-grid{display:grid;gap:clamp(16px,2vw,24px);grid-template-columns:repeat(2,minmax(0,1fr))}
  .media-card{display:block;cursor:pointer;text-align:right}
  .media-frame{
    position:relative;overflow:hidden;border-radius:clamp(14px,1.4vw,20px);
    border:1px solid rgb(var(--ink) / .09);background:rgb(var(--ink) / .06);
    aspect-ratio:16 / 9;
    transform:perspective(900px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));
    transition:transform .5s cubic-bezier(.22,1,.36,1),border-color .3s,box-shadow .3s;
  }
  .media-frame.is-tilting{transition:transform .12s linear,border-color .3s,box-shadow .3s}
  .media-frame::before{
    content:"";position:absolute;inset:0;z-index:2;
    background:radial-gradient(circle at var(--gx,50%) var(--gy,50%),rgba(255,255,255,.34),transparent 45%);
    opacity:0;transition:opacity .35s;pointer-events:none;mix-blend-mode:soft-light;
  }
  .media-frame.is-tilting::before{opacity:1}
  .media-frame::after{
    content:"";position:absolute;inset:0;z-index:1;pointer-events:none;
    background:linear-gradient(180deg,transparent 55%,rgba(10,6,18,.55) 100%);
  }
  .media-frame img{width:100%;height:100%;object-fit:cover;transition:transform .7s cubic-bezier(.22,1,.36,1)}
  .media-card:hover .media-frame img{transform:scale(1.05)}
  .media-card:hover .media-frame{border-color:#9333ea73;box-shadow:0 24px 50px -28px #6d28d98c}
  .media-badges-top{position:absolute;top:12px;inset-inline:12px;z-index:3;display:flex;align-items:center;justify-content:space-between;gap:8px}
  .media-badges-bot{position:absolute;bottom:12px;inset-inline:12px;z-index:3;display:flex}
  .media-meta{padding:1rem .25rem 0}
  .media-title{font-size:1.125rem;font-weight:600;line-height:1.5;color:rgb(var(--ink));transition:color .2s}
  .media-card:hover .media-title{color:hsl(var(--brand))}
  .media-desc{
    margin-top:.35rem;font-size:.875rem;color:rgb(var(--ink) / .55);line-height:1.7;
    display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;
  }
  .media-info{margin-top:.75rem;display:flex;flex-wrap:wrap;gap:.5rem 1rem;font-size:.75rem;color:rgb(var(--ink) / .5)}
  .media-info span{display:inline-flex;align-items:center;gap:.35rem}
  .media-info svg{color:hsl(var(--brand));flex:none}

  /* Poster2 (Meeting Detail Hero) */
  .poster2{display:grid;background:#0b0616;border-color:transparent;overflow:hidden;grid-template-columns:minmax(0,.52fr) minmax(0,1fr)}
  .poster2-media{position:relative;overflow:hidden;aspect-ratio:16 / 9;background:#0b0616;align-self:center;order:2}
  .poster2-blur{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:blur(28px) brightness(.55);transform:scale(1.15)}
  .poster2-main{position:relative;z-index:1;width:100%;height:100%;object-fit:contain}
  .poster2-info{display:flex;align-items:center;background:radial-gradient(90% 70% at 100% 0%,rgba(109,40,217,.4),transparent 70%),#0b0616;order:1;padding:clamp(22px,3.2vw,46px)}
  .poster-date{
    display:inline-flex;align-items:baseline;gap:10px;padding:8px 18px;border-radius:18px;
    border:1px solid rgba(255,255,255,.16);background:#140a248c;
    -webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);margin-bottom:1.25rem;
  }
  .poster-date-wd{font-size:.8rem;color:#d8b4fe}
  .poster-date-day{font-size:clamp(2rem,1.4rem + 1.8vw,3rem);font-weight:700;line-height:1.05;color:#fff}
  .poster-date-mo{font-size:.85rem;color:#ffffffbf}
  .poster-bar{height:8px;border-radius:999px;background:#ffffff24;overflow:hidden;margin-top:.5rem}
  .poster-bar span{display:block;height:100%;border-radius:inherit;background:linear-gradient(270deg,#c084fc,#7c3aed);transition:width .8s cubic-bezier(.22,1,.36,1)}

  /* Marquee (exact kL) */
  .marquee{
    overflow:hidden;direction:ltr;margin-bottom:clamp(8px,1.2vw,16px);
    padding-block:clamp(10px,1.6vw,22px);
    -webkit-mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent);
    mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent);
  }
  .marquee-track{display:flex;width:max-content;animation:marquee 38s linear infinite}
  .marquee:hover .marquee-track{animation-play-state:paused}
  .marquee-row{display:flex;align-items:center;flex:none;direction:rtl}
  .marquee-row span{display:inline-flex;align-items:center;font-size:clamp(2.2rem,7vw,6rem);font-weight:700;line-height:1.5;white-space:nowrap;color:rgb(var(--ink))}
  .marquee-row span.is-outline{color:transparent;-webkit-text-stroke:1.5px rgba(124,58,237,.7)}
  .marquee-row i{display:inline-block;width:.22em;height:.22em;margin-inline:.45em;border-radius:50%;background:#a855f7}
  @keyframes marquee{to{transform:translate(-50%)}}

  /* About Bento Grid */
  .bento-grid{display:grid;gap:1rem;grid-template-columns:repeat(3,minmax(0,1fr))}
  .bento-span2{grid-column:span 2}
  .bento{
    position:relative;overflow:hidden;height:100%;
    border-radius:clamp(16px,1.6vw,24px);
    border:1px solid rgb(var(--ink) / .08);background:rgb(var(--ink) / .025);
    padding:clamp(20px,2.4vw,32px);transition:border-color .3s,background-color .3s;
  }
  .bento:hover{border-color:#9333ea59;background:rgb(var(--ink) / .04)}
  .bento-accent{
    background:radial-gradient(80% 90% at 100% 0%,#8b5cf6,transparent 70%),linear-gradient(150deg,#5b21b6,#2e1065)!important;
    border-color:transparent!important;display:flex;flex-direction:column;justify-content:flex-end;min-height:240px;
  }
  .bento-icon{
    display:grid;place-items:center;width:44px;height:44px;border-radius:14px;flex:none;
    color:hsl(var(--brand));background:#8b5cf61f;border:1px solid rgba(167,139,250,.22);margin-bottom:1.1rem;
  }
  .bento h3{font-size:1.125rem;font-weight:600;color:rgb(var(--ink));margin-bottom:.5rem}
  .bento p{font-size:.875rem;color:rgb(var(--ink) / .55);line-height:1.95}
  .bento-accent p{font-size:clamp(1.125rem,1rem + .6vw,1.5rem);color:#fff;font-weight:500;line-height:1.85;max-width:42rem}
  .bento-vision{display:flex;flex-direction:column;justify-content:center}
  .bento-vision .v-label{font-size:.75rem;color:hsl(var(--brand));margin-bottom:.5rem;font-weight:600}
  .bento-vision p{font-size:1rem;color:rgb(var(--ink) / .8);line-height:1.95}

  /* Wellness Zone */
  .wellness{
    background:radial-gradient(60% 60% at 20% 50%,rgba(168,85,247,.2),transparent 70%),
               radial-gradient(50% 50% at 85% 20%,rgba(109,40,217,.22),transparent 70%),#0a0612;
    border-color:transparent;
  }
  .wellness-grid{display:grid;align-items:center;gap:clamp(2rem,4vw,3.5rem);grid-template-columns:minmax(0,5fr) minmax(0,6fr)}
  .wellness-flower{width:100%;max-width:380px;margin-inline:auto;display:block;overflow:visible}
  .wellness-flower .wellness-petal{transform:scale(.15);transform-origin:0 0;opacity:0}
  .wellness-flower .wellness-label{opacity:0;transition:opacity .6s ease .7s}
  .wellness-flower.is-open .wellness-petal{animation:wellness-bloom .9s cubic-bezier(.2,.8,.2,1) forwards}
  .wellness-flower.is-open .wellness-label{opacity:1}
  @keyframes wellness-bloom{to{transform:scale(1);opacity:1}}
  .wellness-logo{height:52px;width:auto;margin-bottom:1.25rem;display:block}
  .wellness-chips{margin-top:1.5rem;display:flex;flex-wrap:wrap;gap:.5rem}
  .wellness-chips li{
    display:inline-flex;align-items:center;gap:.4rem;border-radius:999px;
    border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.06);
    padding:.4rem .85rem;font-size:.875rem;color:rgba(255,255,255,.85);
  }

  /* Founder Panel + 3D-Scale Carousel */
  .founder{
    background:radial-gradient(60% 50% at 85% 0%,rgba(139,92,246,.35),transparent 70%),
               radial-gradient(50% 45% at 0% 100%,rgba(109,40,217,.3),transparent 70%),#1a0b33;
    border-color:transparent;
  }
  .founder-top{display:grid;align-items:center;gap:clamp(2rem,4vw,3.5rem);grid-template-columns:minmax(0,5fr) minmax(0,7fr)}
  .founder-portrait{
    position:relative;aspect-ratio:1 / 1.05;max-width:460px;margin-inline:auto;width:100%;
    border-radius:clamp(22px,2.4vw,34px);overflow:hidden;
    border:1px solid rgba(255,255,255,.22);background:#4c2a85;
    box-shadow:0 40px 80px -40px #000c;
  }
  .founder-portrait img{width:100%;height:100%;object-fit:cover;object-position:center top}
  .founder-tag{
    position:absolute;inset-inline:12px;bottom:12px;display:flex;flex-direction:column;gap:2px;
    padding:12px 16px;border-radius:18px;background:#140a249e;
    -webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);
    border:1px solid rgba(255,255,255,.14);
  }
  .founder-tag b{font-size:1.05rem;color:#fff}
  .founder-tag span{font-size:.8rem;color:#ffffffb8}
  .founder-bio{font-size:clamp(1.08rem,1rem + .4vw,1.4rem);line-height:2.2;color:rgba(255,255,255,.85)}
  .founder-badges{margin-top:1.5rem;display:flex;flex-wrap:wrap;gap:.5rem}
  .founder-badges .chip{padding:.5rem 1rem;font-size:.875rem;white-space:normal}
  .founder-carousel-wrap{margin-top:clamp(3.5rem,5vw,5rem)}
  .founder-carousel{position:relative}
  .founder-viewport{overflow:hidden;padding-block:8px}
  .founder-track{display:flex;align-items:center;transition:transform .55s cubic-bezier(.22,1,.36,1);will-change:transform}
  .founder-slide{
    flex:0 0 30%;min-width:0;padding-inline:6px;
    transition:transform .5s cubic-bezier(.22,1,.36,1),opacity .5s ease,filter .5s ease;
    transform:scale(.82);opacity:.4;filter:saturate(.7);
  }
  .founder-slide[data-active=true]{transform:scale(1);opacity:1;filter:none}
  .founder-slide button{
    display:block;width:100%;aspect-ratio:4 / 5;
    border-radius:clamp(16px,1.8vw,26px);overflow:hidden;
    background:#ffffff0f;box-shadow:0 30px 60px -30px #000c;
  }
  .founder-slide img{width:100%;height:100%;object-fit:cover;object-position:center 20%;user-select:none;pointer-events:none}
  .founder-arrow{
    position:absolute;top:calc(50% - 34px);z-index:2;display:grid;place-items:center;
    width:44px;height:44px;border-radius:50%;color:#fff;
    background:#140a2499;border:1px solid rgba(255,255,255,.22);
    -webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);transition:background-color .2s;
  }
  .founder-arrow:hover{background:#7c3aedd9}
  .founder-arrow-prev{right:12px}
  .founder-arrow-next{left:12px}
  .founder-dots{margin-top:1.5rem;display:flex;justify-content:center;gap:.5rem}
  .founder-dots button{height:8px;width:8px;border-radius:999px;background:rgba(255,255,255,.25);transition:width .3s ease,background-color .3s}
  .founder-dots button.is-active{width:24px;background:#a78bfa}

  /* Latest Magazine Panel + Full Magazine Page */
  .mag-panel-inner{display:flex;align-items:center;gap:clamp(1.5rem,3vw,2.5rem)}
  .mag-cover-tilt{
    width:176px;aspect-ratio:3 / 4;flex:none;border-radius:16px;overflow:hidden;
    border:1px solid rgb(var(--ink) / .1);
    box-shadow:0 30px 60px -20px rgba(139,92,246,.6);
    transform:rotate(-3deg);transition:transform .5s cubic-bezier(.22,1,.36,1);
    background:rgb(var(--ink) / .05);cursor:pointer;
  }
  .mag-panel-inner:hover .mag-cover-tilt{transform:rotate(0deg) scale(1.03)}
  .mag-cover-tilt img{width:100%;height:100%;object-fit:cover}
  .mag-page-layout{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:3rem;align-items:start}
  .mag-body{color:rgb(var(--ink) / .84);font-size:clamp(1.02rem,.96rem + .25vw,1.16rem);line-height:2.1}
  .mag-body>*+*{margin-top:1.35em}
  .mag-section{display:flex;align-items:baseline;gap:.7em;margin-top:2.2em}
  .mag-section-no{
    font-size:2em;font-weight:700;line-height:1;
    background:linear-gradient(135deg,#a855f7,#6d28d9);
    -webkit-background-clip:text;background-clip:text;color:transparent;
  }
  .mag-section h2{font-size:clamp(1.25rem,1.05rem + .8vw,1.65rem);font-weight:600;color:rgb(var(--ink))}
  .mag-callout{padding:clamp(16px,2.2vw,26px);border-radius:20px;border:1px solid rgba(139,92,246,.3);background:#8b5cf60d;font-weight:500;color:rgb(var(--ink))}
  .mag-list{display:grid;gap:.75em}
  .mag-list li{position:relative;padding-inline-start:1.4em}
  .mag-list li::before{content:"";position:absolute;inset-inline-start:0;top:.9em;width:.5em;height:.5em;border-radius:999px;background:#8b5cf6}
  .mag-quote{padding:clamp(18px,2.4vw,30px);border-radius:22px;background:#8b5cf612;border-inline-start:4px solid #8b5cf6;font-size:1.08em;font-weight:500;color:rgb(var(--ink))}
  .mag-toc{position:sticky;top:92px}
  .mag-toc-title{font-size:.8rem;font-weight:600;color:rgb(var(--ink) / .5);margin-bottom:.8rem}
  .mag-toc ol{display:grid;gap:.25rem;border-inline-start:2px solid rgb(var(--ink) / .08);list-style:none}
  .mag-toc button{
    display:flex;gap:.5rem;width:100%;text-align:right;padding:.45rem .85rem;margin-inline-start:-2px;
    border-inline-start:2px solid transparent;font-size:.86rem;line-height:1.55;
    color:rgb(var(--ink) / .55);transition:color .2s,border-color .2s;
  }
  .mag-toc button span{font-weight:700;color:rgb(var(--ink) / .35)}
  .mag-toc button:hover,.mag-toc button.is-active{color:#6d28d9;border-inline-start-color:#7c3aed}

  /* Forms & Tickets */
  .dn-form-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:clamp(1.5rem,3vw,3rem);align-items:start}
  .field-wrap{margin-bottom:14px}
  .field-wrap label{display:block;font-size:.84rem;font-weight:500;color:rgb(var(--ink) / .75);margin-bottom:6px}
  .field-wrap input,.field-wrap textarea,.field-wrap select{
    width:100%;padding:13px 16px;border-radius:16px;
    border:1px solid rgb(var(--ink) / .14);background:rgb(var(--ink) / .03);
    color:rgb(var(--ink));font-family:inherit;font-size:.95rem;outline:none;
    transition:border-color .2s,box-shadow .2s,background-color .2s;
  }
  .field-wrap input:focus,.field-wrap textarea:focus,.field-wrap select:focus{
    border-color:#7c3aed;background:rgb(var(--panel));box-shadow:0 0 0 4px rgba(124,58,237,.14);
  }
  .ticket{
    border-radius:24px;overflow:hidden;border:1px solid rgba(255,255,255,.16);
    background:linear-gradient(160deg,#3b1775,#140821);text-align:center;color:#fff;
    max-width:420px;margin-inline:auto;
  }
  .ticket-top{padding:24px 20px}
  .ticket-cut{height:1px;border-top:2px dashed rgba(255,255,255,.22);position:relative}
  .ticket-cut::before,.ticket-cut::after{content:"";position:absolute;top:-11px;width:22px;height:22px;border-radius:50%;background:rgb(var(--panel))}
  .ticket-cut::before{right:-11px}
  .ticket-cut::after{left:-11px}
  .ticket-bottom{padding:20px}

  /* Empty state orbit animation (exact admin-empty-art from darnokhba) */
  .empty-orbit{position:relative;width:128px;height:128px;margin:0 auto 20px;display:grid;place-items:center}
  .empty-orbit i{position:absolute;inset:0;border-radius:50%;border:1.5px dashed rgba(124,58,237,.32);animation:emptySpin 26s linear infinite}
  .empty-orbit i:nth-child(2){inset:18px;border-style:solid;border-color:#7c3aed2e;animation-direction:reverse;animation-duration:18s}
  .empty-orbit i:nth-child(1)::after{content:"";position:absolute;top:-5px;left:50%;width:9px;height:9px;margin-left:-4.5px;border-radius:50%;background:#a855f7}
  .empty-orbit span{
    position:relative;display:grid;place-items:center;width:62px;height:62px;border-radius:20px;color:#fff;
    background:linear-gradient(135deg,#8b5cf6,#6d28d9);box-shadow:0 16px 30px -14px #6d28d9e6;
  }
  @keyframes emptySpin{to{transform:rotate(360deg)}}

  /* Final CTA */
  .cta-inner{text-align:center;display:flex;flex-direction:column;align-items:center}

  /* Footer (exact CD) */
  .dn-footer-grid{display:grid;grid-template-columns:1.6fr 1fr 1fr;gap:2.5rem}
  .dn-footer-logo{height:56px;width:auto;margin-bottom:1.25rem}
  .dn-footer-socials{display:flex;align-items:center;gap:.5rem;margin-top:1.25rem}
  .dn-footer-socials a{
    display:grid;place-items:center;width:44px;height:44px;border-radius:50%;
    border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);
    color:rgba(255,255,255,.7);transition:color .2s,border-color .2s;
  }
  .dn-footer-socials a:hover{color:#fff;border-color:rgba(255,255,255,.25)}
  .dn-footer-col h4{font-size:.875rem;font-weight:600;color:#fff;margin-bottom:1rem}
  .dn-footer-col li+li{margin-top:.75rem}
  .dn-footer-col button,.dn-footer-col a,.dn-footer-col p{font-size:.875rem;color:rgba(255,255,255,.55);transition:color .2s}
  .dn-footer-col button:hover,.dn-footer-col a:hover{color:#fff}
  .footer-mark{
    font-size:clamp(3.2rem,15vw,15rem);font-weight:700;line-height:1.1;
    text-align:center;white-space:nowrap;
    background-image:linear-gradient(90deg,#6d28d9,#a855f7,#f0abfc,#a855f7,#6d28d9,#a855f7,#f0abfc,#a855f7,#6d28d9);
    background-size:200% 100%;background-position:0% 0;
    -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;
    opacity:.85;
    -webkit-mask-image:linear-gradient(180deg,#000 35%,rgba(0,0,0,.35) 100%);
    mask-image:linear-gradient(180deg,#000 35%,#00000059);
    animation:footerMarkFlow 4s linear infinite;
    user-select:none;pointer-events:none;
  }
  @keyframes footerMarkFlow{0%{background-position:0% 0}to{background-position:200% 0}}
  .dn-footer-bottom{
    padding:12px 20px 24px;display:flex;flex-wrap:wrap;align-items:center;
    justify-content:space-between;gap:8px;font-size:.75rem;color:rgba(255,255,255,.45);
  }

  /* Responsive */
  @media(max-width:1023px){
    .dn-nav,.dn-socials,.dn-header-cta-wrap{display:none}
    .dn-burger{display:grid}
    .dn-header-grid{grid-template-columns:1fr auto}
    .bento-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
    .founder-slide{flex:0 0 40%}
    .mag-page-layout{grid-template-columns:1fr}
    .mag-toc{display:none}
  }
  @media(max-width:767px){
    .hero-glow-1{width:280px;height:280px}
    .hero-glow-2{width:220px;height:220px}
    .hero-glow-3{width:180px;height:180px}
    .hero-spotlight{width:300px;height:300px}
    .hero-title-halo{width:400px;height:180px}
    .hero-grid{background-size:40px 40px}
    .hero-badge{margin-bottom:1.5rem}
    .hero-subtitle{margin-bottom:2rem}
    .hero-energy-wave{animation-duration:30s;opacity:.5}
    .intro-points,.meetings-grid,.bento-grid,.wellness-grid,.founder-top,.dn-footer-grid,.dn-form-grid,.poster2{grid-template-columns:1fr}
    .poster2-media{order:1}
    .poster2-info{order:2}
    .bento-span2{grid-column:span 1}
    .founder-slide{flex:0 0 62%}
    .mag-panel-inner{flex-direction:column;text-align:center}
    .dn-footer-bottom{justify-content:center;text-align:center}
  }
  @media(prefers-reduced-motion:reduce){
    .hero-gradient-bg,.hero-glow-1,.hero-glow-2,.hero-glow-3,.hero-spotlight,.hero-title-halo,.hero-word-spotlight,.hero-energy-wave,.hero-title-highlight,.hero-badge-dot,.eyebrow-dot,.hero-scroll-dot,.marquee-track,.footer-mark{animation:none!important}
    .ze,.hero-badge,.hero-title-line1,.hero-title-line2,.hero-subtitle,.hero-buttons,.hero-topics,.intro-w{opacity:1!important;transform:none!important;animation:none!important}
    .wellness-flower .wellness-petal,.wellness-flower .wellness-label{animation:none!important;transform:none!important;opacity:1!important}
  }
</style>
</head>
<body>
  <!-- Custom Interactive Cursor -->
  <div id="cursorRing" class="cursor-ring" aria-hidden="true"><span id="cursorLabel"></span></div>
  <div id="cursorDot" class="cursor-dot" aria-hidden="true"></div>

  <!-- Reading Progress Bar (shown on Magazine page) -->
  <div id="readProgress" class="read-progress" aria-hidden="true"><span id="readProgressBar"></span></div>

  <!-- Split-Curtain Intro Preloader -->
  <div id="introOverlay" class="intro" data-phase="boot" aria-hidden="true">
    <div class="intro-half intro-half-r"></div>
    <div class="intro-half intro-half-l"></div>
    <div class="intro-center">
      <p class="intro-tagline">حين تلتقي العقول…</p>
      <span class="intro-line"></span>
      <img src="/stock/darnokhba/logo-white.webp" alt="" class="intro-logo" />
    </div>
  </div>

  <!-- Adaptive Sticky Header (exact bD: transparent dark on Home Hero -> frosted light + dark logo on scroll or inner pages) -->
  <header id="dnHeader" class="dn-header theme-dark">
    <div class="site-shell">
      <div class="dn-header-grid">
        <button type="button" class="dn-logo-link" data-go-page="home" aria-label="${brand}">
          <img id="dnLogoImg" src="/stock/darnokhba/logo-white.webp" alt="${brand}" class="dn-logo-img" />
        </button>

        <nav class="dn-nav" aria-label="القائمة">
          <button type="button" class="is-active" data-go-page="home">الرئيسية</button>
          <button type="button" data-go-page="meetings">اللقاءات</button>
          <button type="button" data-go-page="articles">المقالات</button>
          <button type="button" data-go-page="magazine">المجلة</button>
          <button type="button" data-go-page="announcements">الإعلانات</button>
          <button type="button" data-go-page="contact">تواصل معنا</button>
        </nav>

        <div class="dn-head-end">
          <div class="dn-socials" aria-label="التواصل الاجتماعي">
            <a href="https://www.instagram.com/darnokhba/" target="_blank" rel="noopener noreferrer" class="dn-social-btn" aria-label="إنستغرام">${igSvg}</a>
            <a href="https://www.tiktok.com/@darnokhba" target="_blank" rel="noopener noreferrer" class="dn-social-btn" aria-label="تيك توك">${ttSvg}</a>
            <a href="https://x.com/darnokhba" target="_blank" rel="noopener noreferrer" class="dn-social-btn" aria-label="إكس">${xSvg}</a>
          </div>
          <div class="dn-header-cta-wrap">
            <button type="button" class="pill pill-ghost pill-sm" data-go-page="meetings">
              <span>احجز مقعدك</span>
              <span class="pill-arrow" aria-hidden="true">${arrowLeftSvg}</span>
            </button>
          </div>
          <button type="button" id="dnBurger" class="dn-burger" aria-label="القائمة">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
          </button>
        </div>
      </div>
    </div>
  </header>

  <!-- Mobile Drawer -->
  <div id="dnDrawerBackdrop" class="dn-drawer-backdrop"></div>
  <aside id="dnDrawer" class="dn-drawer theme-dark" aria-label="القائمة">
    <img src="/stock/darnokhba/logo-white.webp" alt="${brand}" style="height:44px;width:auto;align-self:flex-start;margin-top:4px" />
    <div class="dn-drawer-links">
      <button type="button" class="is-active" data-go-page="home">الرئيسية</button>
      <button type="button" data-go-page="meetings">اللقاءات</button>
      <button type="button" data-go-page="articles">المقالات</button>
      <button type="button" data-go-page="magazine">المجلة</button>
      <button type="button" data-go-page="announcements">الإعلانات</button>
      <button type="button" data-go-page="contact">تواصل معنا</button>
    </div>
    <div style="padding-top:16px;border-top:1px solid rgba(255,255,255,.1)">
      <button type="button" class="pill pill-brand pill-block" data-go-page="meetings">
        <span>احجز مقعدك</span>
        <span class="pill-arrow" aria-hidden="true">${arrowLeftSvg}</span>
      </button>
      <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-top:16px">
        <a href="https://www.instagram.com/darnokhba/" target="_blank" rel="noopener noreferrer" class="dn-social-btn" style="width:44px;height:44px;border:1px solid rgba(255,255,255,.1)" aria-label="إنستغرام">${igSvg}</a>
        <a href="https://www.tiktok.com/@darnokhba" target="_blank" rel="noopener noreferrer" class="dn-social-btn" style="width:44px;height:44px;border:1px solid rgba(255,255,255,.1)" aria-label="تيك توك">${ttSvg}</a>
        <a href="https://x.com/darnokhba" target="_blank" rel="noopener noreferrer" class="dn-social-btn" style="width:44px;height:44px;border:1px solid rgba(255,255,255,.1)" aria-label="إكس">${xSvg}</a>
      </div>
    </div>
  </aside>

  <!-- ==================== PAGE 1: HOME ==================== -->
  <div class="dn-page is-active" data-page="home">
    <section id="top" class="hero-premium hero-panel panel theme-dark">
      <div id="heroGradBg" class="hero-gradient-bg" aria-hidden="true"></div>
      <div class="hero-glow hero-glow-1" aria-hidden="true"></div>
      <div class="hero-glow hero-glow-2" aria-hidden="true"></div>
      <div class="hero-glow hero-glow-3" aria-hidden="true"></div>
      <canvas id="canvasStars" class="hero-canvas" aria-hidden="true"></canvas>
      <canvas id="canvasNet" class="hero-canvas" aria-hidden="true"></canvas>
      <div class="hero-energy-wave" aria-hidden="true"></div>
      <div id="heroGrid" class="hero-grid" aria-hidden="true"></div>
      <div class="hero-spotlight" aria-hidden="true"></div>
      <div class="hero-title-halo" aria-hidden="true"></div>

      <div class="hero-content">
        <div>
          <span class="hero-badge">
            <span class="hero-badge-dot" aria-hidden="true"></span>
            منصة معرفية متميزة
          </span>
        </div>
        <h1 class="hero-title">
          <span class="hero-title-line1">
            ${wordFirst}
            <span class="hero-title-highlight-wrap">
              <span class="hero-word-spotlight" aria-hidden="true"></span>
              <span class="hero-title-highlight">${wordHighlight}</span>
            </span>${wordRest ? ` ${wordRest}` : ''}
          </span>
          <span class="hero-title-line2">حين تلتقي العقول.</span>
        </h1>
        <p class="hero-subtitle">فضاء فكري وثقافي يجمع نخبة العقول لبناء حوارات معرفية هادفة تسهم في تشكيل المستقبل</p>
        <div class="hero-buttons">
          <button type="button" class="pill pill-light" data-go-page="meetings">
            <span>استعرض اللقاءات</span>
            <span class="pill-arrow" aria-hidden="true">${arrowLeftSvg}</span>
          </button>
          <button type="button" class="pill pill-ghost" data-go-page="contact">
            <span>تواصل معنا</span>
            <span class="pill-arrow" aria-hidden="true">${arrowLeftSvg}</span>
          </button>
        </div>
        <div class="hero-topics">
          <span class="hero-topics-label">محاور لقاءاتنا</span>
          ${topics.map((t) => `<span class="chip">${t}</span>`).join('')}
        </div>
      </div>

      <button type="button" id="heroScrollBtn" class="hero-scroll" aria-label="انزل لاستكشاف الصفحة">
        <span class="hero-scroll-mouse"><span class="hero-scroll-dot"></span></span>
        <span>اكتشف</span>
      </button>
    </section>

    <div class="site-shell" style="padding-top:clamp(8px,1.2vw,16px)">
      <!-- Scroll-Reactive Word Reveal Intro -->
      <section id="intro" class="panel panel-glow">
        <div class="panel-pad">
          <div class="panel-inner">
            <span class="eyebrow"><span class="eyebrow-dot"></span>عن ${shortBrand}</span>
            <p id="introStatement" class="intro-statement">
              ${introStatement
                .split(/\s+/)
                .filter(Boolean)
                .map((w) => `<span class="intro-w">${esc(w)}</span> `)
                .join('')}
            </p>
            <div class="intro-points">
              <div class="ze" style="transition-delay:0ms">
                <div class="intro-point-card">
                  <span class="bento-icon" style="margin-bottom:0">${usersSvg}</span>
                  <div>
                    <b style="display:block;font-size:1rem;font-weight:600">لقاءات حضورية</b>
                    <span style="display:block;font-size:.875rem;color:rgb(var(--ink) / .55)">جلسات حوارية تجمع المتخصصين والمهتمين</span>
                  </div>
                </div>
              </div>
              <div class="ze" style="transition-delay:80ms">
                <div class="intro-point-card">
                  <span class="bento-icon" style="margin-bottom:0"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg></span>
                  <div>
                    <b style="display:block;font-size:1rem;font-weight:600">محتوى معرفي</b>
                    <span style="display:block;font-size:.875rem;color:rgb(var(--ink) / .55)">مقالات ومجلة بأقلام نخبة الكتّاب</span>
                  </div>
                </div>
              </div>
              <div class="ze" style="transition-delay:160ms">
                <div class="intro-point-card">
                  <span class="bento-icon" style="margin-bottom:0"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l1.912 5.813a2 2 0 0 0 1.275 1.275L21 12l-5.813 1.912a2 2 0 0 0-1.275 1.275L12 21l-1.912-5.813a2 2 0 0 0-1.275-1.275L3 12l5.813-1.912a2 2 0 0 0 1.275-1.275L12 3Z"/></svg></span>
                  <div>
                    <b style="display:block;font-size:1rem;font-weight:600">مجتمع فكري</b>
                    <span style="display:block;font-size:.875rem;color:rgb(var(--ink) / .55)">فضاء للحوار وصناعة الأثر الثقافي</span>
                  </div>
                </div>
              </div>
            </div>
            <button type="button" class="intro-more-btn" id="scrollToAboutBtn">
              تعرّف علينا أكثر
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14"/><path d="m19 12-7 7-7-7"/></svg>
            </button>
          </div>
        </div>
      </section>

      <!-- Meetings Showcase -->
      <section class="panel panel-glow">
        <div class="panel-pad">
          <div class="panel-inner">
            <div class="sec-head ze">
              <div>
                <span class="eyebrow"><span class="eyebrow-dot"></span>اللقاءات</span>
                <h2 class="h-display">لقاءات <span class="text-grad">تستحق الحضور.</span></h2>
                <p class="lead" style="margin-top:.75rem">جلسات حوارية ومعرفية تجمع المتخصصين والمهتمين. اختر اللقاء الذي يهمك واحجز مقعدك.</p>
              </div>
              <div style="flex:none">
                <button type="button" class="pill pill-ghost" data-go-page="meetings">
                  <span>عرض الكل</span>
                  <span class="pill-arrow" aria-hidden="true">${arrowLeftSvg}</span>
                </button>
              </div>
            </div>
            <div class="meetings-grid">
              ${meetings.map((m, idx) => meetingCardHtml(m, idx)).join('')}
            </div>
          </div>
        </div>
      </section>

      <!-- Infinite Solid / Outline Marquee -->
      <div class="marquee" aria-hidden="true">
        <div class="marquee-track">
          ${[0, 1]
            .map(
              () => `<div class="marquee-row">${marqueeItems
                .map((word, idx) => `<span class="${idx % 2 ? 'is-outline' : ''}">${word}<i></i></span>`)
                .join('')}</div>`
            )
            .join('')}
        </div>
      </div>

      <!-- About Asymmetric 3x3 Bento Grid -->
      <section id="about" class="panel">
        <div class="panel-pad">
          <div class="panel-inner">
            <div class="sec-head ze">
              <div>
                <span class="eyebrow"><span class="eyebrow-dot"></span>من نحن</span>
                <h2 class="h-display">فضاء واحد، <span class="muted">لكل ما يثري العقل.</span></h2>
              </div>
            </div>
            <div class="bento-grid">
              <div class="ze bento-span2">
                <div class="bento bento-accent theme-dark">
                  <p>${brand} هي منصة فكرية وثقافية تهدف إلى إثراء المشهد المعرفي العربي من خلال لقاءات ومحتوى متميز</p>
                </div>
              </div>
              <div class="ze" style="transition-delay:60ms">
                <div class="bento">
                  <div class="bento-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg></div>
                  <h3>محتوى معرفي</h3>
                  <p>مقالات ودراسات متعمقة تغطي مختلف المجالات الفكرية والثقافية بأقلام نخبة الكتاب والمفكرين</p>
                </div>
              </div>
              <div class="ze" style="transition-delay:120ms">
                <div class="bento">
                  <div class="bento-icon">${usersSvg}</div>
                  <h3>لقاءات حصرية</h3>
                  <p>جلسات حوارية ونقاشية تجمع المتخصصين والمهتمين في بيئة تفاعلية محفزة للإبداع</p>
                </div>
              </div>
              <div class="ze" style="transition-delay:180ms">
                <div class="bento">
                  <div class="bento-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg></div>
                  <h3>رؤية مستقبلية</h3>
                  <p>نسعى لتكوين مجتمع معرفي متميز يسهم في صناعة التحولات الفكرية والثقافية الإيجابية</p>
                </div>
              </div>
              <div class="ze" style="transition-delay:240ms">
                <div class="bento">
                  <div class="bento-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg></div>
                  <h3>الهدف</h3>
                  <p>بناء جسور معرفية بين المفكرين والمهتمين وتوفير منصة حوارية راقية</p>
                </div>
              </div>
              <div class="ze" style="transition-delay:60ms">
                <div class="bento">
                  <div class="bento-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg></div>
                  <h3>الطموح</h3>
                  <p>الوصول إلى مليون متابع عربي مهتم بالمحتوى المعرفي الجاد والمؤثر</p>
                </div>
              </div>
              <div class="ze" style="transition-delay:120ms">
                <div class="bento">
                  <div class="bento-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l1.912 5.813a2 2 0 0 0 1.275 1.275L21 12l-5.813 1.912a2 2 0 0 0-1.275 1.275L12 21l-1.912-5.813a2 2 0 0 0-1.275-1.275L3 12l5.813-1.912a2 2 0 0 0 1.275-1.275L12 3Z"/></svg></div>
                  <h3>التأثير</h3>
                  <p>المساهمة في تشكيل وعي ثقافي عربي متجدد ومنفتح على العالم</p>
                </div>
              </div>
              <div class="ze" style="transition-delay:200ms">
                <div class="bento bento-vision">
                  <span class="v-label">رؤيتنا</span>
                  <p>نطمح لأن نكون المنصة الأولى عربيًا في صناعة المحتوى المعرفي المتميز وبناء مجتمعات فكرية مؤثرة</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Wellness Zone 7-Petal Blooming Flower -->
      <section class="panel theme-dark wellness">
        <div class="panel-pad">
          <div class="panel-inner wellness-grid">
            <div class="ze">
              <svg id="wellnessFlower" viewBox="-210 -210 420 420" class="wellness-flower" role="img" aria-label="زهرة العافية">
                ${wellnessPetalsSvg}
                <circle r="14" fill="#fff" fill-opacity="0.9"></circle>
                ${wellnessLabelsSvg}
              </svg>
            </div>
            <div class="ze" style="transition-delay:100ms">
              <img src="/stock/darnokhba/wellness-zone-logo.webp" alt="منطقة العافية · Wellness Zone" class="wellness-logo" loading="lazy" />
              <span class="eyebrow"><span class="eyebrow-dot"></span>${shortBrand} جزء من منطقة العافية</span>
              <h2 class="h-display">اكتشف عمرك البيولوجي</h2>
              <p class="lead" style="margin-top:1rem">تقييم شامل لجودة حياتك في ٧ محاور، يعطيك عمرك البيولوجي وزهرة عافيتك. ٣٥ سؤال في ٤ دقائق.</p>
              <ul class="wellness-chips">
                <li>${clockSvg} ٤ دقائق</li>
                <li><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> سري</li>
                <li><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/></svg> مجاني</li>
              </ul>
              <div style="margin-top:2rem">
                <a href="https://thewellnesszone.center/quiz" target="_blank" rel="noopener" class="pill pill-brand">
                  <span>ابدأ الاختبار</span>
                  <span class="pill-arrow" aria-hidden="true">${arrowUpLeftSvg}</span>
                </a>
              </div>
              <p style="margin-top:1rem;font-size:.75rem;color:rgba(255,255,255,.45)">للتوعية فقط، وليس تشخيصاً طبياً.</p>
            </div>
          </div>
        </div>
      </section>

      <!-- Founder Panel + 3D-Scale 8-Photo Carousel -->
      <section class="panel theme-dark founder">
        <div class="panel-pad">
          <div class="panel-inner">
            <div class="ze" style="text-align:center;margin-bottom:clamp(2rem,3.5vw,3rem)">
              <span class="eyebrow">${usersSvg} من وراء الدار</span>
              <h2 class="h-display">عن د. شذى <span class="text-grad">أبوعوف</span></h2>
            </div>
            <div class="founder-top">
              <div class="ze">
                <div class="founder-portrait">
                  <img src="/stock/darnokhba/founder-portrait.webp" alt="د. شذى أبوعوف" loading="lazy" />
                  <div class="founder-tag">
                    <b>د. شذى أبوعوف</b>
                    <span>مؤسِّسة ${brand}</span>
                  </div>
                </div>
              </div>
              <div class="ze" style="transition-delay:100ms">
                <p class="founder-bio">
                  استشاري التغذية العلاجية والرياضية وعلاج السمنة ومضاعفاتها للأطفال والبالغين، حاصلة على جائزة الكلية الملكية البريطانية لأفضل بحث علمي لعلاج السمنة ومضاعفاتها وجودة الحياة، عضو الجمعية السعودية للسمنة، والجمعية البريطانية للتغذية، وعضو الجمعية السعودية للغذاء والتغذية
                </p>
                <div class="founder-badges">
                  <span class="chip">دكتوراه علاج سمنة</span>
                  <span class="chip">ماجستير تغذية إكلينيكية</span>
                  <span class="chip">جامعة جلاسجو، بريطانيا</span>
                </div>
              </div>
            </div>

            <div class="founder-carousel-wrap">
              <div class="ze" style="text-align:center;margin-bottom:2rem">
                <h3 style="font-size:clamp(1.5rem,2.4vw,1.9rem);font-weight:600;color:#fff">رحلة من الإنجاز والتأثير</h3>
                <p style="margin-top:.5rem;font-size:.95rem;color:rgba(255,255,255,.6)">محطات علمية ومشاركات دولية في جودة الحياة والصحة المجتمعية</p>
              </div>
              <div id="founderCarousel" class="founder-carousel">
                <div class="founder-viewport" dir="rtl">
                  <div id="founderTrack" class="founder-track">
                    ${founderPhotos
                      .map(
                        (src, idx) => `
                      <div class="founder-slide" data-slide="${idx}" data-active="${idx === 0 ? 'true' : 'false'}">
                        <button type="button" data-goto-slide="${idx}" data-cursor="عرض" aria-label="الصورة ${idx + 1}">
                          <img src="${src}" alt="محطة ${idx + 1}" loading="lazy" />
                        </button>
                      </div>`
                      )
                      .join('')}
                  </div>
                </div>
                <button type="button" id="founderPrev" class="founder-arrow founder-arrow-prev" aria-label="الصورة السابقة">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
                </button>
                <button type="button" id="founderNext" class="founder-arrow founder-arrow-next" aria-label="الصورة التالية">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>
                </button>
                <div id="founderDots" class="founder-dots" role="tablist" aria-label="صور المحطات">
                  ${founderPhotos
                    .map(
                      (_, idx) => `<button type="button" role="tab" aria-selected="${idx === 0 ? 'true' : 'false'}" class="${idx === 0 ? 'is-active' : ''}" data-goto-slide="${idx}" aria-label="الصورة ${idx + 1}"></button>`
                    )
                    .join('')}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Latest Magazine Preview Panel -->
      <section class="panel panel-glow">
        <div class="panel-pad">
          <div class="panel-inner mag-panel-inner ze">
            <div class="mag-cover-tilt" data-cursor="اقرأ" data-go-page="magazine" role="button" tabindex="0">
              <img src="/stock/darnokhba/mag-5.webp" alt="أنا كما لم أعرفني من قبل" loading="lazy" />
            </div>
            <div style="flex:1;min-width:0">
              <span class="eyebrow">المجلة · العدد 5</span>
              <h3 class="h-display" style="font-size:clamp(1.5rem,1rem + 1.6vw,2.4rem)">أنا كما لم أعرفني من قبل</h3>
              <p class="lead" style="margin-top:.75rem;font-size:.98rem">
                ليست أزمة الإنسان دائمًا في أنه لا يعرف ماذا يريد، بل قد تكمن في أنه اعتاد طويلًا أن يريد ما يتوقعه الآخرون منه، حتى أصبح من الصعب عليه التمييز بين اختياراته الحقيقية والأدوار التي اعتاد أداءها.
              </p>
              <div style="margin-top:1.5rem">
                <button type="button" class="pill pill-light" data-go-page="magazine">
                  <span>استعرض المجلة</span>
                  <span class="pill-arrow" aria-hidden="true">${arrowLeftSvg}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Final CTA -->
      <section class="panel panel-glow">
        <div class="panel-pad cta-inner ze">
          <h2 class="h-display" style="max-width:48rem">كن جزءًا من <span class="text-grad">الحوار القادم.</span></h2>
          <p class="lead" style="margin-top:1rem">سجّل في لقاءاتنا القادمة، أو تواصل معنا لأي استفسار أو اقتراح.</p>
          <div style="margin-top:2rem;display:flex;flex-wrap:wrap;justify-content:center;gap:.75rem">
            <button type="button" class="pill pill-light" data-go-page="meetings">
              <span>استعرض اللقاءات</span>
              <span class="pill-arrow" aria-hidden="true">${arrowLeftSvg}</span>
            </button>
            <button type="button" class="pill pill-ghost" data-go-page="contact">
              <span>تواصل معنا</span>
              <span class="pill-arrow" aria-hidden="true">${arrowLeftSvg}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  </div>

  <!-- ==================== PAGE 2: MEETINGS ==================== -->
  <div class="dn-page" data-page="meetings">
    <div class="site-shell inner-page-shell">
      <section class="panel panel-glow">
        <div class="panel-pad">
          <div class="panel-inner">
            <div class="sec-head ze">
              <div>
                <span class="eyebrow"><span class="eyebrow-dot"></span>اللقاءات الفكرية والثقافية</span>
                <h1 class="h-display">لقاءات <span class="text-grad">تستحق الحضور.</span></h1>
                <p class="lead" style="margin-top:.75rem">استعرض لقاءات ${brand} في جدة. اختر اللقاء للاطلاع على التفاصيل وحجز مقعدك.</p>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
                <div class="seg" role="group" aria-label="تصفية اللقاءات">
                  <button type="button" aria-pressed="true" data-mfilter="all">الكل</button>
                  <button type="button" aria-pressed="false" data-mfilter="upcoming">القادمة</button>
                  <button type="button" aria-pressed="false" data-mfilter="past">المنتهية</button>
                </div>
                <div class="seg" role="group" aria-label="ترتيب اللقاءات">
                  <button type="button" aria-pressed="true" data-msort="newest">الأحدث</button>
                  <button type="button" aria-pressed="false" data-msort="oldest">الأقدم</button>
                </div>
              </div>
            </div>

            <div id="meetingsPageGrid" class="meetings-grid">
              ${meetings.map((m, idx) => meetingCardHtml(m, idx)).join('')}
            </div>

            <div id="meetingsEmptyState" style="display:none;text-align:center;padding:48px 16px">
              <div class="empty-orbit"><i></i><i></i><span>${calSvg}</span></div>
              <h3 style="font-size:1.25rem;font-weight:600;margin-bottom:6px">لا توجد لقاءات قادمة حالياً</h3>
              <p style="font-size:.92rem;color:rgb(var(--ink) / .55)">تابعنا أو تواصل معنا لتصلك دعوة اللقاء القادم فور الإعلان عنه.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>

  <!-- ==================== PAGE 2B: MEETING DETAIL + TICKET ==================== -->
  <div class="dn-page" data-page="meeting-detail">
    <div class="site-shell inner-page-shell">
      <div style="margin-bottom:12px">
        <button type="button" class="pill pill-ghost pill-sm" data-go-page="meetings">
          <span>العودة إلى اللقاءات</span>
          <span class="pill-arrow" aria-hidden="true">${arrowRightSvg}</span>
        </button>
      </div>

      <section class="panel theme-dark poster2">
        <div class="poster2-media">
          <img id="mdBlurImg" class="poster2-blur" src="/stock/darnokhba/meeting-7.webp" alt="" aria-hidden="true" />
          <img id="mdMainImg" class="poster2-main" src="/stock/darnokhba/meeting-7.webp" alt="" />
        </div>
        <div class="poster2-info">
          <div style="width:100%">
            <div class="poster-date">
              <span id="mdWeekday" class="poster-date-wd">الاثنين</span>
              <b id="mdDayNum" class="poster-date-day">21</b>
              <span id="mdMonthYear" class="poster-date-mo">ديسمبر 2026</span>
            </div>
            <div><span class="eyebrow"><span class="eyebrow-dot"></span>تفاصيل اللقاء</span></div>
            <h1 id="mdTitle" class="h-display" style="color:#fff">حياة بدون بروفة</h1>
            <p id="mdDesc" style="margin-top:1rem;color:rgba(255,255,255,.72);line-height:1.95;font-size:1rem"></p>
            <div style="margin-top:1.25rem;display:flex;flex-wrap:wrap;gap:12px 24px;font-size:.9rem;color:rgba(255,255,255,.85)">
              <span style="display:inline-flex;align-items:center;gap:6px">${pinSvg} <span id="mdLoc"></span></span>
              <span style="display:inline-flex;align-items:center;gap:6px">${clockSvg} <span id="mdTime"></span></span>
              <span style="display:inline-flex;align-items:center;gap:6px">${usersSvg} <span id="mdCap"></span></span>
            </div>
            <div style="margin-top:1.25rem;max-width:340px">
              <div style="display:flex;justify-content:space-between;font-size:.78rem;color:rgba(255,255,255,.7)">
                <span>نسبة الإقبال</span>
                <span id="mdPct">100%</span>
              </div>
              <div class="poster-bar"><span id="mdBar" style="width:100%"></span></div>
            </div>
          </div>
        </div>
      </section>

      <section class="panel panel-glow">
        <div class="panel-pad">
          <div class="panel-inner dn-form-grid">
            <div>
              <span class="eyebrow"><span class="eyebrow-dot"></span>التسجيل والحجز</span>
              <h2 class="h-display" style="font-size:clamp(1.5rem,2.4vw,2.3rem)">احجز مقعدك في <span class="text-grad">هذا اللقاء</span></h2>
              <p class="lead" style="margin-top:.75rem">أدخل اسمك ورقم جوالك لتسجيل حضورك وإصدار بطاقة الدعوة الإلكترونية الفورية.</p>
              <div style="margin-top:1.5rem;display:flex;flex-wrap:wrap;gap:8px">
                <span class="chip" id="mdSpeakers"></span>
                <span class="chip">دخول بالتذكرة الإلكترونية</span>
              </div>
            </div>

            <div>
              <form id="mdBookingForm">
                <div class="field-wrap">
                  <label for="mdName">الاسم الكامل</label>
                  <input id="mdName" type="text" required placeholder="أدخل اسمك الكامل" />
                </div>
                <div class="field-wrap">
                  <label for="mdPhone">رقم الجوال</label>
                  <input id="mdPhone" type="tel" required placeholder="05XXXXXXXX" dir="ltr" style="text-align:right" />
                </div>
                <p id="mdFormError" style="display:none;margin-top:10px;padding:10px 14px;border-radius:12px;background:rgba(244,63,94,.12);border:1px solid rgba(244,63,94,.35);color:#fda4af;font-size:.82rem;font-weight:600"></p>
                <button id="mdSubmitBtn" type="submit" class="pill pill-brand pill-block" style="margin-top:8px">
                  <span id="mdSubmitText">تأكيد التسجيل وإصدار التذكرة</span>
                  <span class="pill-arrow" aria-hidden="true">${arrowLeftSvg}</span>
                </button>
              </form>

              <div id="mdTicketWrap" style="display:none">
                <div class="ticket">
                  <div class="ticket-top">
                    <img src="/stock/darnokhba/logo-white.webp" alt="${brand}" style="height:44px;width:auto;margin:0 auto 12px" />
                    <p style="font-size:.75rem;color:rgba(233,213,255,.8);margin-bottom:4px">تذكرة حضور</p>
                    <h4 id="tkTitle" style="font-size:1.2rem;font-weight:700"></h4>
                    <p id="tkMeta" style="font-size:.84rem;color:rgba(255,255,255,.72);margin-top:6px"></p>
                  </div>
                  <div class="ticket-cut"></div>
                  <div class="ticket-bottom">
                    <p style="font-size:.75rem;color:rgba(255,255,255,.55)">باسم</p>
                    <p id="tkName" style="font-size:1.25rem;font-weight:700;margin-top:2px"></p>
                    <p id="tkCode" dir="ltr" style="margin-top:14px;font-size:1.15rem;font-weight:700;letter-spacing:.28em;color:#e9d5ff"></p>
                    <p id="tkCloudStatus" style="font-size:.75rem;color:#86efac;margin-top:6px;font-weight:600">تم حفظ الحجز في النظام السحابي بنجاح</p>
                    <p style="font-size:.75rem;color:rgba(255,255,255,.55);margin-top:4px">أظهر هذا الرمز عند الدخول</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>

  <!-- ==================== PAGE 3: ARTICLES ==================== -->
  <div class="dn-page" data-page="articles">
    <div class="site-shell inner-page-shell">
      <section class="panel panel-glow">
        <div class="panel-pad">
          <div class="panel-inner">
            <div class="sec-head ze">
              <div>
                <span class="eyebrow"><span class="eyebrow-dot"></span>المقالات</span>
                <h1 class="h-display">أحدث المقالات، <span class="muted">بأقلام نخبة الكتّاب.</span></h1>
                <p class="lead" style="margin-top:.75rem">دراسات ومقالات معرفية تتناول الفكر، وجودة الحياة، والوعي الثقافي.</p>
              </div>
            </div>
            <div style="text-align:center;padding:48px 16px" class="ze">
              <div class="empty-orbit">
                <i></i><i></i>
                <span><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg></span>
              </div>
              <h3 style="font-size:1.3rem;font-weight:600;margin-bottom:8px">قريباً — مقالات الموسم الجديد</h3>
              <p style="font-size:.94rem;color:rgb(var(--ink) / .55);max-width:34rem;margin:0 auto 24px;line-height:1.9">
                يمكنك حالياً قراءة العدد الخامس الكامل من مجلة ${brand}، أو استعراض اللقاءات الحوارية.
              </p>
              <button type="button" class="pill pill-brand" data-go-page="magazine">
                <span>اقرأ العدد الخامس من المجلة</span>
                <span class="pill-arrow" aria-hidden="true">${arrowLeftSvg}</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>

  <!-- ==================== PAGE 4: MAGAZINE (ISSUE #5 + STICKY TOC + READ PROGRESS) ==================== -->
  <div class="dn-page" data-page="magazine">
    <div class="site-shell inner-page-shell">
      <section class="panel panel-glow">
        <div class="panel-pad">
          <div class="panel-inner">
            <div class="mag-panel-inner ze" style="margin-bottom:2.5rem;padding-bottom:2.5rem;border-bottom:1px solid rgb(var(--ink) / .08)">
              <div class="mag-cover-tilt" style="width:200px">
                <img src="/stock/darnokhba/mag-5.webp" alt="أنا كما لم أعرفني من قبل" />
              </div>
              <div style="flex:1;min-width:0">
                <span class="eyebrow"><span class="eyebrow-dot"></span>المجلة · العدد 5 · 13 ديسمبر 2026</span>
                <h1 class="h-display">أنا كما لم أعرفني من قبل</h1>
                <p class="lead" style="margin-top:.75rem">بقلم د. شذى محمد أبوعوف — قراءة معرفية في الأصالة، والتحديد الذاتي، وإعادة تأليف الحياة بوعي.</p>
              </div>
            </div>

            <div class="mag-page-layout">
              <article id="magArticleBody" class="mag-body">
                <p style="font-size:1.18em;font-weight:500;color:rgb(var(--ink))">
                  ليست أزمة الإنسان دائمًا في أنه لا يعرف ماذا يريد، بل قد تكمن في أنه اعتاد طويلًا أن يريد ما يتوقعه الآخرون منه، حتى أصبح من الصعب عليه التمييز بين اختياراته الحقيقية والأدوار التي يؤديها بدافع الاعتياد.
                </p>

                <div class="mag-section" id="mag-s1"><span class="mag-section-no">01</span><h2>لماذا قد لا يشبهني النجاح الذي حققته؟ | نظرية التحديد الذاتي</h2></div>
                <p>يرى Edward Deci وRichard Ryan أن الاستقلالية والكفاءة والانتماء حاجات نفسية أساسية تدعم الرفاه النفسي. وقد يحقق الإنسان إنجازات كبيرة دون شعور عميق بالرضا إذا كانت اختياراته مدفوعة أساسًا بالتوقعات الخارجية. فالنجاح لا يُقاس بما نحققه فحسب، بل أيضًا بمدى انسجامه مع قيمنا.</p>

                <div class="mag-section" id="mag-s2"><span class="mag-section-no">02</span><h2>النسخة التي لم أعشها… هل ضاعت؟ | نظرية الذوات الممكنة</h2></div>
                <p>توضح Hazel Markus وPaula Nurius أن الإنسان يحمل تصورات لما يتمنى أن يصبح عليه، وما يخشى أن يصير إليه. لكن النضج لا يعني بالضرورة العودة إلى حلم قديم؛ فقد تتغير رغباتنا مع التجربة.</p>
                <div class="mag-callout">والسؤال الأعمق ليس: لماذا لم أصبح ما تمنيت؟ بل: من أريد أن أكون اليوم؟</div>

                <div class="mag-section" id="mag-s3"><span class="mag-section-no">03</span><h2>كيف أصبح مؤلفًا لحياتي؟ | الهوية السردية</h2></div>
                <p>يفسّر Dan McAdams كيف نبني إحساسنا بالهوية من خلال القصة التي نرويها عن حياتنا. ورغم أننا لا نستطيع تغيير الماضي، فإننا نستطيع مراجعة معانيه، وإعادة فهم قراراتنا، وكتابة فصول جديدة من خلال اختيارات واعية.</p>

                <div class="mag-section" id="mag-s4"><span class="mag-section-no">04</span><h2>كيف أعيش حياة تشبهني دون أن أخسر الآخرين؟ | الأصالة والذكاء العاطفي</h2></div>
                <p>الذكاء العاطفي ليس التنازل المستمر عن الذات لإرضاء الآخرين، بل فهم مشاعرنا ومشاعرهم وتنظيم استجاباتنا بوعي. والتعاطف لا يلغي الحدود الشخصية، كما أن الأصالة لا تعني الأنانية. إنما يتحقق التوازن عندما نستطيع احترام احتياجات الآخرين دون إنكار احتياجاتنا.</p>

                <div class="mag-section" id="mag-s5"><span class="mag-section-no">05</span><h2>من المعرفة إلى التغيير: خمس خطوات عملية</h2></div>
                <ul class="mag-list">
                  <li><strong>01 ألاحظ:</strong> أحدد الأدوار والقرارات التي أؤديها بدافع الاعتياد أو الخوف.</li>
                  <li><strong>02 أميّز:</strong> أفصل بين قيمي الشخصية والتوقعات الاجتماعية المكتسبة.</li>
                  <li><strong>03 أراجع:</strong> أسأل نفسي إن كانت أحلام الماضي ما زالت تمثلني اليوم.</li>
                  <li><strong>04 أختار:</strong> أضع حدودًا واعية وأتخذ قرارًا صغيرًا ينسجم مع قيمي.</li>
                  <li><strong>05 أعيد التأليف:</strong> أحوّل الاختيار إلى ممارسة مستمرة وأراجع أثره على حياتي.</li>
                </ul>

                <blockquote class="mag-quote">
                  ليست النسخة التي لم نعشها بالضرورة إنسانًا ضاع منا، بل ربما هي مساحة من الحياة لم نمنح أنفسنا فرصة لاكتشافها. فأجمل ما في معرفة الذات ليس أن نعود كما كنا، بل أن نصبح أكثر صدقًا مع من نختار أن نكون.
                </blockquote>

                <div style="margin-top:2rem;padding-inline-start:1rem;border-inline-start:3px solid #8b5cf6">
                  <p style="font-weight:700;color:rgb(var(--ink))">د. شذى محمد أبوعوف</p>
                  <p style="font-size:.9rem;color:rgb(var(--ink) / .6)">${brand} | وعي • فكر • أثر</p>
                </div>
              </article>

              <aside class="mag-toc">
                <p class="mag-toc-title">محتويات العدد</p>
                <ol>
                  <li><button type="button" class="is-active" data-scroll-el="mag-s1"><span>01</span> التحديد الذاتي</button></li>
                  <li><button type="button" data-scroll-el="mag-s2"><span>02</span> الذوات الممكنة</button></li>
                  <li><button type="button" data-scroll-el="mag-s3"><span>03</span> الهوية السردية</button></li>
                  <li><button type="button" data-scroll-el="mag-s4"><span>04</span> الأصالة والذكاء العاطفي</button></li>
                  <li><button type="button" data-scroll-el="mag-s5"><span>05</span> خمس خطوات عملية</button></li>
                </ol>
              </aside>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>

  <!-- ==================== PAGE 5: ANNOUNCEMENTS ==================== -->
  <div class="dn-page" data-page="announcements">
    <div class="site-shell inner-page-shell">
      <section class="panel panel-glow">
        <div class="panel-pad">
          <div class="panel-inner">
            <div class="sec-head ze">
              <div>
                <span class="eyebrow"><span class="eyebrow-dot"></span>الإعلانات</span>
                <h1 class="h-display">آخر الأخبار <span class="text-grad">والإعلانات.</span></h1>
                <p class="lead" style="margin-top:.75rem">تابع آخر مستجدات لقاءات وفعاليات ${brand}.</p>
              </div>
            </div>
            <div style="text-align:center;padding:48px 16px" class="ze">
              <div class="empty-orbit">
                <i></i><i></i>
                <span><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg></span>
              </div>
              <h3 style="font-size:1.3rem;font-weight:600;margin-bottom:8px">لا توجد إعلانات جديدة حالياً</h3>
              <p style="font-size:.94rem;color:rgb(var(--ink) / .55);max-width:34rem;margin:0 auto 24px;line-height:1.9">
                تابع حساباتنا على إنستغرام وتيك توك وإكس ليصلك إعلان اللقاء القادم فور فتح التسجيل.
              </p>
              <button type="button" class="pill pill-light" data-go-page="meetings">
                <span>استعرض اللقاءات السابقة</span>
                <span class="pill-arrow" aria-hidden="true">${arrowLeftSvg}</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>

  <!-- ==================== PAGE 6: CONTACT ==================== -->
  <div class="dn-page" data-page="contact">
    <div class="site-shell inner-page-shell">
      <section class="panel panel-glow">
        <div class="panel-pad">
          <div class="panel-inner dn-form-grid">
            <div class="ze">
              <span class="eyebrow"><span class="eyebrow-dot"></span>تواصل معنا</span>
              <h1 class="h-display">يسعدنا <span class="text-grad">سماعك.</span></h1>
              <p class="lead" style="margin-top:.75rem">لديك استفسار، اقتراح موضوع للقاء قادم، أو رغبة في الشراكة؟ أرسل لنا رسالتك وسنرد عليك قريباً.</p>
              <div style="margin-top:2rem;display:grid;gap:12px">
                <div class="bento" style="padding:18px 20px">
                  <div style="font-size:.78rem;color:hsl(var(--brand));font-weight:600;margin-bottom:4px">الموقع</div>
                  <div style="font-weight:600">جدة — المملكة العربية السعودية</div>
                </div>
                <div class="bento" style="padding:18px 20px">
                  <div style="font-size:.78rem;color:hsl(var(--brand));font-weight:600;margin-bottom:8px">التواصل الاجتماعي</div>
                  <div style="display:flex;gap:8px">
                    <a href="https://www.instagram.com/darnokhba/" target="_blank" rel="noopener noreferrer" class="chip">${igSvg} إنستغرام</a>
                    <a href="https://www.tiktok.com/@darnokhba" target="_blank" rel="noopener noreferrer" class="chip">${ttSvg} تيك توك</a>
                    <a href="https://x.com/darnokhba" target="_blank" rel="noopener noreferrer" class="chip">${xSvg} إكس</a>
                  </div>
                </div>
              </div>
            </div>

            <div class="ze" style="transition-delay:80ms">
              <div class="bento" style="padding:clamp(22px,3vw,34px)">
                <form id="contactPageForm">
                  <div class="field-wrap">
                    <label for="cpName">الاسم الكامل</label>
                    <input id="cpName" type="text" required placeholder="أدخل اسمك الكامل" />
                  </div>
                  <div class="field-wrap">
                    <label for="cpEmail">البريد الإلكتروني</label>
                    <input id="cpEmail" type="email" required placeholder="name@example.com" dir="ltr" style="text-align:right" />
                  </div>
                  <div class="field-wrap">
                    <label for="cpMsg">رسالتك</label>
                    <textarea id="cpMsg" rows="5" required placeholder="اكتب رسالتك أو مقترحك هنا..."></textarea>
                  </div>
                  <p id="cpFormError" style="display:none;margin-top:8px;padding:10px 14px;border-radius:12px;background:rgba(244,63,94,.12);border:1px solid rgba(244,63,94,.35);color:#fda4af;font-size:.82rem;font-weight:600"></p>
                  <button id="cpSubmitBtn" type="submit" class="pill pill-brand pill-block" style="margin-top:6px">
                    <span id="cpSubmitText">إرسال الرسالة</span>
                    <span class="pill-arrow" aria-hidden="true">${arrowLeftSvg}</span>
                  </button>
                </form>

                <div id="contactPageDone" style="display:none;text-align:center;padding:32px 12px">
                  <div style="width:68px;height:68px;border-radius:50%;margin:0 auto 16px;display:grid;place-items:center;background:linear-gradient(135deg,#34d399,#059669);box-shadow:0 0 0 10px rgba(52,211,153,.15)">
                    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6"><polyline points="20 6 9 17 4 12"/></svg>
                  </div>
                  <h3 style="font-size:1.35rem;font-weight:700">تم استلام رسالتك وحفظها بنجاح</h3>
                  <p style="font-size:.92rem;color:rgb(var(--ink) / .6);margin-top:8px">شكراً لتواصلك مع ${brand}، تم تسجيل رسالتك في النظام السحابي وسنرد عليك في أقرب وقت.</p>
                  <p id="cpRefCode" dir="ltr" style="margin-top:12px;font-size:.9rem;font-weight:700;letter-spacing:.16em;color:hsl(var(--brand))"></p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>

  <!-- SHARED EXACT DARK FOOTER -->
  <footer class="site-shell" style="padding-bottom:16px">
    <div class="panel panel-glow theme-dark" style="margin-bottom:0">
      <div class="panel-pad" style="padding-bottom:24px">
        <div class="panel-inner dn-footer-grid">
          <div>
            <img src="/stock/darnokhba/logo-white.webp" alt="${brand}" class="dn-footer-logo" />
            <p style="font-size:.875rem;color:rgba(255,255,255,.55);line-height:2;max-width:28rem">
              منصة رائدة تجمع نخبة المفكرين والمثقفين في فضاء معرفي متميز يهدف إلى إثراء الحوار الثقافي والفكري.
            </p>
            <div class="dn-footer-socials">
              <a href="https://www.instagram.com/darnokhba/" target="_blank" rel="noopener noreferrer" aria-label="إنستغرام">${igSvg}</a>
              <a href="https://www.tiktok.com/@darnokhba" target="_blank" rel="noopener noreferrer" aria-label="تيك توك">${ttSvg}</a>
              <a href="https://x.com/darnokhba" target="_blank" rel="noopener noreferrer" aria-label="إكس">${xSvg}</a>
            </div>
          </div>

          <div class="dn-footer-col">
            <h4>روابط سريعة</h4>
            <ul>
              <li><button type="button" data-go-page="meetings">اللقاءات</button></li>
              <li><button type="button" data-go-page="articles">المقالات</button></li>
              <li><button type="button" data-go-page="magazine">المجلة</button></li>
              <li><button type="button" data-go-page="announcements">الإعلانات</button></li>
              <li><button type="button" data-go-page="contact">تواصل معنا</button></li>
              <li><a href="https://thewellnesszone.center/quiz" target="_blank" rel="noopener">منطقة العافية ↗</a></li>
            </ul>
          </div>

          <div class="dn-footer-col">
            <h4>تواصل معنا</h4>
            <p>المملكة العربية السعودية</p>
          </div>
        </div>
      </div>

      <div class="footer-mark" aria-hidden="true">${shortBrand}</div>

      <div class="panel-inner dn-footer-bottom">
        <p>جميع الحقوق محفوظة © ${year} ${brand}</p>
        <p>مدعوم بواسطة <span style="color:rgba(255,255,255,.72)">SitePilot</span></p>
      </div>
    </div>
  </footer>

  <!-- darnokhba-design-v6 -->
  <script>
  (function(){
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var MEETINGS = ${meetingsJson};
    var currentPage = 'home';
    var activeMeeting = MEETINGS[0];

    /* 1. Split-Curtain Intro Preloader (runs once on initial mount, never blocks) */
    (function initIntro(){
      var overlay = document.getElementById('introOverlay');
      if (!overlay) return;
      if (reduced) { overlay.setAttribute('data-phase','done'); return; }
      var timers = [];
      var closed = false;
      function openCurtain(){
        if (closed) return;
        closed = true;
        timers.forEach(clearTimeout);
        overlay.setAttribute('data-phase','open');
        timers.push(setTimeout(function(){ overlay.setAttribute('data-phase','done'); }, 950));
      }
      requestAnimationFrame(function(){ overlay.setAttribute('data-phase','tagline'); });
      timers.push(setTimeout(function(){ if (!closed) overlay.setAttribute('data-phase','logo'); }, 1050));
      timers.push(setTimeout(openCurtain, 1950));
      overlay.addEventListener('pointerdown', openCurtain, { once: true });
      window.addEventListener('keydown', openCurtain, { once: true });
    })();

    /* 2. Page-Transition Curtain (guaranteed removal — can NEVER stick) */
    function fireCurtain(){
      if (reduced) return;
      var old = document.querySelectorAll('.page-curtain');
      for (var i = 0; i < old.length; i++) old[i].remove();
      var c = document.createElement('div');
      c.className = 'page-curtain';
      c.setAttribute('aria-hidden','true');
      c.innerHTML = '<img src="/stock/darnokhba/logo-white.webp" alt="" />';
      var done = false;
      function cleanup(){ if (!done) { done = true; c.remove(); } }
      c.addEventListener('animationend', function(e){ if (e.target === c) cleanup(); });
      setTimeout(cleanup, 850);
      document.body.appendChild(c);
    }

    /* 3. Confetti Explosion Canvas (exact MD: 150 particles) */
    function fireConfetti(){
      if (reduced) return;
      var canvas = document.createElement('canvas');
      canvas.className = 'confetti-canvas';
      document.body.appendChild(canvas);
      var ctx = canvas.getContext('2d');
      if (!ctx) { canvas.remove(); return; }
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = canvas.width = window.innerWidth * dpr;
      var h = canvas.height = window.innerHeight * dpr;
      var colors = ['#a855f7','#7c3aed','#f0abfc','#c084fc','#ffffff','#fbbf24'];
      var parts = [];
      for (var i = 0; i < 150; i++){
        var side = i % 2 ? 1 : -1;
        parts.push({
          x: w / 2 + side * w * 0.42,
          y: h * 0.62,
          vx: -side * (4 + Math.random() * 9) * dpr,
          vy: -(9 + Math.random() * 12) * dpr,
          s: (5 + Math.random() * 7) * dpr,
          r: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.4,
          c: colors[i % colors.length],
          round: i % 5 === 0
        });
      }
      var t0 = performance.now();
      function step(now){
        var dt = now - t0;
        ctx.clearRect(0, 0, w, h);
        for (var i = 0; i < parts.length; i++){
          var p = parts[i];
          p.vy += 0.32 * dpr;
          p.vx *= 0.99;
          p.x += p.vx;
          p.y += p.vy;
          p.r += p.vr;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.r);
          ctx.globalAlpha = Math.max(0, 1 - Math.max(0, dt - 2200) / 900);
          ctx.fillStyle = p.c;
          if (p.round) { ctx.beginPath(); ctx.arc(0,0,p.s/2,0,Math.PI*2); ctx.fill(); }
          else { ctx.fillRect(-p.s/2, -p.s/4, p.s, p.s/2); }
          ctx.restore();
        }
        if (dt < 3100) requestAnimationFrame(step);
        else canvas.remove();
      }
      requestAnimationFrame(step);
    }

    /* 4. Adaptive Header + Magazine Read Progress */
    var header = document.getElementById('dnHeader');
    var logoImg = document.getElementById('dnLogoImg');
    var readProg = document.getElementById('readProgress');
    var readProgBar = document.getElementById('readProgressBar');

    function updateHeaderAndProgress(){
      var scrolled = window.scrollY > 12;
      var onHomeHero = (currentPage === 'home') && !scrolled;
      header.classList.toggle('is-scrolled', !onHomeHero);
      header.classList.toggle('theme-dark', onHomeHero);
      if (logoImg) {
        var targetSrc = onHomeHero ? '/stock/darnokhba/logo-white.webp' : '/stock/darnokhba/logo-dark.webp';
        if (logoImg.getAttribute('src') !== targetSrc) logoImg.setAttribute('src', targetSrc);
      }
      if (readProg && readProgBar) {
        var showProg = currentPage === 'magazine';
        readProg.classList.toggle('is-show', showProg);
        if (showProg) {
          var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
          var ratio = Math.min(1, Math.max(0, window.scrollY / max));
          readProgBar.style.transform = 'scaleX(' + ratio.toFixed(3) + ')';
        }
      }
    }

    /* 5. Reliable Scroll-Reveal Observer (immediately reveals visible elements on page switch) */
    var zeObs = null;
    function revealVisibleInActivePage(){
      var activePageEl = document.querySelector('.dn-page.is-active');
      if (!activePageEl) return;
      var list = activePageEl.querySelectorAll('.ze:not(.is-in)');
      var vh = window.innerHeight || 800;
      for (var i = 0; i < list.length; i++){
        var el = list[i];
        var r = el.getBoundingClientRect();
        if (r.top < vh + 80) {
          el.classList.add('is-in');
        } else if (zeObs) {
          zeObs.observe(el);
        } else {
          el.classList.add('is-in');
        }
      }
    }
    if ('IntersectionObserver' in window) {
      zeObs = new IntersectionObserver(function(entries){
        entries.forEach(function(en){
          if (en.isIntersecting) { en.target.classList.add('is-in'); zeObs.unobserve(en.target); }
        });
      }, { threshold: 0.02, rootMargin: '40px 0px' });
    }

    /* 6. Instant Zero-Hang Multi-Page Router (ZERO raw hash navigation inside srcDoc) */
    var pages = Array.prototype.slice.call(document.querySelectorAll('.dn-page'));
    var navBtns = Array.prototype.slice.call(document.querySelectorAll('[data-go-page]'));

    function closeDrawer(){
      var d = document.getElementById('dnDrawer');
      var b = document.getElementById('dnDrawerBackdrop');
      if (d) d.classList.remove('open');
      if (b) b.classList.remove('open');
    }

    function navigatePage(pageName, skipCurtain){
      if (!pageName) return;
      closeDrawer();
      var changed = pageName !== currentPage;
      if (changed && !skipCurtain) fireCurtain();
      function swap(){
        currentPage = pageName;
        pages.forEach(function(p){
          p.classList.toggle('is-active', p.getAttribute('data-page') === pageName);
        });
        var navKey = (pageName === 'meeting-detail') ? 'meetings' : pageName;
        document.querySelectorAll('.dn-nav button, .dn-drawer-links button').forEach(function(btn){
          btn.classList.toggle('is-active', btn.getAttribute('data-go-page') === navKey);
        });
        window.scrollTo({ top: 0, behavior: 'auto' });
        updateHeaderAndProgress();
        requestAnimationFrame(function(){
          revealVisibleInActivePage();
          if (pageName === 'home' && window.__dnCenterCarousel) window.__dnCenterCarousel();
        });
      }
      if (changed && !skipCurtain && !reduced) {
        setTimeout(swap, 140);
      } else {
        swap();
      }
    }

    function openMeetingDetail(id){
      var m = MEETINGS.find(function(x){ return String(x.id) === String(id); }) || MEETINGS[0];
      activeMeeting = m;
      document.getElementById('mdBlurImg').src = m.imageUrl;
      document.getElementById('mdMainImg').src = m.imageUrl;
      document.getElementById('mdMainImg').alt = m.title;
      document.getElementById('mdWeekday').textContent = m.weekday;
      document.getElementById('mdDayNum').textContent = m.dayNum;
      document.getElementById('mdMonthYear').textContent = m.monthYear;
      document.getElementById('mdTitle').textContent = m.title;
      document.getElementById('mdDesc').textContent = m.description;
      document.getElementById('mdLoc').textContent = m.location;
      document.getElementById('mdTime').textContent = m.timeLabel;
      document.getElementById('mdCap').textContent = m.capacity + ' مقعد';
      document.getElementById('mdSpeakers').textContent = m.speakers;
      var pct = Math.min(100, Math.round((m.registered / Math.max(1, m.capacity)) * 100));
      document.getElementById('mdPct').textContent = pct + '%';
      document.getElementById('mdBar').style.width = pct + '%';
      document.getElementById('mdBookingForm').style.display = '';
      document.getElementById('mdTicketWrap').style.display = 'none';
      navigatePage('meeting-detail', false);
    }

    document.addEventListener('click', function(e){
      var goBtn = e.target.closest('[data-go-page]');
      if (goBtn) {
        e.preventDefault();
        navigatePage(goBtn.getAttribute('data-go-page'), false);
        return;
      }
      var mCard = e.target.closest('[data-open-meeting]');
      if (mCard) {
        e.preventDefault();
        openMeetingDetail(mCard.getAttribute('data-open-meeting'));
        return;
      }
      var tocBtn = e.target.closest('[data-scroll-el]');
      if (tocBtn) {
        e.preventDefault();
        var target = document.getElementById(tocBtn.getAttribute('data-scroll-el'));
        if (target) {
          window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 96, behavior: 'smooth' });
          document.querySelectorAll('.mag-toc button').forEach(function(b){ b.classList.remove('is-active'); });
          tocBtn.classList.add('is-active');
        }
      }
    });

    document.addEventListener('keydown', function(e){
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var mCard = e.target.closest && e.target.closest('[data-open-meeting]');
      if (mCard) { e.preventDefault(); openMeetingDetail(mCard.getAttribute('data-open-meeting')); }
    });

    /* 7. Meetings Page Filter & Sort (.seg controls) */
    (function initMeetingsFilters(){
      var grid = document.getElementById('meetingsPageGrid');
      var empty = document.getElementById('meetingsEmptyState');
      if (!grid) return;
      var filter = 'all', sort = 'newest';
      function apply(){
        var items = Array.prototype.slice.call(grid.children);
        items.sort(function(a, b){
          var ta = Number(a.getAttribute('data-meeting-ts') || 0);
          var tb = Number(b.getAttribute('data-meeting-ts') || 0);
          return sort === 'newest' ? tb - ta : ta - tb;
        });
        var visible = 0;
        items.forEach(function(el){
          var kind = el.getAttribute('data-meeting-card-wrap');
          var show = (filter === 'all') || (kind === filter);
          el.style.display = show ? '' : 'none';
          if (show) { visible++; el.classList.add('is-in'); }
          grid.appendChild(el);
        });
        if (empty) empty.style.display = visible === 0 ? 'block' : 'none';
      }
      document.querySelectorAll('[data-mfilter]').forEach(function(btn){
        btn.addEventListener('click', function(){
          filter = btn.getAttribute('data-mfilter') || 'all';
          document.querySelectorAll('[data-mfilter]').forEach(function(b){ b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
          apply();
        });
      });
      document.querySelectorAll('[data-msort]').forEach(function(btn){
        btn.addEventListener('click', function(){
          sort = btn.getAttribute('data-msort') || 'newest';
          document.querySelectorAll('[data-msort]').forEach(function(b){ b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
          apply();
        });
      });
    })();

    /* 8. Custom Cursor + Magnetic Pills + 3D Tilt Media-Frames (exact _D) */
    (function initCursorAndMotion(){
      if (!finePointer || reduced) return;
      var dot = document.getElementById('cursorDot');
      var ring = document.getElementById('cursorRing');
      var lbl = document.getElementById('cursorLabel');
      if (!dot || !ring || !lbl) return;

      var sx = window.innerWidth / 2, sy = window.innerHeight / 2;
      var rx = sx, ry = sy, raf = 0, on = false;
      var activePill = null, activeFrame = null;

      function tick(){
        rx += (sx - rx) * 0.18;
        ry += (sy - ry) * 0.18;
        dot.style.transform = 'translate(' + sx + 'px,' + sy + 'px)';
        ring.style.transform = 'translate(' + rx + 'px,' + ry + 'px)';
        raf = (Math.abs(sx - rx) + Math.abs(sy - ry) > 0.2) ? requestAnimationFrame(tick) : 0;
      }
      function clearMagnet(){
        if (activePill) { activePill.style.removeProperty('--mx'); activePill.style.removeProperty('--my'); activePill = null; }
        if (activeFrame) { activeFrame.style.removeProperty('--rx'); activeFrame.style.removeProperty('--ry'); activeFrame.classList.remove('is-tilting'); activeFrame = null; }
      }

      window.addEventListener('mousemove', function(e){
        sx = e.clientX; sy = e.clientY;
        if (!on) { on = true; rx = sx; ry = sy; ring.classList.add('is-on'); dot.classList.add('is-on'); }
        if (!raf) raf = requestAnimationFrame(tick);

        var el = e.target;
        if (!el || !el.closest) return;
        var customEl = el.closest('[data-cursor]');
        var card = el.closest('.media-card');
        var label = customEl ? (customEl.getAttribute('data-cursor') || '') : (card ? 'افتح' : '');
        var interactive = !!label || !!el.closest('a,button,[role=button],summary,label,select');
        var isInput = !!el.closest('input,textarea,[contenteditable=true]');

        ring.classList.toggle('is-active', interactive && !label);
        ring.classList.toggle('is-label', !!label);
        ring.classList.toggle('is-hidden', isInput);
        if (lbl.textContent !== label) lbl.textContent = label;
        dot.classList.toggle('is-hidden', !!label || isInput);

        var pill = el.closest('.pill');
        if (pill !== activePill){
          if (activePill) { activePill.style.removeProperty('--mx'); activePill.style.removeProperty('--my'); }
          activePill = pill;
        }
        if (activePill){
          var pr = activePill.getBoundingClientRect();
          activePill.style.setProperty('--mx', ((sx - (pr.left + pr.width / 2)) * 0.22).toFixed(1) + 'px');
          activePill.style.setProperty('--my', ((sy - (pr.top + pr.height / 2)) * 0.32).toFixed(1) + 'px');
        }

        var frame = card ? card.querySelector('.media-frame') : null;
        if (frame !== activeFrame){
          if (activeFrame) { activeFrame.style.removeProperty('--rx'); activeFrame.style.removeProperty('--ry'); activeFrame.classList.remove('is-tilting'); }
          activeFrame = frame;
          if (activeFrame) activeFrame.classList.add('is-tilting');
        }
        if (activeFrame){
          var fr = activeFrame.getBoundingClientRect();
          var nx = (sx - fr.left) / fr.width;
          var ny = (sy - fr.top) / fr.height;
          activeFrame.style.setProperty('--ry', ((nx - 0.5) * 9).toFixed(2) + 'deg');
          activeFrame.style.setProperty('--rx', ((0.5 - ny) * 7).toFixed(2) + 'deg');
          activeFrame.style.setProperty('--gx', (nx * 100).toFixed(1) + '%');
          activeFrame.style.setProperty('--gy', (ny * 100).toFixed(1) + '%');
        }
      }, { passive: true });

      document.documentElement.addEventListener('mouseleave', function(){
        on = false; ring.classList.remove('is-on'); dot.classList.remove('is-on'); clearMagnet();
      });
      window.addEventListener('mousedown', function(){ ring.classList.add('is-down'); });
      window.addEventListener('mouseup', function(){ ring.classList.remove('is-down'); });
    })();

    /* 9. Dual-Canvas Hero: 130 Twinkling Stars (B2) + Interactive Mouse Constellation (VD) */
    (function initStarsCanvas(){
      var c = document.getElementById('canvasStars');
      if (!c) return;
      var ctx = c.getContext('2d');
      if (!ctx) return;
      var stars = [];
      function resize(){
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        c.width = c.offsetWidth * dpr;
        c.height = c.offsetHeight * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      function seed(){
        var w = c.offsetWidth || window.innerWidth, h = c.offsetHeight || window.innerHeight;
        stars = [];
        for (var i = 0; i < 130; i++){
          stars.push({
            x: Math.random() * w, y: Math.random() * h,
            r: 0.3 + Math.random() * 1.2,
            vy: 0.15 + Math.random() * 0.45,
            vx: (Math.random() - 0.5) * 0.15,
            phase: Math.random() * Math.PI * 2,
            speed: 0.01 + Math.random() * 0.025,
            alpha: 0.15 + Math.random() * 0.35
          });
        }
      }
      resize(); seed();
      window.addEventListener('resize', function(){ if (currentPage === 'home') { resize(); seed(); } });
      function draw(){
        if (currentPage === 'home') {
          var w = c.offsetWidth, h = c.offsetHeight;
          ctx.clearRect(0, 0, w, h);
          for (var i = 0; i < stars.length; i++){
            var s = stars[i];
            s.y += s.vy; s.x += s.vx; s.phase += s.speed;
            if (s.y > h + 4) { s.y = -4; s.x = Math.random() * w; }
            if (s.x < -4) s.x = w + 4;
            if (s.x > w + 4) s.x = -4;
            var a = s.alpha * (0.45 + 0.55 * Math.sin(s.phase));
            ctx.fillStyle = 'rgba(200,180,255,' + a.toFixed(3) + ')';
            ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
          }
        }
        if (!reduced) requestAnimationFrame(draw);
      }
      draw();
    })();

    (function initConstellationCanvas(){
      var c = document.getElementById('canvasNet');
      if (!c) return;
      var ctx = c.getContext('2d');
      if (!ctx) return;
      var isMobile = window.innerWidth < 768;
      var count = isMobile ? 30 : 55;
      var nodes = [];
      var mouse = { x: -1000, y: -1000 };
      function resize(){
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        c.width = c.offsetWidth * dpr;
        c.height = c.offsetHeight * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      function seed(){
        var w = c.offsetWidth || window.innerWidth, h = c.offsetHeight || window.innerHeight;
        nodes = [];
        for (var i = 0; i < count; i++){
          nodes.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.15, vy: (Math.random() - 0.5) * 0.15 });
        }
      }
      resize(); seed();
      window.addEventListener('resize', function(){ if (currentPage === 'home') resize(); });
      window.addEventListener('mousemove', function(e){
        if (isMobile || currentPage !== 'home') return;
        var rect = c.getBoundingClientRect();
        mouse.x = e.clientX - rect.left;
        mouse.y = e.clientY - rect.top;
      }, { passive: true });

      function draw(){
        if (currentPage === 'home') {
          var w = c.offsetWidth, h = c.offsetHeight;
          ctx.clearRect(0, 0, w, h);
          var mult = isMobile ? 0.5 : 1;
          for (var i = 0; i < nodes.length; i++){
            var p = nodes[i];
            p.x += p.vx * mult; p.y += p.vy * mult;
            if (p.x < 0 || p.x > w) p.vx *= -1;
            if (p.y < 0 || p.y > h) p.vy *= -1;
            p.x = Math.max(0, Math.min(w, p.x));
            p.y = Math.max(0, Math.min(h, p.y));
            if (!isMobile && mouse.x > 0 && mouse.y > 0 && mouse.y < h){
              var dx = mouse.x - p.x, dy = mouse.y - p.y;
              var dist = Math.sqrt(dx * dx + dy * dy);
              if (dist < 200){
                var pull = (1 - dist / 200) * 40 * 0.01;
                p.x += dx * pull; p.y += dy * pull;
              }
            }
          }
          var maxDist = isMobile ? 120 : 150;
          for (var i = 0; i < nodes.length; i++){
            for (var j = i + 1; j < nodes.length; j++){
              var a = nodes[i], b = nodes[j];
              var dx = a.x - b.x, dy = a.y - b.y;
              var d = Math.sqrt(dx * dx + dy * dy);
              if (d < maxDist){
                var op = (1 - d / maxDist) * 0.15;
                ctx.strokeStyle = 'rgba(200,180,255,' + op.toFixed(3) + ')';
                ctx.lineWidth = 0.8;
                ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
              }
            }
          }
          for (var i = 0; i < nodes.length; i++){
            var p = nodes[i];
            ctx.fillStyle = 'rgba(216,180,254,0.28)';
            ctx.beginPath(); ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2); ctx.fill();
          }
        }
        if (!reduced) requestAnimationFrame(draw);
      }
      draw();
    })();

    /* 10. Hero Mouse Parallax (bg 4px + grid 8px) */
    (function initHeroParallax(){
      var bg = document.getElementById('heroGradBg');
      var grid = document.getElementById('heroGrid');
      if (!bg || !grid || reduced) return;
      window.addEventListener('mousemove', function(e){
        if (window.innerWidth < 768 || currentPage !== 'home') return;
        var px = e.clientX / window.innerWidth - 0.5;
        var py = e.clientY / window.innerHeight - 0.5;
        bg.style.transform = 'translate(' + (px * 4).toFixed(2) + 'px,' + (py * 4).toFixed(2) + 'px)';
        grid.style.transform = 'translate(' + (px * 8).toFixed(2) + 'px,' + (py * 8).toFixed(2) + 'px)';
      }, { passive: true });
    })();

    /* 11. Scroll-Reactive Word Reveal + Wellness Flower Bloom */
    var introEl = document.getElementById('introStatement');
    var introWords = introEl ? Array.prototype.slice.call(introEl.querySelectorAll('.intro-w')) : [];
    function updateWordReveal(){
      if (!introEl || !introWords.length || reduced || currentPage !== 'home') return;
      var r = introEl.getBoundingClientRect();
      var vh = window.innerHeight;
      var start = vh * 0.9, end = vh * 0.55 - r.height;
      var p = Math.max(0, Math.min(1, (start - r.top) / Math.max(1, start - end)));
      var len = introWords.length;
      for (var i = 0; i < len; i++){
        var s = i / len, e = (i + 1) / len;
        var t = Math.max(0, Math.min(1, (p - s) / (e - s)));
        introWords[i].style.opacity = (0.16 + t * 0.84).toFixed(3);
      }
    }

    var wf = document.getElementById('wellnessFlower');
    if (wf){
      if ('IntersectionObserver' in window) {
        var wfObs = new IntersectionObserver(function(entries){
          if (entries[0] && entries[0].isIntersecting) { wf.classList.add('is-open'); wfObs.disconnect(); }
        }, { threshold: 0.3 });
        wfObs.observe(wf);
      } else {
        wf.classList.add('is-open');
      }
    }

    window.addEventListener('scroll', function(){
      updateHeaderAndProgress();
      updateWordReveal();
      revealVisibleInActivePage();
    }, { passive: true });
    window.addEventListener('resize', updateWordReveal);

    /* 12. Founder 3D-Scale Photo Carousel */
    (function initFounderCarousel(){
      var carousel = document.getElementById('founderCarousel');
      var track = document.getElementById('founderTrack');
      var prevBtn = document.getElementById('founderPrev');
      var nextBtn = document.getElementById('founderNext');
      var dotsWrap = document.getElementById('founderDots');
      if (!carousel || !track) return;
      var slides = Array.prototype.slice.call(track.querySelectorAll('.founder-slide'));
      var dots = dotsWrap ? Array.prototype.slice.call(dotsWrap.querySelectorAll('button')) : [];
      var active = 0, paused = false;

      function goTo(idx){
        active = (idx + slides.length) % slides.length;
        slides.forEach(function(s, i){ s.setAttribute('data-active', i === active ? 'true' : 'false'); });
        dots.forEach(function(d, i){
          d.classList.toggle('is-active', i === active);
          d.setAttribute('aria-selected', i === active ? 'true' : 'false');
        });
        var slideEl = slides[active];
        var vp = track.parentElement;
        if (slideEl && vp && vp.clientWidth > 0){
          var offsetFromRight = active * slideEl.offsetWidth + slideEl.offsetWidth / 2 - vp.clientWidth / 2;
          track.style.transform = 'translateX(' + offsetFromRight.toFixed(1) + 'px)';
        }
      }
      window.__dnCenterCarousel = function(){ goTo(active); };
      goTo(0);
      window.addEventListener('resize', function(){ if (currentPage === 'home') goTo(active); });
      if (prevBtn) prevBtn.addEventListener('click', function(){ goTo(active - 1); });
      if (nextBtn) nextBtn.addEventListener('click', function(){ goTo(active + 1); });
      carousel.addEventListener('click', function(e){
        var btn = e.target.closest('[data-goto-slide]');
        if (btn) goTo(parseInt(btn.getAttribute('data-goto-slide'), 10) || 0);
      });
      carousel.addEventListener('pointerenter', function(){ paused = true; });
      carousel.addEventListener('pointerleave', function(){ paused = false; });
      if (!reduced){
        setInterval(function(){ if (!paused && currentPage === 'home') goTo(active + 1); }, 3800);
      }
    })();

    /* 13. Smooth Scroll Helpers, Drawer, Forms + Ticket + Confetti */
    var heroScrollBtn = document.getElementById('heroScrollBtn');
    if (heroScrollBtn) heroScrollBtn.addEventListener('click', function(){
      var intro = document.getElementById('intro');
      if (intro) window.scrollTo({ top: intro.getBoundingClientRect().top + window.scrollY - 76, behavior: 'smooth' });
    });
    var aboutBtn = document.getElementById('scrollToAboutBtn');
    if (aboutBtn) aboutBtn.addEventListener('click', function(){
      var about = document.getElementById('about');
      if (about) window.scrollTo({ top: about.getBoundingClientRect().top + window.scrollY - 76, behavior: 'smooth' });
    });

    var burger = document.getElementById('dnBurger');
    var drawer = document.getElementById('dnDrawer');
    var drawerBg = document.getElementById('dnDrawerBackdrop');
    if (burger) burger.addEventListener('click', function(){ drawer.classList.add('open'); drawerBg.classList.add('open'); });
    if (drawerBg) drawerBg.addEventListener('click', closeDrawer);

    /* Real Cloud Submission Bridge via Parent SitePilot Host */
    var pendingHostRequests = {};
    window.addEventListener('message', function(ev){
      var d = ev && ev.data;
      if (!d || d.type !== 'SITEPILOT_FORM_RESULT' || !d.requestId) return;
      var entry = pendingHostRequests[d.requestId];
      if (!entry) return;
      clearTimeout(entry.timer);
      delete pendingHostRequests[d.requestId];
      entry.resolve(d);
    });

    function sendToSitePilotHost(payload){
      return new Promise(function(resolve){
        var reqId = 'dn-' + Date.now() + '-' + Math.floor(Math.random() * 100000);
        if (!window.parent || window.parent === window) {
          resolve({ ok: true, referenceCode: 'DN-' + Math.floor(100000 + Math.random() * 900000), cloudSaved: false });
          return;
        }
        var timer = setTimeout(function(){
          if (pendingHostRequests[reqId]) {
            delete pendingHostRequests[reqId];
            resolve({ ok: false, error: 'تعذر الاتصال بالخادم السحابي، يرجى المحاولة مرة أخرى.' });
          }
        }, 9000);
        pendingHostRequests[reqId] = { resolve: resolve, timer: timer };
        var msg = {};
        for (var k in payload) { if (Object.prototype.hasOwnProperty.call(payload, k)) msg[k] = payload[k]; }
        msg.requestId = reqId;
        try {
          window.parent.postMessage(msg, '*');
        } catch (err) {
          clearTimeout(timer);
          delete pendingHostRequests[reqId];
          resolve({ ok: false, error: 'تعذر إرسال الطلب إلى المنصة.' });
        }
      });
    }

    var mdForm = document.getElementById('mdBookingForm');
    if (mdForm) mdForm.addEventListener('submit', function(e){
      e.preventDefault();
      var nameInput = document.getElementById('mdName');
      var phoneInput = document.getElementById('mdPhone');
      var errEl = document.getElementById('mdFormError');
      var btnEl = document.getElementById('mdSubmitBtn');
      var btnTxt = document.getElementById('mdSubmitText');
      var name = (nameInput ? nameInput.value : '').trim();
      var phone = (phoneInput ? phoneInput.value : '').trim();
      if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
      if (name.length < 2) {
        if (errEl) { errEl.textContent = 'يرجى إدخال الاسم الكامل (حرفين على الأقل).'; errEl.style.display = 'block'; }
        return;
      }
      if (phone.length < 6) {
        if (errEl) { errEl.textContent = 'يرجى إدخال رقم جوال صحيح.'; errEl.style.display = 'block'; }
        return;
      }
      if (btnEl) btnEl.disabled = true;
      if (btnTxt) btnTxt.textContent = 'جاري حفظ الحجز في السحابة...';

      sendToSitePilotHost({
        type: 'SITEPILOT_CUSTOM_BOOKING',
        meetingId: activeMeeting ? String(activeMeeting.id || 'meeting') : 'meeting',
        meetingTitle: activeMeeting ? String(activeMeeting.title || 'لقاء دار النخبة') : 'لقاء دار النخبة',
        dateLabel: activeMeeting ? String(activeMeeting.dateLabel || '') : '',
        dateIso: activeMeeting ? String(activeMeeting.isoDate || '') : '',
        timeLabel: activeMeeting ? String(activeMeeting.timeLabel || '') : '',
        location: activeMeeting ? String(activeMeeting.location || '') : '',
        customerName: name,
        customerPhone: phone
      }).then(function(res){
        if (btnEl) btnEl.disabled = false;
        if (btnTxt) btnTxt.textContent = 'تأكيد التسجيل وإصدار التذكرة';
        if (!res || !res.ok) {
          if (errEl) {
            errEl.textContent = (res && res.error) ? res.error : 'تعذر حفظ الحجز، يرجى المحاولة مرة أخرى.';
            errEl.style.display = 'block';
          }
          return;
        }
        document.getElementById('tkTitle').textContent = activeMeeting.title;
        document.getElementById('tkMeta').textContent = activeMeeting.dateLabel + ' · ' + activeMeeting.timeLabel + ' · ' + activeMeeting.location;
        document.getElementById('tkName').textContent = name;
        document.getElementById('tkCode').textContent = res.referenceCode || ('DN-' + Math.floor(100000 + Math.random() * 900000));
        var cloudEl = document.getElementById('tkCloudStatus');
        if (cloudEl) {
          cloudEl.textContent = res.cloudSaved
            ? 'تم حفظ الحجز في النظام السحابي بنجاح ✓'
            : 'تم تسجيل الحجز في النظام بنجاح ✓';
        }
        mdForm.style.display = 'none';
        document.getElementById('mdTicketWrap').style.display = 'block';
        fireConfetti();
      });
    });

    var cpForm = document.getElementById('contactPageForm');
    if (cpForm) cpForm.addEventListener('submit', function(e){
      e.preventDefault();
      var nameInput = document.getElementById('cpName');
      var emailInput = document.getElementById('cpEmail');
      var msgInput = document.getElementById('cpMsg');
      var errEl = document.getElementById('cpFormError');
      var btnEl = document.getElementById('cpSubmitBtn');
      var btnTxt = document.getElementById('cpSubmitText');
      var name = (nameInput ? nameInput.value : '').trim();
      var email = (emailInput ? emailInput.value : '').trim();
      var message = (msgInput ? msgInput.value : '').trim();
      if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
      if (name.length < 2 || email.length < 5 || message.length < 3) {
        if (errEl) { errEl.textContent = 'يرجى تعبئة الاسم والبريد الإلكتروني والرسالة بشكل صحيح.'; errEl.style.display = 'block'; }
        return;
      }
      if (btnEl) btnEl.disabled = true;
      if (btnTxt) btnTxt.textContent = 'جاري الإرسال والحفظ السحابي...';

      sendToSitePilotHost({
        type: 'SITEPILOT_CUSTOM_CONTACT',
        customerName: name,
        customerEmail: email,
        message: message
      }).then(function(res){
        if (btnEl) btnEl.disabled = false;
        if (btnTxt) btnTxt.textContent = 'إرسال الرسالة';
        if (!res || !res.ok) {
          if (errEl) {
            errEl.textContent = (res && res.error) ? res.error : 'تعذر إرسال الرسالة، يرجى المحاولة مرة أخرى.';
            errEl.style.display = 'block';
          }
          return;
        }
        var refEl = document.getElementById('cpRefCode');
        if (refEl && res.referenceCode) {
          refEl.textContent = 'رقم المتابعة: ' + res.referenceCode;
        }
        cpForm.style.display = 'none';
        document.getElementById('contactPageDone').style.display = 'block';
        fireConfetti();
      });
    });

    /* Initial hydration */
    updateHeaderAndProgress();
    updateWordReveal();
    revealVisibleInActivePage();
  })();
  </script>
</body>
</html>`;
}
