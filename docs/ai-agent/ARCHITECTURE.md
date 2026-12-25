# TASK-002 — Technical Architecture

**Project:** StockMate  
**Canonical PRD:** [docs/PRD_STOCKMATE.md](../PRD_STOCKMATE.md)  
**PRD Baseline:** v3.1 — TASK-001 locked 2026-12-25  
**Task Status:** IN_PROGRESS — baseline drafted; selected items require proof-of-concept or owner decision  
**Phase:** 0 — Project Foundation  
**Prepared:** 2026-12-25

## 1. Purpose and Status

This document translates the locked PRD v3.1 and Q-001–Q-015 into a proposed implementation architecture. It is the working design for TASK-002, not authorization to begin application implementation or deployment.

- **PRD-CONSTRAINED:** required by the approved PRD.
- **RECOMMENDED:** proposed direction, subject to the listed validation.
- **OPEN:** requires a technical proof-of-concept, owner decision, or TASK-003 database design.

No application source code, production Cloudflare resource, database schema, or deployment configuration is created by this architecture draft.

## 2. Goals and Constraints

1. Browser-installable mobile-first PWA first; Android APK / Google Play later.
2. Mandatory registration/login before application data access; no Guest Mode.
3. Inventory, transactions, and shopping data remain online and server-authoritative.
4. Household-scoped authorization and future role support.
5. Prevent lost updates, duplicate stock movements, and duplicate shopping conversions.
6. In-app notifications and Web Push.
7. All product features free, without product-level feature or usage caps.
8. HTML, CSS, Vanilla JavaScript ES Modules for frontend.
9. No offline application-data access, offline CRUD, or offline write queue. Service Worker caches app shell/static assets only.
10. D1 remains the source of truth. R2 and Queues remain conditional.

## 3. High-Level Architecture

