# Frozen: Spec 06 — Visual design and battle animation (milestone 5)

Source: [06-visual-design.md](./06-visual-design.md)
Status: SHIPPED
Frozen: 2026-12-26
PR / commit: https://github.com/fclabs/four-banners-game/pull/9 (merge c53bbbf)

## Purpose

The UI of milestone 4 is playable but plain: system fonts, a light theme only, no motion, and at
desktop size a late round may not fit the screen. This spec gives it the La Podrida card-game
identity (felt, fonts, light and dark themes), makes the battle readable through motion and markers,
and fits the table on a desktop screen. It benefits the player. It changes no rule, API, event or
game slot.

## What it does
UI guide: [docs/development.md](../docs/development.md).

- Themes follow the system until the player picks `Claro`, `Oscuro` or `Sistema` (header of both pages, every state); a saved choice applies before first paint; storage failures fall back to `Sistema`.
- Playfair Display and Inter are self-hosted; no third-party request.
- Felt battlefield, trump banners, card faces and backs, three button levels, centred panels, SVG wordmark on `/`.
- While a pile's result is held, its column is outlined, the leader's cell says `Sale` and a decorative 3 s bar runs.
- Replayed placements slide in, rivals' cards flip, winners' pawns pop; reduced motion removes all movement and the bar; holds are unchanged; views shown without replay do not animate.
- At 1280 × 800 the table never scrolls vertically (cards overlap in cells); from 390 px there is no horizontal scroll and targets are 44 × 44 px.

## Public interfaces / data

- No API, event, view or slot change (per `05-ui-frozen.md`).
- New `localStorage` key `four-banners:theme`: `light`, `dark` or `system`. `light` or `dark` sets
  `data-theme` on `<html>`; otherwise the attribute is absent.
- Tokens in `app/globals.css`, defined for both themes with the reference's values: `--bg`,
  `--surface`, `--text`, `--muted`, `--border`, `--accent`, `--accent-text`, `--danger`,
  `--highlight`, `--leader`, `--leader-edge`, `--felt`, `--felt-edge`, `--card-face`, `--card-back`,
  `--card-red`, `--card-black`, `--shadow`, `--disabled-bg`, `--disabled-text`. Pawn colours per
  `ui-design.md` §2, the same in both themes.
- A React-free theme module (`readTheme`, `writeTheme`) with storage passed in.
- Layout is checked in a real browser with `scripts/ui-fixture.ts`, which may gain an option to stop
  at the player's last turn of a round, so that a battle is one move away.

## Key decisions
- Layout and motion are CSS only, with the same DOM at every width, so jsdom tests stay meaningful; animations change only `transform` and `opacity`.
- The theme key is separate from the game slot, so clearing a game keeps the theme.
- Retry and notices sit beside the status line, adding no height.
- The resolving column is a CSS outline, not a border, for the same reason.
- Larger card sizes start at 1024 px: below that a `10` with a pawn clipped with six piles.
- `--leader` borders carry a `--leader-edge` outline for contrast; disabled controls are exempt from contrast.

## Known limits (still true at freeze)
- With 5 seats the desktop worst case fills exactly 800 px: anything added to the battlefield needs a new browser measurement. CI cannot catch this.
- Phones scroll vertically in late rounds.
- On phones with 6 players, long names in the score sheet break mid-word.
- The rules dialog opens scrolled to `Cerrar` when the rules do not fit.
- Checked only in headless Chrome; no Content Security Policy is configured, which the inline theme script relies on.
- Contrast pairs are enforced by a unit test on the tokens.

## Deliberately excluded
- Skip or speed controls, sound, drag and drop, fly-to-winner animation, image files, UI libraries.
- Changes to the API, game slot or event holds; browser end-to-end tooling.
