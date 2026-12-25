# TASK-001 — PRD Analysis

**Project:** StockMate  
**Canonical PRD Source:** [`docs/PRD_STOCKMATE.md`](../PRD_STOCKMATE.md)  
**PRD Version:** 3.1 — Revised  
**PRD Status:** Approved product requirements baseline; TASK-001 lock remains pending explicit owner confirmation  
**Task Status:** DONE / LOCKED — owner explicitly approved TASK-001 lock on 2026-12-25  
**Phase:** 0 — Project Foundation  
**Prepared:** 2026-12-25

## 1. Executive Summary

StockMate is a mobile-first household inventory management application. The initial distribution is a browser-installable PWA, followed by Android APK packaging for Google Play. Users must register or log in before accessing application data. Inventory, transactions, and shopping-list data are online and server-authoritative; the Service Worker may cache only the app shell and static assets.

All product features are available free of charge, without feature tiers or product usage limits. Subscriptions, paywalls, paid entitlements, and Google Play Billing are outside the current scope.

The recommended technical direction is HTML5, CSS3, Vanilla JavaScript ES Modules, Cloudflare Workers with Workers Static Assets, and Cloudflare D1. Cloudflare R2 and Queues are conditional services, used only when justified. The Cloudflare deployment, routing, and service choices remain subject to validation in TASK-002; Q-015 records a recommended direction, not a completed architecture approval. The PRD v3.1 is the canonical source for product requirements; this analysis translates it into implementation scope, dependencies, risks, and decisions for subsequent tasks.

## 2. Product Requirements

### 2.1 Target users
- Individuals and couples.
- Families and household managers.
- Apartment, boarding-house, and rental residents.
- Future secondary segments: small office pantries, communities, and small organizations.

### 2.2 Core user outcomes
1. Record household items and quantities.
2. Understand stock levels and identify replenishment needs.
3. Record stock movements and preserve transaction history.
4. Create shopping lists manually or from stock alerts.
5. Track expiry dates and receive reminders.
6. Review consumption and replenishment information as those modules are delivered.
7. Export and restore data through versioned JSON.

### 2.3 Product principles
- Mandatory authentication; no Guest Mode.
- Online First; no offline inventory, transaction, or shopping-list data access/mutation.
- Mobile First, lightweight, privacy-focused, modular, and maintainable.
- All features free; no feature tiers or product usage limits.
- Service Worker cache is limited to app-shell/static assets.

## 3. Delivery Scope and Sequencing

### 3.1 Foundational / first usable release
- Installable browser-based PWA, manifest, Service Worker, app-shell/static asset caching.
- Registration, login, logout, and authenticated API access.
- Online inventory CRUD, search/filter/sort, item detail, and archive/soft-delete.
- Stock In, Stock Out, Adjustment, and retained transaction history.
- Stock status monitoring with the approved minimum-stock rules.
- Shopping lists, purchase confirmation, partial purchase handling, and idempotent conversion to Stock In.
- Dashboard summaries and alerts.
- One expiry date per item and expiry visibility/reminders.
- In-app notifications and Web Push lifecycle.
- Versioned JSON backup/export and validated restore.
- Light/Dark theme and responsive mobile-first UX.

### 3.2 Later delivery / deferred capabilities
- Multi-batch expiry management.
- Consumption analytics and smart replenishment enhancements.
- Family Sharing implementation beyond the initial household foundation; exact role permission matrix must be approved before its backend implementation.
- Barcode lookup integrations.
- Native-only Android capabilities such as widgets, if later required.
- Additional product improvements based on feedback.

All later capabilities remain free. “Deferred” means sequenced later, not gated behind a paid tier.

### 3.3 Roadmap sequencing clarification
The PRD organizes frontend foundation and UI modules before backend foundation/modules. The PRD now explicitly clarifies that this is a presentation/UI development sequence, not a requirement to complete production online integration before backend dependencies exist. This is workable for design and presentation-layer progress, but online feature integration must respect dependencies:
1. TASK-002 defines the architecture and API/data-flow contracts.
2. TASK-003 defines the D1 data model and migration plan.
3. Backend authentication, API foundation, and persistence must be available before end-to-end online feature integration.
4. Frontend UI may be built against documented API contracts or controlled mocks while backend work is underway; mocks are not a production data source.
5. Complete end-to-end integration and concurrency tests only after the relevant backend APIs exist.

This sequencing clarification does not change product scope; it prevents the roadmap from being interpreted as requiring online frontend features before their backend dependencies exist.

## 4. Approved Business Rules

