# TASK-003 — Database Planning

**Project:** StockMate  
**Canonical PRD:** [docs/PRD_STOCKMATE.md](../PRD_STOCKMATE.md) v3.1  
**Architecture:** [ARCHITECTURE.md](./ARCHITECTURE.md) — TASK-002 DONE / LOCKED  
**Task Status:** DONE / LOCKED — owner approved physical schema DB-301–DB-319 on 2026-12-26; PR #1 squash-merged to main (merge commit `2b1930bfe2ff6f970929207499c460f8574c691f`); final CI run 51854867198 PASS  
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
4. Owner, Admin, Member, and Viewer permissions follow the owner-approved DB-316 matrix in DB_OPERATIONS.md.
5. Stock quantities support decimals and user-defined unit labels. Automatic unit conversion is out of scope initially.
6. Each item has one expiry date in the MVP. Multi-batch expiry is deferred.
7. Blank/unset minimum stock disables monitoring; explicit zero is valid.
8. Item archive/soft-delete must preserve stock transaction history.
9. Every stock change creates a transaction record.
10. Shopping conversion adds only the purchased quantity, leaves the remainder on the list, and must be idempotent.
11. Writes must be server-authoritative, atomic where multiple records change, and protected against stale/concurrent writes.
12. All application data is online-only. No browser IndexedDB application-data source of truth or offline write queue.
13. Versioned JSON backup/export and validated restore are required; MVP uses user-initiated exports only, with no server-side backup retention.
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
| mutation_operations | Durable idempotency claim, request fingerprint, and replay result for every retryable domain mutation | User + household |
| categories | Household-scoped default and user-created item categories | Household |
| storage_locations | Household-scoped user-defined storage locations | Household |
| notifications | In-app notification inbox | User + optional household |
| push_subscriptions | Per-device Web Push subscription lifecycle | User |
| household_invitations (conditional) | Invitation lifecycle if Family Sharing includes email invitations; defer until invitation flow is defined | Household |
| backup metadata (conditional) | Not needed for synchronous download/upload; add only if backup jobs or stored snapshots are introduced | User + household |

This inventory is provisional. Whether some idempotency records can be unified, and whether backup metadata is needed at all, will be settled before physical schema approval.

## 5. Proposed Relationships

