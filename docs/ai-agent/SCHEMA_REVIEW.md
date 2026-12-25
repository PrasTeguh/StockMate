# TASK-003 — Physical Schema Draft Review

**Status:** Draft on `task-003/database-schema-draft`; not approved for shared environments.

## Migration 0001
`migrations/0001_stockmate_domain.sql` creates StockMate-owned domain tables. Better Auth tables are excluded and must be generated from the pinned Better Auth configuration as a separate reviewed migration.

### Included
- Household/membership boundary; household-scoped categories and storage locations.
- Inventory with scaled-integer quantities (0–6 scale), optional per-unit IDR price, date-only expiry, and optimistic version.
- Stock movement ledger with before/after checks and one movement per operation.
- Shopping lists/lines with derived remainder and purchased <= requested.
- Unified idempotency ledger, in-app notifications, and encrypted Web Push subscription material.

### Enforcement boundaries
- Composite household foreign keys prevent cross-household references for domain-owned relationships.
- Worker remains responsible for authentication, membership/role authorization, UUIDv7 generation, decimal parsing, request fingerprinting, and business transaction workflows.
- SQL checks/triggers are defense in depth, not a substitute for Worker validation.
- Quantity scale is immutable after the first stock movement; linked shopping-line unit label and scale must match inventory.

### Review items before merge
1. Ensure household creation inserts exactly one initial active Owner atomically.
2. Confirm whether one mutation may produce multiple stock movements; current unique index allows one movement per operation.
3. Validate composite FKs, partial indexes, triggers, date checks, and BLOB behavior on pinned Wrangler/workerd.
4. Prove rollback when a later statement fails; zero-row UPDATE is not an abort signal in D1 batch.
5. Define account deletion/anonymization and household retention before destructive lifecycle code.
6. Validate safe-integer bounds against expected product quantity/price magnitudes.
7. Define default category seed data and archived-name reuse.
8. Generate Better Auth schema from the pinned configuration; do not hand-invent provider DDL.

**Validation status:** SQL has not yet been executed against local D1/workerd. No remote D1 or Cloudflare resource has been created.
