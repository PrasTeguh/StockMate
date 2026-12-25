# TASK-004 — GitHub Repository Setup

**Status:** IN_PROGRESS  
**Phase:** 0 — Project Foundation  
**PRD:** [PRD v3.1](../PRD_STOCKMATE.md), TASK-004 — GitHub Repository Setup  
**Architecture:** [TASK-002](./ARCHITECTURE.md) — DONE / LOCKED  
**Database:** [TASK-003](./DATABASE_PLAN.md) — DONE / LOCKED

## 1. Purpose

Establish a predictable repository layout, developer entry points, contribution conventions, and project README before application implementation begins.

## 2. Current repository structure

~~~text
.
├── .github/
│   ├── pull_request_template.md
│   └── workflows/
├── docs/
│   ├── PRD_STOCKMATE.md
│   └── ai-agent/
├── migrations/
├── src/
│   ├── auth/
│   ├── database/
│   └── index.ts
├── tests/
│   ├── d1/
│   ├── database/
│   └── unit/
├── package.json
├── tsconfig.json
├── vitest.config.ts
└── wrangler.jsonc
~~~

### Folder ownership

| Path | Responsibility |
|---|---|
| src/index.ts | Cloudflare Worker entrypoint and top-level request composition |
| src/auth/ | Better Auth configuration and auth integration |
| src/database/ | D1 schema-adjacent contracts, data validation, backup/restore helpers |
| migrations/ | Ordered SQL migrations; never rewrite an applied migration |
| tests/unit/ | Pure deterministic unit tests |
| tests/d1/ | Cloudflare workerd/D1 integration tests |
| tests/database/ | SQLite schema regression checks |
| docs/ai-agent/ | Task plans, decisions, progress and operational runbooks |
| .github/workflows/ | Automated validation and CI |

As the application is implemented, add clear subfolders for browser assets and Worker domain/API modules. Keep the current tested modules in place until a planned refactor has passing regression coverage. Do not add empty placeholder folders merely to anticipate future work.

## 3. Toolchain

- Node.js 22+.
- npm package manager.
- Wrangler 4 for local Worker/D1 development.
- TypeScript strict mode for Worker contracts.
- Vitest + Cloudflare Vitest plugin for unit and workerd/D1 tests.
- Better Auth version pinned to 1.7.31 pending an explicit dependency-upgrade task/review.

Wrangler is the single Cloudflare CLI. The configuration declares the Worker entrypoint, nodejs_compat, compatibility date, D1 binding, and migration directory. The D1 ID is a local placeholder; remote resources are not provisioned.

## 4. Branch and pull-request strategy

- main: stable integration branch; do not use for routine feature work.
- task-###/short-description: planned task work.
- fix/short-description: focused defect corrections.
- poc/short-description: isolated experiments that must not be treated as production code.
- Pull requests target main; use Draft while incomplete.
- Require CI and review before merge. Obtain explicit owner approval for product decisions, schema acceptance, destructive changes, and production-impacting actions.
- Prefer squash merge for a focused, traceable task PR.
- Keep commits scoped and descriptive. Include test evidence and note migration/API/security impact in PR descriptions.
- Do not merge failing or unreviewed migrations. Never edit an applied migration; create a forward migration.

## 5. Local developer workflow

~~~bash
npm install
npm run db:migrate:local
npm test
npm run typecheck
npm run dev
~~~

Use local D1/workerd only for development and tests. Do not put production secrets in the repository. Use an ignored local .dev.vars file only when a future task requires local Worker secrets; document required variable names in a safe example file without real values.

## 6. Security and repository hygiene

- Ignore node_modules/, .wrangler/, .dev.vars*, .env*, local SQLite/D1 files, coverage and build output.
- Do not commit passwords, tokens, private keys, push endpoints, encryption keys, backup payloads, or production data.
- Keep auth/session/push secrets out of logs and fixtures.
- Keep migrations ordered and immutable after application.
- Review dependency changes and pin auth/runtime-sensitive versions.
- CI must not use remote Cloudflare bindings.

## 7. Acceptance checklist

- [x] Repository README describes product, stack, structure, local setup, and contribution workflow.
- [x] Existing source/test/migration layout is documented.
- [x] Branch and pull-request conventions are documented.
- [x] Wrangler project metadata is named for StockMate and points at the Worker entrypoint.
- [x] Node/npm scripts provide repeatable local development, local migration, tests, and type-check.
- [x] Ignore rules and editor defaults protect local secrets and generated files.
- [ ] CI passes on the TASK-004 branch.
- [ ] Owner accepts the repository setup and PR is merged to main.

## 8. Scope boundaries

TASK-004 sets repository conventions only. It does not implement UI screens, application API routes, authentication UX, production Cloudflare resources, production secrets, deployment, or APK packaging. Those belong to later tasks.
