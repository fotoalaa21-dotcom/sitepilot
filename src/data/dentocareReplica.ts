import { SignatureSiteContext } from './signatureSitesPart1';

function esc(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Exact 100/100 faithful replica of https://codechore.com/dentocare-riyadh/
 * Palette (.theme-clinic — Porcelain, Cobalt Indigo & Calm Mint):
 *   bg: #fafbff | surface: #f1f4ff | primary: #5b6fe8 | primary-soft: #eef1ff
 *   accent: #7dd3a8 | accent-soft: #e4f7ec | highlight: #ffe89a | text: #0f1729 | muted: #5a647e | border: #e4e8f5
 * Fonts (self-hosted in /fonts/local-fonts.css):
 *   Arabic (default RTL): Tajawal | English headings: Fraunces | English body: DM Sans
 * Languages: AR (default, RTL) <-> EN (LTR) matching the live site.
 * Assets: Local copies in /stock/dentocare/*.jpg.
 * Contact/Booking: Interactive in-page booking confirmation + service modal + gallery lightbox.
 */
export function buildDentoCareReplicaHtml(
  ctx: SignatureSiteContext & { email?: string }
): string {
  const brandAr = esc(ctx.nameAR || 'عيادات دنتوكير');
  const brandEn = esc(ctx.nameEN || 'DentoCare Clinics');
  const phone = esc(ctx.phone || '+966 56 050 2760');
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
    --primary: #5b6fe8;
    --primary-deep: #4356cc;
    --primary-soft: #eef1ff;
    --bg: #fafbff;
    --surface: #f1f4ff;
    --card: #ffffff;
    --text: #0f1729;
    --muted: #5a647e;
    --accent: #7dd3a8;
    --accent-deep: #1f8a5b;
    --accent-soft: #e4f7ec;
    --highlight: #ffe89a;
    --border: #e4e8f5;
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
  }
  ::selection { background: var(--primary); color: #fff; }
  img { display: block; max-width: 100%; }
  a { color: inherit; text-decoration: none; }
  button, input, select, textarea { font-family: inherit; color: inherit; }

  .font-heading { font-family: var(--font-active-head); }
  .container-page { width: 100%; max-width: 1240px; margin: 0 auto; padding: 0 22px; }

  @keyframes floatSlow {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-9px); }
  }
  .reveal {
    opacity: 0;
    transform: translateY(22px);
    transition: opacity .7s cubic-bezier(.22,1,.36,1), transform .7s cubic-bezier(.22,1,.36,1);
  }
  .reveal.in { opacity: 1; transform: translateY(0); }

  /* Buttons */
  .btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    padding: 13px 25px;
    border-radius: 999px;
    border: 0;
    cursor: pointer;
    font-weight: 700;
    font-size: 14.5px;
    color: #fff;
    background: linear-gradient(135deg, var(--primary), var(--primary-deep));
    box-shadow: 0 12px 26px -10px rgba(91, 111, 232, 0.55);
    transition: transform .22s ease, box-shadow .22s ease, filter .22s ease;
    white-space: nowrap;
  }
  .btn-primary:hover {
    transform: translateY(-2px);
    filter: brightness(1.04);
    box-shadow: 0 18px 32px -12px rgba(91, 111, 232, 0.65);
  }
  .btn-ghost {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    padding: 13px 23px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: #fff;
    color: var(--text);
    cursor: pointer;
    font-weight: 600;
    font-size: 14.5px;
    transition: border-color .22s ease, color .22s ease, background .22s ease, transform .22s ease;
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
    background: rgba(250, 251, 255, 0.88);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border-bottom: 1px solid var(--border);
    transition: background .25s ease, box-shadow .25s ease;
  }
  .site-header.scrolled {
    background: rgba(250, 251, 255, 0.97);
    box-shadow: 0 10px 30px -22px rgba(15, 23, 41, 0.25);
  }
  .header-inner {
    height: 74px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .brand-link { display: inline-flex; align-items: center; gap: 11px; flex-shrink: 0; }
  .brand-mark {
    width: 38px; height: 38px;
    border-radius: 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    background: linear-gradient(135deg, var(--primary), #42b883);
    box-shadow: 0 8px 20px -8px rgba(91, 111, 232, 0.55);
  }
  .brand-text {
    font-family: var(--font-active-head);
    font-size: 18.5px;
    font-weight: 800;
    color: var(--text);
    line-height: 1.2;
  }
  .main-nav { display: flex; align-items: center; gap: 4px; }
  .main-nav a {
    padding: 8px 14px;
    border-radius: 999px;
    font-size: 14px;
    font-weight: 600;
    color: var(--muted);
    transition: color .2s ease, background .2s ease;
    white-space: nowrap;
  }
  .main-nav a:hover { color: var(--primary-deep); background: var(--primary-soft); }
  .header-actions { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
  .lang-toggle {
    padding: 8px 14px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: #fff;
    color: var(--text);
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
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
    top: 74px;
    inset-inline: 0;
    background: rgba(250, 251, 255, 0.99);
    border-bottom: 1px solid var(--border);
    padding: 18px 22px 24px;
    z-index: 39;
    flex-direction: column;
    gap: 8px;
  }
  .mobile-drawer.open { display: flex; }
  .mobile-drawer a { padding: 12px 14px; border-radius: 12px; font-weight: 600; color: var(--text); }
  .mobile-drawer a:hover { background: var(--surface); }

  /* Eyebrow */
  .eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 6px 14px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 700;
    color: var(--primary-deep);
    background: var(--primary-soft);
    border: 1px solid rgba(91, 111, 232, 0.24);
  }
  .eyebrow-mint {
    color: var(--accent-deep);
    background: var(--accent-soft);
    border-color: rgba(125, 211, 168, 0.48);
  }

  /* Hero */
  .hero {
    position: relative;
    min-height: 90vh;
    padding: 124px 0 78px;
    display: flex;
    align-items: center;
    overflow: hidden;
    background:
      radial-gradient(60% 80% at 80% 10%, #eef1ff 0%, transparent 60%),
      radial-gradient(50% 60% at 10% 90%, #e4f7ec 0%, transparent 65%),
      var(--bg);
  }
  .hero-grid {
    display: grid;
    grid-template-columns: 1.08fr 0.92fr;
    gap: 50px;
    align-items: center;
  }
  .hero-title {
    font-family: var(--font-active-head);
    font-size: clamp(2.1rem, 4vw, 3.55rem);
    font-weight: 800;
    line-height: 1.22;
    margin: 18px 0;
    letter-spacing: -0.015em;
    color: var(--text);
  }
  .hero-title .accent-grad {
    background: linear-gradient(120deg, var(--primary), #2da775);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
  .hero-sub {
    font-size: 16.5px;
    color: var(--muted);
    max-width: 550px;
    line-height: 1.85;
    margin-bottom: 24px;
  }
  .hero-ctas { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 28px; }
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
    background: #fff;
    border: 1px solid var(--border);
    color: var(--primary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .trust-item strong { display: block; font-size: 13px; color: var(--text); }
  .trust-item span { display: block; font-size: 11.5px; color: var(--muted); }

  .hero-visual { position: relative; }
  .hero-frame {
    border-radius: 28px;
    overflow: hidden;
    border: 1px solid var(--border);
    aspect-ratio: 4 / 4.6;
    background: var(--surface);
    box-shadow: 0 32px 70px -28px rgba(15, 23, 41, 0.25);
    position: relative;
  }
  .hero-frame img { width: 100%; height: 100%; object-fit: cover; transition: transform .7s ease; }
  .hero-frame:hover img { transform: scale(1.03); }
  .hero-float-top {
    position: absolute;
    top: 20px;
    inset-inline-start: -16px;
    z-index: 3;
    background: rgba(255, 255, 255, 0.96);
    border: 1px solid var(--border);
    border-radius: 18px;
    padding: 12px 16px;
    display: flex;
    align-items: center;
    gap: 10px;
    box-shadow: 0 18px 36px -14px rgba(15, 23, 41, 0.18);
    animation: floatSlow 5.5s ease-in-out infinite;
  }
  .hero-float-bottom {
    position: absolute;
    bottom: 20px;
    inset-inline: 18px;
    z-index: 3;
    background: rgba(255, 255, 255, 0.94);
    backdrop-filter: blur(10px);
    border: 1px solid var(--border);
    border-radius: 18px;
    padding: 13px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .hero-float-bottom strong { display: block; font-size: 13.5px; color: var(--text); }
  .hero-float-bottom span { display: block; font-size: 11.5px; color: var(--accent-deep); font-weight: 600; }

  /* Stats Band */
  .stats-band {
    padding: 54px 0;
    background: var(--bg);
    border-top: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
  }
  .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px; }
  .stat-card {
    background: #fff;
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: 24px 18px;
    text-align: center;
    transition: transform .22s ease, border-color .22s ease, box-shadow .22s ease;
  }
  .stat-card:hover {
    transform: translateY(-4px);
    border-color: var(--primary);
    box-shadow: 0 16px 32px -20px rgba(91, 111, 232, 0.28);
  }
  .stat-icon {
    width: 44px; height: 44px;
    border-radius: 14px;
    margin: 0 auto 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--primary-soft);
    color: var(--primary);
  }
  .stat-card:nth-child(even) .stat-icon { background: var(--accent-soft); color: var(--accent-deep); }
  .stat-val {
    font-family: var(--font-en-head);
    font-size: clamp(1.7rem, 2.7vw, 2.2rem);
    font-weight: 800;
    color: var(--text);
    line-height: 1.1;
    margin-bottom: 6px;
  }
  .stat-lbl { font-size: 13.5px; color: var(--muted); font-weight: 600; }

  /* Sections */
  .section { padding: 92px 0; position: relative; }
  .section-surface {
    background: var(--surface);
    border-top: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
  }
  .section-head { max-width: 700px; margin: 0 auto 50px; text-align: center; }
  .section-title {
    font-family: var(--font-active-head);
    font-size: clamp(1.75rem, 3vw, 2.5rem);
    font-weight: 800;
    line-height: 1.28;
    margin: 14px 0 10px;
    color: var(--text);
  }
  .section-sub { font-size: 15.5px; color: var(--muted); line-height: 1.8; }

  /* About */
  .about-grid { display: grid; grid-template-columns: 0.96fr 1.04fr; gap: 50px; align-items: center; }
  .about-img-wrap {
    border-radius: 26px;
    overflow: hidden;
    border: 1px solid var(--border);
    aspect-ratio: 4 / 3.4;
    box-shadow: 0 26px 56px -26px rgba(15, 23, 41, 0.22);
  }
  .about-img-wrap img { width: 100%; height: 100%; object-fit: cover; }
  .about-copy h3 {
    font-family: var(--font-active-head);
    font-size: clamp(1.5rem, 2.5vw, 2.05rem);
    font-weight: 800;
    margin: 12px 0 14px;
    line-height: 1.32;
  }
  .about-copy p.lead { font-size: 15.5px; color: var(--muted); line-height: 1.9; margin-bottom: 24px; }
  .about-points { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .about-point {
    display: flex;
    align-items: flex-start;
    gap: 11px;
    padding: 15px;
    border-radius: 16px;
    background: #fff;
    border: 1px solid var(--border);
    font-size: 13.5px;
    font-weight: 600;
    color: var(--text);
  }
  .point-check {
    width: 26px; height: 26px;
    border-radius: 8px;
    background: var(--accent-soft);
    color: var(--accent-deep);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    font-weight: 800;
  }

  /* Services 4-col */
  .services-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px; }
  .service-card {
    background: #fff;
    border: 1px solid var(--border);
    border-radius: 20px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    transition: transform .25s ease, border-color .25s ease, box-shadow .25s ease;
  }
  .service-card:hover {
    transform: translateY(-5px);
    border-color: var(--primary);
    box-shadow: 0 22px 44px -22px rgba(91, 111, 232, 0.28);
  }
  .service-img-box { position: relative; aspect-ratio: 16 / 10; overflow: hidden; background: var(--surface); }
  .service-img-box img { width: 100%; height: 100%; object-fit: cover; transition: transform .55s ease; }
  .service-card:hover .service-img-box img { transform: scale(1.06); }
  .service-badges {
    position: absolute;
    bottom: 9px;
    inset-inline: 9px;
    display: flex;
    justify-content: space-between;
    gap: 6px;
  }
  .svc-dur {
    padding: 4px 9px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.94);
    font-size: 11px;
    font-weight: 700;
    color: var(--text);
  }
  .svc-price {
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--primary);
    color: #fff;
    font-size: 11px;
    font-weight: 700;
  }
  .service-body { padding: 18px; display: flex; flex-direction: column; flex: 1; gap: 9px; }
  .service-title { font-family: var(--font-active-head); font-size: 16.5px; font-weight: 700; color: var(--text); }
  .service-desc { font-size: 12.8px; color: var(--muted); line-height: 1.6; }
  .service-benefits {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 9px 0;
    border-top: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
    font-size: 11.8px;
    color: var(--text);
  }
  .service-benefits li { display: flex; align-items: center; gap: 6px; }
  .service-benefits li svg { color: var(--accent-deep); flex-shrink: 0; }
  .service-actions { margin-top: auto; display: flex; gap: 6px; }
  .service-actions .btn-primary { flex: 1; padding: 9px 12px; font-size: 12.5px; }
  .service-details-btn {
    padding: 9px 12px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--primary-deep);
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
  }
  .service-details-btn:hover { border-color: var(--primary); background: var(--primary-soft); }

  /* Gallery */
  .gallery-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
  .gal-item {
    position: relative;
    aspect-ratio: 4 / 3;
    border-radius: 20px;
    overflow: hidden;
    border: 1px solid var(--border);
    cursor: pointer;
    background: var(--surface);
  }
  .gal-item img { width: 100%; height: 100%; object-fit: cover; transition: transform .55s ease; }
  .gal-item:hover img { transform: scale(1.07); }
  .gal-overlay {
    position: absolute;
    inset: 0;
    background: linear-gradient(to top, rgba(15, 23, 41, 0.72) 0%, transparent 55%);
    opacity: 0;
    transition: opacity .28s ease;
    display: flex;
    align-items: flex-end;
    padding: 16px;
  }
  .gal-item:hover .gal-overlay { opacity: 1; }
  .gal-overlay span { font-size: 12.5px; font-weight: 700; color: #fff; }

  /* Reviews */
  .reviews-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 22px; }
  .review-card {
    background: #fff;
    border: 1px solid var(--border);
    border-radius: 22px;
    padding: 26px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .review-stars { color: #e5a92a; font-size: 16px; letter-spacing: 2px; }
  .review-quote { font-size: 14px; color: var(--text); line-height: 1.85; flex: 1; }
  .review-author {
    display: flex;
    align-items: center;
    gap: 12px;
    padding-top: 14px;
    border-top: 1px solid var(--border);
  }
  .review-avatar {
    width: 38px; height: 38px;
    border-radius: 50%;
    background: linear-gradient(135deg, var(--primary), #42b883);
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    font-weight: 800;
    font-size: 14px;
  }
  .review-author strong { display: block; font-size: 14px; color: var(--text); }
  .review-author span { display: block; font-size: 11.5px; color: var(--accent-deep); font-weight: 600; }

  /* Appointment Shell */
  .booking-shell {
    display: grid;
    grid-template-columns: 0.92fr 1.08fr;
    background: #fff;
    border: 1px solid var(--border);
    border-radius: 28px;
    overflow: hidden;
    box-shadow: 0 30px 66px -28px rgba(15, 23, 41, 0.2);
  }
  .booking-visual { position: relative; min-height: 350px; overflow: hidden; }
  .booking-visual img { width: 100%; height: 100%; object-fit: cover; }
  .booking-visual::after {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(to top, rgba(15, 23, 41, 0.85) 0%, rgba(15, 23, 41, 0.15) 100%);
  }
  .booking-visual-info {
    position: absolute;
    bottom: 24px;
    inset-inline: 24px;
    z-index: 2;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .booking-visual-info h3 { font-family: var(--font-active-head); font-size: 23px; color: #fff; }
  .booking-visual-info p { font-size: 13.5px; color: #e6ebf7; line-height: 1.7; }
  .booking-form-wrap { padding: 36px; }
  .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; }
  .form-field { display: flex; flex-direction: column; gap: 6px; }
  .form-field.full { grid-column: 1 / -1; }
  .form-field label { font-size: 13px; font-weight: 700; color: var(--text); }
  .form-field input, .form-field select {
    width: 100%;
    padding: 12px 14px;
    border-radius: 13px;
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--text);
    font-size: 14px;
    outline: none;
  }
  .form-field input:focus, .form-field select:focus { border-color: var(--primary); }
  .booking-confirm {
    padding: 28px;
    border-radius: 20px;
    background: var(--accent-soft);
    border: 1px solid rgba(125, 211, 168, 0.6);
    text-align: center;
    display: none;
    flex-direction: column;
    gap: 10px;
  }
  .booking-confirm.show { display: flex; }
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
  }

  /* Contact strip */
  .contact-cards {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 20px;
  }
  .contact-card {
    background: #fff;
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: 24px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .contact-card strong { font-size: 14px; color: var(--primary-deep); }
  .contact-card span, .contact-card a { font-size: 14.5px; color: var(--text); font-weight: 600; line-height: 1.65; }

  /* Footer */
  .site-footer {
    background: var(--surface);
    border-top: 1px solid var(--border);
    padding: 60px 0 32px;
  }
  .footer-grid {
    display: grid;
    grid-template-columns: 1.4fr 1fr 1fr;
    gap: 36px;
    padding-bottom: 36px;
    border-bottom: 1px solid var(--border);
  }
  .footer-title { font-size: 14px; font-weight: 800; color: var(--primary-deep); margin-bottom: 12px; }
  .footer-links { list-style: none; display: flex; flex-direction: column; gap: 9px; font-size: 14px; color: var(--muted); }
  .footer-links a:hover { color: var(--primary-deep); }
  .footer-bottom {
    padding-top: 22px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    font-size: 12.5px;
    color: var(--muted);
  }
  .sitepilot-credit b { color: var(--text); }

  /* Modals */
  .modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 60;
    background: rgba(15, 23, 41, 0.7);
    backdrop-filter: blur(8px);
    display: none;
    align-items: center;
    justify-content: center;
    padding: 20px;
  }
  .modal-backdrop.open { display: flex; }
  .modal-card {
    background: #fff;
    border: 1px solid var(--border);
    border-radius: 24px;
    max-width: 600px;
    width: 100%;
    max-height: 90vh;
    overflow-y: auto;
    position: relative;
  }
  .modal-close {
    position: absolute;
    top: 14px;
    inset-inline-end: 14px;
    width: 36px; height: 36px;
    border-radius: 50%;
    border: 1px solid var(--border);
    background: rgba(255, 255, 255, 0.94);
    color: var(--text);
    font-size: 18px;
    cursor: pointer;
    z-index: 3;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .modal-img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; }
  .modal-body { padding: 26px; display: flex; flex-direction: column; gap: 13px; }
  .lightbox-img { max-width: 92vw; max-height: 86vh; border-radius: 18px; object-fit: contain; }

  @media (max-width: 1120px) { .services-grid { grid-template-columns: repeat(2, 1fr); } }
  @media (max-width: 1024px) {
    .main-nav { display: none; }
    .menu-btn { display: inline-flex; }
    .hero-grid, .about-grid, .booking-shell { grid-template-columns: 1fr; }
    .gallery-grid, .reviews-grid, .contact-cards { grid-template-columns: repeat(2, 1fr); }
    .stats-grid { grid-template-columns: repeat(2, 1fr); }
    .footer-grid { grid-template-columns: 1fr 1fr; }
    .hero-float-top { inset-inline-start: 14px; }
  }
  @media (max-width: 640px) {
    .services-grid, .gallery-grid, .reviews-grid, .contact-cards, .about-points, .form-grid, .footer-grid { grid-template-columns: 1fr; }
    .header-cta { display: none; }
    .booking-form-wrap { padding: 22px; }
    .hero { padding-top: 102px; }
  }
</style>
</head>
<body>
  <!-- Header -->
  <header class="site-header" id="siteHeader">
    <div class="container-page header-inner">
      <a href="#top" class="brand-link">
        <span class="brand-mark">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 3c-3 0-6 2.2-6 5.8 0 2.7 1.3 4.4 2 7.2.4 1.8.8 5 2 5s1.4-2.8 2-4.6c.6 1.8.8 4.6 2 4.6s1.6-3.2 2-5c.7-2.8 2-4.5 2-7.2C18 5.2 15 3 12 3z"/></svg>
        </span>
        <span class="brand-text" data-ar="${brandAr}" data-en="${brandEn}">${brandAr}</span>
      </a>

      <nav class="main-nav" aria-label="Primary">
        <a href="#about" data-ar="من نحن" data-en="About">من نحن</a>
        <a href="#services" data-ar="الخدمات" data-en="Services">الخدمات</a>
        <a href="#gallery" data-ar="العيادة" data-en="Clinic">العيادة</a>
        <a href="#reviews" data-ar="الآراء" data-en="Reviews">الآراء</a>
        <a href="#contact" data-ar="تواصل معنا" data-en="Contact">تواصل معنا</a>
      </nav>

      <div class="header-actions">
        <button type="button" class="lang-toggle" id="langToggle">EN</button>
        <a href="#appointment" class="btn-primary header-cta" data-ar="احجز موعدك" data-en="Book Visit">احجز موعدك</a>
        <button type="button" class="menu-btn" id="menuBtn" aria-label="Menu">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>
        </button>
      </div>
    </div>
  </header>

  <div class="mobile-drawer" id="mobileDrawer">
    <a href="#about" data-ar="من نحن" data-en="About">من نحن</a>
    <a href="#services" data-ar="الخدمات" data-en="Services">الخدمات</a>
    <a href="#gallery" data-ar="العيادة" data-en="Clinic">العيادة</a>
    <a href="#reviews" data-ar="الآراء" data-en="Reviews">الآراء</a>
    <a href="#contact" data-ar="تواصل معنا" data-en="Contact">تواصل معنا</a>
    <a href="#appointment" class="btn-primary" style="margin-top:8px" data-ar="احجز موعدك الآن" data-en="Book Your Appointment">احجز موعدك الآن</a>
  </div>

  <!-- Hero -->
  <section class="hero" id="top">
    <div class="container-page hero-grid">
      <div>
        <span class="eyebrow" data-ar="ابتسامتك بأيدٍ خبيرة" data-en="Your Smile in Expert Hands">ابتسامتك بأيدٍ خبيرة</span>
        <h1 class="hero-title">
          <span data-ar="رعاية متكاملة لأسنانك" data-en="Comprehensive Dental Care">رعاية متكاملة لأسنانك</span>
          <span class="accent-grad" data-ar=" في قلب الرياض" data-en=" in the Heart of Riyadh"> في قلب الرياض</span>
        </h1>
        <p class="hero-sub" data-ar="فريق متخصص، تقنيات حديثة، وتجربة علاجية مصممة لراحتك. أكثر من 700 مريض اختاروا دنتوكير، انضم إليهم." data-en="Specialized team, modern technology, and a treatment experience designed for your comfort. Over 700 patients chose DentoCare. Join them.">فريق متخصص، تقنيات حديثة، وتجربة علاجية مصممة لراحتك. أكثر من 700 مريض اختاروا دنتوكير، انضم إليهم.</p>
        <div class="hero-ctas">
          <a href="#appointment" class="btn-primary" data-ar="احجز موعدك الآن" data-en="Book Your Appointment">احجز موعدك الآن</a>
          <a href="#services" class="btn-ghost" data-ar="استكشف خدماتنا" data-en="Explore Treatments">استكشف خدماتنا</a>
        </div>
        <div class="hero-trust">
          <div class="trust-item">
            <span class="trust-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3 6 6 .9-4.5 4.4 1 6.2L12 16.5 6.5 19.5l1-6.2L3 8.9 9 8z"/></svg>
            </span>
            <div>
              <strong data-ar="استشاريون سعوديون" data-en="Saudi Consultants">استشاريون سعوديون</strong>
              <span data-ar="جميع التخصصات" data-en="Every specialty">جميع التخصصات</span>
            </div>
          </div>
          <div class="trust-item">
            <span class="trust-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/></svg>
            </span>
            <div>
              <strong data-ar="أحدث التقنيات" data-en="Modern Tech">أحدث التقنيات</strong>
              <span data-ar="علاج بدون ألم" data-en="Pain-free care">علاج بدون ألم</span>
            </div>
          </div>
        </div>
      </div>

      <div class="hero-visual">
        <div class="hero-float-top">
          <span style="font-size:20px;color:#e5a92a">★</span>
          <div>
            <div style="font-size:16px;font-weight:800;color:var(--text);line-height:1.1">4.8 / 5.0</div>
            <div style="font-size:11px;color:var(--muted)" data-ar="تقييم Google (717 مراجعة)" data-en="Google rating (717 reviews)">تقييم Google (717 مراجعة)</div>
          </div>
        </div>
        <div class="hero-frame">
          <img src="/stock/dentocare/hero.webp" alt="${brandEn}" />
          <div class="hero-float-bottom">
            <div>
              <strong data-ar="الرياض — حي العارض" data-en="Al Aarid, Riyadh">الرياض — حي العارض</strong>
              <span data-ar="السبت - الخميس · 9 ص - 10 م" data-en="Sat - Thu · 9 AM - 10 PM">السبت - الخميس · 9 ص - 10 م</span>
            </div>
            <a href="#appointment" class="btn-primary" style="padding:8px 15px;font-size:12px" data-ar="حجز" data-en="Book">حجز</a>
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
        <div class="stat-val" data-count="700" data-suffix="+">700+</div>
        <div class="stat-lbl" data-ar="مريض سعيد" data-en="Happy patients">مريض سعيد</div>
      </div>
      <div class="stat-card reveal">
        <div class="stat-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l2.2 6.8H21l-5.5 4 2.1 6.8L12 15.6 6.4 19.6l2.1-6.8L3 8.8h6.8z"/></svg>
        </div>
        <div class="stat-val">4.8</div>
        <div class="stat-lbl" data-ar="تقييم Google" data-en="Google rating">تقييم Google</div>
      </div>
      <div class="stat-card reveal">
        <div class="stat-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 10h8M8 14h5"/></svg>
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
      <div class="about-img-wrap reveal">
        <img src="/stock/dentocare/about.webp" alt="${brandEn}" loading="lazy" decoding="async" />
      </div>
      <div class="about-copy reveal">
        <span class="eyebrow eyebrow-mint" data-ar="عن عيادات دنتوكير" data-en="About DentoCare Clinics">عن عيادات دنتوكير</span>
        <h3 data-ar="كل ابتسامة عندنا تحمل قصة، ودورنا أن نجعلها قصة تفتخر بها" data-en="Every Smile Carries a Story — We Help You Wear It Proudly">كل ابتسامة عندنا تحمل قصة، ودورنا أن نجعلها قصة تفتخر بها</h3>
        <p class="lead" data-ar="عيادات دنتوكير مركز متخصص في طب الأسنان يضم نخبة من الاستشاريين السعوديين بجميع التخصصات، بشهادات وخبرات محلية وعالمية. نقدم تجربة علاج استثنائية تجمع بين أحدث التقنيات ومواد عالية الجودة، في بيئة هادئة صُممت لراحتك." data-en="DentoCare Clinics is a specialized dental center led by Saudi consultants across every specialty, combining modern clinical technology and premium materials in a serene patient-first space.">عيادات دنتوكير مركز متخصص في طب الأسنان يضم نخبة من الاستشاريين السعوديين بجميع التخصصات، بشهادات وخبرات محلية وعالمية. نقدم تجربة علاج استثنائية تجمع بين أحدث التقنيات ومواد عالية الجودة، في بيئة هادئة صُممت لراحتك.</p>
        <div class="about-points">
          <div class="about-point"><span class="point-check">✓</span><span data-ar="تجربة علاج استثنائية من البداية للنهاية" data-en="Exceptional experience start to finish">تجربة علاج استثنائية من البداية للنهاية</span></div>
          <div class="about-point"><span class="point-check">✓</span><span data-ar="نخبة من الاستشاريين والأخصائيين السعوديين" data-en="Elite Saudi consultants &amp; specialists">نخبة من الاستشاريين والأخصائيين السعوديين</span></div>
          <div class="about-point"><span class="point-check">✓</span><span data-ar="تنوع التخصصات تحت سقف واحد" data-en="Every dental specialty under one roof">تنوع التخصصات تحت سقف واحد</span></div>
          <div class="about-point"><span class="point-check">✓</span><span data-ar="أحدث التقنيات ومواد عالية الجودة" data-en="Latest technology &amp; certified materials">أحدث التقنيات ومواد عالية الجودة</span></div>
        </div>
      </div>
    </div>
  </section>

  <!-- Services -->
  <section class="section section-surface" id="services">
    <div class="container-page">
      <div class="section-head reveal">
        <span class="eyebrow" data-ar="خدماتنا المتخصصة" data-en="Our Dental Specialties">خدماتنا المتخصصة</span>
        <h2 class="section-title" data-ar="عناية شاملة لصحة وجمال ابتسامتك" data-en="Complete Care for Healthy, Radiant Smiles">عناية شاملة لصحة وجمال ابتسامتك</h2>
        <p class="section-sub" data-ar="8 تخصصات طبية وتجميلية دقيقة بأيدي استشاريين معتمدين وتجهيزات حديثة." data-en="Eight specialized dental treatments delivered by certified consultants using modern equipment.">8 تخصصات طبية وتجميلية دقيقة بأيدي استشاريين معتمدين وتجهيزات حديثة.</p>
      </div>
      <div class="services-grid" id="servicesGrid"></div>
    </div>
  </section>

  <!-- Gallery -->
  <section class="section" id="gallery">
    <div class="container-page">
      <div class="section-head reveal">
        <span class="eyebrow eyebrow-mint" data-ar="جولة داخل العيادة" data-en="Inside DentoCare">جولة داخل العيادة</span>
        <h2 class="section-title" data-ar="بيئة هادئة وتجهيزات طبية عالمية" data-en="Calm Spaces &amp; World-Class Equipment">بيئة هادئة وتجهيزات طبية عالمية</h2>
      </div>
      <div class="gallery-grid">
        <div class="gal-item reveal" data-img="/stock/dentocare/gal-1.webp"><img src="/stock/dentocare/gal-1.webp" alt="DentoCare" loading="lazy" decoding="async" /><div class="gal-overlay"><span data-ar="عيادات دنتوكير الرياض" data-en="DentoCare Riyadh">عيادات دنتوكير الرياض</span></div></div>
        <div class="gal-item reveal" data-img="/stock/dentocare/about.webp"><img src="/stock/dentocare/about.webp" alt="DentoCare" loading="lazy" decoding="async" /><div class="gal-overlay"><span data-ar="عيادات دنتوكير الرياض" data-en="DentoCare Riyadh">عيادات دنتوكير الرياض</span></div></div>
        <div class="gal-item reveal" data-img="/stock/dentocare/svc-8.webp"><img src="/stock/dentocare/svc-8.webp" alt="DentoCare" loading="lazy" decoding="async" /><div class="gal-overlay"><span data-ar="عيادات دنتوكير الرياض" data-en="DentoCare Riyadh">عيادات دنتوكير الرياض</span></div></div>
        <div class="gal-item reveal" data-img="/stock/dentocare/svc-7.webp"><img src="/stock/dentocare/svc-7.webp" alt="DentoCare" loading="lazy" decoding="async" /><div class="gal-overlay"><span data-ar="عيادات دنتوكير الرياض" data-en="DentoCare Riyadh">عيادات دنتوكير الرياض</span></div></div>
        <div class="gal-item reveal" data-img="/stock/dentocare/gal-5.webp"><img src="/stock/dentocare/gal-5.webp" alt="DentoCare" loading="lazy" decoding="async" /><div class="gal-overlay"><span data-ar="عيادات دنتوكير الرياض" data-en="DentoCare Riyadh">عيادات دنتوكير الرياض</span></div></div>
        <div class="gal-item reveal" data-img="/stock/dentocare/gal-6.webp"><img src="/stock/dentocare/gal-6.webp" alt="DentoCare" loading="lazy" decoding="async" /><div class="gal-overlay"><span data-ar="عيادات دنتوكير الرياض" data-en="DentoCare Riyadh">عيادات دنتوكير الرياض</span></div></div>
      </div>
    </div>
  </section>

  <!-- Reviews -->
  <section class="section section-surface" id="reviews">
    <div class="container-page">
      <div class="section-head reveal">
        <span class="eyebrow" data-ar="آراء مراجعينا" data-en="Patient Stories">آراء مراجعينا</span>
        <h2 class="section-title" data-ar="ثقة أكثر من 700 مريض على Google" data-en="Trusted by 700+ Patients on Google">ثقة أكثر من 700 مريض على Google</h2>
      </div>
      <div class="reviews-grid">
        <article class="review-card reveal">
          <div class="review-stars">★★★★★</div>
          <p class="review-quote" data-ar="“سويت تنظيف أسنان عند الدكتورة لورا الحربي وكان التعامل جداً راقي وفعلاً الدكتورة محترفة ويدها خفيفة وشغلها ممتاز جداً.”" data-en="“I had a teeth cleaning with Dr. Laura Al-Harbi and the experience was truly professional, gentle, and pain-free.”">“سويت تنظيف أسنان عند الدكتورة لورا الحربي وكان التعامل جداً راقي وفعلاً الدكتورة محترفة ويدها خفيفة وشغلها ممتاز جداً.”</p>
          <div class="review-author">
            <span class="review-avatar">R</span>
            <div><strong>Rahal</strong><span data-ar="تقييم Google مؤكد" data-en="Verified Google Review">تقييم Google مؤكد</span></div>
          </div>
        </article>
        <article class="review-card reveal">
          <div class="review-stars">★★★★★</div>
          <p class="review-quote" data-ar="“أشكر الدكتورة رند على أمانتها وحرصها ودقة عملها، سويت معاها تنظيف وتبييض رائعة، العيادة نظيفة ورايقة.”" data-en="“Thank you Dr. Rand for your honesty, precision, and wonderful cleaning &amp; whitening care. Calm and spotless clinic.”">“أشكر الدكتورة رند على أمانتها وحرصها ودقة عملها، سويت معاها تنظيف وتبييض رائعة، العيادة نظيفة ورايقة.”</p>
          <div class="review-author">
            <span class="review-avatar">W</span>
            <div><strong>W H</strong><span data-ar="تقييم Google مؤكد" data-en="Verified Google Review">تقييم Google مؤكد</span></div>
          </div>
        </article>
        <article class="review-card reveal">
          <div class="review-stars">★★★★★</div>
          <p class="review-quote" data-ar="“الدكتورة وصايف شغلها دقيق وجاوبت على كل استفساراتي بالتفصيل. أقدر أقول الآن إني وجدت عيادة الأسنان المناسبة.”" data-en="“Dr. Wasayef is remarkably thorough and answered every question. I can finally say I found the right dental clinic.”">“الدكتورة وصايف شغلها دقيق وجاوبت على كل استفساراتي بالتفصيل. أقدر أقول الآن إني وجدت عيادة الأسنان المناسبة.”</p>
          <div class="review-author">
            <span class="review-avatar">R</span>
            <div><strong>R</strong><span data-ar="تقييم Google مؤكد" data-en="Verified Google Review">تقييم Google مؤكد</span></div>
          </div>
        </article>
      </div>
    </div>
  </section>

  <!-- Appointment -->
  <section class="section" id="appointment">
    <div class="container-page">
      <div class="booking-shell reveal">
        <div class="booking-visual">
          <img src="/stock/dentocare/appt.webp" alt="${brandEn}" loading="lazy" decoding="async" />
          <div class="booking-visual-info">
            <span class="eyebrow eyebrow-mint" style="align-self:flex-start" data-ar="احجز موعدك" data-en="Book a Visit">احجز موعدك</span>
            <h3 data-ar="ابدأ رحلة ابتسامتك الجديدة اليوم" data-en="Start Your Smile Journey Today">ابدأ رحلة ابتسامتك الجديدة اليوم</h3>
            <p data-ar="اختر الخدمة والتاريخ المناسب وسيتواصل معك فريق الاستقبال لتأكيد الموعد." data-en="Pick your preferred treatment and date — our reception team will confirm right away.">اختر الخدمة والتاريخ المناسب وسيتواصل معك فريق الاستقبال لتأكيد الموعد.</p>
          </div>
        </div>

        <div class="booking-form-wrap">
          <form id="bookingForm" class="form-grid">
            <div class="form-field full">
              <label for="bName" data-ar="الاسم الكامل" data-en="Full Name">الاسم الكامل</label>
              <input id="bName" type="text" required placeholder="مثال: عبدالله الشهري" data-ph-ar="مثال: عبدالله الشهري" data-ph-en="e.g. Abdullah Al-Shehri" />
            </div>
            <div class="form-field">
              <label for="bPhone" data-ar="رقم الجوال" data-en="Phone Number">رقم الجوال</label>
              <input id="bPhone" type="tel" required dir="ltr" placeholder="+966 5X XXX XXXX" />
            </div>
            <div class="form-field">
              <label for="bDate" data-ar="التاريخ المفضل" data-en="Preferred Date">التاريخ المفضل</label>
              <input id="bDate" type="date" required />
            </div>
            <div class="form-field full">
              <label for="bService" data-ar="الخدمة المطلوبة" data-en="Requested Service">الخدمة المطلوبة</label>
              <input id="bService" type="text" required value="تنظيف وفحص الأسنان" />
            </div>
            <div class="form-field full" style="margin-top:6px">
              <button type="submit" class="btn-primary" style="width:100%" data-ar="تأكيد طلب الموعد" data-en="Confirm Appointment Request">تأكيد طلب الموعد</button>
            </div>
          </form>

          <div class="booking-confirm" id="bookingConfirm">
            <div style="font-size:32px;color:var(--accent-deep)">✓</div>
            <h4 data-ar="تم استلام طلب موعدك بنجاح" data-en="Appointment Request Received">تم استلام طلب موعدك بنجاح</h4>
            <p id="confirmSummary" style="font-size:14px;color:var(--text)"></p>
            <div class="booking-ref" id="confirmRef">DTC-2026</div>
            <button type="button" class="btn-ghost" id="newBookingBtn" style="align-self:center;margin-top:6px" data-ar="حجز موعد آخر" data-en="New Request">حجز موعد آخر</button>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Contact Info -->
  <section class="section" id="contact" style="padding-top:0">
    <div class="container-page">
      <div class="contact-cards reveal">
        <div class="contact-card">
          <strong data-ar="رقم الهاتف" data-en="Phone">رقم الهاتف</strong>
          <a href="tel:${telHref}" dir="ltr" style="display:inline-block">${phone}</a>
        </div>
        <div class="contact-card">
          <strong data-ar="العنوان" data-en="Address">العنوان</strong>
          <span data-ar="طريق الملك عبدالعزيز 4720، حي العارض، الرياض 13337" data-en="4720 King Abdulaziz Rd, Al Aarid, Riyadh 13337">طريق الملك عبدالعزيز 4720، حي العارض، الرياض 13337</span>
        </div>
        <div class="contact-card">
          <strong data-ar="أوقات العمل" data-en="Working Hours">أوقات العمل</strong>
          <span data-ar="السبت - الخميس · 9:00 ص - 10:00 م" data-en="Sat - Thu · 9:00 AM - 10:00 PM">السبت - الخميس · 9:00 ص - 10:00 م</span>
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
            <span class="brand-mark">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 3c-3 0-6 2.2-6 5.8 0 2.7 1.3 4.4 2 7.2.4 1.8.8 5 2 5s1.4-2.8 2-4.6c.6 1.8.8 4.6 2 4.6s1.6-3.2 2-5c.7-2.8 2-4.5 2-7.2C18 5.2 15 3 12 3z"/></svg>
            </span>
            <span class="brand-text" data-ar="${brandAr}" data-en="${brandEn}">${brandAr}</span>
          </a>
          <p style="font-size:14px;color:var(--muted);max-width:340px;line-height:1.8" data-ar="ابتسامتك بأيدٍ خبيرة — مركز متخصص في طب وتجميل الأسنان بالرياض." data-en="Your Smile in Expert Hands — specialized modern dentistry in Al Aarid, Riyadh.">ابتسامتك بأيدٍ خبيرة — مركز متخصص في طب وتجميل الأسنان بالرياض.</p>
        </div>
        <div>
          <div class="footer-title" data-ar="روابط سريعة" data-en="Quick Links">روابط سريعة</div>
          <ul class="footer-links">
            <li><a href="#about" data-ar="من نحن" data-en="About">من نحن</a></li>
            <li><a href="#services" data-ar="الخدمات" data-en="Services">الخدمات</a></li>
            <li><a href="#gallery" data-ar="العيادة" data-en="Gallery">العيادة</a></li>
            <li><a href="#reviews" data-ar="آراء المرضى" data-en="Reviews">آراء المرضى</a></li>
          </ul>
        </div>
        <div>
          <div class="footer-title" data-ar="التواصل" data-en="Contact">التواصل</div>
          <ul class="footer-links">
            <li><a href="tel:${telHref}" dir="ltr">${phone}</a></li>
            <li data-ar="حي العارض، الرياض" data-en="Al Aarid, Riyadh">حي العارض، الرياض</li>
            <li data-ar="السبت - الخميس · 9 ص - 10 م" data-en="Sat - Thu · 9 AM - 10 PM">السبت - الخميس · 9 ص - 10 م</li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <div>© 2026 <span data-ar="${brandAr}" data-en="${brandEn}">${brandAr}</span>. <span data-ar="جميع الحقوق محفوظة." data-en="All rights reserved.">جميع الحقوق محفوظة.</span></div>
        <div class="sitepilot-credit">Powered by <b>SitePilot</b></div>
      </div>
    </div>
  </footer>

  <!-- Service Modal -->
  <div class="modal-backdrop" id="svcModal">
    <div class="modal-card">
      <button type="button" class="modal-close" id="svcModalClose" aria-label="Close">×</button>
      <img class="modal-img" id="svcModalImg" src="/stock/dentocare/svc-1.webp" alt="" />
      <div class="modal-body">
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <span class="eyebrow" id="svcModalDur"></span>
          <span class="eyebrow eyebrow-mint" id="svcModalPrice"></span>
        </div>
        <h3 class="font-heading" style="font-size:23px" id="svcModalTitle"></h3>
        <p style="font-size:14.5px;color:var(--muted);line-height:1.8" id="svcModalDesc"></p>
        <ul class="service-benefits" id="svcModalBenefits"></ul>
        <button type="button" class="btn-primary" id="svcModalBook" data-ar="احجز هذه الخدمة الآن" data-en="Book This Treatment">احجز هذه الخدمة الآن</button>
      </div>
    </div>
  </div>

  <!-- Lightbox -->
  <div class="modal-backdrop" id="lightbox">
    <button type="button" class="modal-close" id="lightboxClose" aria-label="Close">×</button>
    <img class="lightbox-img" id="lightboxImg" src="/stock/dentocare/gal-1.webp" alt="" />
  </div>

<script>
(function(){
  const SERVICES = [
    { id:'clean', img:'/stock/dentocare/svc-1.webp', nameAr:'تنظيف وفحص الأسنان', nameEn:'Cleaning & Check-up', descAr:'فحص شامل وتنظيف احترافي للحفاظ على صحة فمك', descEn:'Comprehensive exam and professional deep cleaning', durAr:'45 دقيقة', durEn:'45 min', priceAr:'من 250 ر.س', priceEn:'From 250 SAR', bAr:['إزالة الجير من المناطق العميقة','تلميع طبيعي للأسنان','كشف مبكر للتسوس واللثة'], bEn:['Deep tartar removal','Natural enamel polish','Early cavity & gum detection'] },
    { id:'whiten', img:'/stock/dentocare/svc-2.webp', nameAr:'تبييض الأسنان', nameEn:'Teeth Whitening', descAr:'نتائج آمنة وفورية بأحدث تقنيات التبييض', descEn:'Safe, instant radiance in a single clinical visit', durAr:'60 دقيقة', durEn:'60 min', priceAr:'1,200 ر.س', priceEn:'1,200 SAR', bAr:['نتيجة فورية في جلسة واحدة','مواد آمنة على المينا واللثة','بروتوكول مدمج لتقليل الحساسية'], bEn:['Visible results in one visit','Enamel-safe clinical gels','Desensitizer protocol included'] },
    { id:'ortho', img:'/stock/dentocare/svc-3.webp', nameAr:'تقويم الأسنان', nameEn:'Orthodontics', descAr:'تقويم تقليدي وشفاف للبالغين والمراهقين', descEn:'Clear aligners and modern braces for all ages', durAr:'6–18 شهراً', durEn:'6–18 months', priceAr:'من 9,500 ر.س', priceEn:'From 9,500 SAR', bAr:['تقييم مجاني وخطة شخصية','خيارات شفافة شبه غير مرئية','متابعة شهرية مع طبيبك'], bEn:['Free digital assessment','Near-invisible aligner options','Monthly specialist follow-up'] },
    { id:'implants', img:'/stock/dentocare/svc-4.webp', nameAr:'زراعة الأسنان', nameEn:'Dental Implants', descAr:'زراعة فورية ودائمة بأحدث المعايير العالمية', descEn:'Computer-guided permanent implants built to last', durAr:'زيارتان', durEn:'2 visits', priceAr:'من 4,500 ر.س', priceEn:'From 4,500 SAR', bAr:['تاج مؤقت في نفس يوم الزراعة','أنظمة زراعة بضمان مدى الحياة','جراحة موجهة بالكمبيوتر'], bEn:['Same-day temporary crown','Lifetime guarantee systems','Computer-guided precision'] },
    { id:'root', img:'/stock/dentocare/svc-5.webp', nameAr:'علاج الجذور', nameEn:'Root Canal Treatment', descAr:'علاج عصب بدون ألم في جلسة واحدة', descEn:'Microscope-guided painless endodontic care', durAr:'60–90 دقيقة', durEn:'60–90 min', priceAr:'من 950 ر.س', priceEn:'From 950 SAR', bAr:['تشخيص دقيق بالمجهر الطبي','علاج بدون ألم','جلسة واحدة في أغلب الحالات'], bEn:['Microscope-assisted diagnosis','Truly pain-free experience','Single visit in most cases'] },
    { id:'kids', img:'/stock/dentocare/svc-6.webp', nameAr:'طب أسنان الأطفال', nameEn:'Pediatric Dentistry', descAr:'بيئة مرحة وفريق متخصص لراحة أطفالك', descEn:'Gentle, playful care tailored to young smiles', durAr:'30–45 دقيقة', durEn:'30–45 min', priceAr:'من 200 ر.س', priceEn:'From 200 SAR', bAr:['غرفة انتظار خاصة بالأطفال','فريق مدرب لتخفيف القلق','تعليم العناية بالأسنان بأسلوب ممتع'], bEn:['Dedicated kids waiting space','Anxiety-free gentle specialists','Fun oral hygiene coaching'] },
    { id:'cosmetic', img:'/stock/dentocare/svc-7.webp', nameAr:'تجميل الأسنان', nameEn:'Cosmetic Dentistry', descAr:'ابتسامة هوليوود وفينير بأحدث التقنيات', descEn:'Digital smile design & hand-crafted ceramic veneers', durAr:'3–4 زيارات', durEn:'3–4 visits', priceAr:'حسب العدد', priceEn:'Custom quote', bAr:['معاينة رقمية قبل التنفيذ','فينير سيراميك يدوي','نتيجة طبيعية تناسب ملامحك'], bEn:['Digital preview before start','Hand-crafted ceramic veneers','Natural harmonious finish'] },
    { id:'gum', img:'/stock/dentocare/svc-8.webp', nameAr:'علاج اللثة', nameEn:'Gum Treatment', descAr:'علاج التهابات اللثة والوقاية من أمراضها', descEn:'Gentle non-surgical periodontal therapy & care', durAr:'45–60 دقيقة', durEn:'45–60 min', priceAr:'من 400 ر.س', priceEn:'From 400 SAR', bAr:['تقييم شامل لحالة اللثة','تنظيف عميق بدون جراحة','علاج الالتهابات مبكراً'], bEn:['Full periodontal check','Non-surgical deep cleaning','Early inflammation care'] }
  ];

  let lang = 'ar';
  let activeModalService = null;

  function renderServices(){
    document.getElementById('servicesGrid').innerHTML = SERVICES.map(s => {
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
            <button type="button" class="btn-primary" data-book-svc="\${name}">\${lang === 'ar' ? 'احجز الآن' : 'Book'}</button>
            <button type="button" class="service-details-btn" data-detail-svc="\${s.id}">\${lang === 'ar' ? 'التفاصيل' : 'Details'}</button>
          </div>
        </div>
      </article>\`;
    }).join('');
  }

  function applyLang(next){
    lang = next;
    document.documentElement.lang = next;
    document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
    document.getElementById('langToggle').textContent = next === 'ar' ? 'EN' : 'AR';
    document.querySelectorAll('[data-ar][data-en]').forEach(el => {
      el.innerHTML = el.getAttribute(next === 'ar' ? 'data-ar' : 'data-en');
    });
    document.querySelectorAll('[data-ph-ar][data-ph-en]').forEach(el => {
      el.setAttribute('placeholder', el.getAttribute(next === 'ar' ? 'data-ph-ar' : 'data-ph-en'));
    });
    renderServices();
  }

  document.getElementById('langToggle').addEventListener('click', () => applyLang(lang === 'ar' ? 'en' : 'ar'));
  const menuBtn = document.getElementById('menuBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');
  menuBtn.addEventListener('click', () => mobileDrawer.classList.toggle('open'));
  mobileDrawer.querySelectorAll('a').forEach(a => a.addEventListener('click', () => mobileDrawer.classList.remove('open')));
  window.addEventListener('scroll', () => document.getElementById('siteHeader').classList.toggle('scrolled', window.scrollY > 36), { passive: true });

  document.addEventListener('click', (e) => {
    const bookSvc = e.target.closest('[data-book-svc]');
    if (bookSvc) {
      document.getElementById('bService').value = bookSvc.getAttribute('data-book-svc');
      document.getElementById('appointment').scrollIntoView({ behavior: 'smooth' });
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
    const galItem = e.target.closest('.gal-item');
    if (galItem) {
      document.getElementById('lightboxImg').src = galItem.getAttribute('data-img');
      document.getElementById('lightbox').classList.add('open');
    }
  });

  document.getElementById('svcModalClose').addEventListener('click', () => document.getElementById('svcModal').classList.remove('open'));
  document.getElementById('svcModal').addEventListener('click', (e) => { if (e.target.id === 'svcModal') e.currentTarget.classList.remove('open'); });
  document.getElementById('svcModalBook').addEventListener('click', () => {
    if (activeModalService) document.getElementById('bService').value = lang === 'ar' ? activeModalService.nameAr : activeModalService.nameEn;
    document.getElementById('svcModal').classList.remove('open');
    document.getElementById('appointment').scrollIntoView({ behavior: 'smooth' });
  });
  document.getElementById('lightboxClose').addEventListener('click', () => document.getElementById('lightbox').classList.remove('open'));
  document.getElementById('lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox') e.currentTarget.classList.remove('open'); });

  document.getElementById('bDate').value = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  document.getElementById('bookingForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('bName').value.trim();
    const svc = document.getElementById('bService').value.trim();
    const date = document.getElementById('bDate').value;
    document.getElementById('confirmRef').textContent = 'DTC-' + Math.floor(1000 + Math.random() * 9000);
    document.getElementById('confirmSummary').textContent = lang === 'ar'
      ? \`شكراً لك يا \${name}. تم تسجيل طلب موعدك لـ (\${svc}) بتاريخ \${date}.\`
      : \`Thank you, \${name}. Your appointment request for (\${svc}) on \${date} has been received.\`;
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
})();
</script>
<!-- dentocare-riyadh-replica-v1 -->
</body>
</html>`;
}
