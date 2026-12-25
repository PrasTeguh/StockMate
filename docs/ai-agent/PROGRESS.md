# StockMate — Project Progress

**Last Updated:** 2026-12-25  
**Canonical PRD:** [PRD_STOCKMATE.md](../PRD_STOCKMATE.md) v3.1

## Current Status

- **Phase:** 0 — Project Foundation
- **TASK-001 — PRD Analysis:** DONE / LOCKED (owner approved on 2026-12-25).
- **TASK-002 — Technical Architecture:** DONE / LOCKED — owner approved Better Auth + D1 and accepted the POC-confirmed password-reset recovery trade-off on 2026-12-25.
- **TASK-003 — Database Planning:** IN_PROGRESS — owner approved DB-301–DB-319; ordered migrations and D1/workerd validation are on an isolated branch; backup/restore validation and final schema acceptance remain.
- **Application implementation:** Not started.
- **Production Cloudflare resources/deployment:** Not created.

## Completed in This Checkpoint

- Locked the approved PRD v3.1 baseline and recorded the owner approval.
- Updated PRD Analysis to mark TASK-001 DONE / LOCKED.
- Started TASK-002 and created the initial technical architecture baseline in [ARCHITECTURE.md](./ARCHITECTURE.md).
- Validated Workers Static Assets routing, including selective Worker-first API paths and SPA fallback behavior.
- Reviewed Better Auth Workers/D1 integration, secure cookie and CSRF defaults, session management, email verification/reset callbacks, and the D1 password-reset transaction caveat.
- Validated D1 atomic batch and conditional `UPDATE ... RETURNING` behavior, including the important fact that a zero-row update does not roll back a batch.
- Ran five local SQLite logic checks: guarded version update, stale-version rejection, partial shopping conversion, duplicate idempotency rejection, and rollback after a constraint failure. These are not D1 integration tests.
- Selected refresh-first as the MVP real-time baseline; Durable Objects/WebSockets are deferred unless measurement shows a need.
- Documented Web Push support constraints, including iOS/iPadOS Home Screen installation requirements.
- Evaluated TWA versus a native wrapper; TWA is preferred for the later APK milestone, with signed-app/Digital Asset Links validation deferred until domain and app identity exist.
- Expanded architecture guidance for environment separation, secrets, observability, deployment, rollback, and validation boundaries.

## TASK-002 Current Status

- Architecture documentation and technical validation are complete for the proposed MVP baseline.
- Isolated Better Auth 1.7.31 + local D1/workerd POC passed: type-check, 10/10 tests, and Wrangler route smoke.
- Password-reset failure injection confirmed the D1 recovery caveat: old password remains, database sessions are revoked, and the reset token is spent.
- POC source remains isolated on branch `poc/task-002-better-auth-d1`; no POC application code or Cloudflare resource was added to `main`.
- Owner accepted the architecture and the observed password-reset recovery trade-off on 2026-12-25. TASK-002 is DONE / LOCKED; TASK-003 is unblocked.
 
## TASK-003 Current Checkpoint

