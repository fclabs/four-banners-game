# Implementation Plan: Domain and engine (milestone 1)

- Spec: `/Users/fede/devel/fclabs/four-banners-game/specs/02-engine.md`
- Artifact directory: `/Users/fede/devel/fclabs/four-banners-game/specs/02-engine-plan-artifacts/` (every iteration reads it first and updates it last)
- Documentation space: `/Users/fede/devel/fclabs/four-banners-game/docs/` and `README.md`
- Reference project (read-only): `/Users/fede/devel/fclabs/la-podrida-game`

A pure, deterministic Four Banners engine in `src/domain` and `src/engine`, with tests and purity lint rules.

**Working rules for every iteration**
- Repository root `/Users/fede/devel/fclabs/four-banners-game`, branch `feat/milestones-0-1`. Never push.
- Run Node/pnpm with `npx -y -p node@24 -c '<command>'`.
- Read `docs/development.md` and `docs/four-banners-rules.md`. Do not edit the spec, the plan, the rules, the implementation plan or the UI design.
- Core code (`src/domain`, `src/engine`) obeys the lint layer rules. Tests go in `tests/unit/` (fast) or `tests/sim/`.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.

## Artifact Protocol

Artifact directory: `/Users/fede/devel/fclabs/four-banners-game/specs/02-engine-plan-artifacts/`

**Every iteration starts by reading, in this order:**
1. The spec
2. This plan: working rules, this section, and its own iteration
3. `<artifacts>/CONTEXT.md`
4. `<artifacts>/DECISIONS.md`
5. `<artifacts>/iterations/`: the two most recent records

If a file above does not exist yet, this is Iteration 1 and it must be created.

**Every iteration ends by writing, before its commit:**
- `CONTEXT.md` rewritten in place (Current state, File map, Public interfaces, Conventions & invariants, Commands, Known gaps)
- `DECISIONS.md` appended (`## D-NNN: title (Iteration N)`, Context / Decision / Rejected / Consequences); none is valid, say so in the record
- `iterations/NN-<slug>.md`: criteria results with commands, files changed, deviations, gotchas, "For the next iteration"

Artifacts are committed in the same commit as the code. Artifacts carry state; this plan and the spec carry authority.

## Execution Order

| Iteration | Depends on | Parallel group | Touches (summary) |
|---|---|---|---|
| 1 | — | — | `package.json`, lockfile, `src/domain`, `src/engine/rng.ts` |
| 2 | 1 | — | `src/engine` battle and ranking |
| 3 | 2 | — | `src/engine` game, view |
| 4 | 3 | — | lint config, sim tests, docs |

No safe parallelism: each iteration builds on the previous one.

## Iteration 1: Domain types, rule tables and random streams

**Goal**: All domain types, the rule tables and `deriveRng`.

**Depends on**: none. **Parallel group**: none.

**Touches**: `package.json`, `pnpm-lock.yaml`, `src/domain/**`, `src/engine/rng.ts`, `tests/unit/**`.

**Reads**: protocol files (create them); reference `src/engine/rng.ts`.

**Scope**:
- Add `@noble/hashes` `2.4.0` to `dependencies` (FR-116, NFR-103).
- `src/domain`: every type in the spec's "Data & Interfaces" (`Suit`, `Rank`, `Card`, `SeatInfo`, `LegalMove`, `Rng`, `Phase`, `GameState`, `Transition`, `BattleResult`, `TableView`, `GameEvent` union, a `RankingEntry` `{seat, score, place}`); card constants and helpers (suit order S,H,D,C; ranks ascending; hand order per FR-105; the 48-card deck order of FR-104); rule tables for BR-101 and BR-102. Remove `.gitkeep` files that become redundant. You choose `GameState`'s fields; it must be plain JSON (NFR-101).
- `src/engine/rng.ts` copied from the reference and adapted.

**Success criteria**:
- VC-107: table test over hand sizes 3–12 and player counts 2–6.
- VC-104: hand ordering test including 10 and A (test the ordering helper).
- VC-118: fixture = first 5 `int(0, 2**32 - 1)` values of `deriveRng('fixture','deal',1)`, produced by running the reference implementation (`la-podrida-game/src/engine/rng.ts`), pasted as literals.
- `pnpm typecheck`, `lint`, `test`, `build` exit 0. Artifacts written.

**Hands off**: type names and file locations, deck and hand-order helpers, rule-table function signatures, `GameState` shape.

**Commit message**: `Add domain types, rule tables and seeded random streams`

---

## Iteration 2: Battle resolution and ranking

**Goal**: `resolveBattle` and `rankScores`.

