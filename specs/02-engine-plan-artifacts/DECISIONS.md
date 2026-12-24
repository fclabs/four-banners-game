# Decisions

## D-001: `GameState` holds no derivable values (Iteration 1)
**Context**: The spec leaves `GameState`'s fields to the implementer.
**Decision**: Store `gameId`, `seed`, `seats`, `phase`, `round`, `dealer`, `trumps`, `hands`,
`piles[pile][seat]`, `placements`, `scores`. Derive cards per player, pile count, round count and
the current actor.
**Rejected**: Storing `toAct`, `pileCount`, `cardsPerPlayer`, `rounds` (copies that can disagree).
**Consequences**: The engine computes them when building views and events. `piles` has the same
shape as `resolveBattle`'s input.

## D-002: Trumps are suits; the 2s are not `Card` values (Iteration 1)
**Context**: `Rank` starts at 3, but FR-104 shuffles the four 2s.
**Decision**: `trumps` is `Suit[]` and no type or constant for the 2s exists. A Fisher–Yates
shuffle of `SUITS` draws the same numbers and gives the same permutation as shuffling
`['2S','2H','2D','2C']`.
**Rejected**: Widening `Card` to include 2s.
**Consequences**: The dealing code calls `rng.shuffle(SUITS)` first, then `rng.shuffle(DECK)`.

## D-003: `resolveBattle` validates shape only (Iteration 2)
**Context**: FR-115 lists the inputs that throw.
**Decision**: Check exactly that list (the seat count is that of pile 1; a non-integer leader is
outside the seats). Card strings, duplicate cards, trump suits, pile count and pile size are not
checked.
**Rejected**: Validating game legality, which the positioning rules of the engine already ensure.
**Consequences**: Callers other than the engine get a result for any well-shaped input.

## D-004: The last round's `placements` remain after the game ends (Iteration 3)
**Context**: FR-111 says the last round's piles remain; it says nothing about `placements`,
described as this round's placements.
**Decision**: Keep them, with `round`, `dealer` and `trumps`: all describe the last round, which has
no successor. `toAct` is `null`.
**Rejected**: Emptying `placements` at game over.
**Consequences**: A final view shows the order in which the kept piles were filled.

## D-005: Extra seat properties are dropped (Iteration 3)
**Context**: FR-112 allows a view exactly the listed fields, and a caller may pass seat objects
carrying more (a token, say).
**Decision**: Copy `name`, `kind` and `strategy` only, into state, events and views.
**Rejected**: Copying seat objects whole.
**Consequences**: Later layers must keep any other per-seat data outside `GameState`.

## D-006: Purity is enforced with ESLint's own restriction rules (Iteration 4)
**Context**: BR-108 forbids a list of names in the core folders.
**Decision**: `no-restricted-globals` and `no-restricted-properties` (`Math.random`) in their own
config block for `src/{domain,engine,players}`, with default options.
**Rejected**: A local rule, or extending `layer-boundaries`, which only looks at imports.
**Consequences**: Access through `globalThis.` is not reported; `docs/engine.md` and
`docs/development.md` state it.
