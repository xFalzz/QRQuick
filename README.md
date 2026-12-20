# QRQuick v2.0

A free, ad-free, print-ready **QR Code Studio** and **Dynamic Short Link** platform built with **Next.js 16 (App Router + Turbopack)**, **React 19**, **Tailwind CSS 4**, and **Prisma 7 + PostgreSQL**.

Live site: [https://qrquicks.vercel.app](https://qrquicks.vercel.app)

## Features

- **14 QR Code Types:** URL (with optional UTM builder), Plain Text, WiFi (with special-character escaping & hidden-network flag), WhatsApp, vCard 3.0, Email, Phone, SMS, Google Maps (HTTPS), Calendar Event (iCal), PDF Link, Google Drive/Docs, App Store/Play Store Link, and Hosted Image URL.
- **Explicit Static vs. Dynamic Modes:**
  - **Static (Default):** Encodes payloads directly in the browser with zero server storage and permanent offline scannability.
  - **Dynamic (Opt-in):** Creates a trackable short link with custom alias support, fast server-side HTTP `307` redirection (`/[id]/route.js`), non-blocking scan analytics (total scans, 30-day scans, unique daily hashed visitors, 14-day trend, device, browser, country), and creator edit-token management (edit destination, pause/resume, delete).
- **Design & Branding Studio:** Watermark-free by default, 6 one-click presets, editable hex color pickers, dot & corner eye styles, transparent background, quiet zone margin slider, error correction (`L`/`M`/`Q`/`H` with automatic `H` upgrade for logos), optional custom logo upload + built-in icons, CTA print frames (`"SCAN ME"`), live WCAG contrast warnings + 1-click auto-fix, and live `jsQR` decoder verification.
- **High-Resolution Exports:** 512px, 1024px, or 2048px PNG & WEBP, scalable vector SVG, and 1-click Copy Image to clipboard.
- **Tracking & Scanner:** Inspect dynamic links via manual short-code lookup, QR image upload (PNG/JPG/WEBP), or live camera scanner, plus browser-saved Workspace History.
- **Accessibility & Theming:** WCAG 2.1 AA contrast ratios, full keyboard operability, semantic tabs/labels, `prefers-reduced-motion`, and Light/Dark theme support with an optical light paper mat for QR proofs.

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env` and set your PostgreSQL `DATABASE_URL`:
   ```bash
   cp .env.example .env
   ```
3. **Generate Prisma Client and push schema:**
   ```bash
   npx prisma generate
   npx prisma db push
   ```
4. **Start development server:**
   ```bash
   npm run dev
   ```

## Verification Scripts

- `npm run lint` — ESLint (Next.js Core Web Vitals)
- `npm test` — Vitest unit & security test suite (`tests/qrquick.test.mjs`)
- `npm run build` — Generates Prisma Client and builds Next.js production bundle
