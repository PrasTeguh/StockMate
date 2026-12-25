# StockMate — Project Progress

**Last Updated:** 2026-12-26  
**Canonical PRD:** [PRD_STOCKMATE.md](../PRD_STOCKMATE.md) v3.1

## Current Status

- **Phase:** 0 — Project Foundation
- **TASK-001 — PRD Analysis:** DONE / LOCKED (owner approved on 2026-12-25).
- **TASK-002 — Technical Architecture:** DONE / LOCKED — owner approved Better Auth + D1 and accepted the POC-confirmed password-reset recovery trade-off on 2026-12-25.
- **TASK-003 — Database Planning:** DONE / LOCKED — physical schema DB-301–DB-319 approved by owner on 2026-12-26; PR #1 squash-merged to `main` as `2b1930bfe2ff6f970929207499c460f8574c691f`; latest CI passed.
- **TASK-004 — GitHub Repository Setup:** IN_PROGRESS — README, repository layout/conventions, Node/npm scripts, Wrangler Worker metadata, ignore/editor settings, PR template, and task-branch CI triggers implemented on `task-004/repository-setup`; PR #2 is Draft and CI is running.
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
 
## TASK-003 Closure — 2026-12-26

- Owner explicitly approved the final physical database schema and authorized merge.
- PR #1 was marked Ready for Review and squash-merged into `main`.
- Merge commit: `2b1930bfe2ff6f970929207499c460f8574c691f`.
- Final post-documentation CI: [run 51854867198](https://github.com/PrasTeguh/StockMate/actions/runs/51854867198) — PASS.
- Validation: 11 SQLite integrity tests, ordered Better Auth + StockMate D1 migrations, strict Worker TypeScript, and 37 Vitest/workerd/unit tests across 9 files.
- TASK-003 is DONE / LOCKED. No remote D1, production secrets, or deployment were created.

## TASK-004 Current Checkpoint — 2026-12-26

- Created `README.md` with product baseline, approved stack, repository tree, local setup commands, and contribution workflow.
- Added `docs/ai-agent/REPOSITORY_SETUP.md` covering folder responsibilities, toolchain, branch naming, PR workflow, local D1 safety, repository hygiene, and acceptance criteria.
- Normalized package metadata to `stockmate`, documented Node.js 22+, and added local Wrangler dev and D1 migration scripts.
- Updated `wrangler.jsonc` with StockMate Worker name/entrypoint, `nodejs_compat`, compatibility date, D1 migration directory, and placeholder local database ID.
- Added `.gitignore`, `.editorconfig`, and `.github/pull_request_template.md`.
- Generalized CI to run on main/task/fix branches and pull requests touching project code, tests, migrations, docs, and tooling.
- Opened [Draft PR #2](https://github.com/PrasTeguh/StockMate/pull/2). CI run [51855745307](https://github.com/PrasTeguh/StockMate/actions/runs/51855745307) is still in progress; do not mark TASK-004 done or merge until it passes and owner reviews the setup.

## TASK-003 Current Checkpoint

- Expanded [DATABASE_PLAN.md](./DATABASE_PLAN.md) from an initial outline into a PRD-mapped logical database model.
- Added the proposed ER diagram and household-scoped entities for categories, storage locations, inventory, stock movements, shopping lists, idempotent operations, notifications, and push subscriptions.
- Documented exact-data recommendations: scaled integer quantities, decimal-string API values, IDR integer money, UUIDv7 domain IDs, UTC epoch-millisecond timestamps, and date-only expiry values.
- Specified household-aware foreign keys, soft-archive behavior, stock ledger invariants, optimistic concurrency, idempotency scope, and a migration sequence.
- Identified that the POC purchase-conversion helper is a happy-path proof, not yet the final production transaction contract: stale-version and later zero-row failure must roll back all stock/list effects. Added the required assertion/rollback design and D1 tests.
- Owner approved DB-301–DB-319 on 2026-12-25: 0–6 decimal scale per item; scaled-integer quantity; optional per-unit IDR purchase price; UUIDv7 domain IDs; UTC epoch-ms timestamps; derived shopping remainder with no reduction below purchased quantity; household/actor/operation/key idempotency; Owner/Admin/Member/Viewer role direction; archive with ledger preservation; versioned JSON restore-to-new-household default; notification dedupe; AES-GCM push-secret encryption; normalized household categories/locations.
- Created branch [task-003/database-schema-draft](https://github.com/PrasTeguh/StockMate/tree/task-003/database-schema-draft) with generated Better Auth migration `0001_better_auth.sql`, StockMate domain migration `0002_stockmate_domain.sql`, schema review, local D1/workerd tests, and CI workflow. Owner approved the physical schema on 2026-12-26; [PR #1](https://github.com/PrasTeguh/StockMate/pull/1) was squash-merged to `main` (merge commit `2b1930bfe2ff6f970929207499c460f8574c691f`).
- Latest code validation: [GitHub Actions run 51795374226](https://github.com/PrasTeguh/StockMate/actions/runs/51795374226) passed 11 SQLite integrity tests, ordered Better Auth + domain migrations, strict Worker TypeScript, and 37 Vitest/workerd/unit tests across 9 files. This includes D1 restore rollback, household bootstrap success, and rollback when default-category seeding fails.
- D1 tests verify rollback after a later zero-row shopping-line update, stale-version abort, one-winner concurrent same-version writes, integer-only quantity/IDR storage, last-active-owner protection, and monotonic purchased quantity.
- Added Worker-side exact decimal-string parsing, safe whole-IDR parsing, UUIDv7 generation, AES-256-GCM versioned envelopes, key decoding, and key rotation helpers with unit tests. Added [DB_OPERATIONS.md](https://github.com/PrasTeguh/StockMate/blob/task-003/database-schema-draft/docs/ai-agent/DB_OPERATIONS.md) with the atomic batch assertion contract, numeric/security contracts, household guardrails, and default category seed.
- Owner approved DB-314–DB-319 on 2026-12-25: account deletion/pseudonymization and last-owner safeguards; 90-day notification retention; detailed Owner/Admin/Member/Viewer permissions; verified-email invitations with 7-day expiry; manual-only versioned JSON backup; and versioned push-key rotation. Policies are documented; several application workflows remain deferred to implementation.
- Both ordered migrations are now on `main`. Backup restore remaps domain IDs/references and executes atomically in one bounded D1 batch; D1/workerd tests verify rollback after a forced late insert failure. `createHouseholdWithOwner` creates a household, its initial Owner, and ten Indonesian default categories in one batch; D1/workerd success and rollback tests pass. The Better Auth 1.7.31 schema is generated from the pinned configuration and tested locally. No remote D1 resources have been created.

## Next Actions

1. TASK-003 is DONE / LOCKED; retain the merged migrations and passing validation as the database baseline.
2. Continue TASK-004: inspect and finalize repository structure, source-code folder conventions, branch strategy, and README.
3. Keep DB-314–DB-319 application workflows (account deletion, retention cleanup, authorization, invitations, backup endpoints, key rotation job) assigned to their relevant implementation tasks.
4. Resolve session expiry/rotation policy and production email provider before authentication implementation/release.
5. Keep production resource creation and deployment deferred until their implementation/deployment tasks are approved.

## Known Open Decisions

See [ARCHITECTURE.md](./ARCHITECTURE.md), Sections 14–20, and [DATABASE_PLAN.md](./DATABASE_PLAN.md), Sections 13–18. O-201 local POC is PASS and owner acceptance is complete; production email/bundle review, session policy, and physical-device Web Push remain pending. DB-301–DB-319 policies are owner-approved; backup/restore and household-bootstrap database contracts are implemented and tested locally (37 tests passed in the latest full run). Application endpoint integration and operational workflows remain implementation tasks.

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
