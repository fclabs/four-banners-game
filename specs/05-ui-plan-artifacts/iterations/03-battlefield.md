# Iteration 3: Game page and battlefield

## Success criteria

All commands run with Node 24 (`npx -y -p node@24 -c '…'`). Final run: 43 files, 711 tests.

| Criterion | Result | Command |
|---|---|---|
| VC-506 (`game-load.test.tsx`) | PASS | `pnpm test` |
| VC-507: Cargando…, one GET, no replay; round points at state level (`game-state.test.ts`) | PASS | `pnpm test` |
| VC-508 load part (`game-load.test.tsx`) | PASS | `pnpm test` |
| VC-509 (`game-load.test.tsx`) | PASS | `pnpm test` |
| VC-510, VC-511, VC-512 (`battlefield.test.tsx`) | PASS | `pnpm test` |
| VC-520 (`game-state.test.ts`, reducer level) | PASS | `pnpm test` |
| VC-524 (`game-load.test.tsx`) | PASS | `pnpm test` |
| VC-528 without the move (`game-load.test.tsx`) | PASS | `pnpm test` |
| Types | PASS | `pnpm typecheck` |
| Lint and format | PASS | `pnpm lint` |
| Build | PASS | `pnpm build` |
| Artifacts written | PASS | this directory |

The first test run failed once: the VC-524 test counted pending timers, which was not a sign of a
replay. It now compares the page before and after 10 s. All checks were run again.

Extra, not a criterion: headless Chrome through the DevTools protocol on `pnpm start`, 4 seats, 6
piles, 40-character name: at 390×844 and 1280×800 `scrollWidth == clientWidth` and no button or link
under 44 px. VC-532/533 remain for Iteration 7 (other cases not measured).

## Files

- Changed: `app/_client/copy.ts`.
- Added: `app/game/[id]/page.tsx`,
  `app/_client/{game-page,battlefield,hand,pawn,card-face,status-line,suit-icon}.tsx`,
  their CSS Modules, `app/_client/{game-state,load-game,table-model}.ts`,
  `tests/ui/{game-load,battlefield}.test.tsx`, `tests/ui/game-state.test.ts`,
  `tests/ui/support/games.ts`.

## Deviations

- The status line is rendered empty: its texts (FR-518) are Iteration 4.
- Added copy the spec does not name: `Juega`, `Vacía`, `Cartas boca abajo: n`, `Mesa`, `Tu mano`.
- The seat label reads `1 cartas en mano` for one card, following the spec's wording.

## Gotchas

- `makeUpdate` updates are served with `api.failNext({ status: 200, body })`.
- A game over is still drawn as a table (without `Salir`) until Iteration 6.

## For the next iteration

- `Hand` needs selection and press props; `PileCell` needs the `Colocar acá` button for legal piles.
- `adopt` covers 409 and re-reads. FR-522's re-read can reuse `loadGame`, but a failed one must not
  replace the table with `load-failed` without thought: `Reintentar` has to repeat the read.
- `loadGame` returns the action; its `lost` handling (remove own slot) applies to moves too.
- Under strict mode the handed-over update is adopted twice (same version). A replay started on
  adoption must tolerate that.
- `.card:disabled` in `hand.module.css` overrides the global disabled look; add a selected style.
