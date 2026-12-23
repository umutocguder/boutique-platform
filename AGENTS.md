# Boutique Platform — Architecture & Development Guidelines

This project is a multi-tenant dynamic website, branding studio, and social media planner platform designed for fashion and lifestyle boutiques.

## 🏗️ Tech Stack
- **Frontend & Web App:** Next.js 15+ (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons.
- **Hosting & Runtime:** Cloudflare Pages project `misbetyy-butik` (static `out/` + Worker built by `web/scripts/buildCloudflarePages.mjs`, routes in `web/scripts/cf-worker/entry.ts`).
- **Database:** Cloudflare D1 `misbetyy-db` (relational schema in `web/migrations/`, local tests via `web/src/lib/d1/sqlite-adapter.ts`).
- **Media Storage:** Cloudflare R2 bucket `misbetyy-media`, served through `/api/media`.
- **Auth & Security:** Admin email + PBKDF2 password, customer sessions and OTP, Cloudflare Turnstile, AES-256-GCM for TCKN fields (`web/src/lib/auth/`).
- **Payments & Mail:** PayTR iFrame checkout (server-side price and coupon verification), Resend primary mail with Gmail SMTPS failover.
- **Telemetry:** Firebase project `hopem-software-cloud` (logging only; Spark plan, no Firebase-hosted runtime).
- **Architecture Pattern:** Clean modular components, typed server/client actions, responsive theme engine.

## 🔒 Mandatory Development Rules
1. **Production Verification on Custom Domain:** From now on, any changes made directly or via task boards must be deployed to and verified directly on `https://missbetyy.com` (not generic staging/preview URLs). Only after successful live verification on `https://missbetyy.com` should tasks/cards be moved to the "Yayında" (Live/Done) column.
2. **E-Commerce & Payment Security Rule (#1 Priority):** The platform is transitioning to native e-commerce with full checkout. ZERO cardholder data may touch our servers (PCI-DSS compliance via licensed 3D Secure iFrame/hosted checkout). All cart prices and discounts must be verified strictly server-side before initiating payment. Webhooks must use HMAC-SHA256 signature verification.
3. **Complete Migration Away From Vercel (MANDATORY ARCHITECTURAL DECISION):** Vercel is being completely abandoned across all personal and boutique projects (Umut's explicit directive: *"komple vercelden ayrılmamız lazım"*). Infrastructure now runs on Cloudflare Pages (`misbetyy-butik`), Cloudflare D1/R2 and Firebase (`hopem-software-cloud`, telemetry only). Zero proprietary Vercel dependencies may be added; 100% portable standard Next.js / containerized architecture must be preserved. Production verification remains strictly on `https://missbetyy.com`.

## Shared rules
Language, tests, signature, branches, commits, publishing and security follow the shared rules: read `/Users/umut/AGENTS.md` first.
Work on `dev`; `master` is only for shipped versions: `/Users/umut/ai-context/kurallar/git-ve-yayin.md`.
