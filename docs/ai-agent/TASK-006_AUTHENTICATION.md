# TASK-006 — Authentication Screens (Login & Registration)

**Status:** DONE / LOCKED — merged to `main` via PR #5 (merge commit `2a604cee43997f6f75dfc5395f24f8fc91e0d44b`). Owner explicitly waived TalkBack/VoiceOver screen-reader verification; this remains an accepted exception, not a passed test.  
**Approved start:** 2026-12-26  
**Canonical PRD:** [PRD v3.3](../PRD_STOCKMATE.md)  
**Architecture baseline:** [ARCHITECTURE.md](./ARCHITECTURE.md) — Better Auth + D1 selected; Worker integration and delivery-provider decisions are separate follow-up work.  
**Operational design source:** `docs/figma-export/assets/` (inspect exact SVG references directly; do not embed full-frame SVGs).

## 1. Objective

Implement the production-shaped, accessible, responsive Login and Registration user interfaces and a small frontend authentication API client contract using the existing Vanilla JavaScript foundation. The screens must follow the supplied Figma light/dark references while enforcing PRD v3.3: login/registration are mandatory, there is no Guest Mode, and no product data is available before authentication.

## 2. Scope

1. Implement semantic Login and Registration screens at the existing `/login` and `/register` routes.
2. Match the corresponding Figma frames using existing design tokens and reusable component primitives.
3. Implement client-side field validation, accessible feedback, password visibility controls where consistent with the reference, pending/disabled states, and server-error presentation.
4. Add a same-origin Better Auth API client wrapper using `fetch` with credentials included; keep endpoint paths and response handling centralized.
5. Handle successful registration as an email-verification-required state; do not automatically sign in or imply verification has already happened.
6. Handle successful login only when the server response confirms authentication; do not fabricate a session or redirect on optimistic UI state.
7. Add unit tests for form validation, request construction, error mapping, loading state, and success-state routing using mocked fetch responses.
8. Update task/progress documentation and record visual design mapping.

## 3. Explicit exclusions and dependencies

- No Guest/continue-without-account action, social login, subscription, or paid tier.
- No implementation of Better Auth Worker handler, D1 runtime wiring, email provider, email templates/delivery, password-reset delivery, production secrets, or Cloudflare deployment in this task. The selected Better Auth + D1 architecture remains the backend baseline; these runtime and operational concerns must be handled in a separately scoped backend authentication task.
- Do not show a successful login/registration when the API is unavailable or returns an error.
- Do not store passwords, session tokens, or auth response bodies in localStorage/sessionStorage; session cookies remain server-managed.
- Do not cache auth/API responses in the Service Worker.
- Do not implement a working password-reset flow until its delivery provider and backend flow are approved. A non-functional link must not be presented as working.
- Do not add fake users, fake sessions, demo credentials, or seeded household data.
- No production data access, household creation, dashboard implementation, or general protected-route enforcement in this screen task.

## 4. Product and security rules

- Email and password are the supported authentication methods for this task.
- Registration requires name, email, password, and confirmation of password (confirmation is client-only and is never sent as an account field).
- Email verification is mandatory. Registration success must communicate that the user needs to verify their email before signing in; no auto sign-in.
- Login must surface an actionable verification-required response without weakening the verification policy.
- Validate required fields, email syntax, and password confirmation before sending a request. Server-side validation remains authoritative.
- Password values must never be logged, persisted to browser storage, or included in analytics/telemetry.
- Use HTTPS in deployed environments and same-origin API requests with cookie credentials.
- Error messages must be safe and must not expose internal stack traces or sensitive account details.
- All visible UI copy is Indonesian by default, following PRD localization requirements.

## 5. Figma design mapping

| Screen | Exact repository reference | Baseline frame | Theme references |
|---|---|---:|---|
| Login | `docs/figma-export/assets/Login.svg` | 390 × 844 px | `Dark · Login.svg` |
| Registration | `docs/figma-export/assets/Registration.svg` | 390 × 844 px | `Dark · Registration.svg` |
| Shared tokens | `StockMate Color Tokens.svg`, `StockMate Typography.svg`, `StockMate Layout Scale.svg` | Foundation references | Light/dark |
| Components | `StockMate Component Library.svg` | Component reference | Light/dark |

The frame exports are visual baselines only. Implement semantic HTML/CSS/JS, not full-screen SVG backgrounds. Remove the guest action shown in the Login reference. Preserve layout hierarchy and visual rhythm while translating visible copy into Indonesian and reconciling all behavior with PRD v3.3. The visual refinement aligns the 390 px content width, top brand row, heading rhythm, field height, and CTA geometry. The owner reviewed the deployed Login/Registration pages in a browser and confirmed the appearance is appropriate. This is owner visual approval, not a pixel-diff report.

