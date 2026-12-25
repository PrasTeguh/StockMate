# TASK-003 — Physical Schema Draft Review

**Status:** Draft on `task-003/database-schema-draft`; not approved for shared environments.

## Migration 0001
`migrations/0001_stockmate_domain.sql` creates StockMate-owned domain tables. Better Auth tables are excluded and must be generated from the pinned Better Auth configuration as a separate reviewed migration.

### Included
- Household/membership boundary; household-scoped categories and storage locations.
- Inventory with scaled-integer quantities (0–6 scale), optional per-unit IDR price, date-only expiry, and optimistic version.
- Stock movement ledger with before/after checks and one movement per item within an operation (a bulk operation may touch multiple items).
- Shopping lists/lines with derived remainder and purchased <= requested.
- Unified idempotency ledger, in-app notifications, and encrypted Web Push subscription material.

### Enforcement boundaries
- Composite household foreign keys prevent cross-household references for domain-owned relationships.
- Worker remains responsible for authentication, membership/role authorization, UUIDv7 generation, decimal parsing, request fingerprinting, and business transaction workflows.
- SQL checks/triggers are defense in depth, not a substitute for Worker validation.
- Quantity scale is immutable after the first stock movement; inventory units cannot change while active shopping lines reference the item; linked shopping-line unit label and scale must match inventory.
- Purchased shopping quantity is monotonic and cannot be reduced; requested quantity remains constrained to be at least purchased quantity.
- Membership triggers prevent demoting, suspending, moving, or deleting the last active Owner. Owner transfer must activate the successor before demoting the current Owner.

### Review items before merge
1. Ensure household creation inserts exactly one initial active Owner atomically.
2. Confirm the operation contract for repeated movements to the same item; current unique index permits one movement per item per operation.
3. Validate composite FKs, partial indexes, triggers, date checks, and BLOB behavior on pinned Wrangler/workerd.
4. Use the transient `mutation_assertions` table in the same D1 batch: after each conditional UPDATE, insert `changes()`; CHECK(affected_rows=1) aborts on zero rows. Delete assertions at the end of the successful batch. Tests verify rollback after a later zero-row update, including after a stock movement insert.
5. Define account deletion/anonymization and household retention before destructive lifecycle code.
6. Validate safe-integer bounds against expected product quantity/price magnitudes.
7. Define default category seed data and archived-name reuse.
8. Generate Better Auth schema from the pinned configuration; do not hand-invent provider DDL.
9. Review the initial-owner creation transaction and test the last-owner triggers against transfer, suspension, and deletion cases.

**Validation status:** SQLite regression tests and Wrangler local D1 migration validation passed in GitHub Actions run 51769350756. Transaction assertion/rollback tests are being added for the next CI run. No remote D1 or Cloudflare resource has been created.
