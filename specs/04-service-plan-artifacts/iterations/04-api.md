# Iteration 4: HTTP API

Commit: the commit that adds this file, "Add the HTTP API for creating, reading and playing games".

## Criteria

All commands run as `npx -y -p node@24 -c '<command>'` from the repository root. "api" is
`pnpm vitest run tests/unit/api` (4 files, run as part of `pnpm test`).

| Criterion | Result | Command |
|---|---|---|
| VC-415, VC-416, VC-417, VC-418, VC-419, VC-421, VC-422, VC-423 | PASS | api |
| VC-431: 500 and the variable named without its value | PASS | api (`routes.test.ts`) |
| VC-432: fields of create, GET, move, 409, 500; `LOG_LEVEL=error` | PASS | api (`logging.test.ts`) |
| VC-433: whole games with 1-5 AIs against stored state; VC-437 | PASS | api (`leaks.test.ts`) |
| Manual check with `curl` | PASS | below |
| `pnpm typecheck` | PASS | `pnpm typecheck` |
| `pnpm lint` (VC-438; rule and config unchanged) | PASS | `pnpm lint` |
| `pnpm test` | PASS | `pnpm test` (30 files, 580 tests) |
| `pnpm build` | PASS | `pnpm build` (three API routes dynamic) |
| Artifacts current | PASS | this record, `CONTEXT.md`, `DECISIONS.md` (by reading) |

## Manual check

`pnpm build`, then `STORAGE_DRIVER=file FILE_STORE_DIR=<temp dir> pnpm start -p <free port>`:

| Request | Status |
|---|---|
| `curl -H 'content-type: application/json' -d '{"humanName":"Ana","aiCount":2}' $BASE` | 201 |
| `curl -H "authorization: Bearer $TOKEN" "$BASE/$ID?since=0"` | 200 |
| `curl -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' -d '{"version":0,"moveId":"<first legal>","clientRequestId":"c1"}' $BASE/$ID/moves` | 200 |
| `curl $BASE/$ID` (no token) | 401 |

`BASE=http://localhost:<port>/api/games`. All 2xx had `cache-control: no-store`; the store held meta,
commits 0 and 1, head and the index marker; one log line per request and no token in the log. The
same run with `STORAGE_DRIVER=memory` also answered 201, 200, 200.

## Files changed

- `app/api/games/route.ts`, `app/api/games/[id]/route.ts`, `app/api/games/[id]/moves/route.ts`.
- `app/api/_lib/{auth,body,default-deps,errors,handlers,http,log,schemas,service-factory}.ts`.
- `tests/unit/api/{fixtures,requests.test,logging.test,routes.test,leaks.test}.ts`.
- This artifact directory.

## Deviations

- None from the scope. Reference behaviour left out or changed: D-009, D-010.

## Gotchas

- Iteration 1's open point: under `next start` the three route handlers see the same memory store
  (create on one, read and move on the others). Not checked from `instrumentation.ts`, and not under
  `next dev`. Retention in production on the memory driver depends on it.
- Route handlers answer unexported methods (405, OPTIONS) without JSON or `no-store`.

## For the next iteration

- Log retention failures through `LogSink`/`consoleLog` from `app/api/_lib/log.ts`; an `error` line
  is never gated. The "scheduled" line must bypass `LOG_LEVEL`.
- Build the store with `createObjectStore(getConfig())` as `service-factory.ts` does; `getConfig`
  throws `ConfigError` (not cached) on a bad environment.
- With the memory driver, check that the job sees the routes' games.
