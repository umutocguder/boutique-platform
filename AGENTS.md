# Boutique Platform — Architecture & Development Guidelines

This project is a multi-tenant dynamic website, branding studio, and social media planner platform designed for fashion and lifestyle boutiques.

## 🏗️ Tech Stack
- **Frontend & Web App:** Next.js 15+ (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons.
- **Backend & Database:** Supabase (PostgreSQL 15+, Row Level Security, Auth, Storage).
- **Architecture Pattern:** Clean modular components, typed server/client actions, responsive theme engine.

## 🔒 Mandatory Development Rules
1. **Code Language: Always English:** All variable names, function names, classes, interfaces, types, database schemas, code comments, docstrings, and commit messages MUST BE IN ENGLISH. User interface text may be Turkish or multilingual.
2. **Personal Project Isolation:** This is an independent personal project inside `~/mycodespaces/`. Company (Intetra) code/data must never be included.
3. **Automated Commit & Push:** All tasks must be committed with standard Conventional Commits (`feat: ...`, `fix: ...`, `chore: ...`) under `Umut Öçgüder <umutocgdr@gmail.com>` and pushed automatically to the private GitHub repository (`origin main`).
4. **AI Context Handoff:** Keep `WORKLOG.md` updated with technical decisions, affected files, and next steps after each completed task.
5. **Production Verification on Custom Domain:** From now on, any changes made directly or via task boards must be deployed to and verified directly on `https://missbetyy.com` (not generic staging/preview URLs). Only after successful live verification on `https://missbetyy.com` should tasks/cards be moved to the "Yayında" (Live/Done) column.
6. **E-Commerce & Payment Security Rule (#1 Priority):** The platform is transitioning to native e-commerce with full checkout. ZERO cardholder data may touch our servers (PCI-DSS compliance via licensed 3D Secure iFrame/hosted checkout). All cart prices and discounts must be verified strictly server-side before initiating payment. Webhooks must use HMAC-SHA256 signature verification.
7. **Complete Migration Away From Vercel (MANDATORY ARCHITECTURAL DECISION):** Vercel is being completely abandoned across all personal and boutique projects (Umut's explicit directive: *"komple vercelden ayrılmamız lazım"*). All infrastructure is migrating away from Vercel to Cloudflare Pages (`misbetyy-butik`) and Google Cloud / Firebase (`hopem-software-cloud`). Zero proprietary Vercel dependencies may be added; 100% portable standard Next.js / containerized architecture must be preserved. Production verification remains strictly on `https://missbetyy.com`.

---

## Git Branch Model — `master` = production, `dev` = UAT  (MANDATORY)

Set by Umut on 2026-10-15. **This overrides any earlier branch or tagging
instruction in this file**, including "auto-bump and tag on every push".

| Branch | Meaning | Rule |
|---|---|---|
| `master` | **Production** — what is live / shipped right now | Never commit directly. Only released code is merged in. |
| `dev` | **UAT** — where development happens; always ahead of or equal to `master` | All work lands here. |

The branch name `main` is not used.

**The agent manages branch switching, commits, merges and tags itself — it does
not ask Umut which branch to work on.**

1. A code change is requested → if on `master`, **switch to `dev` immediately**.
   The change and the commit go to `dev`.
2. Builds and packages are produced from `dev`.
3. The moment it goes live — App Store approval, production hosting deployment, delivery to
   the client — merge `dev` into `master`.
4. Tag on `master`: `v<version>` (e.g. `v1.0`, `v1.1`). **A tag is only ever
   created for a version that actually shipped.** Never tag on every push.
5. Development continues on `dev`. After the merge, `dev` and `master` are equal.

If a merge conflict appears, stop and tell Umut — do not resolve it alone.

Full rule: `/Users/umut/ai-context/kurallar/git-dal-modeli-master-dev.md`
