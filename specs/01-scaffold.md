# Spec 01: Scaffold (milestone 0)

Source: [implementation plan](../docs/implementation-plan.md) §2, §7, §8. Reference project: `la-podrida-game`.

## Purpose

Give the Four Banners repository a working toolchain, enforced layer boundaries and a CI workflow on an empty app, so that later milestones only add product code. It serves the developers and AI agents who build those milestones.

## Scope

**In**
- A pnpm project: TypeScript (strict), Next.js App Router, React, Vitest, ESLint, Prettier.
- One placeholder page at `/`.
- The source folder layout of plan §2.
- A local ESLint rule that enforces the layer boundaries, with tests.
- A GitHub Actions CI workflow.
- `.gitignore`, `.nvmrc`, `README.md`.

**Out**
- Game code of any kind (milestone 1 onwards).
- Dockerfile, image publishing, GHCR workflow (milestone 6).
- Design tokens, fonts, themes, CSS Modules components (milestone 5).
- API routes, storage, retention job (milestone 3).
- Branch protection and any other repository settings.
- UI test setup (jsdom, Testing Library); milestone 4 adds it.

## Actors

| Actor | Description | Permissions |
|---|---|---|
| Developer | A person or AI agent working in the repository | Runs every script |
| CI | GitHub Actions on pull requests | Read access to repository contents only |

## Functional Requirements

- **FR-001 (Must)**: Given a clean clone and Node 24, when the developer runs `pnpm install --frozen-lockfile`, then it exits 0.
- **FR-002 (Must)**: Given an installed clone, when the developer runs `pnpm typecheck`, then TypeScript in strict mode checks `app/`, `src/`, `tests/`, `scripts/` and root `*.ts` files and exits 0.
- **FR-003 (Must)**: Given an installed clone, when the developer runs `pnpm lint`, then ESLint (zero warnings allowed) and the Prettier check run and exit 0. `docs/` and `specs/` are not format-checked.
- **FR-004 (Must)**: Given an installed clone, when the developer runs `pnpm test`, then Vitest runs `tests/unit/**/*.test.ts` and exits 0.
- **FR-005 (Must)**: Given no file matches `tests/sim/**/*.test.ts`, when the developer runs `pnpm test:sim`, then it exits 0. Matching files are run.
- **FR-006 (Must)**: Given an installed clone, when the developer runs `pnpm build`, then Next.js produces a production build and exits 0.
- **FR-007 (Must)**: Given the production build is started with `pnpm start`, when a client requests `GET /`, then the response is 200, its `<html>` has `lang="es"`, and the body contains the text "Four Banners".
- **FR-008 (Must)**: Given the repository, then these folders exist and are tracked by git: `app/`, `src/domain/`, `src/engine/`, `src/players/`, `src/service/`, `src/state/`, `src/storage/`, `scripts/`.
- **FR-009 (Must)**: Given a source file breaking BR-001, BR-002 or BR-003, when lint runs, then `pnpm lint` reports an error naming the offending import.
- **FR-010 (Must)**: Given a pull request, when CI runs, then one job checks out the code, sets up pnpm from `packageManager` and Node from `.nvmrc`, and runs install (frozen lockfile), typecheck, lint, test and build; a second job does the same setup and install, then `test:sim`.
- **FR-011 (Must)**: Given the CI jobs have finished, then a final job named `CI gate` succeeds only if every other job succeeded; a failed, cancelled or skipped job makes it fail.
- **FR-012 (Must)**: Given an installed clone, when the developer runs `pnpm dev`, then `GET /` on the dev server returns 200; when they run `pnpm format`, then Prettier rewrites files so that the Prettier check passes.
- **FR-013 (Must)**: Given a build and test run, then `git status` shows no generated files: `.gitignore` excludes `node_modules/`, `.next/`, `next-env.d.ts`, `*.tsbuildinfo`, `coverage/`, `.data/` and `.env*`.
- **FR-014 (Should)**: `README.md` says what the game is, links the three files in `docs/`, and lists the Node version and the scripts.

## Business Rules

- **BR-001 (core imports)**: Within the repository, `src/domain` imports only itself, and `src/engine` and `src/players` import only themselves and `src/domain`; every other internal path (`src/config`, files directly in `src/`, `app/`, `scripts/`, `tests/`) is forbidden to these three layers. From packages, these three layers may import only `zod` and `@noble/hashes`, including subpaths; Node built-ins are not allowed. Rationale: the engine and strategies must stay pure, and a strategy must not be able to reach the game state. Exception: none.
- **BR-002 (outer layers)**: `src/state` may import `storage` and `domain`. `src/storage` may import `domain`, `engine`, `players` and `state`. `src/service` may import every other layer, and no layer imports `service`. Only `src/storage` may import `fs` / `node:fs` (including subpaths) within `src/` and the UI. Files directly in `src/` may import any layer except `service`. Rationale: I/O stays at the edge. Exception: `app/api/**` is outside these rules.
- **BR-003 (UI imports)**: Files under `app/`, except `app/api/**`, may only use type-only imports (`import type`, `export type`, or all specifiers marked `type`) from `src/`, and only from `src/domain`. Rationale: the browser renders and never decides. Exception: none.

The rule is ported from `la-podrida-game` (`tools/eslint-rules/layer-boundaries.mjs`) and must be extended: the original does not report `fs` imports from the UI, nor core-layer imports of internal paths outside the layers. It checks static `import` and `export … from` declarations; dynamic `import()` and `require()` are not checked.

