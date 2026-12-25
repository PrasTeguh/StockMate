# TASK-003 — Database Planning

**Project:** StockMate  
**Canonical PRD:** [docs/PRD_STOCKMATE.md](../PRD_STOCKMATE.md) v3.1  
**Architecture:** [ARCHITECTURE.md](./ARCHITECTURE.md) — TASK-002 DONE / LOCKED  
**Task Status:** IN_PROGRESS — initial logical data model and database design constraints drafted  
**Phase:** 0 — Project Foundation  
**Prepared:** 2026-12-25

## 1. Purpose

Define the Cloudflare D1 relational data model, entity relationships, integrity constraints, indexes, transaction boundaries, idempotency records, and SQL migration strategy for StockMate.

This is a planning baseline, not an approved physical schema or an instruction to provision D1 or deploy application code. Table names and columns below are proposed logical design candidates. Final SQL migrations must follow explicit review of the unresolved decisions in this document.

## 2. Approved Inputs and Non-Negotiable Constraints

Derived from the locked PRD v3.1, Q-001–Q-015, and accepted TASK-002 architecture:

1. D1 is the authoritative application database; application access is through Cloudflare Worker domain services only.
2. Users must authenticate before accessing household application data. Better Auth with its native D1 adapter is the selected authentication implementation.
3. Household membership is the authorization boundary for shared inventory data. Membership and permission checks are server-side.
4. Owner, Admin, Member, and Viewer are accepted role directions; the exact permission matrix remains open.
5. Stock quantities support decimals and user-defined unit labels. Automatic unit conversion is out of scope initially.
6. Each item has one expiry date in the MVP. Multi-batch expiry is deferred.
7. Blank/unset minimum stock disables monitoring; explicit zero is valid.
8. Item archive/soft-delete must preserve stock transaction history.
9. Every stock change creates a transaction record.
10. Shopping conversion adds only the purchased quantity, leaves the remainder on the list, and must be idempotent.
11. Writes must be server-authoritative, atomic where multiple records change, and protected against stale/concurrent writes.
12. All application data is online-only. No browser IndexedDB application-data source of truth or offline write queue.
13. Versioned JSON backup/export and validated restore are required; retention and deletion rules must be decided before production.
14. All product features are free. Security rate limits are not product usage quotas.

## 3. Database Design Principles

- Use normalized relational tables and explicit foreign keys.
- Scope household-owned records with `household_id` directly where practical.
- Enforce tenant isolation in every Worker query and mutation; a client-supplied household ID is never authorization.
- Use parameterized prepared statements only.
- Enable and verify foreign-key enforcement in every D1 environment.
- Use integer-backed exact representations for quantities and monetary minor units; do not use SQLite floating-point arithmetic for stock accounting.
- Use immutable stock movement records; current item quantity is a transactionally maintained balance.
- Use optimistic concurrency through a version column on mutable aggregate rows.
- Use unique idempotency constraints for retryable mutations and purchase conversions.
- Use UTC timestamps for instants and date-only ISO values for expiry dates.
- Keep Better Auth-owned user/session/account/verification records separate from StockMate domain ownership records. Do not create a second password or session store.
- Prefer explicit archive/status columns over destructive deletes for user-visible domain history.

## 4. Proposed Logical Entity Inventory

| Entity | Purpose | Ownership |
|---|---|---|
| Better Auth user/auth tables | Identity, credentials, sessions, verification and reset tokens | User/auth provider |
| households | Household/workspace container | StockMate |
| household_memberships | User membership and role within a household | Household |
| inventory_items | Current item details and stock balance | Household |
| stock_movements | Immutable stock-in, stock-out, adjustment and purchase ledger | Household + item |
| shopping_lists | Shopping list container | Household |
| shopping_list_items | Requested, purchased and remaining quantities | Household + list |
| mutation_idempotency | Replay protection for retryable domain mutations | User + household |
| shopping_purchase_operations | Durable record of a purchase conversion request/result | Household + list item |
| notifications | In-app notification inbox | User + optional household |
| push_subscriptions | Per-device Web Push subscription lifecycle | User |
| backup metadata (conditional) | Optional record of generated/restored backup jobs if asynchronous/history is needed | User + household |

