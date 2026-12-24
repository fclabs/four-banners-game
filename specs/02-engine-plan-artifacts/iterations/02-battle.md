# Iteration 2: Battle resolution and ranking

## Criteria results
Commands run as `npx -y -p node@24 -c '<command>'`.

| Criterion | Result | Evidence |
|---|---|---|
| VC-114 | PASS | `pnpm test`, `tests/unit/battle.test.ts`: rules example plus a second pile |
| VC-115 | PASS | same file: lone card, trump over lead suit, piles 5 and 6 for each lead suit |
| VC-116 | PASS | same file, "next leader": both cases on a pile followed by another |
| VC-117 | PASS | same file: table of invalid inputs |
| `rankScores([5,3,5])` | PASS | `tests/unit/ranking.test.ts` |
| BR-107 (frozen input) | PASS | both test files |
| `pnpm typecheck` | PASS | exit 0 |
| `pnpm lint` | PASS | exit 0 |
| `pnpm test` | PASS | exit 0, 7 files, 93 tests |
| Artifacts written | PASS | this directory |

`pnpm build` (not required here) also exits 0.

## Files changed
- `src/engine/battle.ts`, `src/engine/ranking.ts` (new).
- `tests/unit/battle.test.ts`, `tests/unit/ranking.test.ts` (new).
- `specs/02-engine-plan-artifacts/`: context, decisions, this record.

## Deviations
None.

## Gotchas
None.

## For the next iteration
- Call `resolveBattle(state.piles, state.trumps, (dealer + 1) % N)`. `PileResult` carries what
  `pile-revealed` (except `cards`), `position-resolved` and `pile-completed` need.
- `src/engine/index.ts` must export `resolveBattle` and `rankScores`.
