# TASK-005 — Frontend Foundation & UI Design System

**Status:** IMPLEMENTATION COMPLETE — frontend foundation, reusable component primitives, theme behavior, and automated checks are implemented. Owner visual review and PR approval remain before merge.
**Approved scope:** 2026-12-26
**Canonical PRD:** [PRD v3.3](../PRD_STOCKMATE.md)
**Upstream design provenance:** https://www.figma.com/design/H1tZg4D5ylhHbzq4TSqqg5/StockMate?node-id=0-1&t=rCSGJfLTVd85BD5u-1
**Operational design source:** `docs/figma-export/assets/` (62 individually versioned SVGs; inspect repository assets first)
**Original export archive:** `Figma StockMate.zip`

## 1. Scope

1. Vanilla JavaScript ES-module frontend structure.
2. Semantic design-token and theme foundation based on the supplied Figma export.
3. Accessible reusable UI primitives aligned to the component library.
4. Lightweight client-side routing foundation.
5. PWA manifest and Service Worker; cache app shell/static assets only.
6. Documentation mapping Figma frames to implementation boundaries.

This task does not implement production authentication, online inventory workflows, backend API endpoints, offline application data, or deferred product modules.

## 2. Non-negotiable product constraints

- Login/registration is mandatory before any application data access; no guest mode.
- Online First: no offline inventory, transaction, shopping-list, or household data access/mutation.
- Service Worker may cache only the app shell and static assets. Never cache API responses or queue/replay writes.
- All product features remain free; no tier, paywall, subscription, billing, or upgrade UI.
- Follow PRD v3.3 and approved architecture over conflicting visual references.
- Do not imply that image upload, barcode scanning, Family Sharing, Analytics, or Smart Replenishment are active MVP functionality.

## 3. Inspected Figma export

The supplied archive is a valid ZIP (6,766,954 bytes) containing 62 SVG files. The export includes:

- Foundations: `StockMate Color Tokens.svg`, `StockMate Typography.svg`, and `StockMate Layout Scale.svg`.
- Component library: `StockMate Component Library.svg`.
- Handoff: `StockMate Handoff.svg`.
- Light and dark screen references for Splash, Onboarding, Login, Registration, Home Dashboard, Inventory List/Detail, Add/Edit Item, Stock In/Out, Transaction History, Shopping List/Detail, Expiry Management, Notifications, Settings, Theme Settings, User Profile, Household Management, Family Members, Backup & Sync, Analytics, Smart Replenishment, and Subscription & Premium.
- Error and Offline state references.

### 3.1 Verified design tokens

The values below were read from the exported foundation SVGs and are implemented in `public/styles.css`.

**Light theme**

| Token | Value |
|---|---|
| Background | `#F5F6F1` |
| Surface | `#FFFFFF` |
| Ink | `#182D27` |
| Muted | `#53685F` |
| Line | `#DCE5DA` |
| Primary | `#22594A` |
| On Primary | `#FFFFFF` |
| Tint | `#E5EFE5` |
| Lime | `#DCF6A6` |
| Pine | `#133B31` |
| Cream | `#F2F7E9` |
| Amber background / foreground | `#FFF1D8` / `#784B00` |
| Red background / foreground | `#FCE9E5` / `#A22C27` |
| Info background / foreground | `#E5EEF5` / `#28566C` |

**Dark theme**

| Token | Value |
|---|---|
| Background | `#101C18` |
| Surface | `#192923` |
| Ink | `#EBF3EB` |
| Muted | `#AAC0B4` |
| Line | `#344940` |
| Primary | `#B7E3C9` |
| On Primary | `#123A2E` |
| Tint | `#233C32` |
| Amber background / foreground | `#4C3720` / `#FFD58D` |
| Red background / foreground | `#4B2928` / `#FFB9AF` |
| Info background / foreground | `#223847` / `#B1D8EA` |

**Typography scale:** Inter; Display 32/38 Bold, Title 28/34 Bold, Section 20/26 Semi Bold, Body 15/22 Regular, Label 13/18 Semi Bold, Caption 11/16 Medium. System sans-serif fallbacks are retained; the export does not include a font binary.

**Spacing scale:** 4, 8, 12, 16, 20, 24, 32, 40, and 48 px.

**Geometry and responsive rules:** Field radius 12 px, Card 16 px, Sheet 20 px, Pill 999 px; icon display size 20 px in a 24×24 viewBox with 1.8 px stroke; minimum touch target 48 px; floating action 56 px. Compact phone (≤359 px) uses 16 px gutters; standard phone (360–599 px) uses 20 px; wide view (≥600 px) uses 24 px gutters and caps the content column at 560 px.

### 3.2 Screen-to-component mapping (initial)

