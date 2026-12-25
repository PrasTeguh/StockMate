# TASK-002 — Technical Architecture

**Project:** StockMate  
**Canonical PRD:** [docs/PRD_STOCKMATE.md](../PRD_STOCKMATE.md)  
**PRD Baseline:** v3.1 — TASK-001 locked 2026-12-25  
**Task Status:** DONE / LOCKED — owner accepted the architecture and Better Auth + D1 password-reset recovery trade-off on 2026-12-25  
**Phase:** 0 — Project Foundation  
**Prepared:** 2026-12-25

## 1. Purpose and Status

This document translates the locked PRD v3.1 and Q-001–Q-015 into the approved implementation architecture. The owner accepted the architecture, including Better Auth + D1 and the password-reset failure/recovery trade-off demonstrated by the isolated POC, on 2026-12-25. This architecture lock does not by itself authorize production resource creation or deployment.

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
- Configure `assets.not_found_handling = "single-page-application"` for frontend navigation fallback and bind assets as `ASSETS`.
- Configure selective `assets.run_worker_first = ["/api", "/api/*"]` (include the exact `/api` root separately because `"/api/*"` does not match `/api`) so API requests reach Worker code before asset fallback. Keep all API paths handled explicitly by Worker and return JSON 404 for unknown API routes; never delegate unknown `/api/*` paths to SPA fallback.
- Keep ordinary static assets on the asset-first path for edge delivery; avoid `run_worker_first = true` globally unless Worker-side auth/logging must wrap every asset request.
- Use same-origin frontend/API to simplify cookie sessions and avoid unnecessary CORS.
- HTTPS required in deployed environments.
- Routing configuration is validated against the current Cloudflare documentation; an actual deployed/local Wrangler route test remains part of TASK-004/runtime integration.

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
**SELECTED — OWNER APPROVED (2026-12-25):** Better Auth with its native D1 adapter. Better Auth documents native D1 support and a Cloudflare Workers setup. For the selected Worker runtime, explicitly enable `nodejs_compat` in the eventual Wrangler configuration to avoid depending on compatibility-date defaults; configure Better Auth's client-IP header to `cf-connecting-ip` so per-IP rate limiting does not collapse into a shared path bucket. Keep `BETTER_AUTH_SECRET` in Worker secrets, never in source or plaintext vars.

Important D1 caveat: D1 has no interactive transactions. Better Auth uses D1 `batch()` for supported atomic operations, but its current password-reset documentation explicitly describes weaker failure ordering on adapters without interactive transactions: reset token consumption and session revocation may occur before the password write. This does not automatically disqualify Better Auth, but it is a security/recovery trade-off that must be demonstrated and accepted in the proof-of-concept. Do not enable secondary session storage on an eventually consistent/non-atomic store such as Workers KV.

Better Auth's documented defaults include secure cookies on HTTPS, `HttpOnly`, `SameSite=Lax`, CSRF/origin checks, and database-backed sessions; documented default session expiry is 7 days with a 1-day update age. Treat these as starting defaults, not final StockMate policy. Require explicit tests for registration, login, logout/revocation, session expiry/rotation, CSRF and trusted-origin rejection, email verification, password reset, and the D1 reset failure mode. The current docs describe email verification/reset callbacks; a real email delivery provider and `waitUntil` integration still need selection and testing.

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
- Use D1 `batch()` for multi-statement changes that must commit/roll back together; D1 executes statements in order in one SQLite transaction and rejects explicit transaction-control statements.
- Do not assume a zero-row `UPDATE` aborts a batch: Cloudflare documents that it succeeds without rolling back. For single-row stock changes, prefer one guarded `UPDATE ... WHERE household_id = ? AND version = ? AND quantity >= ? RETURNING ...` statement; no returned row means stale version, insufficient quantity, or invisible/missing item and maps to a safe conflict response.
- Every retryable mutation carries an idempotency key scoped to user/household and operation; enforce uniqueness in D1.
- Shopping purchase conversion must atomically create/claim the idempotency operation, add only purchased quantity, write its stock transaction, and reduce the shopping remainder. Because zero-row conditions do not abort D1 batches, TASK-003 must design dependent statements to execute only when the guarded conversion/claim row exists (for example via `INSERT ... SELECT ... WHERE` and `EXISTS` predicates), and verify each returned/changed-row result. A duplicate key must produce a replay-safe response without repeating effects.
- Local SQLite pattern tests were run for guarded version updates, duplicate-key rejection, partial purchase conversion, and rollback on a constraint failure. These tests validate the SQL/relational logic only; they are not a Cloudflare D1 integration test and do not satisfy the D1 runtime proof requirement.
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

