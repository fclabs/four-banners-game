# Context

## Current state
Iteration 1 done: toolchain and an empty Next.js app on branch `feat/milestones-0-1` (never pushed).
No game code. Layer boundaries are not enforced yet (Iteration 2); no CI, README or
`docs/development.md` yet (Iteration 3).

## File map
- `package.json`, `pnpm-lock.yaml`: exact-pinned dependencies, scripts.
- `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`,
  `vitest.config.ts`, `vitest.sim.config.ts`, `.gitignore`, `.nvmrc`.
- `app/layout.tsx` (`lang="es"`, title "Four Banners"), `app/page.tsx` (heading "Four Banners").
- `src/{domain,engine,players,service,state,storage}/`, `scripts/`: empty (`.gitkeep`).
- `tests/unit/dependency-versions.test.ts`: every direct dependency is `X.Y.Z`.

## Public interfaces
- Scripts: `dev`, `build`, `start`, `typecheck` (`next typegen && tsc --noEmit`),
  `lint` (ESLint zero warnings + Prettier check), `format`, `test`, `test:sim`.
- Import alias `@/*` → repository root (TypeScript and both Vitest configs).

## Conventions & invariants
- Vitest: `pnpm test` runs `tests/unit/**/*.test.ts`; `test:sim` runs `tests/sim/**/*.test.ts`
  and passes with none. Keep `resolve` and `environment` in sync between the two configs.
- `eslint.config.mjs` block order: global ignores, JS, TypeScript, Next (`app/**`),
  `eslint-config-prettier` last. New rule blocks go before the Prettier block.
- Prettier skips `docs/`, `specs/`, `pnpm-lock.yaml`, `.next/`, `coverage/`.

## Commands
Node 24 is required: `npx -y -p node@24 -c 'pnpm <script>'`.
Install: `pnpm install --frozen-lockfile`.

## Known gaps
- No layer-boundary rule, CI, README or developer documentation yet.
- `tests/sim/` does not exist until a simulation test is added.
