# StockMate — Project Progress

**Last Updated:** 2026-12-25  
**Canonical PRD:** [PRD_STOCKMATE.md](../PRD_STOCKMATE.md) v3.1

## Current Status

- **Phase:** 0 — Project Foundation
- **TASK-001 — PRD Analysis:** DONE / LOCKED (owner approved on 2026-12-25).
- **TASK-002 — Technical Architecture:** DONE / LOCKED — owner approved Better Auth + D1 and accepted the POC-confirmed password-reset recovery trade-off on 2026-12-25.
- **TASK-003 — Database Planning:** IN_PROGRESS — unblocked by explicit TASK-002 owner acceptance; initial database planning document opened.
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
 
## Next Actions

1. Continue TASK-003: define D1 entities, relationships, constraints, indexes, quantity/money representations, idempotency records, and migration strategy.
2. Resolve session expiry/rotation policy and production email provider before authentication implementation/release.
3. Define backup/restore conflict semantics, retention, account deletion, and exact household role permissions at the appropriate planning gates.
4. Keep production resource creation and deployment deferred until their implementation/deployment tasks are approved.

## Known Open Decisions

See [ARCHITECTURE.md](./ARCHITECTURE.md), Sections 14–20. O-201 local POC is PASS and owner acceptance is complete; production email/bundle review, session policy, and physical-device Web Push remain pending. Quantity precision, money representation, detailed role permissions, backup/deletion policy, image-storage scope, and final CLI selection remain assigned to their appropriate later tasks.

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
