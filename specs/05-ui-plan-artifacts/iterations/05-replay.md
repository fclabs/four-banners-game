# Iteration 5: Replay and battle

## Success criteria

All commands run with Node 24 (`npx -y -p node@24 -c '…'`). Final run: 45 files, 737 tests.

| Criterion | Result | Command |
|---|---|---|
| VC-502, replay from an empty table, no GET (`replay.test.tsx`) | PASS | `pnpm test` |
| VC-515, pending move (`moves.test.tsx`) and replay (`replay.test.tsx`) | PASS | `pnpm test` |
| VC-521 (`replay.test.tsx`) | PASS | `pnpm test` |
| VC-522, totals in the side panel; round points at state level (`replay.test.tsx`) | PASS | `pnpm test` |
| VC-523, state level (`replay.test.tsx`, `game-state.test.ts`) | PASS | `pnpm test` |
| Earlier VCs | PASS | `pnpm test` |
| Types | PASS | `pnpm typecheck` |
| Lint and format | PASS | `pnpm lint` |
| Build | PASS | `pnpm build` |
| Artifacts written | PASS | this directory |

Failures on the way, fixed before the final run of all checks: three `moves.test.tsx` cases and the
first VC-502 test (test timing and test setup), and Prettier on `replay.test.tsx`.

## Files

- Changed: `app/_client/{battlefield,game-page}.tsx`, their CSS Modules,
  `app/_client/{copy,game-state,table-model}.ts`, `tests/ui/moves.test.tsx`.
- Added: `app/_client/replay.ts`, `app/_client/side-panel.tsx` (+ css), `tests/ui/replay.test.tsx`.

## Deviations

- The side panel (totals only) is here rather than in Iteration 6 (D-015).
- Added copy: `Batalla: pila p` is from the spec; the result panel texts, `Puntos`, and the winning
  card's accessible name `p: carta, gana <name>` are not named by it.

## Gotchas

- Nothing of this was checked in a real browser: the two-column grid, the 18 px pawn on a card and
  six piles at 768 px belong to VC-532.
- `Salir` follows `update.view.phase`, so it is already hidden while the last move's replay runs.

## For the next iteration

- Totals: `table.scores` (shown, grows per pile). Round rows: `state.roundPoints[round][seat]`.
- Game over shows when `update.view.phase === 'game-over' && state.replay === null`; set the slot's
  `finished` there.
- A full-game UI test must advance timers one hold per `act`.
