# Spec 03: Players and first AIs (milestone 2)

Sources: [rules](../docs/four-banners-rules.md), [implementation plan](../docs/implementation-plan.md) §4, §8. Builds on [spec 01](./01-scaffold-frozen.md) (layer rules) and [spec 02](./02-engine-frozen.md) (engine API, unchanged).

## Purpose

Give Four Banners computer opponents behind one interface, so that the service of milestone 3 can seat them and stronger ones can be added later without touching the engine. Ship a random baseline, a heuristic default, and two developer tools: a simulator that plays full games between strategies and an evaluation that measures whether one strategy is better than another.

## Scope

**In**
- `src/players`: player and strategy interfaces, registry, `random-v1`, `heuristic-v1`, history collection.
- `scripts/`: match runner, simulator, evaluation.
- Unit tests, simulation tests, `docs/players.md`.

**Out**
- `montecarlo-v1` (milestone 7) and learned models.
- The game service, AI loop inside a server, storage, HTTP (milestone 3).
- Choosing a difficulty, any UI.
- Any change to game rules or engine behaviour.

## Actors

| Actor | Description | Permissions |
|---|---|---|
| Caller | A script, a test, later the service | Holds the game state; builds each AI decision's inputs |
| Strategy | An AI behind the interface | Sees only what it is handed: its view, legal moves, random stream, knowledge |
| Developer | Runs the simulator and the evaluation | Command line |

## Data & Interfaces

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

## Functional Requirements

**FR-201 (Must)** Given a view and a non-empty list of legal moves, when `random-v1` chooses, then it returns the move at index `rng.int(0, moves.length − 1)`.

**FR-202 (Must)** Given a view and a non-empty list of legal moves, when `heuristic-v1` chooses, then it returns one of those moves. How it ranks them is the implementer's choice, bounded by NFR-201 and NFR-202.

**FR-203 (Must)** Given a registered name, when `getStrategy` is called, then it returns the strategy with that `name`.

**FR-204 (Must)** Given any other string, including `constructor` and `""`, when `getStrategy` is called, then it throws `UnknownStrategyError` whose message holds the given name and the registered names.

**FR-205 (Must)** Given an AI player, when `requestDecision` is called, then it returns `{type:'move'}` with the id its strategy chose from the context's inputs.

**FR-206 (Must)** Given a human player, when `requestDecision` is called, then it returns `{type:'await'}`.

**FR-207 (Should)** Given a history and the events of one `applyMove` transition, when `extendHistory` is called, then it returns a new list with one entry per `pile-revealed` event appended, taking the round from that transition's `round-completed` event, and leaves its inputs unchanged.

**FR-208 (Must)** Given valid options, when `pnpm simulate` runs, then it plays that many full games with those strategies and prints, per seat, the strategy, mean score and share of wins (a shared first place is divided equally), plus the mean and largest decision time.

**FR-209 (Must)** Given two strategy names, when `pnpm eval` runs, then for each deal it plays one game per seat `k`, with `a` at seat `k` and `b` everywhere else, on the same seed, and prints the mean over deals of the deal difference, its standard error (0 for one deal), and each side's mean and largest decision time. A deal's difference is the mean over `k` of (score of seat `k` − mean score of the other seats), summed in integers before dividing, so that equal sides give exactly 0.

**FR-210 (Must)** Given an unknown option, an option without a value, a missing `--a` or `--b`, a non-integer or out-of-range number, or an unknown or empty strategy name, when either command runs, then the script writes one line naming the problem to stderr and exits with code 1 without playing.

## Business Rules

**BR-201** A strategy decides from its arguments only: the same arguments (with an `rng` in the same state) give the same move. Rationale: games must replay. Exceptions: none.

**BR-202** A strategy never changes its arguments. Rationale: the caller reuses them. Exceptions: drawing from `rng`.

**BR-203** A strategy gets only what its seat may know, never the game state or the game seed. Rationale: no cheating; `players` cannot import `engine` (spec 01). Exceptions: none.

**BR-204** AI randomness never changes the cards: the deals of a seed are the same whatever strategies play. Rationale: paired evaluation. Exceptions: none.

