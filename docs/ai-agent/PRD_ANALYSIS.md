# TASK-001 — PRD Analysis

**Project:** StockMate  
**PRD Source:** PRD STOCKMATE v3.0  
**PRD Status:** Draft — Development Specification  
**Task Status:** REVIEW  
**Phase:** 0 — Project Foundation  
**Prepared:** 2026-12-25

## 1. Executive Summary

StockMate is an Android-focused Progressive Web Application for household inventory management. Its core value is helping individuals and households know what they have, when they need it, and what to buy next.

The product must be mobile-first, offline-first, lightweight, privacy-focused, modular, and maintainable. The initial delivery should prioritize reliable local inventory workflows before cloud collaboration, synchronization, monetization, and advanced automation.

The PRD defines a broad product vision. The MVP scope below narrows that vision to a coherent first usable release without removing later capabilities from the roadmap.

## 2. Product Requirements

### 2.1 Target users
- Individuals and couples.
- Families and household managers.
- Apartment, boarding-house, and rental residents.
- Secondary future segments: small office pantries and small organizations.

### 2.2 Core user outcomes
1. Record household items and their quantities.
2. Understand current stock and identify items that need replenishment.
3. Record every stock movement and preserve transaction history.
4. Build a shopping list from manual entries or stock alerts.
5. Use core inventory workflows without an internet connection.
6. Preserve and restore local data through backup/export.

### 2.3 Product principles
- Simple and intuitive.
- Mobile first and Android PWA focused.
- Offline first.
- Fast and lightweight.
- Privacy focused.
- Scalable architecture and modular source code.
- Automation oriented.
- Freemium, with useful Free functionality.
- Consistent UI/UX.

## 3. Recommended MVP Scope

The following scope is derived from the PRD's Phase 2 and Phase 3 roadmap and Free Plan requirements.

| Module | MVP capability | Priority |
|---|---|---|
| PWA foundation | Installable app shell, manifest, service worker, offline launch | P0 |
| Local data layer | IndexedDB, CRUD/data access, versioning | P0 |
| Inventory | Create, view, edit, delete items; list, detail, search, filter, sort | P0 |
| Item metadata | Name, category, image (if supported), quantity, unit, minimum stock, location, purchase price, expiry date, barcode, notes | P0 |
| Stock transactions | Stock In, Stock Out, Adjustment, transaction history | P0 |
| Stock monitoring | Normal, Low Stock, Out of Stock rules and alerts | P0 |
| Shopping list | Create list, add/edit items, quantity, checklist, purchase confirmation, convert to Stock In | P0 |
| Dashboard | Inventory totals, stock alerts, shopping summary, recent activities | P1 |
| Local backup | Export, import, validation, restore confirmation | P1 |
| Theme | Light/Dark theme support as a cross-cutting requirement | P0 |
| Responsive UX | Mobile-first layouts and touch-friendly controls | P0 |

**MVP exclusions (later phases):**
- Cloud account authentication and household collaboration.
- Cloud backup and multi-device synchronization.
- Offline synchronization queue and conflict resolution across devices.
- Premium entitlement and Google Play Billing.
- Full consumption analytics and smart replenishment.
- Advanced batch-based expiry management.
- Barcode lookup integrations.
- Native-only Android capabilities such as home-screen widgets.

These exclusions are sequencing decisions, not removals from the product vision.

## 4. Free and Premium Feature Boundary

### Free plan — initial product baseline
- Basic dashboard.
- Inventory CRUD and stock monitoring.
- Stock In / Stock Out and transaction history.
- Categories and storage locations.
- Minimum stock.
- Shopping list.
- Purchase price.
- Offline mode and local storage.
- Local backup and export.
- Proposed initial limit: 50 active items, one household, one primary device.

### Premium plan — later monetization phase
- Unlimited inventory.
- Full analytics and advanced dashboard.
- Smart replenishment.
- Advanced expiry management.
- Family sharing and roles.
- Cloud backup and multi-device sync.
- Barcode scanning.
- Advanced reports and notifications.

Pricing in the PRD (Rp0, Rp9,900/month, Rp99,000/year) is explicitly a hypothesis and must not be treated as approved commercial pricing.

