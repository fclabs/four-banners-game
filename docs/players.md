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
   any other card wins only if nobody else has a card there.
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
2. **Make the guess look like play.** Within each sampled rival, trumps are moved into the pile they
   trump, and a stronger card is usually moved before a weaker one in a pile. This matters more than
   anything else: with cards placed purely at random it loses to `heuristic-v1` at 2 and 4 players.
3. **Count.** For every card of its hand and every position it could still fill, it counts the
   samples that card would win. Winning a position a rival would have won counts for a bit more.
4. **Plan.** For each legal move, it puts that card there and arranges the rest of its hand over the
   open positions to win the most: greedily first, then swapping and moving cards while that gains.
   The best plan's worth, less a little for spending a strong card early, is the move's value.

The sample count is fixed, never a time limit, so that the same inputs give the same move. It draws
from `rng` and ignores the history.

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

`pnpm eval --a heuristic-v1 --b random-v1` (200 deals, seed `eval`), on an Apple silicon laptop with
Node 24. Scores are deterministic; times vary between runs and machines.

| Players | Mean difference (points per game) | Standard error | Mean decision | Longest decision |
| ------- | --------------------------------- | -------------- | ------------- | ---------------- |
| 2       | 31.52                             | 0.26           | 0.19 ms       | 6.0 ms           |
| 3       | 34.52                             | 0.22           | 0.20 ms       | 5.8 ms           |
| 4       | 35.04                             | 0.19           | 0.20 ms       | 6.4 ms           |
| 5       | 18.24                             | 0.14           | 0.13 ms       | 5.1 ms           |
| 6       | 13.08                             | 0.11           | 0.10 ms       | 4.2 ms           |

`random-v1` takes about 0.0001 ms per decision.

`pnpm eval --a montecarlo-v1 --b heuristic-v1` (200 deals, seed `eval`), same machine:

| Players | Mean difference (points per game) | Standard error | Mean decision | Longest decision |
| ------- | --------------------------------- | -------------- | ------------- | ---------------- |
| 2       | 1.40                              | 0.15           | 2.0 ms        | 7.4 ms           |
| 3       | 3.47                              | 0.12           | 3.3 ms        | 13.3 ms          |
| 4       | 6.57                              | 0.11           | 4.5 ms        | 11.2 ms          |
| 5       | 4.22                              | 0.07           | 4.6 ms        | 49.8 ms          |
| 6       | 4.13                              | 0.05           | 5.0 ms        | 41.4 ms          |

The longest times are sensitive to whatever else the machine is doing: a first 4-player run, with
other work going on, had one decision of 71.5 ms (and one of 32.7 ms for `heuristic-v1`, which
normally takes 0.2 ms). The figures for 4 players are from a repeat.
