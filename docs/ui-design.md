# Four Banners: UI design

Mockups: [Four Banners UI design](https://claude.ai/artifact/4kip2t7nCVxC5upSX6ZCie) (private to its owner until shared).
Related: [rules](./four-banners-rules.md), [implementation plan](./implementation-plan.md).

This document guides the UI specs (milestones 4 and 5). The mockups show layout and behaviour with sample data; they are not production code.

## 1. Screens

| Mockup | Route | Size | Shows |
|---|---|---|---|
| Mesa · colocación | `/game/[id]` | desktop | Placing a card (clickable) |
| Mesa · batalla | `/game/[id]` | desktop | Automatic pile resolution, 3 s per pile |
| Teléfono · colocación | `/game/[id]` | 390 px | The widest case: 4 seats, 6 piles |
| Teléfono · nueva partida | `/` | 390 px | Name and number of opponents (clickable) |
| Teléfono · fin y planilla | `/game/[id]` | 390 px | Ranking and score sheet |

## 2. Visual language

Taken from La Podrida (`app/globals.css`).

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#f4f1ea` | `#121613` | Page |
| `--surface` | `#ffffff` | `#1d231f` | Panels |
| `--text` / `--muted` | `#1c1c1c` / `#5a574f` | `#ecebe5` / `#a8ada6` | Text |
| `--accent` | `#1f6f4a` | `#5fc08c` | Buttons |
| `--felt` / `--felt-edge` | `#2e7d4f` / `#14452c` | `#174a30` / `#4f9a74` | Battlefield |
| `--highlight` | `#ffe9a8` | `#4a3d12` | Status, winner |
| `--leader` | `#ffc928` | `#f2b705` | Legal pile, active pile, selected card |
| `--card-face` / `--card-back` | `#fffdf8` / `#1f4e8c` | same | Cards |
| `--card-red` / `--card-black` | `#c62828` / `#1c1c1c` | same | Suits |

Fonts: Playfair Display 700 for headings, Inter for everything else, self-hosted. The mockups load them from Google Fonts and use suit characters; the app uses La Podrida's local font files and inline SVG suits.

### Pawns

One per seat, always with the player's initial so colour is not the only cue.

| Seat | Colour |
|---|---|
| Human | `#f2b705` |
| AI 1 | `#3d7be0` |
| AI 2 | `#d9480f` |
| AI 3 | `#f4f1ea` |
| AI 4 | `#8e4ec6` |
| AI 5 | `#1c1c1c` |

## 3. Battlefield

- Piles are **columns**, players are **rows**, the human is the bottom row.
- Each column is headed by a **banner** with the pile number and its trump suit, or "Sin triunfo".
- The number of columns follows the cards in the round (2 to 6).
- Cards in a cell run top to bottom in position order, so the same position lines up across players.

| Cell state | Appearance |
|---|---|
| Empty | Darkened slot |
| Rival, hidden | Card back with a count |
| Own | Card faces with position numbers, visible only to you |
| Legal target | Dashed gold border, "Colocar acá" |
| Resolving | Gold border on the column's cells, highlighted banner |
| Resolved | Cards face up, pawn marker on each winning card |

## 4. Interaction

**Placing**
1. Tap a card in the hand; it lifts and gets a gold border.
2. Legal piles light up in your row.
3. Tap a pile. There is no confirmation and no undo, matching the rules.

While rivals play, the hand stays visible and no pile is enabled.

**Battle**
1. The pile turns face up and each winning card gets its pawn marker.
2. The side panel shows who led, the lead suit, the points and a 3-second bar.
3. The next pile starts on its own. There are no buttons.
4. Resolved piles stay face up until the round ends. After the last pile's 3 seconds, the new round is dealt.

A full battle takes up to 18 seconds. The mockup loops so it can be watched repeatedly; the game plays it once.

**Reduced motion:** nothing slides or scales, and the 3-second pauses remain. The mockup instead shows the finished battle.

## 5. Responsive layout

| Width | Layout |
|---|---|
| 768 px and up | Side panel with status and scores; player names beside their rows |
| Below 768 px | Rows are labelled by pawn only; status sits under the battlefield; the hand wraps to two rows; scores open from "Planilla" |

Layout changes use CSS only. Touch targets are at least 44 px. In the phone mockup each pile column is about 49 px wide.

## 6. Accessibility

- Every control is a real button with a Spanish accessible name.
- Status changes are announced (`role="status"`).
- Winners are shown by a pawn shape and position, not colour alone.
- Visible focus ring on all controls, as in La Podrida.

## 7. Copy

Spanish with voseo, all in one `copy.ts`. Main terms: Pila, Triunfo, Sin triunfo, Ronda, Planilla, Rivales, Colocar acá, Sale.

## 8. Not covered by the mockups

To settle in the UI specs:

- Dark theme and the theme toggle.
- 6 seats on a phone, and the phone battle view.
- The "Cómo se juega", "Planilla" (mid-game), loading and error states.
- Phone rows show neither rival names nor cards left in hand.
- The desktop mockup is 880 px tall; La Podrida targets no vertical scroll at 1280 × 800.