- Expanded [DATABASE_PLAN.md](./DATABASE_PLAN.md) from an initial outline into a PRD-mapped logical database model.
- Added the proposed ER diagram and household-scoped entities for categories, storage locations, inventory, stock movements, shopping lists, idempotent operations, notifications, and push subscriptions.
- Documented exact-data recommendations: scaled integer quantities, decimal-string API values, IDR integer money, UUIDv7 domain IDs, UTC epoch-millisecond timestamps, and date-only expiry values.
- Specified household-aware foreign keys, soft-archive behavior, stock ledger invariants, optimistic concurrency, idempotency scope, and a migration sequence.
- Identified that the POC purchase-conversion helper is a happy-path proof, not yet the final production transaction contract: stale-version and later zero-row failure must roll back all stock/list effects. Added the required assertion/rollback design and D1 tests.
- Owner approved DB-301–DB-319 on 2026-12-25: 0–6 decimal scale per item; scaled-integer quantity; optional per-unit IDR purchase price; UUIDv7 domain IDs; UTC epoch-ms timestamps; derived shopping remainder with no reduction below purchased quantity; household/actor/operation/key idempotency; Owner/Admin/Member/Viewer role direction; archive with ledger preservation; versioned JSON restore-to-new-household default; notification dedupe; AES-GCM push-secret encryption; normalized household categories/locations.
- Created isolated branch [task-003/database-schema-draft](https://github.com/PrasTeguh/StockMate/tree/task-003/database-schema-draft) with generated Better Auth migration `0001_better_auth.sql`, StockMate domain migration `0002_stockmate_domain.sql`, schema review, local D1/workerd tests, and CI workflow. It remains unmerged pending final owner review.
- CI run [51773098765](https://github.com/PrasTeguh/StockMate/actions/runs/51773098765) passed the complete ordered Better Auth 1.7.31 + StockMate domain migrations, SQLite regression tests, strict Worker TypeScript check, and all 17 prior Vitest/workerd/unit tests. Expanded backup validation **PASS:** [GitHub Actions run 51785364961](https://github.com/PrasTeguh/StockMate/actions/runs/51785364961), with 25 tests across 6 files; includes malformed/unsupported/oversized backup input, duplicate UUIDs, cross-household rejection, and auth/push-secret exclusion.
- D1 tests verify rollback after a later zero-row shopping-line update, stale-version abort, one-winner concurrent same-version writes, integer-only quantity/IDR storage, last-active-owner protection, and monotonic purchased quantity.
- Added Worker-side exact decimal-string parsing, safe whole-IDR parsing, UUIDv7 generation, AES-256-GCM versioned envelopes, key decoding, and key rotation helpers with unit tests. Added [DB_OPERATIONS.md](https://github.com/PrasTeguh/StockMate/blob/task-003/database-schema-draft/docs/ai-agent/DB_OPERATIONS.md) with the atomic batch assertion contract, numeric/security contracts, household guardrails, and default category seed.
- Owner approved DB-314–DB-319 on 2026-12-25: account deletion/pseudonymization and last-owner safeguards; 90-day notification retention; detailed Owner/Admin/Member/Viewer permissions; verified-email invitations with 7-day expiry; manual-only versioned JSON backup; and versioned push-key rotation. Policies are documented; several application workflows remain deferred to implementation.
- Both ordered migrations exist only on the isolated TASK-003 branch. The Better Auth schema has been generated from the pinned configuration and tested locally; ordered migration execution and 17 prior D1/workerd/unit tests passed. Backup validation tests are running. No migration has been merged to main and no remote D1 resources have been created.

## Next Actions

1. Obtain final owner review of the validated physical schema and decide whether any fields/constraints need changes.
2. Complete backup/restore format and validation after confirming retained-history attribution semantics.
3. Confirm production auth configuration remains compatible with the pinned Better Auth schema; regenerate the provider migration if schema-changing options/plugins are added.
4. Obtain owner decisions on DB-314–DB-319: account/household retention, notification retention, role permissions, invitations, backup retention, and push-key rotation policy.
5. Complete backup/restore validation and final physical-schema review, then close TASK-003 only after explicit owner acceptance.
6. Resolve session expiry/rotation policy and production email provider before authentication implementation/release.
7. Keep production resource creation and deployment deferred until their implementation/deployment tasks are approved.

## Known Open Decisions

See [ARCHITECTURE.md](./ARCHITECTURE.md), Sections 14–20, and [DATABASE_PLAN.md](./DATABASE_PLAN.md), Sections 13–18. O-201 local POC is PASS and owner acceptance is complete; production email/bundle review, session policy, and physical-device Web Push remain pending. DB-301–DB-319 policies are owner-approved; backup/restore import and operational workflows remain implementation gates.

## Scope Guardrails

- No application source code, database schema, migration, or deployment configuration has been merged to main; the isolated POC source exists only on its dedicated branch.
- No Cloudflare resources have been provisioned.
- TASK-002 is a technical design and validation task, not the start of application coding.
- All product features remain free; security rate limits are not product usage caps.

 
## Isolated POC Result — 2026-12-25

- POC source/config/tests remain isolated on branch `poc/task-002-better-auth-d1`; no POC application code was merged into `main`.
- GitHub Actions run [51752108461](https://github.com/PrasTeguh/StockMate/actions/runs/51752108461) passed: TypeScript type-check, 10/10 Vitest tests, and Wrangler local API/SPA routing smoke test.
- Better Auth 1.7.31 native D1 integration passed local Workers/workerd tests for sign-up, verification, login, session read, logout/revocation, and untrusted-Origin rejection.
- D1 integration tests passed for guarded stock updates, stale/concurrent version conflict, partial purchase conversion, idempotency replay, and invalid quantity.
- Password-reset failure injection confirmed the D1 recovery trade-off: old password remains usable, existing database-backed sessions are revoked, and the reset token cannot be replayed after credential persistence fails.
- No remote D1, production Cloudflare resources, real email provider, production deployment, or APK was created.
- Detailed POC evidence is on the isolated branch in [RESULTS.md](https://github.com/PrasTeguh/StockMate/blob/poc/task-002-better-auth-d1/poc/task-002-better-auth-d1/RESULTS.md).

### TASK-002 closure
- Owner accepted Better Auth + D1 and the confirmed password-reset failure/recovery behavior on 2026-12-25.
- TASK-002 is DONE / LOCKED. Session expiry/rotation policy and production email provider remain implementation decisions; they are not retroactive blockers to the architecture lock.
- TASK-003 Database Planning is now IN_PROGRESS. See [DATABASE_PLAN.md](./DATABASE_PLAN.md).
