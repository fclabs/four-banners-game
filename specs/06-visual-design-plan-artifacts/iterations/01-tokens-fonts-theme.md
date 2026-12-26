# Iteration 1: tokens, fonts and theme

## Criteria

| Criterion | Result |
|---|---|
| VC-602 (toggle, on `/`, table, game over, no access) | PASS (`theme.test.tsx`) |
| VC-603 (saved dark, inline script, pressed after mount) | PASS |
| VC-604 (storage missing, throwing, `blue`; failed write) | PASS |
| VC-619 (theme key survives slot removal) | PASS |
| VC-621 (NFR-601 rows, three palettes) | PASS (`design-tokens.test.ts`) |
| Earlier tests | PASS (852 in total), one assertion adapted, see Deviations |
| `typecheck`, `lint`, `build` | PASS |
| Artifacts written | PASS |

`test:restart` and `test:sim` were not run (not asked until Iteration 4). No browser check of the
look was made: a started server only confirmed the font classes, the inline script and the toggle
in the HTML of `/`.

## Deviations

- `score-sheet.test.tsx` asserted that game over has no button. FR-602 puts the toggle there, so it
  now asserts that the only buttons are inside the `Tema` group. No queried name or role changed.
- Small style changes outside "Touches", needed for dark to be legible and for NFR-601: hand cards
  and the banner trump suit sit on `--card-face`; the selected card is framed with `--leader` and a
  `--leader-edge` outline (no `--highlight` fill, unreadable under dark card colours); pawn inks and
  outline; the focus ring is `--accent`, `--card-face` on the felt.

## Gotchas

- Tests that import `app/layout` must mock `next/font/local`.
- `theme.ts` keeps state: a test that makes a write fail must reset it with a successful write.

## For the next iteration

- Theme options already look tertiary (`theme-toggle.module.css`); keep it when adding the button
  levels in `globals.css` (a class beats the element selectors).
- The hand card's selected style is a first step of FR-607; the raise is there.
- The toggle adds width to the table header; check the 1280 × 800 fit with a long name.
