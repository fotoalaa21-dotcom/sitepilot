import { SignatureSiteContext } from './signatureSitesPart1';

function esc(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Exact 100/100 faithful replica of https://codechore.com/lumiere-beauty/
 * Palette (.theme-beauty — Light Warm Ivory & Champagne Gold):
 *   bg: #faf8f4 | surface: #f3ede4 | primary: #b8975a | primary-soft: #f5edd8
 *   accent: #c9917a | accent-soft: #f6e6de | highlight: #ffe8c8 | text: #2a1f16 | muted: #7a6b5d | border: #e8ddd0
 * Fonts (self-hosted in /fonts/local-fonts.css):
 *   Arabic (default RTL): Tajawal | English headings: Fraunces | English body: DM Sans
 * Languages: AR (default, RTL) <-> EN (LTR) matching the live site.
 * Assets: Local copies in /stock/lumiere/*.jpg.
 * Contact/Booking: Interactive in-page booking confirmation + service modal + custom package builder.
 */
export function buildLumiereBeautyReplicaHtml(
  ctx: SignatureSiteContext & { email?: string }
): string {
  const brandAr = esc(ctx.nameAR || 'لوميير بيوتي سنتر');
  const brandShortAr = 'لوميير بيوتي';
  const brandEn = esc(ctx.nameEN || 'Lumière Beauty Center');
  const phone = esc(ctx.phone || '+966 55 123 4567');
  const telHref = phone.replace(/[^+\d]/g, '');

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${brandEn} | ${brandAr}</title>
<link rel="stylesheet" href="/fonts/local-fonts.css" />
<style>
  :root {
    --primary: #b8975a;
    --primary-deep: #9c7c41;
    --primary-soft: #f5edd8;
    --bg: #faf8f4;
    --surface: #f3ede4;
    --card: #ffffff;
    --text: #2a1f16;
    --muted: #7a6b5d;
    --accent: #c9917a;
    --accent-soft: #f6e6de;
    --highlight: #ffe8c8;
    --border: #e8ddd0;
    --font-ar: 'Tajawal', system-ui, sans-serif;
    --font-en-body: 'DM Sans', system-ui, sans-serif;
    --font-en-head: 'Fraunces', Georgia, serif;
    --font-active-body: var(--font-ar);
    --font-active-head: var(--font-ar);
  }

  html[lang="en"] {
    --font-active-body: var(--font-en-body);
    --font-active-head: var(--font-en-head);
  }

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html { scroll-behavior: smooth; background: var(--bg); color: var(--text); }
  body {
    background: var(--bg);
    color: var(--text);
    font-family: var(--font-active-body);
    line-height: 1.65;
    overflow-x: hidden;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }
  ::selection { background: var(--primary); color: #fff; }
  img { display: block; max-width: 100%; }
  a { color: inherit; text-decoration: none; }
  button, input, select, textarea { font-family: inherit; color: inherit; }

  .font-heading { font-family: var(--font-active-head); }
  .container-page { width: 100%; max-width: 1240px; margin: 0 auto; padding: 0 22px; }

  @keyframes floatSlow {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-10px); }
  }
  @keyframes softPulse {
    0%, 100% { opacity: .55; }
    50% { opacity: .95; }
  }
  .reveal {
    opacity: 0;
    transform: translateY(24px);
    transition: opacity .75s cubic-bezier(.22,1,.36,1), transform .75s cubic-bezier(.22,1,.36,1);
  }
  .reveal.in { opacity: 1; transform: translateY(0); }

  /* Buttons */
  .btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 14px 26px;
    border-radius: 999px;
    border: 0;
    cursor: pointer;
    font-weight: 700;
    font-size: 15px;
    color: #fff;
    background: linear-gradient(135deg, var(--primary), var(--primary-deep));
    box-shadow: 0 12px 28px -10px rgba(184, 151, 90, 0.55);
    transition: transform .25s ease, box-shadow .25s ease, filter .25s ease;
    white-space: nowrap;
  }
  .btn-primary:hover {
    transform: translateY(-2px);
    filter: brightness(1.04);
    box-shadow: 0 18px 34px -10px rgba(184, 151, 90, 0.65);
  }
  .btn-ghost {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 14px 24px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: rgba(255, 255, 255, 0.85);
    color: var(--text);
    cursor: pointer;
    font-weight: 600;
    font-size: 15px;
    transition: border-color .25s ease, color .25s ease, background .25s ease, transform .25s ease;
    white-space: nowrap;
  }
  .btn-ghost:hover {
    border-color: var(--primary);
    color: var(--primary-deep);
    background: var(--primary-soft);
    transform: translateY(-2px);
  }

  /* Header */
  .site-header {
    position: fixed;
    top: 0;
    inset-inline: 0;
    z-index: 40;
    background: rgba(250, 248, 244, 0.88);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border-bottom: 1px solid var(--border);
    transition: background .3s ease, box-shadow .3s ease;
  }
  .site-header.scrolled {
    background: rgba(250, 248, 244, 0.97);
    box-shadow: 0 10px 30px -22px rgba(42, 31, 22, 0.35);
  }
  .header-inner {
    height: 76px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .brand-link { display: inline-flex; align-items: center; gap: 12px; flex-shrink: 0; }
  .brand-mark {
    width: 38px;
    height: 38px;
    border-radius: 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-en-head);
    font-weight: 800;
    font-size: 18px;
    color: #fff;
    background: linear-gradient(135deg, var(--primary), var(--accent));
    box-shadow: 0 8px 18px -6px rgba(184, 151, 90, 0.55);
  }
  .brand-text {
    font-family: var(--font-active-head);
    font-size: 19px;
    font-weight: 700;
    color: var(--text);
    transition: color .2s ease;
    line-height: 1.2;
  }
  .brand-link:hover .brand-text { color: var(--primary-deep); }

  .main-nav { display: flex; align-items: center; gap: 6px; }
  .main-nav a {
    padding: 8px 14px;
    border-radius: 999px;
    font-size: 14px;
    font-weight: 600;
    color: var(--muted);
    transition: color .2s ease, background .2s ease;
    white-space: nowrap;
  }
  .main-nav a:hover { color: var(--text); background: var(--primary-soft); }

  .header-actions { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
  .lang-toggle {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: #fff;
    color: var(--text);
    cursor: pointer;
    font-size: 13px;
    font-weight: 700;
    transition: border-color .2s ease, color .2s ease;
  }
  .lang-toggle:hover { border-color: var(--primary); color: var(--primary-deep); }
  .header-cta { padding: 10px 20px; font-size: 13px; }
  .menu-btn {
    display: none;
    width: 40px; height: 40px;
    border-radius: 10px;
    border: 1px solid var(--border);
    background: #fff;
    color: var(--text);
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  .mobile-drawer {
    display: none;
    position: fixed;
    top: 76px;
    inset-inline: 0;
    background: rgba(250, 248, 244, 0.99);
    backdrop-filter: blur(16px);
    border-bottom: 1px solid var(--border);
    padding: 18px 22px 24px;
    z-index: 39;
    flex-direction: column;
    gap: 8px;
  }
  .mobile-drawer.open { display: flex; }
  .mobile-drawer a {
    padding: 12px 14px;
    border-radius: 12px;
    font-weight: 600;
    color: var(--text);
  }
  .mobile-drawer a:hover { background: var(--surface); }

  /* Eyebrow */
  .eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 6px 14px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.02em;
    color: var(--primary-deep);
    background: var(--primary-soft);
    border: 1px solid rgba(184, 151, 90, 0.35);
  }
  .eyebrow-rose {
    color: #965d49;
    background: var(--accent-soft);
    border-color: rgba(201, 145, 122, 0.35);
  }

  /* Hero */
  .hero {
    position: relative;
    min-height: 92vh;
    padding: 126px 0 84px;
    display: flex;
    align-items: center;
    overflow: hidden;
    background:
      radial-gradient(60% 80% at 80% 10%, #f5edd8 0%, transparent 60%),
      radial-gradient(50% 60% at 10% 90%, #f6e6de 0%, transparent 65%),
      var(--bg);
  }
  .hero-orb-1, .hero-orb-2 {
    position: absolute;
    border-radius: 50%;
    pointer-events: none;
    filter: blur(80px);
  }
  .hero-orb-1 {
    width: 380px; height: 380px;
    top: -60px; inset-inline-end: -60px;
    background: rgba(184, 151, 90, 0.18);
    animation: softPulse 7s ease-in-out infinite;
  }
  .hero-orb-2 {
    width: 320px; height: 320px;
    bottom: -60px; inset-inline-start: -60px;
    background: rgba(201, 145, 122, 0.18);
    animation: softPulse 8s ease-in-out infinite reverse;
  }
  .hero-grid {
    position: relative;
    z-index: 2;
    display: grid;
    grid-template-columns: 1.1fr 0.9fr;
    gap: 54px;
    align-items: center;
  }
  .hero-title {
    font-family: var(--font-active-head);
    font-size: clamp(2.2rem, 4.2vw, 3.65rem);
    font-weight: 800;
    line-height: 1.22;
    margin: 18px 0;
    letter-spacing: -0.015em;
    color: var(--text);
  }
  .hero-title .accent-grad {
    background: linear-gradient(120deg, var(--primary-deep), var(--accent));
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
  .hero-sub {
    font-size: 16.5px;
    color: var(--muted);
    max-width: 560px;
    line-height: 1.85;
    margin-bottom: 22px;
  }
  .hero-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 28px;
  }
  .hero-tag {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 6px 13px;
    border-radius: 999px;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--text);
    background: rgba(255, 255, 255, 0.85);
    border: 1px solid var(--border);
  }
  .hero-tag i { width: 6px; height: 6px; border-radius: 50%; background: var(--primary); display: inline-block; }
  .hero-ctas { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 30px; }
  .hero-trust {
    display: flex;
    flex-wrap: wrap;
    gap: 20px;
    padding-top: 22px;
    border-top: 1px solid var(--border);
  }
  .trust-item { display: flex; align-items: center; gap: 10px; }
  .trust-icon {
    width: 38px; height: 38px;
    border-radius: 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: #fff;
    border: 1px solid var(--border);
    color: var(--primary-deep);
    flex-shrink: 0;
  }
  .trust-item strong { display: block; font-size: 13px; color: var(--text); line-height: 1.25; }
  .trust-item span { display: block; font-size: 11.5px; color: var(--muted); }

  /* Hero Visual */
  .hero-visual { position: relative; }
  .hero-frame {
    position: relative;
    border-radius: 30px;
    overflow: hidden;
    border: 1px solid var(--border);
    background: var(--surface);
    aspect-ratio: 4 / 5;
    box-shadow: 0 32px 72px -28px rgba(42, 31, 22, 0.28);
  }
  .hero-frame img { width: 100%; height: 100%; object-fit: cover; transition: transform .8s ease; }
  .hero-frame:hover img { transform: scale(1.04); }
  .hero-frame::after {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(to top, rgba(42, 31, 22, 0.56) 0%, transparent 45%);
    pointer-events: none;
  }
  .hero-float-top {
    position: absolute;
    top: 22px;
    inset-inline-start: -18px;
    z-index: 3;
    background: rgba(255, 255, 255, 0.94);
    backdrop-filter: blur(12px);
    border: 1px solid var(--border);
    border-radius: 18px;
    padding: 12px 16px;
    display: flex;
    align-items: center;
    gap: 10px;
    box-shadow: 0 18px 36px -14px rgba(42, 31, 22, 0.22);
    animation: floatSlow 5.5s ease-in-out infinite;
  }
  .hero-float-top .rating-num { font-size: 16px; font-weight: 800; color: var(--text); line-height: 1.1; }
  .hero-float-top .rating-sub { font-size: 11px; color: var(--muted); }
  .hero-float-bottom {
    position: absolute;
    bottom: 22px;
    inset-inline: 18px;
    z-index: 3;
    background: rgba(250, 248, 244, 0.92);
    backdrop-filter: blur(12px);
    border: 1px solid rgba(255, 255, 255, 0.65);
    border-radius: 18px;
    padding: 14px 18px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .hero-float-bottom strong { display: block; font-size: 14px; color: var(--text); }
  .hero-float-bottom span { display: block; font-size: 12px; color: var(--primary-deep); }
  .mini-book-pill {
    padding: 8px 15px;
    border-radius: 999px;
    background: linear-gradient(135deg, var(--primary), var(--primary-deep));
    color: #fff;
    font-size: 12px;
    font-weight: 700;
    white-space: nowrap;
  }

  /* Stats Band */
  .stats-band {
    padding: 58px 0;
    background: var(--bg);
    border-top: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
  }
  .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; }
  .stat-card {
    background: #fff;
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: 24px 20px;
    text-align: center;
    transition: border-color .25s ease, transform .25s ease, box-shadow .25s ease;
  }
  .stat-card:hover {
    border-color: var(--primary);
    transform: translateY(-4px);
    box-shadow: 0 18px 34px -20px rgba(42, 31, 22, 0.22);
  }
  .stat-icon {
    width: 44px; height: 44px;
    border-radius: 14px;
    margin: 0 auto 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--primary-soft);
    color: var(--primary-deep);
    border: 1px solid rgba(184, 151, 90, 0.28);
  }
  .stat-val {
    font-family: var(--font-en-head);
    font-size: clamp(1.75rem, 2.8vw, 2.25rem);
    font-weight: 800;
    color: var(--text);
    line-height: 1.1;
    margin-bottom: 6px;
  }
  .stat-lbl { font-size: 13.5px; color: var(--muted); font-weight: 500; }

  /* Sections */
  .section { padding: 96px 0; position: relative; overflow: hidden; }
  .section-surface {
    background: var(--surface);
    border-top: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
  }
  .section-head { max-width: 720px; margin: 0 auto 54px; text-align: center; }
  .section-title {
    font-family: var(--font-active-head);
    font-size: clamp(1.75rem, 3vw, 2.55rem);
    font-weight: 800;
    line-height: 1.28;
    margin: 14px 0 12px;
    color: var(--text);
  }
  .section-sub { font-size: 15.5px; color: var(--muted); line-height: 1.85; }

  /* About */
  .about-grid { display: grid; grid-template-columns: 0.95fr 1.05fr; gap: 54px; align-items: center; }
  .about-media { position: relative; }
  .about-img-wrap {
    border-radius: 26px;
    overflow: hidden;
    border: 1px solid var(--border);
    aspect-ratio: 4 / 5;
    box-shadow: 0 28px 60px -28px rgba(42, 31, 22, 0.25);
  }
  .about-img-wrap img { width: 100%; height: 100%; object-fit: cover; }
  .about-badge {
    position: absolute;
    bottom: 20px;
    inset-inline-end: -16px;
    background: rgba(255, 255, 255, 0.96);
    border: 1px solid var(--border);
    border-radius: 18px;
    padding: 14px 20px;
    box-shadow: 0 18px 36px -16px rgba(42, 31, 22, 0.24);
  }
  .about-badge strong { display: block; color: var(--primary-deep); font-size: 15px; }
  .about-badge span { display: block; color: var(--muted); font-size: 12px; }
  .about-copy h3 {
    font-family: var(--font-active-head);
    font-size: clamp(1.5rem, 2.5vw, 2.1rem);
    font-weight: 800;
    margin: 12px 0 14px;
    line-height: 1.32;
  }
  .about-copy p.lead { font-size: 15.5px; color: var(--muted); line-height: 1.9; margin-bottom: 26px; }
  .about-points { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .about-point {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 16px;
    border-radius: 16px;
    background: #fff;
    border: 1px solid var(--border);
    font-size: 13.5px;
    font-weight: 600;
    color: var(--text);
  }
  .point-check {
    width: 28px; height: 28px;
    border-radius: 9px;
    background: var(--primary-soft);
    color: var(--primary-deep);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  /* Services (4-col desktop / 2-col tablet for 8 services!) */
  .services-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 20px;
  }
  .service-card {
    background: #fff;
    border: 1px solid var(--border);
    border-radius: 22px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    transition: transform .3s ease, border-color .3s ease, box-shadow .3s ease;
  }
  .service-card:hover {
    transform: translateY(-6px);
    border-color: var(--primary);
    box-shadow: 0 22px 46px -22px rgba(42, 31, 22, 0.25);
  }
  .service-img-box { position: relative; aspect-ratio: 4 / 3; overflow: hidden; background: var(--surface); }
  .service-img-box img { width: 100%; height: 100%; object-fit: cover; transition: transform .6s ease; }
  .service-card:hover .service-img-box img { transform: scale(1.06); }
  .service-badges {
    position: absolute;
    bottom: 10px;
    inset-inline: 10px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .svc-dur {
    padding: 4px 10px;
    border-radius: 999px;
    background: rgba(250, 248, 244, 0.92);
    border: 1px solid var(--border);
    font-size: 11px;
    font-weight: 700;
    color: var(--text);
  }
  .svc-price {
    padding: 4px 10px;
    border-radius: 999px;
    background: linear-gradient(135deg, var(--primary), var(--primary-deep));
    color: #fff;
    font-size: 11.5px;
    font-weight: 700;
  }
  .service-body { padding: 18px; display: flex; flex-direction: column; flex: 1; gap: 10px; }
  .service-title { font-family: var(--font-active-head); font-size: 17px; font-weight: 700; color: var(--text); }
  .service-desc { font-size: 13px; color: var(--muted); line-height: 1.65; }
  .service-benefits {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px 0;
    border-top: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
    font-size: 12px;
    color: var(--text);
  }
  .service-benefits li { display: flex; align-items: center; gap: 7px; }
  .service-benefits li svg { color: var(--primary); flex-shrink: 0; }
  .service-actions { margin-top: auto; display: flex; align-items: center; gap: 6px; }
  .service-actions .btn-primary { flex: 1; padding: 10px 12px; font-size: 12.5px; }
  .service-details-btn {
    padding: 10px 12px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--primary-deep);
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: border-color .2s ease, background .2s ease;
  }
  .service-details-btn:hover { border-color: var(--primary); background: var(--primary-soft); }

  /* Specialists */
  .team-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 26px; }
  .team-card {
    background: #fff;
    border: 1px solid var(--border);
    border-radius: 22px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    transition: transform .3s ease, border-color .3s ease, box-shadow .3s ease;
  }
  .team-card:hover {
    transform: translateY(-6px);
    border-color: var(--primary);
    box-shadow: 0 22px 46px -22px rgba(42, 31, 22, 0.22);
  }
  .team-img { position: relative; aspect-ratio: 4 / 4.2; overflow: hidden; background: var(--surface); }
  .team-img img { width: 100%; height: 100%; object-fit: cover; object-position: center top; transition: transform .6s ease; }
  .team-card:hover .team-img img { transform: scale(1.05); }
  .team-cert {
    position: absolute;
    top: 14px;
    inset-inline-start: 14px;
    padding: 5px 12px;
    border-radius: 999px;
    background: rgba(250, 248, 244, 0.94);
    border: 1px solid rgba(184, 151, 90, 0.45);
    color: var(--primary-deep);
    font-size: 11.5px;
    font-weight: 700;
  }
  .team-body { padding: 22px; display: flex; flex-direction: column; flex: 1; gap: 10px; }
  .team-name { font-family: var(--font-active-head); font-size: 20px; font-weight: 700; color: var(--text); }
  .team-role { font-size: 13.5px; color: var(--muted); line-height: 1.6; margin-bottom: 6px; }
  .team-card .btn-ghost { width: 100%; margin-top: auto; padding: 11px 16px; font-size: 13.5px; }

  /* Gallery */
  .gallery-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
  .gal-item {
    position: relative;
    aspect-ratio: 4 / 3.2;
    border-radius: 20px;
    overflow: hidden;
    border: 1px solid var(--border);
    cursor: pointer;
    background: var(--surface);
  }
  .gal-item img { width: 100%; height: 100%; object-fit: cover; transition: transform .6s ease; }
  .gal-item:hover img { transform: scale(1.08); }
  .gal-overlay {
    position: absolute;
    inset: 0;
    background: linear-gradient(to top, rgba(42, 31, 22, 0.72) 0%, transparent 55%);
    opacity: 0;
    transition: opacity .3s ease;
    display: flex;
    align-items: flex-end;
    padding: 18px;
  }
  .gal-item:hover .gal-overlay { opacity: 1; }
  .gal-overlay span { font-size: 13px; font-weight: 700; color: var(--highlight); }

  /* Reviews */
  .reviews-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; }
  .review-card {
    background: #fff;
    border: 1px solid var(--border);
    border-radius: 22px;
    padding: 28px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .review-stars { color: var(--primary); font-size: 16px; letter-spacing: 2px; }
  .review-quote { font-size: 14.5px; color: var(--text); line-height: 1.85; flex: 1; }
  .review-author {
    display: flex;
    align-items: center;
    gap: 12px;
    padding-top: 14px;
    border-top: 1px solid var(--border);
  }
  .review-avatar {
    width: 40px; height: 40px;
    border-radius: 50%;
    background: linear-gradient(135deg, var(--primary), var(--accent));
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    font-weight: 800;
    font-size: 15px;
  }
  .review-author strong { display: block; font-size: 14.5px; color: var(--text); }
  .review-author span { display: block; font-size: 12px; color: var(--primary-deep); }

  /* Builder */
  .builder-wrap { display: grid; grid-template-columns: 1.25fr 0.75fr; gap: 28px; align-items: start; }
  .builder-list { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .builder-opt {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 18px;
    border-radius: 18px;
    background: #fff;
    border: 1.5px solid var(--border);
    cursor: pointer;
    text-align: start;
    transition: border-color .2s ease, background .2s ease, transform .2s ease;
  }
  .builder-opt:hover { border-color: var(--primary); transform: translateY(-2px); }
  .builder-opt.selected {
    background: var(--primary-soft);
    border-color: var(--primary);
    box-shadow: 0 12px 24px -16px rgba(184, 151, 90, 0.55);
  }
  .builder-opt-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
  .builder-check {
    width: 22px; height: 22px;
    border-radius: 7px;
    border: 1.5px solid var(--border);
    background: var(--bg);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: transparent;
    flex-shrink: 0;
  }
  .builder-opt.selected .builder-check { background: var(--primary); border-color: var(--primary); color: #fff; }
  .builder-opt strong { font-size: 14px; color: var(--text); line-height: 1.4; }
  .builder-opt-meta { display: flex; align-items: center; justify-content: space-between; font-size: 12.5px; color: var(--muted); margin-top: auto; padding-top: 6px; }
  .builder-opt-price { color: var(--primary-deep); font-weight: 800; font-size: 14px; }

  .builder-summary {
    background: linear-gradient(160deg, #fff, var(--primary-soft));
    border: 1px solid rgba(184, 151, 90, 0.45);
    border-radius: 24px;
    padding: 28px;
    position: sticky;
    top: 96px;
  }
  .builder-summary h3 { font-family: var(--font-active-head); font-size: 20px; margin-bottom: 14px; color: var(--text); }
  .summary-items {
    min-height: 80px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-bottom: 18px;
    padding-bottom: 16px;
    border-bottom: 1px solid var(--border);
    font-size: 13px;
    color: var(--muted);
  }
  .summary-line { display: flex; justify-content: space-between; gap: 10px; color: var(--text); }
  .summary-total-row { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 6px; }
  .summary-total-val { font-family: var(--font-en-head); font-size: 30px; font-weight: 800; color: var(--primary-deep); }
  .summary-note { font-size: 12px; color: var(--muted); margin-bottom: 20px; }

  /* Booking */
  .booking-shell {
    display: grid;
    grid-template-columns: 0.9fr 1.1fr;
    background: #fff;
    border: 1px solid var(--border);
    border-radius: 28px;
    overflow: hidden;
    box-shadow: 0 30px 70px -30px rgba(42, 31, 22, 0.2);
  }
  .booking-visual { position: relative; min-height: 360px; overflow: hidden; }
  .booking-visual img { width: 100%; height: 100%; object-fit: cover; }
  .booking-visual::after {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(to top, rgba(42, 31, 22, 0.85) 0%, rgba(42, 31, 22, 0.2) 100%);
  }
  .booking-visual-info {
    position: absolute;
    bottom: 26px;
    inset-inline: 26px;
    z-index: 2;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .booking-visual-info h3 { font-family: var(--font-active-head); font-size: 24px; color: #fff; }
  .booking-visual-info p { font-size: 13.5px; color: #f4ebe2; line-height: 1.7; }
  .booking-form-wrap { padding: 38px; }
  .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .form-field { display: flex; flex-direction: column; gap: 6px; }
  .form-field.full { grid-column: 1 / -1; }
  .form-field label { font-size: 13px; font-weight: 700; color: var(--text); }
  .form-field input, .form-field select {
    width: 100%;
    padding: 13px 15px;
    border-radius: 14px;
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--text);
    font-size: 14px;
    outline: none;
    transition: border-color .2s ease;
  }
  .form-field input:focus, .form-field select:focus { border-color: var(--primary); }
  .booking-confirm {
    padding: 28px;
    border-radius: 20px;
    background: var(--primary-soft);
    border: 1px solid rgba(184, 151, 90, 0.45);
    text-align: center;
    display: none;
    flex-direction: column;
    gap: 12px;
  }
  .booking-confirm.show { display: flex; }
  .booking-confirm h4 { font-family: var(--font-active-head); font-size: 22px; color: var(--text); }
  .booking-ref {
    display: inline-block;
    margin: 4px auto;
    padding: 6px 16px;
    border-radius: 999px;
    background: #fff;
    border: 1px solid var(--border);
    color: var(--primary-deep);
    font-weight: 800;
    direction: ltr;
    letter-spacing: 0.06em;
  }

  /* Footer */
  .site-footer {
    background: var(--surface);
    border-top: 1px solid var(--border);
    padding: 64px 0 34px;
  }
  .footer-grid {
    display: grid;
    grid-template-columns: 1.4fr 1fr 1fr;
    gap: 40px;
    padding-bottom: 40px;
    border-bottom: 1px solid var(--border);
  }
  .footer-title { font-size: 14px; font-weight: 800; color: var(--primary-deep); margin-bottom: 14px; }
  .footer-links { list-style: none; display: flex; flex-direction: column; gap: 10px; font-size: 14px; color: var(--muted); }
  .footer-links a:hover { color: var(--primary-deep); }
  .footer-bottom {
    padding-top: 24px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    font-size: 12.5px;
    color: var(--muted);
  }
  .footer-tagline-cap { letter-spacing: 0.14em; font-size: 11px; color: var(--primary-deep); font-weight: 700; }
  .sitepilot-credit { color: var(--muted); font-weight: 600; }
  .sitepilot-credit b { color: var(--text); }

  /* Modals */
  .modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 60;
    background: rgba(42, 31, 22, 0.72);
    backdrop-filter: blur(8px);
    display: none;
    align-items: center;
    justify-content: center;
    padding: 20px;
  }
  .modal-backdrop.open { display: flex; }
  .modal-card {
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 26px;
    max-width: 620px;
    width: 100%;
    max-height: 90vh;
    overflow-y: auto;
    position: relative;
    box-shadow: 0 36px 90px rgba(42, 31, 22, 0.38);
  }
  .modal-close {
    position: absolute;
    top: 14px;
    inset-inline-end: 14px;
    width: 38px; height: 38px;
    border-radius: 50%;
    border: 1px solid var(--border);
    background: rgba(255, 255, 255, 0.92);
    color: var(--text);
    cursor: pointer;
    z-index: 3;
    font-size: 18px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .modal-img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; }
  .modal-body { padding: 28px; display: flex; flex-direction: column; gap: 14px; }
  .lightbox-img {
    max-width: 92vw;
    max-height: 86vh;
    border-radius: 18px;
    border: 1px solid var(--border);
    object-fit: contain;
  }

  @media (max-width: 1120px) {
    .services-grid { grid-template-columns: repeat(2, 1fr); }
  }
  @media (max-width: 1024px) {
    .main-nav { display: none; }
    .menu-btn { display: inline-flex; }
    .hero-grid, .about-grid, .builder-wrap, .booking-shell { grid-template-columns: 1fr; }
    .team-grid, .gallery-grid, .reviews-grid { grid-template-columns: repeat(2, 1fr); }
    .stats-grid { grid-template-columns: repeat(2, 1fr); }
    .footer-grid { grid-template-columns: 1fr 1fr; }
    .hero-float-top { inset-inline-start: 14px; }
    .about-badge { inset-inline-end: 14px; }
  }
  @media (max-width: 640px) {
    .services-grid, .team-grid, .gallery-grid, .reviews-grid, .builder-list, .about-points, .form-grid, .footer-grid {
      grid-template-columns: 1fr;
    }
    .header-cta { display: none; }
    .booking-form-wrap { padding: 24px; }
    .hero { padding-top: 104px; }
  }
</style>
</head>
<body>
  <!-- Header -->
  <header class="site-header" id="siteHeader">
    <div class="container-page header-inner">
      <a href="#top" class="brand-link">
        <span class="brand-mark">L</span>
        <span class="brand-text" data-ar="${brandShortAr}" data-en="Lumière Beauty">${brandShortAr}</span>
      </a>

      <nav class="main-nav" aria-label="Primary">
        <a href="#about" data-ar="من نحن" data-en="About">من نحن</a>
        <a href="#services" data-ar="خدماتنا" data-en="Services">خدماتنا</a>
        <a href="#doctors" data-ar="فريقنا" data-en="Team">فريقنا</a>
        <a href="#gallery" data-ar="المعرض" data-en="Gallery">المعرض</a>
        <a href="#reviews" data-ar="الآراء" data-en="Reviews">الآراء</a>
      </nav>

      <div class="header-actions">
        <button type="button" class="lang-toggle" id="langToggle" aria-label="Switch language">
          <span>EN</span>
        </button>
        <a href="#contact" class="btn-primary header-cta" data-ar="احجز موعد" data-en="Book Now">احجز موعد</a>
        <button type="button" class="menu-btn" id="menuBtn" aria-label="Menu">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>
        </button>
      </div>
    </div>
  </header>

  <div class="mobile-drawer" id="mobileDrawer">
    <a href="#about" data-ar="من نحن" data-en="About">من نحن</a>
    <a href="#services" data-ar="خدماتنا" data-en="Services">خدماتنا</a>
    <a href="#doctors" data-ar="فريقنا" data-en="Team">فريقنا</a>
    <a href="#gallery" data-ar="المعرض" data-en="Gallery">المعرض</a>
    <a href="#reviews" data-ar="الآراء" data-en="Reviews">الآراء</a>
    <a href="#builder" data-ar="صممي باقتكِ" data-en="Package Builder">صممي باقتكِ</a>
    <a href="#contact" class="btn-primary" style="margin-top:8px" data-ar="احجزي موعدكِ الآن" data-en="Book Your Visit">احجزي موعدكِ الآن</a>
  </div>

  <!-- Hero -->
  <section class="hero" id="top">
    <div class="hero-orb-1"></div>
    <div class="hero-orb-2"></div>
    <div class="container-page hero-grid">
      <div>
        <span class="eyebrow" data-ar="جمالك في أيدٍ خبيرة" data-en="Your Beauty in Expert Hands">جمالك في أيدٍ خبيرة</span>
        <h1 class="hero-title">
          <span data-ar="اكتشفي الجمال" data-en="Discover the Beauty">اكتشفي الجمال</span>
          <span class="accent-grad" data-ar=" الذي تستحقين" data-en=" You Deserve"> الذي تستحقين</span>
        </h1>
        <p class="hero-sub" data-ar="فريق متخصص في العناية بالبشرة والجمال، تقنيات عالمية حديثة، وتجربة فاخرة صُممت لراحتك. أكثر من 500 عميلة اخترن لوميير — انضمي إليهن." data-en="A specialized skincare and beauty sanctuary blending world-class aesthetics, gentle medical precision, and serene luxury crafted for your comfort.">فريق متخصص في العناية بالبشرة والجمال، تقنيات عالمية حديثة، وتجربة فاخرة صُممت لراحتك. أكثر من 500 عميلة اخترن لوميير — انضمي إليهن.</p>

        <div class="hero-tags">
          <span class="hero-tag"><i></i><span data-ar="هايدرافيشل وعناية بالبشرة" data-en="HydraFacial &amp; Skincare">هايدرافيشل وعناية بالبشرة</span></span>
          <span class="hero-tag"><i></i><span data-ar="إزالة الشعر بالليزر" data-en="Laser Hair Removal">إزالة الشعر بالليزر</span></span>
          <span class="hero-tag"><i></i><span data-ar="نحت الجسم" data-en="Body Contouring">نحت الجسم</span></span>
          <span class="hero-tag"><i></i><span data-ar="فيلر وبوتكس" data-en="Fillers &amp; Injectables">فيلر وبوتكس</span></span>
          <span class="hero-tag"><i></i><span data-ar="باقات العروس" data-en="Bridal Packages">باقات العروس</span></span>
        </div>

        <div class="hero-ctas">
          <a href="#contact" class="btn-primary" data-ar="احجزي موعدكِ الآن" data-en="Book Your Visit">احجزي موعدكِ الآن</a>
          <a href="#services" class="btn-ghost" data-ar="استكشفي الخدمات والأسعار" data-en="Explore Services &amp; Pricing">استكشفي الخدمات والأسعار</a>
        </div>

        <div class="hero-trust">
          <div class="trust-item">
            <span class="trust-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3 6 6 .9-4.5 4.4 1 6.2L12 16.5 6.5 19.5l1-6.2L3 8.9 9 8z"/></svg>
            </span>
            <div>
              <strong data-ar="طبيبات وأخصائيات" data-en="Doctors &amp; Experts">طبيبات وأخصائيات</strong>
              <span data-ar="خبرات محلية وعالمية" data-en="Certified specialists">خبرات محلية وعالمية</span>
            </div>
          </div>
          <div class="trust-item">
            <span class="trust-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/></svg>
            </span>
            <div>
              <strong data-ar="تقنيات معتمدة" data-en="FDA Certified">تقنيات معتمدة</strong>
              <span data-ar="أحدث أجهزة التجميل" data-en="Safe clinical devices">أحدث أجهزة التجميل</span>
            </div>
          </div>
          <div class="trust-item">
            <span class="trust-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="10" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            </span>
            <div>
              <strong data-ar="أجواء خاصة وهادئة" data-en="Serene Privacy">أجواء خاصة وهادئة</strong>
              <span data-ar="مصممة لراحتك التامة" data-en="Tailored for calm">مصممة لراحتك التامة</span>
            </div>
          </div>
        </div>
      </div>

      <div class="hero-visual">
        <div class="hero-float-top">
          <span style="font-size:20px;color:var(--primary)">★</span>
          <div>
            <div class="rating-num">4.9 / 5.0</div>
            <div class="rating-sub" data-ar="تقييم Google (523 مراجعة)" data-en="Google rating (523 reviews)">تقييم Google (523 مراجعة)</div>
          </div>
        </div>

        <div class="hero-frame">
          <img src="/stock/lumiere/hero.webp" alt="${brandEn}" />
          <div class="hero-float-bottom">
            <div>
              <strong data-ar="نخبة طبيبات وأخصائيات الرياض" data-en="Riyadh's Elite Team">نخبة طبيبات وأخصائيات الرياض</strong>
              <span data-ar="استشارة مخصصة لكل بشرة" data-en="Personalized skin consultation">استشارة مخصصة لكل بشرة</span>
            </div>
            <a href="#doctors" class="mini-book-pill" data-ar="الفريق" data-en="Team">الفريق</a>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Stats -->
  <section class="stats-band">
    <div class="container-page stats-grid">
      <div class="stat-card reveal">
        <div class="stat-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"/></svg>
        </div>
        <div class="stat-val" data-count="500" data-suffix="+">500+</div>
        <div class="stat-lbl" data-ar="عميلة سعيدة" data-en="Happy clients">عميلة سعيدة</div>
      </div>
      <div class="stat-card reveal">
        <div class="stat-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l2.2 6.8H21l-5.5 4 2.1 6.8L12 15.6 6.4 19.6l2.1-6.8L3 8.8h6.8z"/></svg>
        </div>
        <div class="stat-val">4.9</div>
        <div class="stat-lbl" data-ar="تقييم Google" data-en="Google rating">تقييم Google</div>
      </div>
      <div class="stat-card reveal">
        <div class="stat-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l2.4 7.4H22l-6 4.6 2.3 7.4L12 16.8 5.7 21.4 8 14 2 9.4h7.6z"/></svg>
        </div>
        <div class="stat-val" data-count="8" data-suffix="">8</div>
        <div class="stat-lbl" data-ar="خدمات متخصصة" data-en="Specialty services">خدمات متخصصة</div>
      </div>
      <div class="stat-card reveal">
        <div class="stat-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
        </div>
        <div class="stat-val">24/7</div>
        <div class="stat-lbl" data-ar="حجز فوري أونلاين" data-en="Online booking">حجز فوري أونلاين</div>
      </div>
    </div>
  </section>

  <!-- About -->
  <section class="section" id="about">
    <div class="container-page about-grid">
      <div class="about-media reveal">
        <div class="about-img-wrap">
          <img src="/stock/lumiere/about.webp" alt="${brandEn}" loading="lazy" decoding="async" />
        </div>
        <div class="about-badge">
          <strong data-ar="تجربة فاخرة من اللحظة الأولى" data-en="Luxury From First Moment">تجربة فاخرة من اللحظة الأولى</strong>
          <span data-ar="حي الملقا، الرياض" data-en="Al Malqa, Riyadh">حي الملقا، الرياض</span>
        </div>
      </div>

      <div class="about-copy reveal">
        <span class="eyebrow eyebrow-rose" data-ar="عن لوميير بيوتي سنتر" data-en="About Lumière Beauty Center">عن لوميير بيوتي سنتر</span>
        <h3 data-ar="رعاية هادئة.. ولمسات فنية تصنع الفارق" data-en="Serene Care &amp; Refined Clinical Artistry">رعاية هادئة.. ولمسات فنية تصنع الفارق</h3>
        <p class="lead" data-ar="لوميير بيوتي سنتر مركز متخصص في الجمال والعناية بالبشرة يضم نخبة من الأخصائيات والطبيبات بخبرات محلية وعالمية. نقدم تجربة فاخرة تجمع بين أحدث التقنيات ومنتجات عالية الجودة، في أجواء هادئة صُممت لراحتك. كل زيارة عندنا تحمل لمسة خاصة، ودورنا أن نجعلك تشعرين بالثقة والجمال." data-en="Lumière Beauty Center is a specialized beauty and skincare center featuring an elite team of specialists and doctors with local and international expertise. We deliver a luxurious experience combining the latest technology with premium products in a serene atmosphere designed for your comfort.">لوميير بيوتي سنتر مركز متخصص في الجمال والعناية بالبشرة يضم نخبة من الأخصائيات والطبيبات بخبرات محلية وعالمية. نقدم تجربة فاخرة تجمع بين أحدث التقنيات ومنتجات عالية الجودة، في أجواء هادئة صُممت لراحتك. كل زيارة عندنا تحمل لمسة خاصة، ودورنا أن نجعلك تشعرين بالثقة والجمال.</p>

        <div class="about-points">
          <div class="about-point"><span class="point-check">✓</span><span data-ar="تجربة فاخرة من اللحظة الأولى" data-en="A luxurious experience from the very first moment">تجربة فاخرة من اللحظة الأولى</span></div>
          <div class="about-point"><span class="point-check">✓</span><span data-ar="نخبة من الأخصائيات والطبيبات" data-en="Elite specialists and doctors">نخبة من الأخصائيات والطبيبات</span></div>
          <div class="about-point"><span class="point-check">✓</span><span data-ar="تنوع الخدمات تحت سقف واحد" data-en="Diverse services under one roof">تنوع الخدمات تحت سقف واحد</span></div>
          <div class="about-point"><span class="point-check">✓</span><span data-ar="أحدث التقنيات ومنتجات عالمية فاخرة" data-en="Latest technology and premium global products">أحدث التقنيات ومنتجات عالمية فاخرة</span></div>
        </div>
      </div>
    </div>
  </section>

  <!-- Services -->
  <section class="section section-surface" id="services">
    <div class="container-page">
      <div class="section-head reveal">
        <span class="eyebrow" data-ar="خدماتنا المتخصصة" data-en="Specialized Treatments">خدماتنا المتخصصة</span>
        <h2 class="section-title" data-ar="عناية متكاملة لبشرتكِ وجمالكِ" data-en="Comprehensive Skin, Laser &amp; Beauty Rituals">عناية متكاملة لبشرتكِ وجمالكِ</h2>
        <p class="section-sub" data-ar="8 خدمات فاخرة تجمع بين العناية الطبية المتقدمة وجلسات الاسترخاء والجمال تحت إشراف نخبة الطبيبات." data-en="Eight curated treatments uniting medical aesthetics, advanced laser care, and serene spa rituals.">8 خدمات فاخرة تجمع بين العناية الطبية المتقدمة وجلسات الاسترخاء والجمال تحت إشراف نخبة الطبيبات.</p>
      </div>
      <div class="services-grid" id="servicesGrid"></div>
    </div>
  </section>

  <!-- Team -->
  <section class="section" id="doctors">
    <div class="container-page">
      <div class="section-head reveal">
        <span class="eyebrow eyebrow-rose" data-ar="فريقنا المتخصص" data-en="Our Medical &amp; Beauty Team">فريقنا المتخصص</span>
        <h2 class="section-title" data-ar="نخبة من الطبيبات والأخصائيات في خدمتكِ" data-en="Elite Doctors &amp; Specialists at Your Care">نخبة من الطبيبات والأخصائيات في خدمتكِ</h2>
        <p class="section-sub" data-ar="خبرات محلية وعالمية تضمن لكِ نتائج آمنة، طبيعية، ومرضية من أول جلسة." data-en="Local and international credentials ensuring safe, natural, luminous outcomes from session one.">خبرات محلية وعالمية تضمن لكِ نتائج آمنة، طبيعية، ومرضية من أول جلسة.</p>
      </div>
      <div class="team-grid">
        <article class="team-card reveal">
          <div class="team-img">
            <img src="/stock/lumiere/doc-1.webp" alt="Dr. Sarah Al-Khalidi" loading="lazy" decoding="async" />
            <span class="team-cert" data-ar="طبيبة معتمدة" data-en="Board Certified">طبيبة معتمدة</span>
          </div>
          <div class="team-body">
            <h3 class="team-name" data-ar="د. سارة الخالدي" data-en="Dr. Sarah Al-Khalidi">د. سارة الخالدي</h3>
            <p class="team-role" data-ar="طب الجلدية والتجميل" data-en="Dermatology &amp; Aesthetic Medicine">طب الجلدية والتجميل</p>
            <button type="button" class="btn-ghost" data-book-expert="د. سارة الخالدي | Dr. Sarah Al-Khalidi" data-ar="احجزي مع د. سارة" data-en="Book with Dr. Sarah">احجزي مع د. سارة</button>
          </div>
        </article>

        <article class="team-card reveal">
          <div class="team-img">
            <img src="/stock/lumiere/doc-2.webp" alt="Noura Al-Otaibi" loading="lazy" decoding="async" />
            <span class="team-cert" data-ar="أخصائية معتمدة" data-en="Certified Specialist">أخصائية معتمدة</span>
          </div>
          <div class="team-body">
            <h3 class="team-name" data-ar="أ. نورة العتيبي" data-en="Noura Al-Otaibi">أ. نورة العتيبي</h3>
            <p class="team-role" data-ar="أخصائية عناية بالبشرة" data-en="Senior Skincare Specialist">أخصائية عناية بالبشرة</p>
            <button type="button" class="btn-ghost" data-book-expert="أ. نورة العتيبي | Noura Al-Otaibi" data-ar="احجزي مع أ. نورة" data-en="Book with Noura">احجزي مع أ. نورة</button>
          </div>
        </article>

        <article class="team-card reveal">
          <div class="team-img">
            <img src="/stock/lumiere/doc-3.webp" alt="Reem Al-Harbi" loading="lazy" decoding="async" />
            <span class="team-cert" data-ar="أخصائية معتمدة" data-en="Certified Specialist">أخصائية معتمدة</span>
          </div>
          <div class="team-body">
            <h3 class="team-name" data-ar="أ. ريم الحربي" data-en="Reem Al-Harbi">أ. ريم الحربي</h3>
            <p class="team-role" data-ar="أخصائية ليزر وتجميل" data-en="Laser &amp; Aesthetics Specialist">أخصائية ليزر وتجميل</p>
            <button type="button" class="btn-ghost" data-book-expert="أ. ريم الحربي | Reem Al-Harbi" data-ar="احجزي مع أ. ريم" data-en="Book with Reem">احجزي مع أ. ريم</button>
          </div>
        </article>
      </div>
    </div>
  </section>

  <!-- Gallery -->
  <section class="section section-surface" id="gallery">
    <div class="container-page">
      <div class="section-head reveal">
        <span class="eyebrow" data-ar="معرض لوميير" data-en="Lumière Gallery">معرض لوميير</span>
        <h2 class="section-title" data-ar="لقطات من أجوائنا ونتائج عميلاتنا" data-en="Moments of Calm &amp; Luminous Results">لقطات من أجوائنا ونتائج عميلاتنا</h2>
      </div>
      <div class="gallery-grid">
        <div class="gal-item reveal" data-img="/stock/lumiere/about.webp"><img src="/stock/lumiere/about.webp" alt="Lumière" loading="lazy" decoding="async" /><div class="gal-overlay"><span data-ar="لمسة لوميير الفاخرة" data-en="Lumière Signature Touch">لمسة لوميير الفاخرة</span></div></div>
        <div class="gal-item reveal" data-img="/stock/lumiere/hero.webp"><img src="/stock/lumiere/hero.webp" alt="Lumière" loading="lazy" decoding="async" /><div class="gal-overlay"><span data-ar="لمسة لوميير الفاخرة" data-en="Lumière Signature Touch">لمسة لوميير الفاخرة</span></div></div>
        <div class="gal-item reveal" data-img="/stock/lumiere/appt.webp"><img src="/stock/lumiere/appt.webp" alt="Lumière" loading="lazy" decoding="async" /><div class="gal-overlay"><span data-ar="لمسة لوميير الفاخرة" data-en="Lumière Signature Touch">لمسة لوميير الفاخرة</span></div></div>
        <div class="gal-item reveal" data-img="/stock/lumiere/svc-3.webp"><img src="/stock/lumiere/svc-3.webp" alt="Lumière" loading="lazy" decoding="async" /><div class="gal-overlay"><span data-ar="لمسة لوميير الفاخرة" data-en="Lumière Signature Touch">لمسة لوميير الفاخرة</span></div></div>
        <div class="gal-item reveal" data-img="/stock/lumiere/svc-5.webp"><img src="/stock/lumiere/svc-5.webp" alt="Lumière" loading="lazy" decoding="async" /><div class="gal-overlay"><span data-ar="لمسة لوميير الفاخرة" data-en="Lumière Signature Touch">لمسة لوميير الفاخرة</span></div></div>
        <div class="gal-item reveal" data-img="/stock/lumiere/svc-7.webp"><img src="/stock/lumiere/svc-7.webp" alt="Lumière" loading="lazy" decoding="async" /><div class="gal-overlay"><span data-ar="لمسة لوميير الفاخرة" data-en="Lumière Signature Touch">لمسة لوميير الفاخرة</span></div></div>
      </div>
    </div>
  </section>

  <!-- Reviews -->
  <section class="section" id="reviews">
    <div class="container-page">
      <div class="section-head reveal">
        <span class="eyebrow eyebrow-rose" data-ar="آراء عميلاتنا" data-en="Guest Testimonials">آراء عميلاتنا</span>
        <h2 class="section-title" data-ar="تجارب حقيقية لعميلاتنا السعيدات" data-en="Voices of Trust &amp; Radiance">تجارب حقيقية لعميلاتنا السعيدات</h2>
      </div>
      <div class="reviews-grid">
        <article class="review-card reveal">
          <div class="review-stars">★★★★★</div>
          <p class="review-quote" data-ar="“تجربة رائعة من أول زيارة! الأخصائيات محترفات جداً وشرحوا لي كل شيء بالتفصيل. سويت جلسة هايدرافيشل وبشرتي صارت مشرقة ونضرة. المكان نظيف وراقي والأجواء مريحة جداً.”" data-en="“An amazing experience from the first visit! The specialists explained every detail. My HydraFacial left my skin luminous and fresh.”">“تجربة رائعة من أول زيارة! الأخصائيات محترفات جداً وشرحوا لي كل شيء بالتفصيل. سويت جلسة هايدرافيشل وبشرتي صارت مشرقة ونضرة. المكان نظيف وراقي والأجواء مريحة جداً.”</p>
          <div class="review-author">
            <span class="review-avatar">ه</span>
            <div>
              <strong data-ar="هدى" data-en="Huda">هدى</strong>
              <span data-ar="جلسة هايدرافيشل" data-en="HydraFacial Guest">جلسة هايدرافيشل</span>
            </div>
          </div>
        </article>

        <article class="review-card reveal">
          <div class="review-stars">★★★★★</div>
          <p class="review-quote" data-ar="“أفضل مركز تجميل زرته في الرياض. سويت ليزر عندهم وكانت التجربة ممتازة بدون أي ألم. الفريق متعاون ولطيف والنتائج واضحة من أول جلسة.”" data-en="“The best beauty center in Riyadh. Completely comfortable laser experience with visible results from the very first session.”">“أفضل مركز تجميل زرته في الرياض. سويت ليزر عندهم وكانت التجربة ممتازة بدون أي ألم. الفريق متعاون ولطيف والنتائج واضحة من أول جلسة.”</p>
          <div class="review-author">
            <span class="review-avatar">ل</span>
            <div>
              <strong data-ar="لمياء" data-en="Lamia">لمياء</strong>
              <span data-ar="عميلة ليزر" data-en="Laser Care Guest">عميلة ليزر</span>
            </div>
          </div>
        </article>

        <article class="review-card reveal">
          <div class="review-stars">★★★★★</div>
          <p class="review-quote" data-ar="“حجزت باقة العروس وكانت تجربة استثنائية. الفريق رافقني من البداية وحتى يوم زفافي. بشرتي كانت بأجمل حالاتها يوم العرس. تستاهلون أكثر من خمس نجوم!”" data-en="“Booked the bridal package and it was exceptional. The team cared for my skin every step until my wedding day.”">“حجزت باقة العروس وكانت تجربة استثنائية. الفريق رافقني من البداية وحتى يوم زفافي. بشرتي كانت بأجمل حالاتها يوم العرس. تستاهلون أكثر من خمس نجوم!”</p>
          <div class="review-author">
            <span class="review-avatar">د</span>
            <div>
              <strong data-ar="دانة" data-en="Dana">دانة</strong>
              <span data-ar="باقة العروس" data-en="Bridal Program Guest">باقة العروس</span>
            </div>
          </div>
        </article>
      </div>
    </div>
  </section>

  <!-- Package Builder -->
  <section class="section section-surface" id="builder">
    <div class="container-page">
      <div class="section-head reveal">
        <span class="eyebrow" data-ar="صممي برنامجكِ الخاص" data-en="Curate Your Plan">صممي برنامجكِ الخاص</span>
        <h2 class="section-title" data-ar="صممي باقة العناية المناسبة لكِ" data-en="Build Your Personalized Beauty Package">صممي باقة العناية المناسبة لكِ</h2>
        <p class="section-sub" data-ar="اختاري الجلسات المفضلة وشاهدي التقدير الفوري، ثم احجزي باقتكِ مباشرة." data-en="Select your favorite treatments to preview the live estimate and reserve effortlessly.">اختاري الجلسات المفضلة وشاهدي التقدير الفوري، ثم احجزي باقتكِ مباشرة.</p>
      </div>
      <div class="builder-wrap reveal">
        <div class="builder-list" id="builderList"></div>
        <aside class="builder-summary">
          <h3 data-ar="ملخص باقتكِ المختارة" data-en="Selected Package">ملخص باقتكِ المختارة</h3>
          <div class="summary-items" id="summaryItems"></div>
          <div class="summary-total-row">
            <span style="font-size:13.5px;color:var(--muted)" data-ar="الإجمالي التقديري" data-en="Estimated Total">الإجمالي التقديري</span>
            <span class="summary-total-val" id="summaryTotal">750 <small style="font-size:15px">ر.س</small></span>
          </div>
          <p class="summary-note" data-ar="يشمل استشارة أولية لتحليل البشرة وتخصيص الجلسات." data-en="Includes initial skin consultation &amp; tailored protocol.">يشمل استشارة أولية لتحليل البشرة وتخصيص الجلسات.</p>
          <button type="button" class="btn-primary" style="width:100%" id="bookPackageBtn" data-ar="احجزي هذه الباقة الآن" data-en="Book This Package">احجزي هذه الباقة الآن</button>
        </aside>
      </div>
    </div>
  </section>

  <!-- Instant Booking -->
  <section class="section" id="contact">
    <div class="container-page">
      <div class="booking-shell reveal">
        <div class="booking-visual">
          <img src="/stock/lumiere/appt.webp" alt="${brandEn}" loading="lazy" decoding="async" />
          <div class="booking-visual-info">
            <span class="eyebrow" style="align-self:flex-start" data-ar="حجز الموعد الفوري" data-en="Instant Booking">حجز الموعد الفوري</span>
            <h3 data-ar="احجزي موعدكِ في دقيقة واحدة" data-en="Reserve Your Visit in One Minute">احجزي موعدكِ في دقيقة واحدة</h3>
            <p data-ar="طريق الأمير محمد بن سلمان، حي الملقا، الرياض 13524 · السبت - الخميس: 10:00 ص - 10:00 م" data-en="Prince Mohammed bin Salman Rd, Al Malqa, Riyadh · Sat - Thu: 10:00 AM - 10:00 PM">طريق الأمير محمد بن سلمان، حي الملقا، الرياض 13524 · السبت - الخميس: 10:00 ص - 10:00 م</p>
          </div>
        </div>

        <div class="booking-form-wrap">
          <form id="bookingForm" class="form-grid">
            <div class="form-field full">
              <label for="bName" data-ar="الاسم الكريم" data-en="Full Name">الاسم الكريم</label>
              <input id="bName" type="text" required placeholder="مثال: سارة العتيبي" data-ph-ar="مثال: سارة العتيبي" data-ph-en="e.g. Sara Al-Otaibi" />
            </div>
            <div class="form-field">
              <label for="bPhone" data-ar="رقم الجوال" data-en="Phone Number">رقم الجوال</label>
              <input id="bPhone" type="tel" required dir="ltr" placeholder="+966 5X XXX XXXX" />
            </div>
            <div class="form-field">
              <label for="bDate" data-ar="الموعد المفضل" data-en="Preferred Date">الموعد المفضل</label>
              <input id="bDate" type="date" required />
            </div>
            <div class="form-field full">
              <label for="bService" data-ar="الخدمة أو الباقة المطلوبة" data-en="Selected Service or Package">الخدمة أو الباقة المطلوبة</label>
              <input id="bService" type="text" required value="عناية بالبشرة المتقدمة" />
            </div>
            <div class="form-field full">
              <label for="bExpert" data-ar="الأخصائية المفضلة (اختياري)" data-en="Preferred Specialist (Optional)">الأخصائية المفضلة (اختياري)</label>
              <select id="bExpert">
                <option value="" data-ar="أي أخصائية متاحة" data-en="Any available specialist">أي أخصائية متاحة</option>
                <option value="د. سارة الخالدي | Dr. Sarah Al-Khalidi" data-ar="د. سارة الخالدي — طب الجلدية والتجميل" data-en="Dr. Sarah Al-Khalidi — Dermatology">د. سارة الخالدي — طب الجلدية والتجميل</option>
                <option value="أ. نورة العتيبي | Noura Al-Otaibi" data-ar="أ. نورة العتيبي — عناية بالبشرة" data-en="Noura Al-Otaibi — Skincare">أ. نورة العتيبي — عناية بالبشرة</option>
                <option value="أ. ريم الحربي | Reem Al-Harbi" data-ar="أ. ريم الحربي — ليزر وتجميل" data-en="Reem Al-Harbi — Laser &amp; Aesthetics">أ. ريم الحربي — ليزر وتجميل</option>
              </select>
            </div>
            <div class="form-field full" style="margin-top:6px">
              <button type="submit" class="btn-primary" style="width:100%" data-ar="تأكيد وحجز الموعد الآن" data-en="Confirm Appointment Request">تأكيد وحجز الموعد الآن</button>
            </div>
          </form>

          <div class="booking-confirm" id="bookingConfirm">
            <div style="font-size:32px;color:var(--primary)">✦</div>
            <h4 data-ar="تم استلام طلب حجزكِ بنجاح" data-en="Your Request Has Been Received">تم استلام طلب حجزكِ بنجاح</h4>
            <p id="confirmSummary" style="font-size:14px;color:var(--text)"></p>
            <div class="booking-ref" id="confirmRef">LMR-2026</div>
            <button type="button" class="btn-ghost" id="newBookingBtn" style="align-self:center;margin-top:6px" data-ar="تعديل أو حجز موعد آخر" data-en="New Request">تعديل أو حجز موعد آخر</button>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Footer -->
  <footer class="site-footer">
    <div class="container-page">
      <div class="footer-grid">
        <div>
          <a href="#top" class="brand-link" style="margin-bottom:14px">
            <span class="brand-mark">L</span>
            <span class="brand-text" data-ar="${brandAr}" data-en="${brandEn}">${brandAr}</span>
          </a>
          <p style="font-size:14px;color:var(--muted);max-width:340px;line-height:1.8" data-ar="جمالك في أيدٍ خبيرة — مركز متخصص في الجمال والعناية بالبشرة بأحدث التقنيات العالمية في حي الملقا بالرياض." data-en="Your Beauty in Expert Hands — a serene luxury skincare and aesthetic sanctuary in Al Malqa, Riyadh.">جمالك في أيدٍ خبيرة — مركز متخصص في الجمال والعناية بالبشرة بأحدث التقنيات العالمية في حي الملقا بالرياض.</p>
        </div>

        <div>
          <div class="footer-title" data-ar="روابط سريعة" data-en="Quick Links">روابط سريعة</div>
          <ul class="footer-links">
            <li><a href="#about" data-ar="من نحن" data-en="About">من نحن</a></li>
            <li><a href="#services" data-ar="الخدمات والأسعار" data-en="Services &amp; Pricing">الخدمات والأسعار</a></li>
            <li><a href="#doctors" data-ar="فريقنا المتخصص" data-en="Our Team">فريقنا المتخصص</a></li>
            <li><a href="#gallery" data-ar="المعرض" data-en="Gallery">المعرض</a></li>
            <li><a href="#reviews" data-ar="آراء العميلات" data-en="Reviews">آراء العميلات</a></li>
          </ul>
        </div>

        <div>
          <div class="footer-title" data-ar="التواصل والساعات" data-en="Contact &amp; Hours">التواصل والساعات</div>
          <ul class="footer-links">
            <li><a href="tel:${telHref}" dir="ltr" style="display:inline-block">${phone}</a></li>
            <li data-ar="طريق الأمير محمد بن سلمان، حي الملقا، الرياض" data-en="Prince Mohammed bin Salman Rd, Al Malqa, Riyadh">طريق الأمير محمد بن سلمان، حي الملقا، الرياض</li>
            <li data-ar="السبت - الخميس · 10:00 ص - 10:00 م" data-en="Sat - Thu · 10:00 AM - 10:00 PM">السبت - الخميس · 10:00 ص - 10:00 م</li>
          </ul>
        </div>
      </div>

      <div class="footer-bottom">
        <div>© 2026 <span data-ar="${brandAr}" data-en="${brandEn}">${brandAr}</span>. <span data-ar="جميع الحقوق محفوظة." data-en="All rights reserved.">جميع الحقوق محفوظة.</span></div>
        <div class="footer-tagline-cap">LUMIÈRE IVORY &amp; GOLD SANCTUARY</div>
        <div class="sitepilot-credit">Powered by <b>SitePilot</b></div>
      </div>
    </div>
  </footer>

  <!-- Service Modal -->
  <div class="modal-backdrop" id="svcModal">
    <div class="modal-card">
      <button type="button" class="modal-close" id="svcModalClose" aria-label="Close">×</button>
      <img class="modal-img" id="svcModalImg" src="/stock/lumiere/hero.webp" alt="" />
      <div class="modal-body">
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <span class="eyebrow" id="svcModalDur"></span>
          <span class="eyebrow eyebrow-rose" id="svcModalPrice"></span>
        </div>
        <h3 class="font-heading" style="font-size:24px" id="svcModalTitle"></h3>
        <p style="font-size:14.5px;color:var(--muted);line-height:1.85" id="svcModalDesc"></p>
        <ul class="service-benefits" id="svcModalBenefits"></ul>
        <button type="button" class="btn-primary" id="svcModalBook" data-ar="احجزي هذه الجلسة الآن" data-en="Book This Session">احجزي هذه الجلسة الآن</button>
      </div>
    </div>
  </div>

  <!-- Lightbox -->
  <div class="modal-backdrop" id="lightbox">
    <button type="button" class="modal-close" id="lightboxClose" aria-label="Close">×</button>
    <img class="lightbox-img" id="lightboxImg" src="/stock/lumiere/hero.webp" alt="" />
  </div>

<script>
(function(){
  const SERVICES = [
    { id:'facial', img:'/stock/lumiere/hero.webp', nameAr:'عناية بالبشرة المتقدمة', nameEn:'Advanced Facial Treatments', descAr:'هايدرافيشل وتقشير كيميائي بتقنيات عالمية لبشرة مشرقة', descEn:'HydraFacial and chemical peels for radiant skin', durAr:'60 دقيقة', durEn:'60 min', priceAr:'من 450 ر.س', priceEn:'From 450 SAR', priceNum:450, bAr:['تحليل شامل لنوع البشرة','تنظيف عميق وتقشير لطيف','ترطيب مكثف بتقنية HydraFacial'], bEn:['Complete skin type analysis','Deep cleanse & gentle peel','Intensive HydraFacial hydration'] },
    { id:'laser', img:'/stock/lumiere/svc-2.webp', nameAr:'إزالة الشعر بالليزر', nameEn:'Laser Hair Removal', descAr:'تقنية ليزر آمنة ومعتمدة لنعومة دائمة بدون ألم', descEn:'Safe certified cooling laser for lasting smoothness', durAr:'30–60 دقيقة', durEn:'30–60 min', priceAr:'من 300 ر.س', priceEn:'From 300 SAR', priceNum:300, bAr:['مناسب لجميع أنواع البشرة','تقنية تبريد مدمجة لراحتك','نتائج واضحة من الجلسة الأولى'], bEn:['Safe for all skin tones','Built-in cooling comfort','Visible results from session one'] },
    { id:'contour', img:'/stock/lumiere/svc-3.webp', nameAr:'نحت الجسم', nameEn:'Body Contouring', descAr:'تقنيات غير جراحية لنحت وشد الجسم بنتائج طبيعية', descEn:'Non-surgical sculpting & tightening with natural results', durAr:'45–90 دقيقة', durEn:'45–90 min', priceAr:'من 1,500 ر.س', priceEn:'From 1,500 SAR', priceNum:1500, bAr:['بدون جراحة أو فترة تعافي','خطة مخصصة لأهدافك','نتائج تظهر خلال أسابيع'], bEn:['No surgery or downtime','Personalized goals plan','Visible toning in weeks'] },
    { id:'fillers', img:'/stock/lumiere/svc-4.webp', nameAr:'فيلر وبوتكس', nameEn:'Fillers & Injectables', descAr:'نفخ الشفاه وحقن البوتكس بأيدٍ طبية متخصصة', descEn:'Natural injectables performed by medical specialists', durAr:'20–40 دقيقة', durEn:'20–40 min', priceAr:'من 1,200 ر.س', priceEn:'From 1,200 SAR', priceNum:1200, bAr:['مواد أصلية معتمدة عالمياً','استشارة تفصيلية قبل الحقن','نتائج طبيعية تعزز ملامحك'], bEn:['Certified global materials','Detailed pre-visit consult','Balanced natural enhancement'] },
    { id:'rejuv', img:'/stock/lumiere/svc-5.webp', nameAr:'تجديد البشرة', nameEn:'Skin Rejuvenation', descAr:'ميكرونيدلنق وبلازما لتجديد وإشراقة البشرة', descEn:'Microneedling & PRP for collagen renewal & glow', durAr:'45–60 دقيقة', durEn:'45–60 min', priceAr:'من 800 ر.س', priceEn:'From 800 SAR', priceNum:800, bAr:['تحفيز إنتاج الكولاجين','تقليل الخطوط الدقيقة','إشراقة طبيعية ومرونة'], bEn:['Boosts natural collagen','Softens fine lines','Luminous firmness'] },
    { id:'bridal', img:'/stock/lumiere/appt.webp', nameAr:'باقات العروس', nameEn:'Bridal Beauty Packages', descAr:'باقات شاملة للعناية بالعروس من التخطيط حتى يوم الزفاف', descEn:'Complete bridal skin & glow program to wedding day', durAr:'3–6 أشهر', durEn:'3–6 months', priceAr:'من 5,000 ر.س', priceEn:'From 5,000 SAR', priceNum:5000, bAr:['خطة شخصية تبدأ قبل أشهر','جلسات عناية وعلاج متكاملة','جلسة مكياج تجريبية مجانية'], bEn:['Custom pre-wedding plan','Full treatment sessions','Complimentary makeup trial'] },
    { id:'nails', img:'/stock/lumiere/svc-7.webp', nameAr:'العناية بالأظافر', nameEn:'Nail Art & Manicure', descAr:'مانيكير وباديكير فاخر مع تصاميم أظافر إبداعية', descEn:'Luxury manicure, pedicure & creative nail art', durAr:'45–90 دقيقة', durEn:'45–90 min', priceAr:'من 150 ر.س', priceEn:'From 150 SAR', priceNum:150, bAr:['منتجات عالمية فاخرة','تصاميم كلاسيكية وإبداعية','عناية كاملة باليدين والقدمين'], bEn:['Premium global polishes','Classic & modern nail art','Complete hand & foot spa'] },
    { id:'spa', img:'/stock/lumiere/svc-3.webp', nameAr:'مساج واسترخاء', nameEn:'Relaxation Massage & Spa', descAr:'جلسات مساج وسبا لتجديد الطاقة والاسترخاء العميق', descEn:'Serene aromatherapy massage & deep body renewal', durAr:'60–90 دقيقة', durEn:'60–90 min', priceAr:'من 350 ر.س', priceEn:'From 350 SAR', priceNum:350, bAr:['أنواع متعددة من المساج','زيوت عطرية طبيعية فاخرة','أجواء هادئة ومريحة'], bEn:['Multiple massage modalities','Organic essential oils','Quiet serene suites'] }
  ];

  let lang = 'ar';
  let selectedPkg = new Set(['facial', 'laser']);
  let activeModalService = null;

  function renderServices(){
    const grid = document.getElementById('servicesGrid');
    grid.innerHTML = SERVICES.map(s => {
      const name = lang === 'ar' ? s.nameAr : s.nameEn;
      const desc = lang === 'ar' ? s.descAr : s.descEn;
      const dur = lang === 'ar' ? s.durAr : s.durEn;
      const price = lang === 'ar' ? s.priceAr : s.priceEn;
      const bens = lang === 'ar' ? s.bAr : s.bEn;
      return \`<article class="service-card reveal in">
        <div class="service-img-box">
          <img src="\${s.img}" alt="\${name}" />
          <div class="service-badges">
            <span class="svc-dur">\${dur}</span>
            <span class="svc-price">\${price}</span>
          </div>
        </div>
        <div class="service-body">
          <h3 class="service-title">\${name}</h3>
          <p class="service-desc">\${desc}</p>
          <ul class="service-benefits">
            \${bens.map(b => \`<li><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><polyline points="20 6 9 17 4 12"/></svg><span>\${b}</span></li>\`).join('')}
          </ul>
          <div class="service-actions">
            <button type="button" class="btn-primary" data-book-svc="\${name}">\${lang === 'ar' ? 'احجزي الآن' : 'Book'}</button>
            <button type="button" class="service-details-btn" data-detail-svc="\${s.id}">\${lang === 'ar' ? 'التفاصيل' : 'Details'}</button>
          </div>
        </div>
      </article>\`;
    }).join('');
  }

  function renderBuilder(){
    const list = document.getElementById('builderList');
    const summary = document.getElementById('summaryItems');
    const totalEl = document.getElementById('summaryTotal');
    const cur = lang === 'ar' ? 'ر.س' : 'SAR';

    list.innerHTML = SERVICES.slice(0, 6).map(o => {
      const sel = selectedPkg.has(o.id);
      return \`<button type="button" class="builder-opt \${sel ? 'selected' : ''}" data-opt-id="\${o.id}">
        <div class="builder-opt-top">
          <strong>\${lang === 'ar' ? o.nameAr : o.nameEn}</strong>
          <span class="builder-check">✓</span>
        </div>
        <div class="builder-opt-meta">
          <span>\${lang === 'ar' ? o.durAr : o.durEn}</span>
          <span class="builder-opt-price">\${o.priceNum.toLocaleString()} \${cur}</span>
        </div>
      </button>\`;
    }).join('');

    let total = 0;
    const chosen = SERVICES.slice(0, 6).filter(o => selectedPkg.has(o.id));
    if (chosen.length === 0) {
      summary.innerHTML = \`<span>\${lang === 'ar' ? 'اختاري خدمة واحدة على الأقل.' : 'Select at least one treatment.'}</span>\`;
    } else {
      summary.innerHTML = chosen.map(o => {
        total += o.priceNum;
        return \`<div class="summary-line"><span>\${lang === 'ar' ? o.nameAr : o.nameEn}</span><strong style="color:var(--primary-deep)">\${o.priceNum.toLocaleString()} \${cur}</strong></div>\`;
      }).join('');
    }
    totalEl.innerHTML = \`\${total.toLocaleString()} <small style="font-size:15px">\${cur}</small>\`;
  }

  function applyLang(next){
    lang = next;
    document.documentElement.lang = next;
    document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
    document.getElementById('langToggle').innerHTML = \`<span>\${next === 'ar' ? 'EN' : 'AR'}</span>\`;
    document.querySelectorAll('[data-ar][data-en]').forEach(el => {
      el.innerHTML = el.getAttribute(next === 'ar' ? 'data-ar' : 'data-en');
    });
    document.querySelectorAll('[data-ph-ar][data-ph-en]').forEach(el => {
      el.setAttribute('placeholder', el.getAttribute(next === 'ar' ? 'data-ph-ar' : 'data-ph-en'));
    });
    renderServices();
    renderBuilder();
  }

  document.getElementById('langToggle').addEventListener('click', () => applyLang(lang === 'ar' ? 'en' : 'ar'));
  const menuBtn = document.getElementById('menuBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');
  menuBtn.addEventListener('click', () => mobileDrawer.classList.toggle('open'));
  mobileDrawer.querySelectorAll('a').forEach(a => a.addEventListener('click', () => mobileDrawer.classList.remove('open')));

  const header = document.getElementById('siteHeader');
  window.addEventListener('scroll', () => header.classList.toggle('scrolled', window.scrollY > 36), { passive: true });

  document.addEventListener('click', (e) => {
    const bookSvc = e.target.closest('[data-book-svc]');
    if (bookSvc) {
      document.getElementById('bService').value = bookSvc.getAttribute('data-book-svc');
      document.getElementById('contact').scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const detailBtn = e.target.closest('[data-detail-svc]');
    if (detailBtn) {
      const s = SERVICES.find(x => x.id === detailBtn.getAttribute('data-detail-svc'));
      if (s) {
        activeModalService = s;
        document.getElementById('svcModalImg').src = s.img;
        document.getElementById('svcModalDur').textContent = lang === 'ar' ? s.durAr : s.durEn;
        document.getElementById('svcModalPrice').textContent = lang === 'ar' ? s.priceAr : s.priceEn;
        document.getElementById('svcModalTitle').textContent = lang === 'ar' ? s.nameAr : s.nameEn;
        document.getElementById('svcModalDesc').textContent = lang === 'ar' ? s.descAr : s.descEn;
        const bens = lang === 'ar' ? s.bAr : s.bEn;
        document.getElementById('svcModalBenefits').innerHTML = bens.map(b => \`<li><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><polyline points="20 6 9 17 4 12"/></svg><span>\${b}</span></li>\`).join('');
        document.getElementById('svcModal').classList.add('open');
      }
      return;
    }
    const expertBtn = e.target.closest('[data-book-expert]');
    if (expertBtn) {
      document.getElementById('bExpert').value = expertBtn.getAttribute('data-book-expert');
      document.getElementById('contact').scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const optBtn = e.target.closest('[data-opt-id]');
    if (optBtn) {
      const id = optBtn.getAttribute('data-opt-id');
      if (selectedPkg.has(id)) selectedPkg.delete(id); else selectedPkg.add(id);
      renderBuilder();
      return;
    }
    const galItem = e.target.closest('.gal-item');
    if (galItem) {
      document.getElementById('lightboxImg').src = galItem.getAttribute('data-img');
      document.getElementById('lightbox').classList.add('open');
    }
  });

  document.getElementById('bookPackageBtn').addEventListener('click', () => {
    const chosen = SERVICES.slice(0, 6).filter(o => selectedPkg.has(o.id));
    if (chosen.length === 0) return;
    const sum = chosen.reduce((a, b) => a + b.priceNum, 0);
    document.getElementById('bService').value = chosen.map(o => lang === 'ar' ? o.nameAr : o.nameEn).join(' + ') + (lang === 'ar' ? \` (\${sum.toLocaleString()} ر.س)\` : \` (\${sum.toLocaleString()} SAR)\`);
    document.getElementById('contact').scrollIntoView({ behavior: 'smooth' });
  });

  document.getElementById('svcModalClose').addEventListener('click', () => document.getElementById('svcModal').classList.remove('open'));
  document.getElementById('svcModal').addEventListener('click', (e) => { if (e.target.id === 'svcModal') e.currentTarget.classList.remove('open'); });
  document.getElementById('svcModalBook').addEventListener('click', () => {
    if (activeModalService) document.getElementById('bService').value = lang === 'ar' ? activeModalService.nameAr : activeModalService.nameEn;
    document.getElementById('svcModal').classList.remove('open');
    document.getElementById('contact').scrollIntoView({ behavior: 'smooth' });
  });
  document.getElementById('lightboxClose').addEventListener('click', () => document.getElementById('lightbox').classList.remove('open'));
  document.getElementById('lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox') e.currentTarget.classList.remove('open'); });

  document.getElementById('bDate').value = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  document.getElementById('bookingForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('bName').value.trim();
    const svc = document.getElementById('bService').value.trim();
    const date = document.getElementById('bDate').value;
    const expert = document.getElementById('bExpert').value;
    document.getElementById('confirmRef').textContent = 'LMR-' + Math.floor(1000 + Math.random() * 9000);
    document.getElementById('confirmSummary').textContent = lang === 'ar'
      ? \`شكراً لكِ يا \${name}. تم تسجيل طلبكِ لـ (\${svc})\${expert ? ' مع ' + expert.split(' | ')[0] : ''} بتاريخ \${date}.\`
      : \`Thank you, \${name}. Your request for (\${svc})\${expert ? ' with ' + expert.split(' | ')[1] : ''} on \${date} is confirmed.\`;
    document.getElementById('bookingForm').style.display = 'none';
    document.getElementById('bookingConfirm').classList.add('show');
  });
  document.getElementById('newBookingBtn').addEventListener('click', () => {
    document.getElementById('bookingConfirm').classList.remove('show');
    document.getElementById('bookingForm').style.display = 'grid';
  });

  const obs = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        en.target.classList.add('in');
        en.target.querySelectorAll('[data-count]').forEach(el => {
          if (el.dataset.done) return;
          el.dataset.done = '1';
          const target = Number(el.dataset.count);
          const suffix = el.dataset.suffix || '';
          const start = performance.now();
          const tick = (now) => {
            const p = Math.min(1, (now - start) / 900);
            el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))).toLocaleString() + suffix;
            if (p < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        });
      }
    });
  }, { threshold: 0.14 });
  document.querySelectorAll('.reveal').forEach(el => obs.observe(el));

  renderServices();
  renderBuilder();
})();
</script>
<!-- lumiere-beauty-replica-v1 -->
</body>
</html>`;
}
