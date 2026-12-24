# Context: players and first AIs (after iteration 1)

## Current state
Player interfaces, `random-v1`, the match runner, simulator and evaluation exist and pass. Still to
do (iteration 2): `heuristic-v1`, making it the default, strength and budget tests, docs
(`docs/players.md`; `docs/development.md` still says `scripts/` and `src/players` are empty).

## File map
- `src/domain/types.ts`: adds `PlayerView`, `RevealedPile`, `Knowledge`.
- `src/players/`: `types.ts`, `player.ts`, `random-v1.ts`, `registry.ts`, `history.ts`, `index.ts`.
- `scripts/lib/`: `match.ts`, `simulation.ts`, `evaluation.ts`, `timing.ts`, `cli.ts`.
- `scripts/simulate.ts`, `scripts/eval.ts`: parse, run, print.
- `tests/unit/players.test.ts`, `tests/unit/scripts.test.ts`, `tests/sim/players.test.ts`.

## Public interfaces
- `@/src/players`: `AIStrategy`, `Player`, `DecisionContext`, `Decision`, `createHumanPlayer(seat, name)`,
  `createAiPlayer(seat, name, strategy)`, `getStrategy(name)`, `STRATEGY_NAMES`, `DEFAULT_STRATEGY`,
  `UnknownStrategyError`, `extendHistory(history, events)`.
- `playMatch({ strategies, seed, gameId })` → `{ scores, decisionMs }`, by seat.
- `runSimulation({ strategies, players, games, seed })` → `{ rows, timing }`.
- `evaluate({ a, b, players, deals, seed })` → `{ meanDifference, standardError, timing: { a, b } }`.
- `summarizeDeals(deals)` → `{ meanDifference, standardError }`.
- `parseSimulateArgs(argv)`, `parseEvalArgs(argv)`, `runCommand(fn)`, `UsageError`.

## Conventions
- `src/players` imports itself and `../domain` only, and is pure. Timing lives in `scripts/`.
- A strategy is a plain object `{ name, choose }` in its own `<name>.ts`; register it by adding it to
  the list in `registry.ts`.
- `scripts/` and tests import through `@/`.

## Commands
Run through `npx -y -p node@24 -c '<command>'`.
- `pnpm simulate [--players N] [--games G] [--strategies a,b,...] [--seed text]`
- `pnpm eval --a NAME --b NAME [--players N] [--deals D] [--seed text]`
- `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:sim`

## Known gaps
- Only `random-v1` is registered; `DEFAULT_STRATEGY` is `random-v1`.
- pnpm reports "Ignored build scripts: esbuild" on install; `tsx` works without them.
