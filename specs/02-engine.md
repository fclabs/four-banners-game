# Spec 02: Domain and engine (milestone 1)

Sources: [rules](../docs/four-banners-rules.md), [implementation plan](../docs/implementation-plan.md) §3, §5, §8. Builds on [spec 01](./01-scaffold.md), whose layer rules (BR-001 to BR-003) apply unchanged.

## Purpose

Implement the Four Banners rules as a pure, deterministic engine that the service, the AI players and the UI of later milestones build on. The engine holds the whole game: dealing, placing cards, resolving battles, scoring and hiding what a seat may not see.

## Scope

**In**
- `src/domain`: every type under Data & Interfaces, including `GameState`, `Transition` and `BattleResult`, so that later layers can import them; the rule tables.
- `src/engine`: seeded random streams, `createGame`, `currentActor`, `legalMoves`, `applyMove`, `tableViewFor`, `resolveBattle`.
- Lint rules that keep `src/domain`, `src/engine` and `src/players` pure.
- Unit tests and simulation tests.

**Out**
- AI strategies, the player registry and the simulator script (milestone 2).
- Storage, service, HTTP, Zod schemas, seat tokens, seed generation (milestone 3).
- Any UI and any Spanish text.
- Replaying a game from a move log.
- Tables for 7 or 8 players: the app seats 2 to 6 (plan §1).

## Actors

| Actor | Description | Permissions |
|---|---|---|
| Caller | The service, a script or a test | Creates games, applies moves for any seat, reads state |
| Seat | A human or AI player, seen through a view | Learns only what FR-112 allows |

## Data & Interfaces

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

## Functional Requirements

All are Must.

**Setup and dealing**
- **FR-101**: Given 2 to 6 seats, a non-empty `gameId` and a non-empty `seed`, when `createGame` is called, then it returns a state in `positioning`, round 1, all scores 0, and the events `game-started` then `round-started`.
- **FR-102**: Given fewer than 2 or more than 6 seats, an empty `gameId` or an empty `seed`, when `createGame` is called, then it throws `SetupError` whose message names every problem found.
- **FR-103**: Given a new game, then the first dealer is `deriveRng(seed, 'dealer').int(0, N − 1)`, and each later round's dealer is the player to the left of the previous one.
- **FR-104**: Given round r starts, then with `rng = deriveRng(seed, 'deal', r)` the trumps are the suits of `rng.shuffle(['2S','2H','2D','2C'])`, the deck is `rng.shuffle(D)` where D lists suits S, H, D, C and within each suit ranks 3 to A, and deck card k (from 0) goes to seat `(dealer + 1 + k) mod N` for k below `N × cardsPerPlayer`.
- **FR-105**: Hands, in state and view, are ordered by suit S, H, D, C and then by rank from A down to 3.

**Positioning**
- **FR-106**: Given `positioning`, then `currentActor` is the player to the dealer's left for the first placement of the round, and after each placement it moves one seat left. In `game-over` it is `null`.
- **FR-107**: Given the current actor, when `legalMoves` is called for that seat, then it returns exactly the (card in hand, pile) pairs allowed by BR-103, ordered by the card's place in the hand and then by pile. For any other seat from 0 to N−1, and in `game-over`, it returns `[]`. A seat outside that range throws (FR-113).
- **FR-108**: Given a legal move id for the current actor, when `applyMove` is called, then the card leaves the hand and takes the next position of that pile, and the first event is `card-placed` with that seat, pile and position and no card.
- **FR-109**: Given `applyMove` cannot accept the call, then it throws `IllegalMoveError` with `reason` = `game-over` (the game has ended), else `not-your-turn` (the seat is not the current actor), else `unknown-move` (the id is not in `legalMoves`). The state is unchanged.

**Battle and end of round**
- **FR-110**: Given the placement empties the last hand, then the same `applyMove` resolves the battle with `resolveBattle`, leader = player to the dealer's left, and emits after `card-placed`, for each pile in order: `pile-revealed`, one `position-resolved` per position in order, `pile-completed`. It then adds the points to the scores and emits `round-completed`.
- **FR-111**: Given `round-completed` and rounds remain, then the same transition deals the next round and emits `round-started`. Given it was the last round, then the phase becomes `game-over`, hands are empty, the last round's piles remain, and it emits `game-over` with `ranking: rankScores(totals)`. `rankScores(scores: number[])`, exported by the engine, returns `{ seat, score, place }[]` sorted by score (high first) then seat; equal scores share a place and the next place is skipped (1, 1, 3).

