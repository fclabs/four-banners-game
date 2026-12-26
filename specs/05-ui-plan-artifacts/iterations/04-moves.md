# Iteration 4: Placing and moves

## Success criteria

All commands run with Node 24 (`npx -y -p node@24 -c '…'`). Final run: 44 files, 732 tests.

| Criterion | Result | Command |
|---|---|---|
| VC-508 move part (`moves.test.tsx`) | PASS | `pnpm test` |
| VC-513, VC-514 (`moves.test.tsx`) | PASS | `pnpm test` |
| VC-515 pending-move part (`moves.test.tsx`) | PASS | `pnpm test` |
| VC-516 (`moves.test.tsx`) | PASS | `pnpm test` |
| VC-518; round points at state level (`moves.test.tsx`, `game-state.test.ts`) | PASS | `pnpm test` |
| VC-519, with a failed re-read retried by `Reintentar` (`moves.test.tsx`) | PASS | `pnpm test` |
| VC-528 (`moves.test.tsx`) | PASS | `pnpm test` |
| Types | PASS | `pnpm typecheck` |
| Lint and format | PASS | `pnpm lint` |
| Build | PASS | `pnpm build` |
| Artifacts written | PASS | this directory |

## Files

- Changed: `app/_client/{battlefield,hand,game-page}.tsx`, `app/_client/{battlefield,hand}.module.css`,
  `app/_client/{copy,game-state,load-game}.ts`, `tests/ui/game-state.test.ts`.
- Added: `app/_client/send-move.ts`, `app/_client/notice.tsx` (+ css), `tests/ui/moves.test.tsx`.

## Deviations

- None from the scope. Added copy: the cell button's accessible name `Colocar acá, pila p`. The
  status reads `Cargando…` while a rejected move's re-read is in flight.

## Gotchas

- Two clicks inside one `act` are batched, so the page also guards a double send with a ref.
- The layout with `Colocar acá` buttons was not checked in a real browser (jsdom has no layout);
  with six piles at 390 px the cells are narrow, so check this case in VC-532.

## For the next iteration

- Source of an update: `adopt.source` is `create` (handed-over 201), `load`, `move` (with `card`,
  the sent card, for the player's `card-placed`), `conflict` or `recovery`. Replay `create` and
  `move` only.
- `adopt` sets the table to the view at once; the replay has to hold it back and keep `canAct`
  false meanwhile (it looks at `load`, `move` and `legalMoves`). `move` is cleared on adoption,
  so the status during rivals' placements needs the replay state.
- A replayed `create` update is adopted twice under strict mode (same version).
- Tests in `moves.test.tsx` expect a 200 to show at once; they will need to wait out the replay.