**SELECTED MVP BASELINE:** server-confirmed mutations, refresh after successful mutation, refresh when a page becomes visible/foregrounded, and refresh after reconnect. Use bounded polling only on active shared-data screens if user testing shows that foreground refresh alone leaves cross-device state stale; begin with a conservative 30-second interval and tune from observed UX and request volume. Stop polling while hidden/inactive. Show connection and last-updated state. Do not add Durable Objects/WebSockets to the MVP baseline: they add lifecycle, fan-out, reconnect, and cost complexity without an established need for sub-second updates. Revisit only if measured cross-device latency is unacceptable. This is a documented architecture choice, not a live-load benchmark.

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
- Use browser Push API and active Service Worker over HTTPS.
- Ask permission only after a clear user action and explanation; browser permission prompts must be gesture initiated.
- Support matrix baseline: Android Chrome and Firefox support Web Push; desktop browsers with Push API support can be included after testing. iOS/iPadOS 16.4+ supports Web Push for Home Screen web apps (not ordinary browser tabs); test installed PWA flow and permission from the installed app. Keep in-app notifications as the universal fallback. Treat this as standards/documentation validation, not a completed device QA run.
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
- CI checks and reviewed deployment steps before production; deploy to preview/staging first, run route/auth/data smoke tests, then promote the same reviewed build to production.
- Keep Worker code and static assets in the same versioned deployment unit; smoke-test `/`, a deep-link navigation, a static asset, a known API route, and an unknown `/api/*` route after deployment.
- Roll back Worker code/assets to the last known-good deployment when application smoke tests fail. Confirm the rollback remains compatible with the currently applied D1 schema before executing it.
- Database migrations use expand-and-contract: deploy backward-compatible additive schema first, then application code, backfill/verify, and only later remove obsolete schema in a separate release. Do not treat a Worker rollback as a database rollback; never edit an already-applied migration in place. If a destructive migration or data corruption occurs, stop writes and use a reviewed D1 restore/recovery procedure or a forward-fix migration.
- Keep a release record linking Worker version, migration version, and smoke-test outcome. Define rollback authority and incident communication before production.

### 12.3 Observability
- Structured logs with request ID, route, status, duration, and safe error category.
- Never log sensitive payloads/credentials.
- Monitor Worker errors, API latency/error rate, D1 query behavior, Web Push failures, migration/deployment status.
- Use Workers Logs and Traces as appropriate.
- Define alert thresholds and retention during deployment setup.

## 13. Android Distribution
- Browser PWA is first.
- APK / Google Play is later.
- **Recommended route for the later APK milestone: evaluate TWA first**, because the approved initial product is a web-first PWA and no native-only Android capability is currently required by the MVP. TWA reuses the browser-rendered web app; it requires an owned HTTPS domain and verified Digital Asset Links (`/.well-known/assetlinks.json`) tied to the Android package/signing certificate. Bubblewrap is the documented generation path.
- A minimal native wrapper remains the fallback if StockMate later requires native APIs or TWA/Play policy constraints cannot be met.
- The route comparison is complete at architecture level; an actual signed APK, Digital Asset Links verification, Play Console policy review, and push/permission test are deferred until the production domain, app identity, signing key, and release scope exist.
- Do not promise native-only capabilities through PWA.

