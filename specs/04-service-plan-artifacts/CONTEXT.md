# Context: milestone 3 (storage, service and protocol)

State after Iteration 2. Branch `fedecasta-ai/write-milestone-3-spec`. The plan's working rules name
`fedecasta-ai/huchen`, which is out of date: stay on the current branch, never push.

## Current state

- Engine (`src/engine`) and players (`src/players`) exist from earlier milestones.
- Configuration and the memory and file object stores exist.
- Domain Zod schemas, stored-document schemas and `GameStateManager` exist. Nothing outside tests
  calls the manager or the configuration yet.
- `src/service` and `app/api` are still empty or absent.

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
| `src/domain/schemas.ts` | Strict Zod schemas of domain data, compile-checked against the types |
| `src/domain/types.ts` | Domain types, now with `PlayerUpdate` |
| `src/domain/rules.ts` | Rule tables, now with `ENGINE_VERSION` (1) |
| `src/state/keys.ts` | Key builders, id pattern |
| `src/state/schemas.ts` | `GameMetaSchema`, `CommitSchema`, `HeadSchema` and their types |
| `src/state/errors.ts` | Typed state errors |
| `src/state/game-state-manager.ts` | `GameStateManager` |
| `tests/unit/state/fixtures.ts` | `meta()`, `initialBody()`, `nextBody()` from real engine games |
| `tests/unit/state/{keys,schemas,game-state-manager}.test.ts` | State tests, manager on both drivers |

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

`src/domain/schemas.ts`: `CardSchema`, `SuitSchema`, `SeatInfoSchema`, `LegalMoveSchema`,
`RankingEntrySchema`, `GameStateSchema`, `GameEventSchema`, `RevealedPileSchema`. There is no
`PlayerUpdate` or `TableView` schema yet.

```ts
interface PlayerUpdate { // src/domain/types.ts
  version: number;
  events: GameEvent[];
  view: TableView & { finalRanking?: RankingEntry[] };
  legalMoves: LegalMove[];
}
```

`src/state/schemas.ts`

```ts
interface GameMeta {
  schemaVersion: 1; gameId: string; engineVersion: number; createdAt: string; // toISOString form
  seats: SeatInfo[]; seatTokenHashes: (string | null)[]; // by seat: 64 hex iff human
}
interface Commit {
  schemaVersion: 1; version: number; at: string;
  clientRequestId: string | null; // 1-128 chars; null exactly at version 0
  moves: { seat: number; moveId: string }[];
  events: GameEvent[]; state: GameState; history: RevealedPile[];
}
type CommitBody = Omit<Commit, 'schemaVersion'>;
```

`src/state/game-state-manager.ts`

```ts
new GameStateManager(store: ObjectStore)
create(meta: GameMeta, initial: CommitBody): Promise<Commit> // GameExistsError, InvalidCommitError
loadMeta(gameId): Promise<GameMeta>                // GameNotFoundError
loadLatest(gameId): Promise<Commit>                // GameNotFoundError
load(gameId, version): Promise<Commit>             // GameNotFoundError, CommitNotFoundError
commit(gameId, next: CommitBody): Promise<Commit>  // CommitConflictError, InvalidCommitError
```

All methods also raise `InvalidGameIdError`; reads raise the storage `CorruptObjectError`.
Errors are in `src/state/errors.ts`: `gameId` on all but `InvalidCommitError` (`reason`), `version`
on the two commit errors. `commit` checks neither that the game exists nor that the version is
latest + 1; the caller loads first.

`src/state/keys.ts`: `GAME_ID_PATTERN`, `MAX_COMMIT_VERSION`, `INDEX_CREATED_PREFIX`,
`assertValidGameId`, `gameKeyPrefix`, `metaKey`, `commitsPrefix`, `commitKey`, `parseCommitKey`,
`headKey`, `indexCreatedKey(date, gameId)`.

## Conventions and invariants

- A game exists iff `meta.json` and commit 0 exist. Creation writes marker, meta, commit 0, head.
- Commits are create-only; a second write of a version conflicts even if the bytes are identical.
- `head.json` is a best-effort hint: its write errors are swallowed and reads never repair it.
- Stored bytes are `JSON.stringify` of the Zod-parsed document, so key order is the schema's.
- Layer rule: `state` imports only `storage`, `domain` and packages.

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
