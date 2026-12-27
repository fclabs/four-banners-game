# Implementation Plan: one trump per round, contested positions only

Spec: [09-single-trump.md](./09-single-trump.md). Three sequential iterations, no parallelism,
implemented in one session (no per-iteration artifact folder).

## Iteration 1 — Rules in engine, AIs and UI

One step, because `trumps` → `trump` breaks the type check in every layer at once.

- `src/engine/{battle,game,view}.ts`: draw after the deck shuffle; lone card has no winner.
- `src/domain/{types,schemas,rules}.ts`: `trump: Suit`; `ENGINE_VERSION = 2`.
- `src/players/{heuristic-v1,montecarlo-v1,history}.ts`: FR-908; remove the trump grouping.
- `app/`: response schema, shape check, table model, replay, battlefield, rules text.
- `tests/`: update and add VC-901 to VC-909.

Done when: `typecheck`, `lint`, `test` and `build` pass.

## Iteration 2 — AI strength

- Run `pnpm eval` for both pairs of BR-903 at 2 to 6 players, on an idle machine.
- If a gate fails, change the strategy concerned; if it cannot pass, stop and ask.

Done when: VC-910, `test:sim` (under 300 s) and `test:restart` pass.

## Iteration 3 — Documentation

- The files named in the spec's Scope, with the Iteration 2 results in `docs/players.md`.

Done when: no document states the old rules (frozen specs excepted) and `lint` passes.
