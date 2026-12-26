# Decisions

## D-001: Key rule rejects `..` as a segment, not as a substring (Iteration 1)

- Context: VC-426 asks for rejection of "keys containing `..`"; FR-427 requires the key validation of
  the reference's frozen spec 05.
- Decision: the reference rule. A segment may not be `.`, `..` or start with a dot; `a..b` is valid.
- Rejected: rejecting any key with the substring `..`, which would differ from the reference
  contract without closing any path traversal.
- Consequences: traversal (`../x`, `a/..`, `a/../b`) is rejected before any I/O.

## D-002: Port the store contract whole, including the shared memory store (Iteration 1)

- Context: the plan says to port where it fits, and only the store contract beyond the spec.
- Decision: keep the reference's paging limits, cursor rules, `putJson`/`getJson` behaviour, and a
  single shared `MemoryObjectStore` from `createObjectStore`.
- Rejected: a new memory store per factory call, which would lose games between calls.
- Consequences: "shared" means per module instance. If Next.js loads `src/storage` more than once
  (routes, instrumentation), memory data is not shared between those copies; not verified.

## D-003: Contract suite lives under `tests/unit/storage/` (Iteration 1)

- Context: the reference uses `tests/contract/`; the plan puts tests under `tests/unit/<area>/`.
- Decision: `object-store.contract.ts` there, called from each driver's test file.
- Rejected: a separate folder that would need a Vitest config change.
- Consequences: `pnpm test` runs both drivers.

## D-004: No retried-write detection in the state manager (Iteration 2)

- Context: the reference accepts a create-only conflict as success when the stored bytes equal the
  ones being written, to absorb retries inside the Vercel Blob SDK.
- Decision: any existing commit is `CommitConflictError`; an existing `meta.json` or commit 0 is
  `GameExistsError`. Only the empty index marker may already exist.
- Rejected: porting the byte comparison. There is no Blob driver, and two requests that compute the
  same commit (same `clientRequestId` and timestamp) would both "win".
- Consequences: the service handles a retried or concurrent move by catching the conflict and
  reading the stored commit.

## D-005: Fixed key order comes from the Zod parse (Iteration 2)

- Context: commits are serialised with a fixed key order.
- Decision: write the parsed document; Zod rebuilds every object, nested ones too, in schema order.
- Rejected: the reference's hand-written serialiser, which orders only the top-level keys.
- Consequences: reordering schema fields changes the stored bytes. A test pins the order.

## D-006: Simpler tip discovery (Iteration 2)

- Context: `head.json` may be missing, stale or ahead.
- Decision: start at the hint if that commit exists, else at the highest listed commit, then probe
  forward with `exists` and read that one commit.
- Rejected: the reference's probing from each listed version and its parallel read-ahead, which
  serve Blob latency and gaps from partial deletes.
- Consequences: a gap made by hand below the hint goes unnoticed.

## D-007: The commit is parsed early but its failure is reported last (Iteration 3)

- Context: FR-422 orders exists, token, supported, version. A game exists only with commit 0
  (FR-426, VC-425), but `loadMeta` succeeds without it, and `loadLatest` parses the tip, which
  another engine version may have written in another shape (FR-421 wants 410).
- Decision: in the service, `loadMeta`, then `loadLatest`. `GameNotFoundError` from either is 404
  at once; a `CorruptObjectError` from the tip is held until the token and support checks, which
  read `meta.json` only, have passed. Argument bounds (`since` syntax too) are checked before any
  read; `since` above the latest is a version check, after support.
- Rejected: a new existence method on `GameStateManager` (outside this iteration, and not needed);
  checking the token on `meta.json` alone before the tip (a half-created game would answer 401).
- Consequences: `meta.json` must stay readable across engine versions for a game to get 410 rather
  than 500. A supported game with a corrupt tip is 500 for its player and 401 otherwise.

## D-008: The AI loop and seat 0 are the service's, without player objects (Iteration 3)

- Context: the reference drives `Player` objects with a move limit and picks the seat from the token.
- Decision: call `getStrategy(...).choose` directly for seats of kind `ai`, using the strategy in
  the stored state; no move limit (a game has a fixed number of placements). The token is compared
  with seat 0's hash only.
