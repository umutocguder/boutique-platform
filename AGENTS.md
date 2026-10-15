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
5. **Production Verification on Custom Domain:** From now on, any changes made directly or via task boards must be deployed to and verified directly on `https://missbetyy.com` (not generic Vercel URLs). Only after successful live verification on `https://missbetyy.com` should tasks/cards be moved to the "Yayında" (Live/Done) column.
