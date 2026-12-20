# QRQuick Design System ("Optical Print Proof")

## Identity & Aesthetic Direction
- **Concept:** Precision print-proof workbench inspired by physical press-check proofs, evolving the warm paper tint (`#F3F3E0`) originally present in `site.webmanifest` into a high-contrast optical paper palette.
- **Core Job:** Let users generate, verify scannability, customize, and export print-ready QR codes (or manage dynamic short links) without scrolling back and forth between inputs and output.

## Color Tokens (WCAG 2.1 AA Verified)
- **Light Mode:**
  - Canvas: `#F7F6F2` (Warm Paper)
  - Surface: `#FFFFFF` with `1px solid #DDD9CE` hairline borders (replaces heavy omni-directional drop shadows)
  - Subtle surface: `#EFECE5`
  - Strong input border: `#76736B` (>= 4.5:1 non-text UI contrast on white)
  - Primary Ink: `#141413` (> 17:1) | Secondary Ink: `#52524C` (7.6:1)
  - Single Brand Accent: Optical Cobalt `#1D4ED8` (6.70:1 with `#FFFFFF`, hover `#1E40AF`)
  - Semantic Status: Emerald `#047857` (5.48:1), Amber `#B45309` (5.02:1), Crimson `#B91C1C` (6.47:1)
- **Dark Mode (`<meta name="color-scheme">` + `light-dark()`):**
  - Canvas `#0F1115` -> Surface `#171A21` -> Elevated `#1E232E` + hairline `#2E3545`, Ink `#F3F4F6` / `#B0B7C5`, Brand text `#60A5FA`, solid buttons `#1D4ED8`.
  - **Component-specific light proof (`.qr-paper-mat`):** Forces `color-scheme: light` with `#FFFFFF` background so printed QR contrast is judged accurately even while working in dark mode.

## Typography (3 Distinct Roles)
1. **Display (`--font-display` — `Darker Grotesque`, weights 600–800):** Headings >= 24px only (`tracking-tight`), keeping QRQuick's original editorial personality while removing small-size readability issues.
2. **UI & Body (`--font-sans` — `Plus Jakarta Sans`, weights 400–700):** 16px base, `leading-relaxed` (1.6) for forms, controls, and FAQ copy.
3. **Technical & Data (`--font-mono` — `JetBrains Mono` + `tabular-nums`):** Short links, hex color codes, contrast ratios, export sizes, and scan counters.

## Layout, Icons & Ergonomics
- **Desktop (`lg+`, `max-w-6xl`):** 2-column split workbench (`minmax(0,1fr)` controls + `390px` sticky Print Proof sidebar).
- **Mobile (`375px`):** Single-column reflow with zero horizontal overflow, symmetric type grid (`2 / 4 / 7` columns for 14 types), and `>= 44x44px` touch targets on every interactive control.
- **Icons:** Standardized exclusively on `lucide-react` (single stroke language, literal glyphs only; zero decorative sparkle/AI clichés).
- **Accessibility & Motion:** Native `<button role="tab">` with Arrow/Home/End roving keyboard focus, explicit `<label htmlFor>`, `sr-only` file inputs with `focus-within` rings, `2px` `:focus-visible` outline, and `prefers-reduced-motion: reduce` support.
