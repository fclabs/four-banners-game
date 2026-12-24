# Iteration 1: Domain types, rule tables and random streams

## Criteria results
Commands run as `npx -y -p node@24 -c '<command>'` (Node 24.24.0).

| Criterion | Result | Evidence |
|---|---|---|
| VC-107 | PASS | `pnpm test`, `tests/unit/rules.test.ts`: hand sizes 3–12, players 2–6 |
| VC-104 | PASS | `pnpm test`, `tests/unit/cards.test.ts` (`sortHand`, with 10 and A) |
| VC-118 | PASS | `pnpm test`, `tests/unit/rng.test.ts`; fixture from the reference run |
| `pnpm typecheck` | PASS | exit 0 |
| `pnpm lint` | PASS | exit 0 |
| `pnpm test` | PASS | exit 0, 5 files, 70 tests |
| `pnpm build` | PASS | exit 0 |
| Artifacts written | PASS | this directory |

Fixture: `deriveRng('fixture','deal',1)`, five `int(0, 2**32 - 1)` calls, produced by a throwaway
script importing `la-podrida-game/src/engine/rng.ts` and run with `node`.

## Files changed
- `package.json`, `pnpm-lock.yaml`: `@noble/hashes` 2.4.0.
- `src/domain/{cards,rules,types}.ts` (new), `src/engine/rng.ts` (new).
- `src/domain/.gitkeep`, `src/engine/.gitkeep` removed.
- `tests/unit/{cards,rules,rng}.test.ts` (new).
- Committed with it: the spec, its review ledger and the plan (untracked until now).

## Deviations
None. `rng.ts` differs from the reference only in comments (the other spec's requirement ids
removed).

## Gotchas
- `${...}` inside `npx -c '...'` fails with "Failed to replace env in config".

## For the next iteration
- `resolveBattle` takes `piles[pile][seat]` and returns `BattleResult` (`PileResult` per pile).
- Use `suitOf` and `rankValue` to compare cards; `RankingEntry` is in `src/domain/types.ts`.
- See D-002 before writing the deal (iteration 3).
