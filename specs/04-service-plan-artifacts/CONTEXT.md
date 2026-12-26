# Context: Four Banners after storage, service and protocol

Complete. Branch `fedecasta-ai/write-milestone-3-spec` (not pushed by the implementation).

## Current state

- Engine (`src/engine`) and players (`src/players`): a whole game in memory, `heuristic-v1` default.
- The server stores games (file driver by default, or memory), serves three HTTP routes, and in
  production deletes old games at startup and daily.
- A restart test kills and restarts the built server during a game; CI runs it.
- No UI beyond a page with the name, no Dockerfile or image publishing.
- User documentation: `README.md`, `docs/api.md` (API, storage, retention), `docs/development.md`
  (layout, running, environment, logs, rules for changing saved data, limits), `docs/engine.md`,
  `docs/players.md`.

## File map (storage, service and protocol)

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
| `src/domain/types.ts` | Domain types, including `PlayerUpdate` |
| `src/domain/rules.ts` | Rule tables and `ENGINE_VERSION` (1) |
| `src/state/keys.ts` | Key builders, id pattern |
| `src/state/schemas.ts` | `GameMetaSchema`, `CommitSchema`, `HeadSchema` and their types |
| `src/state/errors.ts` | Typed state errors |
| `src/state/game-state-manager.ts` | `GameStateManager` |
| `tests/unit/state/fixtures.ts` | `meta()`, `initialBody()`, `nextBody()` from real engine games |
| `tests/unit/state/{keys,schemas,game-state-manager}.test.ts` | State tests, manager on both drivers |
| `src/service/game-service.ts` | `GameService` |
| `src/service/ai-loop.ts` | `playTurn`, `runAiLoop`: moves, AI decisions, history |
| `src/service/ai-names.ts` | `AI_NAMES`, `pickAiNames(seed, count, taken)` |
| `src/service/player-view.ts` | `HUMAN_SEAT`, `playerViewFor(state)` |
| `src/service/errors.ts` | The service errors |
| `tests/unit/service/fixtures.ts` | `setup`, `saveGame`, `playOut`, `commitsOf`, `expectNoLeak` (BR-401 check) |
| `tests/unit/service/{create-and-read,moves,checks}.test.ts` | Service tests on the memory store |
| `tests/sim/service.test.ts` | Leak and size sweep over many games |
| `tests/restart/restart.test.ts`, `vitest.restart.config.ts` | `pnpm test:restart` against the built server |
| `.github/workflows/ci.yml` | Jobs `check` (ends with build, restart test) and `sim`; `CI gate` needs both |
| `docs/api.md` | HTTP API, storage and retention, for readers outside the project |
| `app/api/games/route.ts`, `games/[id]/route.ts`, `games/[id]/moves/route.ts` | Routes, `force-dynamic`, each binding a handler to `defaultDeps` |
| `app/api/_lib/handlers.ts` | `createGameHandler`, `getGameHandler`, `submitMoveHandler` |
| `app/api/_lib/{auth,body,schemas}.ts` | Id format and bearer; body reading; request and response schemas, `since` |
| `app/api/_lib/errors.ts` | `toErrorResponse`, the only place with error statuses and messages |
| `app/api/_lib/{log,http}.ts` | `withRequestLog`, `consoleLog`; `jsonResponse` |
| `app/api/_lib/{service-factory,default-deps}.ts` | `getService`; `defaultDeps` |
| `app/api/_lib/cleanup.ts` | `runCleanup`, `runScheduledCleanup`, `CLEANUP_ROUTE` |
| `app/api/_lib/cleanup-scheduler.ts` | `startCleanupScheduler` |
| `instrumentation.ts` | `register()`: starts the scheduler in a production Node.js server |
| `tests/unit/retention/{cleanup,scheduler}.test.ts` | Retention tests; `scheduler` also covers `register` |
| `tests/unit/api/fixtures.ts` | `harness()`: handlers with captured logs; checks headers and schema of every response |
| `tests/unit/api/{requests,logging,routes,leaks}.test.ts` | API tests; `routes` uses the real factory and env |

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