This inventory is provisional. Whether some idempotency records can be unified, and whether backup metadata is needed at all, will be settled before physical schema approval.

## 5. Proposed Relationships

```text
Better Auth User
  ├──< household_memberships >── Household
  │                               ├──< inventory_items
  │                               │      └──< stock_movements
  │                               ├──< shopping_lists
  │                               │      └──< shopping_list_items
  │                               │              └──< shopping_purchase_operations
  │                               └──< notifications (optional household scope)
  ├──< notifications
  ├──< push_subscriptions
  └──< mutation_idempotency

Household membership authorizes access; domain rows do not rely on user ownership alone.
Stock movements and purchase operations retain references to the actor who initiated them.
```

## 6. Initial Table Design Candidates

### 6.1 households

Candidate fields:
- `id` — stable primary key.
- `name` — required display name.
- `created_by_user_id` — creator reference to Better Auth user.
- `created_at`, `updated_at` — UTC timestamps.
- `archived_at` — nullable, if household archive is supported.

### 6.2 household_memberships

Candidate fields:
- `id`, `household_id`, `user_id`.
- `role` — constrained to `owner`, `admin`, `member`, `viewer`.
- `status` — proposed `active`, `invited`, `suspended` only if invitation/lifecycle requirements need it.
- `joined_at`, `created_at`, `updated_at`.
- Unique constraint on (`household_id`, `user_id`).
- Indexes for user-to-household lookup and household membership listing.

Role names are approved directionally; exact allowed actions and owner-transfer rules remain open.

### 6.3 inventory_items

Candidate fields:
- `id`, `household_id`.
- `name`, optional description/category/location metadata as confirmed by PRD field definitions.
- `unit_label` — user-defined label; no implicit conversion.
- `quantity_units` — integer quantity in the item's scaled unit representation.
- `quantity_scale` — decimal scale for converting displayed decimal quantity to integer units.
- `minimum_stock_units` — nullable integer using the same item scale; NULL means monitoring disabled, zero is valid.
- `expiry_date` — nullable date-only ISO value (YYYY-MM-DD), not a UTC instant.
- `version` — integer incremented on every successful balance-affecting or concurrency-relevant update.
- `created_at`, `updated_at`, `archived_at`.

The scaled-integer approach is a candidate to preserve exact decimal arithmetic. A single scale policy or per-item scale bounds must be chosen and validated against expected user input before migrations are written.

### 6.4 stock_movements

Candidate fields:
- `id`, `household_id`, `inventory_item_id`.
- `actor_user_id`.
- `movement_type` — `stock_in`, `stock_out`, `adjustment`, `shopping_purchase`.
- `quantity_delta_units` — signed integer in the item's scale.
- `quantity_before_units`, `quantity_after_units` — integer snapshots for auditability.
- `source_type`, `source_id` — optional origin reference (for example purchase operation).
- `idempotency_key` or a reference to a durable idempotency operation.
- `created_at`.

Stock movements are append-only in normal application flows. Corrections should create compensating movements rather than rewrite historical rows. Foreign-key/delete behavior must preserve ledger history when an item is archived.

### 6.5 shopping_lists and shopping_list_items

Candidate list fields:
- `shopping_lists`: `id`, `household_id`, `name`, `status`, `created_by_user_id`, `created_at`, `updated_at`, optional `archived_at`.
- `shopping_list_items`: `id`, `household_id`, `shopping_list_id`, optional `inventory_item_id`, `name`, `unit_label`, `requested_units`, `purchased_units`, `remaining_units`, `quantity_scale`, `version`, `created_at`, `updated_at`.

