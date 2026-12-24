# Context

## Current state
Milestone 1 (domain and engine), iteration 1 of 4 done on branch `feat/milestones-0-1` (never
pushed). Domain types, rule tables and seeded random streams exist. No battle, ranking, game flow
or views yet.

## File map
- `src/domain/cards.ts`: suits, ranks, `Card`, deck, hand order.
- `src/domain/rules.ts`: player limits, round plan, pile table.
- `src/domain/types.ts`: every other data type, `GameState` and the `GameEvent` union included.
- `src/engine/rng.ts`: `deriveRng` (copied from `la-podrida-game`).
- `src/{players,service,state,storage}/`, `scripts/`: empty (`.gitkeep`).
- `tests/unit/{cards,rules,rng}.test.ts`, plus the scaffold's `dependency-versions` and
  `layer-boundaries` tests.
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

`src/engine/rng.ts`
- `deriveRng(seed, ...labels): Rng`; also `rngFromSource(next)`, `createXoshiro128ss(words)`.

## Conventions & invariants
- Piles, positions and rounds are numbered from 1; arrays index from 0. Seats from 0.
- State, events and views are plain JSON.
- `GameState` stores no derivable values: cards per player, pile count and round count come from
  `rules.ts`; the current actor is `(dealer + 1 + placements.length) % N` while positioning.
- Layer rules and Vitest layout: unchanged from the scaffold.

## Commands
Node 24 is required: `npx -y -p node@24 -c 'pnpm <script>'` (`typecheck`, `lint`, `test`,
`build`, `test:sim`). Do not put `${...}` inside the `-c` string: npm rejects it.

## Known gaps
- `docs/development.md` still says `@noble/hashes` is not installed (docs are iteration 4).
- Purity lint rules for `domain`, `engine`, `players` are not in place yet (iteration 4).
- Hosted CI not yet observed.
