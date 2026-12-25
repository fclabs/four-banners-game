# Iteration 5: Retention

Commit: the commit that adds this file, "Delete expired games at startup and daily".

## Criteria

All commands run as `npx -y -p node@24 -c '<command>'` from the repository root. "retention" is
`pnpm vitest run tests/unit/retention` (2 files, 22 tests, also part of `pnpm test`).

| Criterion | Result | Command |
|---|---|---|
| VC-428 | PASS | retention (`cleanup.test.ts`, memory and file) |
| VC-429, including 600 expired games in one run | PASS | retention (600 on memory) |
| VC-430: start, next and following 03:00, after success and failure; not outside production | PASS | retention (`scheduler.test.ts`, fake timers) |
| Manual check: "cleanup scheduled" line | PASS | below |
| `pnpm typecheck` | PASS | `pnpm typecheck` |
| `pnpm lint` | PASS | `pnpm lint` |
| `pnpm test` | PASS | `pnpm test` (32 files, 602 tests) |
| `pnpm build` | PASS | `pnpm build` |
| Artifacts current | PASS | this record, `CONTEXT.md`, `DECISIONS.md` (by reading) |

## Manual check

`pnpm build`, then `pnpm start -p <free port>` with `FILE_STORE_DIR` set to a temporary directory
seeded with games dated 2020-01-01:

- The log held `{"route":"cron/cleanup","message":"cleanup scheduled"}`, also with `LOG_LEVEL=error`.
- The old game's marker and files were gone after startup; a game dated today stayed.
- With `RETENTION_DAYS=0`: one `cron/cleanup` `ConfigError` line naming the variable, the scheduled
  line, and `GET /` answered 200.

## Files changed

- `app/api/_lib/{cleanup,cleanup-scheduler}.ts`, `instrumentation.ts`.
- `tests/unit/retention/{cleanup,scheduler}.test.ts`.
- This artifact directory.

## Deviations

- None from the scope. Reference parts left out: D-011.

## Gotchas

- With `STORAGE_DRIVER=memory` the job does not see the routes' games (D-012). Found with a
  temporary probe in the scheduler, removed before the final checks. Needs a decision: keeping the
  memory store on `globalThis` in `src/storage/index.ts` would likely fix it (not tried).
- D-009 carry-over: a plain GET can also hit the one-off 500, not only a `since` read or a retry,
  if commits are deleted between its existence checks and its read. Nothing was changed. A move in
  flight can also leave an orphan commit (see `CONTEXT.md`, known gaps).

## For the next iteration

- Scheduled line, exactly: `{"route":"cron/cleanup","message":"cleanup scheduled"}`, on stdout.
- `next start` needs no variable; the restart test sets `FILE_STORE_DIR`. It runs only under
  `NODE_ENV=production`, which `next start` sets; if the test runner passes its own `NODE_ENV=test`
  to the child, override or unset it.
- The job runs at every start, so a restart test must use games within `RETENTION_DAYS`.
- Docs should state that retention has no effect on the memory driver unless D-012 is fixed.

## Follow-up: memory-driver sharing

Commit: the commit that adds this section. It supersedes the first gotcha and the last "next
iteration" point above: retention now works on the memory driver (D-013). D-014 records that
FR-424 covers only the three operations.

- Changed: `src/storage/{index,memory-store}.ts`, `tests/unit/storage/factory.test.ts`, artifacts.
- `pnpm typecheck && pnpm lint && pnpm test && pnpm build`: PASS (32 files, 603 tests).
- Real check, `pnpm build && pnpm start` with `STORAGE_DRIVER=memory` and a temporary probe in the
  scheduler (removed): the hook's copy saw the 5 keys of a game created over HTTP; its cleanup, run
  with a clock 400 days ahead, left 0; the game then answered 404. Ten racing moves gave one 200 and
  nine 409.
