# StockMate — Project Progress

**Last Updated:** 2026-12-25  
**Canonical PRD:** [PRD_STOCKMATE.md](../PRD_STOCKMATE.md) v3.1

## Current Status

- **Phase:** 0 — Project Foundation
- **TASK-001 — PRD Analysis:** DONE / LOCKED (owner approved on 2026-12-25).
- **TASK-002 — Technical Architecture:** IN_PROGRESS — documentation validation and isolated Better Auth + D1 POC completed; owner acceptance remains blocking.
- **TASK-003 — Database Planning:** BLOCKED until TASK-002 is reviewed and accepted.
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

## TASK-002 Work in Progress

- Architecture documentation has been materially validated and updated in [ARCHITECTURE.md](./ARCHITECTURE.md).
- Better Auth + D1 remains a candidate, not adopted: a minimal Workers + D1 runtime proof-of-concept is still required, especially for password reset/session revocation behavior under D1's lack of interactive transactions.
- D1 atomicity patterns have documentation validation and local SQLite logic tests; actual D1 binding integration tests remain outstanding.
- Workers Static Assets route behavior is documented against current Cloudflare docs; a local Wrangler route smoke test remains outstanding.
- Architecture owner review/acceptance remains outstanding; TASK-003 stays blocked.

## Next Actions

1. Build and run the minimal Better Auth + Workers + D1 proof-of-concept; test registration, login, logout/revocation, session expiry, CSRF/origin rejection, email verification/reset, and D1 password-reset failure behavior.
2. Run actual D1 integration tests for guarded stock mutation and idempotent partial shopping conversion.
3. Run Worker + Static Assets route smoke tests in the chosen local toolchain.
4. Review and accept the architecture with the owner.
5. Only after acceptance, unblock TASK-003 Database Planning.

## Known Open Decisions

See [ARCHITECTURE.md](./ARCHITECTURE.md), Sections 14–18. O-201 (Better Auth runtime proof-of-concept) is the current blocker. Quantity precision, money representation, detailed role permissions, backup/deletion policy, image-storage scope, and final CLI selection remain assigned to their appropriate later tasks.

## Scope Guardrails

- No source code, database schema, migration, or deployment configuration has been implemented in this checkpoint.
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

### Remaining before TASK-002 closes
1. Owner explicitly reviews and accepts or rejects the architecture, especially the confirmed password-reset failure/recovery behavior.
2. Confirm session expiry/rotation policy and production email provider.
3. If accepted, unblock TASK-003 Database Planning. Otherwise revise the auth architecture first.