**BR-205** A behaviour change to a released strategy gets a new name. Rationale: games in progress keep their opponents. Exceptions: changes before this spec ships.

**BR-206** A new strategy becomes `DEFAULT_STRATEGY` only if `pnpm eval` with 200 deals gives, at every player count, a mean difference minus 3 standard errors above 0, and it fits NFR-201. Rationale: plan §4. Exceptions: none.

## Non-Functional Requirements

**NFR-201** At every player count, on a development laptop (Apple silicon), every `heuristic-v1` decision takes under 50 ms and the average is under 1 ms.

**NFR-202** `heuristic-v1` beats `random-v1`: at every player count from 2 to 6, over 200 deals of the FR-209 method, the mean difference minus 3 standard errors is above 0.

**NFR-203** `pnpm test:sim` as a whole still finishes under 300 s on the same laptop.

**NFR-204** `typecheck`, `lint`, `test` and `build` pass; the only dependency added is the dev dependency `tsx` 4.23.15, as in `la-podrida-game`; it runs the scripts, because Node alone does not resolve the extensionless imports of `src/`.

## Verification Criteria

VC-201: `random-v1` with a stub `rng` returning 2 and four moves → the third move; `int` was called once with `(0, 3)`.
VC-202: `heuristic-v1` over full games at every player count → every returned move is one of the legal moves given (same object id).
VC-203: `heuristic-v1`, fresh view, trump of pile 1 is hearts → two calls with equal arguments return the same move id (BR-201).
VC-205: Deeply frozen view, moves and knowledge → both strategies return without error (BR-202).
VC-206: `getStrategy` for each of `STRATEGY_NAMES` → a strategy with that `name`; `DEFAULT_STRATEGY` is `heuristic-v1`.
VC-207: `getStrategy('nope')`, `('constructor')`, `('')` → `UnknownStrategyError` naming it and the registered names.
VC-208: AI player with a strategy returning the last move → `{type:'move', moveId}` of the last move; the strategy received the context's four values.
VC-209: Human player → `{type:'await'}`.
VC-210: The events of the placement ending round 1 of a game → `extendHistory` returns one entry per pile, `round: 1`, cards equal to the events'; events with no battle → an equal list; inputs unchanged.
VC-211: One seed played with all `random-v1` and with all `heuristic-v1` → the same trumps and dealt hands in every round (BR-204).
VC-212: Every decision input in a full match → the view holds only `TableView` fields, and no argument contains the game seed (BR-203).
VC-213: Simulation tests: 20 full games with each strategy and with both mixed, at 2 to 6 players → all end in `game-over` with every move accepted.
VC-214: The simulator's run function with 4 players and 3 games → 4 seat rows; win shares sum to 1; output repeats identically for the same seed, timings aside.
VC-215: Evaluation of `a` = `b` = `heuristic-v1` → difference exactly 0 and standard error 0.
VC-221: `summarizeDeals` of two 2-seat deals, `[[[3,1],[1,3]], [[2,2],[2,2]]]` → deal differences 2 and 0, mean 1, standard error 1.
VC-216: Simulation test of NFR-202 with seed `eval` → holds at every player count.
VC-217: `--players 7`, `--games 0`, `--games 1.5`, `--deals x`, `--strategies nope`, `--strategies a,,b`, `--what 1`, `--seed` with no value, `eval` without `--b` → exit code 1, one line on stderr naming the problem, no game played.
VC-218: `pnpm simulate` and `pnpm eval --a heuristic-v1 --b random-v1` from a shell → exit 0 and the outputs of FR-208 and FR-209; with `--players` 2 to 6, `heuristic-v1` decisions under 50 ms at most and 1 ms on average (NFR-201).
VC-219: `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:sim` → exit 0, `test:sim` under 300 s; `package.json` gains only `tsx` among dependencies.
VC-220: BR-205 and BR-206 → stated in `docs/players.md`.

## Open Questions

None.

## Assumptions

- `Player` is synchronous; an asynchronous strategy is not needed before milestone 7.
- Cards are redealt every round, so past revealed piles only describe rivals' habits; `heuristic-v1` does not use them.