```text
Better Auth User
  ├──< household_memberships >── Household
  │                               ├──< categories
  │                               ├──< storage_locations
  │                               ├──< inventory_items
  │                               │      └──< stock_movements >── mutation_operations
  │                               └──< shopping_lists
  │                                      └──< shopping_list_items
  ├──< mutation_operations
  ├──< notifications
  └──< push_subscriptions

Household membership authorizes access; domain rows do not rely on user ownership alone.
Stock movements retain references to the actor and idempotent operation that initiated them.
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
- `status` — `active`, `suspended`, or `left`; invitation lifecycle belongs in a separate table if email invitations are confirmed.
- `joined_at`, `created_at`, `updated_at`.
- Unique constraint on (`household_id`, `user_id`).
- Indexes for user-to-household lookup and household membership listing.

Role names and detailed permissions are owner-approved under DB-316; Worker authorization must enforce the matrix server-side.

### 6.3 inventory_items

Candidate fields:
- `id`, `household_id`.
- `name`, optional `notes`, `barcode`, `image_object_key`, `category_id`, and `storage_location_id` as described in the PRD. `image_object_key` is nullable and does not itself authorize R2 provisioning.
- `unit_label` — user-defined label; no implicit conversion.
- `quantity_units` — non-negative integer quantity in the item's scaled unit representation.
- `quantity_scale` — decimal scale exponent, proposed range 0–6, converting displayed decimal quantity to integer units.
- API quantity inputs/outputs should be canonical decimal strings to avoid JavaScript floating-point drift; Worker domain code parses and validates them before binding safe integers.
- `minimum_stock_units` — nullable non-negative integer using the same item scale; NULL means monitoring disabled, zero is valid.
- `purchase_price_idr` — optional current unit purchase price in whole IDR rupiah; per-unit meaning and rounding require owner confirmation.
- `expiry_date` — nullable date-only ISO value (YYYY-MM-DD), not a UTC instant.
- `version` — integer incremented on every successful balance-affecting or concurrency-relevant update.
- `created_at`, `updated_at`, `archived_at`.

The scaled-integer approach is a candidate to preserve exact decimal arithmetic. A single scale policy or per-item scale bounds must be chosen and validated against expected user input before migrations are written.

### 6.4 stock_movements

Candidate fields:
- `id`, `household_id`, `inventory_item_id`.
- `actor_user_id NULL` after an approved account-erasure/anonymization workflow.
- `movement_type` — `stock_in`, `stock_out`, `purchase`, `adjustment`, `waste`, `return`.
- `quantity_delta_units` — signed integer in the item's scale.
- `quantity_before_units`, `quantity_after_units` — integer snapshots for auditability.
- `source_type`, `source_id` — optional origin reference (for example purchase operation).
- `operation_id` — reference to the durable `mutation_operations` row that produced this movement.
- `created_at`.

Stock movements are append-only in normal application flows. Corrections should create compensating movements rather than rewrite historical rows. Foreign-key/delete behavior must preserve ledger history when an item is archived.

### 6.5 shopping_lists and shopping_list_items

Candidate list fields:
- `shopping_lists`: `id`, `household_id`, `name`, `status`, `created_by_user_id`, `created_at`, `updated_at`, optional `archived_at`.
- `shopping_list_items`: `id`, `household_id`, `shopping_list_id`, optional `inventory_item_id`, `name_snapshot`, `unit_label`, optional `category_id`, `requested_units`, `purchased_units`, `quantity_scale`, `version`, `created_at`, `updated_at`. Derive remaining quantity as `requested_units - purchased_units`; do not persist a redundant remainder balance.

For a valid line: `requested_units > 0`, `purchased_units >= 0`, and `purchased_units <= requested_units`. Remaining quantity is derived as requested minus purchased. Exact behavior for edits after partial purchase is specified in Section 14.6 and remains subject to owner confirmation.

### 6.6 Shopping purchase operation

Purchase conversion is represented by a `mutation_operations` row with `operation_type = 'shopping_purchase'`; the operation result records the shopping line, purchased units, resulting remainder, and target inventory item. `stock_movements.operation_id` links the ledger entry to that operation.

A purchase conversion must atomically claim the idempotency key, validate the item/list versions and remaining quantity, increase inventory balance, append the stock movement, persist the conversion result, and increase `purchased_units` on the shopping line; remaining quantity is derived. Dependent writes must be gated on successful claim/guard conditions; a zero-row D1 UPDATE does not automatically abort a D1 batch. A replay returns the prior result without applying stock effects again.

### 6.7 mutation_operations

Candidate fields:
- `id`, `household_id`, `actor_user_id`.
- `operation_type`, `idempotency_key`.
- `request_fingerprint` to reject reuse of a key with a different payload.
- `status` (`claimed`, `completed`) and compact `result_json`.
- `created_at`, `completed_at`.

Recommended uniqueness: (`household_id`, `actor_user_id`, `operation_type`, `idempotency_key`). Keep stock-affecting operation keys permanently (or retain a permanent unique tombstone) so a delayed retry can never repeat an irreversible effect. Same key + same fingerprint returns the stored result; same key + different fingerprint returns 409.

### 6.8 notifications

Candidate fields:
- `id`, `user_id`, optional `household_id`.
- `notification_type`, `title`, `body` or structured payload.
- `read_at`, `created_at`.
- Required unique `event_key` per user to prevent duplicate notification generation; retention remains an owner decision.

Sensitive household data should not be unnecessarily copied into notification text or push payloads.

### 6.9 push_subscriptions

Candidate fields:
- `id`, `user_id`, optional device label/platform metadata.
- `endpoint_hash`, `endpoint_ciphertext`, `keys_ciphertext`, `encryption_key_version`.
- `created_at`, `updated_at`, `last_success_at`, `last_failure_at`, `revoked_at`.
- Never persist plaintext push endpoint/key material if application-layer encryption is selected.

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


## 13. Recommended ER Model

The following is the proposed logical model, not yet an owner-approved physical schema. Better Auth identity tables are provider-managed and are not recreated by StockMate migrations.

```mermaid
erDiagram
    AUTH_USER ||--o{ HOUSEHOLD_MEMBERSHIP : joins
    HOUSEHOLD ||--o{ HOUSEHOLD_MEMBERSHIP : has
    HOUSEHOLD ||--o{ CATEGORY : defines
    HOUSEHOLD ||--o{ STORAGE_LOCATION : defines
    HOUSEHOLD ||--o{ INVENTORY_ITEM : owns
    CATEGORY o|--o{ INVENTORY_ITEM : classifies
    STORAGE_LOCATION o|--o{ INVENTORY_ITEM : stores
    INVENTORY_ITEM ||--o{ STOCK_MOVEMENT : records
    HOUSEHOLD ||--o{ SHOPPING_LIST : owns
    SHOPPING_LIST ||--o{ SHOPPING_LIST_ITEM : contains
    INVENTORY_ITEM o|--o{ SHOPPING_LIST_ITEM : may_link
    MUTATION_OPERATION ||--o{ STOCK_MOVEMENT : causes
    HOUSEHOLD ||--o{ MUTATION_OPERATION : scopes
    AUTH_USER ||--o{ MUTATION_OPERATION : initiates
    AUTH_USER ||--o{ NOTIFICATION : receives
    HOUSEHOLD o|--o{ NOTIFICATION : contextualizes
    AUTH_USER ||--o{ PUSH_SUBSCRIPTION : owns
```

`AUTH_USER` is a logical reference to the Better Auth user table. Exact provider table names and migration ordering must be generated/verified from the selected Better Auth version; StockMate must not own credentials or sessions.

## 14. Data Dictionary and Physical Design Recommendations

### 14.1 Shared conventions

| Concern | Recommendation | Rationale |
|---|---|---|
| Primary IDs | UUIDv7 text IDs generated in Worker domain services | Time-sortable, globally unique, no central sequence dependency |
| Better Auth IDs | Preserve provider-generated text IDs | Avoid coupling domain migrations to assumptions about provider ID format |
| Timestamps | INTEGER UTC epoch milliseconds | Numeric ordering and consistent Worker serialization |
| Expiry date | TEXT `YYYY-MM-DD` | Calendar date, not a timezone instant |
| Boolean | INTEGER constrained to 0/1 | Native SQLite representation |
| Quantity | Scaled INTEGER with per-record scale exponent | Exact arithmetic without REAL |
| API quantity | Canonical decimal string | Avoid IEEE-754 conversion errors in JSON/JS |
| Money | INTEGER IDR rupiah amount, nullable | IDR default has no fractional minor unit; never use REAL |
| JSON payload | TEXT validated at API boundary | Flexible metadata only, not a substitute for relational keys |
| Soft delete | Nullable `archived_at` | Preserve audit and history |
| Mutable aggregate | INTEGER `version`, starts at 1 | Optimistic concurrency |
| Foreign keys | Explicit, with household-aware composite keys | Prevent cross-household references |

### 14.2 Household and membership

**households**
- `id TEXT PRIMARY KEY`.
- `name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 100)`.
- `created_by_user_id TEXT NOT NULL` references Better Auth user.
- `created_at INTEGER NOT NULL`, `updated_at INTEGER NOT NULL`, `archived_at INTEGER NULL`.
- `version INTEGER NOT NULL DEFAULT 1 CHECK(version >= 1)`.

**household_memberships**
- `id TEXT PRIMARY KEY`, `household_id TEXT NOT NULL`, `user_id TEXT NOT NULL`.
- `role TEXT NOT NULL CHECK(role IN ('owner','admin','member','viewer'))`.
- `status TEXT NOT NULL CHECK(status IN ('active','suspended','left'))`.
- `joined_at INTEGER NULL`, `created_at INTEGER NOT NULL`, `updated_at INTEGER NOT NULL`.
- UNIQUE (`household_id`, `user_id`); indexes on (`user_id`, `status`) and (`household_id`, `status`).
- Require at least one active owner through a Worker service invariant and a guarded ownership-transfer operation. A simple row CHECK cannot enforce a cross-row last-owner rule.
- Invitation tokens do not belong in this table. If invitation is in scope, use a separate invitation table storing only a token hash.

### 14.3 Categories and storage locations

**categories**
- `id`, `household_id`, `name`, `is_default`, `created_at`, `updated_at`, `archived_at`.
- Seed the ten PRD default categories per new household; user-created categories are household-scoped.
- UNIQUE (`household_id`, normalized `name`) for active categories. Enforce normalization consistently in Worker code and a unique index strategy.
- Do not permit archive/delete of a category while active inventory items reference it; require reassignment or explicit nulling.

**storage_locations**
- `id`, `household_id`, `name`, `created_at`, `updated_at`, `archived_at`.
- User-defined labels such as pantry, refrigerator, freezer, or bathroom.
- UNIQUE active name per household; archive rather than destructive delete while referenced.

### 14.4 Inventory items

**inventory_items**
- Identity/scope: `id`, `household_id`.
- Core: `name`, `category_id NULL`, `image_object_key NULL`, `barcode NULL`, `notes NULL`, `storage_location_id NULL`.
- Unit/balance: `unit_label`, `quantity_units`, `quantity_scale`, `minimum_stock_units NULL`.
- Price: `purchase_price_idr NULL` (proposed current unit purchase price in whole rupiah; owner confirmation required).
- Expiry: `expiry_date TEXT NULL` in ISO date-only form.
- Concurrency: `version INTEGER NOT NULL DEFAULT 1`, `last_mutation_id TEXT NULL`.
- Lifecycle: `created_at`, `updated_at`, `archived_at`.
- CHECK quantity and minimum are non-negative; scale is within approved range; version is positive; name and unit label are non-empty.
- Composite FK (`household_id`, `category_id`) and (`household_id`, `storage_location_id`) must reference the same household. Use UNIQUE (`household_id`, `id`) parent keys to support composite foreign keys.
- Partial unique index on (`household_id`, `barcode`) WHERE barcode IS NOT NULL AND archived_at IS NULL, subject to barcode duplicate policy.
- Expiry index on (`household_id`, `expiry_date`) for active rows.
- Active inventory list index on (`household_id`, `archived_at`, `name`).

**Quantity arithmetic recommendation (DB-301/302):**
- Use per-item `quantity_scale` as a decimal exponent from 0 through 6; `quantity_units` is the displayed quantity multiplied by 10^scale.
- Examples: 2 kg at scale 0 = 2; 1.275 kg at scale 3 = 1275; 0.000125 kg at scale 6 = 125.
- The selected scale is immutable after first stock movement. A change requires a controlled rescale of item balance, minimum stock, shopping lines and ledger history, so defer scale changes rather than silently reinterpret old rows.
- Use a conservative safe-integer ceiling of 9,007,199,254,740,991 for values passed through JavaScript number bindings. API quantities remain decimal strings and are parsed with exact decimal arithmetic before D1 binding.
- No conversion between different unit labels. A linked shopping line must match the inventory item's unit label and scale.

### 14.5 Stock movement ledger

**stock_movements**
- `id`, `household_id`, `inventory_item_id`, `actor_user_id NULL`.
- `operation_id NULL` for system/import actions; otherwise references `mutation_operations`.
- `movement_type CHECK IN ('stock_in','stock_out','purchase','adjustment','waste','return')`.
- `quantity_delta_units` signed non-zero INTEGER; `quantity_before_units`, `quantity_after_units` non-negative INTEGER snapshots.
- CHECK: `quantity_after_units = quantity_before_units + quantity_delta_units`.
- `note NULL`, optional `unit_price_idr NULL`, `total_price_idr NULL`, `created_at`.
- Composite FK (`household_id`, `inventory_item_id`) prevents cross-household movement.
- Unique (`operation_id`, `inventory_item_id`) where operation_id is not null, to prevent one operation writing duplicate movements for the same item.
- Append-only in application flows. Correct mistakes using compensating movements; do not edit historical quantity deltas.

Movement direction:
- stock_in, purchase, return: positive delta.
- stock_out, waste: negative delta.
- adjustment: signed delta; resulting balance must remain non-negative.
- Every successful balance mutation and ledger insert must commit together.

### 14.6 Shopping lists

**shopping_lists**
- `id`, `household_id`, `name`, `status CHECK IN ('active','completed','archived')`.
- `created_by_user_id`, `created_at`, `updated_at`, `completed_at NULL`, `archived_at NULL`, `version`.
- Keep completed lists for shopping history; do not hard-delete on completion.

**shopping_list_items**
- `id`, `household_id`, `shopping_list_id`, `inventory_item_id NULL`.
- `name_snapshot`, `unit_label`, `quantity_scale`, `category_id NULL`.
- `requested_units`, `purchased_units DEFAULT 0`, `version`, `created_at`, `updated_at`, `archived_at NULL`.
- CHECK requested > 0, purchased >= 0, purchased <= requested; remaining = requested - purchased is derived, not separately stored.
- If inventory_item_id is present, enforce same household and matching unit label/scale in Worker domain validation.
- For a manual line with no inventory item, the first successful purchase conversion creates an inventory item using the line's name/unit/category snapshot and links it. Subsequent partial purchases update that linked item. This is the recommended interpretation of PRD purchase conversion and requires owner confirmation if the intended UX differs.
- Editing requested quantity below already purchased quantity is rejected. Increasing requested quantity after partial purchase is allowed, subject to optimistic version checks.

### 14.7 Idempotent mutation operations

**mutation_operations**
- `id`, `household_id`, `actor_user_id`, `operation_type`, `idempotency_key`.
- `request_fingerprint` — stable hash of canonical operation payload.
- `status CHECK IN ('claimed','completed')`.
- `result_json NULL`, `created_at`, `completed_at NULL`.
- UNIQUE (`household_id`, `actor_user_id`, `operation_type`, `idempotency_key`).
- A retry with same key/fingerprint returns stored result. Same key with different fingerprint is a 409 conflict.
- Never expire stock-changing idempotency identity in a way that permits a delayed retry to reapply stock. Keep a permanent minimal record or tombstone.

### 14.8 Notifications and Web Push

**notifications**
- `id`, `user_id`, `household_id NULL`, `event_key`, `notification_type`, `title`, `body`, `payload_json NULL`, `read_at NULL`, `created_at`, `expires_at NULL`.
- UNIQUE (`user_id`, `event_key`) for deduplication.
- Index (`user_id`, `read_at`, `created_at DESC`).
- Store only minimal payload; clients fetch protected domain details through API.

**push_subscriptions**
- `id`, `user_id`, `endpoint_hash`, `endpoint_ciphertext`, `keys_ciphertext`, `encryption_key_version`.
- `device_label NULL`, `created_at`, `updated_at`, `last_success_at NULL`, `last_failure_at NULL`, `revoked_at NULL`.
- UNIQUE (`endpoint_hash`) or active-only unique index, after confirming endpoint ownership semantics.
- Proposed application-layer AES-GCM encryption for endpoint and key material using a versioned Worker secret; never log plaintext. If application-layer encryption is not adopted, document reliance on platform at-rest encryption and strict Worker-only access.

### 14.9 Backup and restore

- No backup metadata table is needed for synchronous JSON export/download and user-uploaded restore in MVP.
- Backup contains one household's domain data, `schema_version`, `exported_at`, locale/currency metadata, and entity arrays.
- Exclude Better Auth credentials, sessions, verification/reset tokens, push subscription secrets, and server secrets.
- Restore must validate the full document before writes, enforce household ownership, and never overwrite auth identity.
- DB-318 is owner-approved: restore creates a new household by default; merge/replace are not implicit.
- Define a maximum upload size and a tested D1 statement/transaction strategy before implementation.

## 15. Transaction and Concurrency Contracts

### 15.1 Stock movement

1. Authenticate user and verify active household membership/permission.
2. Validate item is active and belongs to household.
3. Parse decimal string into exact scaled integer; reject scale mismatch, overflow, zero delta, or negative resulting balance.
4. Claim idempotency operation with request fingerprint.
5. Guarded item update checks household, item ID, expected version and resulting quantity >= 0; increment version and set last_mutation_id.
6. Insert stock movement from the successful guarded update result/marker, including before/after snapshots.
7. Ensure an unsuccessful guard aborts the whole logical operation; do not allow a zero-row update to leave a committed idempotency claim or partial ledger.
8. Mark operation completed with replayable result in the same D1 atomic unit.
9. Return new item balance/version.

### 15.2 Shopping purchase conversion

The POC demonstrated the intended happy path and duplicate-key protection. The final domain design must harden the SQL contract further: the current isolated POC helper does not yet guard the inventory balance update with expected item version/quantity, and it does not prove that a later zero-row shopping-line update rolls back an earlier stock write. Do not copy that helper unchanged into production.

Required contract:
1. Claim a unique operation key and canonical request fingerprint.
2. Validate shopping line, household, list status, expected line version, remaining quantity, and item/unit compatibility.
3. If line has no inventory item, create/link one exactly once as part of the operation.
4. Guard inventory update using expected item version and non-negative balance; stamp `last_mutation_id`.
5. Append exactly one purchase stock movement with before/after values.
6. Guard shopping line purchased quantity/version update and recompute remaining quantity.
7. Update list completion state if all non-archived lines have zero remainder.
8. Mark operation completed and persist exact response.
9. Any failed guard must roll back all preceding statements. Because D1 batch does not roll back on zero affected rows, the final implementation must use a proven abort-on-failed-assertion technique (for example a CHECK-constrained assertion row or carefully designed trigger) and verify rollback behavior in local D1/workerd tests.
10. Same key/same fingerprint returns prior result; same key/different fingerprint conflicts; different key with stale versions conflicts without partial stock/list effects.

### 15.3 Required D1 test cases

- Stock in/out/adjustment/waste/return with exact decimal scales.
- Reject negative resulting balance.
- Reject stale item version and verify no ledger row.
- Concurrent same-version stock updates: exactly one succeeds.
- Cross-household item/category/location/list references rejected.
- Purchase conversion for linked and unlinked shopping lines.
- Partial purchase leaves exact remainder; multiple partial purchases reconcile.
- Duplicate same-key replay does not add stock twice.
- Same key with different request fingerprint conflicts.
- Stale shopping-line version and stale inventory version both roll back the entire conversion.
- Inject failure after inventory update and after stock movement insert; all effects roll back.
- Item/category/location archive preserves historical references.
- Account/household deletion behavior preserves or anonymizes ledger history according to approved retention policy.
- Restore rejects malformed, unsupported-version, cross-household and oversized payloads before applying changes.

## 16. DB-301 to DB-313 — Decision Register

The owner approved the proposed database baseline on 2026-12-25. DB-314–DB-319 lifecycle, retention, permission, invitation, backup, and key-rotation policies were subsequently approved on 2026-12-25; their application workflows remain implementation work in later tasks.

| ID | Recommendation | Status |
|---|---|---|
| DB-301 | Allow 0–6 decimal places per item; choose scale when item is created and freeze after first movement. | OWNER APPROVED (2026-12-25) |
| DB-302 | Store quantities as scaled INTEGER; API uses canonical decimal strings; no floating-point stock arithmetic. | APPROVED BASELINE |
| DB-303 | Store optional current per-unit purchase price in whole IDR rupiah; price is optional; snapshot optional unit/total price on purchase movements. | OWNER APPROVED (2026-12-25) |
| DB-304 | UUIDv7 text IDs for StockMate domain rows; Better Auth IDs remain provider-generated. | APPROVED BASELINE |
| DB-305 | UTC epoch milliseconds INTEGER; expiry as ISO date-only TEXT. | APPROVED BASELINE |
| DB-306 | Remaining shopping quantity is derived; purchased cannot exceed requested; requested may increase but cannot be edited below purchased. | OWNER APPROVED (2026-12-25) |
| DB-307 | Unique idempotency scope is household + actor + operation type + key; permanent identity for stock-affecting operations; fingerprint protects payload. | APPROVED BASELINE |
| DB-308 | Persist Owner/Admin/Member/Viewer role enum; enforce membership in Worker; use the detailed DB-316 permission matrix. | OWNER APPROVED |
| DB-309 | Archive household/items/lists; preserve stock ledger; account deletion pseudonymizes retained actor/creator references under DB-314. | OWNER APPROVED |
| DB-310 | Versioned domain-only JSON; exclude auth and push secrets; restore creates a new household by default; merge/replace are not implicit. | OWNER APPROVED (2026-12-25) |
| DB-311 | Dedupe notifications by user + event key; retain read/unread; apply 90-day retention under DB-315. | OWNER APPROVED |
| DB-312 | Encrypt push subscription endpoint/keys at application layer with AES-GCM and a versioned Worker secret; never log plaintext; rotate under DB-319. | OWNER APPROVED |
| DB-313 | Normalize categories and storage locations as household-scoped tables; seed PRD default categories per household. | APPROVED BASELINE |

## 17. Proposed Migration Sequence

Two ordered migrations now exist on `task-003/database-schema-draft`: `0001_better_auth.sql`, generated from pinned Better Auth 1.7.31 using `getMigrations(auth.options)` and verified in D1/workerd, followed by `0002_stockmate_domain.sql`. The auth schema config is isolated in `src/auth/schema-config.ts`; regenerate the provider migration if production auth configuration or Better Auth version changes.

1. **Better Auth generated schema** — `migrations/0001_better_auth.sql` is generated from the pinned Better Auth 1.7.31 config using `getMigrations(auth.options)`; never hand-maintain provider credential/session schema.
2. **StockMate domain schema** — `migrations/0002_stockmate_domain.sql` follows the provider migration. It includes household core, reference data, inventory, mutation/idempotency ledger, stock movements, shopping, notifications, push subscriptions, integrity triggers, and transient mutation assertions. Re-number it after the generated Better Auth migration when creating the final ordered set.
3. **Household seed behavior** — household creation seeds the PRD default categories (Makanan & Minuman, Perlengkapan Dapur, Perlengkapan Kebersihan, Perawatan Pribadi, Obat-obatan, Perlengkapan Rumah, Perlengkapan Bayi, Perlengkapan Hewan, Elektronik, Lainnya) in one atomic D1 batch.
4. **Fresh-install validation** — apply the complete ordered migration set to an empty local D1 database and run schema/integrity tests.
5. **Upgrade validation** — apply each migration sequentially from the previous schema state; verify no data loss and that migration history is immutable.
6. **Lifecycle/optional tables** — invitations, backup-job metadata, and image metadata are added only after their corresponding product contracts are approved.

Each migration must be immutable after shared-environment application. No remote D1 or production resource is to be created under TASK-003.

## 18. Current Completion and Remaining Owner Decisions

**Completed in this continuation**
- Recorded owner approval for DB-301–DB-313 baseline and updated the decision register.
- Created isolated branch `task-003/database-schema-draft` with generated Better Auth migration `0001_better_auth.sql`, domain migration `0002_stockmate_domain.sql`, schema review, D1 workerd tests, CI workflow, Worker numeric/UUID/encryption helpers, and database operations runbook. It remains unmerged pending final owner review.
- CI run [51773098765](https://github.com/PrasTeguh/StockMate/actions/runs/51773098765) passed SQLite regression tests, generated Better Auth 1.7.31 schema, ordered local Wrangler migrations (0001 Better Auth → 0002 StockMate domain), strict Worker TypeScript checking, and 17 Vitest/workerd/unit tests. D1 tests cover atomic rollback after a later zero-row shopping update, stale-version abort, one-winner concurrent same-version writes, integer-only quantity/IDR storage, last-owner demotion/suspension/move protection, last-mutation FK, system ledger events, movement sign, and optimistic shopping versions.
- Added `mutation_assertions` to turn zero-row guarded writes into CHECK errors inside the same D1 batch; verified the batch rolls back inventory and ledger writes on injected failure.
- Added `DB_OPERATIONS.md` with transaction sequence, exact numeric handling, UUIDv7 requirements, push-key rotation runbook, household lifecycle guardrails, and PRD category seed.
- Added Worker contracts for exact decimal-string parsing, safe IDR integer handling, UUIDv7 generation, AES-256-GCM envelope encryption/decryption, base64 key decoding, and active-key rotation; unit tests passed in CI.
- Generated and validated the Better Auth 1.7.31 core D1 schema (`user`, `session`, `account`, `verification`) from the approved auth configuration; migration order is now provider schema then domain schema.

- Reconciled the logical entity inventory with all PRD inventory fields, stock movement types, shopping rules, expiry, Family Sharing, notifications, and backup requirements.
- Added a proposed ER model and detailed table/data-field recommendations.
- Drafted the first physical domain schema with household-composite foreign keys, integer-only checks, soft-archive fields, stock ledger invariants, shopping monotonicity, active-owner guards, and transient mutation assertions.
- Defined exact quantity, money, ID, timestamp, date, and archive recommendations.
- Consolidated idempotency into one operation ledger.
- Identified an important gap between the POC happy-path purchase conversion and the production-grade rollback/concurrency contract; added required tests.
- Defined migration ordering and validated the first domain migration against local D1/workerd without provisioning remote resources.

**Remaining before TASK-003 can be locked**
1. Review the validated physical schema and approve its final table/field/constraint/index contract.
2. Confirm the production Better Auth configuration does not add schema-changing plugins/fields beyond the tested baseline; regenerate the provider migration if it does.
3. Keep the latest CI green for ordered fresh-install migrations, D1/workerd integrity and rollback tests; add migration-upgrade testing once there is a prior released schema to upgrade from.
4. Implement the approved DB-314 account deletion/anonymization and DB-315 notification cleanup workflows in their application tasks.
5. Implement the approved DB-316 authorization matrix and DB-317 invitation/ownership-transfer lifecycle in the Family Sharing application task.
6. Integrate the completed backup/restore contracts into the application export/restore endpoints in the relevant application task.
7. Obtain explicit owner acceptance of the physical schema before marking TASK-003 DONE / LOCKED.

### 18.1 DB-314 to DB-319 — Owner-approved policy register (2026-12-25)

| ID | Approved policy | Implementation boundary |
|---|---|---|
| DB-314 — Account deletion | Revoke sessions; delete user's push subscriptions and notifications; mark memberships left; pseudonymize actor/creator references; preserve ledger. Last active Owner must transfer ownership or explicitly archive household first. | Implement as an idempotent, resumable Worker lifecycle workflow; never cascade-delete retained household history. |
| DB-315 — Notification retention | Keep in-app notifications 90 days, then scheduled purge. Unsubscribe or permanent push endpoint failure revokes subscription immediately. | Cleanup job is application work, not yet deployed. |
| DB-316 — Roles | Owner: full access and household lifecycle. Admin: manage household data and Member/Viewer membership, but not Owner/Admin roles, transfer, or archive. Member: manage inventory/lists/movements and view history. Viewer: read-only household data/history, with own notification/device preferences. | Enforce every capability server-side and household-scoped. |
| DB-317 — Invitations | Owner/Admin invite by email; single-use hashed token, 7-day expiry; acceptance requires authenticated account and verified matching email. | Add invitation schema with Family Sharing implementation only. |
| DB-318 — Backup | User-initiated versioned JSON export; no server-side backup copy or retention job; exclude auth/session and push secrets; restore creates a new household. | Preflight, ID/reference remapping, initial Owner assignment, single-batch execution, and D1/workerd rollback integration tests are implemented. |
| DB-319 — Push-key rotation | Versioned Worker secrets; dual-read active/previous keys; write active only; bounded re-encryption; verify all active rows before retiring old key. Lost key means revoke affected subscriptions and require resubscription. | Runbook and crypto helpers exist; operational job and real secret rotation remain deployment work. |

### 18.2 Physical schema and validation status

- Ordered migrations `0001_better_auth.sql` and `0002_stockmate_domain.sql` are merged to `main` and pass fresh local D1 migration execution.
- Backup preflight rejects malformed JSON, unsupported schema versions, oversized payloads, duplicate IDs, invalid UUIDv7 IDs, cross-household rows, broken references, and prohibited auth/push-secret fields.
- Restore execution remaps all portable IDs/references, assigns the restoring user as initial Owner, omits source identities and push subscriptions, and applies a bounded import in one D1 batch. D1/workerd failure injection verifies full rollback after a late insert error.
- Household bootstrap creates a new household, exactly one initial active Owner, and ten Indonesian default categories in one D1 batch; D1/workerd integration tests verify both success and rollback.
- Better Auth 1.7.31 migration is generated from the pinned `src/auth/schema-config.ts` and tested against local D1. Its schema-affecting options were compared with the accepted TASK-002 POC; production-only email delivery/runtime wiring remains an implementation concern, not a schema blocker.
- No remote D1, production secret, or Cloudflare deployment has been created.

**TASK-003: DONE / LOCKED (2026-12-26).** The owner approved the physical schema and authorized merge. PR #1 was squash-merged to `main` as `2b1930bfe2ff6f970929207499c460f8574c691f`. Final CI run 51854867198 passed. Future changes to Better Auth schema-affecting plugins/options must regenerate and revalidate migration 0001; this is normal change control, not an open TASK-003 gate.
