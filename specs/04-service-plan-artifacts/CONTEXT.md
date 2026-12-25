# Context: milestone 3 (storage, service and protocol)

State after Iteration 1. Branch `fedecasta-ai/write-milestone-3-spec`. The plan's working rules name
`fedecasta-ai/huchen`, which is out of date: stay on the current branch, never push.

## Current state

- Engine (`src/engine`) and players (`src/players`) exist from earlier milestones.
- Configuration and the memory and file object stores exist. Nothing calls them yet.
- `src/state`, `src/service` and `app/api` are still empty or absent.

## File map (added in this milestone)

| Path | Contents |
|---|---|
| `src/config.ts` | Environment validation |
| `src/storage/object-store.ts` | Contract, errors, key rules, list paging helpers, JSON helpers |
| `src/storage/memory-store.ts` | `MemoryObjectStore` |
| `src/storage/file-store.ts` | `FileObjectStore` |
| `src/storage/index.ts` | `createObjectStore` |
| `tests/unit/config.test.ts` | Configuration tests |
| `tests/unit/storage/object-store.contract.ts` | `runObjectStoreContract(name, makeStore)`; not a test file itself |
| `tests/unit/storage/{memory,file}-store.test.ts` | Contract per driver plus driver specifics |
| `tests/unit/storage/{keys,json,factory}.test.ts` | Key rules, JSON helpers, factory |

## Public interfaces

`src/config.ts`

```ts
type Config = Readonly<{
  storageDriver: 'memory' | 'file';
  fileStoreDir: string;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  retentionDays: number;
}>;
class ConfigError extends Error {}
function loadConfig(env: Record<string, string | undefined>): Config; // throws ConfigError
function getConfig(): Config; // loadConfig(process.env), memoised on success only
```

`ConfigError.message` is `Invalid configuration:\n  - <VAR> <fixed problem>`, one line per invalid
variable, never a value. `FILE_STORE_DIR` cannot fail validation.

`src/storage/object-store.ts`

```ts
interface ObjectStore {
  get(key: string): Promise<{ body: Uint8Array } | null>;
  put(key: string, body: Uint8Array | string,
      opts?: { mode?: 'create-only' | 'overwrite'; contentType?: string }): Promise<void>; // default create-only
  exists(key: string): Promise<boolean>;
  list(prefix: string, opts?: { cursor?: string; limit?: number }): Promise<{ keys: string[]; cursor?: string }>;
  delete(keys: readonly string[]): Promise<void>; // idempotent
}
function getJson<S extends z.ZodType>(store, key, schema: S): Promise<z.output<S> | null>;
function putJson(store, key, value: unknown, opts?: { mode? }): Promise<void>;
class ObjectExistsError { key }
class InvalidKeyError { key }
class CorruptObjectError { key; reason: 'invalid-json' | 'schema'; issuePath? }
```

Also exported: `MAX_KEY_LENGTH` (512), `MAX_LIST_LIMIT` (1000), `assertValidKey`,
`assertValidPrefix`, and the driver helpers `resolveListLimit`, `checkListArgs`, `pageKeys`.

`src/storage/index.ts`: `createObjectStore(config: Config): ObjectStore`. `memory` returns one shared
instance per module instance; `file` returns a new `FileObjectStore(config.fileStoreDir)`.

## Conventions and invariants

- Key: 1–512 chars, `/`-joined segments each matching `^[A-Za-z0-9_-][A-Za-z0-9._-]*$`. So no
  empty, `.`, `..` or dot-leading segment (`a..b` inside a segment is allowed).
- A list prefix is `''` or a string such that `prefix + 'x'` is a valid key.
- `list` returns ascending code-unit order, default and maximum page 1000; the cursor is the last
  key returned and is present only if more remain.
- Key builders must use one letter case (macOS file stores collide on case), zero-pad numbers that
  must sort, and never make both `a` and `a/b` keys (the file store cannot hold both).
- Create-only put is the only concurrency primitive.
- File store writes go to `.tmp-<uuid>`, fsync, then `link` (create-only) or `rename` (overwrite);
  dot-names are never listed. Creates nothing before the first put.
- Storage errors carry keys and reasons, never bodies.
- `zod` 4.6.7 is the only new runtime dependency allowed in this milestone.

## Commands

```sh
npx -y -p node@24 -c 'pnpm typecheck && pnpm lint && pnpm test && pnpm build'
npx -y -p node@24 -c 'pnpm vitest run tests/unit/storage tests/unit/config.test.ts'
npx -y -p node@24 -c 'pnpm format'
```

Prettier ignores `specs/`.

## Known gaps

- `docs/development.md` still says `zod` is not installed and that `state` and `storage` are empty
  (Iteration 6 updates it).
- The file store needs a filesystem with hard links.
