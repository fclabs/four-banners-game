# Players and AI strategies

`src/players` holds the players of a game, human or AI, behind one interface. The
[engine](engine.md) knows the rules but never chooses a move; the players choose, but never see the
game state. The code that connects them is the caller.

There are three strategies:

| Name           | What it does                                        |
| -------------- | --------------------------------------------------- |
| `random-v1`    | Picks any legal move; the baseline                  |
| `heuristic-v1` | Weighs each card's chance to win                    |
| `montecarlo-v1` | Samples the hidden cards and plans its hand; the default |

## The interface

Import from `@/src/players`.

```ts
interface Player {
  seat: number;
  name: string;
  kind: 'human' | 'ai';
  requestDecision(ctx: DecisionContext): Decision;
}
interface DecisionContext { view: PlayerView; legalMoves: LegalMove[]; rng: Rng; knowledge: Knowledge }
type Decision = { type: 'move'; moveId: string } | { type: 'await' };

interface AIStrategy {
  name: string; // "<idea>-v<n>"
  choose(view: PlayerView, moves: LegalMove[], rng: Rng, knowledge: Knowledge): LegalMove;
}
```

| Export                                | Does                                                        |
| ------------------------------------- | ----------------------------------------------------------- |
| `createHumanPlayer(seat, name)`       | A player that answers `{ type: 'await' }`: wait for a move  |
| `createAiPlayer(seat, name, strategy)` | A player that answers with the move its strategy chooses   |
| `getStrategy(name)`                   | The strategy of that name, or throws `UnknownStrategyError` |
| `STRATEGY_NAMES`, `DEFAULT_STRATEGY`  | The registered names, and the one to use by default         |
| `extendHistory(history, events)`      | `history` plus the piles revealed by one transition         |

For an AI's turn the caller builds the context from the game state:

- `view`: `tableViewFor(state, seat)`, which holds only what that seat may see.
- `legalMoves`: `legalMoves(state, seat)`.
- `rng`: `deriveRng(seed, 'ai', seat, state.round, state.placements.length)`. It is a stream of its
  own, so what an AI draws never changes the cards.
- `knowledge`: `{ history, resolveBattle }`. `history` lists the piles revealed in past rounds; keep
  it by passing the events of every `applyMove` to `extendHistory`, starting from `[]`.
  `resolveBattle` is the engine's, handed over because players may not import the engine.

A strategy never receives the game state or the seed. It decides from its arguments alone, so the
same arguments give the same move and games can be replayed, and it changes none of them apart from
drawing from `rng`. Players are synchronous.

## Adding a strategy

1. Create `src/players/<idea>-v1.ts` exporting a `{ name, choose }` object. Return one of the
   objects in `moves`.
2. Add it to the list in `src/players/registry.ts`. That is enough for both commands and the
   simulation tests to know it.
3. Keep it pure: no clock, no `Math.random`, and imports only from `src/players` and `src/domain`.
   `pnpm lint` checks both.
4. Measure it with `pnpm eval --a <idea>-v1 --b montecarlo-v1`.

Two rules apply once a strategy is released:

- **A change in behaviour gets a new name** (`heuristic-v2`), so that games in progress keep the
  opponents they started with.
- **A strategy becomes the default only if it beats the current default and is fast enough.**
  `pnpm eval --a <new> --b <current default>` with 200 deals must give, at every player count from 2
  to 6, a mean difference that stays above 0 after subtracting 3 standard errors. Every decision must
  take under 50 ms on a development laptop (Apple silicon), measured with nothing else running.

## How `heuristic-v1` thinks

A card placed now takes the next position of a pile. For each card and open pile, the strategy
estimates the chance of winning that position:

1. **Will each rival have a card there?** Certainly, if their pile is already that deep. Otherwise
   it assumes each card they still hold goes to any of their open piles alike, after one for each
   pile they have left empty.
2. **Would that card beat mine?** It takes the rival's card to be any card not seen in its own hand
   or piles. A trump can lose to a higher trump; a card of the lead suit to a higher one or a trump;
   any other card never scores against it. A position that no rival reaches scores nothing.
3. **What is the lead suit?** It is known only when the strategy leads pile 1, from its first card
   there. Otherwise the four suits are averaged.

Each move is then scored as that chance, minus 0.6 times the card's average chance over all the
positions still to be filled (so strong cards are not spent where weak ones would do), minus 0.3
times the average chance of the whole hand at that position (so positions that almost anything wins
are left for later). The highest score is placed.

It draws nothing from `rng` and ignores the history: cards are redealt every round.

## How `montecarlo-v1` thinks

Rivals place their cards face down, so nothing this seat does changes where their cards end up. The
strategy therefore guesses their finished piles once per decision, and then works on its own cards.

