# Iteration 6: Score sheet and game over

## Success criteria

All commands run with Node 24 (`npx -y -p node@24 -c '…'`). Final run: 47 files, 749 tests.

| Criterion | Result | Command |
|---|---|---|
| VC-507, `Planilla` lists both rounds (`score-sheet.test.tsx`) | PASS | `pnpm test` |
| VC-518, round of the 409 in `Planilla` (`score-sheet.test.tsx`) | PASS | `pnpm test` |
| VC-522, round in `Planilla` only after the last pile (`replay.test.tsx`) | PASS | `pnpm test` |
| VC-523, one row after load then 409 (`score-sheet.test.tsx`) | PASS | `pnpm test` |
| VC-525 (`score-sheet.test.tsx`) | PASS | `pnpm test` |
| VC-526, 1 and 5 rivals (`full-game.test.tsx`) | PASS | `pnpm test` |
| VC-527 (`score-sheet.test.tsx`) | PASS | `pnpm test` |
| VC-529, game over (`score-sheet.test.tsx`) and 404 (`game-load.test.tsx`) | PASS | `pnpm test` |
| VC-530 (`full-game.test.tsx`) | PASS | `pnpm test` |
| `pnpm test` under 120 s (8.2 s) | PASS | `pnpm test` |
| Types | PASS | `pnpm typecheck` |
| Lint and format | PASS | `pnpm lint` |
| Build | PASS | `pnpm build` |
| Restart and simulation tests (not asked here) | PASS | `pnpm test:restart`, `pnpm test:sim` |
| Artifacts written | PASS | this directory |

## Files

- Added: `app/_client/{score-sheet,game-over}.tsx` and their CSS Modules,
  `tests/ui/{score-sheet,full-game}.test.tsx`, `tests/ui/support/sheet.ts`.
- Changed: `app/_client/{copy,slot}.ts`, `game-page.tsx`, `game-page.module.css`,
  `tests/ui/replay.test.tsx`.

## Deviations

- The side panel already had the totals (D-015); `Planilla` is in the page header, at every width.
- Copy the spec does not name: `Fin de la partida`, `Posiciones`, `Puesto`, `Jugador`, `Puntos`,
  `Ronda` and `Total`.

## Gotchas

- A 409 that brings a finished game shows game over without the `La partida avanzó` notice.
- Nothing was checked in a real browser: the sheet with 7 columns at 390 px, the header with two
  controls and a long name on the game-over screen belong to VC-532.

## For the next iteration

- Full-game driver: `playThrough(api, aiCount, check)` in `tests/ui/full-game.test.tsx` (not
  exported). It advances 3 s per `act`, one replay hold each.
- `scripts/ui-fixture.ts` to the end gives the game-over screen; its slot can say `finished: false`,
  since the page sets it.