| Figma screen/reference | Shared implementation primitives |
|---|---|
| Login / Registration | App header, labeled input, password field, primary/secondary button, validation feedback |
| Home Dashboard | App header, summary card, action buttons, status badges, list rows, bottom navigation |
| Inventory List | Search field, segmented tabs, inventory card/list row, empty state, floating action |
| Inventory Detail | App header, item summary, metadata rows, stock action buttons, transaction list |
| Add Item / Edit Item | Labeled fields, dropdown, numeric input, date input, helper/validation text, primary button |
| Stock In / Stock Out | Quantity field, unit context, notes field, confirmation/feedback |
| Shopping List / Detail | List row, checkbox, progress indicator, purchase confirmation |
| Settings / Theme Settings | Settings list row, selection control, theme options |
| Notifications / Error State | Status badge, empty state, feedback/toast, retry action |
| Backup & Sync | Export/restore dialog and progress feedback; only approved JSON export/restore behavior |
| Analytics / Smart Replenishment / Family Sharing | Visual references only; deferred per PRD/roadmap |

This is the implementation boundary for TASK-005, not a claim that all referenced screens have been implemented. Screen-specific visual parity, screenshot baselines, and interaction flows are intentionally deferred to the corresponding screen implementation tasks.

## 4. Source conflicts and precedence

The exported handoff is labeled **PRD 3.0** and contains visual patterns that conflict with the approved PRD v3.3 and later owner decisions. PRD v3.3 and approved decisions take precedence.

| Exported reference | Conflict | Implementation decision |
|---|---|---|
| Login screen says “Continue Without an Account”; handoff shows “Continue Offline” | Guest access contradicts mandatory login | Do not implement guest/continue-without-account action |
| Dashboard shows “Saved Locally”; handoff describes local save and offline recovery | Offline application data contradicts Online First | Do not implement local data persistence, offline data access, or queued writes |
| Offline State and sync feedback imply working offline | Could imply offline application functionality | Keep offline status only if required to explain connectivity; no offline data access or mutation |
| Subscription & Premium screens | Contradicts all-features-free, no subscription/paywall/tiers | Exclude these screens and related navigation |
| Add Item photo control | Does not authorize photo upload/storage | Do not implement upload; use a non-functional placeholder only if needed for visual layout |
| Family Members / Household / Analytics / Smart Replenishment | Roadmap or future capabilities | Do not present as active MVP features |
| Sample names, quantities, activities and household data | Illustrative content, not production records | Never seed or claim these as real application data |

## 5. Current implementation

- `public/`: PWA entry document, stylesheet, manifest, and Service Worker.
- `public/js/`: browser-delivered app bootstrap, router, theme preference, and reusable DOM component primitives.
- Component primitives now cover buttons, icon/FAB actions, labeled fields with unique accessible IDs and help/error states, search, select with validation/placeholder states, checkbox and switch controls, dividers, list rows, inventory summary cards, segmented controls, app header, bottom navigation, badges, toasts, empty/loading states, and bounded accessible progress indicators.\n- Theme preference service supports light/dark/system, reacts to OS theme changes while system mode is selected, and gracefully falls back when browser storage is unavailable.
- Worker API namespace remains explicitly separated from static asset delivery.
- Routes remain presentation placeholders until screen-level implementation tasks authorize their behavior.
- `public/styles.css` uses the exported light/dark semantic palette, typography scale, spacing, radii, sizing, and responsive breakpoints; browser theme metadata matches the light canvas token.
- All 62 SVG references are individually available under `docs/figma-export/assets/` as well as retained in the original ZIP.

## 6. Acceptance criteria

