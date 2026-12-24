# Context

## Current state
Scaffold (milestone 0) complete: all three iterations done on branch `feat/milestones-0-1` (never
pushed). Toolchain, empty Next.js app, layer boundaries, CI workflow and documentation. No game
code. The CI workflow has not run on GitHub yet (needs a push and a pull request).

## File map
- `package.json`, `pnpm-lock.yaml`: exact-pinned dependencies, scripts.
- `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`,
  `vitest.config.ts`, `vitest.sim.config.ts`, `.gitignore`, `.nvmrc`.
- `.github/workflows/ci.yml`: pull-request jobs `check` and `sim`, plus `gate` (`CI gate`).
- `README.md`, `docs/development.md`: overview and developer guide.
- `tools/eslint-rules/layer-boundaries.mjs`: local rule `layer-boundaries/imports`.
- `app/layout.tsx` (`lang="es"`, title "Four Banners"), `app/page.tsx` (heading "Four Banners").
- `src/{domain,engine,players,service,state,storage}/`, `scripts/`: empty (`.gitkeep`).
- `tests/unit/dependency-versions.test.ts`: every direct dependency is `X.Y.Z`.
- `tests/unit/layer-boundaries.test.ts`: fixtures linted through `eslint.config.mjs`.

## Public interfaces
- Scripts: `dev`, `build`, `start`, `typecheck` (`next typegen && tsc --noEmit`),
  `lint` (ESLint zero warnings + Prettier check), `format`, `test`, `test:sim`.
- Import alias `@/*` → repository root (TypeScript and both Vitest configs).

## Conventions & invariants
- Vitest: `pnpm test` runs `tests/unit/**/*.test.ts`; `test:sim` runs `tests/sim/**/*.test.ts`
  and passes with none. Keep `resolve` and `environment` in sync between the two configs.
- `eslint.config.mjs` block order: global ignores, JS, TypeScript, Next (`app/**`), layer
  boundaries, `eslint-config-prettier` last. New rule blocks go before the Prettier block.
- Layer matrix: `LAYER_BOUNDARIES` in `eslint.config.mjs` (change it there, and add fixtures).
  - `domain` imports only itself; `engine` and `players` also `domain`. These core layers may use
    only `zod` and `@noble/hashes` from packages, and no other internal path.
  - `state` → `storage`, `domain`; `storage` → `domain`, `engine`, `players`, `state`;
    `service` → all. Files outside every layer in `src/` → all but `service`.
  - `fs`/`node:fs`: only `src/storage`, among `src/` and `app/`.
  - `app/**` (not `app/api/**`, which is exempt): type-only imports from `src/domain` only.
- Every new CI job must be added to `gate`'s `needs`.
- Keep `docs/development.md` in step when scripts, layers or CI change.
- Prettier skips `docs/`, `specs/`, `pnpm-lock.yaml`, `.next/`, `coverage/`.

## Commands
Node 24 is required: `npx -y -p node@24 -c 'pnpm <script>'`.
Install: `pnpm install --frozen-lockfile`.

## Known gaps
- Hosted CI not yet observed; branch protection not configured (out of scope).
- The boundary rule does not check dynamic `import()` or `require()` (spec), nor `app/api/`,
  `scripts/` or `tests/`.
- `tests/sim/` does not exist until a simulation test is added.
