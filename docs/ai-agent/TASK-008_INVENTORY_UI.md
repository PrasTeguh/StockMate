# TASK-008 — Inventory UI (PRD TASK-302)

**Status:** IN_PROGRESS  
**Execution task:** TASK-008  
**Canonical PRD mapping:** Phase 3 / TASK-302 — Inventory UI  
**Branch:** `task-008/inventory-ui`  
**Base:** `main` after TASK-007 merge

## 1. Objective
Implement the first inventory-facing PWA screens using the existing Vanilla JavaScript foundation, API transport client, design tokens, and committed Figma SVG references.

## 2. Scope
- Inventory List with server-backed loading, empty, error, and retry states.
- Search, category/status filtering where supported by server data, and sorting.
- Item Detail.
- Add Item and Edit Item forms with client-side validation.
- Delete/archive confirmation and server-confirmed result.
- Responsive mobile-first layout and light/dark themes.
- Unit tests for form validation, exact decimal formatting/comparison, filter/sort helpers, and household-scoped API request behavior.
- Update app routing, Service Worker static shell, task/progress documentation.

## 3. Design mapping
| Screen | Repository reference | Frame |
|---|---|---|
| Inventory List | `docs/figma-export/assets/Inventory List.svg` | 390×844 |
| Inventory Detail | `docs/figma-export/assets/Inventory Detail.svg` | 390×860 |
| Add Item | `docs/figma-export/assets/Add Item.svg` | 390×844 |
| Edit Item | `docs/figma-export/assets/Edit Item.svg` | 390×885 |
| Dark Inventory List | `docs/figma-export/assets/Dark · Inventory List.svg` | 390×844 |
| Foundations | Color Tokens, Typography, Layout Scale SVGs | Semantic tokens in `public/styles.css` |
| Components | `docs/figma-export/assets/StockMate Component Library.svg` | Shared component patterns |

Full-screen SVGs are visual references only and must not be embedded as production UI.

## 4. Data and API boundary
- Use the existing `apiRequest` client and same-origin `/api/v1` routes.
- Expected item routes follow the architecture contract:
  - `GET/POST /households/:householdId/items`
  - `GET/PATCH/DELETE /households/:householdId/items/:itemId`
- The current Worker does not yet implement these domain endpoints or household context. A 404/401/network failure must be shown honestly; never seed demo items or simulate successful writes.
- Household ID must be supplied by the authenticated application context; do not guess it or accept arbitrary cross-household authorization from client state.
- Category and storage-location values are household-owned normalized records. Do not invent free-text IDs or static categories in the absence of a metadata API.
- Quantity values are canonical decimal strings, precision 0–6; do not use floating-point arithmetic for stock values.
- One expiry date per item; purchase price is optional whole IDR; barcode is manual input only.
- Delete means archive/soft-delete and preserve transaction history. Server response is authoritative.
- No localStorage/IndexedDB inventory persistence, offline CRUD, queued writes, or API caching.

## 5. Form fields
Required: item name, quantity, unit label.  
Optional: minimum stock, purchase price (IDR), expiry date, barcode, notes, category and storage location only when valid household metadata is supplied.  
Quantity and minimum stock accept non-negative decimal strings with at most six fractional digits; item quantity cannot be negative. Minimum stock blank means monitoring disabled; explicit zero is valid. Purchase price is a non-negative safe integer IDR amount. Expiry is a date-only value.

## 6. Acceptance criteria
- [ ] List/detail/add/edit/archive UI follows Figma layout and shared tokens.
- [x] Search/filter/sort operate on the current server response only.
- [x] No fake or locally persisted inventory records.
- [x] API errors, 401, 404, empty, loading, and retry states are accessible and truthful.
- [x] Form validation matches approved quantity, unit, price, barcode, and expiry constraints.
- [ ] Mutations use server confirmation; archive uses the API and preserves history.
- [ ] Responsive layout at 320–768 px, keyboard interaction, focus visibility, light/dark themes.
- [x] Unit tests, syntax checks, typecheck, and CI pass (PR workflow run #386).
- [x] Internal code review and progress checkpoint recorded; owner visual review remains outstanding.

## 7. Explicit exclusions / dependencies
- Production Worker domain endpoints and D1 runtime are not implemented by TASK-007 and remain a backend dependency.
- Household creation/selection and live session bootstrap are not implemented.
- Stock In/Out/Adjustment and transaction history belong to TASK-303.
- Low-stock/out-of-stock dashboard monitoring belongs to TASK-304.
- Barcode camera scanning and image upload/storage are excluded.
- No analytics, smart replenishment, family-sharing workflows, or product tiering.

## 8. Risks and integration notes
The UI can be implemented and validated with mocked API responses in unit tests, but end-to-end live inventory CRUD cannot pass until the authenticated household context and domain Worker routes exist. Preview 404s are expected and must not be represented as successful functionality.


## 9. Verification checkpoint — 2026-12-26

- PR #7 CI workflow run #386 passed for head `ebcb4f1251fd7a971e291e6ecbefa1792105ecde`: SQLite integrity, D1 migrations, frontend syntax, TypeScript check, unit tests, and D1/workerd integration.
- Added exact decimal-string comparison for stock state and sorting; no binary floating-point arithmetic is used for inventory quantity comparisons.
- Added a household-scoped API adapter and request-contract tests for list/detail/create/update/archive, including encoded path segments and missing household context.
- Item list/detail navigation now uses application history. Form validation exposes field-level errors and focus, and the dialog is labelled for assistive technology.
- Not yet verified: visual parity against Figma at runtime, responsive browser checks at 320–768 px, and real API CRUD. The currently deployed `stockmate-preview` Worker is an older version, and this PR's inventory domain endpoints plus authenticated household context are not implemented. These checks must not be marked as passed.
