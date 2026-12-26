# StockMate — Project Progress

**Last Updated:** 2026-12-26  
**Canonical PRD:** [PRD_STOCKMATE.md](../PRD_STOCKMATE.md) v3.3 — approved and current on `main`.

## Current Status

- **Phase:** 2 — Authentication Screens.
- **TASK-001 — PRD Analysis:** DONE / LOCKED.
- **TASK-002 — Technical Architecture:** DONE / LOCKED.
- **TASK-003 — Database Planning:** DONE / LOCKED; PR #1 merged.
- **TASK-004 — GitHub Repository Setup:** DONE / LOCKED; PR #2 merged.
- **TASK-005 — Frontend Foundation & UI Design System:** DONE / LOCKED; PR #4 merged to `main` (merge commit `a06f2ededd3075a62401189606a20ca0c0cb37bc`).
- **TASK-006 — Authentication Screens (Login & Registration):** IN PROGRESS on `task-006/authentication`; screens, client adapter, validation, tests, and first Figma-alignment refinement implemented; browser review and latest CI pending.
- **Production authentication runtime:** Not implemented. Better Auth + D1 is the selected architecture; Worker handler, email delivery provider, production secrets, and deployment remain separate work.
- **Cloudflare preview:** dedicated `stockmate-preview` Worker is deployed from TASK-006 branch for visual review; it has no D1 binding and does not touch production resources. Auth API is intentionally not implemented in this preview.

## TASK-005 Completion Checkpoint — 2026-12-26

- Vanilla JavaScript ES-module frontend foundation, design tokens, accessible component primitives, router, PWA shell, and static-only Service Worker cache were merged through PR #4.
- Light/dark/system theme behavior and browser theme metadata are covered by unit tests.
- Figma SVG exports are committed under `docs/figma-export/assets/`; PRD v3.3 identifies these as the operational design source.
- Foundation-level visual review passed. Full Login/Registration/Dashboard screen parity was explicitly outside TASK-005 and belongs to subsequent screen tasks.
- Latest TASK-005 CI and typecheck passed before merge. Cloudflare Workers Builds Preview still has a separate preview-D1 configuration limitation; this is not represented as a passing deployment test.

## TASK-006 Checkpoint — 2026-12-26

- Created branch `task-006/authentication` from current `main`.
- Added [TASK-006 scope and acceptance criteria](./TASK-006_AUTHENTICATION.md).
- Implemented responsive Login and Registration route screens, accessible form validation/pending/error states, password visibility controls, and a centralized same-origin Better Auth frontend client contract.
- Refined auth layout against the repository's 390×844 Figma SVG frames: removed the generic outer card treatment, aligned the 43 px brand mark, 49 px inputs, field rhythm, and 52 px primary CTA, while retaining shared light/dark semantic tokens. The browser-rendered screenshot comparison is still pending.
- Added unit coverage for email/password validation, registration confirmation behavior, request paths/credentials, server/network errors, and safe error-message mapping.
- Updated Service Worker static app-shell list to include the new authentication ES modules; API/auth responses remain excluded from caching.
- First CI attempt exposed an over-escaped email-validation regex; corrected it. Latest CI run #283 passed syntax, typecheck, and unit/Cloudflare D1 workerd integration tests.
- Mandatory email verification and no auto-sign-in after registration are explicit requirements.
- Guest access, social login, unsupported password-reset UX, fake sessions, local credential persistence, and offline auth/API caching are excluded.
- Backend Worker handler, D1 runtime wiring, email delivery provider, production secrets, and deployment remain separate integration work; the frontend must not claim auth works until that integration exists.

## Next Actions

1. Open the TASK-006 preview in desktop/mobile browsers and capture 390×844 Light/Dark screenshots.
2. Complete keyboard, screen-reader, and responsive breakpoint review; refine measured differences.
3. Open a PR for owner review after the review gates pass. Do not merge or lock TASK-006 without explicit approval.

## Scope Guardrails

- PRD v3.3 and approved owner decisions override conflicting Figma artwork.
- Login/registration is mandatory; no Guest Mode.
- Online First; no offline application-data source of truth.
- Service Worker cache is restricted to app shell/static assets; never cache auth/API responses or queue writes.
- All product features remain free and unlimited; security rate limits are not product usage caps.
- Never commit secrets or store passwords/session tokens in browser storage.