## 6. API client contract

The frontend client is designed for the selected Better Auth same-origin base path `/api/auth`. Use documented Better Auth email/password operations through one centralized adapter. Do not hardcode assumptions about successful responses: inspect status and structured error payloads, and only advance UI state on confirmed success.

Expected operation mapping:
- Registration: Better Auth email/password sign-up.
- Login: Better Auth email/password sign-in.
- Session check: Better Auth session endpoint, only when required by the screen flow.
- Logout: not exposed as an application action in this task unless needed for testable session handling.

The current Worker returns JSON 404 for unimplemented API routes. That is an expected integration boundary during this task; the UI must render a recoverable service-unavailable/error state rather than claiming auth is operational.

## 7. Acceptance criteria

| ID | Criterion | Status |
|---|---|---|
| A1 | Login screen follows Figma light/dark layout and uses shared tokens/components | Owner reviewed preview appearance and approved; automated screenshot diff not available |
| A2 | Registration screen follows Figma light/dark layout and uses shared tokens/components | Owner reviewed preview appearance and approved; automated screenshot diff not available |
| A3 | Login has accessible email/password fields, validation, pending, and error states | Implemented |
| A4 | Registration validates name/email/password/confirmation and never submits confirmation as an account field | Implemented |
| A5 | Guest access, social login, premium/paywall, and unsupported reset flows are absent | Implemented |
| A6 | Registration success communicates mandatory email verification and does not auto sign in | Implemented — backend verification still pending |
| A7 | Login success requires a confirmed server response; no fake session or optimistic redirect | Implemented — backend verification still pending |
| A8 | Auth client uses same-origin requests with credentials and never persists secrets in browser storage | Implemented |
| A9 | Offline/API failure is visible and recoverable; auth responses are not cached | Implemented |
| A10 | Unit tests cover validation, API requests, response/error handling, and UI state transitions | Implemented — latest CI passed |
| A11 | Responsive, keyboard, screen-reader, and 390 px visual checks are recorded | Accepted exception — owner explicitly requested skipping TalkBack/VoiceOver; responsive widths 320–768 px, basic Tab traversal/focus indicator, and owner visual approval are recorded |
| A12 | CI/typecheck/unit tests pass and implementation documentation is updated | CI passed on latest PR run #290; preview and scope documentation updated |

## 8. Accessibility and responsive review

- Static review found and fixed a literal escaped newline that had joined the Login hint CSS rule to the feedback selector; the feedback styling now has its own valid rule.
- Field descriptions now preserve helper text while adding/removing validation error descriptions; password visibility buttons reference their controlled input with `aria-controls`.
- The registration verification state moves focus to its new heading. Dynamic form errors use the alert role without overriding its implicit live-region behavior.
- Responsive CSS was reviewed for narrow screens (320–359 px), standard mobile (360–599 px), wider layouts (600 px+), and short-height viewports (700 px or less). Short screens reduce vertical gaps to limit unnecessary scrolling.
- Browser automation verified basic Tab traversal from the brand link to email/password fields and visible focus styling. This is not a complete keyboard-only audit. Owner explicitly waived the real VoiceOver/TalkBack screen-reader session for TASK-006 on 2026-12-26; this is recorded as an accepted exception, not a passed screen-reader test.

## 9. Isolated browser preview

- Dedicated preview Worker: `stockmate-preview` at https://stockmate-preview.prasteguh909.workers.dev.
- Build source: branch `task-006/authentication`; build/deploy config: `wrangler.preview.jsonc` (static assets + frontend Worker only; intentionally no D1 binding).
- The preview Worker is separate from production Worker `stockmate`; it does not bind to or access production D1. It is intended for visual/UI review only.
- Authentication API routes are not implemented in this preview. Login/registration submissions should show the expected recoverable API error; this preview must not be used to test real account creation or sign-in.
- Cloudflare build completed successfully on 2026-12-26 (build `4334103c-8cfa-4f70-8c3e-fbe4694fd685`). Future commits on the branch are configured to redeploy this preview Worker.
- Browser theme verification at 390 × 844 px confirmed the primary CTA uses the light semantic token in light mode and the dark semantic token `#b7e3c9` in dark mode after the 160 ms CSS transition settles. The first immediate sample was captured before the transition completed; no design-token or cache defect was present. The speculative Service Worker cache-version bump was reverted.

## 10. Definition of done

TASK-006 can be marked complete only after all acceptance criteria are evidenced by tests and visual review, a pull request is opened against `main`, CI passes, and the owner explicitly approves merge. This task does not certify that live authentication works until the separate Worker/D1/email-delivery integration is implemented and tested.
