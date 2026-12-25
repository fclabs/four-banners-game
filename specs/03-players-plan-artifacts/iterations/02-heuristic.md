# Iteration 2: heuristic-v1, strength test and documentation

## Criteria (Node 24, `npx -y -p node@24 -c '...'`)
| Criterion | Result | Check |
|---|---|---|
| VC-202, VC-203, VC-205, VC-206 | PASS | `pnpm test`, `tests/unit/players.test.ts` |
| VC-211, VC-215 (`heuristic-v1`) | PASS | `pnpm test`, `tests/unit/scripts.test.ts` |
| VC-213 (both and mixed, 2 to 6) | PASS | `pnpm test:sim`, `tests/sim/players.test.ts` |
| VC-216 | PASS | `pnpm test:sim`, `tests/sim/strength.test.ts` |
| VC-218 | PASS | `pnpm eval --a heuristic-v1 --b random-v1 --players N`, `pnpm simulate --players N`, N = 2..6, exit 0 |
| VC-219 | PASS | `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:sim`; 216 unit and 25 sim tests; `test:sim` 95 s; only `tsx` added |
| VC-220 | PASS | `docs/players.md`, "Adding a strategy" |
| Artifacts written | PASS | this directory |

## VC-218 results (200 deals, seed `eval`)
| Players | Mean difference | Standard error | Mean ms | Max ms |
|---|---|---|---|---|
| 2 | 31.5225 | 0.2640 | 0.19 | 6.0 |
| 3 | 34.5150 | 0.2218 | 0.20 | 5.8 |
| 4 | 35.0417 | 0.1923 | 0.20 | 6.4 |
| 5 | 18.2430 | 0.1440 | 0.13 | 5.1 |
| 6 | 13.0835 | 0.1148 | 0.10 | 4.2 |

`pnpm simulate` (100 games) stayed under 6.4 ms max and 0.21 ms mean at every player count.

## Files
`src/players/heuristic-v1.ts`, `src/players/registry.ts`, `tests/unit/players.test.ts`,
`tests/unit/scripts.test.ts`, `tests/sim/strength.test.ts`, `docs/players.md`,
`docs/development.md`, `docs/engine.md`, `README.md`.

## Deviations
None beyond the branch name noted in iteration 1.

## Gotchas
- Tuning used a temporary parametrised copy of the strategy; it is not committed.