**Views**
- **FR-112**: `tableViewFor(state, seat)` returns exactly the `TableView` fields above. It contains no other seat's hand or pile cards, no undealt card and no seed.
- **FR-113**: Given a seat outside 0 to N−1, then `tableViewFor` and `legalMoves` throw `RangeError`.

**Battle resolution**
- **FR-114**: Given `resolveBattle` input in which every seat has at least one card in every pile, then it returns a `BattleResult` following BR-104 to BR-106.
- **FR-115**: Given no piles, a pile without one list per seat, an empty list for any seat, fewer than 2 seats, `trumps` not of length 4, or a `leader` outside the seats, then `resolveBattle` throws `RangeError`.

**Random streams**
- **FR-116**: `deriveRng` returns a stream that depends only on the seed and labels: the first 16 bytes of `SHA-256(JSON.stringify([seed, ...labels]))`, read as four little-endian uint32 words, seed xoshiro128**, with rejection sampling for `int` and Fisher–Yates for `shuffle`, as in `la-podrida-game/src/engine/rng.ts`.

## Business Rules

- **BR-101 (round plan)**: Round r deals r + 2 cards each. The largest hand is 12 for 2 to 4 players, 9 for 5 and 8 for 6, giving 10, 7 and 6 rounds. Rationale: the rules' Rounds table. Exception: none.
- **BR-102 (piles)**: 3 cards → 2 piles; 4–6 → 3; 7–8 → 4; 9–10 → 5; 11–12 → 6. The minimum per pile is 1 and the maximum equals the number of piles. Rationale: the rules' Positioning table. Exception: none.
- **BR-103 (legal placement)**: A card may go into a pile only if the pile is below the maximum and, after placing, the cards left in hand are at least the number of the player's empty piles. Rationale: every pile must end non-empty. Exception: none.
- **BR-104 (position winner)**: The lead suit of a pile is the suit of its leader's position 1 card. At each position the highest card of the pile's trump suit wins; with no trump, the highest card of the lead suit; with neither, nobody. A seat without a card at that position cannot win it. If exactly one seat has a card there, it wins with any suit. Pile p uses trump #p for p ≤ 4; piles 5 and 6 have none. Exception: none.
- **BR-105 (points)**: Each position won is 1 point. Winning a pile gives no bonus.
- **BR-106 (next leader)**: The seat with the most points in a pile leads the next one; among tied seats, the one that won the latest position of that pile. Every pile has at least one winner, because the leader's first card is of the lead suit. The leader of pile 1 is always the player to the dealer's left.
- **BR-107 (immutability)**: No engine function changes its arguments.
- **BR-108 (purity)**: `src/domain`, `src/engine` and `src/players` must not use `Date`, `Math.random`, `crypto`, `performance`, `process`, `fetch`, `setTimeout` or `setInterval`; `pnpm lint` reports any of them there. Rationale: the same seed and moves must always give the same game. Exception: none.

## Non-Functional Requirements

- **NFR-101**: `GameState`, events and views are plain JSON: `JSON.parse(JSON.stringify(x))` is deeply equal to `x`, and a game continued from a parsed state produces the same events as from the original.
- **NFR-102**: `pnpm test:sim` plays at least 1,000 complete games at each player count from 2 to 6 and finishes in under 300 seconds on the development machine.
- **NFR-103**: The only new runtime dependency is `@noble/hashes` 2.4.0.

## Verification Criteria

