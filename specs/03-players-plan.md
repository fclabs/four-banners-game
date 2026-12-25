# Implementation Plan: Players and first AIs (milestone 2)

- Spec: `/Users/fede/orca/workspaces/four-banners-game/amphipod/specs/03-players.md`
- Artifact directory: `/Users/fede/orca/workspaces/four-banners-game/amphipod/specs/03-players-plan-artifacts/` (every iteration reads it first and updates it last)
- Documentation space: `/Users/fede/orca/workspaces/four-banners-game/amphipod/docs/` and `README.md`
- Reference project (read-only): `/Users/fede/devel/fclabs/la-podrida-game`

AI players behind one interface in `src/players`, a random and a heuristic strategy, and the scripts that simulate and compare them.

**Working rules for every iteration**
- Repository root `/Users/fede/orca/workspaces/four-banners-game/amphipod`, branch `fedecasta-ai/amphipod`. Never push.
- Run Node/pnpm with `npx -y -p node@24 -c '<command>'`. `tsx` 4.23.15 is already added to `package.json`.
- Read `docs/development.md`, `docs/engine.md`, `docs/four-banners-rules.md`. Do not edit the spec, the plan, the rules, the implementation plan or the UI design. Do not change `src/engine`.
- `src/players` imports only itself and `src/domain` and is pure (no Date, performance, Math.random). Timing belongs in `scripts/`.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.

## Artifact Protocol

Artifact directory: `/Users/fede/orca/workspaces/four-banners-game/amphipod/specs/03-players-plan-artifacts/`

**Every iteration starts by reading, in this order:** the spec; this plan (working rules, this section, its iteration); `CONTEXT.md`; `DECISIONS.md`; the two most recent records in `iterations/`. Missing files mean this is Iteration 1, which creates them.

**Every iteration ends by writing, before its commit:** `CONTEXT.md` rewritten in place (current state, file map, public interfaces, conventions, commands, known gaps); `DECISIONS.md` appended (`## D-NNN: title (Iteration N)`, Context / Decision / Rejected / Consequences); `iterations/NN-<slug>.md` (criteria results with commands, files, deviations, gotchas, for the next iteration).

Artifacts are committed with the code. Artifacts carry state; this plan and the spec carry authority.

## Execution Order

| Iteration | Depends on | Parallel group | Touches (summary) |
|---|---|---|---|
| 1 | — | — | `src/domain`, `src/players`, `scripts/`, `package.json`, tests |
| 2 | 1 | — | `heuristic-v1`, registry, sim tests, docs |

No safe parallelism: the heuristic is tuned with the scripts of iteration 1.

## Iteration 1: Player interfaces, random-v1 and the scripts

**Goal**: Full games between strategies can be simulated and compared from the command line.

**Depends on**: none. **Parallel group**: none.

**Touches**: `src/domain/types.ts`, `src/players/**`, `scripts/**`, `package.json`, `pnpm-lock.yaml`, `tests/unit/**`, `tests/sim/**`.

**Reads**: protocol files (create them); `tests/support/random-game.ts`, `tests/sim/games.test.ts`.

**Scope**: every item of the spec's "Data & Interfaces" except the heuristic: `PlayerView`, `RevealedPile`, `Knowledge`; `AIStrategy`, `Player` factories, `extendHistory`, registry (only `random-v1` for now; `DEFAULT_STRATEGY` stays `random-v1` until iteration 2); `scripts/lib` functions, `scripts/simulate.ts`, `scripts/eval.ts`, `pnpm simulate` / `pnpm eval`. FR-201, FR-203 to FR-210.

**Success criteria**: VC-201, VC-205 (random), VC-207 to VC-210, VC-212, VC-214, VC-215 (with `random-v1`: equal strategies give exactly 0), VC-217, VC-221 as tests in `tests/unit/`; VC-213 for `random-v1` in `tests/sim/`; both commands run from a shell. `typecheck`, `lint`, `test`, `test:sim` exit 0. Artifacts written.

**Hands off**: the script function signatures and files, how to run eval, the current decision-time of `random-v1`.

**Commit message**: `Add the player interface, random-v1, simulator and evaluation`

## Iteration 2: heuristic-v1, strength test and documentation

**Goal**: The default opponent clearly beats random, within budget, and the players are documented.

**Depends on**: 1. **Parallel group**: none.

**Touches**: `src/players/**`, `tests/**`, `docs/players.md`, `docs/development.md`, `docs/engine.md`, `README.md`.

**Reads**: protocol files and iteration 1's record; spec FR-202, BR-201 to BR-206, NFR-201 to NFR-203.

**Scope**:
- `heuristic-v1` (deterministic for equal inputs): estimate from trumps, own pile depths, rivals' pile counts and the pile-1 leader how likely each card is to win the next position of each open pile, and choose which card to commit where. A lone card at a position wins whatever its suit. Tune it with `pnpm eval`; aim as far above NFR-202 as you reasonably can in simple code.
- Register it and make it `DEFAULT_STRATEGY`.
- `docs/players.md`, standalone (no spec, plan, VC or FR references): interface, adding a strategy, how `heuristic-v1` thinks, the two commands, measured results, and the rules of BR-205 and BR-206. Update `README.md`, `docs/development.md` (`scripts/` and `src/players` are no longer empty; new commands) and `docs/engine.md` where stale.

**Success criteria**: VC-202, VC-203, VC-205, VC-206, VC-211 as unit tests; VC-213 (all lineups) and VC-216 in `tests/sim/`; VC-218 run from a shell for `--players` 2 to 6 with numbers recorded; VC-219 (record the `test:sim` time); VC-220 in the docs. Artifacts written.

**Hands off**: nothing further in this milestone.

**Commit message**: `Add the heuristic-v1 strategy and document the players`

## Final Verification

| Requirement | VC(s) | Iteration |
|---|---|---|
| FR-201, FR-203 to FR-206 | VC-201, VC-206 to VC-209 | 1, 2 |
| FR-202 | VC-202 | 2 |
| FR-207 | VC-210 | 1 |
| FR-208 to FR-210 | VC-214, VC-215, VC-217, VC-218, VC-221 | 1, 2 |
| BR-201 to BR-204 | VC-203, VC-205, VC-211, VC-212 | 1, 2 |
| BR-205, BR-206 | VC-220 | 2 |
| NFR-201 to NFR-204 | VC-216, VC-218, VC-219 | 2 |

**Artifact check**: `CONTEXT.md` describes the shipped system; one record per iteration.
**Documentation check**: `docs/players.md` stands alone.
**Final acceptance test**: on Node 24, `pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm test && pnpm test:sim && pnpm build`.
