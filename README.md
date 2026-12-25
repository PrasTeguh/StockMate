# StockMate

StockMate is a mobile-first, online-only household inventory and shopping-list application. The approved product baseline is documented in [PRD v3.1](docs/PRD_STOCKMATE.md).

## Project status

- TASK-001 — PRD analysis: **DONE / LOCKED**
- TASK-002 — Technical architecture: **DONE / LOCKED**
- TASK-003 — Database planning: **DONE / LOCKED**
- TASK-004 — GitHub repository setup: **IN PROGRESS**
- UI/UX and application implementation have not started.
- No production Cloudflare resources, secrets, or deployment are configured.

## Technology baseline

- Frontend: HTML, CSS, Vanilla JavaScript ES Modules (PWA).
- Runtime/API: Cloudflare Workers + Workers Static Assets.
- Database: Cloudflare D1.
- Authentication: Better Auth with native D1 adapter.
- Tests: Vitest with Cloudflare workerd integration; SQLite regression tests.
- Package/runtime tooling: Node.js 22+ and Wrangler 4.

## Repository layout

~~~text
.
├── .github/
│   ├── pull_request_template.md
│   └── workflows/
├── docs/
│   ├── PRD_STOCKMATE.md
│   └── ai-agent/
├── migrations/              # Ordered, immutable SQL migrations
├── src/
│   ├── auth/                # Better Auth configuration
│   ├── database/            # D1 contracts, validation and persistence helpers
│   └── index.ts             # Cloudflare Worker entrypoint
├── tests/
│   ├── d1/                  # workerd/D1 integration tests
│   ├── database/            # SQLite schema regression tests
│   └── unit/                # Pure unit tests
├── package.json
├── tsconfig.json
├── vitest.config.ts
└── wrangler.jsonc
~~~

As frontend and domain implementation begins, keep browser code, Worker/API modules, and shared contracts in separate documented modules. Do not move the tested database/auth files without a dedicated refactor and regression tests. See [repository setup conventions](docs/ai-agent/REPOSITORY_SETUP.md).

## Prerequisites

- Node.js 22 or newer.
- npm.
- Git.

## Local development

~~~bash
npm install
npm run db:migrate:local
npm test
npm run typecheck
npm run dev
~~~

Wrangler local mode uses a local D1 database. The checked-in D1 database ID is a placeholder for local configuration; it is not a provisioned remote database. Do not run remote migration or deployment commands as part of local setup.

## Useful commands

| Command | Purpose |
|---|---|
| npm run dev | Start the Worker locally with Wrangler |
| npm run db:migrate:local | Apply ordered migrations to local D1 |
| npm test | Run the complete Vitest suite |
| npm run test:unit | Run unit tests |
| npm run test:d1 | Run D1/workerd integration tests |
| npm run typecheck | Type-check Worker TypeScript |

## Contribution workflow

1. Start from an up-to-date main.
2. Create a focused branch: task-###/short-description, fix/short-description, or poc/short-description.
3. Make a small, reviewable change and add/update tests.
4. Run tests and type-check locally.
5. Open a pull request to main; include scope, test evidence, migration impact, and deployment impact.
6. Keep the PR draft while work is incomplete; mark it ready only after acceptance criteria and CI pass.
7. Merge only after review/owner approval where required and green required checks.

Never commit credentials, .dev.vars, production data, generated secrets, or local database files. Never edit an already-applied migration; add a new migration instead.

## Product principles

- Authentication is mandatory; there is no Guest Mode.
- All product features are free; security rate limits are not product usage limits.
- Application data is online-only; the Service Worker may cache the app shell/static assets, not private household data.
- D1 is the source of truth; browser code never connects directly to D1.
