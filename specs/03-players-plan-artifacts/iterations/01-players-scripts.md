# Iteration 1: player interfaces, random-v1 and the scripts

## Criteria (Node 24, `npx -y -p node@24 -c '...'`)
| Criterion | Result | Check |
|---|---|---|
| VC-201, VC-205 (random) | PASS | `pnpm test`, `tests/unit/players.test.ts` |
| VC-207 to VC-210 | PASS | `pnpm test`, `tests/unit/players.test.ts` |
| VC-212, VC-214 | PASS | `pnpm test`, `tests/unit/scripts.test.ts` |
| VC-215 (random, 2 to 6 players) | PASS | `pnpm test`, `tests/unit/scripts.test.ts` |
| VC-217, VC-221 | PASS | `pnpm test`, `tests/unit/scripts.test.ts` |
| VC-213 (random) | PASS | `pnpm test:sim`, `tests/sim/players.test.ts` |
| `pnpm simulate`, `pnpm eval --a random-v1 --b random-v1` | PASS | shell, exit 0 |
| `pnpm typecheck`, `pnpm lint` | PASS | exit 0 |
| `pnpm test` | PASS | 203 tests |
| `pnpm test:sim` | PASS | 10 tests, 50 s |
| Artifacts written | PASS | this directory |

`pnpm build` also passes.

## Files
`src/domain/types.ts`, `src/players/*`, `scripts/**`, `package.json`, `pnpm-lock.yaml`, the three
test files.

## Deviations
- The plan names branch `fedecasta-ai/amphipod`; the work is on `fedecasta-ai/implement-milestone-2`.
- `--strategies` default: see D-001.

## Gotchas and notes for iteration 2
- `random-v1` decision time: mean about 0.0001 ms, max about 0.1 ms over 1,000 four-player games.
- Run eval: `pnpm eval --a heuristic-v1 --b random-v1 --players N` (200 deals, seed `eval`). For
  VC-216 call `evaluate` from `tests/sim/` with seed `eval`.
- Make `heuristic-v1` default by changing `DEFAULT_STRATEGY` in `registry.ts`; sim lineups follow
  `STRATEGY_NAMES`, and a mixed lineup appears once there are two.
- On a usage error the script writes one line to stderr; `pnpm` then adds its own `ELIFECYCLE` line.
  `tests/unit/scripts.test.ts` therefore runs the scripts with `node --import tsx`.
