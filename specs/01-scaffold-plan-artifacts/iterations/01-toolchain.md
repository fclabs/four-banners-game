# Iteration 1: Toolchain and empty app

Commit: this commit.

## Criteria
All run on Node 24 (`npx -y -p node@24 -c '<command>'`); VC-001 to VC-007 and VC-013 in a fresh
clone of the branch.

| VC | Command | Result |
|---|---|---|
| VC-001 | `pnpm install --frozen-lockfile`; version check by `pnpm test` | PASS |
| VC-002 | `pnpm typecheck`; again with `const n: number = 'x'` in `src/domain/` | PASS |
| VC-003 | `pnpm lint`; again with a badly formatted `.ts` file | PASS |
| VC-004 | `pnpm test`; again with a failing test | PASS |
| VC-005 | `pnpm test:sim`; again with a failing sim test | PASS |
| VC-006 | `pnpm build`, `pnpm start`, `GET /` → 200, `lang="es"`, "Four Banners" | PASS |
| VC-007 | `git ls-files` per FR-008 folder | PASS |
| VC-013 | `pnpm dev` `GET /` → 200; `pnpm format` then `pnpm lint` | PASS |

Temporary files removed and servers stopped.

## Files changed
Root configs, `package.json`, `pnpm-lock.yaml`, `app/`, `src/`, `scripts/`, `tests/unit/`,
these artifacts, and the pre-existing `docs/` and `specs/` (spec D-7).

## Deviations
None.

## Gotchas
- The reference has no `start` script; `next start` was added as the spec requires it.
- `next typegen` / `next build` generate `next-env.d.ts` and `.next/`, both ignored.

## For the next iteration
- Insert the boundary rule block in `eslint.config.mjs` before the Prettier block and update
  the header comment's block list.
- `tools/` does not exist yet; `eslint .` will lint it once created.
- Unit tests must live under `tests/unit/` to run.