- Rejected: `createAiPlayer`/`createHumanPlayer` and a multi-seat token search, which serve cases
  this milestone excludes. The supported check reads `meta.seats`; both lists are written together.
- Consequences: human vs human would need `HUMAN_SEAT` replaced by the authenticated seat.

## D-009: State "not found" errors are not mapped by the HTTP layer (Iteration 4)

- Context: the reference answers 404 to the state layer's `GameNotFoundError` and
  `CommitNotFoundError`. FR-423 makes corrupt data a 500.
- Decision: `toErrorResponse` knows only the service errors and its own `RequestError`. The service
  already turns a missing game into `GameNotFound`.
- Rejected: porting the two cases; a missing commit below the tip is corrupt data.
- Consequences: a game deleted by retention in the middle of a `since` read or a retry would answer
  500 once. Only games older than the retention period are exposed to that.

## D-010: `fromVersion` is logged when the field itself is valid (Iteration 4)

- Context: FR-433 logs the sent `version` or `since` "when valid".
- Decision: a move's `version` is logged if it passes its own schema, even if another field fails. A
  `since` above the latest version is invalid (FR-418), so it is logged as `null`.
- Rejected: the reference's logging of `version` only after the whole body parsed.
- Consequences: `submitMoveHandler` checks `version` once on its own before parsing the body.

## D-011: The cleanup is only what the schedule needs (Iteration 5)

- Context: the reference serves the same code to a cron route, with a batch cap, a list-round limit,
  result counts, a success log line and a configurable page size.
- Decision: `runCleanup` returns nothing and logs nothing on success; no cap, no round limit; pages
  follow the list cursor, so a walk always ends. The scheduler starts the next timer when a run
  ends, the startup run included.
- Rejected: porting the cron-route parts; the spec states none of them.
- Consequences: an operator sees only failures. Tests force small pages by wrapping the store.

## D-012: Retention on the memory driver is left ineffective (Iteration 5)

- Context: under `next start`, `instrumentation.ts` and the routes load separate copies of
  `src/storage`, so each has its own shared `MemoryObjectStore` (the open point of D-002). A game
  created over HTTP was not visible to a probe in the scheduler.
- Decision: leave it. The fix belongs in `src/storage/index.ts`, outside this iteration.
- Rejected: keeping the store on `globalThis` without it being in scope.
- Consequences: a memory-driver server never deletes games while it runs (they are lost on restart).
  The file driver, the default, is not affected.

## D-013: The memory objects are shared on `globalThis` (Iteration 5, supersedes D-012)

- Context: D-012 left retention ineffective on the memory driver; the user decided it must be fixed.
- Decision: `createObjectStore` keeps the memory driver's `Map` on `globalThis` under a
  `Symbol.for` key. Each copy of `src/storage` still has its own `MemoryObjectStore` over it.
- Rejected: keeping the store instance on `globalThis`. The startup run creates it first, so the
  routes would get the hook copy's `ObjectExistsError`, which their `instanceof` checks miss: a
  version conflict would become a 500.
- Consequences: routes and retention see the same games under `next start`. D-002's "shared per
  module instance" no longer holds for the data.

## D-014: `no-store` covers the three operations only (Iteration 5)

- Context: Next.js itself answers methods a route does not export (405) and `OPTIONS`, without JSON
  or `Cache-Control: no-store`.
- Decision (the user's): FR-424 covers only the three operations. No code change.
- Rejected: exporting handlers for the other methods.
- Consequences: it is a known limit, to be stated in the documentation.

## D-015: What the restart test measures and how it runs the server (Iteration 6)

- Context: NFR-401 bounds "all move requests" of the restart test; the test runner sets
  `NODE_ENV=test`, and `next start` may spawn a child.
- Decision: one `aiCount: 5` game, all 33 of its move requests, timed from send to whole response;
  p95 is the nearest rank (the 32nd of 33). The server is `node <next bin> start` in its own process
  group, with `NODE_ENV=production` and every storage, retention and log variable set explicitly.
- Rejected: several games for more samples (not asked for); spawning through `pnpm start`, which
  adds a process that hides the server's exit.
- Consequences: with 33 samples only one slow request can exceed the p95 limit. The test needs POSIX
  process groups.
