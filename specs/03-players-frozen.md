# Frozen: Spec 03 — Players and first AIs (milestone 2)

Source: `specs/03-players.md` (removed from the tree; read it with `git show 54fa7bd:specs/03-players.md`)
Status: SHIPPED
Frozen: 2026-12-26
PR / commit: https://github.com/fclabs/four-banners-game/pull/4 (merge 4531304)

## Purpose

Give Four Banners computer opponents behind one interface, so that the service of milestone 3 can seat them and stronger ones can be added later without touching the engine. Ship a random baseline, a heuristic default, and two developer tools: a simulator that plays full games between strategies and an evaluation that measures whether one strategy is better than another.

## What it does
Usage guide: [docs/players.md](../docs/players.md). Code: `src/players`, `scripts/`.

- `random-v1` returns the move at `rng.int(0, moves.length − 1)`; `heuristic-v1` returns one of the given moves.
- `getStrategy` throws `UnknownStrategyError`, naming the given and registered names, for any other string.
- An AI player answers with its strategy's move id; a human player answers `{type:'await'}`.
- `extendHistory` returns a new list with one entry per `pile-revealed` event of a transition.
- `pnpm simulate` prints per seat the strategy, mean score, win share (ties split) and decision times.
- `pnpm eval` plays each deal once with `a` at each seat and `b` elsewhere, and prints the mean difference, its standard error and decision times.
- Bad command options write one line to stderr and exit 1 without playing.

## Public interfaces / data

As shipped by this spec. Spec 08 later added `montecarlo-v1` to `STRATEGY_NAMES` and made it `DEFAULT_STRATEGY` (and so the `--strategies` default).

```ts
// src/domain/types.ts
type PlayerView = TableView;                       // per spec 02
interface RevealedPile { round: number; pile: number; trump: Suit | null;
                         leader: number; leadSuit: Suit; cards: Card[][] }   // by seat
interface Knowledge {
  history: RevealedPile[];                         // past rounds, oldest first
  resolveBattle(piles: Card[][][], trumps: Suit[], leader: number): BattleResult;
}

// src/players
interface AIStrategy {
  name: string;                                    // "<idea>-v<n>"
  choose(view: PlayerView, moves: LegalMove[], rng: Rng, knowledge: Knowledge): LegalMove;
}
interface DecisionContext { view: PlayerView; legalMoves: LegalMove[]; rng: Rng; knowledge: Knowledge }
type Decision = { type: 'move'; moveId: string } | { type: 'await' };
interface Player { seat: number; name: string; kind: 'human' | 'ai';
                   requestDecision(ctx: DecisionContext): Decision }

createHumanPlayer(seat, name): Player
createAiPlayer(seat, name, strategy: AIStrategy): Player
getStrategy(name: string): AIStrategy              // throws UnknownStrategyError
STRATEGY_NAMES: readonly string[]                  // ['random-v1', 'heuristic-v1']
DEFAULT_STRATEGY = 'heuristic-v1'
extendHistory(history: RevealedPile[], events: GameEvent[]): RevealedPile[]
```

```ts
// scripts/lib: what the two commands print, as functions the tests call
playMatch({ strategies: AIStrategy[], seed, gameId }): { scores: number[]; decisionMs: number[][] }  // by seat
runSimulation({ strategies: AIStrategy[], players, games, seed }):
  { rows: { seat; strategy; meanScore; winShare }[]; timing: Timing[] }        // timing by seat
evaluate({ a: AIStrategy, b: AIStrategy, players, deals, seed }):
  { meanDifference; standardError; timing: { a: Timing; b: Timing } }
summarizeDeals(deals: number[][][]): { meanDifference; standardError }          // deals[d][k] = scores with `a` at seat k
interface Timing { meanMs: number; maxMs: number }                              // time inside `choose` only
```

Game `i` of a simulation and deal `i` of an evaluation (from 0) use the seed `${seed}:${i}` and the `gameId` `game-${i}`. `playMatch` keeps the history with `extendHistory`.

The current round's placement order is `view.placements` (per spec 02), so `Knowledge` does not repeat it.

**AI random stream.** For the decision of seat `s` in round `r` after `k` placements of that round, the caller passes `deriveRng(seed, 'ai', s, r, k)`.

**Commands**

```
pnpm simulate [--players N] [--games G] [--strategies a,b,...] [--seed text]
pnpm eval --a NAME --b NAME [--players N] [--deals D] [--seed text]
```

Defaults: `--players 4`, `--games 100`, `--deals 200`, `--seed sim` (simulate) / `eval` (eval), `--strategies heuristic-v1`. `--strategies` is assigned to seats in order, repeating the list. `--players` is 2 to 6; `--games` and `--deals` are integers ≥ 1.

## Key decisions
- A strategy decides from its arguments only and never changes them (drawing from `rng` aside): games must replay.
- A strategy never gets the game state or seed: no cheating; `players` cannot import `engine`.
- AI randomness is a separate stream, so strategies never change the deals: evaluation is paired.
- A behaviour change to a released strategy gets a new name: games in progress keep their opponents.
- A new default must beat the current one at every player count (200 deals, mean − 3 SE > 0). Its time budget is now set by spec 08.
- `heuristic-v1` scores one move at a time (win chance, minus 0.6 × card's mean chance, minus 0.3 × hand's chance at that position); weights were tuned head to head, not only against random.
- Commands use their own option parser: `--name=value` is not accepted and a repeated option takes its last value.

## Known limits (still true at freeze)
- Players are synchronous.
- Every `heuristic-v1` decision under 50 ms, average under 1 ms.
- History is recorded and passed to strategies, but none reads it.

## Deliberately excluded
Learned models, difficulty choice, UI, and the service, storage and HTTP (spec 04). No rule or engine change.
