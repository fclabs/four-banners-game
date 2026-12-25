# Context: players and first AIs (after iteration 2, complete)

## Current state
Milestone 2 is done: player interfaces, `random-v1`, `heuristic-v1` (the default), match runner,
simulator, evaluation, tests and `docs/players.md`.

## File map
- `src/domain/types.ts`: `PlayerView`, `RevealedPile`, `Knowledge`.
- `src/players/`: `types.ts`, `player.ts`, `random-v1.ts`, `heuristic-v1.ts`, `registry.ts`,
  `history.ts`, `index.ts`.
- `scripts/lib/`: `match.ts`, `simulation.ts`, `evaluation.ts`, `timing.ts`, `cli.ts`.
- `scripts/simulate.ts`, `scripts/eval.ts`: parse, run, print.
- `tests/unit/players.test.ts`, `tests/unit/scripts.test.ts`, `tests/sim/players.test.ts`,
  `tests/sim/strength.test.ts`.
- `docs/players.md`: the standalone description of the players and measured results.

## Public interfaces
- `@/src/players`: `AIStrategy`, `Player`, `DecisionContext`, `Decision`, `createHumanPlayer(seat, name)`,
  `createAiPlayer(seat, name, strategy)`, `getStrategy(name)`, `STRATEGY_NAMES`
  (`random-v1`, `heuristic-v1`), `DEFAULT_STRATEGY` (`heuristic-v1`), `UnknownStrategyError`,
  `extendHistory(history, events)`.
- `playMatch`, `runSimulation`, `evaluate`, `summarizeDeals` in `scripts/lib/`.

## Conventions
- `src/players` imports itself and `../domain` only, and is pure. Timing lives in `scripts/`.
- A strategy is a plain object `{ name, choose }` in its own `<name>.ts`, listed in `registry.ts`.
- A behaviour change to a released strategy gets a new name.

## Commands
Run through `npx -y -p node@24 -c '<command>'`.
- `pnpm simulate [--players N] [--games G] [--strategies a,b,...] [--seed text]`
- `pnpm eval --a NAME --b NAME [--players N] [--deals D] [--seed text]`
- `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:sim` (`test:sim` about 95 s)

## Known gaps
- `heuristic-v1` ignores history and rng.
- pnpm reports "Ignored build scripts: esbuild" on install; `tsx` works without them.
