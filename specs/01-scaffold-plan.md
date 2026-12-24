# Implementation Plan: Scaffold (milestone 0)

- Spec: `/Users/fede/devel/fclabs/four-banners-game/specs/01-scaffold.md`
- Artifact directory: `/Users/fede/devel/fclabs/four-banners-game/specs/01-scaffold-plan-artifacts/` (every iteration reads it first and updates it last)
- Documentation space: `/Users/fede/devel/fclabs/four-banners-game/docs/` and `/Users/fede/devel/fclabs/four-banners-game/README.md`
- Reference project (read-only, never modify): `/Users/fede/devel/fclabs/la-podrida-game`

A pnpm + Next.js + TypeScript project with an empty page, enforced layer boundaries and a CI workflow.

**Working rules for every iteration**
- Repository root: `/Users/fede/devel/fclabs/four-banners-game`. Work on the local branch `feat/milestones-0-1` (Iteration 1 creates it; the repository has no commits). Never push.
- Run every Node/pnpm command on Node 24: `npx -y -p node@24 -c '<command>'`.
- Do not edit the spec, the plan, or the files in `docs/` that exist today.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.

## Artifact Protocol

Artifact directory: `/Users/fede/devel/fclabs/four-banners-game/specs/01-scaffold-plan-artifacts/`

**Every iteration starts by reading, in this order:**
1. The spec
2. This plan: the whole Artifact Protocol section, the working rules, and its own iteration
3. `<artifacts>/CONTEXT.md`
4. `<artifacts>/DECISIONS.md`
5. `<artifacts>/iterations/`: the two most recent records

If a file above does not exist yet, this is Iteration 1 and it must be created.

**Every iteration ends by writing, before its commit:**
- `CONTEXT.md` rewritten in place (sections: Current state, File map, Public interfaces, Conventions & invariants, Commands, Known gaps)
- `DECISIONS.md` appended with any decision made (`## D-NNN: title (Iteration N)`, Context / Decision / Rejected / Consequences); none is valid, say so in the record
- `iterations/NN-<slug>.md`: criteria results with commands, commit SHA (or "this commit"), files changed, deviations, gotchas, "For the next iteration"

Artifacts are committed in the same commit as the code. Artifacts carry state; this plan and the spec carry authority.

## Execution Order

| Iteration | Depends on | Parallel group | Touches (summary) |
|---|---|---|---|
| 1 | — | — | package, configs, `app/`, `src/`, `scripts/` |
| 2 | 1 | — | ESLint rule, `eslint.config.mjs`, tests |
| 3 | 2 | — | CI workflow, README, `docs/development.md` |

No safe parallelism: each iteration needs the previous one.

## Iteration 1: Toolchain and empty app

**Goal**: A committed project that installs, typechecks, lints, tests, builds and serves `/`.

**Depends on**: none. **Parallel group**: none.