**Depends on**: 1. **Parallel group**: none.

**Touches**: `src/engine/battle.ts`, `src/engine/ranking.ts`, `tests/unit/**`.

**Reads**: protocol files; spec FR-111, FR-114, FR-115, BR-104 to BR-107; rules "Part 3: Battle".

**Scope**: `resolveBattle(piles, trumps, leader)` with `piles[pile][seat]`; `rankScores(scores)`. Neither mutates input.

**Success criteria**: VC-114 (rules example plus a second pile), VC-115, VC-116, VC-117, `rankScores([5,3,5])` as in VC-111; BR-107 test with frozen input. `typecheck`, `lint`, `test` exit 0. Artifacts written.

**Hands off**: exact signatures and result shape.

**Commit message**: `Add battle resolution and ranking`

---

## Iteration 3: Game flow and views

**Goal**: A whole game can be created, played to the end and viewed per seat.

**Depends on**: 2. **Parallel group**: none.

**Touches**: `src/engine/**` (game, view, index), `tests/unit/**`.

**Reads**: protocol files; spec FR-101 to FR-113, events table.

**Scope**:
- `createGame`, `currentActor`, `legalMoves`, `applyMove`, `tableViewFor`, `SetupError`, `IllegalMoveError`, and `src/engine/index.ts` exporting the public functions including `resolveBattle`, `rankScores`, `deriveRng`.
- Deal exactly as FR-103/FR-104 describe.

**Success criteria**: VC-101, VC-102, VC-103, VC-105, VC-106, VC-108 to VC-113, VC-120, VC-123, each as a test in `tests/unit/`. VC-112 and VC-123 run over full games at every player count. `typecheck`, `lint`, `test`, `build` exit 0. Artifacts written.

**Hands off**: the public API of `src/engine/index.ts`, error classes, a test helper for playing random games (location and signature).

**Commit message**: `Add game flow, events and per-seat views`

---

## Iteration 4: Purity rules, simulation and documentation

**Goal**: The core is linted for purity, simulated at scale and documented.

**Depends on**: 3. **Parallel group**: none.

**Touches**: `eslint.config.mjs`, `tests/unit/**`, `tests/sim/**`, `vitest.sim.config.ts`, `docs/engine.md`, `docs/development.md`, `README.md`.

**Reads**: protocol files and every iteration record.

**Scope**:
- BR-108: `no-restricted-globals` for `Date`, `crypto`, `performance`, `process`, `fetch`, `setTimeout`, `setInterval` and `no-restricted-properties` for `Math.random`, on `src/domain/**`, `src/engine/**`, `src/players/**`.
- `tests/sim/`: VC-121, 1,000 games per player count 2–6; set a test timeout high enough (300 s budget).
- `docs/engine.md`, synthesised from `CONTEXT.md`, `DECISIONS.md`, records and spec: what the engine does, public API with a short usage example that you ran, events and views, randomness and determinism, purity rules, limits (2–6 players, past rounds only in events, `globalThis.` access not linted). Standalone: no references to spec, plan, artifacts, or FR/VC ids. Update `README.md` and `docs/development.md` where stale.

**Success criteria**:
- VC-119: test linting each forbidden name in each core folder with the project config; the same sample in `src/service` gets no purity error.
- VC-121, NFR-102: `pnpm test:sim` passes under 300 s; record the time.
- VC-122: only `@noble/hashes` 2.4.0 added; `typecheck`, `lint`, `test`, `build` exit 0.
- Docs exist, the example runs, every `DECISIONS.md` entry is reflected or judged internal. Artifacts written.

**Hands off**: nothing further in this milestone.

**Commit message**: `Lint core purity, simulate games and document the engine`

---

## Final Verification

| Requirement | VC(s) | Iteration |
|---|---|---|
| FR-101 to FR-103 | VC-101 to VC-103 | 3 |
| FR-104, FR-105 | VC-103, VC-104 | 1, 3 |
| FR-106 to FR-113, BR-103, BR-107 | VC-105, VC-106, VC-108 to VC-113 | 2, 3 |
| FR-114, FR-115, BR-104 to BR-106 | VC-114 to VC-117 | 2 |
| FR-116 | VC-118 | 1 |
| BR-101, BR-102 | VC-107 | 1 |
| BR-108 | VC-119 | 4 |
| NFR-101 to NFR-103 | VC-120 to VC-122 | 3, 4 |

**Artifact check**: `CONTEXT.md` describes the shipped engine; one record per iteration.

**Documentation check**: `docs/engine.md` stands alone.

**Final acceptance test**: on Node 24, `pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm test && pnpm test:sim && pnpm build`.