## 5. Business Rules Identified

### 5.1 Stock status
- Quantity = 0 → OUT OF STOCK.
- Quantity > 0 and Quantity <= Minimum Stock → LOW STOCK.
- Quantity > Minimum Stock → NORMAL.

### 5.2 Stock transaction
- Every stock change must create a transaction record.
- Example: opening stock 10 kg + Stock In 5 kg - Stock Out 3 kg = 12 kg.
- Transaction types in the PRD: Stock In, Stock Out, Purchase, Adjustment, Waste, Return.

### 5.3 Shopping list
- Items can be entered manually or added from Low Stock / Out of Stock.
- A purchased checklist item can be converted to Stock In.
- The conversion must not create duplicate stock movements if the action is retried.

### 5.4 Theme and UI
- Light and Dark themes are mandatory.
- Support manual selection and system preference.
- Persist the selected preference.
- Prevent incorrect-theme flash during startup.
- Main titles use Title Case.
- UI must follow Figma; do not invent significant visual decisions when a design exists.

## 6. Technical Constraints

### Frontend
- HTML5, CSS3, Vanilla JavaScript ES Modules.
- IndexedDB for local persistence.
- Service Worker and Web App Manifest for PWA behavior.
- No React, Next.js, Vue, Angular, Svelte, or large frontend framework.
- No Node.js as the application runtime.
- Small libraries require a clear technical justification and documented approval.

### Backend and infrastructure
- Cloudflare Workers for API.
- Cloudflare D1 for relational cloud data.
- Cloudflare R2 only if object/image storage is needed.
- Cloudflare Pages or Workers static assets for frontend distribution, pending architecture decision.
- Queues only if background processing requires them.

### Architecture constraints
- Frontend must not access the cloud database directly.
- Cloud communication must go through validated APIs.
- Core workflows must work offline.
- Offline changes must eventually support queued synchronization.
- Secrets and environment configuration must not be hardcoded.
- No paid dependency or service without approval.
- Source code must be modular and documented.

## 7. Requirement Ambiguities and Product Decisions Needed

The PRD does not fully specify the following. These should be resolved before the dependent architecture or implementation is finalized.

| ID | Open question | Why it matters | Proposed default for discussion |
|---|---|---|---|
| Q-001 | Is login required for the MVP, or can users start locally without an account? | Determines onboarding, identity, and local data ownership | **APPROVED:** Local-first guest use; login is required only when users opt into Cloud Backup, Multi-device Sync, or Family Sharing. |
| Q-002 | What exactly counts toward the 50 active-item Free limit? | Impacts item lifecycle and entitlement checks | Count non-archived active items; define archive behavior |
| Q-003 | Can one item have multiple expiry dates/batches in MVP? | PRD has one item expiry field but later mentions batch support | Single expiry date per item in MVP; batches later |
| Q-004 | Which units and decimal precision are supported? | Required for quantity arithmetic and stock consistency | User-defined unit label; decimal quantities; no automatic unit conversion initially |
| Q-005 | What happens when minimum stock is blank or zero? | Impacts LOW STOCK rule | Blank means monitoring disabled; zero is a valid threshold only if explicitly set |
| Q-006 | Can users delete items with transaction history? | Risks audit/history integrity | Soft-delete/archive item; retain transaction history |
| Q-007 | Which currency and locale defaults apply? | Affects price display, dates, numbers, and localization | Indonesian locale and IDR default, with formatting layer ready for localization |
| Q-008 | What is the MVP expiry reminder behavior? | Expiry appears in product vision, functional requirements, and Premium boundary | Store expiry date in MVP; advanced alerts and batch handling later |
| Q-009 | How should shopping purchase conversion behave for partial purchases? | Prevents incorrect stock increments | Convert only purchased quantity; preserve unpurchased list quantity |
| Q-010 | Is the target distribution strictly browser-installed PWA, or Google Play distribution via TWA/wrapper? | Google Play Billing and native capabilities may require a wrapper/native bridge | Browser PWA first; decide Play distribution before billing implementation |
| Q-011 | What are the data retention, export format, and privacy/deletion expectations? | Important for local backup, cloud sync, and privacy obligations | Define a versioned JSON backup contract; confirm deletion/retention policy before cloud launch |
| Q-012 | Which notification channels are required? | Browser/PWA background behavior varies by platform | In-app alerts first; web push only after permission and platform feasibility review |
| Q-013 | What is the household ownership and role permission matrix? | Roles are listed but exact permissions are absent | Define permissions before Family Sharing backend work |
| Q-014 | What is the conflict resolution policy for simultaneous edits across devices? | Needed for multi-device sync and data integrity | Defer policy to Phase 6; preserve stock movements as immutable events where feasible |
| Q-015 | What is the authoritative hosting model: Pages or Workers Static Assets? | PRD permits both alternatives | Decide in TASK-002 after reviewing repository and deployment needs |

