# TASK-003 — Database Operational Contracts

**Status:** Engineering runbook draft. No production secrets or remote database are configured.

## 1. Atomic mutation contract (D1)

A stock mutation or shopping-purchase conversion must execute as one D1 `batch()`:

1. Claim the `mutation_operations` row with a fresh operation ID, actor, operation type, idempotency key, and canonical request fingerprint.
2. Perform the guarded inventory UPDATE using household, item ID, expected version, and non-negative resulting quantity.
3. Immediately insert a `mutation_assertions` row whose `affected_rows` value is SQLite `changes()`. The CHECK constraint requires exactly one affected row.
4. Insert the stock movement with before/after integer snapshots.
5. Perform the guarded shopping-line UPDATE (when applicable), then immediately add another assertion row using `changes()`.
6. Update list completion state and mark the operation completed with the exact replayable response.
7. Delete transient assertion rows for this operation before the successful batch ends.

The CHECK violation is deliberate: a zero-row conditional UPDATE becomes a SQL error and aborts the D1 batch. D1 does not treat zero affected rows as an error by itself. Do not split these steps across separate requests or batches.

If the operation-claim statement conflicts, the batch must abort before side effects. After the failed batch, read the existing operation by household + actor + operation type + idempotency key: same fingerprint returns the stored result; different fingerprint returns HTTP 409. Do not trust a client-supplied operation ID.

### Verified locally

GitHub Actions run [51773098765](https://github.com/PrasTeguh/StockMate/actions/runs/51773098765) passed:
- SQLite schema regression suite.
- Wrangler local D1 migration execution.
- Cloudflare Workers Vitest/workerd D1 tests for rollback after a later zero-row shopping update, stale item version, concurrent same-version writes, integer-only quantity/IDR fields, last-owner protection, and monotonic purchased quantity.

Current CI also applies the generated Better Auth 1.7.31 migration before the StockMate domain migration, runs strict Worker TypeScript checking, and passes 17 Vitest/workerd/unit tests. These results validate the tested local toolchain only; they do not prove remote/production D1 behavior.

## 2. Exact quantity and money handling

Worker-side contracts are implemented in `src/database/value-contracts.ts` and exercised by `tests/unit/value-contracts.spec.ts`:
- `parseDecimalToUnits` parses canonical decimal strings with `BigInt`, supports item scales 0–6, rejects rounding/extra precision and unsafe integer results, and allows negative values only when explicitly requested for signed stock deltas.
- `parseIdrWholeRupiah` accepts only canonical whole-rupiah strings within the JavaScript safe-integer range.
- `formatUnitsToDecimalString` serializes scaled integers without floating-point arithmetic.
- `createUuidV7` uses Web Crypto random bytes and the Unix-millisecond timestamp; `isUuidV7` validates version 7 and RFC variant bits.



- API quantities are canonical decimal strings. Convert to scaled integers with a decimal-string parser; never use binary floating-point arithmetic for stock.
- Scale is an integer from 0 through 6 and becomes immutable after the first stock movement.
- Reject excess fractional digits rather than rounding.
- Reject values whose scaled integer exceeds JavaScript's safe integer range before binding to D1.
- IDR purchase prices are optional whole-rupiah safe integers; reject fractional or out-of-range values.
- SQL CHECK constraints also verify `typeof(value)='integer'` to reject REAL values that SQLite's dynamic typing could otherwise retain in INTEGER-affinity columns.

## 3. UUIDv7

Generate domain IDs in the Worker using a reviewed UUIDv7 implementation with cryptographically secure random bytes and the current Unix-millisecond timestamp. Validate version nibble 7 and RFC 4122 variant bits in unit tests. Better Auth IDs remain provider-generated and must not be rewritten.

## 4. Push-subscription encryption lifecycle

- Use `encryptPushSecret`, `decryptPushSecret`, and `rotatePushSecret` from `src/database/value-contracts.ts`.
- Use AES-256-GCM with a fresh cryptographically random 96-bit IV for every encryption. Authenticated additional data binds the envelope format and key version.
- Store ciphertext and IV in a versioned envelope; store the key version in `encryption_key_version`. Web Crypto AES-GCM output includes the authentication tag.
- Decode a 32-byte Worker secret with `decodeBase64Aes256Key`; keep the keyring in Worker memory only. Never pass secrets through client payloads.
- Keep key material only in versioned Worker secrets; never store it in D1, source control, logs, analytics, or backup exports.
- Hash the normalized endpoint for uniqueness/deduplication; encrypt the full endpoint and subscription keys before persistence.
- Rotation: provision V2; deploy readers for V1 and V2 while writing only V2; re-encrypt V1 rows in bounded batches; verify every active row decrypts with V2; then remove V1 only after recovery/backup considerations are satisfied.
- If the active key is lost or a subscription cannot be decrypted, revoke that subscription and require the client to subscribe again. Do not attempt plaintext recovery.

## 5. Schema implementation clarifications

- `inventory_items.last_mutation_id` references the household-scoped mutation ledger.
- `shopping_lists` and `shopping_list_items` both carry integer optimistic versions.
- Stock movement `operation_id` may be NULL only for explicit system/import-originated ledger events; user-triggered stock mutations must always use the idempotency ledger.
- SQL enforces movement sign: stock_in/purchase/return are positive, stock_out/waste are negative, and adjustment may be signed.

## 6. Household lifecycle guardrails

- Household creation must insert the household and exactly one initial active Owner in the same transaction.
- Ownership transfer must add/activate the successor Owner before demoting the current Owner.
- The database trigger prevents removing, suspending, moving, or demoting the last active Owner. It is a safety net, not a replacement for Worker authorization.
- Do not implement account deletion, household purge, actor anonymization, or notification cleanup until the owner approves retention and deletion semantics.

## 7. Default category seed

Create these household-scoped categories atomically during household creation, with deterministic names and `is_default=1`:
Food & Beverage; Kitchen Supplies; Cleaning Supplies; Personal Care; Medicine; Household Supplies; Baby Supplies; Pet Supplies; Electronics; Other.

Seed creation must be idempotent for a household. Users may add custom categories; do not hard-delete a category referenced by inventory history.

## 8. Explicitly deferred owner policy

The following remain policy decisions, not engineering assumptions:
- Account deletion, actor anonymization, household retention, and what happens when the last account leaves.
- Notification event catalogue and retention period.
- Detailed Owner/Admin/Member/Viewer permissions and invitation/ownership-transfer product flow.
- Backup retention and deletion requirements beyond the approved versioned JSON export and restore-to-new-household default.

No production D1 resource, secret, or Cloudflare deployment has been created.
