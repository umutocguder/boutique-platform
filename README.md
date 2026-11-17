# Boutique Platform (Miss Betyy Butik) — Dynamic Web, Branding & Social Media Engine

<div align="center">
  <a href="https://missbetyy.com">
    <img src="https://img.shields.io/badge/Production%20Live-missbetyy.com-d4ff00?style=for-the-badge&logo=safari&logoColor=black" alt="Live Site">
  </a>
</div>

An e-commerce platform for fashion boutiques: a branded storefront, a full checkout with PayTR, and an admin panel for products, orders, coupons and returns.
Official production live website: **[https://missbetyy.com](https://missbetyy.com)**.

---

## 🌟 Core Capabilities

1. **Storefront (`/`, `/store/[slug]`):**
   - Product catalog with variant and size stock.
   - Multi-tenant store pages under `/store/[slug]`, including a store-level checkout.

2. **Checkout & Payments:**
   - PayTR iFrame checkout. Cart prices and coupons are verified on the server, and no card data touches the app.
   - Coupon validation (`/api/coupons/validate`) and order confirmation through PayTR callbacks.
   - Customer order history and a 14-day return request flow (`/siparislerim`).

3. **Customer Accounts:**
   - Email OTP verification, password reset, and Cloudflare Turnstile protection.
   - KVKK account deletion with anonymization of past orders.

4. **Admin Panel (`/yonetici-masasi-mb2026`):**
   - Product, stock, order, coupon and shipping management, plus image upload to R2.
   - Password change and refund processing.

5. **Legal & Info Pages:** `/hakkimizda`, `/iletisim`, and the `/sozlesmeler/*` pages (KVKK, distance sales, returns, privacy).

**Planned, not yet in the code:** Branding & visual identity studio and social media planner.

---

## 🧱 Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS.
- **Hosting:** Cloudflare Pages (`misbetyy-butik`) with a Worker for the API.
- **Data:** Cloudflare D1 (`misbetyy-db`) and R2 (`misbetyy-media`).
- **Mail:** Resend, with Gmail SMTPS failover.
- **Telemetry:** Firebase (`hopem-software-cloud`).

---

## 🚀 Getting Started

### Prerequisites
- Node.js 22 (the version CI uses)
- npm

### Running Locally
```bash
cd web
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) with your browser.

### Tests and Build
```bash
cd web
npm test
npx tsc --noEmit
node scripts/buildCloudflarePages.mjs
```

Secrets such as `ADMIN_SESSION_SECRET`, `CUSTOMER_SESSION_SECRET`, `TURNSTILE_SECRET_KEY`, `PAYTR_*`, and `RESEND_API_KEY` are not committed. Set them in Cloudflare Pages or in a local `.env` file.
