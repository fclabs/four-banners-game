# Spec 06 — Visual design and battle animation (milestone 5)

Status: READY
Owner: Federico Castañeda
Parent: [05-ui-frozen.md](./05-ui-frozen.md). Design: [docs/ui-design.md](../docs/ui-design.md).

## Purpose

The UI of milestone 4 is playable but plain: system fonts, a light theme only, no motion, and at
desktop size a late round may not fit the screen. This spec gives it the La Podrida card-game
identity (felt, fonts, light and dark themes), makes the battle readable through motion and markers,
and fits the table on a desktop screen. It benefits the player. It changes no rule, API, event or
game slot.

"The reference" is `la-podrida-game` at `/Users/fede/devel/fclabs/la-podrida-game`. Its
`app/globals.css`, `app/fonts/`, `app/_client/theme*.ts(x)` and frozen spec 13, at commit `c1da1fd`, are the source to
port; only behaviour stated here is required. Where this spec and `docs/ui-design.md` differ, this
spec wins.

## Scope

**In**

- Design tokens for light and dark, a theme toggle, Playfair Display and Inter.
- Felt battlefield, card faces and backs, trump banners, button levels, dialogs, game-over and
  message panels, a wordmark on `/`.
- Resolving-column highlight, leader marker, pawn markers, 3-second bar, motion, reduced motion.
- Desktop table without vertical scroll at 1280 × 800.

**Out**

- Vertical scroll on phones (allowed, as today).
- Skip or speed controls, sound, drag and drop, fly-to-winner animation, image files, UI libraries.
- Any change to `src/**`, `app/api/**`, the HTTP contract, the event holds of spec 05 (600 ms and
  3,000 ms), the retry policy or the game slot.
- Screens or features not in milestone 4; browser end-to-end test tooling.

## Actors

| Actor | Description | Permissions |
|---|---|---|
| Player | One person in a browser | As in spec 05; also chooses the theme of this browser |

## Functional requirements

### Theme and type

**FR-601** (Must) — Given no saved theme choice, when a page loads, then it follows
`prefers-color-scheme`, also when that changes while the page is open.

**FR-602** (Must) — Given `/` or `/game/[id]` in any state, when it is shown, then its header has a
toggle `Claro / Oscuro / Sistema` with `aria-pressed` on the current choice. Choosing applies at once
and saves the choice under `localStorage` key `four-banners:theme`.

**FR-603** (Must) — Given a saved `light` or `dark`, when a page is loaded, then the theme applies
before first paint and the toggle shows it after mount.

**FR-604** (Must) — Given storage that is missing, throws or holds another value, when the theme is
read, then it counts as `Sistema` and nothing crashes. A failed write still applies the choice to the
current page view; the choice is kept in memory, so the toggle keeps showing it until a full reload.

**FR-605** (Must) — Given any page, when it is shown, then headings, the wordmark and card ranks use
Playfair Display 700 and other text uses Inter, both self-hosted from `app/fonts/` (the reference's
two files) with system fallbacks, and no request goes to another origin.

### Look

**FR-606** (Must) — Given the table, when it is shown, then the battlefield is a felt surface with an
edge, each column has a banner with the pile number and its trump suit or `Sin triunfo`, empty cells
are darkened slots, and card faces (light in both themes) and backs use the card tokens.

**FR-607** (Must) — Given any button or link, when it is shown, then it has one of three levels:
primary, filled (`Jugar`, `Reintentar`, `Nueva partida`); secondary, outlined (`Continuar partida`,
`Cómo se juega`, `Planilla`); tertiary, text (`Salir`, `Cerrar`, theme options). Disabled primary
buttons use the disabled tokens. Hand cards and `Colocar acá` cells have no level: a `Colocar acá`
cell has a dashed `--leader` border and a selected card is raised with a `--leader` border, both with
a `--leader-edge` outline beside it; the acting row is highlighted.

**FR-608** (Must) — Given `/`, when it is shown, then an inline SVG of four banners and the
`Four Banners` wordmark sit on a felt band above the form. Dialogs, the game-over screen and the
load, error and no-access messages are centred panels on `--surface`; the winner's row of the ranking
uses `--highlight`.