`src/storage/index.ts`: `createObjectStore(config: Config): ObjectStore`. `memory` returns one
instance per module copy, all over one `Map` kept on `globalThis` (D-013); `file` returns a new
`FileObjectStore(config.fileStoreDir)`. `new MemoryObjectStore(objects?)` takes that map.

`src/domain/schemas.ts`: `CardSchema`, `SuitSchema`, `SeatInfoSchema`, `LegalMoveSchema`,
`RankingEntrySchema`, `GameStateSchema`, `GameEventSchema`, `RevealedPileSchema`. The
response schemas for `PlayerUpdate` are in `app/api/_lib/schemas.ts`.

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

`src/service/game-service.ts`

```ts
new GameService({ state: GameStateManager, now?: () => Date, randomBytes?: (n) => Uint8Array })
createGame({ humanName, aiCount }): Promise<{ gameId, seatToken, update: PlayerUpdate }>
getUpdate(gameId, seatToken, since?: number): Promise<PlayerUpdate>
submitMove(gameId, seatToken, { version, moveId, clientRequestId }): Promise<PlayerUpdate>
```

The service does the id-format, field-bound, existence, token, support, `since`, version and move
checks, and trims `humanName`. A caller still owns: header syntax, body reading, types and unknown
keys, `since` string syntax. To keep FR-422 it must check the id format and then the header before
reading the body.

Errors (`src/service/errors.ts`), each with `name` equal to the class name:

| Class | Fields | HTTP code |
|---|---|---|
| `InvalidRequest` | `reason`: `humanName`, `aiCount`, `since`, `version`, `moveId`, `clientRequestId` | `invalid_request` |
| `Unauthorized` | none | `unauthorized` |
| `NotYourTurn` | none | `not_your_turn` |
| `GameNotFound` | `gameId` (at most 64 chars) | `game_not_found` |
| `VersionConflict` | `update: PlayerUpdate` | `version_conflict` |
| `GameUnsupported` | `gameId` | `game_unsupported` |
| `IllegalMove` | none | `illegal_move` |

Anything else (`CorruptObjectError`, store failures) is `internal`.

## HTTP API

| Route | Auth | Request | Success |
|---|---|---|---|
| `POST /api/games` | none | `{ humanName, aiCount }` | 201 `{ gameId, seatToken, update }` |
| `GET /api/games/{id}[?since=v]` | `Bearer <seatToken>` | none | 200 `PlayerUpdate` |
| `POST /api/games/{id}/moves` | `Bearer <seatToken>` | `{ version, moveId, clientRequestId }` | 200 `PlayerUpdate` |

Errors are `{ error: { code, message } }`, plus `update` on 409. Every response is built by
`jsonResponse` (`Cache-Control: no-store`).

```ts
// handlers.ts
interface HandlerDeps { getService: () => GameService; getConfig: () => Config; now: () => number; log: LogSink }
createGameHandler(request, deps)
getGameHandler(request, { params: Promise<{ id }> }, deps)
submitMoveHandler(request, { params: Promise<{ id }> }, deps)
// log.ts
type LogSink = (level: 'info' | 'error', line: Record<string, unknown>) => void;
consoleLog: LogSink // one JSON line: console.log, or console.error for 'error'
// service-factory.ts
getService(): GameService // getConfig -> createObjectStore -> GameStateManager; cached on success only
```

- Request line (level `info`, written at `LOG_LEVEL` `debug`/`info`, or when the config is invalid):
  `route, gameId, seat, fromVersion, toVersion, aiMoves, status, durationMs, errorCode`.
- Error line on a 500, always: `route, gameId, errorName, errorMessage, stack`.
- Handler order: id format, bearer, body or `since`, then the service (which does the rest).
- A bad configuration shows on the first request that reaches the service, as a 500.

