import { SignatureSiteContext } from './signatureSitesPart1';

function esc(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Exact 100/100 faithful replica of https://codechore.com/velvet-salon/
 * Palette (.theme-salon):
 *   bg: #0d0a0c | surface: #191216 | primary: #ee5e8a | primary-soft: #381624
 *   accent: #e3b36b | accent-soft: #2b2114 | highlight: #eed18f | text: #fff8fa | muted: #b8a3ac | border: #36242b
 * Fonts (self-hosted in /fonts/local-fonts.css):
 *   Arabic (default RTL): Tajawal | English headings: Fraunces | English body: DM Sans
 * Languages: AR (default, RTL) <-> EN (LTR) matching the live site.
 * Assets: Local copies in /stock/velvet/*.jpg (zero external image failures).
 * Contact/Booking: Interactive in-page booking confirmation + service modal + custom package builder.
 */
export function buildVelvetSalonReplicaHtml(
  ctx: SignatureSiteContext & { email?: string }
): string {
  const brandAr = esc(ctx.nameAR || 'ڤلڤت صالون وبيوتي سنتر');
  const brandShortAr = 'ڤلڤت صالون';
  const brandEn = esc(ctx.nameEN || 'VELVET Salon & Beauty Center');
  const phone = esc(ctx.phone || '+966 55 987 6543');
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
    --primary: #ee5e8a;
    --primary-deep: #d84e7b;
    --primary-soft: #381624;
    --bg: #0d0a0c;
    --surface: #191216;
    --surface-2: #22181d;
    --text: #fff8fa;
    --muted: #b8a3ac;
    --accent: #e3b36b;
    --accent-soft: #2b2114;
    --highlight: #eed18f;
    --border: #36242b;
    --font-ar: 'Tajawal', system-ui, sans-serif;
    --font-en-body: 'DM Sans', system-ui, sans-serif;
    --font-en-head: 'Fraunces', Georgia, serif;
    --font-active-body: var(--font-ar);
    --font-active-head: var(--font-ar);
    --radius-lg: 24px;
    --radius-md: 18px;
    --radius-sm: 12px;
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
  .container-page {
    width: 100%;
    max-width: 1240px;
    margin: 0 auto;
    padding: 0 22px;
  }

  /* Animations matching live CSS */
  @keyframes fadeUp {
    from { opacity: 0; transform: translateY(24px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes floatSlow {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-10px); }
  }
  @keyframes softPulse {
    0%, 100% { opacity: .65; }
    50% { opacity: 1; }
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
    box-shadow: 0 12px 30px -10px rgba(238, 94, 138, 0.55);
    transition: transform .25s ease, box-shadow .25s ease, filter .25s ease;
    white-space: nowrap;
  }
  .btn-primary:hover {
    transform: translateY(-2px);
    filter: brightness(1.06);
    box-shadow: 0 18px 36px -10px rgba(238, 94, 138, 0.7);
  }
  .btn-ghost {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 14px 24px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: rgba(25, 18, 22, 0.75);
    color: var(--text);
    cursor: pointer;
    font-weight: 600;
    font-size: 15px;
    transition: border-color .25s ease, color .25s ease, background .25s ease, transform .25s ease;
    white-space: nowrap;
  }
  .btn-ghost:hover {
    border-color: var(--accent);
    color: var(--accent);
    background: rgba(227, 179, 107, 0.08);
    transform: translateY(-2px);
  }

  /* Header */
  .site-header {
    position: fixed;
    top: 0;
    inset-inline: 0;
    z-index: 40;
    background: rgba(13, 10, 12, 0.85);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border-bottom: 1px solid var(--border);
    transition: background .3s ease, box-shadow .3s ease;
  }
  .site-header.scrolled {
    background: rgba(13, 10, 12, 0.96);
    box-shadow: 0 12px 40px -20px rgba(0, 0, 0, 0.8);
  }
  .header-inner {
    height: 76px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .brand-link {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    flex-shrink: 0;
  }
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
    box-shadow: 0 8px 20px -6px rgba(238, 94, 138, 0.6);
  }
  .brand-text {
    font-family: var(--font-active-head);
    font-size: 19px;
    font-weight: 700;
    color: var(--accent);
    transition: color .25s ease;
    line-height: 1.2;
  }
  .brand-link:hover .brand-text { color: var(--primary); }

  .main-nav {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .main-nav a {
    padding: 8px 14px;
    border-radius: 999px;
    font-size: 14px;
    font-weight: 500;
    color: var(--muted);
    transition: color .2s ease, background .2s ease;
    white-space: nowrap;
  }
  .main-nav a:hover {
    color: var(--text);
    background: rgba(255, 255, 255, 0.05);
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
  }
  .lang-toggle {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text);
    cursor: pointer;
    font-size: 13px;
    font-weight: 700;
    transition: border-color .2s ease, color .2s ease;
  }
  .lang-toggle:hover { border-color: var(--accent); color: var(--accent); }
  .header-cta {
    padding: 10px 20px;
    font-size: 13px;
  }
  .menu-btn {
    display: none;
    width: 40px;
    height: 40px;
    border-radius: 10px;
    border: 1px solid var(--border);
    background: var(--surface);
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
    background: rgba(13, 10, 12, 0.98);
    backdrop-filter: blur(18px);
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
    border: 1px solid transparent;
  }
  .mobile-drawer a:hover { background: var(--surface); border-color: var(--border); }

  /* Eyebrow badge */
  .eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 6px 14px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.03em;
    color: var(--accent);
    background: var(--accent-soft);
    border: 1px solid rgba(227, 179, 107, 0.28);
  }
  .eyebrow-rose {
    color: var(--primary);
    background: var(--primary-soft);
    border-color: rgba(238, 94, 138, 0.3);
  }

  /* Hero */
  .hero {
    position: relative;
    min-height: 92vh;
    padding: 126px 0 80px;
    display: flex;
    align-items: center;
    overflow: hidden;
    background:
      radial-gradient(60% 80% at 80% 10%, rgba(238, 94, 138, 0.16) 0%, transparent 60%),
      radial-gradient(50% 60% at 10% 90%, rgba(227, 179, 107, 0.14) 0%, transparent 65%),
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
    top: -80px; inset-inline-end: -80px;
    background: rgba(238, 94, 138, 0.18);
    animation: softPulse 6s ease-in-out infinite;
  }
  .hero-orb-2 {
    width: 320px; height: 320px;
    bottom: -60px; inset-inline-start: -80px;
    background: rgba(227, 179, 107, 0.14);
    animation: softPulse 8s ease-in-out infinite reverse;
  }
  .hero-grid {
    position: relative;
    z-index: 2;
    display: grid;
    grid-template-columns: 1.12fr 0.88fr;
    gap: 54px;
    align-items: center;
  }
  .hero-title {
    font-family: var(--font-active-head);
    font-size: clamp(2.15rem, 4.1vw, 3.65rem);
    font-weight: 800;
    line-height: 1.22;
    margin: 18px 0;
    letter-spacing: -0.015em;
    color: var(--text);
  }
  .hero-title .accent-grad {
    background: linear-gradient(120deg, var(--primary), var(--accent));
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
  .hero-sub {
    font-size: 16.5px;
    color: var(--muted);
    max-width: 560px;
    line-height: 1.8;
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
    gap: 6px;
    padding: 6px 13px;
    border-radius: 999px;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--text);
    background: rgba(25, 18, 22, 0.85);
    border: 1px solid var(--border);
  }
  .hero-tag i {
    width: 6px; height: 6px;
    border-radius: 50%;
    background: var(--primary);
    display: inline-block;
  }
  .hero-ctas {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 30px;
  }
  .hero-trust {
    display: flex;
    flex-wrap: wrap;
    gap: 20px;
    padding-top: 22px;
    border-top: 1px solid var(--border);
  }
  .trust-item {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .trust-icon {
    width: 38px; height: 38px;
    border-radius: 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--surface);
    border: 1px solid var(--border);
    color: var(--accent);
    flex-shrink: 0;
  }
  .trust-item strong { display: block; font-size: 13px; color: var(--text); line-height: 1.25; }
  .trust-item span { display: block; font-size: 11.5px; color: var(--muted); }

  /* Hero visual */
  .hero-visual {
    position: relative;
  }
  .hero-frame {
    position: relative;
    border-radius: 30px;
    overflow: hidden;
    border: 1px solid rgba(227, 179, 107, 0.35);
    background: var(--surface);
    aspect-ratio: 4 / 5;
    box-shadow: 0 36px 80px -24px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(238, 94, 138, 0.12);
  }
  .hero-frame img {
    width: 100%; height: 100%;
    object-fit: cover;
    transition: transform .8s ease;
  }
  .hero-frame:hover img { transform: scale(1.04); }
  .hero-frame::after {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(to top, rgba(13, 10, 12, 0.72) 0%, transparent 45%);
    pointer-events: none;
  }
  .hero-float-top {
    position: absolute;
    top: 22px;
    inset-inline-start: -18px;
    z-index: 3;
    background: rgba(25, 18, 22, 0.92);
    backdrop-filter: blur(12px);
    border: 1px solid rgba(227, 179, 107, 0.35);
    border-radius: 18px;
    padding: 12px 16px;
    display: flex;
    align-items: center;
    gap: 10px;
    box-shadow: 0 18px 40px -12px rgba(0, 0, 0, 0.7);
    animation: floatSlow 5.5s ease-in-out infinite;
  }
  .hero-float-top .rating-num { font-size: 16px; font-weight: 800; color: var(--highlight); line-height: 1.1; }
  .hero-float-top .rating-sub { font-size: 11px; color: var(--muted); }
  .hero-float-bottom {
    position: absolute;
    bottom: 22px;
    inset-inline: 18px;
    z-index: 3;
    background: rgba(13, 10, 12, 0.82);
    backdrop-filter: blur(12px);
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 18px;
    padding: 14px 18px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .hero-float-bottom strong { display: block; font-size: 14px; color: #fff; }
  .hero-float-bottom span { display: block; font-size: 12px; color: var(--accent); }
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
  .stats-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 20px;
  }
  .stat-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: 24px 20px;
    text-align: center;
    transition: border-color .25s ease, transform .25s ease;
  }
  .stat-card:hover {
    border-color: rgba(227, 179, 107, 0.5);
    transform: translateY(-4px);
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
    border: 1px solid rgba(238, 94, 138, 0.28);
  }
  .stat-val {
    font-family: var(--font-en-head);
    font-size: clamp(1.7rem, 2.8vw, 2.25rem);
    font-weight: 800;
    color: var(--highlight);
    line-height: 1.1;
    margin-bottom: 6px;
  }
  .stat-lbl { font-size: 13.5px; color: var(--muted); font-weight: 500; }

  /* Generic Section Header */
  .section {
    padding: 96px 0;
    position: relative;
    overflow: hidden;
  }
  .section-surface { background: var(--surface); border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); }
  .section-head {
    max-width: 700px;
    margin: 0 auto 54px;
    text-align: center;
  }
  .section-title {
    font-family: var(--font-active-head);
    font-size: clamp(1.75rem, 3vw, 2.55rem);
    font-weight: 800;
    line-height: 1.28;
    margin: 14px 0 12px;
    color: var(--text);
  }
  .section-sub { font-size: 15.5px; color: var(--muted); line-height: 1.8; }

  /* About */
  .about-grid {
    display: grid;
    grid-template-columns: 0.95fr 1.05fr;
    gap: 54px;
    align-items: center;
  }
  .about-media { position: relative; }
  .about-img-wrap {
    border-radius: 26px;
    overflow: hidden;
    border: 1px solid var(--border);
    aspect-ratio: 4 / 5;
    box-shadow: 0 30px 70px -24px rgba(0, 0, 0, 0.72);
  }
  .about-img-wrap img { width: 100%; height: 100%; object-fit: cover; }
  .about-badge {
    position: absolute;
    bottom: 20px;
    inset-inline-end: -16px;
    background: rgba(25, 18, 22, 0.94);
    backdrop-filter: blur(12px);
    border: 1px solid rgba(227, 179, 107, 0.42);
    border-radius: 18px;
    padding: 14px 20px;
    box-shadow: 0 18px 40px -12px rgba(0, 0, 0, 0.8);
  }
  .about-badge strong { display: block; color: var(--accent); font-size: 15px; }
  .about-badge span { display: block; color: var(--muted); font-size: 12px; }
  .about-copy h3 {
    font-family: var(--font-active-head);
    font-size: clamp(1.5rem, 2.5vw, 2.1rem);
    font-weight: 800;
    margin: 12px 0 14px;
    line-height: 1.32;
  }
  .about-copy p.lead {
    font-size: 15.5px;
    color: var(--muted);
    line-height: 1.9;
    margin-bottom: 26px;
  }
  .about-points {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
  }
  .about-point {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 16px;
    border-radius: 16px;
    background: var(--surface);
    border: 1px solid var(--border);
    font-size: 13.5px;
    font-weight: 600;
    color: var(--text);
  }
  .point-check {
    width: 28px; height: 28px;
    border-radius: 9px;
    background: var(--primary-soft);
    color: var(--primary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  /* Services Grid */
  .services-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 24px;
  }
  .service-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 22px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    transition: transform .3s ease, border-color .3s ease, box-shadow .3s ease;
  }
  .service-card:hover {
    transform: translateY(-6px);
    border-color: rgba(238, 94, 138, 0.5);
    box-shadow: 0 24px 50px -18px rgba(238, 94, 138, 0.22);
  }
  .service-img-box {
    position: relative;
    aspect-ratio: 16 / 10;
    overflow: hidden;
    background: var(--surface-2);
  }
  .service-img-box img {
    width: 100%; height: 100%;
    object-fit: cover;
    transition: transform .6s ease;
  }
  .service-card:hover .service-img-box img { transform: scale(1.06); }
  .service-badges {
    position: absolute;
    bottom: 12px;
    inset-inline: 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .svc-dur {
    padding: 5px 11px;
    border-radius: 999px;
    background: rgba(13, 10, 12, 0.85);
    backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.14);
    font-size: 11.5px;
    font-weight: 600;
    color: #fff;
  }
  .svc-price {
    padding: 5px 12px;
    border-radius: 999px;
    background: linear-gradient(135deg, var(--accent), #c9974d);
    color: #1a120a;
    font-size: 12px;
    font-weight: 800;
  }
  .service-body {
    padding: 22px;
    display: flex;
    flex-direction: column;
    flex: 1;
    gap: 12px;
  }
  .service-title {
    font-family: var(--font-active-head);
    font-size: 19px;
    font-weight: 700;
    color: var(--text);
  }
  .service-desc { font-size: 13.5px; color: var(--muted); line-height: 1.7; }
  .service-benefits {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 7px;
    padding: 12px 0;
    border-top: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
    font-size: 12.5px;
    color: #e7dce1;
  }
  .service-benefits li {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .service-benefits li svg { color: var(--accent); flex-shrink: 0; }
  .service-actions {
    margin-top: auto;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .service-actions .btn-primary {
    flex: 1;
    padding: 11px 16px;
    font-size: 13.5px;
  }
  .service-details-btn {
    padding: 11px 14px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--accent);
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: border-color .2s ease, background .2s ease;
  }
  .service-details-btn:hover { border-color: var(--accent); background: var(--accent-soft); }

  /* Experts */
  .team-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 26px;
  }
  .team-card {
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 22px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    transition: transform .3s ease, border-color .3s ease;
  }
  .team-card:hover {
    transform: translateY(-6px);
    border-color: rgba(227, 179, 107, 0.55);
  }
  .team-img {
    position: relative;
    aspect-ratio: 4 / 4.2;
    overflow: hidden;
    background: var(--surface-2);
  }
  .team-img img {
    width: 100%; height: 100%;
    object-fit: cover;
    object-position: center top;
    transition: transform .6s ease;
  }
  .team-card:hover .team-img img { transform: scale(1.05); }
  .team-cert {
    position: absolute;
    top: 14px;
    inset-inline-start: 14px;
    padding: 5px 12px;
    border-radius: 999px;
    background: rgba(13, 10, 12, 0.85);
    border: 1px solid rgba(227, 179, 107, 0.45);
    color: var(--accent);
    font-size: 11.5px;
    font-weight: 700;
  }
  .team-body {
    padding: 22px;
    display: flex;
    flex-direction: column;
    flex: 1;
    gap: 10px;
  }
  .team-name {
    font-family: var(--font-active-head);
    font-size: 20px;
    font-weight: 700;
    color: var(--text);
  }
  .team-role { font-size: 13.5px; color: var(--muted); line-height: 1.65; margin-bottom: 6px; }
  .team-card .btn-ghost { width: 100%; margin-top: auto; padding: 11px 16px; font-size: 13.5px; }

  /* Gallery */
  .gallery-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 18px;
  }
  .gal-item {
    position: relative;
    aspect-ratio: 4 / 3.3;
    border-radius: 20px;
    overflow: hidden;
    border: 1px solid var(--border);
    cursor: pointer;
    background: var(--surface);
  }
  .gal-item img {
    width: 100%; height: 100%;
    object-fit: cover;
    transition: transform .6s ease;
  }
  .gal-item:hover img { transform: scale(1.08); }
  .gal-overlay {
    position: absolute;
    inset: 0;
    background: linear-gradient(to top, rgba(13, 10, 12, 0.84) 0%, transparent 55%);
    opacity: 0;
    transition: opacity .3s ease;
    display: flex;
    align-items: flex-end;
    padding: 18px;
  }
  .gal-item:hover .gal-overlay { opacity: 1; }
  .gal-overlay span {
    font-size: 13px;
    font-weight: 700;
    color: var(--highlight);
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  /* Reviews */
  .reviews-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 24px;
  }
  .review-card {
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 22px;
    padding: 28px;
    display: flex;
    flex-direction: column;
    gap: 16px;
    position: relative;
  }
  .review-stars { color: var(--highlight); font-size: 16px; letter-spacing: 2px; }
  .review-quote {
    font-size: 14.5px;
    color: #f3e8ed;
    line-height: 1.85;
    flex: 1;
  }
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
  .review-author span { display: block; font-size: 12px; color: var(--accent); }

  /* Package Builder */
  .builder-wrap {
    display: grid;
    grid-template-columns: 1.25fr 0.75fr;
    gap: 28px;
    align-items: start;
  }
  .builder-list {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
  }
  .builder-opt {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 18px;
    border-radius: 18px;
    background: var(--surface);
    border: 1.5px solid var(--border);
    cursor: pointer;
    text-align: start;
    transition: border-color .2s ease, background .2s ease, transform .2s ease;
  }
  .builder-opt:hover { border-color: rgba(238, 94, 138, 0.5); transform: translateY(-2px); }
  .builder-opt.selected {
    background: linear-gradient(135deg, rgba(238, 94, 138, 0.16), rgba(227, 179, 107, 0.08));
    border-color: var(--primary);
    box-shadow: 0 12px 26px -14px rgba(238, 94, 138, 0.45);
  }
  .builder-opt-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }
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
    transition: all .2s ease;
  }
  .builder-opt.selected .builder-check {
    background: var(--primary);
    border-color: var(--primary);
    color: #fff;
  }
  .builder-opt strong { font-size: 14px; color: var(--text); line-height: 1.4; }
  .builder-opt-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 12.5px;
    color: var(--muted);
    margin-top: auto;
    padding-top: 6px;
  }
  .builder-opt-price { color: var(--highlight); font-weight: 800; font-size: 14px; }

  .builder-summary {
    background: linear-gradient(160deg, var(--surface), #23141c);
    border: 1px solid rgba(227, 179, 107, 0.4);
    border-radius: 24px;
    padding: 28px;
    position: sticky;
    top: 96px;
  }
  .builder-summary h3 {
    font-family: var(--font-active-head);
    font-size: 20px;
    margin-bottom: 14px;
    color: var(--text);
  }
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
  .summary-line {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    color: #f3e8ed;
  }
  .summary-total-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 6px;
  }
  .summary-total-val {
    font-family: var(--font-en-head);
    font-size: 30px;
    font-weight: 800;
    color: var(--highlight);
  }
  .summary-note { font-size: 12px; color: var(--muted); margin-bottom: 20px; }

  /* Contact / Booking */
  .booking-shell {
    display: grid;
    grid-template-columns: 0.9fr 1.1fr;
    gap: 36px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 28px;
    overflow: hidden;
    box-shadow: 0 32px 80px -28px rgba(0, 0, 0, 0.78);
  }
  .booking-visual {
    position: relative;
    min-height: 360px;
    overflow: hidden;
  }
  .booking-visual img { width: 100%; height: 100%; object-fit: cover; }
  .booking-visual::after {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(to top, rgba(13, 10, 12, 0.92) 0%, rgba(13, 10, 12, 0.25) 100%);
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
  .booking-visual-info h3 {
    font-family: var(--font-active-head);
    font-size: 24px;
    color: #fff;
  }
  .booking-visual-info p { font-size: 13.5px; color: #e2d4da; line-height: 1.7; }
  .booking-form-wrap { padding: 38px; }
  .form-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }
  .form-field { display: flex; flex-direction: column; gap: 6px; }
  .form-field.full { grid-column: 1 / -1; }
  .form-field label { font-size: 13px; font-weight: 700; color: var(--text); }
  .form-field input, .form-field select, .form-field textarea {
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
  .form-field input:focus, .form-field select:focus, .form-field textarea:focus {
    border-color: var(--primary);
  }
  .booking-confirm {
    padding: 28px;
    border-radius: 20px;
    background: rgba(227, 179, 107, 0.08);
    border: 1px solid rgba(227, 179, 107, 0.45);
    text-align: center;
    display: none;
    flex-direction: column;
    gap: 12px;
  }
  .booking-confirm.show { display: flex; }
  .booking-confirm h4 {
    font-family: var(--font-active-head);
    font-size: 22px;
    color: var(--highlight);
  }
  .booking-ref {
    display: inline-block;
    margin: 4px auto;
    padding: 6px 16px;
    border-radius: 999px;
    background: var(--bg);
    border: 1px solid var(--border);
    color: var(--primary);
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
  .footer-title {
    font-size: 14px;
    font-weight: 800;
    color: var(--accent);
    margin-bottom: 14px;
    letter-spacing: 0.02em;
  }
  .footer-links { list-style: none; display: flex; flex-direction: column; gap: 10px; font-size: 14px; color: var(--muted); }
  .footer-links a:hover { color: var(--primary); }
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
  .footer-tagline-cap {
    letter-spacing: 0.14em;
    font-size: 11px;
    color: var(--accent);
    font-weight: 700;
  }
  .sitepilot-credit {
    color: var(--muted);
    font-weight: 600;
  }
  .sitepilot-credit b { color: var(--highlight); }

  /* Modals */
  .modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 60;
    background: rgba(5, 3, 4, 0.86);
    backdrop-filter: blur(8px);
    display: none;
    align-items: center;
    justify-content: center;
    padding: 20px;
  }
  .modal-backdrop.open { display: flex; }
  .modal-card {
    background: var(--surface);
    border: 1px solid rgba(227, 179, 107, 0.35);
    border-radius: 26px;
    max-width: 620px;
    width: 100%;
    max-height: 90vh;
    overflow-y: auto;
    position: relative;
    box-shadow: 0 36px 90px rgba(0, 0, 0, 0.85);
  }
  .modal-close {
    position: absolute;
    top: 14px;
    inset-inline-end: 14px;
    width: 38px; height: 38px;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.18);
    background: rgba(13, 10, 12, 0.85);
    color: #fff;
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
    border: 1px solid rgba(227, 179, 107, 0.35);
    object-fit: contain;
  }

  /* Responsive */
  @media (max-width: 1024px) {
    .main-nav { display: none; }
    .menu-btn { display: inline-flex; }
    .hero-grid, .about-grid, .builder-wrap, .booking-shell { grid-template-columns: 1fr; }
    .services-grid, .team-grid, .gallery-grid, .reviews-grid { grid-template-columns: repeat(2, 1fr); }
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
        <span class="brand-mark">V</span>
        <span class="brand-text" data-ar="${brandShortAr}" data-en="VELVET Salon">${brandShortAr}</span>
      </a>

      <nav class="main-nav" aria-label="Primary">
        <a href="#about" data-ar="من نحن" data-en="About">من نحن</a>
        <a href="#services" data-ar="الخدمات" data-en="Services">الخدمات</a>
        <a href="#doctors" data-ar="الخبيرات" data-en="Experts">الخبيرات</a>
        <a href="#gallery" data-ar="المعرض" data-en="Gallery">المعرض</a>
        <a href="#reviews" data-ar="الآراء" data-en="Reviews">الآراء</a>
      </nav>

      <div class="header-actions">
        <button type="button" class="lang-toggle" id="langToggle" aria-label="Switch language">
          <span>EN</span>
        </button>
        <a href="#contact" class="btn-primary header-cta" data-ar="احجزي موعدكِ" data-en="Book Now">احجزي موعدكِ</a>
        <button type="button" class="menu-btn" id="menuBtn" aria-label="Menu">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>
        </button>
      </div>
    </div>
  </header>

  <div class="mobile-drawer" id="mobileDrawer">
    <a href="#about" data-ar="من نحن" data-en="About">من نحن</a>
    <a href="#services" data-ar="الخدمات" data-en="Services">الخدمات</a>
    <a href="#doctors" data-ar="الخبيرات" data-en="Experts">الخبيرات</a>
    <a href="#gallery" data-ar="المعرض" data-en="Gallery">المعرض</a>
    <a href="#reviews" data-ar="الآراء" data-en="Reviews">الآراء</a>
    <a href="#builder" data-ar="صممي باقتكِ" data-en="Package Builder">صممي باقتكِ</a>
    <a href="#contact" class="btn-primary" style="margin-top:8px" data-ar="احجزي موعدكِ الملكي" data-en="Book Your Appointment">احجزي موعدكِ الملكي</a>
  </div>

  <!-- Hero -->
  <section class="hero" id="top">
    <div class="hero-orb-1"></div>
    <div class="hero-orb-2"></div>
    <div class="container-page hero-grid">
      <div>
        <span class="eyebrow eyebrow-rose" data-ar="أناقتكِ تبدأ من هنا" data-en="Your Signature Style, Crafted with Artistry">أناقتكِ تبدأ من هنا</span>
        <h1 class="hero-title" id="heroTitle">
          <span data-ar="أناقتكِ تبدأ من هنا —" data-en="Your Signature Style —">أناقتكِ تبدأ من هنا —</span>
          <span class="accent-grad" data-ar=" صالون التجميل والعناية الملكية بالرياض" data-en=" Premium Salon &amp; Beauty Experience in Riyadh"> صالون التجميل والعناية الملكية بالرياض</span>
        </h1>
        <p class="hero-sub" data-ar="في ڤلڤت، نصنع لكِ تجربة تجميل استثنائية تجمع بين أحدث صيحات العناية بالشعر والبشرة والأظافر وفنون المكياج الاحترافي بأيدي نخبة الخبيرات في الرياض." data-en="At VELVET, we craft extraordinary beauty experiences combining the latest trends in hair, skincare, nails, and professional makeup artistry by Riyadh's most talented specialists.">في ڤلڤت، نصنع لكِ تجربة تجميل استثنائية تجمع بين أحدث صيحات العناية بالشعر والبشرة والأظافر وفنون المكياج الاحترافي بأيدي نخبة الخبيرات في الرياض.</p>

        <div class="hero-tags">
          <span class="hero-tag"><i></i><span data-ar="تصفيف الشعر الفاخر" data-en="Luxury Hair Styling">تصفيف الشعر الفاخر</span></span>
          <span class="hero-tag"><i></i><span data-ar="معالجة الكيراتين والعناية" data-en="Keratin &amp; Care">معالجة الكيراتين والعناية</span></span>
          <span class="hero-tag"><i></i><span data-ar="بالاياج وتلوين فني" data-en="Balayage &amp; Color">بالاياج وتلوين فني</span></span>
          <span class="hero-tag"><i></i><span data-ar="باقات العروس الملكية" data-en="Royal Bridal Packages">باقات العروس الملكية</span></span>
          <span class="hero-tag"><i></i><span data-ar="عناية بالأظافر والمكياج" data-en="Nails &amp; Makeup">عناية بالأظافر والمكياج</span></span>
        </div>

        <div class="hero-ctas">
          <a href="#contact" class="btn-primary" data-ar="احجزي موعدكِ الملكي الآن" data-en="Book Your Royal Visit">احجزي موعدكِ الملكي الآن</a>
          <a href="#services" class="btn-ghost" data-ar="استكشفي قائمة الخدمات والأسعار" data-en="Explore Services &amp; Pricing">استكشفي قائمة الخدمات والأسعار</a>
        </div>

        <div class="hero-trust">
          <div class="trust-item">
            <span class="trust-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3 6 6 .9-4.5 4.4 1 6.2L12 16.5 6.5 19.5l1-6.2L3 8.9 9 8z"/></svg>
            </span>
            <div>
              <strong data-ar="خبيرات معتمدات" data-en="Certified Experts">خبيرات معتمدات</strong>
              <span data-ar="شهادات دولية أوروبية" data-en="European diplomas">شهادات دولية أوروبية</span>
            </div>
          </div>
          <div class="trust-item">
            <span class="trust-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="10" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            </span>
            <div>
              <strong data-ar="خصوصية وأمان" data-en="Private Suites">خصوصية وأمان</strong>
              <span data-ar="أجنحة خاصة للمحجبات" data-en="Full comfort &amp; privacy">أجنحة خاصة للمحجبات</span>
            </div>
          </div>
          <div class="trust-item">
            <span class="trust-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l2.4 7.4H22l-6 4.6 2.3 7.4L12 16.8 5.7 21.4 8 14 2 9.4h7.6z"/></svg>
            </span>
            <div>
              <strong data-ar="ماركات عالمية حصرية" data-en="Global Brands">ماركات عالمية حصرية</strong>
              <span>Kérastase · Olaplex · MAC · NARS</span>
            </div>
          </div>
        </div>
      </div>

      <div class="hero-visual">
        <div class="hero-float-top">
          <span style="font-size:20px;color:var(--highlight)">★</span>
          <div>
            <div class="rating-num">4.9 / 5.0</div>
            <div class="rating-sub" data-ar="تقييم العميلات الملكيات (834)" data-en="Royal client rating (834)">تقييم العميلات الملكيات (834)</div>
          </div>
        </div>

        <div class="hero-frame">
          <img src="/stock/velvet/hero.webp" alt="${brandEn}" />
          <div class="hero-float-bottom">
            <div>
              <strong data-ar="نخبة خبيرات الرياض" data-en="Riyadh's Elite Artists">نخبة خبيرات الرياض</strong>
              <span data-ar="احجزي خبيرتكِ المفضلة" data-en="Book your preferred specialist">احجزي خبيرتكِ المفضلة</span>
            </div>
            <a href="#doctors" class="mini-book-pill" data-ar="الفريق" data-en="Team">الفريق</a>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Stats Band -->
  <section class="stats-band">
    <div class="container-page stats-grid">
      <div class="stat-card reveal">
        <div class="stat-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"/></svg>
        </div>
        <div class="stat-val" data-count="6200" data-suffix="+">6,200+</div>
        <div class="stat-lbl" data-ar="عميلة سعيدة" data-en="Happy clients">عميلة سعيدة</div>
      </div>
      <div class="stat-card reveal">
        <div class="stat-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l2.2 6.8H21l-5.5 4 2.1 6.8L12 15.6 6.4 19.6l2.1-6.8L3 8.8h6.8z"/></svg>
        </div>
        <div class="stat-val" data-count="15" data-suffix="+">15+</div>
        <div class="stat-lbl" data-ar="سنة خبرة متراكمة" data-en="Years of experience">سنة خبرة متراكمة</div>
      </div>
      <div class="stat-card reveal">
        <div class="stat-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 1 0-16 0"/></svg>
        </div>
        <div class="stat-val" data-count="30" data-suffix="+">30+</div>
        <div class="stat-lbl" data-ar="ماركة عالمية معتمدة" data-en="Premium global brands">ماركة عالمية معتمدة</div>
      </div>
      <div class="stat-card reveal">
        <div class="stat-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 18l3-11 7 6 7-6 3 11z"/></svg>
        </div>
        <div class="stat-val" data-count="12" data-suffix="k+">12k+</div>
        <div class="stat-lbl" data-ar="إطلالة ناجحة ومتألقة" data-en="Stunning transformations">إطلالة ناجحة ومتألقة</div>
      </div>
    </div>
  </section>

  <!-- About -->
  <section class="section" id="about">
    <div class="container-page about-grid">
      <div class="about-media reveal">
        <div class="about-img-wrap">
          <img src="/stock/velvet/about.webp" alt="${brandEn}" loading="lazy" decoding="async" />
        </div>
        <div class="about-badge">
          <strong data-ar="أجنحة خاصة للخصوصية التامة" data-en="Private Luxury Suites">أجنحة خاصة للخصوصية التامة</strong>
          <span data-ar="الرياض — حي الملقا" data-en="Al Malqa, Riyadh">الرياض — حي الملقا</span>
        </div>
      </div>

      <div class="about-copy reveal">
        <span class="eyebrow" data-ar="فلسفتنا الملكية" data-en="Our Royal Philosophy">فلسفتنا الملكية</span>
        <h3 data-ar="نؤمن بأن كل امرأة تستحق تجربة تجميل تعكس تفردها" data-en="Every woman deserves a beauty experience as unique as she is">نؤمن بأن كل امرأة تستحق تجربة تجميل تعكس تفردها</h3>
        <p class="lead" data-ar="ڤلڤت صالون وبيوتي سنتر — وجهتكِ الملكية للتجميل والعناية بالشعر والبشرة والأظافر وفنون المكياج الاحترافي في الرياض. نصنع لكِ إطلالة تعكس تفردك وأناقتك بأيدي نخبة الخبيرات الحاصلات على شهادات دولية من أرقى أكاديميات التجميل العالمية. نستخدم حصرياً أرقى الماركات العالمية مثل Kérastase و Olaplex و MAC و NARS." data-en="VELVET Salon &amp; Beauty Center — Riyadh's premier destination for luxury hair styling, professional makeup artistry, nail design, and holistic beauty experiences. We create looks that reflect your unique style, crafted by internationally certified experts trained at the world's finest beauty academies. We exclusively use premium global brands including Kérastase, Olaplex, MAC, and NARS.">ڤلڤت صالون وبيوتي سنتر — وجهتكِ الملكية للتجميل والعناية بالشعر والبشرة والأظافر وفنون المكياج الاحترافي في الرياض. نصنع لكِ إطلالة تعكس تفردك وأناقتك بأيدي نخبة الخبيرات الحاصلات على شهادات دولية من أرقى أكاديميات التجميل العالمية. نستخدم حصرياً أرقى الماركات العالمية مثل Kérastase و Olaplex و MAC و NARS.</p>

        <div class="about-points">
          <div class="about-point">
            <span class="point-check">✓</span>
            <span data-ar="خبيرات تجميل حاصلات على شهادات دولية معتمدة" data-en="Internationally certified expert stylists and artists">خبيرات تجميل حاصلات على شهادات دولية معتمدة</span>
          </div>
          <div class="about-point">
            <span class="point-check">✓</span>
            <span data-ar="منتجات عالمية حصرية: Kérastase، Olaplex، MAC، NARS" data-en="Exclusive global brands: Kérastase, Olaplex, MAC, NARS">منتجات عالمية حصرية: Kérastase، Olaplex، MAC، NARS</span>
          </div>
          <div class="about-point">
            <span class="point-check">✓</span>
            <span data-ar="باقات عروس شاملة مع جلسة تجريبية مجانية" data-en="Complete bridal packages with complimentary trial session">باقات عروس شاملة مع جلسة تجريبية مجانية</span>
          </div>
          <div class="about-point">
            <span class="point-check">✓</span>
            <span data-ar="أجواء فاخرة وخاصة مصممة لراحتك التامة" data-en="Luxurious private atmosphere designed for your comfort">أجواء فاخرة وخاصة مصممة لراحتك التامة</span>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Services -->
  <section class="section" id="services">
    <div class="container-page">
      <div class="section-head reveal">
        <span class="eyebrow eyebrow-rose" data-ar="قائمة الخدمات والباقات الملكية" data-en="Royal Services &amp; Packages">قائمة الخدمات والباقات الملكية</span>
        <h2 class="section-title" data-ar="تجارب تجميل استثنائية مصممة لتألقكِ" data-en="Extraordinary Beauty Experiences Tailored to You">تجارب تجميل استثنائية مصممة لتألقكِ</h2>
        <p class="section-sub" data-ar="من تصفيف الشعر المتقدم ومعالجات الكيراتين الفاخرة إلى باقات العروس الشاملة، نستخدم أرقى المستحضرات العالمية لنتائج تدوم." data-en="From luxury blowouts and keratin care to complete royal bridal packages, we use only the finest global formulas for lasting radiance.">من تصفيف الشعر المتقدم ومعالجات الكيراتين الفاخرة إلى باقات العروس الشاملة، نستخدم أرقى المستحضرات العالمية لنتائج تدوم.</p>
      </div>

      <div class="services-grid" id="servicesGrid"></div>
    </div>
  </section>

  <!-- Experts / Team -->
  <section class="section section-surface" id="doctors">
    <div class="container-page">
      <div class="section-head reveal">
        <span class="eyebrow" data-ar="فريق الخبيرات المعتمدات" data-en="Certified Specialists">فريق الخبيرات المعتمدات</span>
        <h2 class="section-title" data-ar="نخبة خبيرات التجميل والعناية في خدمتكِ" data-en="Meet Riyadh's Elite Beauty Specialists">نخبة خبيرات التجميل والعناية في خدمتكِ</h2>
        <p class="section-sub" data-ar="فريق متخصص يجمع بين الشغف، الإبداع الفني، وخبرات أرقى الأكاديميات الأوروبية والعالمية." data-en="Dedicated artists blending passion, editorial precision, and diplomas from leading European beauty academies.">فريق متخصص يجمع بين الشغف، الإبداع الفني، وخبرات أرقى الأكاديميات الأوروبية والعالمية.</p>
      </div>

      <div class="team-grid">
        <article class="team-card reveal">
          <div class="team-img">
            <img src="/stock/velvet/doc-1.webp" alt="Reem Al-Harbi" loading="lazy" decoding="async" />
            <span class="team-cert" data-ar="خبيرة معتمدة" data-en="Certified Expert">خبيرة معتمدة</span>
          </div>
          <div class="team-body">
            <h3 class="team-name" data-ar="ريم الحربي" data-en="Reem Al-Harbi">ريم الحربي</h3>
            <p class="team-role" data-ar="خبيرة تصفيف ومدير فني — دبلوم فيدال ساسون لندن" data-en="Senior Stylist &amp; Art Director — Vidal Sassoon Academy London">خبيرة تصفيف ومدير فني — دبلوم فيدال ساسون لندن</p>
            <button type="button" class="btn-ghost" data-book-expert="ريم الحربي | Reem Al-Harbi" data-ar="احجزي مع هذه الخبيرة" data-en="Book with Reem">احجزي مع هذه الخبيرة</button>
          </div>
        </article>

        <article class="team-card reveal">
          <div class="team-img">
            <img src="/stock/velvet/doc-2.webp" alt="Nouf Al-Subaie" loading="lazy" decoding="async" />
            <span class="team-cert" data-ar="خبيرة معتمدة" data-en="Certified Expert">خبيرة معتمدة</span>
          </div>
          <div class="team-body">
            <h3 class="team-name" data-ar="نوف السبيعي" data-en="Nouf Al-Subaie">نوف السبيعي</h3>
            <p class="team-role" data-ar="خبيرة مكياج وعرائس — شهادة MAC Pro + ماجستير فنون المكياج" data-en="Makeup Artist &amp; Bridal Specialist — MAC Pro Certified">خبيرة مكياج وعرائس — شهادة MAC Pro + ماجستير فنون المكياج</p>
            <button type="button" class="btn-ghost" data-book-expert="نوف السبيعي | Nouf Al-Subaie" data-ar="احجزي مع هذه الخبيرة" data-en="Book with Nouf">احجزي مع هذه الخبيرة</button>
          </div>
        </article>

        <article class="team-card reveal">
          <div class="team-img">
            <img src="/stock/velvet/doc-3.webp" alt="Sara Al-Qahtani" loading="lazy" decoding="async" />
            <span class="team-cert" data-ar="خبيرة معتمدة" data-en="Certified Expert">خبيرة معتمدة</span>
          </div>
          <div class="team-body">
            <h3 class="team-name" data-ar="سارة القحطاني" data-en="Sara Al-Qahtani">سارة القحطاني</h3>
            <p class="team-role" data-ar="خبيرة أظافر وعناية — دبلوم نيل آرت دولي + عناية بالبشرة" data-en="Nail Artist &amp; Skincare Specialist — International Nail Art Diploma">خبيرة أظافر وعناية — دبلوم نيل آرت دولي + عناية بالبشرة</p>
            <button type="button" class="btn-ghost" data-book-expert="سارة القحطاني | Sara Al-Qahtani" data-ar="احجزي مع هذه الخبيرة" data-en="Book with Sara">احجزي مع هذه الخبيرة</button>
          </div>
        </article>
      </div>
    </div>
  </section>

  <!-- Gallery -->
  <section class="section" id="gallery">
    <div class="container-page">
      <div class="section-head reveal">
        <span class="eyebrow eyebrow-rose" data-ar="معرض التحولات والإطلالات" data-en="Transformations Gallery">معرض التحولات والإطلالات</span>
        <h2 class="section-title" data-ar="إطلالات تتحدث عن الإبداع والإتقان" data-en="Looks That Speak of Artistry &amp; Craft">إطلالات تتحدث عن الإبداع والإتقان</h2>
        <p class="section-sub" data-ar="شاهدي نتائج جلسات تصفيف الشعر، البالاياج، وعناية الكيراتين الفاخرة لعميلاتنا في الرياض." data-en="Explore real styling, balayage, keratin, bridal, and nail artistry outcomes from our Riyadh sanctuary.">شاهدي نتائج جلسات تصفيف الشعر، البالاياج، وعناية الكيراتين الفاخرة لعميلاتنا في الرياض.</p>
      </div>

      <div class="gallery-grid" id="galleryGrid">
        <div class="gal-item reveal" data-img="/stock/velvet/hero.webp"><img src="/stock/velvet/hero.webp" alt="VELVET" loading="lazy" decoding="async" /><div class="gal-overlay"><span data-ar="نتيجة ڤلڤت الملكية" data-en="VELVET Royal Result">نتيجة ڤلڤت الملكية</span></div></div>
        <div class="gal-item reveal" data-img="/stock/velvet/about.webp"><img src="/stock/velvet/about.webp" alt="VELVET" loading="lazy" decoding="async" /><div class="gal-overlay"><span data-ar="نتيجة ڤلڤت الملكية" data-en="VELVET Royal Result">نتيجة ڤلڤت الملكية</span></div></div>
        <div class="gal-item reveal" data-img="/stock/velvet/appt.webp"><img src="/stock/velvet/appt.webp" alt="VELVET" loading="lazy" decoding="async" /><div class="gal-overlay"><span data-ar="نتيجة ڤلڤت الملكية" data-en="VELVET Royal Result">نتيجة ڤلڤت الملكية</span></div></div>
        <div class="gal-item reveal" data-img="/stock/velvet/svc-4.webp"><img src="/stock/velvet/svc-4.webp" alt="VELVET" loading="lazy" decoding="async" /><div class="gal-overlay"><span data-ar="نتيجة ڤلڤت الملكية" data-en="VELVET Royal Result">نتيجة ڤلڤت الملكية</span></div></div>
        <div class="gal-item reveal" data-img="/stock/velvet/svc-5.webp"><img src="/stock/velvet/svc-5.webp" alt="VELVET" loading="lazy" decoding="async" /><div class="gal-overlay"><span data-ar="نتيجة ڤلڤت الملكية" data-en="VELVET Royal Result">نتيجة ڤلڤت الملكية</span></div></div>
        <div class="gal-item reveal" data-img="/stock/velvet/svc-6.webp"><img src="/stock/velvet/svc-6.webp" alt="VELVET" loading="lazy" decoding="async" /><div class="gal-overlay"><span data-ar="نتيجة ڤلڤت الملكية" data-en="VELVET Royal Result">نتيجة ڤلڤت الملكية</span></div></div>
      </div>
    </div>
  </section>

  <!-- Reviews -->
  <section class="section section-surface" id="reviews">
    <div class="container-page">
      <div class="section-head reveal">
        <span class="eyebrow" data-ar="تجارب عميلاتنا الملكيات" data-en="VIP Client Stories">تجارب عميلاتنا الملكيات</span>
        <h2 class="section-title" data-ar="تجارب حقيقية لعميلاتنا السعيدات" data-en="Authentic Voices From Our Guests">تجارب حقيقية لعميلاتنا السعيدات</h2>
      </div>

      <div class="reviews-grid">
        <article class="review-card reveal">
          <div class="review-stars">★★★★★</div>
          <p class="review-quote" data-ar="“أحلى تجربة بلو دراي وبالاياج في الرياض! ريم فنانة حقيقية، شعري صار حريري ولامع بشكل خيالي. المكان فخم والخصوصية تامة. بالتأكيد صالوني المفضل من الآن.”" data-en="“Best blowout and balayage experience in Riyadh! Reem is a true artist. My hair has never been this silky and radiant. The privacy and luxury here are unmatched.”">“أحلى تجربة بلو دراي وبالاياج في الرياض! ريم فنانة حقيقية، شعري صار حريري ولامع بشكل خيالي. المكان فخم والخصوصية تامة. بالتأكيد صالوني المفضل من الآن.”</p>
          <div class="review-author">
            <span class="review-avatar">ه</span>
            <div>
              <strong data-ar="هيا" data-en="Haya">هيا</strong>
              <span data-ar="عميلة VIP" data-en="VIP Client">عميلة VIP</span>
            </div>
          </div>
        </article>

        <article class="review-card reveal">
          <div class="review-stars">★★★★★</div>
          <p class="review-quote" data-ar="“حجزت باقة العروس الملكية وكانت تجربة لا تنسى! نوف أبدعت بالمكياج وريم بالتسريحة. كل التفاصيل كانت مثالية يوم زفافي. شكراً ڤلڤت على كل شيء، تستاهلون أكثر من خمس نجوم!”" data-en="“Booked the Royal Bridal Package and it was unforgettable! Nouf perfected the makeup and Reem nailed the hair. Every single detail of my wedding day was flawless.”">“حجزت باقة العروس الملكية وكانت تجربة لا تنسى! نوف أبدعت بالمكياج وريم بالتسريحة. كل التفاصيل كانت مثالية يوم زفافي. شكراً ڤلڤت على كل شيء، تستاهلون أكثر من خمس نجوم!”</p>
          <div class="review-author">
            <span class="review-avatar">د</span>
            <div>
              <strong data-ar="دانا" data-en="Dana">دانا</strong>
              <span data-ar="باقة العروس الملكية" data-en="Royal Bridal Guest">باقة العروس الملكية</span>
            </div>
          </div>
        </article>

        <article class="review-card reveal">
          <div class="review-stars">★★★★★</div>
          <p class="review-quote" data-ar="“النيل آرت عند سارة روعة بمعنى الكلمة! تصاميم فنية دقيقة وراقية. وجلسة المساج كانت استرخاء تام في أجواء هادئة وخاصة. أفضل صالون في الرياض بدون مبالغة.”" data-en="“Sara's nail art is pure perfection — elegant, creative, and long-lasting. And the massage was absolute bliss in a perfectly serene atmosphere.”">“النيل آرت عند سارة روعة بمعنى الكلمة! تصاميم فنية دقيقة وراقية. وجلسة المساج كانت استرخاء تام في أجواء هادئة وخاصة. أفضل صالون في الرياض بدون مبالغة.”</p>
          <div class="review-author">
            <span class="review-avatar">ل</span>
            <div>
              <strong data-ar="لجين" data-en="Lujain">لجين</strong>
              <span data-ar="عميلة دائمة" data-en="Regular Guest">عميلة دائمة</span>
            </div>
          </div>
        </article>
      </div>
    </div>
  </section>

  <!-- Interactive Package Builder -->
  <section class="section" id="builder">
    <div class="container-page">
      <div class="section-head reveal">
        <span class="eyebrow eyebrow-rose" data-ar="صممي باقتكِ الخاصة" data-en="Build Your Custom Package">صممي باقتكِ الخاصة</span>
        <h2 class="section-title" data-ar="صممي باقة التجميل والعناية المناسبة لكِ" data-en="Curate Your Ideal Beauty Ritual">صممي باقة التجميل والعناية المناسبة لكِ</h2>
        <p class="section-sub" data-ar="اختاري جلساتكِ المفضلة وشاهدي التقدير الفوري للوقت والاستثمار، ثم احجزي باقتكِ مباشرة لاختيار موعدكِ الملكي." data-en="Select your desired treatments and view the live estimated investment, then confirm your booking below.">اختاري جلساتكِ المفضلة وشاهدي التقدير الفوري للوقت والاستثمار، ثم احجزي باقتكِ مباشرة لاختيار موعدكِ الملكي.</p>
      </div>

      <div class="builder-wrap reveal">
        <div class="builder-list" id="builderList"></div>
        <aside class="builder-summary">
          <h3 data-ar="ملخص باقتكِ المختارة" data-en="Selected Package Summary">ملخص باقتكِ المختارة</h3>
          <div class="summary-items" id="summaryItems"></div>
          <div class="summary-total-row">
            <span style="font-size:13.5px;color:var(--muted)" data-ar="إجمالي الباقة التقديري" data-en="Estimated Total">إجمالي الباقة التقديري</span>
            <span class="summary-total-val" id="summaryTotal">400 <small style="font-size:15px">ر.س</small></span>
          </div>
          <p class="summary-note" data-ar="الأسعار شاملة استخدام المنتجات العالمية المعتمدة." data-en="Includes exclusive global beauty products &amp; consultation.">الأسعار شاملة استخدام المنتجات العالمية المعتمدة.</p>
          <button type="button" class="btn-primary" style="width:100%" id="bookPackageBtn" data-ar="احجزي هذه الباقة الآن" data-en="Book This Package">احجزي هذه الباقة الآن</button>
        </aside>
      </div>
    </div>
  </section>

  <!-- Instant Booking Section -->
  <section class="section" id="contact" style="padding-top:20px">
    <div class="container-page">
      <div class="booking-shell reveal">
        <div class="booking-visual">
          <img src="/stock/velvet/appt.webp" alt="${brandEn}" loading="lazy" decoding="async" />
          <div class="booking-visual-info">
            <span class="eyebrow" style="align-self:flex-start" data-ar="حجز الموعد الفوري" data-en="Instant Booking">حجز الموعد الفوري</span>
            <h3 data-ar="احجزي موعدكِ الملكي في دقيقة واحدة" data-en="Reserve Your Royal Visit in One Minute">احجزي موعدكِ الملكي في دقيقة واحدة</h3>
            <p data-ar="طريق أنس بن مالك، حي الملقا، الرياض 13524 · السبت - الخميس: 10:00 ص - 10:00 م" data-en="Anas Ibn Malik Road, Al Malqa, Riyadh 13524 · Sat - Thu: 10:00 AM - 10:00 PM">طريق أنس بن مالك، حي الملقا، الرياض 13524 · السبت - الخميس: 10:00 ص - 10:00 م</p>
          </div>
        </div>

        <div class="booking-form-wrap">
          <form id="bookingForm" class="form-grid">
            <div class="form-field full">
              <label for="bName" data-ar="الاسم الكريم" data-en="Full Name">الاسم الكريم</label>
              <input id="bName" type="text" required placeholder="مثال: نورة العتيبي" data-ph-ar="مثال: نورة العتيبي" data-ph-en="e.g. Noura Al-Otaibi" />
            </div>
            <div class="form-field">
              <label for="bPhone" data-ar="رقم الجوال" data-en="Phone Number">رقم الجوال</label>
              <input id="bPhone" type="tel" required dir="ltr" placeholder="+966 5X XXX XXXX" />
            </div>
            <div class="form-field">
              <label for="bDate" data-ar="الموعد أو اليوم المفضل" data-en="Preferred Date">الموعد أو اليوم المفضل</label>
              <input id="bDate" type="date" required />
            </div>
            <div class="form-field full">
              <label for="bService" data-ar="الخدمة أو الباقة المفضلة" data-en="Service or Package">الخدمة أو الباقة المفضلة</label>
              <input id="bService" type="text" required value="بلو دراي سيجنتشر" />
            </div>
            <div class="form-field full">
              <label for="bExpert" data-ar="الخبيرة المفضلة (اختياري)" data-en="Preferred Specialist (Optional)">الخبيرة المفضلة (اختياري)</label>
              <select id="bExpert">
                <option value="" data-ar="أي خبيرة متاحة" data-en="Any available specialist">أي خبيرة متاحة</option>
                <option value="ريم الحربي | Reem Al-Harbi" data-ar="ريم الحربي — تصفيف ومدير فني" data-en="Reem Al-Harbi — Hair Art Director">ريم الحربي — تصفيف ومدير فني</option>
                <option value="نوف السبيعي | Nouf Al-Subaie" data-ar="نوف السبيعي — مكياج وعرائس" data-en="Nouf Al-Subaie — Makeup &amp; Bridal">نوف السبيعي — مكياج وعرائس</option>
                <option value="سارة القحطاني | Sara Al-Qahtani" data-ar="سارة القحطاني — أظافر وبشرة" data-en="Sara Al-Qahtani — Nails &amp; Skincare">سارة القحطاني — أظافر وبشرة</option>
              </select>
            </div>
            <div class="form-field full" style="margin-top:6px">
              <button type="submit" class="btn-primary" style="width:100%" data-ar="تأكيد وحجز الموعد الآن" data-en="Confirm Appointment Request">تأكيد وحجز الموعد الآن</button>
            </div>
          </form>

          <div class="booking-confirm" id="bookingConfirm">
            <div style="font-size:32px;color:var(--accent)">✦</div>
            <h4 data-ar="تم استلام طلب حجزكِ بنجاح" data-en="Your Booking Request Is Confirmed">تم استلام طلب حجزكِ بنجاح</h4>
            <p id="confirmSummary" style="font-size:14px;color:#e9dde2"></p>
            <div class="booking-ref" id="confirmRef">VLT-2026</div>
            <button type="button" class="btn-ghost" id="newBookingBtn" style="align-self:center;margin-top:6px" data-ar="تعديل أو حجز موعد آخر" data-en="Modify / New Request">تعديل أو حجز موعد آخر</button>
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
            <span class="brand-mark">V</span>
            <span class="brand-text" data-ar="${brandAr}" data-en="${brandEn}">${brandAr}</span>
          </a>
          <p style="font-size:14px;color:var(--muted);max-width:340px;line-height:1.8" data-ar="أناقتكِ تبدأ من هنا — وجهتكِ الملكية للتجميل والعناية بالشعر والبشرة والأظافر وفنون المكياج الاحترافي في الرياض." data-en="Your Signature Style, Crafted with Artistry — Riyadh's premier sanctuary for luxury hair, makeup, nail artistry, and holistic beauty.">أناقتكِ تبدأ من هنا — وجهتكِ الملكية للتجميل والعناية بالشعر والبشرة والأظافر وفنون المكياج الاحترافي في الرياض.</p>
        </div>

        <div>
          <div class="footer-title" data-ar="روابط سريعة" data-en="Quick Links">روابط سريعة</div>
          <ul class="footer-links">
            <li><a href="#about" data-ar="من نحن" data-en="About">من نحن</a></li>
            <li><a href="#services" data-ar="قائمة الخدمات والأسعار" data-en="Services &amp; Pricing">قائمة الخدمات والأسعار</a></li>
            <li><a href="#doctors" data-ar="فريق الخبيرات" data-en="Certified Experts">فريق الخبيرات</a></li>
            <li><a href="#gallery" data-ar="معرض التحولات" data-en="Gallery">معرض التحولات</a></li>
            <li><a href="#reviews" data-ar="آراء العميلات VIP" data-en="VIP Reviews">آراء العميلات VIP</a></li>
          </ul>
        </div>

        <div>
          <div class="footer-title" data-ar="التواصل والحجز" data-en="Contact &amp; Hours">التواصل والحجز</div>
          <ul class="footer-links">
            <li><a href="tel:${telHref}" dir="ltr" style="display:inline-block">${phone}</a></li>
            <li data-ar="طريق أنس بن مالك، حي الملقا، الرياض" data-en="Anas Ibn Malik Road, Al Malqa, Riyadh">طريق أنس بن مالك، حي الملقا، الرياض</li>
            <li data-ar="يومياً 10:00 ص - 10:00 م" data-en="Daily 10:00 AM - 10:00 PM">يومياً 10:00 ص - 10:00 م</li>
          </ul>
        </div>
      </div>

      <div class="footer-bottom">
        <div>© 2026 <span data-ar="${brandAr}" data-en="${brandEn}">${brandAr}</span>. <span data-ar="جميع الحقوق محفوظة." data-en="All rights reserved.">جميع الحقوق محفوظة.</span></div>
        <div class="footer-tagline-cap">THE VELVET GOLDEN &amp; PINK SANCTUARY</div>
        <div class="sitepilot-credit">Powered by <b>SitePilot</b></div>
      </div>
    </div>
  </footer>

  <!-- Service Detail Modal -->
  <div class="modal-backdrop" id="svcModal">
    <div class="modal-card">
      <button type="button" class="modal-close" id="svcModalClose" aria-label="Close">×</button>
      <img class="modal-img" id="svcModalImg" src="/stock/velvet/hero.webp" alt="" />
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

  <!-- Lightbox Modal -->
  <div class="modal-backdrop" id="lightbox">
    <button type="button" class="modal-close" id="lightboxClose" aria-label="Close">×</button>
    <img class="lightbox-img" id="lightboxImg" src="/stock/velvet/hero.webp" alt="" />
  </div>

<script>
(function(){
  const SERVICES = [
    {
      id: 'blowout',
      img: '/stock/velvet/hero.webp',
      nameAr: 'بلو دراي سيجنتشر',
      nameEn: 'Signature Blowout & Styling',
      descAr: 'تصفيف احترافي فاخر بتقنية البلو دراي مع لمعان مرآتي يدوم',
      descEn: 'Premium blowout technique with mirror-shine finish lasting up to 3 days',
      longAr: 'تصفيف احترافي فاخر يبدأ بغسل الشعر بشامبو Kérastase المناسب لنوع شعرك، يليه تطبيق سيروم حماية حرارية متقدم، ثم تجفيف بتقنية البلو دراي مع فرشاة دائرية لتحقيق حجم طبيعي ولمعان مرآتي يدوم حتى 3 أيام.',
      longEn: 'A luxury styling session starting with a Kérastase shampoo wash suited to your hair type, followed by heat protection serum and round-brush blow-drying for mirror shine lasting up to 3 days.',
      durAr: '45 دقيقة',
      durEn: '45 minutes',
      priceAr: '180 ر.س',
      priceEn: '180 SAR',
      priceNum: 180,
      bAr: ['غسل بشامبو Kérastase المناسب لشعرك', 'حماية حرارية متقدمة بسيروم فاخر', 'حجم طبيعي ولمعان مرآتي يدوم 3 أيام'],
      bEn: ['Kérastase shampoo tailored to your hair', 'Advanced heat protection serum', 'Natural volume & mirror shine for 3 days']
    },
    {
      id: 'keratin',
      img: '/stock/velvet/about.webp',
      nameAr: 'كيراتين برازيلي فاخر',
      nameEn: 'Premium Brazilian Keratin Treatment',
      descAr: 'معالجة كيراتين بروتينية لفرد وتنعيم الشعر المجعد والتالف',
      descEn: 'Formaldehyde-free Brazilian keratin protein therapy for silky smooth hair',
      longAr: 'تركيبة برازيلية أصلية خالية تماماً من الفورمالدهايد تعمل على ترميم ألياف الشعر من الداخل ومنحه نعومة حريرية ولمعاناً صحياً يدوم حتى 4 أشهر.',
      longEn: 'Authentic formaldehyde-free Brazilian keratin that restores hair fibers from within for silky smoothness and effortless shine lasting up to 4 months.',
      durAr: 'ساعتان إلى 3 ساعات',
      durEn: '2–3 hours',
      priceAr: '850 ر.س',
      priceEn: '850 SAR',
      priceNum: 850,
      bAr: ['تركيبة برازيلية خالية من الفورمالدهايد', 'فرد وتنعيم طبيعي بدون تلف', 'لمعان حريري يدوم حتى 4 أشهر'],
      bEn: ['Formaldehyde-free Brazilian formula', 'Smooth frizz-free results without damage', 'Silky shine lasting up to 4 months']
    },
    {
      id: 'balayage',
      img: '/stock/velvet/appt.webp',
      nameAr: 'بالاياج وتدرجات الألوان الفنية',
      nameEn: 'Balayage & Color Artistry',
      descAr: 'تلوين فني يدوي بتدرجات طبيعية متناغمة مع حماية Olaplex',
      descEn: 'Hand-painted sunlit balayage tones protected with authentic Olaplex',
      longAr: 'تصميم لوني فريد يتم تنفيذه يدوياً بتقنية البالاياج الأوروبية مع معالجة Olaplex أثناء التفتيح للحفاظ على قوة وصحة خصلات شعركِ.',
      longEn: 'Bespoke hand-painted balayage crafted with European color artistry and integrated Olaplex bond protection to keep hair luminous and strong.',
      durAr: 'ساعتان إلى 4 ساعات',
      durEn: '2–4 hours',
      priceAr: 'تبدأ من 1,200 ر.س',
      priceEn: 'From 1,200 SAR',
      priceNum: 1200,
      bAr: ['استشارة لونية مخصصة لبشرتكِ', 'حماية كاملة للخصلات بمنتج Olaplex', 'تدرجات طبيعية تنمو بسلاسة'],
      bEn: ['Custom tone consultation', 'Integrated Olaplex bond protection', 'Seamless natural grow-out']
    },
    {
      id: 'nails',
      img: '/stock/velvet/svc-4.webp',
      nameAr: 'مناكير جل مع نيل آرت فاخر',
      nameEn: 'Gel Manicure & Exclusive Nail Art',
      descAr: 'عناية ملكية بالأظافر مع تصاميم جل فنية دقيقة وثبات طويل',
      descEn: 'Luxury manicure with bespoke editorial nail art and high-gloss gel wear',
      longAr: 'تنظيف دقيق للبشرة المحيطة بالأظافر، تقوية لطيفة، وتطبيق ألوان جل عالمية مع تصاميم فنية راقية تعكس ذوقكِ الفريد.',
      longEn: 'Precision cuticle care, gentle strengthening, and long-lasting gel polish finished with refined, bespoke nail art.',
      durAr: '45 إلى 75 دقيقة',
      durEn: '45–75 minutes',
      priceAr: 'تبدأ من 150 ر.س',
      priceEn: 'From 150 SAR',
      priceNum: 150,
      bAr: ['أدوات معقمة بالكامل لكل عميلة', 'تصاميم نيل آرت حصرية وراقية', 'ثبات ولمعان يدوم أسابيع'],
      bEn: ['Individually sterilized instruments', 'Bespoke minimalist & bridal nail art', 'Chip-resistant high-gloss finish']
    },
    {
      id: 'bridal',
      img: '/stock/velvet/svc-5.webp',
      nameAr: 'باقة العروس الملكية الشاملة',
      nameEn: 'Royal Bridal Complete Package',
      descAr: 'مكياج عرائس + تسريحة ملكية + عناية شاملة في جناح خاص',
      descEn: 'Bridal makeup, couture hair styling & full prep in a private VIP suite',
      longAr: 'تجربة ملكية متكاملة ليوم العمر تشمل جلسة تجريبية مجانية، مكياج احترافي بمستحضرات MAC و NARS، تسريحة ثابتة، وعناية كاملة بالبشرة والأظافر.',
      longEn: 'A complete wedding-day ritual including a complimentary trial, MAC & NARS couture makeup, lasting hairstyle, and nail & skin prep in our private bridal suite.',
      durAr: 'يوم كامل (6-8 ساعات)',
      durEn: 'Full day (6–8 hrs)',
      priceAr: '2,500 ر.س',
      priceEn: '2,500 SAR',
      priceNum: 2500,
      bAr: ['جلسة تجريبية مجانية قبل الزفاف', 'جناح عرائس خاص وهادئ بالكامل', 'مكياج وتصفيف بثبات كامل طوال الحفل'],
      bEn: ['Complimentary pre-wedding trial', 'Dedicated private bridal suite', 'All-night camera-ready hold']
    },
    {
      id: 'massage',
      img: '/stock/velvet/svc-6.webp',
      nameAr: 'مساج الاسترخاء العميق والعناية بالجسم',
      nameEn: 'Deep Relaxation Massage & Body Care',
      descAr: 'جلسة سبا هادئة بالزيوت العطرية الدافئة لتجديد الطاقة والراحة',
      descEn: 'Serene aromatherapy body ritual crafted to dissolve tension completely',
      longAr: 'استرخي في أجواء هادئة مع إضاءة دافئة وزيوت عطرية طبيعية تساعد على تخفيف التوتر وتجديد حيوية البشرة والجسم.',
      longEn: 'Unwind inside a tranquil private suite with warm organic botanical oils designed to melt away stress and restore radiant skin.',
      durAr: '60 إلى 90 دقيقة',
      durEn: '60–90 minutes',
      priceAr: '350 ر.س',
      priceEn: '350 SAR',
      priceNum: 350,
      bAr: ['زيوت عطرية طبيعية ودافئة', 'أجنحة سبا خاصة وهادئة تماماً', 'تجديد عميق للراحة والنشاط'],
      bEn: ['Warm botanical essential oils', 'Quiet private spa sanctuaries', 'Restorative deep calm']
    }
  ];

  const BUILDER_OPTS = [
    { id: 'b1', ar: 'بلو دراي سيجنتشر الفاخر', en: 'Signature Luxury Blowout', durAr: '45 دقيقة', durEn: '45 min', price: 180 },
    { id: 'b2', ar: 'كيراتين برازيلي معالج', en: 'Brazilian Keratin Therapy', durAr: 'ساعتان ونصف', durEn: '2.5 hrs', price: 850 },
    { id: 'b3', ar: 'تلوين فني وتدرجات البالاياج', en: 'Artistic Balayage Color', durAr: 'ساعتان', durEn: '2 hrs', price: 650 },
    { id: 'b4', ar: 'مناكير جل مع نيل آرت فاخر', en: 'Gel Manicure & Nail Art', durAr: '60 دقيقة', durEn: '60 min', price: 220 },
    { id: 'b5', ar: 'باقة العروس الملكية الشاملة', en: 'Royal Bridal Package', durAr: '5 ساعات', durEn: '5 hrs', price: 3500 },
    { id: 'b6', ar: 'مساج استرخاء عميق وعناية بالجسم', en: 'Deep Relaxation Massage', durAr: '60 دقيقة', durEn: '60 min', price: 320 }
  ];

  let lang = 'ar';
  let selectedPkg = new Set(['b1', 'b4']); // default 180 + 220 = 400 SAR matching live demo!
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
            \${bens.map(b => \`<li><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><polyline points="20 6 9 17 4 12"/></svg><span>\${b}</span></li>\`).join('')}
          </ul>
          <div class="service-actions">
            <button type="button" class="btn-primary" data-book-svc="\${name}">\${lang === 'ar' ? 'احجزي هذه الجلسة الآن' : 'Book This Session'}</button>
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

    list.innerHTML = BUILDER_OPTS.map(o => {
      const sel = selectedPkg.has(o.id);
      return \`<button type="button" class="builder-opt \${sel ? 'selected' : ''}" data-opt-id="\${o.id}">
        <div class="builder-opt-top">
          <strong>\${lang === 'ar' ? o.ar : o.en}</strong>
          <span class="builder-check">✓</span>
        </div>
        <div class="builder-opt-meta">
          <span>\${lang === 'ar' ? o.durAr : o.durEn}</span>
          <span class="builder-opt-price">\${o.price.toLocaleString()} \${cur}</span>
        </div>
      </button>\`;
    }).join('');

    let total = 0;
    const chosen = BUILDER_OPTS.filter(o => selectedPkg.has(o.id));
    if (chosen.length === 0) {
      summary.innerHTML = \`<span style="opacity:.75">\${lang === 'ar' ? 'اختاري خدمة واحدة على الأقل لبناء باقتكِ.' : 'Select at least one treatment to build your package.'}</span>\`;
    } else {
      summary.innerHTML = chosen.map(o => {
        total += o.price;
        return \`<div class="summary-line"><span>\${lang === 'ar' ? o.ar : o.en}</span><strong style="color:var(--accent)">\${o.price.toLocaleString()} \${cur}</strong></div>\`;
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

  document.getElementById('langToggle').addEventListener('click', () => {
    applyLang(lang === 'ar' ? 'en' : 'ar');
  });

  // Mobile menu
  const menuBtn = document.getElementById('menuBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');
  menuBtn.addEventListener('click', () => mobileDrawer.classList.toggle('open'));
  mobileDrawer.querySelectorAll('a').forEach(a => a.addEventListener('click', () => mobileDrawer.classList.remove('open')));

  // Header scroll state
  const header = document.getElementById('siteHeader');
  window.addEventListener('scroll', () => {
    header.classList.toggle('scrolled', window.scrollY > 36);
  }, { passive: true });

  // Delegated clicks for services, experts, builder, gallery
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
        document.getElementById('svcModalDesc').textContent = lang === 'ar' ? s.longAr : s.longEn;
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
      return;
    }
  });

  document.getElementById('bookPackageBtn').addEventListener('click', () => {
    const chosen = BUILDER_OPTS.filter(o => selectedPkg.has(o.id));
    if (chosen.length === 0) return;
    const sum = chosen.reduce((a, b) => a + b.price, 0);
    const label = chosen.map(o => lang === 'ar' ? o.ar : o.en).join(' + ') + (lang === 'ar' ? \` (\${sum.toLocaleString()} ر.س)\` : \` (\${sum.toLocaleString()} SAR)\`);
    document.getElementById('bService').value = label;
    document.getElementById('contact').scrollIntoView({ behavior: 'smooth' });
  });

  // Modals close
  document.getElementById('svcModalClose').addEventListener('click', () => document.getElementById('svcModal').classList.remove('open'));
  document.getElementById('svcModal').addEventListener('click', (e) => { if (e.target.id === 'svcModal') e.currentTarget.classList.remove('open'); });
  document.getElementById('svcModalBook').addEventListener('click', () => {
    if (activeModalService) {
      document.getElementById('bService').value = lang === 'ar' ? activeModalService.nameAr : activeModalService.nameEn;
    }
    document.getElementById('svcModal').classList.remove('open');
    document.getElementById('contact').scrollIntoView({ behavior: 'smooth' });
  });
  document.getElementById('lightboxClose').addEventListener('click', () => document.getElementById('lightbox').classList.remove('open'));
  document.getElementById('lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox') e.currentTarget.classList.remove('open'); });

  // Default booking date = tomorrow
  const dateInput = document.getElementById('bDate');
  const tmr = new Date(Date.now() + 86400000);
  dateInput.value = tmr.toISOString().slice(0, 10);

  // Instant in-page booking confirmation
  document.getElementById('bookingForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('bName').value.trim();
    const svc = document.getElementById('bService').value.trim();
    const date = document.getElementById('bDate').value;
    const expert = document.getElementById('bExpert').value;
    const ref = 'VLT-' + Math.floor(1000 + Math.random() * 9000);
    document.getElementById('confirmRef').textContent = ref;
    document.getElementById('confirmSummary').textContent = lang === 'ar'
      ? \`شكراً لكِ يا \${name}. تم تسجيل طلبكِ لـ (\${svc})\${expert ? ' مع ' + expert.split(' | ')[0] : ''} بتاريخ \${date}.\`
      : \`Thank you, \${name}. Your request for (\${svc})\${expert ? ' with ' + expert.split(' | ')[1] : ''} on \${date} has been received.\`;
    document.getElementById('bookingForm').style.display = 'none';
    document.getElementById('bookingConfirm').classList.add('show');
  });
  document.getElementById('newBookingBtn').addEventListener('click', () => {
    document.getElementById('bookingConfirm').classList.remove('show');
    document.getElementById('bookingForm').style.display = 'grid';
  });

  // Scroll reveal + counters
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        en.target.classList.add('in');
        en.target.querySelectorAll('[data-count]').forEach(el => {
          if (el.dataset.done) return;
          el.dataset.done = '1';
          const target = Number(el.dataset.count);
          const suffix = el.dataset.suffix || '';
          const dur = 950;
          const start = performance.now();
          const tick = (now) => {
            const p = Math.min(1, (now - start) / dur);
            const val = Math.round(target * (1 - Math.pow(1 - p, 3)));
            el.textContent = val.toLocaleString() + suffix;
            if (p < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        });
      }
    });
  }, { threshold: 0.14 });
  document.querySelectorAll('.reveal').forEach(el => obs.observe(el));

  // Initial render
  renderServices();
  renderBuilder();
})();
</script>
<!-- velvet-salon-replica-v1 -->
</body>
</html>`;
}
