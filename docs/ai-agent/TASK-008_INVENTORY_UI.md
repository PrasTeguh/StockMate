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
- The current Worker does not yet implement these domain endpoints or household context. A 404/401/network failure must be shown honestly; never seed demo items into production routes or simulate successful writes. The isolated `/__review/inventory` route may use clearly labeled synthetic in-memory fixtures for visual review only.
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
- [ ] List/detail/add/edit/archive UI follows Figma layout and shared tokens; structural alignment is implemented, but final pixel-level browser acceptance remains pending.
- [x] Search/filter/sort operate on the current server response only.
- [x] No fake or locally persisted inventory records.
- [x] API errors, 401, 404, empty, loading, and retry states are accessible and truthful.
- [x] Form validation matches approved quantity, unit, price, barcode, and expiry constraints.
- [ ] Mutations use server confirmation; archive uses the API and preserves history.
- [ ] Responsive layout at 320–768 px, keyboard interaction, focus visibility, light/dark themes (390px/320px list screenshots were previously inspected; populated, 768px, keyboard, and dark-theme verification remains pending).
- [x] Unit tests, syntax checks, typecheck, and CI pass (latest verified run #463; 16 test files, 81 tests).
- [x] Internal code review checkpoint recorded; owner visual acceptance remains outstanding.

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
- PR #7 CI run #402 passed for head `8da9ee799889a4ce8b7a0d3e625ba74a3d7efbdd`: SQLite integrity, D1 migrations, dependency install, frontend syntax, Worker typecheck, unit tests, and D1/workerd integration tests (16 test files, 81 tests).
- Added exact decimal-string comparison for stock state and sorting; no binary floating-point arithmetic is used for inventory quantity comparisons.
- Added a household-scoped API adapter and request-contract tests for list/detail/create/update/archive, including encoded path segments and missing household context.
- Item list/detail navigation now uses application history. Form validation exposes field-level errors and focus, and the dialog is labelled for assistive technology.
- Not yet verified: visual parity against Figma at runtime, responsive browser checks at 320–768 px, and real API CRUD. The existing `stockmate-preview` deployment predates this PR; the current Worker domain endpoints plus authenticated household context are not implemented. These checks must not be marked as passed.

## 10. Workers Preview preparation — 2026-12-26
- Updated project Wrangler requirement from `^4.20.0` to `^4.135.0`, the minimum version required by Cloudflare Workers Previews.
- Added an empty `previews` block to `wrangler.jsonc`. Preview configuration therefore does not inherit the production D1 binding; do not add production database IDs or production secrets to this block.
- Cloudflare account inspection confirmed the `stockmate` Worker has Preview capability enabled, but the account's Cloudflare Access product is not enabled. Preview URLs are public by default.
- The owner approved protecting Preview with Cloudflare Access (2026-12-26).
- Attempted to inspect Access applications through the Cloudflare API; the account returned HTTP 403 `access.api.error.not_enabled` and explicitly requires enabling Access from the Cloudflare dashboard. This account-level activation cannot be completed through the available API integration.
- Cloudflare Access could not be enabled through the API (HTTP 403 `access.api.error.not_enabled`). The owner later explicitly accepted a temporary public Preview for visual review; no personal data should be entered there.
- PR #7 remains open and unmerged. The latest CI/review status does not establish runtime visual acceptance.

## Visual Review Preview Route
- Added `/__review/inventory` for browser-only UI inspection without a StockMate account.
- This route uses no household ID, calls no inventory API, and does not persist data. It seeds six clearly labeled synthetic demo items in JavaScript memory only; refresh resets them. Search, filters, sorting, detail, and Add/Edit validation are available. Valid form submission only reports client validation and never sends data.
- Item Detail and Edit visual states can now be inspected using the in-memory demo fixtures. Archive is intentionally unavailable in preview; production archive still requires server confirmation.
- This route is a non-sensitive read-only review surface; it is not an authentication implementation or a production CRUD workaround.


## 11. Figma visual alignment checkpoint — 2026-12-26
- Used the committed SVG source assets in `docs/figma-export/assets/` as the operational design reference. Figma MCP inspection was rate-limited on the Starter plan, so no claim is made that a fresh live Figma screenshot comparison was completed.
- Confirmed SVG frame dimensions and geometry from repository source: Inventory List 390×844; Add Item 390×844; Edit Item 390×885; Inventory Detail 390×860.
- Updated Inventory List status filters to compact selectable chips and grouped item rows into a single bordered surface with separators, closer to the list reference's hierarchy.
- Changed Add/Edit from a centered dialog treatment to a full-viewport form surface with back affordance, introductory card, field grouping/columns, and full-width primary action. Existing field validation, server request boundaries, and preview-only no-submit behavior remain intact.
- Restructured Item Detail into a dark pine hero and a distinct information card to match the reference's visual hierarchy.
- Reused existing semantic Figma color, spacing, typography, and dark-theme tokens; no full-screen SVG was embedded as production UI.
- Remaining visual acceptance: final browser comparison for populated list, detail, Add/Edit at 390×844; check 320px and 768px layouts, keyboard/focus behavior, and dark mode. Demo fixtures allow visual-only inspection but do not prove live API behavior.
- CI run #426 passed for latest documentation-inclusive PR head `b70a85bedef05132f23f2281355b372c35bf03c3` (16 test files, 81 tests; frontend syntax and Worker typecheck passed).

- Latest branch Preview build succeeded for commit `b70a85bedef05132f23f2281355b372c35bf03c3`; stable Preview URL: https://task-008-inventory-ui-stockmate.prasteguh909.workers.dev/__review/inventory. Unique deployment URL: https://4c8e58fb-stockmate.prasteguh909.workers.dev/__review/inventory. Cloudflare build logs confirm `npx wrangler preview` completed successfully; production D1 binding is intentionally absent in Preview.


### Browser visual review after alignment
- Cloudflare Browser Rendering screenshot of the current branch Preview at 390×844 confirms the Inventory List vertical rhythm now closely tracks the SVG frame: search starts around y=181, status chips around y=243, empty-state panel around y=312, and primary add action around y=688.
- A 320×844 capture was also inspected. Main content remains within the viewport; the refresh affordance is not consistently visible at this narrow width and remains a minor responsive issue.
- The account-free preview now contains six clearly labeled synthetic demo rows in memory only; these allow populated row anatomy and Item Detail visual inspection without implying live backend data.
- Full-screen Add/Edit form styling and Item Detail hero/card hierarchy are implemented, but the final browser screenshot comparison for those states, the 768px viewport, and dark theme remains outstanding.
- Figma's bottom navigation is not wired in this task because the other destination screens are not implemented yet; this remains a known parity gap rather than a fake navigation affordance.
- Previous code head `32909fee` passed CI run #452 (16 test files, 81 tests). Demo-fixture documentation commit `f518eb4299f0efd80aa0976ad76bc1f1fc0e9bb0` passed CI run #463 and deployed successfully to `https://5818fb52-stockmate.prasteguh909.workers.dev/__review/inventory`.


### Demo fixture for account-free visual review — 2026-12-26
- ` /__review/inventory ` now seeds six clearly labeled demo items in JavaScript memory only: Beras Premium, Minyak Goreng, Susu UHT, Telur Ayam, Sabun Cuci Piring, and Gula Pasir.
- Fixtures are never sent to the API, written to localStorage/IndexedDB, or persisted to a server. Refresh resets them to the original fixture set.
- The preview supports local search, status/category filters, sorting, item detail, and Add/Edit form validation. Add/Edit submission only validates and displays a no-save notice; archive is not offered in preview.
- This fixture exists only in the explicit review route; production inventory routes continue to require authenticated household context and server data.
- These are illustrative synthetic examples, not user or production inventory data.


## 12. Final review checkpoint — 2026-12-26

- Fixed category filter options for the account-free review route by sharing unique, locale-sorted category extraction between demo fixtures and server responses.
- Enabled the custom field-validation submit flow with `form.noValidate = true` while keeping required-field semantics. This lets the form's own accessible error rendering and first-invalid focus execute.
- Added narrow-viewport CSS safeguards for inventory list rows, badge/quantity alignment, and title wrapping after the 320×844 dark screenshot exposed right-edge clipping.
- CI run #474 passed for head `3f938765af88f4be24e7c78f038ec385147713f1`: 16 test files and 82 tests; all CI steps passed.
- Browser evidence: 390×844 populated list reviewed in light theme. 320×844 dark theme review found a responsive defect and motivated the CSS fix. Further Browser Rendering screenshot/script requests were blocked by a Cloudflare rate limit with a reported retry window of 50,851 seconds; the post-fix 320px screenshot, 768px, Detail, Add/Edit, and keyboard/focus browser acceptance are therefore still pending.
- Current review Preview URL: https://47de259b-stockmate.prasteguh909.workers.dev/__review/inventory. It is public and contains synthetic in-memory demo data only; do not enter personal data.
- PRD v3.3 TASK-302 permits controlled mocks/contracts for UI validation. Live production CRUD is explicitly deferred until authenticated household context and PRD TASK-501 Inventory API are available; this is not represented as a completed end-to-end integration.
- TASK-008 remains IN_PROGRESS until the outstanding browser visual checks and owner visual acceptance are completed. PR #7 must not be merged without explicit owner approval.