### 4.1 Inventory and stock
- Each item has one expiry date in the MVP; multi-batch expiry is deferred.
- Unit labels are user-defined; decimal quantities are supported.
- No automatic unit conversion initially.
- Blank/unset Minimum Stock disables minimum-stock monitoring.
- Explicit Minimum Stock = 0 is valid.
- Quantity = 0 means OUT OF STOCK regardless of Minimum Stock configuration.
- If Quantity > 0 and Minimum Stock is blank, do not show LOW STOCK.
- If Minimum Stock is set and Quantity > 0 and Quantity <= Minimum Stock, status is LOW STOCK.
- If Minimum Stock is set and Quantity > Minimum Stock, status is NORMAL.
- Deleting an item means soft-delete/archive; transaction history is retained.

### 4.2 Stock transactions and shopping
- Every stock change creates a transaction record.
- Shopping purchase conversion adds only the quantity actually purchased.
- Any unpurchased remainder stays on the shopping list.
- Conversion must be idempotent; retries must not duplicate stock additions or transactions.

### 4.3 Locale and notifications
- Default locale: `id-ID`; default currency: IDR.
- Date, number, and currency formatting must use a localization layer.
- In-app notifications and Web Push are current development scope.
- Web Push must handle permission, subscription, unsubscribe, invalid subscriptions, and target-platform support.
- Web Push denial/failure must not break in-app notifications.

## 5. Technical Direction and Constraints

### Frontend
- HTML5, CSS3, Vanilla JavaScript ES Modules.
- Service Worker and Web App Manifest.
- No React, Next.js, Vue, Angular, Svelte, large frontend framework, or Node.js application runtime.
- Small libraries require technical justification and documented approval.

### Backend and infrastructure
- Cloudflare Workers for API and server-side logic.
- Cloudflare Workers Static Assets for PWA distribution.
- Cloudflare D1 as the authoritative application database.
- Cloudflare R2 only if image/object storage is required; TASK-505 Image Storage is conditional and must be activated only if image upload/storage is confirmed for the MVP.
- Cloudflare Queues only if background processing requires them.

### Architecture constraints
- Frontend never accesses D1 directly; all cloud communication uses validated APIs.
- Authenticated and authorized server-side access is required for application data.
- No offline CRUD, offline transaction queue, or IndexedDB application-data source of truth.
- Service Worker may cache app shell/static assets only.
- Server-authoritative writes, atomic database operations, idempotency, and concurrency/version controls are required.
- Real-time refresh alone does not guarantee conflict-free writes; backend controls and concurrency tests remain mandatory.
- API rate limiting is a security/operational safeguard and must not become a product usage quota, feature restriction, or paid-tier gate.
- Household/role authorization and data isolation must be enforced server-side.
- Android APK packaging route (TWA or another wrapper) is to be evaluated in TASK-002; PWA remains the initial distribution.

## 6. Owner Decisions Q-001–Q-015

| ID | Decision | Status |
|---|---|---|
| Q-001 | Mandatory login; no Guest Mode. | APPROVED |
| Q-002 | All features free without feature or usage limits; no Free/Premium split, subscription, or billing in current scope. | APPROVED |
| Q-003 | One expiry date per item in MVP; multi-batch later. | APPROVED |
| Q-004 | User-defined unit labels, decimal quantities, no automatic unit conversion initially. | APPROVED |
| Q-005 | Blank Minimum Stock disables monitoring; explicitly set zero is valid. | APPROVED |
| Q-006 | Soft-delete/archive items; retain transaction history. | APPROVED |
| Q-007 | `id-ID` and IDR defaults; localization-ready formatting. | APPROVED |
| Q-008 | Expiry visibility and reminders are current scope; advanced batch handling later. | APPROVED |
| Q-009 | Partial purchase adds only purchased quantity; remainder stays on list; conversion is idempotent. | APPROVED |
| Q-010 | Browser PWA first, then Android APK for Google Play; packaging route validated in TASK-002. | APPROVED DIRECTION |
| Q-011 | Online-only application data; versioned JSON backup/export; define retention and deletion policy before production. | APPROVED DIRECTION |
| Q-012 | In-app notifications and Web Push are current scope; test lifecycle and platform support. | APPROVED |
| Q-013 | Owner, Admin, Member, Viewer roles accepted directionally; detailed permission matrix before Family Sharing backend. | APPROVED DIRECTION |
| Q-014 | UX should not expose data conflicts; backend must enforce atomicity, idempotency, concurrency/version controls, and tests. | APPROVED EXPECTATION |
| Q-015 | Cloudflare Workers + Workers Static Assets recommended, with API logic in Workers; validate deployment/routing in TASK-002. | RECOMMENDED DIRECTION |

## 7. Open Technical Decisions for TASK-002 / TASK-003