## 14. Architecture Decision Register

| ID | Topic | Current direction | Status |
|---|---|---|---|
| ADR-001 | Hosting/runtime | One Worker + Workers Static Assets; selective `/api` Worker-first routing + SPA fallback | DOCUMENTATION-VALIDATED; runtime test pending |
| ADR-002 | API | Same-origin versioned JSON REST | RECOMMENDED |
| ADR-003 | Database | D1 source of truth | PRD-CONSTRAINED |
| ADR-004 | Authentication | Better Auth + native D1 adapter candidate; explicit D1 password-reset caveat | OPEN; runtime proof-of-concept and security acceptance pending |
| ADR-005 | Tenant boundary | Household-scoped authorization | PRD-CONSTRAINED |
| ADR-006 | Mutations | D1 batch + `UPDATE ... RETURNING` guards + idempotency/versioning | DOCUMENTATION-VALIDATED; local SQLite logic tests pass; D1 integration test in TASK-003/implementation |
| ADR-007 | Real-time | Refresh on mutation/foreground/reconnect; bounded visible-screen polling if needed; no DO/WebSockets in MVP baseline | SELECTED; monitor UX before reconsideration |
| ADR-008 | Push | Web Push + Service Worker; D1 in-app records | PRD-CONSTRAINED |
| ADR-009 | Object storage | R2 conditional | OPEN |
| ADR-010 | Async work | Queues conditional | OPEN |
| ADR-011 | Android | TWA preferred for later APK; native wrapper fallback | ARCHITECTURE DECISION; signed-device proof deferred until domain/app identity exists |
| ADR-012 | CLI | Single CLI, inspect repo first | OPEN; TASK-004 |

## 15. TASK-002 Acceptance Criteria

The TASK-002 acceptance criteria are satisfied for the architecture-planning milestone:
1. Workers + Static Assets route split is validated against Cloudflare's current routing specification and a local Wrangler route smoke test. **PASS IN LOCAL POC.**
2. Better Auth + D1 is tested in an isolated Workers + local D1 proof-of-concept. **PASS IN LOCAL POC; selected and accepted by owner.**
3. Cookie/session security and CSRF protections are reviewed; registration, email verification, login, session read, logout/revocation, and untrusted-Origin rejection tests pass. Session expiry/rotation policy remains an implementation decision. **PASS FOR POC SCOPE.**
4. D1 batch and conditional update semantics are validated against Cloudflare documentation; local D1/workerd integration tests pass for guarded updates, concurrency, partial purchase conversion, idempotency, and invalid quantities. **PASS IN LOCAL POC; remote/production D1 remains untested.**
5. MVP refresh-first transport is selected with a documented rationale; DO/WebSockets are excluded until measured need. **PASS AT ARCHITECTURE LEVEL.**
6. Web Push lifecycle and Android/iOS support constraints are validated from platform documentation; physical-device QA remains pending. **PASS AT DOCUMENTATION LEVEL.**
7. TWA is preferred over a custom wrapper for the later APK milestone, with signed-app/Digital Asset Links validation explicitly deferred until domain and app identity exist. **PASS AT ARCHITECTURE LEVEL.**
8. Environments, secrets, observability, deployment and rollback guidance are documented. **PASS AT DESIGN LEVEL.**
9. Open decisions have owner, dependency, and target task. **PASS; see Section 16.**
10. Architecture is reviewed and explicitly accepted by the owner on 2026-12-25. **PASS.**

The lock does not claim that production D1, production email delivery, production bundle/security review, or physical-device Web Push QA has been completed.

## 16. Open Decisions

