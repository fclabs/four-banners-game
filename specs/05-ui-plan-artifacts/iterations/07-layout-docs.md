# Iteration 7: Layout fixture, browser check and docs

## Success criteria

Commands run with Node 24 (`npx -y -p node@24 -c '…'`). Browser: headless Chrome 159 driven through
the DevTools protocol (throwaway scripts, no dependency added) against `pnpm build && pnpm start`
on port 3917 with a temporary `FILE_STORE_DIR`. 390 px used mobile emulation.

| Criterion | Result | Evidence |
|---|---|---|
| VC-531 | PASS | `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:restart && pnpm test:sim` (749 + 1 + 30 tests; `test` 8.1 s); `static-rules.test.ts`; `package.json` diff adds the four dev dependencies only; components read and grepped for text outside `copy.ts` (only the `<title>`) |
| VC-532 | PASS | measurements below |
| VC-533 | PASS | below |
| Docs exist and their commands were run | PASS | `docs/development.md`, `README.md`; `pnpm install --frozen-lockfile`, `pnpm dev` (on port 3918), `build`, `start`, `vitest run --project ui`, fixture (with a scratch data directory and the server on 3917), `localStorage.setItem` + open game |
| Artifacts written | PASS | this directory |

## VC-532 measurements (40-character name of `W`s)

`scrollWidth` = `clientWidth` = 390 at 390×844 and 1280 at 1280×800 on every surface: `/` (with
`Continuar partida`), rules dialog, table and table with a card selected (4 seats, 6 piles, 12
cards; 6 seats, 4 piles, 8 cards), `Planilla` dialog (dialog `scrollWidth` = `clientWidth`, 350 and
558), game over at 3 and 5 rivals, no-access. Both worst-case tables were also played through every
battle of the round with up to 48 face-up cards (60 measurements): no horizontal scroll, no table
cell overflowing.

Buttons and links under 44×44: none. Smallest: width 48 px (`Colocar acá`, 6 piles at 390),
height 44 px.

## VC-533

- Against 1, at 390×844, from `/` through the UI: 75 moves, rounds 1 to 10, game over, ranking and
  sheet rows 33 and 63, slot `finished: true`, `/` without `Continuar partida`, no console errors.
- Against 5: 33 moves over all 6 rounds to game over, no console errors.
- Reload on the player's turn: one `GET ?since=0`, same round line, table and hand. Reload during a
  battle: latest view (round 2), no replay.
- Tab at 390 and 1280 reached every enabled control, outline 3 px: `/` (5), rules dialog, table
  (14), table with a card selected (20, `Colocar acá` included), `Planilla`, game over, no-access.
- Rules and `Planilla` dialogs: Escape, `Cerrar` by keyboard and by mouse close them and focus
  returns to the opening button.

## Files

- Added: `scripts/ui-fixture.ts`.
- Changed: `scripts/lib/cli.ts`, `app/_client/score-sheet.{tsx,module.css}`, `README.md`,
  `docs/development.md`, these artifacts. `docs/api.md` still reads correctly; unchanged.

## Deviations

- The score sheet fix (D-018) answers no failed criterion.
- Binding decisions judged internal and left out of the docs: D-003, D-004, D-005, D-013, D-019.

## Not verified

- Only Chrome, headless; no real phone, Safari, Firefox or Edge (NFR-506 rests on the API baseline).
- The whole-game runs clicked with the mouse; the keyboard was checked screen by screen.
- The load-failed and 401/404/410 screens were not opened in the browser.

## For final verification

- Scroll at 390 px is vertical in a late round's battle (tall stacks push the status and result off
  screen); the spec leaves vertical scroll to milestone 5.
