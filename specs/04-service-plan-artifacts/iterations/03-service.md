# Iteration 3: Game service

Commit: the commit that adds this file, "Add the game service with AI turns and idempotent moves".

## Criteria

All commands run as `npx -y -p node@24 -c '<command>'` from the repository root. "service" is
`pnpm vitest run tests/unit/service` (3 files, 56 tests).

| Criterion | Result | Command |
|---|---|---|
| VC-401, VC-402, VC-403, VC-404 | PASS | service |
| VC-405, VC-406, VC-407, VC-408, VC-409, VC-410, VC-411 | PASS | service |
| VC-412: 10 concurrent, distinct ids and same id, one commit each | PASS | service |
| VC-413, VC-414, VC-420 | PASS | service |
| VC-433 (service results), VC-434, VC-435, VC-436 | PASS | service |
| VC-439 size half: no commit over 64 KiB at 2-6 seats | PASS | service and `pnpm test:sim` |
| `pnpm typecheck` | PASS | `pnpm typecheck` |
| `pnpm lint` | PASS | `pnpm lint` |
| `pnpm test` | PASS | `pnpm test` (26 files, 494 tests) |
| `pnpm build` | PASS | `pnpm build` |
| `pnpm test:sim` | PASS | `pnpm test:sim` (4 files, 30 tests, 94 s) |
| Artifacts current | PASS | this record, `CONTEXT.md`, `DECISIONS.md` (by reading) |

## Files changed

- `src/service/{errors,ai-names,ai-loop,player-view,game-service}.ts`.
- `tests/unit/service/{fixtures,create-and-read.test,moves.test,checks.test}.ts`.
- `tests/sim/service.test.ts`.
- This artifact directory.

## Deviations

- None from the scope. Check order settled from the spec: D-007. Reference behaviour left out: D-008.

## Gotchas

- `GameService` imports `CorruptObjectError` from `src/storage` to hold it back (D-007).
- `tests/sim/service.test.ts` imports the unit fixtures.

## For the next iteration

- Signatures, errors and the checks the service already does: see `CONTEXT.md`.
- The HTTP layer checks id format, then header syntax, then the body; otherwise a bad body on a
  malformed id would answer 400 instead of 404.
- Unknown keys and non-number types are the HTTP schema's job; the service only checks bounds.
- `InvalidRequest.reason` is already the field name for the `invalid_request` message.
- A `CorruptObjectError` reaches the caller; map it, like any unknown error, to `internal`.
- `expectNoLeak(update, commit)` in `tests/unit/service/fixtures.ts` can serve VC-433 over HTTP.