These are implementation details intentionally not fully specified by the product decisions:
1. Android APK packaging method and Google Play release constraints.
2. Authentication/session approach and account lifecycle.
3. Real-time update mechanism and reconnect/stale-state behavior.
4. Exact concurrency strategy, version fields, transaction boundaries, and idempotency-key scope.
5. D1 schema, household ownership model, and migration strategy.
6. Exact permission matrix for Owner, Admin, Member, and Viewer before Family Sharing backend work.
7. Backup retention, account deletion, and associated data-deletion policy before production.
8. Cloudflare routing, environment separation, secrets, deployment, and observability details.

## 8. Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Network loss | Application data cannot be read or changed while offline. | Clear connection/error states; app shell only may load from cache; safe retry after reconnect. |
| Concurrent stock mutations | Lost updates or duplicate transactions. | Server-authoritative atomic writes, idempotency, versioning/optimistic concurrency, and integration tests. |
| PWA/Web Push platform variation | Push delivery or background behavior differs by browser/platform. | Validate target Android/browser combinations; keep in-app notifications available. |
| Undefined role permissions | Incorrect household access or rework. | Approve permission matrix before Family Sharing backend. |
| Undefined backup/deletion policy | Privacy, retention, and restore ambiguity. | Decide retention and account/data deletion rules before production. |
| Android packaging uncertainty | Google Play distribution may require a wrapper and additional validation. | Evaluate TWA/wrapper options and platform requirements in TASK-002. |
| Scope expansion | MVP delay and architectural rework. | Preserve the approved delivery sequence; deferred features remain free but are not MVP blockers. |

## 9. Dependencies

1. TASK-001 PRD Analysis → TASK-002 Technical Architecture.
2. TASK-002 → TASK-003 Database Planning and API/data-flow contracts.
3. TASK-002 and TASK-003 → TASK-004 repository and environment setup decisions.
4. Authentication and server-side authorization precede access to application data.
5. D1 schema and API contracts precede end-to-end online feature integration.
6. UI/design work may proceed independently where it does not assume unavailable backend behavior.
7. Stable transaction/data model precedes robust real-time refresh and concurrency validation.
8. Role permission matrix precedes Family Sharing backend implementation.
9. Backup retention/deletion policy must be resolved before production release.
10. All features remain free; subscription and billing flows are out of scope.

## 10. TASK-001 Acceptance Criteria

| Acceptance criterion | Result |
|---|---|
| Product vision and target users summarized from PRD v3.1 | PASS |
| Delivery scope and deferred capabilities identified | PASS |
| Q-001–Q-015 captured without changing owner decisions | PASS |
| Business rules and technical constraints documented | PASS |
| Stale Offline First, Guest, Freemium, and local-data assumptions removed from this analysis | PASS |
| Risks, dependencies, and follow-up decisions identified | PASS |
| Canonical PRD and analysis synchronized in GitHub | PASS |

## 11. Recommendation and Next Steps

**Current task: TASK-003 — Database Planning (IN_PROGRESS).** TASK-001 is DONE / LOCKED and TASK-002 was explicitly accepted and locked by the owner on 2026-12-25.

TASK-002 should produce:
- Frontend module boundaries and authenticated API data flow.
- Cloudflare Workers + Workers Static Assets deployment architecture.
- Authentication/session and authorization approach.
- D1 interaction boundaries and operational environment strategy.
- Real-time refresh and server-authoritative concurrency strategy.
- Web Push lifecycle and fallback behavior.
- Android APK packaging decision and validation plan.
- Security, secrets, observability, and deployment strategy.

TASK-003 should then define D1 entities, relationships, constraints, indexes, and migrations based on the approved architecture.

## 12. Task Status

**TASK-001 status: DONE / LOCKED — owner approved the lock on 2026-12-25.**

The PRD v3.1 is the approved product-requirements baseline. Q-001–Q-015 are captured and aligned. TASK-002 — Technical Architecture is now IN_PROGRESS. This lock confirms the requirements-analysis milestone; it does not freeze future owner-approved PRD revisions.

The analysis now uses PRD STOCKMATE v3.1 as its canonical product source. Q-001–Q-015 are reflected above. No application source code, database schema, or deployment configuration was changed as part of TASK-001.

TASK-002 — Technical Architecture is DONE / LOCKED. The owner approved Better Auth with its native Cloudflare D1 adapter and explicitly accepted the password-reset failure/recovery trade-off demonstrated by the isolated POC. The approved architecture is documented in [ARCHITECTURE.md](./ARCHITECTURE.md). TASK-003 — Database Planning is now IN_PROGRESS; its working baseline is [DATABASE_PLAN.md](./DATABASE_PLAN.md). Session expiry/rotation policy and the production email provider remain implementation decisions to resolve before production authentication release.