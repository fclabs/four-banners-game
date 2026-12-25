# Iteration 1: Configuration and object store

Commit: the commit that adds this file, "Add configuration and the memory and file object stores".

## Criteria

All commands run as `npx -y -p node@24 -c '<command>'` (Node 24.24.0) from the repository root.

| Criterion | Result | Command |
|---|---|---|
| VC-426: contract suite on memory and file, 20 concurrent create-only puts, `..` rejected | PASS | `pnpm vitest run tests/unit/storage` (5 files, 136 tests) |
| VC-431 config half: `RETENTION_DAYS=0`, `STORAGE_DRIVER=blob`, empty values | PASS | `pnpm vitest run tests/unit/config.test.ts` (15 tests) |
| `pnpm typecheck` | PASS | `pnpm typecheck` |
| `pnpm lint` | PASS | `pnpm lint` |
| `pnpm test` | PASS | `pnpm test` (20 files, 367 tests) |
| `pnpm build` | PASS | `pnpm build` |
| Artifacts written and matching the code | PASS | this record, `CONTEXT.md`, `DECISIONS.md` (by reading) |

## Files changed

- `package.json`, `pnpm-lock.yaml`: `zod` 4.6.7 in `dependencies`.
- `src/config.ts`, `src/storage/{object-store,memory-store,file-store,index}.ts`.
- `tests/unit/config.test.ts`, `tests/unit/storage/**`.
- `specs/04-service.md`, `specs/04-service-plan.md`, `specs/04-service.review.md`, this directory.

## Deviations

- Branch is `fedecasta-ai/write-milestone-3-spec`, not the plan's `fedecasta-ai/huchen` (the plan is
  out of date; corrected by the orchestrator). Nothing pushed.

## Gotchas

- `pnpm add` warns that the `esbuild` build script is ignored; nothing above was affected.
- The file-store paging test writes its 1,001 files directly, because each put fsyncs twice.

## For the next iteration

- Import types and helpers from `@/src/storage/object-store`; `@/src/storage` exports only the factory.
- `getJson` needs a schema with `schemaVersion: z.literal(1)` so an unknown version raises
  `CorruptObjectError` (`reason: 'schema'`).
- A create-only conflict is `ObjectExistsError`; map it to `CommitConflictError`.
- Check every key builder with `assertValidKey`; see the key conventions in `CONTEXT.md`.