| ID | Decision / validation | Owner / task |
|---|---|---|
| O-201 | Better Auth Workers/D1 compatibility, bundle, register/login/logout, CSRF, session revocation, email verification/reset, and D1 password-reset failure mode | Local POC PASS; owner accepted selected approach and reset-recovery trade-off; production email/bundle review remains pending |
| O-202 | Session lifetime, rotation, CSRF, recovery | Resolve before production authentication release; TASK-003/implementation security gate |
| O-203 | Refresh-first MVP selected; revisit polling interval or DO/WebSockets only if measured UX requires it | TASK-002 architecture choice; monitor in QA |
| O-204 | Web Push support matrix documented; physical Android/iOS/browser QA | TASK-901 / device QA |
| O-205 | TWA preferred; signed APK and Digital Asset Links proof after domain/app identity are available | Android distribution milestone |
| O-206 | Decimal quantity and money representation | TASK-003 |
| O-207 | D1 entities, constraints, indexes, migrations | TASK-003 |
| O-208 | Detailed role permission matrix | Before Family Sharing backend |
| O-209 | Backup merge/replace, retention, account/data deletion | Before production |
| O-210 | Whether image storage is required in first usable release | Product-owner scope confirmation |
| O-211 | Environment/deployment design documented; choose/install one CLI and validate repository configuration | TASK-004 |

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
- Better Auth security reference: https://better-auth.com/docs/reference/security
- Better Auth email/password and reset flow: https://better-auth.com/docs/authentication/email-password
- Cloudflare D1 conditional atomic updates: https://developers.cloudflare.com/d1/best-practices/query-d1/
- MDN Push API: https://developer.mozilla.org/en-US/docs/Web/API/Push_API
- Apple Web Push for web apps: https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers
- Chrome Trusted Web Activity overview: https://developer.chrome.com/docs/android/trusted-web-activity
- MDN Service Worker guide: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers

## 18. Validation Checkpoint — 2026-12-25

### Findings incorporated
- **Workers Static Assets:** Cloudflare documents asset-first default routing, SPA fallback via `not_found_handling = "single-page-application"`, and selective Worker-first routing via `run_worker_first`. The API root and nested API routes must be explicitly covered; unknown API routes must return JSON 404 rather than SPA HTML.
- **Better Auth + Workers:** Cloudflare-specific setup documents Node.js compatibility, Worker secrets, `CF-Connecting-IP` for IP rate limiting, and `waitUntil` for background tasks. Native D1 adapter support exists. D1 does not support interactive transactions; Better Auth's password-reset documentation identifies a weaker failure sequence for reset-token consumption/session revocation versus password persistence. This is a required POC test and acceptance item, not a hidden implementation detail.
- **CSRF/session:** Better Auth documents origin validation, Fetch Metadata checks, `SameSite=Lax`, `HttpOnly`, secure cookies on HTTPS, session expiry, and revocation. Custom routes that call `auth.api` directly do not automatically receive all `auth.handler` request checks; any custom cookie-authenticated mutation must validate trusted Origin itself.
- **D1 concurrency:** Cloudflare documents atomic `UPDATE ... WHERE ... RETURNING` for condition+write and atomic ordered `batch()` for multi-write commit/rollback. A no-match UPDATE does not itself abort a D1 batch; downstream purchase-conversion statements must be gated by the successful idempotency/claim row.
- **Web Push:** Push API requires an active Service Worker and subscription permission. Apple supports Web Push for Home Screen web apps on iOS/iPadOS 16.4+; this is not equivalent to permission from an ordinary browser tab. In-app notifications remain fallback.
- **Android:** TWA reuses browser-rendered PWA content and requires Digital Asset Links. TWA is the preferred later APK route, subject to real domain, signing, package identity, Play policy, and device verification.

### Local logic checks
A local SQLite-only test harness (not a Cloudflare D1 runtime) passed these cases:
1. Guarded quantity mutation with expected version succeeds.
2. Repeating the stale expected version returns no row and is rejected.
3. Partial purchase conversion adds only purchased quantity and leaves the remainder.
4. Duplicate idempotency key is rejected by a unique constraint.
5. A multi-write transaction rolls back when a later foreign-key constraint fails.

Observed test result: all five logic checks passed. These tests do not prove Cloudflare-specific D1 binding/runtime behavior.

