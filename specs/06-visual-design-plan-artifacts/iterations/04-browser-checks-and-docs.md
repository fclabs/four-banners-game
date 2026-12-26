# Iteration 4: browser checks and docs

Headless Chrome over DevTools against `pnpm build && pnpm start`, temporary `FILE_STORE_DIR`,
40-character name.

## Criteria

| Criterion | Result | Evidence |
|---|---|---|
| VC-601 | PASS | `/` and table, emulated dark → light → dark, no saved choice, no reload: `body` `rgb(18,22,19)` ↔ `rgb(244,241,234)` |
| VC-605 | PASS | Platform fonts: h1, h2, h3, card rank in Playfair Display (web), body text in Inter (web); 44 requests, none to another origin |
| VC-606 | PASS | Screenshots, 4 and 6 seats, both themes: felt with edge, banners, slots, faces, backs |
| VC-607 | PASS | Screenshots with a selected card: filled, outlined and text buttons, dashed cells, raised card, highlighted row |
| VC-608 | PASS | Screenshots of `/`, both dialogs, game over, no access, both themes |
| VC-610 (browser) | PASS | Bar width sampled every 500 ms: 0.93, 0.77, 0.61, 0.46, 0.31, 0.15, 0 |
| VC-611 (browser) | PASS | `slide-in` 250 ms |
| VC-612 (browser) | PASS | `flip-up` 350 ms (never in the player's row), `pop-in` 250 ms after 350 ms |
| VC-613 (browser) | PASS | Reduced motion: no animation, bar `display: none`, holds 2.99 to 3.02 s |
| VC-615 | PASS | Below |
| VC-616 | PASS | 102 screens at 390, 768, 1280 in both themes, and battles at 390 and 768: no horizontal scroll, no target under 44 × 44 |
| VC-620 | PASS | Read the components added or changed since `889d033`: visible text comes from `copy.ts` |
| VC-622 | PASS | Below; `package.json` and lockfile unchanged, no image file; the six commands pass |

VC-615, 1280 × 800: last rounds of 2, 4, 5 and 6 seats, both themes, each with a failed move and
`Reintentar`, a 409 notice, every turn with a card selected, and the battle to the end. Largest
pile reached 6, 6, 5, 4. `scrollHeight - clientHeight` stayed 0 (watched every frame); no rank,
suit, number or pawn covered or clipped.

VC-622: fonts 71 748 bytes (limit 200 KB). JavaScript gzip level 9: 194 312 at `889d033`,
195 619 now (+1 307 bytes, limit 20 KB).

Reduced motion was run for 4 and 6 seats in light and again for 4 seats in dark after the last
CSS change. VC-601 and 605 were run before that change, which only resizes cards in cells.

## Fixes

- A `10` with its pawn was clipped in six piles at 390 and 768 px (D-005).
- Score sheet headings are smaller below 768 px; long names still break there (documented).

## Deviations

- `scripts/ui-fixture.ts` did not get the optional stop-at-last-turn option: rounds were played by
  script.

## Gotchas

- Iteration 2 and 3 checks did not see the clipped card: they did not put a `10` with a pawn in a
  six-pile cell below 1280 px.
- Not checked: real devices, other browsers.
- Seen, not changed (same component as before this milestone): the rules dialog opens scrolled to
  `Cerrar` when the rules do not fit.

## For the next iteration

- None; final verification only.
