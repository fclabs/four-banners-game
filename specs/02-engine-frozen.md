# Frozen: Spec 02 — Domain and engine (milestone 1)

Source: [02-engine.md](./02-engine.md)
Status: SHIPPED
Frozen: 2026-12-24
PR / commit: https://github.com/fclabs/four-banners-game/pull/1 (merge 4665cbb)

## Purpose

Implement the Four Banners rules as a pure, deterministic engine that the service, the AI players and the UI of later milestones build on. The engine holds the whole game: dealing, placing cards, resolving battles, scoring and hiding what a seat may not see.

## What it does
Usage guide: [docs/engine.md](../docs/engine.md). Public API: `src/engine/index.ts`; types and rule tables: `src/domain`.

- `createGame` takes 2–6 seats and non-empty `gameId` and `seed`, else throws `SetupError` naming every problem.
- The first dealer is `deriveRng(seed,'dealer').int(0,N−1)`, then rotates left. Round r uses `deriveRng(seed,'deal',r)`: first shuffle the 2s for the trumps, then the 44-card deck (suits S,H,D,C; ranks 3–A), dealt from the dealer's left.
- Hands are ordered S,H,D,C, then A down to 3.
- Round r deals r+2 cards, up to 12 (2–4 players, 10 rounds), 9 (5, 7 rounds) or 8 (6, 6 rounds).
- Piles by hand size: 3→2, 4–6→3, 7–8→4, 9–10→5, 11–12→6. Pile maximum equals the pile count; every pile ends non-empty.
- Placing goes clockwise from the dealer's left. `legalMoves` returns `[]` for non-actors and after game over, ordered by hand position then pile.
- `applyMove` throws `IllegalMoveError` with `reason` `game-over`, `not-your-turn` or `unknown-move`, checked in that order.
- The last placement of a round resolves the battle, scores, and deals the next round or ends the game in the same transition; after the end, hands are empty and the last piles remain.
- Lead suit is the leader's first card. Highest trump wins a position, else highest lead-suit card, else nobody; a lone card wins with any suit. Pile p uses trump #p (none for piles 5, 6).
- Each position is 1 point. Most points in a pile leads the next; ties go to whoever won latest. The dealer's left leads pile 1.
- `rankScores(scores)` returns `{seat,score,place}[]` by score then seat; ties share a place (1,1,3).
- `resolveBattle` throws `RangeError` on malformed input; `tableViewFor` and `legalMoves` do for an out-of-range seat.
- A view holds only the `TableView` fields: no other seat's cards, undealt cards or seed.
- `deriveRng`: xoshiro128** seeded from SHA-256 of `[seed, ...labels]`, as in `la-podrida-game`.

## Public interfaces / data

```ts
type Suit = 'S' | 'H' | 'D' | 'C';
type Rank = '3'|'4'|'5'|'6'|'7'|'8'|'9'|'10'|'J'|'Q'|'K'|'A';   // ascending
type Card = `${Rank}${Suit}`;                                   // "10H", "QS"
interface SeatInfo { name: string; kind: 'human' | 'ai'; strategy: string | null }
interface LegalMove { id: string; card: Card; pile: number }    // id = `place:${card}:${pile}`
interface Rng { int(min: number, max: number): number; shuffle<T>(items: readonly T[]): T[] }
type Phase = 'positioning' | 'game-over';

createGame(input: { gameId: string; seats: SeatInfo[]; seed: string }): Transition
currentActor(state: GameState): number | null
legalMoves(state: GameState, seat: number): LegalMove[]
applyMove(state: GameState, seat: number, moveId: string): Transition   // { state, events }
tableViewFor(state: GameState, seat: number): TableView
resolveBattle(piles: Card[][][], trumps: Suit[], leader: number): BattleResult
deriveRng(seed: string, ...labels: (string | number)[]): Rng
```

Numbering: seats are 0 to N−1 and "the player to the left of seat s" is `(s + 1) mod N`. Piles, positions and rounds start at 1; in arrays, index 0 is pile 1 or position 1.

`piles[pile][seat]` is that seat's cards in that pile, in position order. `trumps` holds the suits of the four 2s, trump #1 first.

```ts
BattleResult = {
  piles: { pile: number; leader: number; leadSuit: Suit; trump: Suit | null;
           positions: { position: number; winner: number | null }[];
           points: number[];              // per seat, this pile
           nextLeader: number | null }[]; // null for the last pile
  points: number[];                       // per seat, all piles
}

TableView = {
  gameId: string; seat: number; seats: SeatInfo[]; phase: Phase;
  round: number; rounds: number; cardsPerPlayer: number; pileCount: number;
  dealer: number; toAct: number | null; trumps: Suit[];
  hand: Card[];                 // own hand
  piles: Card[][];              // own piles: piles[pile][position]
  pileCounts: number[][];       // pileCounts[seat][pile]
  handCounts: number[];         // per seat
  placements: { seat: number; pile: number }[];  // this round, in order
  scores: number[];             // totals per seat
}
```

Events, a union on `type`:

| `type` | Fields |
|---|---|
| `game-started` | `gameId`, `seats`, `roundSizes: number[]` (cards per player, each round) |
| `round-started` | `round`, `dealer`, `cardsPerPlayer`, `pileCount`, `trumps` |
| `card-placed` | `seat`, `pile`, `position` |
| `pile-revealed` | `pile`, `cards: Card[][]` (by seat), `leader`, `leadSuit`, `trump` |
| `position-resolved` | `pile`, `position`, `winner` |
| `pile-completed` | `pile`, `points`, `nextLeader` |
| `round-completed` | `round`, `points`, `totals` |
| `game-over` | `ranking: { seat: number; score: number; place: number }[]` |

`Transition` is `{ state: GameState; events: GameEvent[] }`. `GameState` holds the seed and every hand, so only the caller may hold it; its fields are the implementer's choice.

## Key decisions
- Pure and deterministic: the same seed and moves give the same game, so core layers ban `Date`, `Math.random`, `crypto`, `performance`, `process`, `fetch` and timers by lint. No engine function mutates its arguments.
- `GameState`, events and views are plain JSON, and a parsed state continues identically.
- Past rounds' revealed piles are not kept in views; they are in the events, which milestone 3 stores.
- Randomness is copied from `la-podrida-game` for a proven, seedable generator.

## Known limits (still true at freeze)
- `GameState` holds the seed and all hands: only the caller may hold it.
- The caller must supply a secret, unpredictable seed. Seat names and input shapes are not validated (milestone 3).
- `applyMove` with an out-of-range seat throws `IllegalMoveError`, not `RangeError`.
- The purity lint does not catch access through `globalThis.`.
- 7 and 8 players are rejected, although the rules allow them.
- The only runtime dependency added is `@noble/hashes` 2.4.0.
- Simulation budget: 1,000 games per player count, under 300 s.

## Deliberately excluded
- AI strategies, registry, simulator script (milestone 2); storage, service, HTTP, schemas, tokens, seed generation (milestone 3); UI and Spanish text; replay from a move log.
