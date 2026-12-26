# Iteration 2: look and desktop fit

## Criteria

| Criterion | Result |
|---|---|
| VC-617 (earlier tests, queries unchanged) | PASS (852, no test file changed) |
| `typecheck`, `lint`, `test`, `build` | PASS |
| No vertical scroll at 1280 × 800, 6 and 4 seats, largest rounds | PASS (table below) |
| Artifacts written | PASS |

## Measurement

Headless Chrome, 1280 × 800, both themes, 40-character name, `scrollHeight - clientHeight`.
Real: fixture at the last round, played through the battle (card selected, fullest legal pile),
with a failed move (`Reintentar`) and a 409 notice. Synthetic: every row's first cell filled with
the maximum of faces and winner pawns, on a freshly loaded table.

| Seats | Cards | Fullest pile | Real overflow | Synthetic overflow | Synthetic content bottom |
|---|---|---|---|---|---|
| 2 | 12 | 6 | 0 | 0 | 502 px |
| 4 | 12 | 6 | 0 | 0 | 756 px |
| 5 | 9 | 5 | 0 | 0 | 783 px |
| 6 | 8 | 4 | 0 | 0 | 770 px |

No face, position, rank, suit or pawn was covered (`elementFromPoint`) or clipped sideways.

Also looked at, at 390 × 844, 768 × 1024 and 1280 × 800 in both themes: `/` (with and without
`Continuar partida`), rules and score-sheet dialogs, 4- and 6-seat tables with a selected card,
game over, no access, and a 6-seat battle at 390: no horizontal scroll, no button or link under
44 × 44. The load and load-failed panels were not looked at.

## Deviations

- Small markup additions beyond CSS: level classes, `tertiary` on `Cerrar` and theme options, the
  status row wrapper, the winner row class, the wordmark.
- The synthetic measurement replaces a case play did not reach (every row stacked at once).

## Gotchas

- The height budget left at 1280 × 800 is about 17 px (5 seats). Anything that adds height to the
  battlefield or above it (a `Sale` line under a stack, the 3 s bar) needs a new measurement; the
  side panel column has room for the bar.
- A module rule with `outline` beats `:focus-visible`; `.place` and the selected card restate it.
- Production CSS class names are `<hash>_<name>`.

## For the next iteration

- Structure and overlap: see CONTEXT.md. A `Sale` mark on the leader's cell adds to the cell's
  height; consider placing it over the slot or re-measure.
- `.pile` (banner) and `.cell` are where the resolving border goes; the banner already has a
  `--leader-edge` bottom border.
