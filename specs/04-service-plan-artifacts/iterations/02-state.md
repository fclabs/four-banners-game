# Iteration 2: Persisted documents and the state manager

Commit: the commit that adds this file, "Add the stored game documents and the state manager".

## Criteria

All commands run as `npx -y -p node@24 -c '<command>'` from the repository root.

| Criterion | Result | Command |
|---|---|---|
| VC-425: head deleted, behind, ahead; temp file ignored; interrupted create is "not found" | PASS | `pnpm vitest run tests/unit/state` (3 files, 71 tests) |
| Two concurrent `commit` calls: one success, one `CommitConflictError` (also 10) | PASS | same, both drivers |
| Corrupted commit or meta: `CorruptObjectError` with no body in it | PASS | same, both drivers |
| `pnpm typecheck` | PASS | `pnpm typecheck` |
| `pnpm lint` | PASS | `pnpm lint` |
| `pnpm test` | PASS | `pnpm test` (23 files, 438 tests) |
| `pnpm build` | PASS | `pnpm build` |
| Artifacts current | PASS | this record, `CONTEXT.md`, `DECISIONS.md` (by reading) |

The first run failed `pnpm test` on two unhandled rejections: `load` with a bad id threw while
building its second read. Fixed, then the whole list was re-run.

## Files changed

- `src/domain/schemas.ts` (new), `src/domain/types.ts` (`PlayerUpdate`),
  `src/domain/rules.ts` (`ENGINE_VERSION`).
- `src/state/{keys,errors,schemas,game-state-manager}.ts`.
- `tests/unit/state/{fixtures,keys.test,schemas.test,game-state-manager.test}.ts`.
- This artifact directory.

## Deviations

- None from the scope. Reference behaviour left out: see D-004 and D-006. `create` also does not
  compare `meta.seats` with `state.seats` (the reference does); the caller builds both.

## Gotchas

- The schema/type checks are the exported `SchemaChecks` tuple; a drift shows as TS2344 there.
- `Promise.all([...])`: build keys that can throw before starting any read.

## For the next iteration

- `loadMeta` succeeds for a creation that stopped before commit 0. Load the latest commit too before
  the token check, so that such a game reads as not found (FR-422).
- `loadLatest` parses the commit: a game of another engine version whose commit shape differs would
  raise `CorruptObjectError` before an "unsupported" check made after it.
- Catch `CommitConflictError` in `submitMove`, then `load(gameId, version + 1)` and compare
  `clientRequestId`.
- `InvalidGameIdError` means "game not found" to a caller.
- `commit` does not check version = latest + 1.
- The manager does not copy or check `seats` between meta and state (BR-406).
