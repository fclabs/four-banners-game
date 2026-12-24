# Context

## Current state
Iterations 1 and 2 done on branch `feat/milestones-0-1` (never pushed): toolchain, empty Next.js
app, and layer boundaries enforced by `pnpm lint`. No game code; no CI, README or
`docs/development.md` yet (Iteration 3).

## File map
- `package.json`, `pnpm-lock.yaml`: exact-pinned dependencies, scripts.
- `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`,
  `vitest.config.ts`, `vitest.sim.config.ts`, `.gitignore`, `.nvmrc`.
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
- Prettier skips `docs/`, `specs/`, `pnpm-lock.yaml`, `.next/`, `coverage/`.

## Commands
Node 24 is required: `npx -y -p node@24 -c 'pnpm <script>'`.
Install: `pnpm install --frozen-lockfile`.

## Known gaps
- No CI, README or developer documentation yet.
- The boundary rule does not check dynamic `import()` or `require()` (spec).
- `tests/sim/` does not exist until a simulation test is added.
