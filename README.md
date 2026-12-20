# QRQuick v3.0

A global, bilingual (**EN / ID**), print-ready **QR Code Studio**, **Smart URL Shortener**, **Bulk CSV-to-ZIP Generator**, **QRIS Cashier Standee Maker**, and **Gemini AI Studio** built with **Next.js 16 (App Router + Turbopack)**, **React 19**, **Tailwind CSS 4**, and **Prisma 7 + PostgreSQL**.

Live site: [https://qrquicks.vercel.app](https://qrquicks.vercel.app)

## Platform Modules

- **Pro QR Studio (`/studio`):** 14 QR types (URL + UTM, Text, WiFi, WhatsApp, vCard 3.0, Email, Phone, SMS, Maps, Calendar Event, PDF, Drive, Apps, Image), explicit Static vs. Dynamic toggle, live WCAG contrast + `jsQR` decoder check, 2048px PNG/WEBP, Vector SVG, **A6 Standee PDF**, and **A4 12-up Sticker Sheet PDF**.
- **Smart URL Shortener (`/shorten`):** Custom aliases, UTM campaign builder, scheduled expiration, max-click limits, `scrypt`-hashed password gates, and automatic **iOS / Android Smart Device Routing**.
- **Tracking & Scanner (`/track`):** Live 14-day scan trends, device/browser/country breakdowns, **CSV Analytics Export**, private `X-Edit-Token` link management, QR image decoder, and live camera scanner.
- **Bulk CSV-to-ZIP (`/bulk`):** Generate up to 100 print-ready PNG or SVG QR codes locally in one ZIP archive with `manifest.csv`.
- **QRIS Cashier Standee Maker (`/qris`):** 100% client-side EMVCo TLV parser & **CRC-16/CCITT-FALSE** verifier with mandatory byte-for-byte `jsQR` round-trip verification before A6/A5 standee PDF or PNG export.
- **Gemini AI Studio (`/ai`):** Server-managed `GEMINI_API_KEY` (zero BYOK) protected by burst/daily IP quotas, binary image magic-byte validation, prompt-injection fencing, contrast verification, and draft-only campaign planning (`Photo-to-QR`, `Brand-DNA Styler`, `Campaign & UTM Planner`).
- **SEO & Developer Infrastructure:** 5 dedicated `/tools/[slug]` pages, `/developers` REST API documentation, `/api/health`, `/llms.txt`, dynamic `/opengraph-image`, `/pricing`, `/use-cases`, `/about`, `/security`, `/privacy` (GDPR + UU PDP No. 27/2022), `/terms`, and PostgreSQL-backed `/report`.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and set `DATABASE_URL` (and optional `GEMINI_API_KEY` for live AI Studio):
   ```bash
   cp .env.example .env
   ```
3. Generate Prisma Client and sync schema:
   ```bash
   npx prisma generate
   npx prisma db push
   ```
4. Start development server:
   ```bash
   npm run dev
   ```

## Verification Gate

- `npm run lint` — ESLint (Next.js Core Web Vitals)
- `npm test` — Vitest security, QRIS CRC-16, payload & AI parser suite (`tests/qrquick.test.mjs`)
- `npm run build` — Prisma Client generation + Next.js production build
