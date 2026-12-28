# The game engine

The engine is the part of Four Banners that knows the [rules of the game](four-banners-rules.md):
it deals, takes card placements, resolves battles, scores, and hides from each seat what it may not
see. It is pure and deterministic, lives in `src/engine`, and takes its data types and rule tables
from `src/domain`.

It does not store games, serve requests, choose moves for AI players or draw anything. The code
that calls it (the caller) does that. AI moves are chosen by the [players](players.md).

## What it does

A game has 2 to 6 seats, numbered 0 to N−1. The player to the left of seat `s` is `(s + 1) % N`.
Rounds, piles and positions are numbered from 1 (in arrays, index 0 is number 1).

- **Setup.** The first dealer is drawn at random; the deal then passes one seat left each round.
- **Deal.** Each round deals `state.roundSizes[round − 1]` cards to each player and then draws the
  trump suit. `createGame` takes `length`, `full` (default) or `short`; see the
  [rules](four-banners-rules.md#rounds) for both plans. A pile takes at most
  `min(piles, cards − piles + 1)` cards, sent to players as `maxPerPile`.
- **Positioning.** Starting left of the dealer, seats take turns placing one card in one of their
  own piles. The engine offers only placements after which every pile can still end non-empty.
- **Battle.** The placement that empties the last hand also resolves every pile, scores it, and
  deals the next round or ends the game. There is no separate call for this.
- **End.** After the last round the phase is `game-over`, hands are empty and the last round's
  piles remain.

Cards are strings of rank then suit, such as `10H` or `QS`; suits are `S`, `H`, `D`, `C`. Hands are
kept ordered by suit in that order, then from A down to 3. The four 2s are never dealt: `trump` is
the one suit that trumps every pile of the round.

## Public API

Import the functions from `@/src/engine`, the data types from `@/src/domain/types` and
`@/src/domain/cards`, and the rule tables from `@/src/domain/rules`.

| Function                              | Returns                                                     |
| ------------------------------------- | ----------------------------------------------------------- |
| `createGame({ gameId, seats, seed, length })` | `{ state, events }` for a new game, round 1 already dealt   |
| `currentActor(state)`                 | The seat to place next, or `null` once the game is over     |
| `legalMoves(state, seat)`             | Moves `{ id, card, pile }`, ordered by hand place, then pile |
| `applyMove(state, seat, moveId)`      | `{ state, events }` after the placement                     |
| `tableViewFor(state, seat)`           | What that seat may see                                      |
| `resolveBattle(piles, trump, leader)`  | Winners, points and leaders, pile by pile                  |
| `rankScores(scores)`                  | `{ seat, score, place }[]`, best first                      |
| `deriveRng(seed, ...labels)`          | A seeded random stream                                      |

A seat is `{ name, kind: 'human' | 'ai', strategy }`. A move id is `place:<card>:<pile>`.
`legalMoves` returns `[]` for a seat that is not to move.

No function changes its arguments; `applyMove` returns a new state. `GameState` is plain JSON, so it
can be stored and parsed back, and play continues exactly as before. It holds the seed and every
hand: only the caller may hold it, and players must be given views instead.

### Example

A complete two-player game in which each seat always takes its first legal move:

```ts
import type { SeatInfo } from '@/src/domain/types';
import { applyMove, createGame, currentActor, legalMoves, tableViewFor } from '@/src/engine';

const seats: SeatInfo[] = [
  { name: 'Ana', kind: 'human', strategy: null },
  { name: 'Ben', kind: 'ai', strategy: 'first-move' },
];
let { state, events } = createGame({ gameId: 'demo', seats, seed: 'demo-seed' });

console.log(tableViewFor(state, 0).hand);

for (let seat = currentActor(state); seat !== null; seat = currentActor(state)) {
  const [move] = legalMoves(state, seat);
  ({ state, events } = applyMove(state, seat, move!.id));
}

console.log(state.phase, state.scores);
console.log(events.at(-1));
```

### Battles on their own

`resolveBattle` can be used without a game. `piles[pile][seat]` is that seat's cards in that pile
in position order, `trump` is the trump suit and `leader` leads pile 1. The result has `points` per
seat and, for each pile, its `leader`, `leadSuit`, `trump`, the winner of each position (`null`
when nobody wins), the pile's `points` and the `nextLeader` (`null` on the last pile).

The highest trump wins a position; without a trump, the highest card of the lead suit; with
neither, nobody. Nobody wins a position with only one card: a point needs a card to beat. The next pile
is led by whoever won most points in this one, and among tied players by the one that won the
latest position.

`resolveBattle` checks only the shape of its input (at least one pile and two seats, one non-empty
list per seat in every pile, a trump suit, a valid leader), not whether the cards could come from a
real game.

### Errors

| Error                               | Thrown by                                                   |
| ----------------------------------- | ----------------------------------------------------------- |
| `SetupError`                        | `createGame`: not 2 to 6 seats, empty `gameId` or `seed`. The message names every problem |
| `IllegalMoveError`                  | `applyMove`. `reason` is `game-over`, `not-your-turn` or `unknown-move`, checked in that order |
| `RangeError`                        | `legalMoves`, `tableViewFor`: no such seat. `resolveBattle`: malformed input |

`SetupError` and `IllegalMoveError` are exported by `@/src/engine`. Seat names are not validated.

## Events

`createGame` and `applyMove` return what happened as a list of events, told apart by `type`.

| `type`              | Fields                                                           |
| ------------------- | ---------------------------------------------------------------- |
| `game-started`      | `gameId`, `seats`, `roundSizes` (cards per player, each round)   |
| `round-started`     | `round`, `dealer`, `cardsPerPlayer`, `pileCount`, `maxPerPile`, `trump`        |
| `card-placed`       | `seat`, `pile`, `position`                                       |
| `pile-revealed`     | `pile`, `cards` (by seat), `leader`, `leadSuit`, `trump`         |
| `position-resolved` | `pile`, `position`, `winner`                                     |
| `pile-completed`    | `pile`, `points`, `nextLeader`                                   |
| `round-completed`   | `round`, `points`, `totals`                                      |
| `game-over`         | `ranking`                                                        |

A new game gives `game-started`, `round-started`. A placement gives `card-placed`. The last
placement of a round continues with, for each pile in order, `pile-revealed`, one
`position-resolved` per position and `pile-completed`; then `round-completed`; then either
`round-started` or `game-over`.

Events never expose a hidden card: `card-placed` does not name the card, and cards appear only in
`pile-revealed`, once everyone turns them up. They can therefore be shown to every seat.

In a ranking, players are sorted by score and then seat. Equal scores share a place and the next
place is skipped: 1, 1, 3.

## Views

`tableViewFor(state, seat)` returns:

| Field                                  | Contents                                  |
| -------------------------------------- | ----------------------------------------- |
| `gameId`, `seat`, `seats`, `phase`     | The game and who is looking               |
| `round`, `rounds`                      | Current round and how many there are      |
| `cardsPerPlayer`, `pileCount`, `maxPerPile`, `dealer` | This round's setup                       |
| `toAct`                                | The seat to move, or `null`               |
| `trump`                                | The round's trump suit                    |
| `hand`                                 | Own hand                                  |
| `piles`                                | Own piles: `piles[pile][position]`        |
| `pileCounts`, `handCounts`             | Card counts for every seat                |
| `placements`                           | This round's `{ seat, pile }`, in order   |
| `scores`                               | Totals per seat                           |

A view holds no other seat's cards, no undealt card and no seed. Seats carry only `name`, `kind`
and `strategy`: any other property passed to `createGame` is dropped from state, events and views,
so keep such data (a token, say) elsewhere. After the game ends, a view still shows the last
round: its own piles, the order of placements, the dealer and the trump.

## Randomness and determinism

The seed and the moves decide everything: the same `seats`, `seed` and move ids always give the
same states and events, on any runtime.

All randomness comes from `deriveRng(seed, ...labels)`, which gives an `Rng` with `int(min, max)`
(both included) and `shuffle(items)` (returns a copy). The first 16 bytes of
`SHA-256(JSON.stringify([seed, ...labels]))`, read as four little-endian 32-bit words, seed a
xoshiro128** generator; `int` uses rejection sampling and `shuffle` is Fisher–Yates.

- The first dealer is `deriveRng(seed, 'dealer').int(0, N − 1)`.
- Each round uses `deriveRng(seed, 'deal', round)`: it shuffles the 48-card deck (suits `S`, `H`,
  `D`, `C`, ranks 3 to A in each), then draws the trump as `SUITS[int(0, 3)]`. Card `k` of the
  deck, from 0, goes to seat `(dealer + 1 + k) % N` until every hand is full.

Changing any of this changes the games that existing seeds produce. In production the seed must be
secret and unpredictable, since anyone who knows it knows every hand; the caller generates it.

## Purity

`src/domain`, `src/engine` and `src/players` must not depend on a clock, ambient randomness or the
outside world. `pnpm lint` reports `Date`, `Math.random`, `crypto`, `performance`, `process`,
`fetch`, `setTimeout` and `setInterval` there. What those folders may import is limited too; see
the [development guide](development.md).

## Tests

`pnpm test` runs the unit tests. `pnpm test:sim` plays 1,000 games at each player count from 2 to 6
with random legal moves, checking the table after every placement and replaying each game. That
takes about a minute on a development laptop. The same command also runs the
[player](players.md) simulations.

## Limits

- 2 to 6 players. The rules also describe 7 and 8, which the engine rejects.
- Past rounds' piles are not kept in the state or in views. They appear only in the events, so a
  caller that wants history must keep the events (`extendHistory` in the [players](players.md) does
  this).
- There is no function that rebuilds a game from a list of moves; call `createGame` and then
  `applyMove` for each.
- The purity check does not see access through `globalThis.` (for example `globalThis.Date`). Do
  not use it in the core.
