# StockMate TASK-002 — Better Auth + D1 POC

This is an isolated proof-of-concept only. It is not the StockMate application and must not be deployed to production.

## Safety boundary

- Work lives only on branch `poc/task-002-better-auth-d1`.
- The Wrangler D1 database ID is a local placeholder. Vitest runs a local Miniflare/workerd D1 simulation.
- No Cloudflare account credentials, remote D1 database, Worker deployment, custom domain, email provider, or production secret is configured.
- The Better Auth secret in Vitest config is synthetic and local-only.
- The email outbox deliberately stores verification/reset URLs so tests can retrieve them. It contains live bearer tokens in the local test database and must never be shipped to a real environment.
- There is no deploy script. Do not add production bindings or run a remote D1 command from this directory.

## Scope

1. Better Auth 1.7.31 native D1 binding.
2. Email/password registration, email verification, login, session read, logout/revocation.
3. Trusted-origin rejection.
4. A controlled failure injected during credential password persistence to observe D1 password-reset partial-failure behavior.
5. Actual local D1 integration tests for guarded stock updates and idempotent partial shopping conversion.
6. Worker API routing returns JSON 404 for unknown API paths and delegates non-API requests to Static Assets.

## Run locally

Requires Node.js 22+ and npm access to install dependencies.

```sh
npm install
npm test
npm run typecheck
npm run dev
```

The tests use Cloudflare's current `@cloudflare/vitest-plugin` integration (not the deprecated `@cloudflare/vitest-pool-workers` package). D1 is simulated locally by Miniflare/workerd. No remote bindings are enabled.

## Test limitations

- The password-reset failure test intentionally verifies the documented weaker D1 path when session revocation/token consumption precede a failed password write. If Better Auth's behavior changes, treat a test failure as a signal to re-review the current adapter behavior rather than weakening the assertion automatically.
- The test email outbox is only a deterministic test adapter. A production email provider must use a secure asynchronous delivery mechanism and must never expose reset/verification URLs outside the intended inbox.
- The Worker test calls the Worker handler directly. The exact Static Assets asset-first/Worker-first edge routing must also be smoke-tested with local `wrangler dev --local`; the direct handler invocation does not prove the edge router's route precedence.
- This POC does not establish production readiness, bundle size acceptability, abuse-rate-limit thresholds, account deletion, household authorization, or deployment security.

## Execution result

<badge>PASS</badge> The POC completed successfully in [GitHub Actions run 51752108461](https://github.com/PrasTeguh/StockMate/actions/runs/51752108461): TypeScript check passed, all 10 tests passed, and the Wrangler local routing smoke test passed. See [RESULTS.md](./RESULTS.md) for the exact coverage and findings.

This proves local Workers/workerd + D1 behavior only. It is not production approval. Owner review of the password-reset recovery trade-off, session policy, and production email provider remains required before TASK-003 is unblocked.
