# Frozen: Spec 08 — Monte Carlo opponent (milestone 7)

Source: `specs/08-montecarlo.md` (removed from the tree; read it with `git show 54fa7bd:specs/08-montecarlo.md`)
Status: SHIPPED
Frozen: 2026-12-26
PR / commit: https://github.com/fclabs/four-banners-game/pull/13 (merge 54fa7bd)

## Purpose

Give players a stronger computer opponent. `montecarlo-v1` judges each legal placement by sampling
the cards it cannot see and playing the outcome forward, and replaces `heuristic-v1` as the default
once it is measured to be better and fast enough.

## What it does
Guide and measured results: [docs/players.md](../docs/players.md). Code: `src/players/montecarlo-v1.ts`.

- `montecarlo-v1` returns one of the legal moves it is given.
- With several moves it samples the unseen cards consistently with the view, evaluates every move against the samples and picks the best; ties go to the earlier move.
- With one move it returns it without sampling.
- New games seat AIs with `montecarlo-v1`; stored games keep the strategy they name.

## Public interfaces / data

`AIStrategy`, `PlayerView`, `Knowledge` and the commands per spec 03, unchanged.
`STRATEGY_NAMES` becomes `['random-v1', 'heuristic-v1', 'montecarlo-v1']`;
`DEFAULT_STRATEGY` becomes `'montecarlo-v1'`, and with it the `pnpm simulate` default. Stored games
already name their strategies.

**Existing tests (owner's decision: fewer test games, not a weaker AI).** In `tests/sim`, lineups with
`montecarlo-v1` play at least one game per player count and lineup instead of 20; other strategies keep
their counts, and service-level tests count as such lineups (one game per AI count). A test that uses the default only incidentally may name `heuristic-v1`. Tests that
assert the default expect `montecarlo-v1`. A unit test that plays whole games may raise its timeout.
This overrides VC-213 and VC-206 of spec 03.

## Key decisions
- The sample count is fixed (400), never clock-bound: games must replay.
- A behaviour change gets a new name.
- A new default must have mean difference − 3 SE > 0 against the current one over 200 deals at 2–6 players, with every decision under 50 ms and no average limit: a sampling strategy cannot average under 1 ms. This replaces the time clause of spec 03.
- Fewer test games rather than a weaker AI: `tests/sim` lineups with `montecarlo-v1` play at least one game per player count and lineup.
- Sampled rival piles are reordered to look like play (trumps into their pile, stronger cards usually first); purely random placement lost to `heuristic-v1` at 2 and 4 players.

## Known limits (still true at freeze)
- Move latency stays p95 ≤ 500 ms, max ≤ 2000 ms (five AIs, file store), locally and in CI.
- `pnpm test:sim` under 300 s on an Apple silicon laptop.
- AI moves run synchronously; the longest measured decision was 49.8 ms (5 players), so there is little margin, and a busy machine saw 71.5 ms.
- A rival's unplaced cards are unknown: any unseen card may be among them.

## Deliberately excluded
Learned models, difficulty choice, asynchronous or parallel AI moves; no UI, HTTP, storage or engine change.
