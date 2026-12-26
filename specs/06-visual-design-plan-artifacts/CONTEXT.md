# Context: visual design (milestone 5), after Iteration 4

Branch `fedecasta-ai/milestone-5-visual-design` (do not push). Base state of the UI (file map,
interfaces, replay, test support): `specs/05-ui-plan-artifacts/CONTEXT.md`, still valid except as
noted here.

## Current state

- Both themes, both fonts and the `Claro / Oscuro / Sistema` toggle work on every page.
- The card-game look is on every surface and the desktop table fits 1280 × 800.
- The resolving pile is outlined, the leader's cell says `Sale`, each pile has a 3 s bar, and
  placements slide, rivals' cards flip and pawns pop. Off under reduced motion.
- All four iterations are done: browser criteria observed in headless Chrome, docs updated.
  Next: final verification.
- `typecheck`, `lint`, `test` (862), `build`, `test:restart`, `test:sim` green on Node 24
  (`npx -y -p node@24 -c '<cmd>'`).

## Added or changed

| Path | Contents |
|---|---|
| `app/globals.css` | Tokens: `:root` light, system dark, forced dark (the two dark blocks must be equal) |
| `app/layout.tsx` | `next/font/local` (`--font-display`, `--font-body` on `<html>`), inline `THEME_SCRIPT`, `suppressHydrationWarning` |
| `app/fonts/` | The reference's two woff2 files (71.7 KB together) |
| `app/_client/theme.ts` | `ThemeChoice`, `THEME_KEY`, `THEME_CHOICES`, `readTheme`, `writeTheme`, `applyTheme`, `THEME_SCRIPT`; no React |
| `app/_client/theme-toggle.tsx` (+ css) | `ThemeToggle`: `role="group"` named `Tema`, three buttons with `aria-pressed` |
| `app/_client/copy.ts` | `COPY.theme.{label,light,dark,system}` |
| `tests/ui/design-tokens.test.ts` | VC-621 |
| `tests/ui/theme.test.tsx` | VC-602, 603, 604, 619 |

## Tokens

`--bg --surface --text --muted --border --accent --accent-text --danger --highlight --leader
--leader-edge --felt --felt-edge --card-face --card-back --card-red --card-black --shadow
--disabled-bg --disabled-text --pawn-outline --pawn-0..5 --pawn-0-ink..5-ink`.
`--card-red`, `--card-black` and the pawn colours and inks are defined once, in `:root`.

## Styles to know

- Fonts: `body` uses `var(--font-body)`; `h1 h2 h3` and `CardFace` use `var(--font-display)`.
  Any new wordmark or card rank outside those must set it.
- Focus ring: `outline: 3px solid var(--focus-ring, var(--accent))`. The felt (`.field` in
  `battlefield.module.css`) sets `--focus-ring: var(--card-face)`. Keep that on any new felt
  surface (the wordmark band has no control).
- Card colours are dark in both themes, so anything showing them needs a `--card-face` background:
  hand cards, battlefield faces and the banner trump suit have one.

## Where the toggle lives

In a `<header>` on each screen: `NewGamePage` (above the title), the game table header (after
`Salir`; header and actions wrap), `GameOver` (top), and `ThemeHeader` in `game-page.tsx` for the
loading and message screens. On the table it makes the header wrap on narrow screens, which adds
height: the 1280 × 800 fit must account for it.

## Look (Iteration 2)

- Button levels are global classes `primary`, `secondary`, `tertiary`, for buttons and links. A
  button with no class is outlined. Hand cards and `Colocar acá` have no level.
- `wordmark.tsx` (+ css): felt band, four-banner SVG and the `h1` of `/`.
- `game-page.tsx`: `div.statusRow` holds the status, `Reintentar` and the notice. The grid has three
  rows beside the `aside` (`grid-row: 2 / span 3`): a new direct child of `main` changes that.
- Game over: the winners' rows have `styles.first`.

## Card and cell structure (what motion targets), `battlefield.tsx`

- `table.field` > `thead th.pile` (banner: `Pila n` and the trump chip), `tbody tr` (`.acting`) >
  `th.label` + `td.cell` per pile.
- A cell holds one of: `div.empty`; `div.back` (the rival's single back, its text is the count);
  `ol.faces` > `li.face` (keyed by card) > `span.position`, `CardFace` span, `span.winner` > pawn.
  Then `button.place` in the player's row.
- `li.face` is `position: relative`; each one overlaps the one above by `--face-overlap` (4px of
  `--face-height` 24px). Later siblings paint on top: a transform on a face must not leave it
  covering the next one.
- `.back` and `.face` use no `transform` or `transition` yet; `.card[aria-pressed]` has a static
  `translateY(-4px)`.

## Battle and motion (Iteration 3)

`TableModel.entering` (`{seat, pile}`) is set by `card-placed` and cleared by any other event.
`TableModel.battle` is non-null only while a pile's result is held. `battlefield.tsx` turns these
into data attributes, which the CSS selects; the jsdom tests query them (`battle.test.tsx`).
`motion-styles.test.ts` checks every stylesheet: a new animation or transform transition needs
`animation: none` / `transition: none` for the same selector in that file's reduced-motion block.

| What | Element | Animation (module) | How to see it |
|---|---|---|---|
| Resolving column | `th[data-resolving]`, `td[data-resolving]` | none (outline) | during `Batalla: pila n` |
| Leader | `Sale` span in the leader's `td` | none | same |
| Bar | `aside [aria-hidden]:empty` | `drain` 3 s (side-panel) | same |
| Slide | `.back` / `.face[data-entering]` | `slide-in` 250 ms | each 600 ms placement step |
| Flip | `.face[data-flipping]` (rivals) | `flip-up` 350 ms | start of a pile's hold |
| Pop | `.winner[data-popping]` | `pop-in` 250 ms after 350 ms | same |

Card sizes in a cell: compact below 1024 px (six piles leave about 46 px per card at 390 and 768),
wider from 1024 px.

In a browser, `document.getAnimations()` polled per frame lists names and timings; emulate
`prefers-reduced-motion` with DevTools `Emulation.setEmulatedMedia`.

## Checking in a browser

`pnpm build && FILE_STORE_DIR=<dir> pnpm start`, then `scripts/ui-fixture.ts <round> <rivals>
<name>` with the same `FILE_STORE_DIR`, and set the printed slot in `localStorage`. Largest rounds:
10 for 1 to 3 rivals, 7 for 4, 6 for 5. Measured with headless Chrome over DevTools.
