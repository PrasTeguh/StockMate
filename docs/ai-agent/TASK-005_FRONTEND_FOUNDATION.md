# TASK-005 — Frontend Foundation & UI Design System

**Status:** IN PROGRESS — implementation baseline prepared; Figma token/frame verification blocked by Figma MCP Starter-plan rate limit.
**Approved scope:** 2026-12-26
**Canonical PRD:** [PRD v3.2](../PRD_STOCKMATE.md)
**Figma source of truth:** https://www.figma.com/design/H1tZg4D5ylhHbzq4TSqqg5/StockMate?node-id=0-1&t=rCSGJfLTVd85BD5u-1

## 1. Scope

1. Vanilla JavaScript ES-module frontend structure.
2. Semantic design-token and theme foundation, to be populated from Figma after inspection.
3. Accessible reusable UI primitives.
4. Lightweight client-side routing foundation.
5. PWA manifest and Service Worker; cache app shell/static assets only.
6. Documentation mapping the Figma source and implementation boundaries.

This task does not implement production authentication, online inventory workflows, backend API endpoints, offline application data, or deferred product modules.

## 2. Non-negotiable product constraints

- Login/registration is mandatory before any application data access; no guest mode.
- Online First: no offline inventory, transaction, shopping-list, or household data access/mutation.
- Service Worker may cache only the app shell and static assets. Never cache API responses or queue/replay writes.
- All product features remain free; no tier, paywall, subscription, billing, or upgrade UI.
- Follow PRD v3.2 and approved architecture over conflicting visual references.
- Do not imply that image upload, barcode scanning, Family Sharing, Analytics, or Smart Replenishment are active MVP functionality.

## 3. Current implementation

- `public/`: PWA entry document, static stylesheet, manifest, and Service Worker.
- `public/js/`: browser-delivered app bootstrap, router, theme preference, and reusable DOM component primitives.
- Worker API namespace remains explicitly separated from static asset delivery.
- Routes are presentation placeholders only until screen-level Figma inspection and their owning tasks.

## 4. Figma handoff and traceability

The official Figma URL is recorded above and remains the visual source of truth. A Figma session was created for this work. However, frame inspection could not be completed: the initial design-context request reported no selected layer, and the subsequent file-inspection request was blocked by the Figma Starter-plan MCP call limit. Therefore:

- No Figma color, typography, spacing, radius, shadow, component variant, or frame geometry is guessed or represented as verified.
- The CSS token names and component APIs are semantic implementation contracts only; their actual values and visual details remain pending Figma verification.
- Before declaring visual design-system acceptance, inspect the Figma pages/frames, map each implemented primitive to its source node, replace provisional values with exact tokens, and perform screenshot comparison.
- This limitation is not a reason to invent an alternative design direction.

## 5. Acceptance criteria

| Criterion | Status |
|---|---|
| Vanilla JS ES-module app foundation exists | Implemented |
| Reusable accessible base component primitives exist | Implemented; visual parity pending Figma |
| Router handles known and unknown routes without framework dependency | Implemented |
| Light/dark/system theme preference foundation exists | Implemented; exact Figma palette pending |
| PWA manifest and install metadata exist | Implemented |
| Service Worker caches app shell/static assets only | Implemented; tests/review required |
| Worker API namespace cannot fall through to SPA HTML | Implemented |
| Figma frame/token-to-code mapping is verified | BLOCKED by Figma MCP rate limit |
| CI and typecheck pass | PASS — CI run 51866608631 |
| Owner review and PR merge | Pending |

## 6. Explicit exclusions

No production auth flow, protected application data screen, D1 access from browser, API mock presented as real data, offline write queue, remote Cloudflare resource, production secret, deployment, or APK packaging is included.