1. **Sample.** 400 times, it deals the cards it cannot see to the rivals, as many to each pile and
   hand as the view counts, and places the rest of each hand in their open piles.
2. **Make the guess look like play.** Within each sampled rival, a stronger card is usually moved
   before a weaker one in a pile.
3. **Count.** For every card of its hand and every position it could still fill, it counts the
   samples that card would score; a position no rival reaches gives nothing. Winning a position a
   rival would have won counts for a bit more.
4. **Plan.** For each legal move, it puts that card there and arranges the rest of its hand over the
   open positions to win the most: greedily first, then swapping and moving cards while that gains.
   The best plan's worth, less a little for spending a strong card early, is the move's value.

The sample count is fixed, never a time limit, so that the same inputs give the same move. It draws
from `rng` and ignores the history.

## Who places first

The seat left of the dealer places first and leads pile 1. Measured on 2026-12-28, as points per
round above the table's mean, with every seat using the same strategy (± is a 95% interval that
treats seats of a round as independent):

| Players | `heuristic-v1`, 3000 games | `montecarlo-v1`, 150 games |
| ------- | -------------------------- | -------------------------- |
| 2       | +0.76 ± 0.02               | +0.39 ± 0.07               |
| 3       | +0.79 ± 0.02               | +0.32 ± 0.07               |
| 4       | +0.84 ± 0.02               | +0.23 ± 0.07               |
| 5       | +0.53 ± 0.02               | +0.18 ± 0.08               |
| 6       | +0.68 ± 0.02               | +0.13 ± 0.07               |

It is an advantage, smaller with the stronger strategy. The rule is unchanged: both round plans give
every seat that place equally often.

## The two commands

```sh
pnpm simulate [--players N] [--games G] [--strategies a,b,...] [--seed text]
pnpm eval --a NAME --b NAME [--players N] [--deals D] [--seed text]
```

| Option         | Default                             | Meaning                                |
| -------------- | ----------------------------------- | -------------------------------------- |
| `--players`    | 4                                   | 2 to 6                                 |
| `--games`      | 100                                 | Games to simulate, at least 1          |
| `--deals`      | 200                                 | Deals to evaluate, at least 1          |
| `--strategies` | `montecarlo-v1`                     | Given to the seats in order, repeating |
| `--seed`       | `sim` (simulate), `eval` (eval)     | Same seed, same games                  |

`pnpm simulate` plays whole games and prints, for each seat, the strategy, mean score, share of wins
(a shared first place is divided) and the mean and longest decision time.

`pnpm eval` says whether `a` is better than `b`. Each deal is played once with `a` at each seat and
`b` at all the others, so the luck of the cards cancels out. A deal's difference is how far `a`'s
score is above the mean of the others, averaged over those games. The command prints the mean over
deals, its standard error and each side's decision times. A difference well above 3 standard errors
is not chance.

## Measured results

The tables below were measured with the previous round plan (10, 10, 10, 7 and 6 rounds for 2 to 6
players, and engine version 2). Scores per game are not comparable with today's plan.

`pnpm eval --a heuristic-v1 --b random-v1` (200 deals, seed `eval`), on an Apple silicon laptop with
Node 22. Scores are deterministic; times vary between runs and machines.

| Players | Mean difference (points per game) | Standard error | Mean decision | Longest decision |
| ------- | --------------------------------- | -------------- | ------------- | ---------------- |
| 2       | 4.90                              | 0.30           | 0.16 ms       | 1.9 ms           |
| 3       | 4.49                              | 0.18           | 0.18 ms       | 1.2 ms           |
| 4       | 2.71                              | 0.15           | 0.19 ms       | 1.5 ms           |
| 5       | 1.15                              | 0.11           | 0.12 ms       | 1.1 ms           |
| 6       | 0.70                              | 0.08           | 0.09 ms       | 0.8 ms           |

`random-v1` takes about 0.0001 ms per decision.

`pnpm eval --a montecarlo-v1 --b heuristic-v1` (200 deals, seed `eval`), same machine:

| Players | Mean difference (points per game) | Standard error | Mean decision | Longest decision |
| ------- | --------------------------------- | -------------- | ------------- | ---------------- |
| 2       | 1.55                              | 0.29           | 1.6 ms        | 9.9 ms           |
| 3       | 4.57                              | 0.19           | 2.7 ms        | 16.6 ms          |
| 4       | 8.20                              | 0.15           | 3.8 ms        | 15.5 ms          |
| 5       | 5.05                              | 0.11           | 3.5 ms        | 8.9 ms           |
| 6       | 4.39                              | 0.08           | 3.9 ms        | 10.0 ms          |

The longest times are sensitive to whatever else the machine is doing: before the current rules, a
run with other work going on had one decision of 71.5 ms.