| Criterion | Status |
|---|---|
| Vanilla JS ES-module app foundation exists | Implemented |
| Reusable accessible base component primitives exist | Implemented: buttons, icon/FAB, fields, select, search, list, cards, navigation, badges, toast, empty/loading, checkbox, switch, divider, progress; accessible IDs and states applied |
| Router handles known and unknown routes without framework dependency | Implemented |
| Light/dark/system theme preference foundation exists | Implemented; system preference follows OS changes and storage failures are handled |
| PWA manifest and install metadata exist | Implemented |
| Service Worker caches app shell/static assets only | Implemented; tests/review required |
| Worker API namespace cannot fall through to SPA HTML | Implemented |
| Figma foundation tokens inspected and applied | Implemented |
| Screen-to-component mapping and conflict decisions documented | Initial mapping documented |
| Screen-to-component mapping for the scoped foundation | Implemented; detailed screen visuals remain owned by subsequent screen-level tasks |\n| Full screen visual parity and screenshot comparison | Deferred to screen-level tasks; TASK-005 does not implement production screens by approved scope |
| Automated theme preference tests | Added in `tests/unit/frontend-theme.spec.ts`; passed in final PR CI |\n| CI and typecheck pass after latest component/token updates | Passed — [PR run 51873482570](https://github.com/PrasTeguh/StockMate/actions/runs/51873482570) and [push run 51873485023](https://github.com/PrasTeguh/StockMate/actions/runs/51873485023) |
| Owner review and PR merge | Pending |



## 7. Visual Review — 2026-12-26 (PRD v3.3)

**Review source:** GitHub branch `task-005/frontend-foundation`; SVGs were fetched directly from `docs/figma-export/assets/`. This is a foundation-level review, not a claim of full screen parity.

### 7.1 Assets inspected

| Area | Repository SVG | Review use |
|---|---|---|
| Color system | `StockMate Color Tokens.svg` | Light/dark semantic colors and surfaces |
| Typography | `StockMate Typography.svg` | Font family and type scale |
| Layout | `StockMate Layout Scale.svg` | Spacing, responsive gutters, radii and sizing |
| Components | `StockMate Component Library.svg` | Shared component anatomy, states and proportions |
| Entry flow | `Splash Screen.svg`, `Login.svg`, `Registration.svg` | Future screen baselines and product-rule conflict review |
| Main app | `Home Dashboard.svg` | Future dashboard baseline |
| Dark variants | `Dark · Splash Screen.svg`, `Dark · Login.svg`, `Dark · Home Dashboard.svg` | Dark-theme reference comparison |

Inspected screen frames use a 390 px mobile width (Splash/Login/Registration height 844 px; Home Dashboard height 869 px). They are reference frames, not production UI assets to embed.

### 7.2 Review results

| Review area | Result | Evidence / notes |
|---|---|---|
| Light semantic colors | Pass | CSS matches canvas `#F5F6F1`, surface `#FFFFFF`, ink `#182D27`, muted `#53685F`, line `#DCE5DA`, primary `#22594A`, tint `#E5EFE5`. |
| Dark semantic colors | Pass | CSS matches canvas `#101C18`, surface `#192923`, ink `#EBF3EB`, muted `#AAC0B4`, line `#344940`, primary `#B7E3C9`, tint `#233C32`. |
| Typography scale | Pass with dependency note | CSS uses exported 32/38, 28/34, 20/26, 15/22, 13/18 and 11/16 px scale. Inter is declared but no font binary is included; system sans fallback is expected until a licensed font asset is supplied. |
| Spacing and geometry | Pass | CSS defines 4–48 px spacing, 12/16/20 px control/card/sheet radii, 48 px touch target and 56 px FAB. Responsive gutters are 16/20/24 px. |
| Component foundation | Partial pass | Reusable primitives exist for shared patterns. This validates coverage, not exact screenshot parity for every component variant/state in the SVG library. |
| Light/dark behavior | Partial pass | Theme preference and system-change behavior exist. `public/js/theme.js` now synchronizes the browser `theme-color` metadata with the active theme (`#F5F6F1` light / `#101C18` dark); unit coverage verifies both values. |
| Screen-level visual parity | Not in scope / not passed | `/`, `/login`, and `/register` currently render foundation placeholders, not the Splash/Login/Registration/Dashboard frames. This matches TASK-005's foundation-only scope; screen implementation belongs to subsequent tasks. |
| Product-rule reconciliation | Pass at foundation boundary | Do not implement guest access, offline data, subscription/premium, or illustrative sample data from conflicting exports. PRD v3.3 takes precedence. |

### 7.3 Findings and follow-up

1. Keep TASK-005 limited to the frontend foundation; do not silently expand it into complete authentication or dashboard screens.
2. **Completed:** `applyTheme()` updates `meta[name="theme-color"]` for light/dark/system selection; unit tests cover both explicit theme colors and system resolution.
3. For Login/Registration, use the SVGs as visual baselines but remove guest access and unsupported promises per PRD v3.3.
4. For Dashboard, use the light/dark Home Dashboard frames; replace illustrative sample values with an explicit empty/loading state until authenticated API data exists.
5. Validate component variants and screen parity with browser screenshots at the SVG's 390 px viewport when each screen task is implemented. No pixel-parity claim is made in this foundation review because current routes are placeholders.

**Visual Review disposition:** foundation tokens and reusable component baseline are sufficiently aligned to continue; this review does not certify screen-level parity. TASK-005 remains open for owner review and PR approval. Do not merge or lock without explicit owner approval.

## 8. Explicit exclusions

No production auth flow, protected application data screen, D1 access from browser, API mock presented as real data, offline write queue, remote Cloudflare resource, production secret, deployment, subscription UI, or APK packaging is included.
