import { SignatureSiteContext } from './signatureSitesPart1';

function esc(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Exact 100/100 faithful replica of https://syal-express.com/
 * Palette:
 *   Hero / Header / Footer royal blue gradient: #0B2B7A -> #124eb0 -> #1459ca -> #1967FF -> #3b86ff
 *   Primary amber CTA gradient: #fe9807 -> #ffc550 -> #fe9807
 *   Accent label: #ee4023 | Highlight dot: #ce4858
 *   6 Intro Card gradients: purple (#b16fff/#e980ff), teal (#0997ac/#9ee9ac),
 *     blue (#a9bef5/#6a94ed), orange (#f27109/#ffd223), peach (#ffb391/#e78758), green (#afe185/#79b036)
 * Fonts (self-hosted in /fonts/local-fonts.css):
 *   TR/EN: OpetTRA + Inter + Poppins | AR (RTL): Tajawal
 * Assets: Local copies in /stock/syal/*
 * Languages: TR (default, LTR matching live site) <-> AR (RTL) <-> EN (LTR)
 */
export function buildSyalExpressReplicaHtml(
  ctx: SignatureSiteContext & { email?: string }
): string {
  const brandTr = esc(ctx.nameTR || 'Syal Express');
  const brandAr = esc(ctx.nameAR || 'سيال إكسبرس');
  const brandEn = esc(ctx.nameEN || 'Syal Express');
  const email = esc(ctx.email || 'info@syal-express.com');
  const phone = esc(ctx.phone || '+49 30 5557 8210');

  return `<!DOCTYPE html>
<html lang="tr" dir="ltr">
<head>
<!-- syal-express-replica-v1 -->
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${brandTr} | Türkiye → Arap Ülkeleri | E-Ticaret, Lokalizasyon, Kargo &amp; Kapıda Ödeme</title>
<meta name="description" content="Türkiye'den Arap dünyasına kârlı açılım. Lokalizasyon, bölgesel fulfillment, sınır ötesi gönderim, son kilometre teslimat ve kapıda ödeme (COD)." />
<link rel="stylesheet" href="/fonts/local-fonts.css" />
<style>
  :root {
    --blue-dark: #0B2B7A;
    --blue-1: #124eb0;
    --blue-2: #1459ca;
    --blue-3: #1967FF;
    --blue-4: #3b86ff;
    --amber-1: #fe9807;
    --amber-2: #ffc550;
    --coral: #ee4023;
    --rose-dot: #ce4858;
    --ink: #0f1729;
    --text: #333333;
    --muted: #667085;
    --border: #e7ecf5;
    --bg: #ffffff;
    --soft: #f6f8fd;
    --font-latin: 'OpetTRA', 'Inter', 'Poppins', system-ui, sans-serif;
    --font-head: 'Poppins', 'OpetTRA', 'Inter', system-ui, sans-serif;
    --font-ar: 'Tajawal', system-ui, sans-serif;
    --active-body: var(--font-latin);
    --active-head: var(--font-head);
  }

  html[lang="ar"] {
    --active-body: var(--font-ar);
    --active-head: var(--font-ar);
  }

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html { scroll-behavior: smooth; background: var(--bg); color: var(--text); }
  body {
    font-family: var(--active-body);
    color: var(--text);
    background: var(--bg);
    line-height: 1.68;
    overflow-x: hidden;
    -webkit-font-smoothing: antialiased;
  }
  img { max-width: 100%; display: block; }
  a { color: inherit; text-decoration: none; }
  button, input, textarea { font-family: inherit; }

  .container {
    width: 100%;
    max-width: 1200px;
    margin: 0 auto;
    padding: 0 22px;
  }

  /* ── HEADER ── */
  .syal-header {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 90;
    padding: 18px 0;
    transition: background .28s ease, box-shadow .28s ease, padding .28s ease;
  }
  .syal-header.scrolled {
    background: linear-gradient(90deg, rgba(11,43,122,.96) 0%, rgba(20,89,202,.96) 55%, rgba(25,103,255,.96) 100%);
    backdrop-filter: blur(10px);
    box-shadow: 0 10px 30px rgba(11,43,122,.22);
    padding: 12px 0;
  }
  .header-inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
  }
  .brand-logo img {
    height: 50px;
    width: auto;
    object-fit: contain;
    filter: brightness(0) invert(1);
    transition: transform .2s ease;
  }
  .brand-logo:hover img { transform: scale(1.03); }

  .nav-wrap {
    display: flex;
    align-items: center;
    gap: 28px;
  }
  .nav-links {
    display: flex;
    align-items: center;
    gap: 26px;
    list-style: none;
  }
  .nav-links a {
    color: rgba(255,255,255,.92);
    font-size: 14.5px;
    font-weight: 600;
    position: relative;
    transition: color .2s ease;
  }
  .nav-links a::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    bottom: -6px;
    height: 2px;
    background: var(--amber-2);
    transform: scaleX(0);
    transition: transform .22s ease;
  }
  .nav-links a:hover { color: #fff; }
  .nav-links a:hover::after { transform: scaleX(1); }

  .lang-switch {
    display: inline-flex;
    align-items: center;
    background: rgba(255,255,255,.14);
    border: 1px solid rgba(255,255,255,.26);
    border-radius: 999px;
    padding: 3px;
    gap: 2px;
  }
  .lang-btn {
    border: 0;
    background: transparent;
    color: rgba(255,255,255,.86);
    font-size: 12px;
    font-weight: 700;
    padding: 5px 10px;
    border-radius: 999px;
    cursor: pointer;
    transition: all .2s ease;
  }
  .lang-btn.active {
    background: #fff;
    color: var(--blue-dark);
    box-shadow: 0 2px 8px rgba(0,0,0,.15);
  }

  .header-cta {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 11px 22px;
    border-radius: 999px;
    background: linear-gradient(90deg, var(--amber-1) 0%, var(--amber-2) 50%, var(--amber-1) 100%);
    background-size: 180% auto;
    color: #fff;
    font-size: 14px;
    font-weight: 700;
    box-shadow: 0 10px 24px rgba(254,152,7,.34);
    transition: all .25s ease;
    white-space: nowrap;
  }
  .header-cta:hover {
    background-position: right center;
    transform: translateY(-2px);
    box-shadow: 0 14px 28px rgba(254,152,7,.42);
  }

  .mobile-toggle {
    display: none;
    border: 1px solid rgba(255,255,255,.35);
    background: rgba(255,255,255,.12);
    color: #fff;
    width: 42px;
    height: 42px;
    border-radius: 10px;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  .mobile-drawer {
    position: fixed;
    inset: 0;
    z-index: 120;
    background: rgba(6,22,64,.62);
    backdrop-filter: blur(4px);
    opacity: 0;
    pointer-events: none;
    transition: opacity .25s ease;
  }
  .mobile-drawer.open { opacity: 1; pointer-events: auto; }
  .mobile-panel {
    position: absolute;
    top: 0;
    bottom: 0;
    right: 0;
    width: min(320px, 85vw);
    background: linear-gradient(165deg, var(--blue-dark) 0%, var(--blue-2) 100%);
    padding: 28px 24px;
    color: #fff;
    transform: translateX(100%);
    transition: transform .28s ease;
    display: flex;
    flex-direction: column;
    gap: 22px;
  }
  html[dir="rtl"] .mobile-panel {
    right: auto;
    left: 0;
    transform: translateX(-100%);
  }
  .mobile-drawer.open .mobile-panel { transform: translateX(0); }
  .mobile-close {
    align-self: flex-end;
    background: rgba(255,255,255,.14);
    border: 0;
    color: #fff;
    width: 38px;
    height: 38px;
    border-radius: 50%;
    font-size: 20px;
    cursor: pointer;
  }
  .mobile-links { list-style: none; display: flex; flex-direction: column; gap: 16px; }
  .mobile-links a { font-size: 17px; font-weight: 600; color: #fff; display: block; padding: 6px 0; border-bottom: 1px solid rgba(255,255,255,.14); }

  /* ── HERO BANNER ── */
  .hero-section {
    position: relative;
    padding: 150px 0 110px;
    background:
      linear-gradient(105deg, rgba(11,43,122,.94) 0%, rgba(18,78,176,.9) 42%, rgba(59,134,255,.82) 100%),
      url('/stock/syal/sd-bg.webp') center/cover no-repeat;
    color: #fff;
    overflow: hidden;
  }
  .hero-section::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    bottom: -1px;
    height: 70px;
    background: #fff;
    clip-path: ellipse(58% 100% at 50% 100%);
    pointer-events: none;
  }
  .hero-grid {
    display: grid;
    grid-template-columns: 1.08fr .92fr;
    align-items: center;
    gap: 44px;
    position: relative;
    z-index: 2;
  }
  .hero-eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: rgba(255,255,255,.14);
    border: 1px solid rgba(255,255,255,.26);
    padding: 7px 16px;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 600;
    margin-bottom: 20px;
    letter-spacing: .2px;
  }
  .hero-eyebrow .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--amber-2);
    box-shadow: 0 0 12px var(--amber-2);
  }
  .hero-title {
    font-family: var(--active-head);
    font-size: clamp(32px, 4.4vw, 52px);
    font-weight: 800;
    line-height: 1.15;
    margin-bottom: 18px;
    letter-spacing: -.4px;
  }
  .hero-lead {
    font-size: 18px;
    color: rgba(255,255,255,.92);
    margin-bottom: 22px;
    max-width: 560px;
  }
  .hero-lead strong { color: var(--amber-2); }
  .hero-list {
    list-style: none;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px 16px;
    margin-bottom: 24px;
  }
  .hero-list li {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    font-size: 14px;
    color: rgba(255,255,255,.94);
    line-height: 1.45;
  }
  .hero-list li .chk {
    flex-shrink: 0;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: rgba(255,197,80,.2);
    color: var(--amber-2);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 800;
    margin-top: 2px;
  }
  .hero-promise {
    font-size: 15px;
    font-weight: 700;
    color: var(--amber-2);
    margin-bottom: 26px;
  }
  .hero-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px;
  }
  .btn-amber {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 15px 34px;
    border-radius: 999px;
    border: 0;
    cursor: pointer;
    background: linear-gradient(90deg, var(--amber-1) 0%, var(--amber-2) 50%, var(--amber-1) 100%);
    background-size: 180% auto;
    color: #fff;
    font-size: 15.5px;
    font-weight: 700;
    box-shadow: 0 14px 30px rgba(254,152,7,.38);
    transition: all .25s ease;
  }
  .btn-amber:hover {
    background-position: right center;
    transform: translateY(-2px);
    box-shadow: 0 18px 34px rgba(254,152,7,.46);
  }
  .btn-ghost {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 14px 26px;
    border-radius: 999px;
    border: 1.5px solid rgba(255,255,255,.45);
    color: #fff;
    font-size: 14.5px;
    font-weight: 600;
    background: rgba(255,255,255,.08);
    transition: all .22s ease;
  }
  .btn-ghost:hover { background: rgba(255,255,255,.18); border-color: #fff; }
  .hero-visual {
    position: relative;
    display: flex;
    justify-content: center;
  }
  .hero-visual img {
    width: 100%;
    max-width: 540px;
    height: auto;
    filter: drop-shadow(0 24px 48px rgba(4,16,48,.35));
    animation: floatY 5.5s ease-in-out infinite;
  }
  @keyframes floatY {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-10px); }
  }

  /* ── SHARED SECTION TITLE ── */
  .sec-title {
    margin-bottom: 42px;
  }
  .sec-title.center { text-align: center; max-width: 680px; margin-left: auto; margin-right: auto; }
  .sec-kicker {
    display: inline-block;
    color: var(--coral);
    font-size: 14px;
    font-weight: 700;
    letter-spacing: .5px;
    text-transform: uppercase;
    margin-bottom: 10px;
  }
  .sec-title h2 {
    font-family: var(--active-head);
    font-size: clamp(26px, 3.2vw, 38px);
    font-weight: 800;
    color: var(--ink);
    line-height: 1.2;
    margin-bottom: 14px;
  }
  .sec-title p {
    font-size: 15.5px;
    color: var(--muted);
    line-height: 1.7;
  }

  /* ── INTRO 6 CARDS ── */
  .intro-section {
    padding: 82px 0 70px;
    background: #fff;
  }
  .intro-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 26px;
  }
  .intro-card {
    background: #fff;
    border: 1px solid #eef2f8;
    border-radius: 16px;
    padding: 32px 28px;
    box-shadow: 0 12px 34px rgba(15,23,41,.05);
    transition: transform .25s ease, box-shadow .25s ease;
    position: relative;
    overflow: hidden;
  }
  .intro-card:hover {
    transform: translateY(-6px);
    box-shadow: 0 22px 46px rgba(18,78,176,.11);
  }
  .intro-icon {
    width: 64px;
    height: 64px;
    border-radius: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 20px;
    color: #fff;
    box-shadow: 0 12px 24px rgba(0,0,0,.1);
  }
  .g-purple { background: linear-gradient(60deg, #b16fff 0%, #e980ff 100%); }
  .g-teal { background: linear-gradient(60deg, #0997ac 0%, #9ee9ac 100%); }
  .g-blue { background: linear-gradient(30deg, #6a94ed 0%, #a9bef5 100%); }
  .g-orange { background: linear-gradient(37deg, #f27109 0%, #ffd223 100%); }
  .g-peach { background: linear-gradient(30deg, #e78758 0%, #ffb391 100%); }
  .g-green { background: linear-gradient(30deg, #79b036 0%, #afe185 100%); }
  .intro-card h3 {
    font-family: var(--active-head);
    font-size: 19px;
    font-weight: 700;
    color: var(--ink);
    margin-bottom: 10px;
  }
  .intro-card p {
    font-size: 14.5px;
    color: var(--muted);
    line-height: 1.65;
  }
  .intro-note {
    text-align: center;
    margin-top: 26px;
    font-size: 13px;
    color: var(--muted);
  }

  /* ── ABOUT SECTION ── */
  .about-section {
    padding: 90px 0;
    background: var(--soft);
    position: relative;
    overflow: hidden;
  }
  .about-deco-left {
    position: absolute;
    top: 40px;
    left: -60px;
    width: 240px;
    opacity: .18;
    pointer-events: none;
  }
  .about-deco-right {
    position: absolute;
    bottom: 20px;
    right: -40px;
    width: 200px;
    opacity: .16;
    pointer-events: none;
  }
  .about-grid {
    display: grid;
    grid-template-columns: .96fr 1.04fr;
    align-items: center;
    gap: 54px;
    position: relative;
    z-index: 2;
  }
  .about-img img {
    width: 100%;
    max-width: 520px;
    margin: 0 auto;
    filter: drop-shadow(0 18px 36px rgba(18,78,176,.12));
  }
  .about-badges {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
    margin: 26px 0 24px;
  }
  .about-badge {
    display: flex;
    align-items: center;
    gap: 14px;
    background: #fff;
    border-radius: 14px;
    padding: 16px 18px;
    border: 1px solid var(--border);
    box-shadow: 0 8px 22px rgba(15,23,41,.04);
  }
  .about-badge img { width: 42px; height: 42px; object-fit: contain; flex-shrink: 0; }
  .about-badge span { font-size: 14px; font-weight: 700; color: var(--ink); line-height: 1.35; }
  .about-checklist {
    list-style: none;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 11px 18px;
  }
  .about-checklist li {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    font-size: 14px;
    color: var(--text);
  }
  .about-checklist li::before {
    content: '✓';
    flex-shrink: 0;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: rgba(25,103,255,.12);
    color: var(--blue-3);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 800;
    margin-top: 2px;
  }

  /* ── KPI / SKILLS ── */
  .kpi-section {
    padding: 96px 0;
    background: #fff;
  }
  .kpi-grid {
    display: grid;
    grid-template-columns: 1.05fr .95fr;
    align-items: center;
    gap: 50px;
  }
  .kpi-list {
    display: flex;
    flex-direction: column;
    gap: 22px;
    margin-top: 10px;
  }
  .kpi-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    margin-bottom: 8px;
  }
  .kpi-head h4 {
    font-size: 15px;
    font-weight: 700;
    color: var(--ink);
  }
  .kpi-pct {
    font-size: 14px;
    font-weight: 800;
    color: var(--blue-2);
    flex-shrink: 0;
  }
  .kpi-track {
    width: 100%;
    height: 11px;
    border-radius: 999px;
    background: #edf1f8;
    overflow: hidden;
  }
  .kpi-fill {
    height: 100%;
    border-radius: 999px;
    transition: width 1.1s cubic-bezier(.22,1,.36,1);
    width: 0;
  }
  .kpi-fill.c1 { background: linear-gradient(90deg, #b16fff 0%, #e980ff 100%); }
  .kpi-fill.c2 { background: linear-gradient(90deg, #0997ac 0%, #9ee9ac 100%); }
  .kpi-fill.c3 { background: linear-gradient(90deg, #6a94ed 0%, #a9bef5 100%); }
  .kpi-fill.c4 { background: linear-gradient(90deg, #f27109 0%, #ffd223 100%); }
  .kpi-disclaimer { margin-top: 18px; font-size: 13px; color: var(--muted); }
  .kpi-visual img {
    width: 100%;
    max-width: 520px;
    margin: 0 auto;
    filter: drop-shadow(0 18px 34px rgba(18,78,176,.1));
  }

  /* ── SERVICES & STATS ── */
  .services-section {
    padding: 96px 0 84px;
    background:
      linear-gradient(180deg, #f3f7ff 0%, #eef4ff 62%, #ffffff 100%);
    position: relative;
    overflow: hidden;
  }
  .services-bg {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    width: 100%;
    height: 460px;
    object-fit: cover;
    opacity: .12;
    pointer-events: none;
  }
  .services-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 26px;
    position: relative;
    z-index: 2;
  }
  .svc-card {
    background: #fff;
    border-radius: 18px;
    padding: 32px 30px;
    border: 1px solid var(--border);
    box-shadow: 0 14px 36px rgba(15,23,41,.06);
    display: flex;
    gap: 20px;
    align-items: flex-start;
    transition: transform .25s ease, box-shadow .25s ease;
  }
  .svc-card:hover {
    transform: translateY(-5px);
    box-shadow: 0 22px 46px rgba(18,78,176,.12);
  }
  .svc-icon {
    flex-shrink: 0;
    width: 60px;
    height: 60px;
    border-radius: 15px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
  }
  .svc-card h3 {
    font-family: var(--active-head);
    font-size: 19px;
    font-weight: 700;
    color: var(--ink);
    margin-bottom: 8px;
  }
  .svc-card p {
    font-size: 14.5px;
    color: var(--muted);
    line-height: 1.65;
  }
  .stats-band {
    margin-top: 52px;
    background: linear-gradient(90deg, var(--blue-dark) 0%, var(--blue-2) 50%, var(--blue-3) 100%);
    border-radius: 22px;
    padding: 40px 28px;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 24px;
    color: #fff;
    text-align: center;
    box-shadow: 0 22px 50px rgba(11,43,122,.22);
    position: relative;
    z-index: 2;
  }
  .stat-num {
    font-family: var(--active-head);
    font-size: clamp(32px, 4vw, 48px);
    font-weight: 800;
    color: var(--amber-2);
    line-height: 1.1;
    margin-bottom: 8px;
  }
  .stat-lbl {
    font-size: 14.5px;
    color: rgba(255,255,255,.92);
    font-weight: 500;
  }

  /* ── WHY CHOOSE US ── */
  .why-section {
    padding: 96px 0;
    background: #fff;
  }
  .why-grid {
    display: grid;
    grid-template-columns: 1.04fr .96fr;
    align-items: center;
    gap: 54px;
  }
  .why-list {
    display: flex;
    flex-direction: column;
    gap: 18px;
    margin-top: 26px;
  }
  .why-item {
    display: flex;
    align-items: flex-start;
    gap: 18px;
    padding: 20px 22px;
    border-radius: 16px;
    background: var(--soft);
    border: 1px solid var(--border);
    transition: background .2s ease, transform .2s ease;
  }
  .why-item:hover { background: #fff; box-shadow: 0 14px 34px rgba(18,78,176,.09); transform: translateX(4px); }
  html[dir="rtl"] .why-item:hover { transform: translateX(-4px); }
  .why-item img { width: 48px; height: 48px; object-fit: contain; flex-shrink: 0; }
  .why-item h4 {
    font-family: var(--active-head);
    font-size: 17px;
    font-weight: 700;
    color: var(--ink);
    margin-bottom: 4px;
  }
  .why-item p { font-size: 14px; color: var(--muted); line-height: 1.6; }
  .why-visual img {
    width: 100%;
    max-width: 500px;
    margin: 0 auto;
    filter: drop-shadow(0 18px 34px rgba(18,78,176,.11));
  }

  /* ── TEAM ── */
  .team-section {
    padding: 96px 0;
    background: var(--soft);
    position: relative;
    overflow: hidden;
  }
  .team-deco-left {
    position: absolute;
    left: 0;
    top: 40px;
    width: 160px;
    opacity: .2;
    pointer-events: none;
  }
  .team-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 24px;
    position: relative;
    z-index: 2;
  }
  .team-card {
    background: #fff;
    border-radius: 18px;
    overflow: hidden;
    border: 1px solid var(--border);
    box-shadow: 0 12px 32px rgba(15,23,41,.06);
    text-align: center;
    transition: transform .25s ease, box-shadow .25s ease;
  }
  .team-card:hover {
    transform: translateY(-6px);
    box-shadow: 0 22px 44px rgba(18,78,176,.13);
  }
  .team-photo {
    aspect-ratio: 270 / 330;
    overflow: hidden;
    background: linear-gradient(160deg, #e8efff 0%, #dbe7ff 100%);
  }
  .team-photo img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: top center;
    transition: transform .35s ease;
  }
  .team-card:hover .team-photo img { transform: scale(1.04); }
  .team-meta {
    padding: 20px 16px 22px;
  }
  .team-role {
    display: block;
    font-size: 12.5px;
    font-weight: 700;
    color: var(--blue-2);
    margin-bottom: 6px;
  }
  .team-name {
    font-family: var(--active-head);
    font-size: 18px;
    font-weight: 700;
    color: var(--ink);
  }

  /* ── TESTIMONIALS ── */
  .testi-section {
    padding: 96px 0;
    background:
      linear-gradient(180deg, rgba(255,255,255,.93) 0%, rgba(246,248,253,.95) 100%),
      url('/stock/syal/tst-bg.webp') center/cover no-repeat;
  }
  .testi-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 24px;
  }
  .testi-card {
    background: #fff;
    border-radius: 14px;
    padding: 32px 28px;
    box-shadow: 0 5px 42px rgba(0,0,0,.07);
    border: 1px solid #eef2f8;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 22px;
  }
  .testi-quote {
    font-size: 16px;
    font-style: italic;
    color: var(--text);
    line-height: 1.65;
  }
  .testi-stars {
    color: var(--amber-1);
    font-size: 14px;
    letter-spacing: 2px;
    margin-bottom: 10px;
  }
  .testi-author h4 {
    font-size: 16.5px;
    font-weight: 700;
    color: var(--ink);
  }
  .testi-author span {
    font-size: 13px;
    color: #999;
  }
  .testi-dots {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 14px;
    margin-top: 34px;
  }
  .t-dot {
    width: 13px;
    height: 13px;
    border-radius: 50%;
    border: 0;
    background: #f8e0da;
    cursor: pointer;
    transition: all .22s ease;
  }
  .t-dot.active {
    background: var(--rose-dot);
    transform: scale(1.22);
  }

  /* ── FOOTER + NEWSLETTER + CONTACT FORM ── */
  .footer-section {
    padding: 90px 0 36px;
    background:
      linear-gradient(95deg, rgba(11,43,122,.96) 0%, rgba(20,89,202,.94) 55%, rgba(25,103,255,.94) 100%),
      url('/stock/syal/f-bg.webp') center/cover no-repeat;
    color: #fff;
  }
  .newsletter-card {
    background: rgba(255,255,255,.1);
    border: 1px solid rgba(255,255,255,.22);
    border-radius: 22px;
    padding: 36px 40px;
    display: grid;
    grid-template-columns: 1.1fr .9fr;
    align-items: center;
    gap: 32px;
    margin-bottom: 54px;
    backdrop-filter: blur(8px);
  }
  .newsletter-card h3 {
    font-family: var(--active-head);
    font-size: clamp(22px, 2.6vw, 30px);
    font-weight: 800;
    margin-bottom: 8px;
  }
  .newsletter-card p { font-size: 14.5px; color: rgba(255,255,255,.88); }
  .news-form {
    display: flex;
    gap: 10px;
  }
  .news-form input {
    flex: 1;
    min-width: 0;
    padding: 14px 18px;
    border-radius: 999px;
    border: 1px solid rgba(255,255,255,.32);
    background: rgba(255,255,255,.95);
    color: var(--ink);
    font-size: 14.5px;
    outline: none;
  }
  .news-note { font-size: 12px; color: rgba(255,255,255,.72); margin-top: 8px; }
  .form-ok {
    display: none;
    margin-top: 12px;
    padding: 11px 16px;
    border-radius: 12px;
    background: rgba(34,189,135,.22);
    border: 1px solid rgba(158,233,172,.5);
    color: #fff;
    font-size: 13.5px;
    font-weight: 600;
  }
  .form-ok.show { display: block; }

  .footer-grid {
    display: grid;
    grid-template-columns: .92fr 1.08fr;
    gap: 50px;
    align-items: start;
    padding-bottom: 50px;
    border-bottom: 1px solid rgba(255,255,255,.18);
  }
  .footer-brand img {
    height: 54px;
    filter: brightness(0) invert(1);
    margin-bottom: 18px;
  }
  .footer-brand h4 {
    font-family: var(--active-head);
    font-size: 21px;
    font-weight: 700;
    margin-bottom: 10px;
  }
  .footer-brand p {
    font-size: 14.5px;
    color: rgba(255,255,255,.86);
    margin-bottom: 22px;
    max-width: 440px;
  }
  .contact-meta {
    display: flex;
    flex-direction: column;
    gap: 12px;
    font-size: 14.5px;
    color: rgba(255,255,255,.92);
  }
  .contact-meta div {
    display: flex;
    align-items: flex-start;
    gap: 10px;
  }
  .contact-meta strong { color: var(--amber-2); }

  .contact-box {
    background: #fff;
    color: var(--ink);
    border-radius: 22px;
    padding: 34px 32px;
    box-shadow: 0 24px 54px rgba(4,16,48,.28);
  }
  .contact-box h3 {
    font-family: var(--active-head);
    font-size: 24px;
    font-weight: 800;
    margin-bottom: 6px;
  }
  .contact-box > p {
    font-size: 14px;
    color: var(--muted);
    margin-bottom: 22px;
  }
  .cf-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
    margin-bottom: 14px;
  }
  .cf-field { margin-bottom: 14px; }
  .cf-field label {
    display: block;
    font-size: 12.5px;
    font-weight: 700;
    color: var(--ink);
    margin-bottom: 6px;
  }
  .cf-field input,
  .cf-field textarea {
    width: 100%;
    padding: 12px 14px;
    border-radius: 12px;
    border: 1px solid #d9e1ee;
    background: #f9fbff;
    color: var(--ink);
    font-size: 14px;
    outline: none;
    transition: border-color .2s ease, box-shadow .2s ease;
  }
  .cf-field input:focus,
  .cf-field textarea:focus {
    border-color: var(--blue-3);
    box-shadow: 0 0 0 3px rgba(25,103,255,.12);
    background: #fff;
  }
  .cf-field textarea { resize: vertical; min-height: 108px; }
  .cf-ok {
    display: none;
    margin-top: 14px;
    padding: 12px 16px;
    border-radius: 12px;
    background: #e8f8f1;
    border: 1px solid #7dd3a8;
    color: #0e6f45;
    font-size: 13.5px;
    font-weight: 700;
  }
  .cf-ok.show { display: block; }

  .footer-bottom {
    padding-top: 24px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    font-size: 13px;
    color: rgba(255,255,255,.8);
  }
  .footer-bottom a { color: var(--amber-2); font-weight: 700; }

  .scroll-top {
    position: fixed;
    right: 22px;
    bottom: 22px;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    border: 0;
    background: linear-gradient(135deg, var(--blue-2), var(--blue-3));
    color: #fff;
    font-size: 18px;
    cursor: pointer;
    box-shadow: 0 10px 26px rgba(18,78,176,.35);
    opacity: 0;
    pointer-events: none;
    transition: opacity .25s ease, transform .2s ease;
    z-index: 80;
  }
  .scroll-top.show { opacity: 1; pointer-events: auto; }
  .scroll-top:hover { transform: translateY(-3px); }

  /* ── RESPONSIVE ── */
  @media (max-width: 980px) {
    .nav-links, .header-cta { display: none; }
    .mobile-toggle { display: inline-flex; }
    .hero-grid, .about-grid, .kpi-grid, .why-grid, .footer-grid, .newsletter-card {
      grid-template-columns: 1fr;
    }
    .hero-section { padding: 122px 0 88px; }
    .intro-grid, .testi-grid { grid-template-columns: repeat(2, 1fr); }
    .team-grid { grid-template-columns: repeat(2, 1fr); }
    .services-grid { grid-template-columns: 1fr; }
    .stats-band { grid-template-columns: 1fr; }
  }
  @media (max-width: 620px) {
    .hero-list, .about-badges, .about-checklist, .cf-row { grid-template-columns: 1fr; }
    .intro-grid, .testi-grid, .team-grid { grid-template-columns: 1fr; }
    .news-form { flex-direction: column; }
    .newsletter-card { padding: 26px 22px; }
    .contact-box { padding: 24px 20px; }
  }
</style>
</head>
<body>

<!-- HEADER -->
<header class="syal-header" id="syalHeader">
  <div class="container header-inner">
    <a href="#banner" class="brand-logo" aria-label="${brandTr}">
      <img src="/stock/syal/logo.webp" alt="${brandTr}" />
    </a>
    <div class="nav-wrap">
      <ul class="nav-links">
        <li><a href="#banner" data-i18n="nav_home">Ana Sayfa</a></li>
        <li><a href="#about" data-i18n="nav_about">Hakkımızda</a></li>
        <li><a href="#services" data-i18n="nav_services">Hizmetler</a></li>
        <li><a href="#team" data-i18n="nav_team">Ekip</a></li>
      </ul>
      <div class="lang-switch" role="group" aria-label="Language switcher">
        <button type="button" class="lang-btn active" data-lang="tr">TR</button>
        <button type="button" class="lang-btn" data-lang="ar">AR</button>
        <button type="button" class="lang-btn" data-lang="en">EN</button>
      </div>
      <a href="#contact" class="header-cta" data-i18n="nav_cta">İletişim Formu</a>
      <button type="button" class="mobile-toggle" id="mobOpen" aria-label="Menu">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
      </button>
    </div>
  </div>
</header>

<!-- MOBILE DRAWER -->
<div class="mobile-drawer" id="mobDrawer">
  <div class="mobile-panel">
    <button type="button" class="mobile-close" id="mobClose" aria-label="Close">×</button>
    <img src="/stock/syal/logo.webp" alt="${brandTr}" style="height:44px;filter:brightness(0) invert(1);object-fit:contain;align-self:flex-start;" />
    <ul class="mobile-links">
      <li><a href="#banner" data-i18n="nav_home">Ana Sayfa</a></li>
      <li><a href="#about" data-i18n="nav_about">Hakkımızda</a></li>
      <li><a href="#services" data-i18n="nav_services">Hizmetler</a></li>
      <li><a href="#team" data-i18n="nav_team">Ekip</a></li>
      <li><a href="#contact" data-i18n="nav_cta">İletişim Formu</a></li>
    </ul>
    <div class="lang-switch" style="align-self:flex-start;">
      <button type="button" class="lang-btn active" data-lang="tr">TR</button>
      <button type="button" class="lang-btn" data-lang="ar">AR</button>
      <button type="button" class="lang-btn" data-lang="en">EN</button>
    </div>
  </div>
</div>

<!-- HERO -->
<section class="hero-section" id="banner">
  <div class="container hero-grid">
    <div>
      <div class="hero-eyebrow">
        <span class="dot"></span>
        <span data-i18n="hero_badge">Türkiye → Arap Ülkeleri · E-Ticaret &amp; Fulfillment</span>
      </div>
      <h1 class="hero-title" data-i18n="hero_title">Alırız, Depolarız, Uçakla Göndeririz</h1>
      <p class="hero-lead" data-i18n-html="hero_lead"><strong>Gümrük işlemlerini biz çözer</strong>, Arap ülkelerindeki müşterilerinize hızlı teslimat yaparız.</p>
      <ul class="hero-list" id="heroList"></ul>
      <p class="hero-promise" data-i18n="hero_promise">Daha düşük maliyet. Daha yüksek teslimat oranı. Daha hızlı nakit dönüşü.</p>
      <div class="hero-actions">
        <a href="#contact" class="btn-amber" data-i18n="hero_cta">Hemen Başlayın</a>
        <a href="#services" class="btn-ghost" data-i18n="hero_cta2">Hizmetlerimizi İncele</a>
      </div>
    </div>
    <div class="hero-visual">
      <img src="/stock/syal/slider1.webp" alt="Syal Express Air Cargo & Fulfillment" />
    </div>
  </div>
</section>

<!-- INTRO 6 CARDS -->
<section class="intro-section" id="intro">
  <div class="container">
    <div class="intro-grid" id="introGrid"></div>
    <p class="intro-note" data-i18n="intro_note">* Süreler sezona ve hacme göre değişebilir. Güncel teslimat SLA’ları onboarding’de paylaşılır.</p>
  </div>
</section>

<!-- ABOUT -->
<section class="about-section" id="about">
  <img src="/stock/syal/abt-2.webp" alt="" class="about-deco-left" />
  <img src="/stock/syal/abt-5.webp" alt="" class="about-deco-right" />
  <div class="container about-grid">
    <div class="about-img">
      <img src="/stock/syal/abt-1.webp" alt="Syal Express Operations" />
    </div>
    <div>
      <div class="sec-title" style="margin-bottom:20px;">
        <span class="sec-kicker" data-i18n="about_kicker">Yatırım getirisini önemseyen markalar için tasarlandı</span>
        <h2 data-i18n="about_title">Kârınızı Böyle Büyütüyoruz</h2>
        <p data-i18n="about_desc">Türkiye’den Arap ülkelerine satışta dönüşüm ve nakit akışını yavaşlatan tüm engelleri kaldırıyoruz: dönüşüm odaklı Arapça lokalizasyon, direkt sınır ötesi gönderim, bölgesel fulfillment, son kilometre teslimat, sorunsuz kapıda ödeme (COD) ve gelirlerin Türkiye’ye hızlı aktarımı.</p>
      </div>
      <div class="about-badges">
        <div class="about-badge">
          <img src="/stock/syal/ab-icon1.webp" alt="" />
          <span data-i18n="about_b1">Şeffaf Fiyat &amp; SLA</span>
        </div>
        <div class="about-badge">
          <img src="/stock/syal/ab-icon2.webp" alt="" />
          <span data-i18n="about_b2">Nakit Dostu Kapıda Ödeme (COD)</span>
        </div>
      </div>
      <ul class="about-checklist" id="aboutList"></ul>
    </div>
  </div>
</section>

<!-- KPI / SLA -->
<section class="kpi-section" id="kpi">
  <div class="container kpi-grid">
    <div>
      <div class="sec-title" style="margin-bottom:24px;">
        <span class="sec-kicker" data-i18n="kpi_kicker">Güvenle Operasyon Yürütün</span>
        <h2 data-i18n="kpi_title">Marjınızı Koruyan KPI’lar</h2>
        <p data-i18n="kpi_desc">Hat bazlı SLA’ları açıkça yayınlıyor ve sizinle birlikte takip ediyoruz. Öngörülebilirlik = kârlılık. Aşağıdaki grafikler temsildir; detaylı SLA dokümanlarını onboarding’de paylaşıyoruz.</p>
      </div>
      <div class="kpi-list" id="kpiList"></div>
      <p class="kpi-disclaimer" data-i18n="kpi_note">* SLA’lar sezona ve hacme göre değişebilir; lansman öncesinde hedefleri birlikte netleştiriyoruz.</p>
    </div>
    <div class="kpi-visual">
      <img src="/stock/syal/abt-3.webp" alt="SLA & KPI Tracking" />
    </div>
  </div>
</section>

<!-- SERVICES + STATS -->
<section class="services-section" id="services">
  <img src="/stock/syal/s-bg.webp" alt="" class="services-bg" />
  <div class="container">
    <div class="sec-title center">
      <span class="sec-kicker" data-i18n="svc_kicker">Hizmetlerimiz</span>
      <h2 data-i18n="svc_title">Kâr Odaklı Hizmetler</h2>
    </div>
    <div class="services-grid" id="servicesGrid"></div>
    <div class="stats-band">
      <div>
        <div class="stat-num" dir="ltr">214+</div>
        <div class="stat-lbl" data-i18n="stat_1">Arap ülkelerinde büyüyen markalar</div>
      </div>
      <div>
        <div class="stat-num" dir="ltr">250K+</div>
        <div class="stat-lbl" data-i18n="stat_2">Özenle tamamlanan siparişler</div>
      </div>
      <div>
        <div class="stat-num" dir="ltr">180K+</div>
        <div class="stat-lbl" data-i18n="stat_3">Mutabakatı ve ödemesi tamamlanmış teslimatlar</div>
      </div>
    </div>
  </div>
</section>

<!-- WHY CHOOSE US -->
<section class="why-section" id="why">
  <div class="container why-grid">
    <div>
      <div class="sec-title" style="margin-bottom:18px;">
        <span class="sec-kicker" data-i18n="why_kicker">Neden Bizi Seçmelisiniz</span>
        <h2 data-i18n="why_title">Kâr Öncelikli, Sorunsuz Operasyon</h2>
        <p data-i18n="why_desc">2010’dan beri kârlılığı koruyan operasyonlar kuruyoruz: öngörülebilir kargo, hatasız fulfillment, yüksek ilk deneme teslimatı ve sorunsuz kapıda ödeme (COD). Maliyet azalır, nakit daha hızlı döner, kârınız büyür.</p>
      </div>
      <div class="why-list" id="whyList"></div>
    </div>
    <div class="why-visual">
      <img src="/stock/syal/abt-6.webp" alt="Why Choose Syal Express" />
    </div>
  </div>
</section>

<!-- LEADERSHIP TEAM -->
<section class="team-section" id="team">
  <img src="/stock/syal/shape3.webp" alt="" class="team-deco-left" />
  <div class="container">
    <div class="sec-title center">
      <span class="sec-kicker" data-i18n="team_kicker">Liderlik Ekibi</span>
      <h2 data-i18n="team_title">Lojistikte Deneyimli Liderlik</h2>
    </div>
    <div class="team-grid" id="teamGrid"></div>
  </div>
</section>

<!-- TESTIMONIALS -->
<section class="testi-section" id="testimonials">
  <div class="container">
    <div class="sec-title center">
      <span class="sec-kicker" data-i18n="testi_kicker">Müşterilerimiz Ne Diyor</span>
      <h2 data-i18n="testi_title">Gerçek Sonuçlar, Net Yorumlar</h2>
      <p data-i18n="testi_desc">Arapça lokalizasyon, öngörülebilir kargo, doğru fulfillment ve zamanında COD mutabakatı için Syal Express’i tercih ediyorlar.</p>
    </div>
    <div class="testi-grid" id="testiGrid"></div>
    <div class="testi-dots" id="testiDots"></div>
  </div>
</section>

<!-- FOOTER / NEWSLETTER / CONTACT -->
<footer class="footer-section" id="contact">
  <div class="container">
    <div class="newsletter-card">
      <div>
        <h3 data-i18n="news_title">Bağlantıda Kalın</h3>
        <p data-i18n="news_desc">Hat ücretleri, SLA güncellemeleri ve kârlı büyüme ipuçlarını e-postanıza alın. Ayrıca web sitesi, CRM ve operasyon araçları için 3 ay ücretsiz fırsatları kaçırmayın.</p>
      </div>
      <div>
        <form class="news-form" id="newsForm">
          <input type="email" id="newsEmail" required data-i18n-ph="news_ph" placeholder="E-posta adresiniz" />
          <button type="submit" class="btn-amber" style="padding:13px 26px;" data-i18n="news_btn">Abone Ol</button>
        </form>
        <div class="news-note" data-i18n="news_note">Abone olarak ticari iletileri almayı kabul ediyorum. İstediğiniz zaman çıkabilirsiniz.</div>
        <div class="form-ok" id="newsOk" data-i18n="news_ok">Teşekkürler! Bültenimize başarıyla abone oldunuz.</div>
      </div>
    </div>

    <div class="footer-grid">
      <div class="footer-brand">
        <img src="/stock/syal/logo.webp" alt="${brandTr}" />
        <h4 data-i18n="foot_h">Kârınızı Artırmaya Başlayın</h4>
        <p data-i18n="foot_desc">Türkiye’den Arap pazarına açılım: dönüşüm sağlayan lokalizasyon, doğrudan gönderim, bölgesel fulfillment, son kilometre &amp; kapıda ödeme — ayrıca hemen satışa başlamanız için 3 ay ücretsiz e-ticaret ve CRM.</p>
        <div class="contact-meta">
          <div><strong data-i18n="addr_lbl">Adres:</strong> <span>Oranienburger Straße 45, Berlin 10117</span></div>
          <div><strong data-i18n="mail_lbl">E-posta:</strong> <span dir="ltr">${email}</span></div>
          <div><strong data-i18n="tel_lbl">Telefon:</strong> <span dir="ltr">${phone}</span></div>
        </div>
      </div>

      <div class="contact-box">
        <h3 data-i18n="cf_title">İletişime Geçin</h3>
        <p data-i18n="cf_desc">Ürünler, adetler, hedef ülkeler ve başlangıç tarihi—kısaca paylaşın; SLA’lar ve kâr planı ile dönüş yapalım.</p>
        <form id="contactForm">
          <div class="cf-row">
            <div class="cf-field" style="margin-bottom:0;">
              <label for="cfName" data-i18n="cf_name">Ad Soyad</label>
              <input id="cfName" type="text" required data-i18n-ph="cf_name_ph" placeholder="Ad Soyad" />
            </div>
            <div class="cf-field" style="margin-bottom:0;">
              <label for="cfEmail" data-i18n="cf_email">E-posta</label>
              <input id="cfEmail" type="email" required data-i18n-ph="cf_email_ph" placeholder="E-posta adresiniz" />
            </div>
          </div>
          <div class="cf-field">
            <label for="cfPhone" data-i18n="cf_phone">Telefon</label>
            <input id="cfPhone" type="tel" data-i18n-ph="cf_phone_ph" placeholder="Telefon (opsiyonel)" />
          </div>
          <div class="cf-field">
            <label for="cfMsg" data-i18n="cf_msg">Mesajınız</label>
            <textarea id="cfMsg" required data-i18n-ph="cf_msg_ph" placeholder="Ürünleri, adetleri, hedef ülkeleri ve başlangıç tarihini yazın. Size SLA’lar ve kâr planı ile dönüş yapacağız."></textarea>
          </div>
          <button type="submit" class="btn-amber" style="width:100%;" data-i18n="cf_submit">Gönder</button>
          <div class="cf-ok" id="cfOk" data-i18n="cf_ok">Talebiniz başarıyla alındı! Operasyon ekibimiz en kısa sürede SLA ve kâr planı ile dönüş yapacaktır.</div>
        </form>
      </div>
    </div>

    <div class="footer-bottom">
      <div data-i18n="copyright">2025 © Tüm hakları saklıdır. ${brandTr}</div>
      <div><span data-i18n="powered">Powered by</span> <a href="#banner">SitePilot</a></div>
    </div>
  </div>
</footer>

<button type="button" class="scroll-top" id="scrollTopBtn" aria-label="Scroll to top">↑</button>

<script>
(function() {
  const BRAND = { tr: ${JSON.stringify(brandTr)}, ar: ${JSON.stringify(brandAr)}, en: ${JSON.stringify(brandEn)} };

  const I18N = {
    tr: {
      dir: 'ltr',
      nav_home: 'Ana Sayfa',
      nav_about: 'Hakkımızda',
      nav_services: 'Hizmetler',
      nav_team: 'Ekip',
      nav_cta: 'İletişim Formu',
      hero_badge: 'Türkiye → Arap Ülkeleri · E-Ticaret & Fulfillment',
      hero_title: 'Alırız, Depolarız, Uçakla Göndeririz',
      hero_lead: '<strong>Gümrük işlemlerini biz çözer</strong>, Arap ülkelerindeki müşterilerinize hızlı teslimat yaparız.',
      hero_list: [
        'Ürün kabulü ve güvenli depolama',
        'Siparişleri anında paketleme',
        'Uçakla hızlı sevkiyat',
        'Gümrük süreçlerinin hızlı çözümü',
        'Kapıya teslim + teslimat kanıtı (POD)',
        'Kapıda ödeme (COD) tahsilatı ve güvenli mutabakat',
        'COD gelirlerinin Türkiye’ye hızlı aktarımı'
      ],
      hero_promise: 'Daha düşük maliyet. Daha yüksek teslimat oranı. Daha hızlı nakit dönüşü.',
      hero_cta: 'Hemen Başlayın',
      hero_cta2: 'Hizmetlerimizi İncele',
      intro_note: '* Süreler sezona ve hacme göre değişebilir. Güncel teslimat SLA’ları onboarding’de paylaşılır.',
      about_kicker: 'Yatırım getirisini önemseyen markalar için tasarlandı',
      about_title: 'Kârınızı Böyle Büyütüyoruz',
      about_desc: 'Türkiye’den Arap ülkelerine satışta dönüşüm ve nakit akışını yavaşlatan tüm engelleri kaldırıyoruz: dönüşüm odaklı Arapça lokalizasyon, direkt sınır ötesi gönderim, bölgesel fulfillment, son kilometre teslimat, sorunsuz kapıda ödeme (COD) ve gelirlerin Türkiye’ye hızlı aktarımı.',
      about_b1: 'Şeffaf Fiyat & SLA',
      about_b2: 'Nakit Dostu Kapıda Ödeme (COD)',
      about_list: [
        'Dönüşüm odaklı Arapça vitrin ve ürün sayfaları',
        'Türkiye’den Arap ülkelerine direkt gönderim; öngörülebilir teslimatlar',
        'Bölgesel fulfillment: ürün kabulü, depolama, pick & pack',
        'Uygun bölgelerde aynı gün çıkış',
        'Yüksek ilk deneme teslimat oranı + teslimat kanıtı (POD)',
        'Kapıda ödeme (COD) tahsilatı; şeffaf ve planlı mutabakat',
        'Web sitesi, CRM ve operasyon araçları 3 ay ücretsiz'
      ],
      kpi_kicker: 'Güvenle Operasyon Yürütün',
      kpi_title: 'Marjınızı Koruyan KPI’lar',
      kpi_desc: 'Hat bazlı SLA’ları açıkça yayınlıyor ve sizinle birlikte takip ediyoruz. Öngörülebilirlik = kârlılık. Aşağıdaki grafikler temsildir; detaylı SLA dokümanlarını onboarding’de paylaşıyoruz.',
      kpi_note: '* SLA’lar sezona ve hacme göre değişebilir; lansman öncesinde hedefleri birlikte netleştiriyoruz.',
      svc_kicker: 'Hizmetlerimiz',
      svc_title: 'Kâr Odaklı Hizmetler',
      stat_1: 'Arap ülkelerinde büyüyen markalar',
      stat_2: 'Özenle tamamlanan siparişler',
      stat_3: 'Mutabakatı ve ödemesi tamamlanmış teslimatlar',
      why_kicker: 'Neden Bizi Seçmelisiniz',
      why_title: 'Kâr Öncelikli, Sorunsuz Operasyon',
      why_desc: '2010’dan beri kârlılığı koruyan operasyonlar kuruyoruz: öngörülebilir kargo, hatasız fulfillment, yüksek ilk deneme teslimatı ve sorunsuz kapıda ödeme (COD). Maliyet azalır, nakit daha hızlı döner, kârınız büyür.',
      team_kicker: 'Liderlik Ekibi',
      team_title: 'Lojistikte Deneyimli Liderlik',
      testi_kicker: 'Müşterilerimiz Ne Diyor',
      testi_title: 'Gerçek Sonuçlar, Net Yorumlar',
      testi_desc: 'Arapça lokalizasyon, öngörülebilir kargo, doğru fulfillment ve zamanında COD mutabakatı için Syal Express’i tercih ediyorlar.',
      news_title: 'Bağlantıda Kalın',
      news_desc: 'Hat ücretleri, SLA güncellemeleri ve kârlı büyüme ipuçlarını e-postanıza alın. Ayrıca web sitesi, CRM ve operasyon araçları için 3 ay ücretsiz fırsatları kaçırmayın.',
      news_ph: 'E-posta adresiniz',
      news_btn: 'Abone Ol',
      news_note: 'Abone olarak ticari iletileri almayı kabul ediyorum. İstediğiniz zaman çıkabilirsiniz.',
      news_ok: 'Teşekkürler! Bültenimize başarıyla abone oldunuz.',
      foot_h: 'Kârınızı Artırmaya Başlayın',
      foot_desc: 'Türkiye’den Arap pazarına açılım: dönüşüm sağlayan lokalizasyon, doğrudan gönderim, bölgesel fulfillment, son kilometre & kapıda ödeme — ayrıca hemen satışa başlamanız için 3 ay ücretsiz e-ticaret ve CRM.',
      addr_lbl: 'Adres:',
      mail_lbl: 'E-posta:',
      tel_lbl: 'Telefon:',
      cf_title: 'İletişime Geçin',
      cf_desc: 'Ürünler, adetler, hedef ülkeler ve başlangıç tarihi—kısaca paylaşın; SLA’lar ve kâr planı ile dönüş yapalım.',
      cf_name: 'Ad Soyad',
      cf_name_ph: 'Ad Soyad',
      cf_email: 'E-posta',
      cf_email_ph: 'E-posta adresiniz',
      cf_phone: 'Telefon',
      cf_phone_ph: 'Telefon (opsiyonel)',
      cf_msg: 'Mesajınız',
      cf_msg_ph: 'Ürünleri, adetleri, hedef ülkeleri ve başlangıç tarihini yazın. Size SLA’lar ve kâr planı ile dönüş yapacağız.',
      cf_submit: 'Gönder',
      cf_ok: 'Talebiniz başarıyla alındı! Operasyon ekibimiz en kısa sürede SLA ve kâr planı ile dönüş yapacaktır.',
      copyright: '2025 © Tüm hakları saklıdır. ' + BRAND.tr,
      powered: 'Altyapı'
    },
    ar: {
      dir: 'rtl',
      nav_home: 'الرئيسية',
      nav_about: 'من نحن',
      nav_services: 'الخدمات',
      nav_team: 'فريق القيادة',
      nav_cta: 'نموذج التواصل',
      hero_badge: 'تركيا ← الدول العربية · تجارة إلكترونية وتجهيز طلبات',
      hero_title: 'نستلم، نخزّن، ونشحن جواً',
      hero_lead: '<strong>نتولى إجراءات الجمارك بالكامل</strong> ونوصل طلباتك بسرعة لعملائك في الدول العربية.',
      hero_list: [
        'استلام المنتجات وتخزينها بأمان',
        'تجهيز وتغليف الطلبات فوراً',
        'شحن جوي سريع ومباشر',
        'تخليص جمركي سريع وسلس',
        'توصيل حتى الباب مع إثبات تسليم (POD)',
        'تحصيل الدفع عند الاستلام (COD) ومطابقة شفافة',
        'تحويل عوائد COD إلى تركيا بسرعة وأمان'
      ],
      hero_promise: 'تكلفة أقل. نسبة تسليم أعلى. دورة نقدية أسرع.',
      hero_cta: 'ابدأ الآن',
      hero_cta2: 'استكشف خدماتنا',
      intro_note: '* قد تختلف المدد حسب الموسم وحجم الطلبات. يتم مشاركة اتفاقيات SLA المحدثة عند بدء العمل.',
      about_kicker: 'مصمّم للعلامات التجارية المهتمة بعائد الاستثمار',
      about_title: 'هكذا ننمّي أرباحك',
      about_desc: 'نزيل جميع العقبات التي تبطئ التحويل والتدفق النقدي عند البيع من تركيا إلى العالم العربي: تعريب وتوطين موجّه للتحويل، شحن دولي مباشر، مستودعات وتجهيز إقليمي، توصيل الميل الأخير، تحصيل دفع عند الاستلام (COD)، وتحويل سريع للإيرادات إلى تركيا.',
      about_b1: 'أسعار شفافة واتفاقيات SLA',
      about_b2: 'دفع عند الاستلام مرن (COD)',
      about_list: [
        'متجر عربي وصفحات منتجات مصمّمة لرفع التحويل',
        'شحن مباشر من تركيا إلى الدول العربية بمواعيد واضحة',
        'تجهيز إقليمي: استلام، تخزين، فرز وتغليف',
        'خروج الطلبات في نفس اليوم للمناطق المؤهلة',
        'نسبة تسليم مرتفعة من أول محاولة مع إثبات تسليم (POD)',
        'تحصيل COD ومطابقة مالية مجدولة وشفافة',
        'موقع إلكتروني ونظام CRM وأدوات تشغيل مجاناً لمدة 3 أشهر'
      ],
      kpi_kicker: 'تشغيل بثقة كاملة',
      kpi_title: 'مؤشرات أداء تحمي هامش ربحك',
      kpi_desc: 'نعلن اتفاقيات مستوى الخدمة (SLA) لكل خط شحن بوضوح ونتابعها معك خطوة بخطوة. القابلية للتوقع = ربحية مستدامة.',
      kpi_note: '* قد تتغير مؤشرات SLA حسب الموسم وحجم الشحنات ويتم تثبيتها معك قبل الإطلاق.',
      svc_kicker: 'خدماتنا',
      svc_title: 'خدمات موجّهة للربحية',
      stat_1: 'علامة تجارية تنمو في العالم العربي',
      stat_2: 'طلب تم تجهيزه وتسليمه بعناية',
      stat_3: 'تسليم تمت مطابقته وتحويل قيمته',
      why_kicker: 'لماذا تختارنا',
      why_title: 'عمليات سلسة بأولوية الربحية',
      why_desc: 'منذ عام 2010 نبني عمليات لوجستية تحمي هوامش الربح: شحن متوقع، تجهيز خالٍ من الأخطاء، نسبة تسليم مرتفعة، وتحصيل COD منتظم.',
      team_kicker: 'فريق القيادة',
      team_title: 'خبرة قيادية في اللوجستيات',
      testi_kicker: 'ماذا يقول عملاؤنا',
      testi_title: 'نتائج حقيقية وآراء واضحة',
      testi_desc: 'يختارون سيال إكسبرس للتوطين العربي والشحن الموثوق والتجهيز الدقيق وتسوية COD في موعدها.',
      news_title: 'ابقَ على تواصل',
      news_desc: 'احصل على تحديثات أسعار الخطوط واتفاقيات SLA ونصائح النمو عبر بريدك الإلكتروني، ولا تفوّت عرض 3 أشهر مجانية للموقع وCRM.',
      news_ph: 'بريدك الإلكتروني',
      news_btn: 'اشترك الآن',
      news_note: 'باشتراكك توافق على تلقي التحديثات التجارية ويمكنك إلغاء الاشتراك في أي وقت.',
      news_ok: 'شكراً لك! تم تسجيل اشتراكك في النشرة بنجاح.',
      foot_h: 'ابدأ بتنمية أرباحك الآن',
      foot_desc: 'التوسع من تركيا إلى السوق العربي: توطين احترافي، شحن مباشر، تجهيز إقليمي، توصيل الميل الأخير، ودفع عند الاستلام مع 3 أشهر مجانية للتجارة الإلكترونية وCRM.',
      addr_lbl: 'العنوان:',
      mail_lbl: 'البريد:',
      tel_lbl: 'الهاتف:',
      cf_title: 'تواصل معنا',
      cf_desc: 'شاركنا المنتجات والكميات والدول المستهدفة وموعد الإطلاق، وسنعود إليك بخطة الربحية وSLA.',
      cf_name: 'الاسم الكامل',
      cf_name_ph: 'الاسم الكامل',
      cf_email: 'البريد الإلكتروني',
      cf_email_ph: 'بريدك الإلكتروني',
      cf_phone: 'الهاتف',
      cf_phone_ph: 'رقم الهاتف (اختياري)',
      cf_msg: 'رسالتك',
      cf_msg_ph: 'اكتب نوع المنتجات، الكميات، الدول المستهدفة، وتاريخ البدء المقترح...',
      cf_submit: 'إرسال الطلب',
      cf_ok: 'تم استلام طلبك بنجاح! سيتواصل معك فريق العمليات قريباً بخطة الربحية وSLA.',
      copyright: '2025 © جميع الحقوق محفوظة. ' + BRAND.ar,
      powered: 'مشغّل بواسطة'
    },
    en: {
      dir: 'ltr',
      nav_home: 'Home',
      nav_about: 'About',
      nav_services: 'Services',
      nav_team: 'Team',
      nav_cta: 'Contact Form',
      hero_badge: 'Turkey → Arab Markets · E-Commerce & Fulfillment',
      hero_title: 'We Receive, Store & Ship by Air',
      hero_lead: '<strong>We handle customs clearance</strong> and deliver fast to your customers across Arab countries.',
      hero_list: [
        'Inbound receiving & secure warehousing',
        'Instant order packing & labeling',
        'Fast direct air freight dispatch',
        'Streamlined customs clearance',
        'Door-to-door delivery + Proof of Delivery (POD)',
        'Cash on Delivery (COD) collection & reconciliation',
        'Fast remittance of COD revenue to Turkey'
      ],
      hero_promise: 'Lower costs. Higher delivery rates. Faster cash cycle.',
      hero_cta: 'Get Started',
      hero_cta2: 'Explore Services',
      intro_note: '* Timelines may vary by season and volume. Current delivery SLAs are shared during onboarding.',
      about_kicker: 'Built for ROI-driven brands',
      about_title: 'How We Grow Your Profit',
      about_desc: 'We remove every bottleneck slowing conversion and cash flow from Turkey to Arab countries: conversion-focused Arabic localization, direct cross-border shipping, regional fulfillment, last-mile delivery, seamless COD, and rapid remittance to Turkey.',
      about_b1: 'Transparent Pricing & SLA',
      about_b2: 'Cash-Friendly COD',
      about_list: [
        'Conversion-focused Arabic storefront & product pages',
        'Direct Turkey-to-Arab shipping with predictable transit',
        'Regional fulfillment: receiving, storage, pick & pack',
        'Same-day dispatch across eligible hubs',
        'High first-attempt delivery rate + Proof of Delivery (POD)',
        'COD collection with transparent, scheduled settlement',
        '3 months free website, CRM & operations tools'
      ],
      kpi_kicker: 'Operate With Confidence',
      kpi_title: 'KPIs That Protect Your Margin',
      kpi_desc: 'We publish lane-level SLAs clearly and track them with you. Predictability equals profitability. Charts below represent benchmark targets.',
      kpi_note: '* SLAs may vary by season and volume; final targets are aligned before launch.',
      svc_kicker: 'Our Services',
      svc_title: 'Profit-Focused Services',
      stat_1: 'Brands scaling across Arab markets',
      stat_2: 'Orders fulfilled with precision',
      stat_3: 'Deliveries settled and paid out',
      why_kicker: 'Why Choose Us',
      why_title: 'Profit-First, Seamless Operations',
      why_desc: 'Since 2010 we have built margin-protecting logistics: predictable freight, error-free fulfillment, high first-attempt delivery, and reliable COD reconciliation.',
      team_kicker: 'Leadership Team',
      team_title: 'Experienced Logistics Leadership',
      testi_kicker: 'Client Voices',
      testi_title: 'Real Results, Clear Feedback',
      testi_desc: 'Brands choose Syal Express for Arabic localization, predictable shipping, accurate fulfillment, and punctual COD payouts.',
      news_title: 'Stay Connected',
      news_desc: 'Get lane rates, SLA updates, and profitable growth tips straight to your inbox—plus 3 months free website, CRM & operations tools.',
      news_ph: 'Your email address',
      news_btn: 'Subscribe',
      news_note: 'By subscribing you agree to receive updates. You may unsubscribe anytime.',
      news_ok: 'Thank you! You have successfully subscribed to our newsletter.',
      foot_h: 'Start Scaling Your Profit',
      foot_desc: 'Expand from Turkey into Arab markets with converting localization, direct shipping, regional fulfillment, last-mile & COD—plus 3 months free e-commerce and CRM.',
      addr_lbl: 'Address:',
      mail_lbl: 'Email:',
      tel_lbl: 'Phone:',
      cf_title: 'Get in Touch',
      cf_desc: 'Share your products, volume, target countries, and launch date—we will reply with SLAs and a profit plan.',
      cf_name: 'Full Name',
      cf_name_ph: 'Full Name',
      cf_email: 'Email',
      cf_email_ph: 'Your email address',
      cf_phone: 'Phone',
      cf_phone_ph: 'Phone (optional)',
      cf_msg: 'Message',
      cf_msg_ph: 'Describe your products, volumes, target markets, and launch date...',
      cf_submit: 'Send Message',
      cf_ok: 'Request received! Our operations team will reach out shortly with SLAs and a profit plan.',
      copyright: '2025 © All rights reserved. ' + BRAND.en,
      powered: 'Powered by'
    }
  };

  const INTRO_CARDS = [
    { grad: 'g-purple', svg: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>',
      tr: ['Doğrudan Gönderi', 'Türkiye’den Arap ülkelerine uçakla hızlı gönderim. Gümrük süreçleri bizde, teslimatlar öngörülebilir.'],
      ar: ['شحن مباشر', 'شحن جوي سريع من تركيا إلى الدول العربية مع إنهاء الجمارك بالكامل ومواعيد تسليم واضحة.'],
      en: ['Direct Shipping', 'Fast air freight from Turkey to Arab countries. Customs handled end-to-end with predictable delivery.'] },
    { grad: 'g-teal', svg: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
      tr: ['Kabul & Kalite Kontrol', 'Ürünleri hızlıca teslim alır, kontrol eder ve stoğa işleriz. Satışa hazır hâle gelir.'],
      ar: ['الاستلام وفحص الجودة', 'نستلم منتجاتك بسرعة، نفحص الجودة، ونُدخلها إلى المخزون لتكون جاهزة للبيع فوراً.'],
      en: ['Receiving & QC', 'We quickly receive, inspect, and register your inventory so products are ready to sell.'] },
    { grad: 'g-blue', svg: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.27 6.96L12 12.01l8.73-5.05M12 22.08V12"/></svg>',
      tr: ['Fulfillment & Envanter', 'Güvenli depolama, SKU takibi, düzenli sayım ve şeffaf raporlama tek panelde.'],
      ar: ['التخزين وإدارة المخزون', 'تخزين آمن، تتبع دقيق للرموز (SKU)، جرد دوري، وتقارير شفافة من لوحة تحكم واحدة.'],
      en: ['Fulfillment & Inventory', 'Secure warehousing, SKU tracking, regular cycle counts, and transparent reporting in one dashboard.'] },
    { grad: 'g-orange', svg: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>',
      tr: ['Pick & Pack', 'Aynı gün toplama ve paketleme. Standart etiketleme ile daha az iade, daha mutlu müşteri.'],
      ar: ['الفرز والتغليف', 'جمع وتغليف في نفس اليوم مع ملصقات قياسية لتقليل المرتجعات وزيادة رضا العملاء.'],
      en: ['Pick & Pack', 'Same-day picking and packing with standardized labeling for fewer returns and happier buyers.'] },
    { grad: 'g-peach', svg: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"/><path d="M16 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>',
      tr: ['Teslimat & Kapıda Ödeme', 'Son kilometre teslimat, kapıda ödeme (COD) tahsilatı ve teslimat kanıtı (POD) ile sorunsuz süreç.'],
      ar: ['التوصيل والدفع عند الاستلام', 'توصيل الميل الأخير، تحصيل الدفع عند الاستلام (COD)، وإثبات التسليم (POD) بسلاسة تامة.'],
      en: ['Delivery & COD', 'Last-mile delivery, Cash on Delivery (COD) collection, and Proof of Delivery (POD) end-to-end.'] },
    { grad: 'g-green', svg: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
      tr: ['E-Ticaret & Arapça', 'Arapça mağaza, ürün içerikleri ve müşteri mesajları. Web sitesi, CRM ve araçlar 3 ay ücretsiz.'],
      ar: ['التجارة الإلكترونية والتعريب', 'متجر عربي، محتوى منتجات ورسائل عملاء احترافية. الموقع ونظام CRM مجاناً لمدة 3 أشهر.'],
      en: ['E-Commerce & Arabic', 'Arabic storefront, localized product copy, and customer messaging. Website & CRM free for 3 months.'] }
  ];

  const KPIS = [
    { pct: 98, cls: 'c1',
      tr: 'Türkiye → Arap ülkeleri direkt transit (hedef: 4–6 iş günü)',
      ar: 'العبور المباشر من تركيا إلى الدول العربية (الهدف: 4–6 أيام عمل)',
      en: 'Direct Turkey → Arab transit (target: 4–6 business days)' },
    { pct: 95, cls: 'c2',
      tr: 'Fulfillment işlem hızı (cut-off öncesi aynı gün)',
      ar: 'سرعة تجهيز الطلبات (نفس اليوم قبل موعد الإغلاق)',
      en: 'Fulfillment processing speed (same-day before cut-off)' },
    { pct: 97, cls: 'c3',
      tr: 'Son kilometre kapsamı (Arap ülkelerinin tamamı)',
      ar: 'تغطية توصيل الميل الأخير (كافة الدول العربية)',
      en: 'Last-mile coverage (across Arab countries)' },
    { pct: 96, cls: 'c4',
      tr: 'Kapıda ödeme mutabakatı (zamanında ödeme, şeffaf raporlama)',
      ar: 'تسوية الدفع عند الاستلام (تحويل في الموعد وتقارير شفافة)',
      en: 'COD reconciliation (on-time payout & clear reporting)' }
  ];

  const SERVICES = [
    { grad: 'g-purple', svg: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.8 19.2L16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>',
      tr: ['Doğrudan Sınır Ötesi Gönderim', 'Türkiye’den Arap ülkelerine uçakla. Gümrük süreçleri bizde, proaktif bilgilendirme ile öngörülebilir teslimat ve korunmuş marjlar.'],
      ar: ['الشحن الجوي المباشر العابر للحدود', 'من تركيا إلى الدول العربية جواً. نتولى الجمارك بالكامل مع إشعارات استباقية لضمان التسليم وحماية هوامش الربح.'],
      en: ['Direct Cross-Border Shipping', 'By air from Turkey to Arab countries. Customs handled with proactive tracking for predictable delivery and protected margins.'] },
    { grad: 'g-teal', svg: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/></svg>',
      tr: ['Bölgesel Fulfillment Çözümü', 'Ürün kabul, depolama, sipariş işleme, pick & pack ve sevkiyat. Tüm Arap ülkelerinde son kilometre teslimat, COD tahsilatı ve şeffaf mutabakat.'],
      ar: ['حلول التخزين والتجهيز الإقليمي', 'استلام المنتجات، التخزين، معالجة الطلبات، الفرز والتغليف، والتوصيل مع تحصيل COD وتسوية شفافة.'],
      en: ['Regional Fulfillment Solution', 'Receiving, storage, order processing, pick & pack, dispatch, last-mile delivery, COD collection, and transparent settlement.'] },
    { grad: 'g-blue', svg: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s-8-4.5-8-11.8A8 8 0 0 1 12 2a8 8 0 0 1 8 8.2c0 7.3-8 11.8-8 11.8z"/><circle cx="12" cy="10" r="3"/></svg>',
      tr: ['Son Kilometre Teslimat', 'Kapıdan kapıya teslimat, teslimat kanıtı (POD) ve Arapça müşteri desteği. Daha yüksek ilk deneme teslimatı, daha az iade/COD başarısızlığı.'],
      ar: ['توصيل الميل الأخير', 'توصيل من الباب إلى الباب، إثبات تسليم (POD)، ودعم عملاء باللغة العربية لرفع نسبة النجاح وتقليل المرتجعات.'],
      en: ['Last-Mile Delivery', 'Door-to-door delivery, Proof of Delivery (POD), and Arabic customer support for higher first-attempt rates and fewer returns.'] },
    { grad: 'g-orange', svg: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/></svg>',
      tr: ['Kapıda Ödeme Tahsilatı & Havale', 'Mutabakat ve raporlama anlaşılmış takvime göre. COD gelirlerinin Türkiye’ye hızlı ve güvenli aktarımı.'],
      ar: ['تحصيل الدفع عند الاستلام والتحويل', 'مطابقة مالية وتقارير حسب جدول متفق عليه، مع تحويل سريع وآمن لإيرادات COD إلى تركيا.'],
      en: ['COD Collection & Remittance', 'Scheduled reconciliation and clear reporting with fast, secure remittance of COD revenues to Turkey.'] }
  ];

  const WHY_ITEMS = [
    { icon: '/stock/syal/wc-icon1.webp',
      tr: ['Deneyimli Operasyon Ekibi', 'Hat taşımadan son kilometreye kadar belgeli süreçler. Net sorumluluk, hızlı eskalasyon, ölçülebilir sonuç.'],
      ar: ['فريق عمليات خبير', 'إجراءات موثقة من الشحن الجوي حتى الميل الأخير مع مسؤولية واضحة ونتائج قابلة للقياس.'],
      en: ['Experienced Operations Team', 'Documented workflows from linehaul to last-mile with clear ownership and measurable outcomes.'] },
    { icon: '/stock/syal/wc-icon2.webp',
      tr: ['Güvenlik & Uyum', 'Güvenli tesisler, yetkili iş ortakları ve mevzuata uyumlu veri yönetimi. Ürünleriniz ve müşteri güveni koruma altında.'],
      ar: ['الأمان والامتثال', 'منشآت مؤمّنة وشركاء معتمدون وإدارة بيانات متوافقة لحماية منتجاتك وثقة عملائك.'],
      en: ['Security & Compliance', 'Secure facilities, licensed partners, and compliant data handling protecting your goods and customer trust.'] },
    { icon: '/stock/syal/wc-icon3.webp',
      tr: ['Büyüme İçin Entegre Destek', '3 ay ücretsiz web sitesi, CRM ve operasyon araçları. Dönüşüm odaklı Arapça yerelleştirme ve içerik desteği dahil.'],
      ar: ['دعم متكامل للنمو', 'موقع إلكتروني ونظام CRM وأدوات تشغيل مجاناً لمدة 3 أشهر مع دعم التوطين والمحتوى العربي.'],
      en: ['Integrated Growth Support', '3 months free website, CRM, and operations tools including Arabic localization and content support.'] }
  ];

  const TEAM = [
    { img: '/stock/syal/badawi.webp', name: 'Ahmed Badawi',
      tr: 'Kurucu Ortak • CEO', ar: 'شريك مؤسس • الرئيس التنفيذي', en: 'Co-Founder • CEO' },
    { img: '/stock/syal/sam.webp', name: 'Sameh Awdala',
      tr: 'Kurucu Ortak • CTO', ar: 'شريك مؤسس • المدير التقني', en: 'Co-Founder • CTO' },
    { img: '/stock/syal/bassem.webp', name: 'Bassem Arafa',
      tr: 'Operasyon Direktörü • COO', ar: 'مدير العمليات • COO', en: 'Chief Operating Officer • COO' },
    { img: '/stock/syal/hamada.webp', name: 'Ahmed Hemada',
      tr: 'Finans Direktörü • CFO', ar: 'المدير المالي • CFO', en: 'Chief Financial Officer • CFO' }
  ];

  const TESTIMONIALS = [
    { name: 'Ahmet Yılmaz',
      tr: ['Toptancı', '“Teslimatlar söz verilen sürede, nakit akışı planladığımız gibi.”'],
      ar: ['تاجر جملة', '«التسليمات تتم في الوقت المحدد تماماً والتدفق النقدي يسير كما خططنا.»'],
      en: ['Wholesaler', '“Deliveries arrive on schedule and cash flow matches our plan.”'] },
    { name: 'Ayşe Demir',
      tr: ['E-ticaret Sahibi', '“Gümrük ve bildirimler net; sürpriz masraf çıkmıyor.”'],
      ar: ['صاحبة متجر إلكتروني', '«الجمارك والإشعارات واضحة تماماً ولا توجد أي تكاليف مفاجئة.»'],
      en: ['E-commerce Owner', '“Customs and updates are clear; zero surprise fees.”'] },
    { name: 'Mehmet Kaya',
      tr: ['Marka Sahibi', '“COD mutabakatı saat gibi işliyor, raporlar şeffaf.”'],
      ar: ['صاحب علامة تجارية', '«تسوية الدفع عند الاستلام دقيقة كالساعة والتقارير شفافة.»'],
      en: ['Brand Owner', '“COD reconciliation runs like clockwork with clear reports.”'] },
    { name: 'Omar Haddad',
      tr: ['Perakendeci', '“Körfez genelinde teslimat süreleri son derece güvenilir.”'],
      ar: ['تاجر تجزئة', '«أوقات التوصيل موثوقة جداً في جميع دول الخليج.»'],
      en: ['Retailer', '“Delivery times are reliable across GCC.”'] },
    { name: 'Leila Mansour',
      tr: ['D2C Kurucusu', '“Arapça müşteri desteği dönüşüm oranımızı ciddi artırdı.”'],
      ar: ['مؤسسة علامة D2C', '«الدعم العربي رفع معدل التحويل لدينا بشكل ملحوظ.»'],
      en: ['D2C Founder', '“Arabic CX boosted our conversion significantly.”'] },
    { name: 'Rana Khalil',
      tr: ['Finans Lideri', '“COD mutabakatı ve raporlaması her zaman dakik.”'],
      ar: ['مديرة مالية', '«مطابقة الدفع عند الاستلام والتحويلات دائماً في موعدها.»'],
      en: ['Finance Lead', '“COD reconciliation is punctual and transparent.”'] },
    { name: 'Elif Karaca',
      tr: ['D2C Kurucusu', '“Arapça vitrin dönüşümü ciddi artırdı.”'],
      ar: ['مؤسسة علامة D2C', '«واجهة المتجر العربية رفعت المبيعات بشكل ملموس.»'],
      en: ['D2C Founder', '“The Arabic storefront lifted our conversion rate.”'] },
    { name: 'Ali Şahin',
      tr: ['Perakendeci', '“POD sayesinde iade tartışmaları tamamen bitti.”'],
      ar: ['تاجر تجزئة', '«بفضل إثبات التسليم (POD) انتهت خلافات المرتجعات.»'],
      en: ['Retailer', '“Proof of Delivery ended return disputes completely.”'] },
    { name: 'Tariq Youssef',
      tr: ['Toptancı', '“Kapsama alanı geniş ve POD dokümantasyonu kusursuz.”'],
      ar: ['تاجر جملة', '«التغطية واسعة وتوثيق التسليم ممتاز للغاية.»'],
      en: ['Wholesaler', '“Great coverage and clean POD documentation.”'] }
  ];

  let currentLang = 'tr';
  let slidePage = 0;

  function renderDynamic() {
    const t = I18N[currentLang];
    document.documentElement.lang = currentLang;
    document.documentElement.dir = t.dir;

    document.querySelectorAll('[data-i18n]').forEach(el => {
      const k = el.getAttribute('data-i18n');
      if (t[k]) el.textContent = t[k];
    });
    document.querySelectorAll('[data-i18n-html]').forEach(el => {
      const k = el.getAttribute('data-i18n-html');
      if (t[k]) el.innerHTML = t[k];
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(el => {
      const k = el.getAttribute('data-i18n-ph');
      if (t[k]) el.setAttribute('placeholder', t[k]);
    });
    document.querySelectorAll('.lang-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-lang') === currentLang);
    });

    document.getElementById('heroList').innerHTML = t.hero_list
      .map(item => '<li><span class="chk">✓</span><span>' + item + '</span></li>')
      .join('');

    document.getElementById('introGrid').innerHTML = INTRO_CARDS
      .map(c => '<div class="intro-card"><div class="intro-icon ' + c.grad + '">' + c.svg + '</div><h3>' + c[currentLang][0] + '</h3><p>' + c[currentLang][1] + '</p></div>')
      .join('');

    document.getElementById('aboutList').innerHTML = t.about_list
      .map(item => '<li>' + item + '</li>')
      .join('');

    document.getElementById('kpiList').innerHTML = KPIS
      .map(k => '<div class="kpi-item"><div class="kpi-head"><h4>' + k[currentLang] + '</h4><span class="kpi-pct" dir="ltr">' + k.pct + '%</span></div><div class="kpi-track"><div class="kpi-fill ' + k.cls + '" data-pct="' + k.pct + '"></div></div></div>')
      .join('');

    document.getElementById('servicesGrid').innerHTML = SERVICES
      .map(s => '<div class="svc-card"><div class="svc-icon ' + s.grad + '">' + s.svg + '</div><div><h3>' + s[currentLang][0] + '</h3><p>' + s[currentLang][1] + '</p></div></div>')
      .join('');

    document.getElementById('whyList').innerHTML = WHY_ITEMS
      .map(w => '<div class="why-item"><img src="' + w.icon + '" alt="" /><div><h4>' + w[currentLang][0] + '</h4><p>' + w[currentLang][1] + '</p></div></div>')
      .join('');

    document.getElementById('teamGrid').innerHTML = TEAM
      .map(m => '<div class="team-card"><div class="team-photo"><img src="' + m.img + '" alt="' + m.name + '" /></div><div class="team-meta"><span class="team-role">' + m[currentLang] + '</span><h3 class="team-name">' + m.name + '</h3></div></div>')
      .join('');

    renderTestimonials();
    animateKpis();
  }

  function renderTestimonials() {
    const perPage = 3;
    const totalPages = Math.ceil(TESTIMONIALS.length / perPage);
    if (slidePage >= totalPages) slidePage = 0;
    const slice = TESTIMONIALS.slice(slidePage * perPage, slidePage * perPage + perPage);
    document.getElementById('testiGrid').innerHTML = slice
      .map(x => '<div class="testi-card"><div><div class="testi-stars">★★★★★</div><p class="testi-quote">' + x[currentLang][1] + '</p></div><div class="testi-author"><h4>' + x.name + '</h4><span>' + x[currentLang][0] + '</span></div></div>')
      .join('');
    document.getElementById('testiDots').innerHTML = Array.from({ length: totalPages })
      .map((_, i) => '<button type="button" class="t-dot' + (i === slidePage ? ' active' : '') + '" data-page="' + i + '" aria-label="Slide ' + (i + 1) + '"></button>')
      .join('');
    document.querySelectorAll('.t-dot').forEach(dot => {
      dot.addEventListener('click', () => {
        slidePage = Number(dot.getAttribute('data-page')) || 0;
        renderTestimonials();
      });
    });
  }

  function animateKpis() {
    requestAnimationFrame(() => {
      document.querySelectorAll('.kpi-fill').forEach(el => {
        el.style.width = (el.getAttribute('data-pct') || '95') + '%';
      });
    });
  }

  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-lang');
      if (next && I18N[next]) {
        currentLang = next;
        renderDynamic();
      }
    });
  });

  // Mobile drawer
  const mobDrawer = document.getElementById('mobDrawer');
  document.getElementById('mobOpen').addEventListener('click', () => mobDrawer.classList.add('open'));
  document.getElementById('mobClose').addEventListener('click', () => mobDrawer.classList.remove('open'));
  mobDrawer.addEventListener('click', e => {
    if (e.target === mobDrawer || e.target.tagName === 'A') mobDrawer.classList.remove('open');
  });

  // Scroll header & back-to-top
  const header = document.getElementById('syalHeader');
  const topBtn = document.getElementById('scrollTopBtn');
  const onScroll = () => {
    const y = window.scrollY;
    header.classList.toggle('scrolled', y > 48);
    topBtn.classList.toggle('show', y > 360);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  topBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  // Newsletter form (in-page confirmation)
  document.getElementById('newsForm').addEventListener('submit', e => {
    e.preventDefault();
    document.getElementById('newsOk').classList.add('show');
    e.target.reset();
  });

  // Contact form (in-page confirmation)
  document.getElementById('contactForm').addEventListener('submit', e => {
    e.preventDefault();
    document.getElementById('cfOk').classList.add('show');
    e.target.reset();
  });

  renderDynamic();
  onScroll();
  setInterval(() => {
    slidePage = (slidePage + 1) % Math.ceil(TESTIMONIALS.length / 3);
    renderTestimonials();
  }, 6500);
})();
</script>
</body>
</html>`;
}