### Battle

**FR-609** (Must) — Given a replay showing a pile's result, when that pile is held, then its column's
cells and banner have a `--leader` border, and the cell of the seat that led says `Sale`. Both go
away when the next pile, the next round or the end of the replay is shown. The leader comes from the
`pile-revealed` event.

**FR-610** (Must) — Given a pile's result is held, when the panel is shown, then it has a bar that
runs from full to empty over 3,000 ms and restarts for each pile. The bar is decorative
(`aria-hidden`).

### Motion

**FR-611** (Must) — Given a replayed `card-placed`, when the card appears, then it slides into its
cell from the direction of its row's label in at most 300 ms. A rival's cell has one back with a
count: the back slides in again on every placement into that pile.

**FR-612** (Must) — Given a replayed `pile-revealed`, when the rivals' cards turn face up, then they
flip in at most 400 ms (the player's cards, already face up, do not move), and each winner's pawn
scales in in at most 300 ms, delayed by the flip. The replay steps and holds do not change.

**FR-613** (Must) — Given `prefers-reduced-motion: reduce`, when anything changes, then nothing
slides, flips or scales, the 3-second bar is not shown, and the holds are unchanged.

**FR-614** (Must) — Given a view shown without replay (load, reload, 409, re-read), when it appears,
then no card animates.

### Layout

**FR-615** (Must) — Given a viewport of 1280 × 800, when the table is shown at any moment of any game
of 2 to 6 seats, then the page does not scroll vertically: header, round line, battlefield, hand,
status and side panel are all visible. Cards in a cell may overlap downwards, keeping each card's
rank, suit, position number and pawn marker visible, and the same position stays aligned across rows.
The retry button and notices may overlay the battlefield's surroundings instead of adding height, as
long as they hide no card and no control needed to go on.

**FR-616** (Must) — Given any viewport from 390 px wide, when `/` or `/game/[id]` is shown, then there
is no horizontal page scroll and every button and link is at least 44 × 44 px.

## Business rules

| ID | Rule | Rationale | Exceptions |
|---|---|---|---|
| BR-601 | Accessible names, roles and behaviour of spec 05 are unchanged; new elements only add | The redesign must not change how the game works | the theme toggle is new |
| BR-602 | Layout and motion are CSS only: no `matchMedia`, `innerWidth` or `resize` in `app/_client`, and the DOM is the same at every width | Testable in jsdom | none |
| BR-603 | Animations change only `transform` and `opacity` | No layout shifts, smooth on phones | none |
| BR-604 | The theme key is independent of the game slot | Clearing a game keeps the theme | none |
| BR-605 | All new text is in `app/_client/copy.ts`, Spanish with voseo | Per spec 05 | none |

## Non-functional requirements

- **NFR-601** In both themes these pairs meet their ratios. Disabled controls are exempt.

  | Foreground | Background | Ratio |
  |---|---|---|
  | `--text`, `--muted`, `--danger` | `--bg`, `--surface` | 4.5 |
  | `--text` | `--highlight` | 4.5 |
  | `--accent-text` | `--accent` | 4.5 |
  | `--card-red`, `--card-black` (ranks, suits, position numbers) | `--card-face` | 4.5 |
  | `--card-face` (any text written on the felt) | `--felt` | 4.5 |
  | pawn initial: `#000000` or `#ffffff` per pawn | pawn colour | 4.5 |
  | `--border`, `--accent` | `--bg`, `--surface` | 3 |
  | `--felt-edge` | `--bg` | 3 |
  | the better of `--leader` and `--leader-edge` | `--card-face`, `--bg`, `--highlight`, `--felt` | 3 |
  | pawn outline: `#1c1c1c` in light, `#fffdf8` in dark | `--bg`, `--felt` | 3 |
  | focus ring: `--card-face` on the felt, `--accent` elsewhere | `--felt`; `--bg`, `--surface` | 3 |
- **NFR-602** The font files in `.next/static/media/` total at most 200 KB.
- **NFR-603** The gzip size of the JavaScript under `.next/static/chunks/` grows by at most 20 KB
  against commit `889d033`.
- **NFR-604** No new runtime or development dependency and no image file.
- **NFR-605** `typecheck`, `lint`, `test`, `build`, `test:restart` and `test:sim` pass.

## Data & interfaces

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

## Verification criteria

jsdom tests (`tests/ui`) unless marked **browser** (real browser against `pnpm start`).

- VC-601 (**browser**): no saved choice, emulate dark then light → the page follows without reload.
- VC-602: press `Oscuro`, `Claro`, `Sistema` → `aria-pressed` moves, `data-theme` is `dark`, `light`,
  absent, and the key holds the choice; the toggle is on `/`, on a ready table, on game over and on
  the no-access screen.
- VC-603: saved `dark` → the inline script alone sets `data-theme="dark"`; after mount `Oscuro` is
  pressed.
- VC-604: storage throwing on read, on write, or holding `blue` → `Sistema`, no crash; after a failed
  write the chosen theme is applied.
- VC-605 (**browser**): load `/` and a table → computed fonts are Playfair Display on headings and
  card ranks and Inter on body; every request is same-origin.
- VC-606 (**browser**): screenshots of the table with 4 and 6 seats in both themes → felt with edge,
  banners, slots, faces and backs as described.
- VC-607 (**browser**): screenshots with a selected card → three button levels, dashed legal cells,
  raised selected card, highlighted acting row.
- VC-608 (**browser**): screenshots of `/`, both dialogs, game over and no-access in both themes.
- VC-609: replay a round with 3 piles → during pile 1's hold its column is marked resolving and only
  the leader's cell says `Sale`; at pile 2 the marks move; after the last hold none remain.
- VC-610: same replay → the bar exists during each hold, is `aria-hidden`, is a new element per pile
  and is absent otherwise; (**browser**) it empties over 3 s.
- VC-611: a replayed placement marks only that card as entering; (**browser**) the slide lasts at
  most 300 ms.
- VC-612: a revealed pile marks the rivals' cards, and not the player's, as flipping, and its pawns as popping; (**browser**)
  durations within FR-612.
- VC-613: a test of the stylesheets finds every animation and transform transition disabled under
  `prefers-reduced-motion: reduce` and the bar hidden; (**browser**) with reduced motion a battle
  shows no movement and keeps the 3 s holds.
- VC-614: after a load and after a 409 → no card is marked entering or flipping.
- VC-615 (**browser**): at 1280 × 800, both themes, with a 40-character name, tables for 2, 4, 5 and
  6 seats in their largest rounds, each also with a card selected, a pile holding its maximum and a
  battle played to the end; plus a notice and a failed move with `Reintentar` →
  `scrollHeight ≤ clientHeight`, and every card's rank, suit and number are visible.
- VC-616 (**browser**): at 390 × 844, 768 × 1024 and 1280 × 800, both themes, with a 40-character
  name, the surfaces of spec 05 → no horizontal scroll, every button and link at least 44 × 44 px.
- VC-617: the milestone 4 tests pass with no change to the accessible names or roles they query.
- VC-618: a static test finds no `matchMedia`, `innerWidth` or `resize` in `app/_client`, and
  keyframes and transitions that animate only `transform` and `opacity`.
- VC-619: theme choice then slot removal (404) → the theme key is untouched.
- VC-620: reading the components at verification finds all new text in `copy.ts`.
- VC-621: a test computes every row of the NFR-601 table from the tokens of both themes → all pass.
- VC-622: after `pnpm build`, font and chunk sizes meet NFR-602 and NFR-603, `package.json`
  dependencies are unchanged, and the six commands of NFR-605 pass.

Coverage: FR-601→VC-601; 602→602; 603→603; 604→604; 605→605; 606→606; 607→607; 608→608; 609→609;
610→610; 611→611; 612→612; 613→613; 614→614; 615→615; 616→616; BR-601→617; BR-602, 603→618;
BR-604→619; BR-605→620; NFR-601→621; NFR-602–605→622.

## Open Questions

None.

## Assumptions

- No Content Security Policy is configured, so the inline theme script runs.
- Real devices and browsers other than the one used for the browser checks are not verified.
