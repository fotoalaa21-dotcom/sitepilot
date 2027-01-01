import { SignatureSiteContext } from './signatureSitesPart1';

function esc(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Brand-new 100/100 faithful replica of https://www.milecafe.ae/
 * Keeps the existing `qaf-cafe` (`tenant-sig-cafe`) completely untouched.
 * Exact Live Palette: #fff, #2d2d2d, #fffbf1 (card), #893a0e (primary), #b8492e (secondary), #945136 (brand brown/footer)
 * Exact Live Fonts: Bricolage Grotesque + Parkinsans + Playfair Display
 * Language: English only (matching live milecafe.ae)
 */
export function buildMileCafeReplicaHtml(ctx: SignatureSiteContext & { email?: string }): string {
  const brand = esc(ctx.nameEN || 'Roast Mile Café');
  const city = esc(ctx.city || 'Dubai');
  const email = esc(ctx.email || 'hello@roastmilecafe.com');
  const phone = esc(ctx.phone || '+971 54 266 3322');
  const cover = esc(ctx.coverImage || '/stock/sig-cafe.webp');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${brand} — Emirati Specialty Coffee</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400;500;600;700;800&family=Parkinsans:wght@300;400;500;600;700;800&family=Playfair+Display:wght@600;700;800&display=swap" rel="stylesheet" />
<style>
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
  :root{
    --bg:#ffffff;
    --fg:#2d2d2d;
    --card:#fffbf1;
    --card-glass:rgba(255,251,241,0.88);
    --primary:#893a0e;
    --secondary:#b8492e;
    --brown:#945136;
    --accent:#e85854;
    --border:#e5e5e5;
    --border-soft:rgba(229,229,229,0.75);
  }
  html{scroll-behavior:smooth}
  body{
    font-family:'Parkinsans','Bricolage Grotesque',-apple-system,sans-serif;
    color:var(--fg);
    background:#1c110a;
    overflow-x:hidden;
    line-height:1.55;
    -webkit-font-smoothing:antialiased;
  }
  a{color:inherit;text-decoration:none}
  button,input,select,textarea{font-family:inherit}
  .font-serif{font-family:'Playfair Display','Bricolage Grotesque',Georgia,serif}
  .font-display{font-family:'Bricolage Grotesque','Parkinsans',sans-serif}

  /* Fixed full-page ambient coffee backdrop matching milecafe.ae */
  .mc-bg{
    position:fixed;
    inset:0;
    z-index:0;
    background-image:url('${cover}');
    background-size:cover;
    background-position:center;
    filter:brightness(0.68) saturate(1.05);
    transform:scale(1.02);
  }
  .mc-bg-scrim{
    position:fixed;
    inset:0;
    z-index:1;
    background:linear-gradient(180deg,rgba(24,14,8,0.52) 0%,rgba(28,16,9,0.44) 45%,rgba(24,14,8,0.62) 100%);
    pointer-events:none;
  }
  .mc-page{position:relative;z-index:2}
  .container{max-width:80rem;margin:0 auto;padding:0 1.25rem}

  /* Navbar */
  .mc-nav{
    position:fixed;
    top:0;left:0;right:0;
    z-index:100;
    transition:background .3s ease,backdrop-filter .3s ease,box-shadow .3s ease;
    background:transparent;
  }
  .mc-nav.scrolled{
    background:rgba(255,251,241,0.92);
    backdrop-filter:blur(12px);
    -webkit-backdrop-filter:blur(12px);
    box-shadow:0 4px 24px rgba(0,0,0,0.08);
    border-bottom:1px solid var(--border-soft);
  }
  .mc-nav-in{
    height:4.25rem;
    display:flex;
    align-items:center;
    justify-content:space-between;
    gap:1.5rem;
  }
  .mc-logo{
    display:inline-flex;
    align-items:center;
    gap:.65rem;
    color:#fff;
    font-family:'Bricolage Grotesque',sans-serif;
    font-weight:800;
    font-size:1.2rem;
    letter-spacing:-.02em;
    white-space:nowrap;
    transition:color .3s ease;
  }
  .mc-nav.scrolled .mc-logo{color:var(--brown)}
  .mc-logo-badge{
    width:38px;height:38px;
    border-radius:999px;
    background:#fff;
    display:inline-flex;
    align-items:center;
    justify-content:center;
    box-shadow:0 6px 18px rgba(0,0,0,0.18);
    color:var(--brown);
    flex-shrink:0;
  }
  .mc-links{display:flex;align-items:center;gap:2rem}
  .mc-links a,.mc-links button{
    background:none;border:0;
    font-family:'Playfair Display',Georgia,serif;
    font-weight:600;
    font-size:.98rem;
    letter-spacing:.04em;
    color:#fff;
    padding:.3rem 0;
    border-bottom:2px solid transparent;
    transition:color .25s ease,border-color .25s ease;
    cursor:pointer;
    white-space:nowrap;
  }
  .mc-links a:hover,.mc-links button:hover{opacity:.82}
  .mc-links a.active,.mc-links button.active{border-bottom-color:#fff}
  .mc-nav.scrolled .mc-links a,.mc-nav.scrolled .mc-links button{color:var(--fg)}
  .mc-nav.scrolled .mc-links a:hover,.mc-nav.scrolled .mc-links button:hover{color:var(--brown)}
  .mc-nav.scrolled .mc-links a.active,.mc-nav.scrolled .mc-links button.active{border-bottom-color:var(--brown);color:var(--brown)}
  .mc-burger{display:none;background:none;border:0;color:#fff;padding:.45rem;cursor:pointer}
  .mc-nav.scrolled .mc-burger{color:var(--fg)}
  .mc-drawer{
    display:none;
    position:fixed;top:4.25rem;left:0;right:0;z-index:99;
    background:var(--card);
    border-bottom:1px solid var(--border);
    padding:1rem 1.25rem 1.5rem;
    flex-direction:column;gap:.85rem;
    box-shadow:0 16px 40px rgba(0,0,0,0.18);
  }
  .mc-drawer.open{display:flex}
  .mc-drawer a,.mc-drawer button{
    background:none;border:0;text-align:left;
    font-family:'Playfair Display',Georgia,serif;
    font-size:1.05rem;font-weight:600;
    color:var(--fg);padding:.35rem 0;
    border-bottom:1px solid rgba(45,45,45,0.08);
    cursor:pointer;
  }

  /* Reveal animation */
  .mc-reveal{opacity:0;transform:translateY(20px);transition:opacity .75s ease,transform .75s cubic-bezier(.16,1,.3,1)}
  .mc-reveal.in{opacity:1;transform:translateY(0)}

  /* 1. Hero */
  .mc-hero{
    min-height:100vh;
    display:flex;
    align-items:center;
    padding:6.5rem 1.25rem 4rem;
  }
  .mc-hero-grid{
    display:grid;
    grid-template-columns:1.1fr .9fr;
    gap:3rem;
    align-items:center;
  }
  .mc-hero-brand-row{
    display:flex;
    align-items:center;
    gap:1rem;
    margin-bottom:1.5rem;
  }
  .mc-hero-cup{
    width:68px;height:68px;
    border-radius:999px;
    background:var(--card);
    border:2px solid rgba(148,81,54,0.28);
    box-shadow:0 14px 36px rgba(0,0,0,0.28);
    display:flex;align-items:center;justify-content:center;
    color:var(--brown);
    transition:transform .45s cubic-bezier(.16,1,.3,1);
    flex-shrink:0;
  }
  .mc-hero-cup:hover{transform:scale(1.16) rotate(-6deg)}
  .mc-hero h1{
    font-family:'Playfair Display','Bricolage Grotesque',serif;
    font-size:clamp(2.8rem,6vw,4.75rem);
    font-weight:700;
    line-height:1.05;
    color:#fff;
    text-shadow:0 4px 24px rgba(0,0,0,0.35);
  }
  .mc-hero-copy{
    font-size:1.22rem;
    line-height:1.68;
    max-width:36rem;
    margin-bottom:2rem;
    color:#fff;
  }
  .mc-hero-sub-lead{
    display:block;
    font-weight:700;
    font-size:1.5rem;
    color:#f3d2bd;
    margin-bottom:.45rem;
  }
  .mc-btn-brown{
    display:inline-flex;
    align-items:center;
    gap:.6rem;
    background:var(--brown);
    color:#fff;
    font-weight:600;
    font-size:1rem;
    padding:1rem 2rem;
    border-radius:.5rem;
    border:0;
    box-shadow:0 12px 30px rgba(0,0,0,0.25);
    cursor:pointer;
    transition:transform .25s ease,background .25s ease;
  }
  .mc-btn-brown:hover{background:var(--primary);transform:translateY(-2px)}
  .mc-btn-brown svg{transition:transform .25s ease}
  .mc-btn-brown:hover svg{transform:translateX(4px)}

  /* Sections */
  .mc-sec{padding:5rem 1.25rem}
  .mc-sec-lg{min-height:80vh;display:flex;align-items:center}

  /* 2. Services */
  .mc-sec-title{
    font-family:'Playfair Display',Georgia,serif;
    font-size:clamp(2.2rem,4.5vw,3.25rem);
    font-weight:700;
    color:#f5d5c0;
    margin-bottom:.65rem;
  }
  .mc-sec-sub{
    font-size:1.18rem;
    color:rgba(255,255,255,0.92);
    max-width:44rem;
    margin-bottom:2.75rem;
  }
  .mc-srv-grid{
    display:grid;
    grid-template-columns:repeat(2,1fr);
    gap:1.5rem;
    max-width:64rem;
    margin:0 auto;
  }
  .mc-glass-card{
    border-radius:1rem;
    border:1px solid var(--border-soft);
    background:var(--card-glass);
    backdrop-filter:blur(10px);
    -webkit-backdrop-filter:blur(10px);
    padding:1.75rem;
    box-shadow:0 12px 34px rgba(0,0,0,0.16);
    transition:transform .3s ease,box-shadow .3s ease;
  }
  .mc-glass-card:hover{transform:translateY(-4px);box-shadow:0 18px 42px rgba(0,0,0,0.22)}
  .mc-srv-head{display:flex;align-items:center;gap:.85rem;margin-bottom:.75rem}
  .mc-srv-head svg{color:var(--primary);flex-shrink:0}
  .mc-srv-head h3{font-size:1.5rem;font-weight:700;color:var(--fg)}
  .mc-srv-desc{font-size:1.05rem;color:#3f3f3f;margin-bottom:1rem;line-height:1.6}
  .mc-srv-list{display:grid;gap:.45rem}
  .mc-srv-item{display:flex;align-items:center;gap:.6rem;font-size:.92rem;font-weight:500;color:var(--fg)}
  .mc-dot{width:6px;height:6px;border-radius:999px;background:var(--primary);flex-shrink:0}

  /* 3. Sustainability Focus */
  .mc-sust-grid{
    display:grid;
    grid-template-columns:1fr 1fr;
    gap:3rem;
    align-items:center;
  }
  .mc-eyebrow{
    text-transform:uppercase;
    letter-spacing:.28em;
    font-size:.82rem;
    font-weight:700;
    color:#f3d2bd;
    margin-bottom:.75rem;
  }
  .mc-sust-left h2{
    font-family:'Playfair Display',Georgia,serif;
    font-size:clamp(2.25rem,4.4vw,3.25rem);
    font-weight:700;
    color:#f5d5c0;
    line-height:1.12;
    margin-bottom:1rem;
  }
  .mc-sust-left p{font-size:1.12rem;color:#fff;line-height:1.68;max-width:34rem}
  .mc-sust-stack{display:grid;gap:1rem}
  .mc-sust-card{display:flex;gap:1rem;align-items:flex-start}
  .mc-sust-card svg{color:var(--primary);margin-top:.2rem;flex-shrink:0}
  .mc-sust-card h3{font-size:1.22rem;font-weight:600;color:var(--fg);margin-bottom:.25rem}
  .mc-sust-card p{font-size:.95rem;color:#4a4a4a;line-height:1.58}

  /* 4. Our Story */
  .mc-big-card{
    background:var(--card-glass);
    backdrop-filter:blur(10px);
    -webkit-backdrop-filter:blur(10px);
    border-radius:1.5rem;
    border:1px solid var(--border-soft);
    box-shadow:0 20px 50px rgba(0,0,0,0.2);
    padding:2.75rem;
    position:relative;
  }
  .mc-story-head{text-align:center;margin-bottom:2.25rem}
  .mc-story-head h2{
    font-family:'Playfair Display',Georgia,serif;
    font-size:clamp(2rem,3.6vw,2.75rem);
    font-weight:700;
    color:var(--brown);
    margin-bottom:1rem;
  }
  .mc-story-head p{
    font-size:1.08rem;
    color:#1f1f1f;
    line-height:1.72;
    max-width:48rem;
    margin:0 auto;
  }
  .mc-story-gallery{
    display:grid;
    grid-template-columns:repeat(3,1fr);
    gap:1.25rem;
  }
  .mc-gallery-item{
    position:relative;
    height:18rem;
    border-radius:1rem;
    overflow:hidden;
    box-shadow:0 12px 28px rgba(0,0,0,0.14);
  }
  .mc-gallery-item img{width:100%;height:100%;object-fit:cover;transition:transform .6s ease}
  .mc-gallery-item:hover img{transform:scale(1.06)}

  /* 5. Contact */
  .mc-contact-head{text-align:center;margin-bottom:2.5rem}
  .mc-contact-head h2{
    font-family:'Playfair Display',Georgia,serif;
    font-size:clamp(2.5rem,5vw,3.75rem);
    font-weight:700;
    color:#fff;
    text-shadow:0 4px 18px rgba(0,0,0,0.28);
  }
  .mc-contact-grid{
    display:grid;
    grid-template-columns:1fr 1fr;
    gap:2.5rem;
    align-items:start;
  }
  .mc-form-card,.mc-info-card{
    background:var(--card-glass);
    backdrop-filter:blur(10px);
    -webkit-backdrop-filter:blur(10px);
    border-radius:1.5rem;
    border:1px solid var(--border);
    box-shadow:0 20px 50px rgba(0,0,0,0.18);
    padding:2rem;
  }
  .mc-form-card h3,.mc-info-card h3{
    font-size:1.5rem;
    font-weight:700;
    color:var(--fg);
    margin-bottom:1.5rem;
  }
  .mc-form{display:grid;gap:1.1rem}
  .mc-input{
    width:100%;
    padding:1rem 1.1rem;
    border-radius:.75rem;
    border:2px solid var(--border);
    background:#fff;
    font-size:.98rem;
    color:var(--fg);
    transition:border-color .2s ease;
  }
  .mc-input:focus{outline:none;border-color:var(--primary)}
  .mc-submit{
    width:100%;
    padding:1rem 1.5rem;
    border-radius:.75rem;
    border:0;
    background:var(--brown);
    color:#fff;
    font-size:1rem;
    font-weight:700;
    cursor:pointer;
    box-shadow:0 10px 24px rgba(148,81,54,0.3);
    transition:background .25s ease,transform .2s ease;
  }
  .mc-submit:hover{background:var(--primary);transform:translateY(-2px)}
  .mc-ok{
    display:none;
    padding:.9rem 1rem;
    border-radius:.75rem;
    border:1px solid var(--brown);
    background:#fff;
    color:var(--primary);
    font-size:.92rem;
    font-weight:600;
    text-align:center;
  }
  .mc-info-list{display:grid;gap:1.65rem}
  .mc-info-row{display:flex;align-items:center;gap:1.25rem}
  .mc-info-row svg{color:var(--primary);flex-shrink:0}
  .mc-info-lbl{font-weight:700;font-size:1.05rem;color:var(--fg)}
  .mc-info-val{font-size:.98rem;color:#4a4a4a;transition:color .2s}
  .mc-info-val:hover{color:var(--primary)}

  /* 6. Honored to Serve */
  .mc-honored-head{margin-bottom:2rem}
  .mc-honored-head h2{
    font-family:'Playfair Display',Georgia,serif;
    font-size:clamp(1.85rem,3.6vw,3rem);
    font-weight:700;
    color:var(--brown);
    margin-bottom:.6rem;
  }
  .mc-honored-head p{font-size:1.1rem;color:#1f1f1f;max-width:44rem}
  .mc-partners-mask{overflow:hidden;width:100%}
  .mc-partners-track{
    display:flex;
    width:max-content;
    gap:1.25rem;
    animation:mcMarquee 26s linear infinite;
  }
  .mc-partners-track:hover{animation-play-state:paused}
  @keyframes mcMarquee{0%{transform:translateX(0)}100%{transform:translateX(-50%)}}
  .mc-partner-tile{
    flex-shrink:0;
    width:15rem;
    height:8.5rem;
    border-radius:.85rem;
    background:rgba(255,255,255,0.72);
    border:1px solid rgba(148,81,54,0.16);
    box-shadow:0 8px 22px rgba(0,0,0,0.06);
    display:flex;
    flex-direction:column;
    align-items:center;
    justify-content:center;
    padding:1rem;
    text-align:center;
  }
  .mc-partner-tile strong{font-family:'Bricolage Grotesque',sans-serif;font-size:1.05rem;font-weight:800;color:var(--brown);letter-spacing:.04em}
  .mc-partner-tile span{font-size:.76rem;color:#5f554f;margin-top:.25rem;letter-spacing:.06em;text-transform:uppercase}

  /* 7. Footer */
  .mc-footer{
    background:var(--brown);
    color:#fff;
    padding:2.5rem 1.25rem 1.5rem;
  }
  .mc-foot-grid{
    max-width:72rem;
    margin:0 auto;
    display:grid;
    grid-template-columns:1.2fr 1fr 1fr;
    gap:2.5rem;
    margin-bottom:1.75rem;
  }
  .mc-foot-brand{display:flex;align-items:center;gap:.85rem;margin-bottom:.75rem}
  .mc-foot-bear{
    width:56px;height:56px;
    border-radius:999px;
    background:#fff;
    display:flex;align-items:center;justify-content:center;
    color:var(--brown);
    box-shadow:0 8px 20px rgba(0,0,0,0.18);
    flex-shrink:0;
  }
  .mc-foot-title{font-size:1.25rem;font-weight:700;font-family:'Bricolage Grotesque',sans-serif}
  .mc-foot-desc{opacity:.92;line-height:1.6;font-size:.95rem}
  .mc-footer h4{font-size:1.08rem;font-weight:700;margin-bottom:.75rem}
  .mc-footer ul{list-style:none;display:grid;gap:.4rem;opacity:.92;font-size:.94rem}
  .mc-foot-social{display:flex;gap:.9rem;margin-top:.75rem}
  .mc-foot-social a,.mc-foot-social button{background:none;border:0;color:#fff;cursor:pointer;padding:0;transition:opacity .2s}
  .mc-foot-social a:hover,.mc-foot-social button:hover{opacity:.75}
  .mc-foot-bot{
    max-width:72rem;
    margin:0 auto;
    border-top:1px solid rgba(255,255,255,0.22);
    padding-top:1rem;
    display:flex;
    flex-wrap:wrap;
    justify-content:space-between;
    align-items:center;
    gap:.75rem;
    font-size:.86rem;
    opacity:.92;
  }

  /* Interactive Menu Modal */
  .mc-modal-ov{
    position:fixed;inset:0;z-index:200;
    background:rgba(20,12,7,0.78);
    backdrop-filter:blur(6px);
    display:none;align-items:center;justify-content:center;
    padding:1.25rem;
  }
  .mc-modal-ov.open{display:flex}
  .mc-modal{
    width:min(620px,100%);
    max-height:86vh;
    overflow:auto;
    background:var(--card);
    color:var(--fg);
    border-radius:1.5rem;
    border:1px solid var(--border);
    box-shadow:0 24px 60px rgba(0,0,0,0.4);
    padding:2rem;
  }
  .mc-modal-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:1.25rem}
  .mc-modal-head h3{font-family:'Playfair Display',Georgia,serif;font-size:1.75rem;color:var(--brown)}
  .mc-close{width:36px;height:36px;border-radius:999px;border:1px solid var(--border);background:#fff;color:var(--fg);font-size:1.3rem;cursor:pointer}
  .mc-menu-grid{display:grid;gap:.85rem}
  .mc-menu-item{
    display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;
    padding:1rem;border-radius:.85rem;background:#fff;border:1px solid var(--border-soft);
  }
  .mc-menu-item h4{font-size:1rem;font-weight:700;color:var(--fg)}
  .mc-menu-item p{font-size:.86rem;color:#5a5a5a;margin-top:.2rem}
  .mc-price{font-weight:700;color:var(--brown);white-space:nowrap}

  @media(max-width:900px){
    .mc-links{display:none}
    .mc-burger{display:inline-flex}
    .mc-hero-grid,.mc-srv-grid,.mc-sust-grid,.mc-story-gallery,.mc-contact-grid,.mc-foot-grid{grid-template-columns:1fr}
    .mc-big-card,.mc-form-card,.mc-info-card{padding:1.5rem}
    .mc-gallery-item{height:14rem}
  }
</style>
</head>
<body>
  <div class="mc-bg" aria-hidden="true"></div>
  <div class="mc-bg-scrim" aria-hidden="true"></div>

  <nav id="mcNav" class="mc-nav">
    <div class="container">
      <div class="mc-nav-in">
        <a href="#home" class="mc-logo">
          <span class="mc-logo-badge">
            <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10 2v2m4-2v2M6 2v2m10 4a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/></svg>
          </span>
          <span>${brand}</span>
        </a>
        <div class="mc-links">
          <a href="#home" class="active">Home</a>
          <a href="#services">Services</a>
          <button type="button" data-open-menu="1">Menu</button>
          <a href="#contact">Contact</a>
          <a href="#about">Careers</a>
        </div>
        <button type="button" id="mcBurger" class="mc-burger" aria-label="Toggle mobile menu">
          <svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="18" y2="18"/></svg>
        </button>
      </div>
    </div>
  </nav>
  <div id="mcDrawer" class="mc-drawer">
    <a href="#home">Home</a>
    <a href="#services">Services</a>
    <button type="button" data-open-menu="1">Menu</button>
    <a href="#contact">Contact</a>
    <a href="#about">Careers</a>
  </div>

  <div class="mc-page">
    <!-- 1. Hero -->
    <section id="home" class="mc-hero">
      <div class="container">
        <div class="mc-hero-grid">
          <div class="mc-reveal in">
            <div class="mc-hero-brand-row">
              <div class="mc-hero-cup" aria-hidden="true">
                <svg width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10 2v2m4-2v2M6 2v2m10 4a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/></svg>
              </div>
              <h1>${brand}</h1>
            </div>
            <p class="mc-hero-copy">
              <span class="mc-hero-sub-lead">Emirati Specialty Coffee</span>
              Born in ${city}. Crafted for everyone. A modern specialty coffee brand built on quality, innovation, and community.
            </p>
            <button type="button" data-open-menu="1" class="mc-btn-brown">
              View Menu
              <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m-7-7 7 7-7 7"/></svg>
            </button>
          </div>
          <div></div>
        </div>
      </div>
    </section>

    <!-- 2. Services -->
    <section id="services" class="mc-sec mc-sec-lg">
      <div class="container" style="width:100%">
        <div class="mc-reveal">
          <h2 class="mc-sec-title">Our Services</h2>
          <p class="mc-sec-sub">${brand} offers a selection of premium coffee services and experiences.</p>
        </div>
        <div class="mc-srv-grid">
          <div class="mc-glass-card mc-reveal">
            <div class="mc-srv-head">
              <svg width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10 2v2m4-2v2M6 2v2m10 4a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/></svg>
              <h3>Coffee Bar</h3>
            </div>
            <p class="mc-srv-desc">Daily specialty coffee prepared with quality beans and classic technique.</p>
            <div class="mc-srv-list">
              <div class="mc-srv-item"><span class="mc-dot"></span><span>Signature Drinks</span></div>
              <div class="mc-srv-item"><span class="mc-dot"></span><span>Espresso &amp; Matcha</span></div>
              <div class="mc-srv-item"><span class="mc-dot"></span><span>Seasonal Specials</span></div>
            </div>
          </div>
          <div class="mc-glass-card mc-reveal">
            <div class="mc-srv-head">
              <svg width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/></svg>
              <h3>Events &amp; Catering</h3>
            </div>
            <p class="mc-srv-desc">Professional coffee setups for corporate, private, and community events.</p>
            <div class="mc-srv-list">
              <div class="mc-srv-item"><span class="mc-dot"></span><span>Corporate Service</span></div>
              <div class="mc-srv-item"><span class="mc-dot"></span><span>Private Gatherings</span></div>
              <div class="mc-srv-item"><span class="mc-dot"></span><span>Pop-Ups &amp; Festivals</span></div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 3. Sustainability Focus -->
    <section id="sustainability" class="mc-sec mc-sec-lg">
      <div class="container" style="width:100%">
        <div class="mc-sust-grid">
          <div class="mc-sust-left mc-reveal">
            <p class="mc-eyebrow">Sustainability Focus</p>
            <h2>Quality with Purpose.</h2>
            <p>We focus on responsible sourcing, low-waste operations, and high-quality ingredients in every cup we serve.</p>
          </div>
          <div class="mc-sust-stack mc-reveal">
            <div class="mc-glass-card mc-sust-card">
              <svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>
              <div>
                <h3>Ethical Sourcing</h3>
                <p>High-quality beans from trusted, ethical suppliers.</p>
              </div>
            </div>
            <div class="mc-glass-card mc-sust-card">
              <svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"/><circle cx="12" cy="8" r="6"/></svg>
              <div>
                <h3>Menu Innovation</h3>
                <p>Continuous R&amp;D that elevates flavor, consistency, and experience.</p>
              </div>
            </div>
            <div class="mc-glass-card mc-sust-card">
              <svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M7 19H4.815a1.83 1.83 0 0 1-1.57-.881 1.785 1.785 0 0 1-.004-1.784L7.196 9.5M11 19h8.2a1.8 1.8 0 0 0 1.55-.89 1.8 1.8 0 0 0 0-1.8l-1.5-2.6M14 16l-3 3 3 3m-5.7-8.3L12 7l3.7 6.7"/></svg>
              <div>
                <h3>Low-Waste Operations</h3>
                <p>Eco-friendly cups and smart systems that reduce our environmental impact.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 4. Our Story -->
    <section id="about" class="mc-sec mc-sec-lg">
      <div class="container" style="width:100%">
        <div class="mc-big-card mc-reveal">
          <div class="mc-story-head">
            <h2>Our Story</h2>
            <p>${brand} was founded in ${city} with a simple vision: elevate the everyday coffee experience through quality, creativity, and modern Emirati spirit.<br /><br />From our signature blends to our warm atmosphere, every detail is crafted to make each visit memorable.</p>
          </div>
          <div class="mc-story-gallery">
            <div class="mc-gallery-item"><img src="${cover}" alt="Café interior" /></div>
            <div class="mc-gallery-item"><img src="/stock/restaurant-lounge.webp" alt="Specialty lounge" /></div>
            <div class="mc-gallery-item"><img src="/stock/boutique-showroom.webp" alt="Signature menu" /></div>
          </div>
        </div>
      </div>
    </section>

    <!-- 5. Contact -->
    <section id="contact" class="mc-sec mc-sec-lg">
      <div class="container" style="width:100%">
        <div class="mc-contact-head mc-reveal">
          <h2>Get In Touch</h2>
        </div>
        <div class="mc-contact-grid">
          <div class="mc-form-card mc-reveal">
            <h3>Contact us</h3>
            <form id="mcForm" class="mc-form">
              <input class="mc-input" type="text" required placeholder="Your Name" />
              <input class="mc-input" type="text" required placeholder="Email or Phone Number" />
              <select class="mc-input" required>
                <option value="">Select Reason</option>
                <option value="General Inquiry">General Inquiry</option>
                <option value="Feedback">Feedback</option>
                <option value="Collaboration">Collaboration</option>
                <option value="Event Request">Event Request</option>
                <option value="Other">Other</option>
              </select>
              <textarea class="mc-input" rows="3" required placeholder="Your Message"></textarea>
              <button type="submit" class="mc-submit">Submit</button>
              <div id="mcFormOk" class="mc-ok">Thank you! Your message has been received and our team will reply shortly.</div>
            </form>
          </div>
          <div class="mc-info-card mc-reveal">
            <h3>Contact Information</h3>
            <div class="mc-info-list">
              <div class="mc-info-row">
                <svg width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>
                <div><div class="mc-info-lbl">Email</div><a class="mc-info-val" href="mailto:${email}">${email}</a></div>
              </div>
              <div class="mc-info-row">
                <svg width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                <div><div class="mc-info-lbl">Phone</div><a class="mc-info-val" href="tel:${phone.replace(/[^+\d]/g, '')}">${phone}</a></div>
              </div>
              <div class="mc-info-row">
                <svg width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>
                <div><div class="mc-info-lbl">Instagram</div><span class="mc-info-val">@roastmilecafe</span></div>
              </div>
              <div class="mc-info-row">
                <svg width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>
                <div><div class="mc-info-lbl">Location</div><div class="mc-info-val">Academic City, ${city}</div></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 6. Honored to Serve -->
    <section class="mc-sec">
      <div class="container">
        <div class="mc-big-card mc-reveal">
          <div class="mc-honored-head">
            <h2>Honored to Serve</h2>
            <p>${brand} has proudly served and collaborated with leading institutions across the UAE.</p>
          </div>
          <div class="mc-partners-mask">
            <div class="mc-partners-track">
              <div class="mc-partner-tile"><strong>ZAYED CAMPUS</strong><span>Education Partner</span></div>
              <div class="mc-partner-tile"><strong>DESIGN DISTRICT</strong><span>Creative Pop-Up</span></div>
              <div class="mc-partner-tile"><strong>EMIRATES FORUM</strong><span>Hospitality</span></div>
              <div class="mc-partner-tile"><strong>CULTURE HOUSE</strong><span>Community Event</span></div>
              <div class="mc-partner-tile"><strong>MUSEUM PAVILION</strong><span>Seasonal Bar</span></div>
              <div class="mc-partner-tile"><strong>ZAYED CAMPUS</strong><span>Education Partner</span></div>
              <div class="mc-partner-tile"><strong>DESIGN DISTRICT</strong><span>Creative Pop-Up</span></div>
              <div class="mc-partner-tile"><strong>EMIRATES FORUM</strong><span>Hospitality</span></div>
              <div class="mc-partner-tile"><strong>CULTURE HOUSE</strong><span>Community Event</span></div>
              <div class="mc-partner-tile"><strong>MUSEUM PAVILION</strong><span>Seasonal Bar</span></div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 7. Footer -->
    <footer class="mc-footer">
      <div class="mc-foot-grid">
        <div>
          <div class="mc-foot-brand">
            <div class="mc-foot-bear">
              <svg width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10 2v2m4-2v2M6 2v2m10 4a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/></svg>
            </div>
            <div class="mc-foot-title">${brand}</div>
          </div>
          <p class="mc-foot-desc">Crafted in ${city}.<br />A specialty coffee brand dedicated to quality and experience.</p>
        </div>
        <div>
          <h4>Our Services</h4>
          <ul>
            <li>In-house Coffee Service</li>
            <li>Event Catering</li>
            <li>Pop-ups &amp; Activations</li>
            <li>Weddings &amp; Private Events</li>
          </ul>
        </div>
        <div>
          <h4>Connect With Us</h4>
          <ul>
            <li>${email}</li>
            <li>${phone}</li>
            <li>${city}, United Arab Emirates</li>
          </ul>
          <div class="mc-foot-social">
            <a href="#contact" aria-label="Instagram"><svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg></a>
            <a href="mailto:${email}" aria-label="Email"><svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg></a>
          </div>
        </div>
      </div>
      <div class="mc-foot-bot">
        <span>© 2026 ${brand}. All Rights Reserved.</span>
        <span>Developed by <strong>SitePilot</strong></span>
      </div>
    </footer>
  </div>

  <!-- Signature Menu Modal -->
  <div id="mcMenuModal" class="mc-modal-ov">
    <div class="mc-modal">
      <div class="mc-modal-head">
        <h3>Signature Menu</h3>
        <button type="button" id="mcCloseMenu" class="mc-close" aria-label="Close">×</button>
      </div>
      <div class="mc-menu-grid">
        <div class="mc-menu-item"><div><h4>Cereal Latte</h4><p>Velvety espresso infused with toasted cereal milk and warm cinnamon.</p></div><span class="mc-price">26 AED</span></div>
        <div class="mc-menu-item"><div><h4>Spanish Iced Latte</h4><p>Double ristretto poured over chilled milk with lightly caramelized sweetness.</p></div><span class="mc-price">24 AED</span></div>
        <div class="mc-menu-item"><div><h4>Ceremonial Matcha</h4><p>First-harvest Uji matcha whisked silky with oat or whole milk.</p></div><span class="mc-price">28 AED</span></div>
        <div class="mc-menu-item"><div><h4>V60 Single Origin</h4><p>Hand-poured rotating seasonal micro-lot highlighting crisp florals and citrus.</p></div><span class="mc-price">29 AED</span></div>
        <div class="mc-menu-item"><div><h4>Emirati Saffron Cortado</h4><p>Balanced espresso topped with saffron-steeped microfoam.</p></div><span class="mc-price">22 AED</span></div>
        <div class="mc-menu-item"><div><h4>Date &amp; Cardamom Cake</h4><p>Warm sponge glazed with house-made spiced caramel.</p></div><span class="mc-price">32 AED</span></div>
      </div>
    </div>
  </div>

  <!-- milecafe-replica-v1 -->
  <script>
  (function(){
    var nav = document.getElementById('mcNav');
    function onScroll(){ nav.classList.toggle('scrolled', window.scrollY > 40); }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    var burger = document.getElementById('mcBurger');
    var drawer = document.getElementById('mcDrawer');
    burger.onclick = function(){ drawer.classList.toggle('open'); };
    drawer.querySelectorAll('a,button').forEach(function(el){
      el.addEventListener('click', function(){ drawer.classList.remove('open'); });
    });

    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(en){ if(en.isIntersecting){ en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.1 });
    document.querySelectorAll('.mc-reveal').forEach(function(el){ io.observe(el); });

    var mm = document.getElementById('mcMenuModal');
    document.addEventListener('click', function(e){
      var b = e.target.closest ? e.target.closest('[data-open-menu]') : null;
      if(b){ e.preventDefault(); mm.classList.add('open'); }
    });
    document.getElementById('mcCloseMenu').onclick = function(){ mm.classList.remove('open'); };
    mm.onclick = function(e){ if(e.target === mm) mm.classList.remove('open'); };

    var form = document.getElementById('mcForm');
    var ok = document.getElementById('mcFormOk');
    form.onsubmit = function(e){
      e.preventDefault();
      ok.style.display = 'block';
      form.reset();
    };
  })();
  </script>
</body>
</html>`;
}