For a valid active line: purchased quantity cannot be negative, remaining quantity cannot be negative, and requested quantity must reconcile with purchased plus remaining quantity under the chosen line-item semantics. Exact behavior for edits after partial purchase must be specified.

### 6.6 shopping_purchase_operations

Candidate fields:
- `id`, `household_id`, `shopping_list_item_id`, `actor_user_id`.
- `idempotency_key` — unique within the intended user/household operation scope.
- `purchased_units` — exact integer amount converted in this operation.
- `resulting_remaining_units`.
- `created_at`.

A purchase conversion must atomically claim the idempotency key, validate the item/list version and remaining quantity, increase inventory balance, append the stock movement, persist the conversion result, and reduce the shopping remainder. Dependent writes must be gated on successful claim/guard conditions; a zero-row D1 UPDATE does not automatically abort a D1 batch. A replay returns the prior result without applying stock effects again.

### 6.7 mutation_idempotency

Candidate fields:
- `id`, `household_id`, `actor_user_id`.
- `operation_type`, `idempotency_key`.
- `request_fingerprint` to reject reuse of a key with a different payload.
- `result_reference` or compact response metadata.
- `created_at`, optional `expires_at`.

Uniqueness scope, retention period, and whether purchase conversion uses this table or a dedicated operation table remain to be decided. Expiry must never permit a delayed retry to duplicate an irreversible stock effect.

### 6.8 notifications

Candidate fields:
- `id`, `user_id`, optional `household_id`.
- `notification_type`, `title`, `body` or structured payload.
- `read_at`, `created_at`.
- Optional unique `event_key` to prevent duplicate notification generation.

Sensitive household data should not be unnecessarily copied into notification text or push payloads.

### 6.9 push_subscriptions

Candidate fields:
- `id`, `user_id`, optional device label/platform metadata.
- `endpoint`, `p256dh_key`, `auth_key`.
- `created_at`, `updated_at`, `last_success_at`, `last_failure_at`, `revoked_at`.

Endpoint and encryption keys are credentials. Restrict access, never log them, and remove or revoke invalid subscriptions. Endpoint uniqueness and encrypted-at-rest handling must be reviewed for the selected storage/security model.

## 7. Integrity, Concurrency, and Transaction Rules

1. Every household-owned read/write must verify active membership and the required role in the Worker.
2. Use composite uniqueness and foreign-key constraints to prevent cross-household references where the schema can enforce them.
3. Use guarded updates with `WHERE id = ? AND household_id = ? AND version = ?` and `RETURNING` for mutable aggregates.
4. Stock-out must additionally guard `quantity_units >= requested_units`.
5. Increment version in the same atomic statement as each accepted mutation.
6. Append stock movement rows in the same D1 atomic operation as the balance change.
7. Shopping conversion must use a unique operation claim and gate all downstream writes on successful claim/guard predicates.
8. A duplicate idempotency key with the same fingerprint returns the stored prior result; a different fingerprint returns a conflict.
9. Do not treat real-time refresh as a concurrency guarantee.
10. Avoid destructive cascades from household/item deletion into stock history. Archive or explicit retention workflows must be used.

The final SQL patterns must be exercised against the local D1/workerd test harness before implementation is considered complete.

## 8. Index Plan — Initial Candidates

- `household_memberships(user_id, status)` — list a user's active households.
- `household_memberships(household_id, status, role)` — list household members/roles.
- `inventory_items(household_id, archived_at, name)` — active inventory listing and search ordering.
- `inventory_items(household_id, expiry_date)` — expiry views/reminders, filtered to active rows.
- `inventory_items(household_id, updated_at)` — recently changed items if required by UI.
- `stock_movements(household_id, inventory_item_id, created_at)` — item history.
- `stock_movements(household_id, created_at)` — household transaction timeline.
- `shopping_lists(household_id, status, updated_at)` — list overview.
- `shopping_list_items(shopping_list_id, updated_at)` — list contents.
- Unique idempotency index over the final operation scope.
- `notifications(user_id, read_at, created_at)` — inbox/unread list.
- Unique or lookup index for active push subscription endpoint.

