# Spec 08: Monte Carlo opponent (milestone 7)

Status: READY
Sources: [implementation plan](../docs/implementation-plan.md) §4, §8; [rules](../docs/four-banners-rules.md).
Parents: [03-players.md](./03-players.md) (interfaces, evaluation), [02-engine-frozen.md](./02-engine-frozen.md),
[04-service-frozen.md](./04-service-frozen.md).

## Purpose

Give players a stronger computer opponent. `montecarlo-v1` judges each legal placement by sampling
the cards it cannot see and playing the outcome forward, and replaces `heuristic-v1` as the default
once it is measured to be better and fast enough.

## Scope

**In:** the `montecarlo-v1` strategy, its registration, making it the default, its tests, an update of
`docs/players.md`, and the changes to existing tests in "Existing tests" below.

**Out:** learned models, choosing a difficulty, any UI, HTTP, storage or engine change, running AI
moves asynchronously or in parallel, changes to `heuristic-v1` or `random-v1`.

## Actors

As spec 03. No new actor.

## Data & Interfaces

`AIStrategy`, `PlayerView`, `Knowledge` and the commands per spec 03, unchanged.
`STRATEGY_NAMES` becomes `['random-v1', 'heuristic-v1', 'montecarlo-v1']`;
`DEFAULT_STRATEGY` becomes `'montecarlo-v1'`, and with it the `pnpm simulate` default. Stored games
already name their strategies.

**Existing tests (owner's decision: fewer test games, not a weaker AI).** In `tests/sim`, lineups with
`montecarlo-v1` play at least one game per player count and lineup instead of 20; other strategies keep
their counts, and service-level tests count as such lineups (one game per AI count). A test that uses the default only incidentally may name `heuristic-v1`. Tests that
assert the default expect `montecarlo-v1`. A unit test that plays whole games may raise its timeout.
This overrides VC-213 and VC-206 of spec 03.

## Functional Requirements

**FR-801 (Must)** Given a view and a non-empty list of legal moves, when `montecarlo-v1` chooses, then
it returns one of those moves (the same object).

**FR-802 (Must)** Given a decision with more than one legal move, when it chooses, then it samples
assignments of the unseen cards consistent with the view (rivals' card counts per pile and in hand;
no card that is in its own hand or visible to it), evaluates each legal move against the samples and
picks the best; ties go to the earlier move. The value of a move, and how rivals and later placements
are modelled, are the implementer's choice, bounded by the NFRs.

**FR-803 (Must)** Given a decision with exactly one legal move, when it chooses, then it returns that
move without sampling.

**FR-804 (Must)** Given a game created after this ships, when its AI seats are assigned, then they use
`montecarlo-v1`; a game stored with another strategy keeps it.

## Business Rules

**BR-801** BR-201 to BR-203 of spec 03 hold: the choice depends only on the arguments (all randomness
from the given `rng`), changes none of them and uses nothing its seat may not know. So the sample
count is fixed by the code, never by a clock. Rationale: games replay. Exceptions: none.

**BR-802** Per BR-205 of spec 03, a behaviour change to `montecarlo-v1` after this ships gets a new
name. Exceptions: none.

**BR-803** A new strategy becomes default only if, over 200 deals at every player count 2 to 6, its
mean difference against the current default minus 3 standard errors is above 0, and every decision
takes under 50 ms. This replaces the "fits
NFR-201" clause of spec 03 BR-206: the budget is 50 ms per decision, with no average limit (owner's
decision, plan §4). Rationale: a sampling strategy cannot average under 1 ms. Exceptions: none.

## Non-Functional Requirements

**NFR-801 Strength.** `pnpm eval --a montecarlo-v1 --b heuristic-v1 --deals 200 --seed eval` gives, at
every player count 2 to 6, a mean difference minus 3 standard errors above 0. The five runs are a
manual acceptance run, not part of CI; tuning uses other seeds, so that the strategy is not fitted to
these deals.

**NFR-802 Decision time.** On an Apple silicon development laptop, every `montecarlo-v1` decision in
the NFR-801 runs takes under 50 ms, the runs made one at a time on an otherwise idle machine.

**NFR-803 Server latency.** The move latency limits of spec 04 (p95 ≤ 500 ms, max ≤ 2000 ms, five
AIs, file store) still hold, locally and in CI. A request can run several AI moves and CI is slower
than the laptop, so this may bound decisions well below 50 ms.

**NFR-804 Test time.** `pnpm test:sim` finishes under 300 s on the same laptop.

**NFR-805** `typecheck`, `lint`, `test`, `build`, `test:restart` and `test:sim` pass; no new
dependency.

If NFR-801 cannot be met at some player count within NFR-802 and NFR-803, the milestone is not done:
stop and ask the owner. Do not relax a threshold or change the default.

## Verification Criteria

- VC-801: unit and simulation tests — over full games at 2 to 6 players every returned move is one of
  the legal moves given, and all games end in `game-over`.
- VC-802: two calls with equal arguments (rng in equal state) → the same move; deeply frozen
  arguments → no error.
- VC-803: one legal move with an rng that throws on use → that move.
- VC-804: a constructed view, at the last placement of a round, where one legal move scores strictly more points for the seat, relative
  to the rivals, than every other under every consistent assignment of the unseen cards → it chooses
  that move.
- VC-805: the sampler, tested on its own → each rival `r` receives `pileCounts[r][p]` cards in pile
  `p` and its remaining `handCounts[r]` in hand; no card appears twice and none visible to the seat.
- VC-806: a new game through the service → AI seats store `montecarlo-v1`; a stored game naming
  `heuristic-v1` still plays with it.
- VC-807: the five NFR-801 commands → the threshold holds; the reported largest `a` decision time is
  under 50 ms. The results are recorded in `docs/players.md`.
- VC-809: `pnpm test:restart` passes locally and in CI (NFR-803).
- VC-810: the NFR-805 commands pass, `test:sim` under 300 s, `package.json` dependencies unchanged, and existing tests changed only as
  Data & Interfaces allows.
- VC-811: `docs/players.md` describes the strategy, the default rule of BR-803 and BR-802.

Coverage: FR-801→801; 802→804, 805; 803→803; 804→806; BR-801→802; BR-802, 803→811, 807;
NFR-801, 802→807; 803→809; 804, 805→810.

## Open Questions

None.

## Assumptions

- A rival's unplaced cards are unknown: any unseen card may be among them.
