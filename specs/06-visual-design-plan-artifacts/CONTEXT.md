# Context: visual design (milestone 5), after Iteration 1

Branch `fedecasta-ai/milestone-5-visual-design` (do not push). Base state of the UI (file map,
interfaces, replay, test support): `specs/05-ui-plan-artifacts/CONTEXT.md`, still valid except as
noted here.

## Current state

- Both themes, both fonts and the `Claro / Oscuro / Sistema` toggle work on every page.
- The look is still that of milestone 4 (no felt styling, button levels, wordmark, fit, motion).
- `typecheck`, `lint`, `test` (852), `build` green on Node 24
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
`--shadow` is defined but not used yet.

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
