# TASK-007 — API Data Access Layer (PRD TASK-301)

**Status:** IMPLEMENTATION COMPLETE — review findings fixed; regression tests and CI passing; awaiting final PR review and owner merge confirmation.  
**Execution task:** TASK-007 (sequential project tracking)  
**Canonical PRD mapping:** Phase 3 / TASK-301 — API Data Access Layer  
**Dependency:** TASK-006 merged to main via PR #5; TASK-002 API conventions and TASK-003 data model are available.  
**Branch:** `task-007/api-data-access-layer`

## 1. Objective
Create a reusable, authenticated same-origin JSON API client for future MVP screens. This task establishes the frontend transport contract; it does not implement domain endpoints or claim that production authentication/API services are live.

## 2. Scope
- Centralize versioned `/api/v1` request construction.
- Include session cookies with `credentials: include`.
- Standardize JSON request/response handling and typed errors.
- Handle network failures, 401 session expiry, 403, 404, 409, 422, 429, and 5xx safely.
- Provide an optional unauthorized callback for session-expiry handling.
- Support caller-supplied idempotency keys for mutations; do not invent keys or retry mutations automatically.
- Mark only safe GET/HEAD failures as retryable; do not automatically retry any request.
- Disable HTTP cache for API requests and never persist response data in browser storage.
- Add unit tests for request construction (including Fetch `HeadersInit` forms), HEAD/204 response handling, error mapping, retry classification, and literal/encoded path traversal rejection.

## 3. Explicit exclusions
- No production API routes, D1 runtime wiring, or domain CRUD.
- No inventory, household, shopping, or transaction UI.
- No fake data, local persistence, IndexedDB, offline queue, or Service Worker API caching.
- No automatic retries; callers must decide if a safe read should be retried.
- No changes to Better Auth endpoints or authentication screens.

## 4. API contract
- Base path: same-origin `/api/v1`.
- JSON success responses are returned to the caller; HTTP 204 and successful HEAD responses return `null`.
- Errors use `ApiError` with safe Indonesian messages, HTTP status, stable code, and retryability metadata.
- Raw server messages, stack traces, SQL, and sensitive payloads must never be exposed in user-facing errors.
- Request body is JSON only. Cookie/session state remains server-managed.
- API responses use `Cache-Control: no-store` server-side and client requests use `cache: no-store`.

## 5. Acceptance criteria
| ID | Criterion | Evidence |
|---|---|---|
| A1 | Same-origin versioned API path and cookie credentials | Unit test |
| A2 | JSON body, optional idempotency key, and no-store request | Unit test |
| A3 | 204 and JSON success handling | Unit test |
| A4 | Safe normalized error mapping for HTTP statuses | Unit test |
| A5 | 401 invokes unauthorized callback | Unit test |
| A6 | No raw server error leakage | Unit test |
| A7 | GET/HEAD may be marked retryable; mutations are not automatically retried | Unit test |
| A8 | Unsafe API paths are rejected, including literal/encoded traversal and encoded separators | Unit test |
| A9 | No local response persistence or Service Worker API caching | Source review |
| A10 | CI, typecheck, and unit tests pass | GitHub Actions run #336 passed for commit `4ae237c0e00061f75d2dafa2cd9e81e0b7b062bb`; rerun required after final hardening commit |

## 6. Design and architecture constraints
- Vanilla JavaScript ES Modules only.
- Keep API client independent of DOM and UI components.
- Do not add framework dependencies.
- Preserve Online First behavior: API data is fetched from the server, not an offline local source of truth.
- Future domain services should call this client rather than duplicating fetch/error handling.
- The current Worker returns JSON 404 for unimplemented API routes. This is an expected boundary; UI must not represent it as successful product functionality.

## 7. Definition of done
Implementation, tests, code review, acceptance evidence, and progress documentation must be complete. PR must pass CI and be merged only after owner approval.
