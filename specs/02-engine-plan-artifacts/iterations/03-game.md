# Iteration 3: Game flow and views

## Criteria results
Commands run as `npx -y -p node@24 -c '<command>'`.

| Criterion | Result | Evidence (`tests/unit/`) |
|---|---|---|
| VC-101 | PASS | `game-setup.test.ts`, N = 2 to 6 |
| VC-102 | PASS | `game-setup.test.ts` |
| VC-103 | PASS | `game-setup.test.ts`, "dealing": computed and literal fixture, later rounds |
| VC-105 | PASS | `game-moves.test.ts`, "currentActor" |
| VC-106 | PASS | `game-moves.test.ts`, "legalMoves" |
| VC-108 | PASS | `game-moves.test.ts`, frozen state |
| VC-109 | PASS | `game-moves.test.ts`, reason precedence |
| VC-110 | PASS | `game-flow.test.ts`, expected events at every placement |
| VC-111 | PASS | `game-flow.test.ts`; `rankScores([5,3,5])` in `ranking.test.ts` |
| VC-112 | PASS | `view.test.ts`, full games at N = 2 to 6 |
| VC-113 | PASS | `game-moves.test.ts`, seats -1, N and 0.5 |
| VC-120 | PASS | `game-flow.test.ts`, JSON round trip at N = 2 to 6 |
| VC-123 | PASS | `game-flow.test.ts`, exact events and fields at N = 2 to 6 |
| `pnpm typecheck`, `lint`, `test`, `build` | PASS | exit 0; 11 files, 138 tests |
| Artifacts written | PASS | this directory |

The VC-103 fixture (seed `fixture`, 3 seats) came from a throwaway script that applies FR-103 and
FR-104 with the reference project's `rng.ts`, not with this engine.

## Files changed
- `src/engine/{errors,game,view,index}.ts` (new).
- `tests/support/{random-game,freeze}.ts` (new).
- `tests/unit/{game-setup,game-moves,game-flow,view}.test.ts` (new); `battle.test.ts` now imports
  the shared `deepFreeze`.
- `specs/02-engine-plan-artifacts/`: context, decisions, this record.

## Deviations
None.

## Gotchas
- A round's last `applyMove` returns a state already dealt for the next round: check the battle
  against the state before the move.

## For the next iteration
- `playRandomGame` in `tests/support/random-game.ts` can drive `tests/sim/`; it yields every step
  with the state before and after. The piles of a finished round are only in the `pile-revealed`
  events (except after the last round).
- `structuredClone` is used in `game.ts`; it is not one of the forbidden globals.