**RECOMMENDED:** One Cloudflare Worker application serves the static PWA and JSON API. Workers Static Assets serves frontend files; Worker code handles /api/*.

~~~text
Browser / Installed PWA
  |-- HTML / CSS / Vanilla JS / static assets
  |      +-- Service Worker: app-shell/static-assets cache only
  |
  |-- HTTPS JSON API (/api/v1/*)
         +-- Cloudflare Worker
                |-- Authentication / session validation
                |-- Request validation and household authorization
                |-- Domain modules: household, inventory, transactions,
                |   shopping, backup, notifications
                |-- Cloudflare D1: authoritative relational data
                |-- Durable Objects: optional real-time fan-out only
                |-- R2: conditional image/object storage
                +-- Queues: conditional asynchronous jobs

Web Push Service -> Service Worker push event -> system notification
~~~

The Worker is the only trusted application boundary. The browser never connects directly to D1, R2, or internal Cloudflare bindings.

## 4. Frontend and PWA

### 4.1 Technology and logical modules
- HTML5, CSS3, Vanilla JavaScript ES Modules, Web App Manifest, Service Worker.
- No React, Vue, Angular, Svelte, Next.js, or large frontend framework.
- Suggested logical modules: core/bootstrap, routing, api client, auth, transient UI state, components, pages, domain-facing services, localization utilities, CSS tokens/themes.
- These are logical boundaries; TASK-004 may adapt physical repository structure.

### 4.2 Static asset routing
- Workers Static Assets serves static files.
- Route /api/* to Worker code before static fallback.
- SPA fallback applies only to frontend navigation; API paths must never return index.html.
- Prefer same-origin frontend and API to simplify cookie sessions and reduce CORS exposure.
- HTTPS required in deployed environments.

### 4.3 Service Worker policy
- Cache versioned app-shell files and static assets only.
- Never cache authenticated API responses, inventory, transactions, shopping lists, household data, or backup payloads.
- Do not queue writes or replay mutations after reconnect.
- Offline state must be explicit; cached shell may open, but protected data screens must not display stale local records.
- Version and clean obsolete caches safely.

## 5. Backend and API

### 5.1 Runtime
**RECOMMENDED:** Cloudflare Workers with native Fetch APIs and a modular-monolith backend for MVP. Avoid splitting into services prematurely. A small router may be used if it materially improves route composition; any dependency must be checked for Workers compatibility and bundle impact.

Suggested modules: auth, households, inventory, transactions, shopping, backup, notifications, shared validation/errors/authorization/observability.

### 5.2 API conventions
- Versioned same-origin JSON API under /api/v1.
- Validate every request at the Worker boundary; never rely on client validation.
- Parameterized SQL only.
- Every household resource lookup and mutation must validate membership/permission server-side.
- Consistent error envelope and request/correlation ID.
- Use 401 unauthenticated, 403 unauthorized, 404 missing/not visible, 409 version/idempotency conflict, 422 invalid input, 429 security rate limit.
- Never expose stack traces, SQL, secrets, or sensitive account details.

### 5.3 Provisional API surface
- POST /api/v1/auth/* — delegated to chosen authentication implementation.
- GET /api/v1/me — current user/session.
- GET|POST /api/v1/households — list/create household.
- GET|POST /api/v1/households/:householdId/items — list/create inventory items.
- GET|PATCH|DELETE /api/v1/households/:householdId/items/:itemId — read/update/archive.
- POST /api/v1/households/:householdId/stock-movements — stock mutation.
- GET /api/v1/households/:householdId/transactions — transaction history.
- GET|POST /api/v1/households/:householdId/shopping-lists — shopping lists.
- POST /api/v1/households/:householdId/shopping-lists/:listId/purchases — partial/full purchase conversion.
- GET /api/v1/households/:householdId/notifications — in-app notifications.
- POST|DELETE /api/v1/push-subscriptions — Web Push lifecycle.
- POST /api/v1/households/:householdId/backups and /restores — versioned JSON operations.

Exact schemas, filters, pagination, and payloads are deferred to domain design and TASK-003.

## 6. Authentication and Sessions

### 6.1 Requirements
- Registration/login required; no guest application-data mode.
- Validate session on every protected request.
- Passwords must never be stored or logged in plaintext.
- Prefer HttpOnly, Secure cookies with an appropriate SameSite policy.
- Logout revokes the active session; define expiry, rotation, and revocation.
- Enforce household authorization server-side on every protected resource.
- Cookie-authenticated mutations require a reviewed CSRF strategy.

### 6.2 Candidate
**RECOMMENDED CANDIDATE:** Better Auth with its native D1 adapter, subject to a minimal Workers + D1 proof-of-concept before adoption. The current Better Auth Cloudflare guide documents Workers configuration and Node.js compatibility; Better Auth documents native D1 support. Validate exact package version, runtime compatibility, bundle size, migration behavior, session security, and email flows.

If the proof-of-concept fails, select a maintained Workers-compatible authentication library or design a custom session layer only after security review. Do not invent password hashing, token, reset, or verification cryptography.

Cloudflare Access is not proposed as consumer account authentication; it is not a substitute for StockMate's user-account system.

### 6.3 Open decisions
- Email verification at registration or later.
- Password reset/account recovery email provider.
- Session lifetime, idle timeout, rotation, and concurrent-session policy.
- CSRF mechanism and cookie settings.
- Abuse protection for registration/login/reset.
- Account deletion and recovery lifecycle.
- Social login is not currently required by PRD.

## 7. D1 and Data Architecture

### 7.1 Database
**PRD-CONSTRAINED:** Cloudflare D1 is the authoritative relational database. Start with one logical D1 database for MVP unless measured scale/isolation requirements justify a documented change.

### 7.2 Household isolation
- Household is the ownership boundary for shared inventory data.
- Household-owned rows carry household_id directly or through a constrained parent relation.
- Every query/mutation scopes resource ID and authorized household membership.
- Never trust household_id from the browser without membership validation.
- Enforce relationships with foreign keys and uniqueness constraints.
- Owner/Admin/Member/Viewer are accepted role directions; exact permission matrix remains open until Family Sharing backend work.

### 7.3 Atomicity, concurrency, idempotency
- All writes pass through Worker domain services.
- Use D1 prepared statements and parameter binding.
- Use D1 batch() for multi-statement changes that must commit/rollback together.
- Use guarded conditional updates with expected version/revision for contested stock changes; verify affected-row results.
- Return 409 for stale-version mutation and require refresh/reconciliation.
- Every retryable mutation carries an idempotency key scoped to user/household and operation; enforce uniqueness in D1.
- Shopping purchase conversion atomically updates only purchased quantity, creates corresponding transaction records, and retains unpurchased remainder.
- Soft-delete/archive items; preserve transaction history.
- Real-time refresh is not a concurrency-control mechanism.

D1 batch executes ordered prepared statements in one SQLite transaction. Worker binding code must use supported D1 atomic patterns rather than issuing arbitrary BEGIN/COMMIT statements. Validate the final guarded stock and purchase-conversion SQL in TASK-003.

### 7.4 Read consistency
- Use primary-consistent reads for mutation confirmation and immediate read-after-write flows.
- Do not enable read replication until there is a measured need and a read-consistency plan.
- If read replicas are enabled later, use D1 Sessions API/bookmarks for sequential consistency.
- Do not serve critical stock status from a potentially stale read path.

### 7.5 TASK-003 schema decisions
- ID/key strategy.
- Exact decimal quantity representation and precision; avoid binary floating-point arithmetic for stock accounting.
- Exact money representation.
- Date-only expiry and UTC timestamp representation.
- Idempotency constraints and transaction ledger.
- Household/user membership relations and indexes.
- Archive semantics.
- Backup schema/version and restore conflict policy.

### 7.6 Migrations
- Versioned SQL migration files under migrations/.
- Apply through the selected Cloudflare CLI and controlled environments.
- Review migrations before production; never edit an already-applied migration in place.
- TASK-003 owns detailed schema and migration plan.

## 8. Real-Time Refresh

The PRD requires online cross-device refresh; the transport is not a second source of truth. D1 remains authoritative.

**RECOMMENDED BASELINE:** server-confirmed mutations, refresh after mutation, refresh on foreground/visibility return, refresh on reconnect, and bounded polling while relevant screens are active if needed. Show connection/last-updated state.

**OPTIONAL CHANNEL:** Evaluate Durable Objects with hibernatable WebSockets as a household-scoped invalidation/fan-out channel:
- Subscribe only after authentication and household authorization.
- Publish invalidation only after successful D1 commit.
- Socket payload is a hint; clients refetch authoritative API data.
- Reconnect with backoff/jitter and always refetch after reconnect.
- DO does not replace D1 transaction or authorization logic.
- Test dropped, delayed, duplicated events and deploy interruptions.

Do not introduce Durable Objects until a prototype demonstrates a material UX benefit over refresh/polling. Decide polling-only versus WebSockets after measuring complexity, expected concurrent household sessions, and cost.

## 9. Notifications and Web Push

### 9.1 In-app
- Persist notification records in D1, scoped to user/household.
- Support read/unread and settings.
- Trigger from domain events such as low stock and expiry.
- In-app notifications remain usable if Web Push is denied or unsupported.

### 9.2 Web Push
- Use browser Push API and active Service Worker.
- Ask permission after a clear user action and explanation.
- Associate each subscription with authenticated user/device.
- Treat endpoint and encryption keys as credentials; never log or expose them.
- Support subscribe, unsubscribe, invalid/expired endpoint cleanup, and multiple devices.
- Push failure must not roll back committed inventory writes or break in-app notifications.
- Validate supported Android/browser combinations; test desktop/iOS separately if included in release target.

### 9.3 Delivery processing
- Initial approach: deliver after persisting in-app notification.
- Use short post-response work only after confirming runtime and retry behavior.
- Add Queues only if delivery volume, retry guarantees, or decoupling justify durable asynchronous processing.
- Make delivery idempotent/tolerant of duplicate attempts and track failures.

## 10. Image Storage and Backups

### 10.1 Images
- R2 remains conditional; image upload is not a mandatory backend dependency until MVP scope is confirmed.
- If activated, store bytes in a private R2 bucket and ownership/metadata in D1.
- Serve through authenticated Worker authorization or short-lived signed access after evaluating supported patterns.
- Validate MIME type, file size, decoded content, and ownership. Do not trust filename/content type.
- Public bucket delivery is not the default for private household inventory images.

### 10.2 JSON backup/restore
- Generate versioned JSON from server-authorized household data.
- Include schema version, export timestamp, and required metadata.
- Validate size, schema, references, ownership, and constraints before restore.
- Define merge vs replace semantics and duplicate handling before implementation.
- No browser offline storage for backup payloads.
- R2 backup-object storage is not required unless size/retention requirements justify it.

## 11. Security and Privacy
- HTTPS only; prefer same-origin API.
- Authentication and household authorization on every protected route.
- Parameterized SQL, strict validation, and safe response shaping.
- CSRF protection for cookie-authenticated mutations.
- Secure cookie flags and session revocation.
- Rate limits for login, registration, reset, and abuse-sensitive routes are security controls, not product usage caps.
- Store secrets as Worker secrets/bindings; never commit them.
- Never log passwords, session cookies, push endpoints/keys, backup contents, or sensitive personal data.
- Restrict CORS to approved origins only if cross-origin access becomes necessary.
- Request size limits and file validation for upload/restore.
- Decide data retention, account deletion, and backup deletion before production.
- Least-privilege Cloudflare account access and separate environment resources.

## 12. Environments, Deployment, Observability

### 12.1 Environments
**RECOMMENDED:** local development, preview/staging, production.
- Separate D1 databases and R2 buckets per environment.
- Separate secrets per environment.
- Never use production user data in local development/tests.
- Preview must not mutate production data.
- Exact account/domain/routing configuration remains open.

### 12.2 Deployment
- Workers + Workers Static Assets for new PWA/API.
- Explicit build output and static asset routing.
- Use one CLI consistently; do not introduce both cf and Wrangler without a documented reason.
- Repository inspection found no checked-in Wrangler config or README at this TASK-002 start; CLI selection must be reconfirmed when TASK-004 inspects repository setup.
- CI checks and reviewed deployment steps before production.
- Plan backward-compatible migrations separately from Worker rollback.

### 12.3 Observability
- Structured logs with request ID, route, status, duration, and safe error category.
- Never log sensitive payloads/credentials.
- Monitor Worker errors, API latency/error rate, D1 query behavior, Web Push failures, migration/deployment status.
- Use Workers Logs and Traces as appropriate.
- Define alert thresholds and retention during deployment setup.

## 13. Android Distribution
- Browser PWA is first.
- APK / Google Play is later.
- Evaluate Trusted Web Activity (TWA) versus minimal native wrapper.
- Compare signing, Digital Asset Links, navigation scope, app-shell cache behavior, push/permission behavior, store policy, and maintenance cost.
- Do not promise native-only capabilities through PWA.
- Final packaging route remains OPEN until tested with actual domain and release requirements.

## 14. Architecture Decision Register

| ID | Topic | Current direction | Status |
|---|---|---|---|
| ADR-001 | Hosting/runtime | One Worker + Workers Static Assets | RECOMMENDED; validate routing |
| ADR-002 | API | Same-origin versioned JSON REST | RECOMMENDED |
| ADR-003 | Database | D1 source of truth | PRD-CONSTRAINED |
| ADR-004 | Authentication | Better Auth + native D1 adapter candidate | OPEN; proof-of-concept/security review |
| ADR-005 | Tenant boundary | Household-scoped authorization | PRD-CONSTRAINED |
| ADR-006 | Mutations | D1 batch + guarded update + idempotency/versioning | PRD-CONSTRAINED; SQL validation in TASK-003 |
| ADR-007 | Real-time | Foreground refresh/polling; optional DO WebSockets | OPEN; prototype/measure |
| ADR-008 | Push | Web Push + Service Worker; D1 in-app records | PRD-CONSTRAINED |
| ADR-009 | Object storage | R2 conditional | OPEN |
| ADR-010 | Async work | Queues conditional | OPEN |
| ADR-011 | Android | TWA vs wrapper | OPEN; proof-of-concept |
| ADR-012 | CLI | Single CLI, inspect repo first | OPEN; TASK-004 |

## 15. TASK-002 Acceptance Criteria

TASK-002 is not DONE until:
1. Workers + Static Assets routing is validated with API/static route split.
2. Authentication candidate is tested in minimal Workers + D1 proof-of-concept or replaced with documented alternative.
3. Cookie/session security, CSRF, register/login/logout, and revocation are reviewed.
4. Guarded stock mutation and idempotent purchase-conversion patterns are demonstrated against D1 batch semantics.
5. Real-time transport is selected based on prototype or documented rationale.
6. Web Push lifecycle and target-browser support are validated.
7. TWA/wrapper route is evaluated or explicitly deferred with reason.
8. Environments, secrets, observability, deployment, and rollback are documented.
9. Open decisions have owner, dependency, and target task.
10. Architecture is reviewed and explicitly accepted before TASK-003 is unblocked.

## 16. Open Decisions

| ID | Decision / validation | Owner / task |
|---|---|---|
| O-201 | Better Auth Workers/D1 compatibility, bundle, email verification/reset | TASK-002 proof-of-concept |
| O-202 | Session lifetime, rotation, CSRF, recovery | TASK-002 + owner confirmation |
| O-203 | Polling/foreground refresh vs Durable Object WebSockets | TASK-002 prototype |
| O-204 | Web Push browser/platform support matrix | TASK-002 validation |
| O-205 | TWA vs wrapper packaging route | TASK-002 prototype |
| O-206 | Decimal quantity and money representation | TASK-003 |
| O-207 | D1 entities, constraints, indexes, migrations | TASK-003 |
| O-208 | Detailed role permission matrix | Before Family Sharing backend |
| O-209 | Backup merge/replace, retention, account/data deletion | Before production |
| O-210 | Whether image storage is required in first usable release | Product-owner scope confirmation |
| O-211 | Environment and CLI selection | TASK-004 / deployment setup |

## 17. References
- Cloudflare Workers Static Assets: https://developers.cloudflare.com/workers/static-assets/
- Cloudflare SPA routing: https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/
- D1 Worker API and atomic batch: https://developers.cloudflare.com/d1/worker-api/d1-database/
- D1 migrations: https://developers.cloudflare.com/d1/reference/migrations/
- D1 foreign keys: https://developers.cloudflare.com/d1/sql-api/foreign-keys/
- D1 read replication and Sessions API: https://developers.cloudflare.com/d1/best-practices/read-replication/
- Durable Objects WebSockets: https://developers.cloudflare.com/durable-objects/best-practices/websockets/
- Workers secrets: https://developers.cloudflare.com/workers/configuration/secrets/
- Workers Logs: https://developers.cloudflare.com/workers/observability/logs/workers-logs/
- Better Auth Cloudflare guide: https://better-auth.com/docs/guides/cloudflare
- Better Auth D1 support: https://better-auth.com/blog/1-5
- MDN Push API: https://developer.mozilla.org/en-US/docs/Web/API/Push_API
- MDN Service Worker guide: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
