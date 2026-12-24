# Iteration 4: Purity rules, simulation and documentation

## Criteria results
Commands run as `npx -y -p node@24 -c '<command>'`.

| Criterion | Result | Evidence |
|---|---|---|
| VC-119 | PASS | `pnpm test`, `tests/unit/purity-rules.test.ts`: 8 names, 3 core folders, `src/service` clean |
| VC-121, NFR-102 | PASS | `pnpm test:sim`: 5 tests, 1,000 games each, 49.5 s (budget 300 s) |
| VC-122 | PASS | `git diff 25a6f1b -- package.json` adds only `@noble/hashes` 2.4.0 |
| `pnpm typecheck`, `lint`, `test`, `build` | PASS | exit 0; 12 unit files, 170 tests |
| Docs exist, example runs | PASS | `docs/engine.md`; its first code block run under Vitest, typechecked and linted, then removed |
| Decisions reflected | PASS | D-002 to D-006 in `docs/engine.md`; D-001 is internal |
| Final acceptance test | PASS | frozen install, `typecheck`, `lint`, `test`, `test:sim`, `build`, exit 0 |
| Artifacts written | PASS | this directory |

## Files changed
- `eslint.config.mjs`: purity block.
- `vitest.sim.config.ts`: `testTimeout` 300 s.
- `tests/unit/purity-rules.test.ts`, `tests/sim/games.test.ts`, `docs/engine.md` (new).
- `docs/development.md`, `README.md`: stale statements updated.
- `specs/02-engine-plan-artifacts/`: context, decisions, this record.

## Deviations
None.

## Gotchas
- `expect` at every placement is too slow for the simulation; its checks throw instead.

## For the next iteration
None in this milestone. Outside this iteration's files, a comment in `.github/workflows/ci.yml`
about the simulation job is now stale.
