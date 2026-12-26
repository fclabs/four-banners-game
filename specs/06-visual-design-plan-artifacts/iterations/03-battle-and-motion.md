# Iteration 3: battle highlight and motion

## Criteria

| Criterion | Result |
|---|---|
| VC-609 (column and leader marks, move, then gone) | PASS (`battle.test.tsx`) |
| VC-610 (bar per pile, `aria-hidden`, new element, else absent) | PASS |
| VC-611 (only the placed card is entering) | PASS |
| VC-612 (rivals flip, player's do not, winners' pawns pop) | PASS |
| VC-613 (stylesheets: motion off, bar hidden) | PASS (`motion-styles.test.ts`) |
| VC-614 (nothing animates after load or 409) | PASS |
| VC-618 (no viewport script; transform and opacity only) | PASS |
| Earlier tests | PASS (862 in total, none changed) |
| `typecheck`, `lint`, `build` | PASS |
| Artifacts written | PASS |

## Seen in headless Chrome (1280 × 800, dark, not the recorded Iteration 4 checks)

Rounds 10 (2 and 4 seats), 7 (5 seats), 6 (6 seats) and 3 (3 seats, reduced motion) played to the
end of the battle: overflow 0 in every hold, holds about 3.0 s, `slide-in` 250 ms, `flip-up`
350 ms, `pop-in` 250 ms after 350 ms, `drain` 3 s (bar about 0.61 after 1 s). Reduced motion: no
animation at all, bar `display: none`, holds about 3 s. These runs had a 12 px `Sale` line; it is
now 9 px.

Synthetic worst case with the final styles (every row's first cell full with pawns, one `Sale`):
`scrollHeight - clientHeight` 0 for 2, 4, 5 and 6 seats; the 5-seat page ends at exactly 800 px.

## Deviations

- Files outside "Touches": `replay.ts` (sets `entering`).
- The border of FR-609 is an outline (D-004).

## For the next iteration

- How to observe each animation: table in CONTEXT.md.
- There is no height left with 5 seats: anything added above or in the battlefield needs a new
  measurement.
- Not looked at: the battle in light theme and at 390 and 768 px wide (`Sale` in a narrow cell).