ESLint, Prettier, TypeScript, Vitest and CI configuration otherwise follow `la-podrida-game`: `@eslint/js` recommended, `typescript-eslint` recommended, Next `core-web-vitals` for `app/`, `eslint-config-prettier` last, the same `.prettierrc.json`, the same action versions on `ubuntu-latest`; without its Docker job, UI test project and ML entries.

## Non-Functional Requirements

- **NFR-001**: Every direct dependency is pinned to an exact version and `pnpm-lock.yaml` is committed.
- **NFR-002**: Each CI job has a timeout of at most 25 minutes, and the workflow token has `contents: read` only.

## Data & Interfaces

| Item | Value |
|---|---|
| Scripts | `dev`, `build`, `start`, `typecheck`, `lint`, `format`, `test`, `test:sim` |
| Node | `>=24 <25` (`engines`), `.nvmrc` = `24` |
| Package manager | `pnpm@10.15.1` (`packageManager`) |
| Import alias | `@/*` maps to the repository root, in both TypeScript and Vitest |
| Dependency versions | Those of `la-podrida-game` for the packages both use |

## Verification Criteria

Commands run on Node 24 from the repository root unless stated (on the development machine: `npx -y -p node@24 -c '<command>'`). A "fresh clone" is a `git clone` of the local branch; committing to a local feature branch is allowed for this. The scaffold's commits include the existing `docs/` and `specs/` folders, and VC-014 is run in a fresh clone.

- **VC-001** (FR-001, NFR-001): fresh clone, `pnpm install --frozen-lockfile` → exit 0; every `package.json` dependency version matches `X.Y.Z`.
- **VC-002** (FR-002): `pnpm typecheck` → exit 0. A temporary file in `src/domain` with `const n: number = 'x'` → non-zero exit.
- **VC-003** (FR-003): `pnpm lint` → exit 0 with `docs/` unchanged. A temporary badly formatted `.ts` file → non-zero exit.
- **VC-004** (FR-004): `pnpm test` → exit 0 with at least one test run. A temporary failing test → non-zero exit.
- **VC-005** (FR-005): `pnpm test:sim` with no sim tests → exit 0. A temporary failing sim test → non-zero exit.
- **VC-006** (FR-006, FR-007): `pnpm build`, `pnpm start`, `GET /` → 200, `lang="es"`, contains "Four Banners".
- **VC-007** (FR-008): `git ls-files` → at least one tracked file under each listed folder.
- **VC-008** (FR-009, BR-001): automated tests lint sample sources: `engine` → `players`, `players` → `engine`, `domain` → `engine`, `engine` → `node:crypto`, `engine` → `react`, `engine` → `../../scripts/x`, `engine` → `../config` are errors, and so is `export … from` of a forbidden path; `engine` → `../domain/x`, `engine` → `@/src/domain/x`, `players` → `zod`, `engine` → `@noble/hashes/sha2.js` are not. The tests use the project's `eslint.config.mjs`, not their own options.
- **VC-009** (FR-009, BR-002): automated tests: `engine` → `service`, `storage` → `service`, `service` → `node:fs`, `state` → `engine`, `app/page.tsx` → `node:fs` are errors; `storage` → `node:fs/promises` and `service` → `../engine/x`, `state` → `../storage/x`, `storage` → `../state/x` are not.
- **VC-010** (FR-009, BR-003): automated tests: from `app/`, a value import from `src/domain` and a type import from `src/engine` are errors; `import type` from `src/domain` is not; the same value import from `app/api/` is not.
- **VC-011** (FR-010, FR-011, NFR-002): a one-off inspection of `.github/workflows/ci.yml` (no committed test, no YAML dependency) shows the pull-request trigger, both jobs with the listed steps, `CI gate` needing both with `if: always()`, timeouts ≤ 25 and `contents: read`; every `pnpm` command in the workflow exits 0 when run locally in order on a fresh clone.
- **VC-012** (FR-011): the gate step's shell script, run with sample `needs` JSON, exits 0 when every result is `success` and non-zero when any is `failure`, `cancelled` or `skipped`.
- **VC-013** (FR-012): `pnpm dev`, `GET /` → 200. A badly formatted temporary file, then `pnpm format`, then `pnpm lint` → exit 0.
- **VC-014** (FR-013, FR-014): after `pnpm build` and `pnpm test`, `git status --porcelain` is empty; `README.md` contains the items of FR-014.

A run on GitHub's hosted runners needs a push and a pull request, which need the owner's confirmation, so it is not part of this spec's verification (decision D-4).

## Decisions taken by delegation

The owner asked the orchestrator to answer open points with its own judgement. Each is already folded into the text above; change any of them by editing the spec before the code is built on further.

| ID | Question | Decision |
|---|---|---|
| D-1 | Node version, given 22 on the development machine? | Node 24, as `la-podrida-game`; verify with a Node 24 binary |
| D-2 | Include a Dockerfile now? | No, milestone 6 |
| D-3 | Include simulation in CI before there is anything to simulate? | Yes, the job exists and passes with no tests |
| D-4 | How is "CI passes" checked without pushing? | Locally, command by command; the hosted run is observed when a pull request is opened |
| D-5 | Base path setting as in La Podrida? | No; the deploy repository can ask for it in milestone 6 |
| D-6 | What does the empty app show? | The name "Four Banners" only |
| D-7 | Are `docs/` and `specs/` committed with the scaffold? | Yes, on a local branch; nothing is pushed |

## Open Questions

None.

## Assumptions

- The repository stays a single package (no workspace split).
- `la-podrida-game`'s pinned versions install and work together, since that project runs on them.