**Touches**: `package.json`, `pnpm-lock.yaml`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`, `vitest.config.ts`, `vitest.sim.config.ts`, `.gitignore`, `.nvmrc`, `app/`, `src/`, `scripts/`, `tests/`.

**Reads**: protocol files, and the matching config files of the reference project.

**Scope**:
- Create branch `feat/milestones-0-1`; create the artifact directory, `CONTEXT.md`, `DECISIONS.md`.
- `package.json` per spec "Data & Interfaces": name `four-banners-game`, private, `type: module`, `packageManager: pnpm@10.15.1`, `engines.node`, scripts `dev`, `build`, `start`, `typecheck`, `lint`, `format`, `test`, `test:sim`, with the reference's script commands. Exact versions, taken from the reference: `next`, `react`, `react-dom`; dev: `typescript`, `eslint`, `@eslint/js`, `typescript-eslint`, `@next/eslint-plugin-next`, `eslint-config-prettier`, `prettier`, `vitest`, `vite`, `@types/node`, `@types/react`, `@types/react-dom`. Do not add `zod` or `@noble/hashes` (nothing imports them yet). Add `pnpm-workspace.yaml` only if pnpm requires build-script approval settings (check the reference).
- Configs following the reference (FR-002 to FR-005): one Vitest project, `tests/unit/**/*.test.ts`; `vitest.sim.config.ts` with `tests/sim/**/*.test.ts` and `passWithNoTests`. `.prettierignore` excludes `docs/`, `specs/`, `pnpm-lock.yaml`, `.next/`, `coverage/`. ESLint config without the boundary rule yet (Iteration 2 adds it).
- `app/layout.tsx` (`lang="es"`, title "Four Banners") and `app/page.tsx` showing "Four Banners". No fonts, CSS tokens or themes.
- A tracked `.gitkeep` in each of `src/domain`, `src/engine`, `src/players`, `src/service`, `src/state`, `src/storage`, `scripts`.
- One real unit test in `tests/unit/` (for example that `package.json` dependency versions all match `X.Y.Z`, NFR-001).
- `.gitignore` per FR-013.
- Commit includes the existing `docs/` and `specs/` (spec D-7).

**Success criteria** (run after committing, in a fresh `git clone` into a temporary directory where the VC says so):
- VC-001: `pnpm install --frozen-lockfile` exits 0 in a fresh clone; versions match `X.Y.Z`.
- VC-002: `pnpm typecheck` exits 0; temporary `const n: number = 'x'` in `src/domain/` makes it fail.
- VC-003: `pnpm lint` exits 0; a temporary badly formatted `.ts` file makes it fail.
- VC-004: `pnpm test` runs at least one test and exits 0; a temporary failing test makes it fail.
- VC-005: `pnpm test:sim` exits 0 with none; a temporary failing sim test makes it fail.
- VC-006: `pnpm build` and `pnpm start`, `GET /` returns 200 with `lang="es"` and "Four Banners".
- VC-007: `git ls-files` shows a file under each folder of FR-008.
- VC-013: `pnpm dev` answers `GET /` with 200; `pnpm format` fixes a temporary badly formatted file and `pnpm lint` then exits 0.
- All temporary files removed, servers stopped, artifacts written per the protocol.

**Hands off**: scripts, Node invocation, Vitest include globs, the `eslint.config.mjs` block order.

**Commit message**: `Scaffold the Next.js and TypeScript toolchain with an empty app`

---

## Iteration 2: Layer boundaries

**Goal**: `pnpm lint` enforces BR-001, BR-002 and BR-003.

**Depends on**: 1. **Parallel group**: none.

**Touches**: `tools/eslint-rules/layer-boundaries.mjs`, `eslint.config.mjs`, `tests/unit/layer-boundaries.test.ts`.

**Reads**: protocol files; reference `tools/eslint-rules/layer-boundaries.mjs`, `eslint.config.mjs`, `tests/unit/layer-boundaries.test.ts`.

**Scope**:
- Port the rule and extend it (spec, paragraph after BR-003): (a) `fs`/`node:fs` imports from the UI (`app/**` except `app/api/**`) are errors; (b) core layers (`domain`, `engine`, `players`) may not import any internal path outside their allowed layers, including `src/config`, files directly in `src/`, `app/`, `scripts/`, `tests/`.
- No `score` layer. Matrix per BR-001 and BR-002; externals for core layers: `zod`, `@noble/hashes`.
- Tests lint sample sources through the project's `eslint.config.mjs` (ESLint Node API, `lintText` with a `filePath`), not their own options.
- Artifacts per the protocol.

**Success criteria**:
- VC-008, VC-009, VC-010: every case listed in the spec is a test, and `pnpm test` passes. Also cover: `src/x.ts` → `./service/y` is an error, `src/x.ts` → `./engine/y` is not.
- A temporary violating file makes `pnpm lint` exit non-zero with a message naming the import (FR-009); remove it.
- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` exit 0.
- Artifacts written per the protocol.

**Hands off**: the layer matrix and where to change it.

**Commit message**: `Enforce layer boundaries with a local ESLint rule`

---

## Iteration 3: CI workflow and documentation

**Goal**: CI workflow in place and the project documented.

**Depends on**: 2. **Parallel group**: none.

**Touches**: `.github/workflows/ci.yml`, `README.md`, `docs/development.md`.

**Reads**: protocol files, every iteration record; reference `.github/workflows/ci.yml`.

**Scope**:
- `.github/workflows/ci.yml` per FR-010, FR-011, NFR-002: the reference workflow without its `docker` job; `gate` named `CI gate`, needs `check` and `sim`.
- `README.md` per FR-014: what the game is, links to `docs/four-banners-rules.md`, `docs/implementation-plan.md`, `docs/ui-design.md`, the Node version, the scripts.
- `docs/development.md`, synthesised from `CONTEXT.md`, `DECISIONS.md`, the iteration records and the spec: setup and commands, folder layout, the layer rules and why, CI, known limits (dynamic imports unchecked; hosted CI not yet observed). No references to the spec, plan or artifacts; organised by reader need. Link it from the README.
- Artifacts per the protocol.

**Success criteria**:
- VC-011: inspect the workflow (no committed test, no YAML dependency); every `pnpm` command in it exits 0 when run in order on a fresh clone.
- VC-012: run the gate step's script once with sample `needs` JSON: all `success` exits 0; each of `failure`, `cancelled`, `skipped` exits non-zero.
- VC-014: in a fresh clone, after `pnpm build` and `pnpm test`, `git status --porcelain` is empty; README has the FR-014 items; links resolve.
- Every command in `docs/development.md` was run and worked; each `DECISIONS.md` entry is reflected or judged internal.
- Artifacts written per the protocol.

**Hands off**: nothing further in this milestone.

**Commit message**: `Add CI workflow and development documentation`

---

## Final Verification

| Requirement | VC(s) | Iteration |
|---|---|---|
| FR-001, NFR-001 | VC-001 | 1 |
| FR-002 to FR-005 | VC-002 to VC-005 | 1 |
| FR-006, FR-007 | VC-006 | 1 |
| FR-008 | VC-007 | 1 |
| FR-012 | VC-013 | 1 |
| FR-009, BR-001 to BR-003 | VC-008 to VC-010 | 2 |
| FR-010, NFR-002 | VC-011 | 3 |
| FR-011 | VC-012 | 3 |
| FR-013, FR-014 | VC-014 | 3 |

**Artifact check**: `CONTEXT.md` describes the shipped scaffold, `DECISIONS.md` covers non-obvious choices, one record per iteration.

**Documentation check**: `README.md` and `docs/development.md` stand alone.

**Final acceptance test**: fresh clone, then `pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm test && pnpm test:sim && pnpm build`, all on Node 24.
