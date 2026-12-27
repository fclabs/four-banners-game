# Spec 09 — One trump per round, contested positions only

Status: IMPLEMENTED
Owner: Federico Castañeda
Last updated: 2026-12-27

## Purpose

Two rule changes for players. A round has one trump suit, set once the cards are dealt, instead of
a different trump per pile. A position scores only when the winning card beats at least one other
card, so a card that nobody answers is worth nothing.

## Context

Builds on the frozen specs 02 (engine), 03 (players), 04 (service), 05 (UI) and 08 (Monte Carlo).
Those capsules do not change; where they disagree with this spec, this spec wins. It replaces:

- spec 02: the four per-pile trumps, "none for piles 5, 6", "a lone card wins with any suit";
- spec 03: the `resolveBattle` signature in `Knowledge`, and "a behaviour change to a released
  strategy gets a new name", for this change only (BR-902).

## Scope

In:
- Engine: trump draw, scoring of positions, types, schemas, `ENGINE_VERSION`.
- AI strategies `heuristic-v1` and `montecarlo-v1`, adapted to the new rules.
- UI: trump banners and the Spanish rules text.
- `README.md`, `docs/four-banners-rules.md`, `engine.md`, `players.md`, `ui-design.md` and
  `implementation-plan.md`, including re-measured AI results. At a physical table, one of the four
  2s is turned up at random after the deal; its suit is the trump.

Out:
- Letting a player or the dealer choose the trump.
- Migrating or continuing games saved under the old rules.
- Any change to dealing sizes, pile limits, turn order, lead suit, next leader or ranking.
- Layout redesign; a separate trump indicator outside the column banners.
- New strategies. Inside the two strategies, any change needed for FR-908 and BR-903 is allowed;
  `montecarlo-v1` drops the step that moves sampled trumps into "their" pile, which has no meaning
  with one trump.

## Actors

| Actor | Description | Permissions |
|---|---|---|
| Player | The human in seat 0 | Sees the round's trump and own cards; places cards |
| AI player | A seat run by a strategy | Sees what its view holds, trump included |

## Functional Requirements

**FR-901 (Must) — Trump draw.**
Given a new round, when the hands have been dealt, then exactly one trump suit is drawn at random
from the four suits and announced in the same `round-started` event, before any card is placed.

**FR-902 (Must) — Trump applies to the whole round.**
Given a round with trump suit T, when any pile (1 to 6) is resolved, then T is its trump, and T
does not change until the next round is dealt.

**FR-903 (Must) — Lone card.**
Given a position where only one seat has a card, when it is resolved, then nobody wins it, whatever
the card's suit, trump included.

**FR-904 (Must) — Contested position.**
Given a position where two or more seats have a card, when it is resolved, then the highest trump
wins; without a trump, the highest card of the pile's lead suit; with neither, nobody.

**FR-905 (Must) — Trump on screen.**
Given a round on the table, when the player looks at any pile column, then its banner shows the
round's trump suit, and no banner reads "Sin triunfo".

**FR-906 (Must) — Rules text.**
Given the `Cómo se juega` dialog, when it is opened, then it describes one trump per round drawn
after the deal and states that a card alone in its position scores nothing.

**FR-907 (Must) — Old games.**
Given a game saved with engine version 1, when it is read or played with a valid token, then the
API answers 410 `game_unsupported`.

**FR-908 (Must) — AI scoring knowledge.**
Given any position, when `heuristic-v1` or `montecarlo-v1` estimates a card's chance of scoring
there, then it counts only the outcomes in which at least one rival has a card there and the card
beats them all.

## Business Rules

**BR-901 — Position scoring.** A position is worth 1 point to its winner, and it has a winner only
if the winning card beats at least one other card. *Rationale:* a point has to be taken from
someone. *Consequence:* position 1 of every pile is contested and holds a card of the lead suit
(the leader's), so every pile has at least one point and a next leader.

**BR-902 — Strategy names stay.** `heuristic-v1` and `montecarlo-v1` keep their names although
their behaviour changes. *Rationale:* the naming rule protects games in progress, and FR-907 ends
all of them. *Exception:* none.

**BR-903 — AI strength.** Under the new rules, over 200 deals (seed `eval`) at each player count
from 2 to 6, `montecarlo-v1` against `heuristic-v1`, and `heuristic-v1` against `random-v1`, each
have mean difference − 3 standard errors > 0. *Rationale:* the default opponent must still be the
strongest. If it cannot be met, or NFR-901 cannot, the work stops and the owner decides.

## Non-Functional Requirements

- **NFR-901** — Every AI decision in the BR-903 evaluations takes under 50 ms on an Apple silicon
  laptop with nothing else running.
- **NFR-902** — `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:sim` and `pnpm build` pass;
  `pnpm test:restart` passes after the build; `pnpm test:sim` takes under 300 s on an Apple silicon laptop.

## Data & Interfaces

The list `trumps: Suit[]` becomes a single `trump: Suit`:

| Where | Before | After |
|---|---|---|
| `GameState`, `TableView`, `round-started` | `trumps: Suit[]` | `trump: Suit` |
| `pile-revealed`, `PileResult`, `RevealedPile` | `trump: Suit \| null` | `trump: Suit` |
| `resolveBattle(piles, …, leader)`, also in `Knowledge` | `trumps: Suit[]` | `trump: Suit` |

- `resolveBattle` throws `RangeError` when `trump` is not one of `S`, `H`, `D`, `C`.
- Round `r` uses `deriveRng(seed, 'deal', r)`: it shuffles the deck first, then draws
  `SUITS[rng.int(0, 3)]` as the trump. The dealer draw and the order of dealing are unchanged.
- The deck is still the 48 cards without the 2s.
- `ENGINE_VERSION` becomes 2.
- No route, request body, error code, storage key or `localStorage` key changes.

## Verification Criteria

VC-901: a new game, and each later round of a game → `round-started` carries one `trump`, the suit
drawn from the round's stream after the deck shuffle; state and views hold the same one. (FR-901)

VC-902: a six-pile round with trump H → all six `pile-revealed` events carry `H`, and a low heart
beats a higher lead-suit card in pile 6. (FR-902)

VC-903: a position with one card, of the trump suit, of the lead suit or of another → winner
`null` and no point. A `trump` outside the four suits → `RangeError`. (FR-903, BR-901)

VC-904: contested positions: two trumps → the higher; one trump and a higher lead-suit card → the
trump; no trump → the highest lead-suit card; neither → `null`. (FR-904)

VC-905: two seats tie for most points in a pile → the lead passes to the one who won latest, and
an uncontested last position does not count. (BR-901)

VC-906: a table with 6 piles and trump H → six banners show hearts, none reads "Sin triunfo".
(FR-905)

VC-907: the rules dialog → its text has the FR-906 statements and not "Las pilas 5 y 6 van sin
triunfo". (FR-906)

VC-908: a stored game with `engineVersion: 1` → read and move answer 410 `game_unsupported`.
(FR-907)

VC-909: a last placement of a card that can win, choosing between a position no rival reaches
(listed first) and one where it beats the rival's card → both strategies take the second. (FR-908)

VC-910: `pnpm eval` for the two pairs of BR-903 at 2 to 6 players → every mean − 3 SE is above 0
and every longest decision is under 50 ms. (BR-903, NFR-901)

VC-911: the NFR-902 commands → all exit 0, and `pnpm test:sim` within its time. (BR-902, NFR-902)

## Open Questions

None.

## Assumptions

- "Selected after the cards are distributed" means a random draw shown to everyone (owner's
  answer, 2026-12-27).
