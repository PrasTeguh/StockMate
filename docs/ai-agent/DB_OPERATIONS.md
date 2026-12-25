# TASK-003 — Database Operational Contracts

**Status:** Engineering runbook draft. DB-314–DB-319 policy defaults are owner-approved (2026-12-25). No production secrets or remote database are configured.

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

GitHub Actions run [51795170451](https://github.com/PrasTeguh/StockMate/actions/runs/51795170451) passed:
- SQLite schema regression suite.
- Wrangler local D1 migration execution.
- Cloudflare Workers Vitest/workerd D1 tests for rollback after a later zero-row shopping update, stale item version, concurrent same-version writes, integer-only quantity/IDR fields, last-owner protection, and monotonic purchased quantity.

Current CI applies the generated Better Auth 1.7.31 migration before the StockMate domain migration, runs strict Worker TypeScript checking, and passes 37 Vitest/workerd/unit tests across 9 files. It includes restore rollback plus household bootstrap success and category-seed rollback integration tests. These results validate the tested local toolchain only; they do not prove remote/production D1 behavior.

## 2. Exact quantity and money handling

Worker-side contracts are implemented in `src/database/value-contracts.ts` and exercised by `tests/unit/value-contracts.spec.ts`:
- `parseDecimalToUnits` parses canonical decimal strings with `BigInt`, supports item scales 0–6, rejects rounding/extra precision and unsafe integer results, and allows negative values only when explicitly requested for signed stock deltas.
- `parseIdrWholeRupiah` accepts only canonical whole-rupiah strings within the JavaScript safe-integer range.
- `formatUnitsToDecimalString` serializes scaled integers without floating-point arithmetic.
- `createUuidV7` uses Web Crypto random bytes and the Unix-millisecond timestamp; validates version 7 and RFC variant bits.
- Push secret helpers use AES-256-GCM with a fresh 96-bit IV and authenticated key-version metadata.

## 3. Push-subscription encryption and key rotation

- Use `encryptPushSecret`, `decryptPushSecret`, and `rotatePushSecret` from `src/database/value-contracts.ts`.
- Store ciphertext and IV in a versioned envelope; store the key version in `encryption_key_version`. Web Crypto AES-GCM output includes the authentication tag.
- Decode a 32-byte Worker secret with `decodeBase64Aes256Key`; keep keyring in Worker memory only. Never pass secrets through client payloads.
- Hash the normalized endpoint for uniqueness/deduplication; encrypt the full endpoint and subscription keys before persistence.
- **Approved DB-319 rotation procedure:** provision a new versioned Worker secret; deploy dual-read support for active + previous versions while writing only with active; re-encrypt old rows in bounded batches; verify every active subscription decrypts with the new key; retire the previous secret only after verification and recovery review.
- If a key is lost or a subscription cannot be decrypted, revoke the affected subscription and require resubscription. Do not attempt plaintext recovery.
- Rotation helpers are implemented and unit-tested; a production rotation job and secret provisioning are not part of this schema task.

## 4. UUIDv7 and timestamp contracts

Generate domain IDs in the Worker using cryptographically secure random bytes and the current Unix-millisecond timestamp. Better Auth IDs remain provider-generated. Store instants as UTC epoch milliseconds; expiry dates remain date-only ISO strings.

## 5. Schema implementation clarifications

- `inventory_items.last_mutation_id` references the household-scoped mutation ledger.
- `shopping_lists` and `shopping_list_items` both carry integer optimistic versions.
- Stock movement `operation_id` may be NULL only for explicit system/import-originated ledger events; user-triggered stock mutations must always use the idempotency ledger.
- SQL enforces movement sign: stock_in/purchase/return are positive, stock_out/waste are negative, and adjustment may be signed.

## 6. Household lifecycle and account deletion — DB-314 approved

Account deletion must be an orchestrated application workflow, not a cascade that destroys household history:

1. Verify the user is not the last active Owner of any household. Require ownership transfer or explicit household archival first.
2. Revoke all Better Auth sessions.
3. Delete the user's push subscriptions and in-app notifications.
4. Mark their household memberships as `left`; do not delete household records.
5. Pseudonymize their actor/creator references in retained household history (including stock movements and creator references) while preserving movement rows and before/after snapshots.
6. Complete identity deletion only after all required domain updates succeed. Use idempotent, resumable steps and audit outcomes without logging secrets.

Do not automatically hard-delete a household because one member deletes their account. Keep user-reference FK/delete semantics aligned with the provider deletion workflow; avoid cascading deletes into stock history.

## 7. Notification retention — DB-315 approved

- Retain in-app notification rows for 90 days from their creation timestamp, then remove expired rows through a scheduled cleanup job.
- A user unsubscribe action immediately revokes that device subscription.
- A permanent push endpoint failure immediately revokes that subscription; transient delivery failures should not be treated as permanent without provider-defined evidence.
- Cleanup must be bounded/batched, idempotent, observable, and must never delete stock ledger rows.

## 8. Authorization matrix — DB-316 approved

All checks are server-side and household-scoped. UI visibility is not authorization.

| Capability | Owner | Admin | Member | Viewer |
|---|---:|---:|---:|---:|
| Read household data and history | Yes | Yes | Yes | Yes |
| Manage inventory, categories, locations, lists | Yes | Yes | Yes | No |
| Record stock movements and purchase conversions | Yes | Yes | Yes | No |
| Manage Member/Viewer membership | Yes | Yes | No | No |
| Manage Admin/Owner roles | Yes | No | No | No |
| Transfer ownership | Yes | No | No | No |
| Archive/restore household | Yes | No | No | No |
| Manage own notification preferences/push devices | Yes | Yes | Yes | Yes |

Admin cannot grant or modify Owner/Admin roles. Only Owner can transfer ownership or archive/restore a household. Every mutation must validate active membership and capability on the Worker; never trust role claims supplied by the client.

## 9. Invitations — DB-317 approved, implementation deferred

- Owner/Admin may invite a person by email.
- Generate a cryptographically random single-use token; persist only a cryptographic hash, never the raw token.
- Invitation expires 7 days after creation.
- Acceptance requires an authenticated account and a verified email matching the invitation address (normalized consistently).
- Consume invitation atomically with membership creation; duplicate/replayed acceptance must not create duplicate memberships.
- Add invitation table/schema only alongside the approved Family Sharing invitation flow; do not create unused schema prematurely.

## 10. Backup and restore — DB-318 approved

- MVP exports are explicitly initiated by an authenticated, authorized household member and streamed/downloaded as versioned JSON.
- Do not persist server-side backup copies or create backup-retention jobs in MVP.
- Export only domain data needed to reconstruct a household; exclude Better Auth users/credentials, sessions, verification/reset tokens, push endpoints/keys/ciphertext, Worker secrets, and other secrets.
- Restore preflight validates the complete document before any writes: supported format/version, size limits, collection shapes, UUIDv7 IDs, global ID uniqueness, cross-household isolation, category/location/item/list references, absence of non-portable mutation-operation references, and prohibited auth/push-secret fields. `buildBackupRestorePlan` then validates every imported column, numeric/date bounds, movement balance/sign, shopping-line quantity/unit consistency, and generates fresh UUIDv7 IDs that cannot collide with source IDs.
- Reject malformed, unsupported-version, oversized, or cross-household/reference-inconsistent input before applying writes.
- Restore always creates a new household by default; it does not merge into or overwrite an existing household.
- `restoreBackupToNewHousehold` prepares household, initial Owner membership, and all portable domain rows, then executes the complete plan in one D1 `batch()`. The current executor caps a single import at 200 source records to keep the atomic batch bounded; oversized imports are rejected before writes rather than split into non-atomic chunks. IDs and all foreign references are remapped to the new household. The authenticated restoring user becomes initial Owner and list creator; historical movement actor and operation references are nulled. Source memberships, auth identities, and push subscriptions are not restored. D1 batch rollback is relied on to prevent partial writes.
- Retention is user-controlled local download; StockMate stores no backup copy in MVP.
- Backup preflight, restore planning/execution, ID/reference remapping, ownership assignment, and single-batch execution tests are implemented. CI includes a D1/workerd failure-injection test for restore rollback.

## 11. Household creation and default category seed

`createHouseholdWithOwner` in `src/database/household-creation.ts` inserts the household, exactly one initial active Owner, and the following ten household-scoped default categories in a single D1 batch:
Makanan & Minuman; Perlengkapan Dapur; Perlengkapan Kebersihan; Perawatan Pribadi; Obat-obatan; Perlengkapan Rumah; Perlengkapan Bayi; Perlengkapan Hewan; Elektronik; Lainnya.

Users may add custom categories; do not hard-delete a category referenced by inventory history. Unit tests and D1/workerd integration tests verify successful household creation and full rollback when default-category seeding fails. Application routing/auth integration remains part of the Worker service layer.

## 12. Production boundaries

No remote D1 resource, production secret, or Cloudflare deployment has been created. This runbook defines accepted contracts for later application implementation; it does not claim those workflows are deployed or operational.