Indexes must be verified against actual query patterns and EXPLAIN QUERY PLAN; avoid speculative indexes that add write cost without a supported query.

## 9. Migration and Environment Strategy

- Store versioned SQL migration files in the repository's agreed migration directory (candidate: `migrations/`).
- Migration filenames are ordered and immutable after application to a shared environment.
- Apply migrations to isolated local D1 first, then preview/staging, and production only through an approved release procedure.
- Separate D1 databases and secrets by environment.
- Test fresh database creation and upgrade from the previous migration state.
- Keep schema migration and application rollout compatible; use expand/contract for breaking changes.
- Do not create remote D1 databases or deploy resources as part of this planning task.

## 10. Open Decisions / Questions

| ID | Decision required | Proposed handling |
|---|---|---|
| DB-301 | Quantity scale: allowed decimal precision and maximum magnitude | Validate product input expectations; select a bounded per-item or global scale before schema lock. |
| DB-302 | Quantity storage representation | Prefer scaled integer units; prove conversion, formatting, min-stock comparison and overflow bounds. |
| DB-303 | Money representation and whether money fields are MVP scope | Confirm whether StockMate stores purchase prices/costs; if yes, use integer IDR minor units and define currency metadata. |
| DB-304 | Identifier strategy | Compare UUIDv7/ULID/UUID; choose stable IDs compatible with Worker generation and D1 indexes. |
| DB-305 | Timestamp representation | Select integer epoch milliseconds or canonical UTC ISO text and standardize all tables. |
| DB-306 | Shopping line edits after partial purchase | Define whether requested quantity can be reduced below already purchased amount and how remainder is recalculated. |
| DB-307 | Idempotency scope and retention | Define key scope, request fingerprint, result replay, and retention without reopening duplicate-effect risk. |
| DB-308 | Household role permissions and lifecycle | Define Owner/Admin/Member/Viewer actions, invitations, ownership transfer, and last-owner safeguards before Family Sharing backend. |
| DB-309 | Archive and deletion semantics | Define household/item archive, account deletion, legal/operational retention, and stock-history behavior. |
| DB-310 | Backup/restore model | Define JSON schema versioning, validation, merge/replace semantics, duplicate handling, and restore atomicity. |
| DB-311 | Notifications deduplication and retention | Define event identity, read state, expiry, and push-vs-in-app delivery retry behavior. |
| DB-312 | Push subscription protection | Decide encryption-at-rest/key access and endpoint lifecycle constraints. |
| DB-313 | Category/location metadata | Confirm the exact item fields and whether categories/locations are free text or normalized household-owned tables. |

## 11. TASK-003 Acceptance Criteria

- [ ] Logical ER model and entity ownership boundaries reviewed.
- [ ] Physical table/column definitions and data types approved.
- [ ] Quantity and money representations are exact and bounded.
- [ ] Foreign keys, unique/check constraints, and household isolation strategy approved.
- [ ] Concurrency, stock ledger, and purchase-conversion atomicity are fully specified.
- [ ] Idempotency key scope, replay behavior, and retention approved.
- [ ] Query patterns and index plan validated.
- [ ] Archive, backup/restore, retention, and deletion semantics documented.
- [ ] Ordered SQL migrations drafted and validated against local D1/workerd.
- [ ] TASK-003 explicitly accepted and locked by the owner.

## 12. Next Steps

1. Review the proposed entity inventory and relationships against every required PRD workflow.
2. Resolve DB-301 through DB-313 with explicit owner decisions or documented technical recommendations.
3. Produce an ER diagram and detailed data dictionary.
4. Draft SQL migrations and D1 integration tests only after the physical model is stable.
5. Do not begin application feature implementation or provision production resources under this planning task.