### Remaining blockers at the initial checkpoint (historical; superseded by Section 19)
1. Run and record a minimal Better Auth + Workers + D1 proof-of-concept, including the D1 password-reset partial-failure behavior and all auth lifecycle tests.
2. Run D1 integration tests for guarded stock updates and shopping conversion using actual D1 `batch()`/`RETURNING` semantics.
3. Run a Worker/Static Assets route smoke test in the selected local toolchain.
4. Obtain explicit owner review/acceptance of this architecture.

No application source code, D1 schema, migration, Wrangler configuration, deployment, or Cloudflare resource was created in this validation checkpoint.
 
## 19. Isolated Better Auth + D1 POC — 2026-12-25

The proof-of-concept is isolated on branch `poc/task-002-better-auth-d1`; no application implementation or POC code was added to `main`.

### Verified execution
- [GitHub Actions run 51752108461](https://github.com/PrasTeguh/StockMate/actions/runs/51752108461) completed successfully.
- TypeScript type-check: PASS.
- Vitest: 10/10 tests PASS across auth, D1 stock mutations, and Worker routing.
- Wrangler local routing smoke: PASS. Unknown `/api/*` returns JSON 404; frontend deep links return the SPA HTML shell.
- Runtime: Better Auth 1.7.31 with Cloudflare Workers Vitest integration and local Miniflare/workerd D1 binding. No remote D1 or production Cloudflare resources were used.

### Findings
- Registration, email verification, login, session read, logout/revocation, and untrusted-Origin rejection pass in the local Workers/D1 harness.
- Guarded `UPDATE ... RETURNING`, stale-version rejection, concurrent same-version mutation, partial shopping conversion, duplicate idempotency replay, and invalid purchase quantity tests pass against local D1/workerd.
- Password-reset failure injection confirms the documented D1 recovery caveat: when credential password persistence is deliberately failed, the old password remains usable, existing database-backed sessions have already been revoked, and the reset token cannot be replayed. The user must request a fresh reset link. The expected simulated database error appears in CI logs while the test passes.
- The test-only email outbox persists reset/verification bearer URLs in local D1. It must never be used in production.

### Limits and owner decision
- This does not validate remote/production D1, production email delivery, production bundle size, rate-limit tuning, session expiry/rotation policy, or physical-device Web Push.
- Owner explicitly accepted Better Auth + D1 and the observed reset-failure recovery trade-off on 2026-12-25. The POC result is accepted as an architecture risk/behavior, not as proof of production email or remote D1 behavior.
- Detailed evidence: [POC RESULTS](https://github.com/PrasTeguh/StockMate/blob/poc/task-002-better-auth-d1/poc/task-002-better-auth-d1/RESULTS.md) on the POC branch. Source code remains isolated from `main`.


## 20. Owner Acceptance and Architecture Lock — 2026-12-25

The owner explicitly approved TASK-002 and selected Better Auth with its native Cloudflare D1 adapter, including acceptance of the password-reset failure/recovery behavior demonstrated by the isolated POC:

- If credential password persistence fails after reset-token consumption and session revocation, the old password remains usable, existing database-backed sessions are revoked, and the reset token cannot be replayed; the user must request a fresh reset link.
- This behavior is an acknowledged recovery trade-off for the selected D1-backed authentication path. It must be documented in user-facing recovery guidance and covered by regression tests.
- The local POC is evidence for the tested local Workers/workerd + D1 path only. Remote/production D1, production email delivery, production bundle/security review, and physical-device Web Push remain unverified.
- Session expiry/rotation policy and the production email provider remain open implementation decisions. They do not block the architecture lock, but must be decided and tested before production authentication is released.
- POC source remains isolated on `poc/task-002-better-auth-d1`; no POC application source was merged into `main`.

**TASK-002: DONE / LOCKED.** TASK-003 — Database Planning is unblocked. This acceptance authorizes database planning, not application implementation, production resource provisioning, or deployment.