- **VC-101** (FR-101): for N = 2 to 6, a new game is in `positioning`, round 1, scores all 0, 3 cards in every hand, 2 piles, events `game-started`, `round-started`; `roundSizes` is 3 to 12, 3 to 9 and 3 to 8 as BR-101 says.
- **VC-102** (FR-102): 1 seat, 7 seats, empty `gameId`, empty `seed` each throw `SetupError`; an input with two problems names both.
- **VC-103** (FR-103, FR-104): for a fixed seed, the dealer, trumps and every hand of round 1 equal those computed in the test from `deriveRng` as FR-103 and FR-104 describe, and equal a literal expected fixture; the dealer of round 2 is one seat left.
- **VC-104** (FR-105): a hand holding several suits and ranks, including 10 and A, comes out in the stated order.
- **VC-105** (FR-106): in a 3-seat round, actors go dealer+1, dealer+2, dealer, … for 9 placements; after game over the actor is `null`.
- **VC-106** (FR-107, BR-103): with 2 empty piles and 2 cards left, only empty piles are legal; with a full pile, it is not offered; moves are in the stated order; a non-actor gets `[]`.
- **VC-107** (BR-101, BR-102): a table test covers every hand size 3 to 12 (piles and maximum) and every player count (rounds).
- **VC-108** (FR-108, BR-107): applying a move to a deeply frozen state succeeds, leaves it unchanged, moves the card, and the `card-placed` event has no card field.
- **VC-109** (FR-109): each of the three reasons is thrown in its situation; with several applicable, the first in the listed order wins.
- **VC-110** (FR-110): the last placement of a round returns the events in the stated order, one `position-resolved` per position of the longest list in that pile, and totals equal to previous scores plus points.
- **VC-111** (FR-111): after a non-last round the state is at the next round with a fresh deal; after the last it is `game-over` with empty hands and piles kept, and the event's ranking equals `rankScores(scores)`; `rankScores([5, 3, 5])` gives seats 0, 2, 1 with places 1, 1, 3.
- **VC-112** (FR-112): at every step of a full simulated game, no card string in a seat's view or in any event other than `pile-revealed` (except the trumps, which are 2s) belongs to another seat's hand or unrevealed piles or to the undealt cards, and the view has no key outside `TableView`; the seed appears nowhere in either.
- **VC-113** (FR-113): seat −1 and seat N throw `RangeError` in both functions.
- **VC-114** (FR-114, BR-104, BR-105, BR-106): the rules' example (Ana ♠9 ♥4 ♣K, Ben ♠Q ♠A, Carla ♦A ♥7 ♣5, trump ♥, Ana leads), followed by a second pile of any one card per seat, gives for pile 1 winners Ben, Carla, nobody, points 0, 1, 1 and `nextLeader` Carla; `piles[1].leader` is Carla and `piles[1].nextLeader` is `null`.
- **VC-115** (BR-104): a lone card of an unrelated suit wins its position; trump beats a higher lead-suit card; pile 5 ignores all four trump suits.
- **VC-116** (BR-106): a three-way tie goes to the tied seat that won latest; a seat that won latest but has fewer points does not lead. Each case asserts `nextLeader` on a pile followed by another.
- **VC-117** (FR-115): each invalid input throws `RangeError`.
- **VC-118** (FR-116): same seed and labels give the same 1,000 values, different labels differ, the first 5 values of a fixed seed equal a literal fixture taken from the reference implementation, `int` stays within bounds, and `shuffle` returns a permutation without changing its input.
- **VC-119** (BR-108): a test lints a sample using each forbidden name in each of the three core folders with the project config and gets an error; the same sample in `src/service` gets no purity error.
- **VC-120** (NFR-101): during a simulated game at each player count, state, events and views survive a JSON round trip, and continuing from the parsed state gives identical events.
- **VC-121** (NFR-102): `pnpm test:sim` passes within 300 seconds, playing 1,000 games per player count with random legal moves, and checking after every placement: all dealt cards are distinct, hands plus piles hold exactly `N × cardsPerPlayer` cards, no pile exceeds its maximum, the actor has at least one legal move; at every battle every pile is non-empty; the same seed and moves replayed give the same final scores.
- **VC-123** (FR-101, FR-108, FR-110, FR-111): over a full game, every event has exactly the fields of the events table, and each value matches the state it describes (for example dealer, `pileCount`, trumps, `leader`, `leadSuit`, totals).
- **VC-122** (NFR-103): `package.json` adds only `@noble/hashes` 2.4.0 to `dependencies`, and `pnpm typecheck`, `lint`, `test` and `build` pass.

## Decisions taken by delegation

| ID | Question | Decision |
|---|---|---|
| D-101 | The rules allow 2 to 8 players, the plan 2 to 6 | 2 to 6; the engine rejects 7 and 8 |
| D-102 | How is 10 written in a card id? | `10`, e.g. `10H` |
| D-103 | Who leads pile 1 in later rounds? | The player to the dealer's left, every round |
| D-104 | Card order in a hand | Suit S, H, D, C; high to low |
| D-105 | Which random generator? | La Podrida's (SHA-256 derived xoshiro128**), copied |
| D-106 | What remains visible after the game ends? | The last round's piles (own only, in a view) |
| D-107 | Does a view keep past rounds' revealed piles? | No; they are in the events, which milestone 3 stores |

## Open Questions

None.

## Assumptions

- The caller supplies a secret, unpredictable seed in production.
- Seat names are not validated here; milestone 3 validates input.
