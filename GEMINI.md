# SitePilot — Project Rules & Standards

These rules govern every future change to **SitePilot** (`sitepilot-platform`). Keep all edits surgical and never break existing Firebase Auth, Firestore rules, payment flows, or tenant data.

## 1. Architecture & Firebase Safety
- **Do not alter** Firebase Auth setup, `firestore.rules`, `firebase-blueprint.json`, `metadata.json`, or payment logic unless explicitly requested.
- Keep `Super Admin` restricted to `fotoalaa21@gmail.com`.
- **Quota efficiency**: Prefer `tenantStats/{tenantId}` for high-frequency counters (`visits`, `funnel`, `linkClicks`). Never add unnecessary collection listeners or duplicate reads. Keep `onSnapshot` listeners properly unsubscribed.
- **No fake success responses**: Server endpoints such as `/api/notifications/test-ping` must report honest delivery status, and `/api/payments/renew-subscription` must return HTTP `202` pending manual approval (never auto-approve).
- **Secrets**: Never hardcode API keys or service account credentials in client code. Keep `.env*`, `*firebase-adminsdk*.json`, `*serviceAccount*.json`, `server.js`, and `.aistudio/` ignored in `.gitignore`.
- **Brand hygiene**: Never display raw Firebase project IDs or internal database identifiers in user-facing or Master UI — display `SitePilot` / `SitePilot Cloud DB`.

## 2. Language, RTL/LTR & Formatting
- **Direction & logical CSS**: Prefer logical Tailwind classes (`text-start`, `start-*`, `end-*`, `ps-*`, `pe-*`, `ms-*`, `me-*`) over physical `text-right`, `right-*`, `left-*`, `pr-*`, `pl-*`, `mr-*`, `ml-*`.
- **Select arrows**: Global `<select>` uses the RTL/LTR-aware end-aligned chevron in `src/index.css` (opt out only with `.no-custom-arrow`).
- **Latin digits**: Always render numbers, prices, phones, and dates in Latin digits (`0-9`) using `formatLatinNumber`, `toLatinDigits`, and `en-US-u-nu-latn` with `lining-nums tabular-nums` (`.font-mono-num` / `.tabular-nums`).
- **Currency**: Display the currency symbol **after** the numeric value.
- **BiDi safety**: Wrap LTR strings inside RTL text (emails, URLs, handles, phone numbers, domains) in `<bdi dir="ltr">...</bdi>` and strip invisible BiDi control characters with `stripBidiControls` on user input/drafts.
- **Timezone**: Use `Europe/Istanbul` (`ISTANBUL_TIME_ZONE`) and `formatIstanbulDate` for operational timestamps and daily analytics buckets.
- **Typography**: Keep `Cairo` as the primary UI font.

## 3. UX, Accessibility & Mobile
- **Modals**: Use `role="dialog"` and `aria-modal="true"`. Global scroll-lock and `Escape` dismissal are wired in `src/App.tsx`.
- **Skip link & landmarks**: Keep `<a href="#main-content" className="sp-skip-link">` and `id="main-content"` on each page's `<main>`.
- **Toasts**: Error/warning notifications must stay visible until dismissed (`role="alert"`).
- **Mobile viewport**: Use `100dvh`, `overflow-x: clip` on `body`, `scroll-padding-top`, and keep `16px` minimum font size on form controls under `767px` to prevent iOS Safari auto-zoom.
- **Keyboard bar**: Keep `<MobileKeyboardBar />` mounted for touch-friendly Previous / Next / Done navigation above virtual keyboards.
- **Form drafts**: Use `src/utils/formDrafts.ts` (`sessionStorage`, automatically strips sensitive keys and BiDi controls) when persisting in-progress forms.
- **Media**: Add `loading="lazy" decoding="async"` on non-hero images. Keep `reportCompressedSize: false` in `vite.config.ts`.

## 4. Analytics Integrity
- Filter known bots via `isLikelyBotRequest` on `/api/analytics/visit`, `/api/analytics/funnel`, and `/api/analytics/click`.
- Deduplicate tenant visits per 30-minute window using both client `shouldRecordVisitInSession` (`localStorage`) and the server `sp_vts` cookie (`HttpOnly; SameSite=None; Secure; Partitioned`).
- Validate and allowlist `tenantId`, `source`, `event`, `linkKey`, and ISO country codes (`extractVisitorCountryCode`) before writing to Firestore.
- Record all counters in `tenantStats/{tenantId}` with `{ merge: true }` and keep legacy `tenants/{tenantId}` mirror updates non-blocking.

## 5. Verification Gates (بوابات التحقق قبل التسليم — Unlazy Standard)
- **No shortcuts or placeholders**: Always deliver complete, working implementations with zero `TODO` stubs, omitted sections, or half-finished handlers.
- **Surgical depth**: Apply thoroughness strictly to the files relevant to the requested task — never rewrite unrelated working code.
- **Runnable gate contract (large / multi-file tasks)**: Before modifying code on complex or multi-file tasks, define concrete acceptance checks and run `npm run verify` (or `npm run verify:full` when touching build, Vite config, server, or shared bundles) to prove `tsc --noEmit`, security rules integrity, secret hygiene, and all `scripts/phase*.test.ts` suites pass.
- **Evidence-only completion**: Never claim a fix, safeguard, or refactor is done based on assumptions or partial checks; report honest PASS/FAIL output from actual runnable checks before delivery.


