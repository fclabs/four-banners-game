# Iteration 3: CI workflow and documentation

Commit: this commit.

## Criteria
Node 24 (`npx -y -p node@24 -c '<command>'`), in a fresh clone of the branch.

| Criterion | Command | Result |
|---|---|---|
| VC-011 | workflow inspected; its `pnpm` commands run in order: install, typecheck, lint, test, build; install, test:sim | PASS |
| VC-012 | gate script under `bash -e`: all `success` → 0; `failure`, `cancelled`, `skipped` in either job → 1 | PASS |
| VC-014 | `pnpm build`, `pnpm test`, `git status --porcelain` empty; README items present; links resolve | PASS |
| Documented commands | every command in `docs/development.md`; `dev` and `start` answer `GET /` with 200 | PASS |
| Layer example | the two-line example in `docs/development.md` linted: only the value import errors | PASS |
| Final acceptance | install, typecheck, lint, test, test:sim, build | PASS |

## Files changed
`.github/workflows/ci.yml`, `README.md`, `docs/development.md` (all new), these artifacts.

## Decisions against the documentation
D-001 and D-003 are reflected in `docs/development.md`. D-002 (no `pnpm-workspace.yaml`) and D-004
are internal; the gate's `needs` rule from D-004 is documented.

## Deviations
None.

## Gotchas
- Inside `npx -c`, a nested `npx <bin>` fails; call `node_modules/.bin/<bin>` or a pnpm script.

## For the next iteration
Nothing further in this milestone. Watch the first pull request's CI run.
