# Iteration 6: Restart test, CI and documentation

Commit: the commit that adds this file, "Prove restart survival in CI and document the API".

## Criteria

All `pnpm` commands run as `npx -y -p node@24 -c '<command>'` (Node 24.24.0) from the repository
root. "chain" is `pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm test && pnpm
build && pnpm test:restart --reporter=default && pnpm test:sim`.

| Criterion | Result | Command |
|---|---|---|
| VC-424, VC-439 latency: restart test; 33 moves, p95 34.0 ms, maximum 35.7 ms | PASS | `pnpm build && pnpm test:restart` (chain) |
| VC-434/FR-434: step `Restart test` in job `check`; `CI gate` needs `check`, `sim` | PASS | `ruby -ryaml` read of `ci.yml`; `pnpm vitest list` has no `tests/restart` |
| Docs updated, decisions reflected, documented commands run | PASS | below |
| chain (32 unit files, 603 tests; 4 sim files, 30 tests) | PASS | chain |
| Artifacts current | PASS | this record, `CONTEXT.md`, `DECISIONS.md` (by reading) |

Negative control: with the test's server on `STORAGE_DRIVER=memory` the test fails (404 after the
restart); reverted.

## Documented commands

- The `curl` walkthrough of `docs/api.md`, extracted from the file, against `pnpm start`, `pnpm dev`
  and `pnpm start -p 3000 -H 127.0.0.1`: create 201, reads 200, move to version 1, identical retry,
  409 with a new `clientRequestId`. The README `curl` against `pnpm start`: a game was created.
- `pnpm install --frozen-lockfile` (also via the `npx` form), `typecheck`, `lint`, `format` (no
  change), `test`, `test:sim` (96 s), `test:restart`, `build`, `simulate`,
  `eval --a heuristic-v1 --b random-v1`.

## Decisions against the documentation

- In `docs/`: D-003, D-004, D-005, D-006, D-007, D-009, D-011, D-013, D-014.
- Internal, not stated: D-001 (key spelling), D-002 (superseded in part by D-013), D-008 (only "seat
  0 is the human" is stated), D-010 (the log field is described, not its edge cases), D-012
  (superseded), D-015 (test internals; limits and platform need are stated).
- Known gap judged internal: a hand-made file with an invalid name under `index/created/` can fail a
  cleanup run.

## Files changed

- `tests/restart/restart.test.ts`, `vitest.restart.config.ts`, `package.json` (`test:restart`),
  `.github/workflows/ci.yml`.
- `docs/api.md` (new), `docs/development.md`, `README.md`.
- This artifact directory.

## Deviations

- The documentation replaces "the CI workflow has not yet run on hosted runners": `gh run list`
  shows successful runs. It now says the restart limits were measured only on a laptop.
- `docs/` is ignored by Prettier; the two edited docs and `docs/api.md` were formatted with an
  explicit `--ignore-path /dev/null`.

## Gotchas

- Vitest hides a passing test's `console.log` under its minimal (agent) reporter.
- `?since=0` returns the events after version 0, not those of version 0.

## For the next iteration

- None: this was the last one. The restart step still has to run on a GitHub runner.
