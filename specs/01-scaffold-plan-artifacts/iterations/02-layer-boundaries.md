# Iteration 2: Layer boundaries

Commit: this commit.

## Criteria
All run on Node 24 (`npx -y -p node@24 -c '<command>'`) in the working tree.

| Criterion | Command | Result |
|---|---|---|
| VC-008, VC-009, VC-010, `src/x.ts` cases | `pnpm test` (43 tests) | PASS |
| FR-009 | `pnpm lint` with `src/engine/zz-violation.ts` importing `../players/y`: exit 1, names it | PASS |
| Typecheck | `pnpm typecheck` | PASS |
| Lint | `pnpm lint` | PASS |
| Tests | `pnpm test` | PASS |
| Build | `pnpm build` | PASS |

The temporary file was removed.

## Files changed
`tools/eslint-rules/layer-boundaries.mjs` (new), `eslint.config.mjs`,
`tests/unit/layer-boundaries.test.ts` (new), these artifacts.

## Deviations
None. Decision D-003 covers a point the spec leaves implicit.

## Gotchas
- The reference rule skips imports of `src` itself (`@/src`) and of non-layer paths from core
  layers; the ported rule reports both for core layers, and `@/src` from the UI.
- The shell is zsh: a command prefix stored in a variable is not word-split; use a function.

## For the next iteration
- The layer matrix is `LAYER_BOUNDARIES` in `eslint.config.mjs`; `CONTEXT.md` summarises it for
  `docs/development.md`. Document that dynamic imports are unchecked.
- `pnpm lint` and `pnpm test` already cover the rule; CI needs no extra step.