`curl` walkthrough: `docs/api.md`.

## Retention

```ts
// cleanup.ts
runCleanup({ store, now: Date, retentionDays }): Promise<void>   // throws store errors
runScheduledCleanup(deps?: { getConfig, getStore, now, log }): Promise<void> // never throws
// cleanup-scheduler.ts
startCleanupScheduler(): void // once per process; runs now, then at each 03:00 local
```

- A game is expired when its marker's UTC day is strictly earlier than that of
  `now - retentionDays` days. The walk over `index/created/` stops at the first unexpired marker.
- Per game: every `games/{id}/` key page by page, then the marker. No cap. No document is read.
- A key under the index that is not a marker is skipped and never deleted.
- The next run is scheduled when the previous one ends, so runs of one process never overlap. The
  timer is unref'd.
- Startup line, written at any `LOG_LEVEL`: `{"route":"cron/cleanup","message":"cleanup scheduled"}`.
- A failed run writes one error line `{ route: 'cron/cleanup', errorName, errorMessage }`
  (message at most 500 characters). A successful run logs nothing. A bad configuration is such a
  failure: the server still starts.
- It runs only when `NEXT_RUNTIME === 'nodejs'` and `NODE_ENV === 'production'` (`next start`; not
  `next dev`). `next start` needs no variable set; it honours `STORAGE_DRIVER`, `FILE_STORE_DIR`,
  `RETENTION_DAYS`, `LOG_LEVEL`.

## Conventions and invariants

- Check order in the service: id format, token present, argument bounds, game exists, token,
  supported, version (`since` above the latest, or stale move), move (D-007).
- The human is seat 0. A saved version always has seat 0 to act or the game over (games made by the
  service).
- An AI decision uses only its view, its legal moves, `history`, `resolveBattle` and
  `deriveRng(seed, 'ai', seat, round, placements.length)`; strategies come from the saved seats.
- A game exists iff `meta.json` and commit 0 exist. Creation writes marker, meta, commit 0, head.
- Commits are create-only; a second write of a version conflicts even if the bytes are identical.
- `head.json` is a best-effort hint: its write errors are swallowed and reads never repair it.
- Stored bytes are `JSON.stringify` of the Zod-parsed document, so key order is the schema's.
- Next.js loads `src/` separately for the routes and `instrumentation.ts`: state that both must see
  goes on `globalThis`, and an instance whose errors are tested with `instanceof` is not shared.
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
npx -y -p node@24 -c 'pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:restart && pnpm test:sim'
npx -y -p node@24 -c 'pnpm vitest run tests/unit/api'
npx -y -p node@24 -c 'pnpm format'
```

`test:restart` needs a fresh `pnpm build` (about 2 s; POSIX process groups). `test:sim` takes about
100 s. `pnpm test` covers `tests/unit` only. Prettier ignores `specs/` and `docs/`. Restart test
output is visible with `--reporter=default` (a minimal reporter may hide the latency line).

## Known gaps

- A `meta.json` that does not parse is `internal`, even if another engine version wrote it (D-007).
- The file store needs a filesystem with hard links.
- `Cache-Control: no-store` and JSON errors cover the three operations only (D-014): unsupported
  methods (405) and `OPTIONS` are answered by Next.js without them.
- A request body is read whole before its size is checked.
- The file store keeps deleted games' empty folders and leftover `.tmp-*` files.
- Retention does not fence requests in flight. A read during deletion can answer 500 once (D-009);
  a move committed after its game was listed can leave a commit file with no marker, which is never
  deleted and reads as 404.
- A hand-made file under `index/created/` whose name is not a valid key, falling at the end of a
  1000-key page, fails the run.
- The restart test's latency limits (p95 500 ms, maximum 2,000 ms) have run only on an Apple
  silicon laptop (p95 about 35 ms); the CI step has not yet run on a hosted runner.
