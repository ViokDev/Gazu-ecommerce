# Design System

## 01 Brand Identity
Editorial, minimalist, sharp, monochrome, high-contrast.

## 02 Colour Palette
| Name | Hex | Use for |
| :--- | :--- | :--- |
| **Obsidian (Primary)** | `#0F0F0F` | Announcement bar, primary CTA buttons, Category Strip background, Footer |
| **Ink** | `#111111` | Main headings, body text, active borders, icons |
| **Stone Background** | `#EAE8E3` | Hero studio background, product image containers, homepage navbar |
| **Studio Grey** | `#C3C3C3` | "New Season / New Vibes" campaign banner background |
| **Alabaster** | `#ECEAE6` | Value Proposition bar, Cart free-shipping progress bar, subtle badges |
| **Paper (Background)** | `#F8F7F4` | Main page background, Best of GAZU section |
| **Pure White** | `#FFFFFF` | Drawers, modals, input fields, inner-page navbar, checkout cards |
| **Muted** | `#6A6864` | Secondary text, breadcrumbs, struck-through original prices, captions |
| **Hairline Border** | `#E5E4E0` | 1px dividers, card borders, input borders |
| **Error** | `#DC2626` | Inline validation errors (e.g., unselected size, invalid promo) |

## 03 Typography
- **Display Font:** `Montserrat` (weights: 600, 700, 800) — used for GAZU wordmark, massive Hero background text, campaign headlines, and section titles.
- **Body / UI Font:** `Inter` (weights: 300, 400, 500, 600) — used for navigation, product meta, forms, and descriptions.
- **Hero Wordmark:** `clamp(5.2rem, 22vw, 19.5rem)`, ExtraBold (`800`), line-height `0.85`, tight tracking (`-0.02em`).
- **H1 (Page / Campaign):** `36px–56px`, Bold/ExtraBold, uppercase.
- **H2 (Section Heading):** `20px–24px`, Bold, uppercase, `tracking-[0.14em]`.
- **Body:** `12px–14px`, Regular (`400`), relaxed line-height.
- **Micro Labels / Nav / Buttons:** `10px–11px`, Medium/Semibold, uppercase, `tracking-[0.14em]` to `tracking-[0.18em]`.

## 04 Spacing
Use an 8px-based scale: `4, 8, 12, 16, 24, 32, 48, 64px`.
- Max container width: `1440px` (`max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12`).
- Checkout container width: `1200px`.

## 05 Border Radius
**Sharp editorial geometry — `0px` (`--radius: 0rem`) everywhere.**
- Buttons, Inputs, Cards, Modals, Sheets, Badges: `0px` (strictly square corners).
- *Exception:* Circular Wishlist icon button on product cards (`rounded-full`) and radio indicator dots.

## 06 Components
- **Primary Button:** Obsidian `#0F0F0F` background, `#FFFFFF` text, `0px` radius, uppercase `11px` `tracking-[0.14em]`, hover `#262626`.
- **Secondary Button:** Transparent/White background, `1px solid #0F0F0F` border, `#111111` text, `0px` radius, hover inverts to Obsidian bg + White text.
- **Text Link CTA:** Uppercase `11px` with `1px` bottom border (`border-b border-ink pb-0.5`).
- **Inputs:** `#FFFFFF` background, `1px solid #D4D4D4` border, `0px` radius, `#0F0F0F` border on focus.
- **Product Card:** `3:4` portrait aspect ratio, `#EAE8E3` image container, top-right circular wishlist button, hover zoom (`scale-105`), slide-up Quick-Add size bar on desktop.
- **Hero Layering:** Massive `GAZU` typography at `z-10` with editorial monochrome model image layered cleanly over it at `z-20`.

## 07 Icons
Use **Lucide React** exclusively. Line icons only, `strokeWidth={1.5}`.

## 08 Breakpoints
- **Mobile:** under `640px` (`sm`)
- **Tablet:** `640px` to `1024px` (`md` / `lg`)
- **Desktop:** over `1024px` (`lg` / `xl`)

## Rules
- Never use colours outside this monochrome/warm-neutral palette.
- Never use rounded corners (`rounded-md`, `rounded-lg`) on buttons, cards, or inputs; keep `--radius: 0rem`.
- Always use `₹` (INR) formatting (`₹1,299`).
- Mobile-first: every view, drawer, and checkout step must work cleanly on mobile screens.