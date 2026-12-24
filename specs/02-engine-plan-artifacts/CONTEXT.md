# Context

## Current state
Milestone 1 (domain and engine) is complete: all 4 iterations are on branch `feat/milestones-0-1`
(never pushed). A whole game can be created, played to the end and viewed per seat through
`src/engine/index.ts`; the core is linted for purity, simulated at scale and documented in
`docs/engine.md`.

## File map
- `src/domain/cards.ts`: suits, ranks, `Card`, deck, hand order.
- `src/domain/rules.ts`: player limits, round plan, pile table.
- `src/domain/types.ts`: every other data type, `GameState` and the `GameEvent` union included.
- `src/engine/rng.ts`: `deriveRng` (copied from `la-podrida-game`).
- `src/engine/battle.ts`: `resolveBattle`.
- `src/engine/ranking.ts`: `rankScores`.
- `src/engine/game.ts`: `createGame`, `currentActor`, `legalMoves`, `applyMove`, dealing and end of
  round.
- `src/engine/view.ts`: `tableViewFor`.
- `src/engine/errors.ts`: `SetupError`, `IllegalMoveError`.
- `src/engine/index.ts`: the public API.
- `src/{players,service,state,storage}/`, `scripts/`: empty (`.gitkeep`).
- `eslint.config.mjs`: layer boundaries and, for `src/{domain,engine,players}`, the purity rules.
- `tests/sim/games.test.ts`: 1,000 random games per player count 2 to 6, about 50 s.
- `docs/engine.md`: the engine's public documentation; `docs/development.md`, `README.md` updated.
- `tests/support/random-game.ts`: `playRandomGame`, `seatsFor`; `tests/support/freeze.ts`:
  `deepFreeze`.
- `tests/unit/{cards,rules,rng,battle,ranking,game-setup,game-moves,game-flow,view,
  purity-rules}.test.ts`, plus the scaffold's `dependency-versions` and `layer-boundaries` tests.
- Scaffold files (toolchain, `app/`, `tools/eslint-rules/`, CI, `docs/development.md`): see
  `specs/01-scaffold-plan-artifacts/CONTEXT.md`.

## Public interfaces
`src/domain/cards.ts`
- `SUITS` (S, H, D, C), `RANKS` ('3'..'A', ascending), types `Suit`, `Rank`, `Card`.
- `DECK: readonly Card[]` (frozen; suits in `SUITS` order, ranks 3 to A).
- `suitOf(card)`, `rankOf(card)`, `rankValue(card): number` (index in `RANKS`).
- `compareHandCards(a, b)`, `sortHand(cards): Card[]` (copy; S, H, D, C then A down to 3).

`src/domain/rules.ts` (unknown player count or hand size throws `RangeError`)
- `MIN_PLAYERS` 2, `MAX_PLAYERS` 6, `FIRST_HAND_SIZE` 3, `MIN_CARDS_PER_PILE` 1.
- `largestHand(players)`, `roundCount(players)`, `roundSizes(players): number[]`.
- `cardsPerPlayer(round)` (= round + 2, no range check).
- `pileCount(handSize)`, `maxCardsPerPile(handSize)`.

`src/domain/types.ts`
- `SeatInfo`, `LegalMove`, `Rng`, `Phase`, `Placement {seat, pile}`, `GameState`, `PileResult`,
  `BattleResult {piles: PileResult[], points}`, `TableView`, `RankingEntry {seat, score, place}`,
  `GameEvent`, `Transition {state, events}`. Re-exports `Card`, `Rank`, `Suit`.
- `GameState`: `gameId`, `seed`, `seats`, `phase`, `round`, `dealer`, `trumps: Suit[]`,
  `hands[seat]`, `piles[pile][seat]` (position order), `placements` (this round), `scores`.

`src/engine/index.ts` (the public API; data types come from `src/domain`)
- `createGame({gameId, seats, seed}): Transition`; `SetupError` names every problem, joined by `; `.
- `currentActor(state): number | null`.
- `legalMoves(state, seat): LegalMove[]`; `[]` for a non-actor; `RangeError` outside the seats.
- `applyMove(state, seat, moveId): Transition`; throws `IllegalMoveError` with `reason`
  `'game-over' | 'not-your-turn' | 'unknown-move'` (type `IllegalMoveReason`), checked in that order.
- `tableViewFor(state, seat): TableView`; `RangeError` outside the seats.
- `resolveBattle`, `rankScores`, `deriveRng`, `SetupError`, `IllegalMoveError`.

Test helpers
- `playRandomGame(players, seed): Generator<{before: GameState | null, move: {seat, id} | null,
  state, events}>`: first the creation (`before` and `move` null), then every placement to the end.
- `seatsFor(players): SeatInfo[]`.

`src/engine/rng.ts`
- `deriveRng(seed, ...labels): Rng`; also `rngFromSource(next)`, `createXoshiro128ss(words)`.

`src/engine/battle.ts`
- `resolveBattle(piles: readonly Card[][][], trumps: readonly Suit[], leader: number):
  BattleResult`. `piles[pile][seat]` in position order; throws `RangeError` on invalid input.
- Result: `piles[i]` is `{pile, leader, leadSuit, trump, positions: [{position, winner}],
  points, nextLeader}` with `positions` as long as the pile's longest list, `points` per seat,
  `winner` null when nobody wins, `trump` null for piles 5 and up, `nextLeader` null on the last
  pile. Top-level `points` is the per-seat sum.

`src/engine/ranking.ts`
- `rankScores(scores: readonly number[]): RankingEntry[]` (`scores` by seat; sorted by score
  high first then seat; places 1, 1, 3).

## Conventions & invariants
- Piles, positions and rounds are numbered from 1; arrays index from 0. Seats from 0.
- State, events and views are plain JSON.
- `GameState` stores no derivable values: cards per player, pile count and round count come from
  `rules.ts`; the current actor is `(dealer + 1 + placements.length) % N` while positioning.
- Engine functions never change their arguments: `applyMove` works on a `structuredClone`.
- Seats are copied field by field (`name`, `kind`, `strategy`) into state, events and views.
- At game over `round`, `dealer`, `trumps`, `piles` and `placements` are those of the last round.
- Layer rules and Vitest layout: unchanged from the scaffold. `vitest.sim.config.ts` sets a 300 s
  test timeout.
- The core may not use `Date`, `Math.random`, `crypto`, `performance`, `process`, `fetch`,
  `setTimeout` or `setInterval`.

## Commands
Node 24 is required: `npx -y -p node@24 -c 'pnpm <script>'` (`typecheck`, `lint`, `test`,
`build`, `test:sim`). Do not put `${...}` inside the `-c` string: npm rejects it.

## Known gaps
- The purity rules do not report access through `globalThis.`.
- A comment in `.github/workflows/ci.yml` still says the simulation job "passes while there are
  none".
- Hosted CI not yet observed.
