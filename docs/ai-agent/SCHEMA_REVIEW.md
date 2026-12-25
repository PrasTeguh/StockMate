# TASK-003 — Physical Schema Draft Review

**Status:** Physical schema draft validated in local CI on `task-003/database-schema-draft`; still requires final owner schema review and policy decisions before merge.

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


### Additional implementation notes
- Worker value/security contracts are implemented in `src/database/value-contracts.ts`: exact decimal-string parsing, whole-IDR validation, UUIDv7 generation, AES-256-GCM envelope encryption/decryption, and key rotation. Unit tests live in `tests/unit/value-contracts.spec.ts`.
- `inventory_items.last_mutation_id` references the household-scoped mutation ledger; shopping lists and lines both use optimistic integer versions.
- Stock movement operation IDs are nullable only for explicit system/import ledger events; user-initiated stock changes must be idempotent. Movement type/sign consistency is enforced in SQL.
- The transient `mutation_assertions` table converts zero-row optimistic updates into CHECK failures inside the same D1 batch. Successful batches delete their assertion rows; failed batches roll back all preceding writes.
- SQL quantity and IDR columns enforce integer storage using `typeof(value)='integer'`, in addition to safe-integer bounds.
- Multi-item operations are supported, with at most one stock movement per item per operation.
- The household membership triggers prevent loss of the last active Owner. Household creation still must create the initial Owner atomically in Worker code.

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