## 8. Technical and Product Risks

| Risk | Impact | Mitigation / follow-up |
|---|---|---|
| PWA background limitations | Notifications and background sync may not behave like native Android | Validate target Android/browser behavior; keep core workflows foreground-capable |
| Offline/cloud data divergence | Lost or duplicated stock changes | Design transaction IDs, idempotency, versioning, and sync queue before cloud sync |
| Quantity and unit ambiguity | Incorrect stock calculations | Define quantity precision and unit rules before database schema |
| Expiry model ambiguity | Data model may need rework for batches | Keep MVP single-expiry model only if approved; isolate batch extension path |
| Subscription and Play Billing mismatch | Browser PWA alone may not support the desired billing integration | Decide distribution/wrapper strategy before Phase 7 |
| Privacy and household isolation | Cross-household data exposure | Enforce server-side authorization and household scoping on every cloud API |
| Scope expansion | Delayed MVP and rework | Protect MVP boundary; route advanced capabilities to later phases |
| Unspecified acceptance thresholds | Difficult to verify readiness | Add measurable acceptance criteria and test cases per task |

## 9. Dependency Map

1. TASK-001 PRD Analysis → TASK-002 Technical Architecture.
2. TASK-002 Technical Architecture → TASK-003 Database Planning.
3. TASK-002 and TASK-003 → TASK-004 Repository Setup.
4. TASK-004 → TASK-005 AI Agent Documentation Setup.
5. Phase 1 Figma design tasks should establish tokens/components/screens before corresponding UI implementation.
6. IndexedDB architecture precedes frontend inventory and transaction modules.
7. Authentication and household foundations precede cloud household data.
8. Stable data model and APIs precede offline synchronization.
9. Entitlements precede subscription purchase flows.
10. Functional modules should be tested incrementally, not only at release.

## 10. TASK-001 Acceptance Criteria

| Acceptance criterion | Result |
|---|---|
| Product vision and target users summarized | PASS |
| MVP features identified | PASS |
| Free and Premium boundaries identified | PASS |
| Technical constraints captured | PASS |
| Business rules extracted | PASS |
| Ambiguous requirements listed with impact | PASS |
| Risks and dependencies identified | PASS |
| Unresolved decisions explicitly recorded | PASS |

## 11. Recommendation and Next Steps

**Recommended next task: TASK-002 — Technical Architecture.**

TASK-002 should produce:
- Frontend module boundaries and data access flow.
- Backend/API boundaries and Cloudflare deployment model.
- Offline-first operating model and synchronization boundary.
- Local-first guest versus authenticated user lifecycle (Q-001 approved: guest-first; login only for Cloud Backup, Multi-device Sync, or Family Sharing).
- Security, configuration, and environment strategy.
- Architecture decision record for Pages vs Workers static assets.

TASK-003 should use the approved architecture and the resolved data rules to design D1 entities and local IndexedDB stores.

## 12. Task Status

**TASK-001 status: REVIEW**

The analysis deliverable is complete against the PRD text. Q-001 is resolved and approved by the product owner: users can start as guests with local data; login is required only for Cloud Backup, Multi-device Sync, or Family Sharing. Q-002 through Q-015 remain open and must be resolved or explicitly accepted as defaults before the dependent implementation decisions are locked. TASK-001 remains in REVIEW pending those remaining decisions.

No application source code, database schema, or deployment configuration was changed as part of TASK-001.
