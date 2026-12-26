# Iteration 1: Test setup and client core

## Success criteria

All commands run with Node 24 (`npx -y -p node@24 -c '…'`).

| Criterion | Result | Command |
|---|---|---|
| Both projects run and pass | PASS | `pnpm test` |
| VC-503 classification (`api.test.ts`) | PASS | `pnpm test` |
| VC-516 20 s abort (`api.test.ts`) | PASS | `pnpm test` |
| VC-517 (`ids.test.ts`) | PASS | `pnpm test` |
| VC-529 slot read/write/remove throwing (`slot.test.ts`) | PASS | `pnpm test` |
| Static test (`static-rules.test.ts`) | PASS | `pnpm test` |
| Types | PASS | `pnpm typecheck` |
| Lint and format | PASS | `pnpm lint` |
| Build | PASS | `pnpm build` |
| Artifacts written | PASS | this directory |

## Files

- Changed: `package.json`, `pnpm-lock.yaml`, `vitest.config.ts`.
- Added: `app/_client/{api,api-types,shape,slot,ids,cards,copy}.ts`,
  `tests/ui/{setup.ts,smoke.test.tsx,api.test.ts,ids.test.ts,slot.test.ts,cards.test.ts,static-rules.test.ts}`,
  `tests/ui/support/in-process-api.ts`, these artifacts.
- `tsconfig.json` needed no change.

## Deviations

- None from the scope. Additions: `browserStorage()` in `slot.ts` (FR-532, storage missing) and a
  whole-game shape check in `api.test.ts`.

## Gotchas

- jsdom's `AbortSignal` is rejected by Node's `Request`: the in-process API does not pass it to the
  handlers. A `'hang'` failure does honour it.
- Call injected `fetch` and timers unbound (`const { fetch } = deps`), or browsers throw
  "Illegal invocation".
- `static-rules.test.ts` uses `// @vitest-environment node`; the setup file must keep working there.

## For the next iteration

- Build `ApiDeps` from the window's functions in the deps context:
  `{ fetch: window.fetch, setTimeout: window.setTimeout, clearTimeout: window.clearTimeout }`
  works because `api.ts` calls them unbound. Other callers of these must do the same.
- Tests: `inProcessApi()` + `{ fetch: api.fetch, setTimeout, clearTimeout }`; with fake timers,
  build the deps after `vi.useFakeTimers()`.
- `copy.ts` exports one `COPY` object; add entries to it.
