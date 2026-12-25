# Spec 04 — Storage, service and protocol (milestone 3)

## Purpose

The engine (spec 02) and the players (spec 03) can play a game in memory, but nothing keeps it or
exposes it. This spec delivers storage, the game service and the HTTP API, so that one person can
play a full game against 1 to 5 AI opponents over HTTP, stop the server, start it again and carry
on, without ever receiving information their seat may not see. It serves the developers of the UI
(milestone 4) and of image delivery (milestone 6), and the operator, who needs old games removed.

Reference: `la-podrida-game` (at `/Users/fede/devel/fclabs/la-podrida-game`, commit `7ee9364`),
called "the reference" below. Its frozen specs 05, 06, 07, 08 and 10 describe the code being
ported. Where this spec and the reference differ, this spec wins. Reference behaviour that this
spec does not state is not required, except the store contract (FR-427).

## Scope

### In

- `src/storage`: the object store contract with memory and file drivers.
- `src/state`: storage layout, versioned documents, create-only commits, tip discovery.
- `src/service`: create game, get update, submit move, AI loop, player view, AI names.
- `app/api`: the three routes, seat auth, request validation, error mapping, request logging.
- `src/config`: validated environment configuration.
- Retention: a daily in-process job that deletes old games.
- A `PlayerUpdate` type in `src/domain`, Zod schemas for persisted and exchanged data, and an
  `ENGINE_VERSION` constant.
- Tests, including one that restarts a real server, run in CI.
- Documentation of the API and the new environment variables (`docs/`, `README.md`).

### Out

- Any UI or Spanish interface text (milestones 4 and 5).
- Docker image, `/data` volume wiring and publishing (milestone 6).
- Vercel Blob driver, any database, and any external cron route.
- Statistics, final-score documents and a score engine (scores are part of the game state).
- Human vs human, accounts, lobby, rate limiting, CORS, WebSockets.
- Choosing an AI strategy or difficulty through the API.
- Replaying a saved game from its moves (moves are stored so it can be added later).
- A presets or health endpoint.
- Changes to game rules, engine behaviour or strategy behaviour.

## Actors

| Actor    | Description                               | Permissions                                              |
| -------- | ----------------------------------------- | -------------------------------------------------------- |
| Visitor  | Anyone who can reach the server           | Create a game                                            |
| Player   | Holder of a game's seat token (seat 0)    | Read that seat's view of that game, place its cards      |
| AI seat  | Server-side strategy, seats 1 to N−1      | Sees only its own view and public knowledge; places cards |
| Operator | Runs the server                           | Sets environment variables, reads logs                   |

## Functional Requirements

### Create a game

**FR-401 (Must) Create.** Given a body `{ humanName, aiCount }` with a valid name and count, when
`POST /api/games` is called, then a game with `aiCount + 1` seats is saved and the response is 201
`{ gameId, seatToken, update }`, where `update` is seat 0's `PlayerUpdate` (version 0) and
`update.events` holds all events of version 0.

**FR-402 (Must) Seats.** Given a new game, then seat 0 is the human (`kind: 'human'`, the trimmed
name, `strategy: null`) and every other seat is `kind: 'ai'` with `strategy` equal to
`DEFAULT_STRATEGY` at creation time.

**FR-403 (Must) AI names.** Given a new game, then AI seats have distinct first names from the
reference's 30-name list (`src/service/ai-names.ts`), chosen deterministically from the game's
seed, none equal to the trimmed human name ignoring case.

**FR-404 (Must) AI opening moves.** Given AI seats act before the human, when the game is created,
then those AIs have already placed their cards, and in `update` it is the human's turn
(`view.toAct` = 0).

### Read a game

**FR-405 (Must) Current update.** Given a valid seat token, when `GET /api/games/{id}` is called,
then the response is 200 with the latest `PlayerUpdate` and `events: []`.

**FR-406 (Must) Missed events.** Given `?since=v` with `0 ≤ v ≤` latest version, then `events` holds
the events of versions `v+1` to the latest, in order (`[]` when `v` is the latest).

**FR-407 (Must) Final ranking.** Given a finished game, then `view.phase` is `game-over`,
`legalMoves` is `[]` and `view.finalRanking` lists every seat's `{ seat, score, place }`, equal to
the ranking of the `game-over` event. Before the end, `view.finalRanking` is absent.

### Play a move

**FR-408 (Must) Apply a move.** Given the latest version and a legal `moveId`, when
`POST /api/games/{id}/moves` is called, then the move is applied and the response is 200 with the
new `PlayerUpdate`, whose `events` are those produced by this request.

**FR-409 (Must) AI loop.** Given an accepted move, then before responding the AIs play, in turn
order, until the human is to act or the game is over, including across a battle and the next
round's deal.

**FR-410 (Must) One commit.** Given an accepted move, then exactly one new version is saved, holding
the human's move, every AI move and all resulting events.

**FR-411 (Must) Stale version.** Given a `version` that is not the latest and no matching retry
(FR-412), then nothing is saved and the response is 409 `version_conflict` with `update` = the
latest `PlayerUpdate`, whose `events` are those after the sent `version` (`[]` if the sent version
is above the latest).

**FR-412 (Must) Idempotent retry.** Given version `version + 1` was already saved with the same
`clientRequestId`, when the request is sent again, then nothing is saved and the response is 200
with a body equal to the original response.

**FR-413 (Must) Concurrent moves.** Given two requests for the same latest version arrive together,
then exactly one saves a commit. The other gets 200 with the winner's response if its
`clientRequestId` matches, else 409.

**FR-414 (Must) Illegal move.** Given the latest version and a `moveId` that is not in `legalMoves`,
or a finished game, then nothing is saved and the response is 422 `illegal_move`.

**FR-415 (Must) Not your turn.** Given the latest version of a running game in which seat 0 is not
to act, then nothing is saved and the response is 403 `not_your_turn`.

### Requests and errors

**FR-416 (Must) Body checks.** Given a POST, then these are checked in order and the first failure
wins: media type `application/json` (parameters allowed) else 400; raw size ≤ 16,384 bytes else
413 (`Content-Length` is ignored); strict UTF-8 JSON object else 400.

**FR-417 (Must) Field validation.** Given a POST body, then unknown keys are rejected and fields
must be: `humanName` 1–40 characters after trim; `aiCount` integer 1–5; `version` integer
0–99,999,998; `moveId` 1–32 characters; `clientRequestId` 1–128 characters. A failure is 400
`invalid_request` naming the field.

**FR-418 (Must) `since` validation.** Given `?since`, then it must appear once, match
`^(0|[1-9][0-9]{0,7})$` and not exceed the latest version, else 400 `invalid_request` naming
`since`.

**FR-419 (Must) Seat auth.** Given a `GET` or move request, when `Authorization` is missing, is not
`Bearer <1–256 base64url characters>`, or does not match the game's seat token, then the response is
401 `unauthorized`.

**FR-420 (Must) Unknown game.** Given an id that does not match `^[a-z2-7]{26}$` or has no saved
game, then the response is 404 `game_not_found`.

**FR-421 (Must) Unsupported game.** Given a saved game whose engine version differs from
`ENGINE_VERSION`, or whose AI seats name an unregistered strategy, then an authenticated request
gets 410 `game_unsupported` and nothing is saved.

**FR-422 (Must) Check order.** Given a request with several faults, then the first failing check
decides: id format → header syntax → body or `since` syntax → game exists → token → supported →
version → move.

**FR-423 (Must) Error shape.** Given any error, then the body is `{ error: { code, message } }`
(plus `update` on 409) with a fixed message per code, except that the `invalid_request` message is
`Invalid request: <field>` (`<field>` is `body` for a media type or JSON failure, `since`, or the
body key); anything unexpected (corrupt data, storage or
configuration failure) is 500 `internal` with no detail from the failure.

**FR-424 (Must) No caching.** Given any API response, then it is JSON with
`Cache-Control: no-store`.

### Persistence

**FR-425 (Must) Survives restart.** Given the file driver, when the server process is killed and
started again on the same directory, then every game whose create or move was answered with 2xx is
at the same version with the same view and legal moves, and can be played to the end.

**FR-426 (Must) Interrupted writes.** Given a process that dies during a save, then the game reads as
either the previous or the new version, never a partial document; a missing or out-of-date head
pointer does not change which version is the latest.

**FR-427 (Must) Store contract.** Given the memory and file drivers, then both behave identically
for create-only put, overwrite put, get, exists, sorted paginated list, idempotent delete and key
validation, as in the reference's frozen spec 05.

### Retention

**FR-429 (Must) Delete old games.** Given games created on a UTC date strictly earlier than the date
of `now − RETENTION_DAYS` days, when the cleanup runs, then all their keys are deleted, finished or
not, and newer games are untouched.

**FR-430 (Must) Resumable run.** Given a run that failed partway, when it runs again, then the
remaining expired games are deleted. A run has no cap on games, a game's creation-date marker is
deleted after its other keys, and only keys of expired games are deleted.

**FR-431 (Must) Schedule.** Given a production server (`NODE_ENV=production`), then the cleanup
runs inside the server process once at startup and then daily at 03:00 server local time, with no
external caller. It is started by the root `instrumentation.ts` `register()` hook (Node.js runtime
only), which logs one line saying it is scheduled, whatever `LOG_LEVEL` is. A failed run is logged,
does not stop the server and does not stop later runs.

### Operation

**FR-432 (Must) Configuration.** Given the environment variables in Data & Interfaces, then they are
validated on first use; an invalid value makes API requests answer 500 and logs an error naming the
variable without its value.

**FR-433 (Must) Request log.** Given an API request, then one JSON line is logged with these fields,
`null` when not stated:

- `route`, `status`, `durationMs`: always.
- `gameId`: the path id when it has the id format, or the new id on create.
- `seat`: 0 when the response carries a `PlayerUpdate`.
- `fromVersion`: the sent `version` (move) or `since` (GET), when valid.
- `toVersion`: the response's `update` version, when there is one.
- `aiMoves`: the number of AI `card-placed` events in the response's update, when there is one.
- `errorCode`: on an error response.

A 500 also logs one error line with `route`, `gameId`, `errorName`, `errorMessage` (≤ 500
characters) and `stack`.

**FR-434 (Must) Restart test in CI.** Given a pull request, then CI runs a test that starts the built
server on an empty file store, plays part of a game over HTTP, kills the process, starts it again
and finishes the game, and `CI gate` fails if that test fails. It has its own script,
`pnpm test:restart`, runs after `pnpm build`, is not part of `pnpm test`, and its CI job is in
`CI gate`'s `needs` (or it is a step of a job that is).

## Business Rules

**BR-401 No leaks.** No response body contains the seed, a token hash, the recorded moves, the AI
history document, an undealt card, or a card that another seat holds or has placed and not yet had
revealed. Rationale: hidden information is the game. Exceptions: cards in `pile-revealed` events;
a card revealed in an earlier round may be dealt again.

**BR-402 Token handling.** The seat token appears only in the create response; only its SHA-256 hash
is stored. Rationale: a copy of the data directory must not grant seats. Exceptions: none.

**BR-403 Secrets from the OS.** Game id (128 random bits, 26 base32 characters), seed (≥ 256 bits)
and seat token (≥ 256 bits) come from a cryptographically secure source. Rationale: a guessable seed
reveals every hand. Exceptions: tests inject the source.

**BR-404 AI knows what a player could.** An AI decides from its own view, its legal moves, the
public history of revealed piles of all past rounds, the battle rules, and the random stream
`deriveRng(seed, 'ai', seat, round, placements made this round)`. Rationale: fairness; the AI
stream never changes the deal. Exceptions: none.

**BR-405 Commits are immutable.** A saved version is never rewritten; create-only writes are the only
ordering guard. Rationale: one winner per version without locks. Exceptions: the head pointer is a
hint and is overwritten; retention deletes whole games.

**BR-406 Game is fixed at creation.** Seats, names, strategies and seed come from the saved game, not
from current defaults. Rationale: a new default never changes a game in progress. Exceptions: none.

**BR-407 Logs hold no secrets.** No log line contains a token, `Authorization` header, hash, seed,
hand or request or response body. Rationale: logs are less protected than the store. Exceptions:
the game id.

**BR-408 Layer boundaries hold.** The existing lint boundaries (spec 01) pass unchanged in rule:
`engine` and `players` stay pure, only `state` and `storage` do I/O on game data, nothing imports
`service` from within `src`. Rationale: the architecture of plan §2. Exceptions: `app/api/**` is
unrestricted.

## Non-Functional Requirements

- **NFR-401 Latency.** In the FR-434 test, which plays with `aiCount: 5` on the file store under
  `next start`, the 95th percentile of all move requests is ≤ 500 ms and none exceeds 2,000 ms.
- **NFR-402 Size.** No commit document exceeds 64 KiB in any game at any player count.
- **NFR-404 Dependencies.** The only new runtime dependency is `zod`, pinned to the reference's
  version.

## Data & Interfaces

### HTTP

| Method and path                  | Auth   | Request                                 | Success                                 |
| -------------------------------- | ------ | --------------------------------------- | --------------------------------------- |
| `POST /api/games`                | —      | `{ humanName, aiCount }`                | 201 `{ gameId, seatToken, update }`     |
| `GET /api/games/{id}[?since=v]`  | Bearer | —                                       | 200 `PlayerUpdate`                      |
| `POST /api/games/{id}/moves`     | Bearer | `{ version, moveId, clientRequestId }`  | 200 `PlayerUpdate`                      |

```ts
interface PlayerUpdate {
  version: number;
  events: GameEvent[];                                   // per spec 02
  view: TableView & { finalRanking?: RankingEntry[] };   // TableView per spec 02, seat 0
  legalMoves: LegalMove[];                               // per spec 02
}
```

Codes: `invalid_request` 400 · `unauthorized` 401 · `not_your_turn` 403 · `game_not_found` 404 ·
`version_conflict` 409 · `game_unsupported` 410 · `payload_too_large` 413 · `illegal_move` 422 ·
`internal` 500.

### Stored documents

Keys, as in the reference:

```
games/{gameId}/meta.json               create-only
games/{gameId}/commits/{version:08d}.json   create-only
games/{gameId}/head.json               hint, overwritten
index/created/{yyyy-mm-dd}/{gameId}    empty marker, written first
```

- `meta`: `schemaVersion: 1`, `gameId`, `engineVersion`, `createdAt`, `seats` (`SeatInfo[]`),
  `seatTokenHashes` (by seat, `null` for AI).
- `commit`: `schemaVersion: 1`, `version`, `at`, `clientRequestId` (`null` for version 0), `moves`
  (`{ seat, moveId }[]`, those applied in this version), `events`, `state` (`GameState`),
  `history` (`RevealedPile[]`, all past rounds).

### Environment variables

| Variable          | Values                        | Default  |
| ----------------- | ----------------------------- | -------- |
| `STORAGE_DRIVER`  | `memory`, `file`              | `file`   |
| `FILE_STORE_DIR`  | a directory path              | `.data/` |
| `LOG_LEVEL`       | `debug`, `info`, `warn`, `error` | `info` |
| `RETENTION_DAYS`  | integer 1–3650                | `365`    |

The request line is logged at `debug` and `info`; error lines always are. An empty value counts as
unset.

## Verification Criteria

### Create

- VC-401 (FR-401): for each `aiCount` 1–5, create → 201, version 0, `aiCount + 1` seats, 3 cards
  per player in round 1.
- VC-402 (FR-402, BR-406): create with `humanName: "  Ana  "` → seat 0 is `Ana`/human/`null`; all
  others are AI with `heuristic-v1`. A saved game whose AI seats name `random-v1` is played on by
  `random-v1`.
- VC-403 (FR-403): 100 injected seeds with 5 AIs and `humanName` = `"mateo"` → names distinct, from
  the list, never `Mateo`; the same seed gives the same names.
- VC-404 (FR-404): every created game → `view.toAct` is 0 and `pileCounts` shows the placements of
  the AIs between the dealer and seat 0, all reported in `card-placed` events.

### Read

- VC-405 (FR-405): GET after two moves → latest version, `events: []`.
- VC-406 (FR-406): for every `v` from 0 to latest, `since=v` returns the concatenation of the events
  of versions `v+1…latest`.
- VC-407 (FR-407): finished game → `game-over`, `legalMoves: []`, `finalRanking` equal to the
  `game-over` event's; an unfinished game has no `finalRanking` key.

### Moves

- VC-408 (FR-408, FR-409, FR-410): at every player count, play a whole game taking the first legal
  move → each response has `toAct` 0 or `game-over`, one new commit per request, version +1.
- VC-409 (FR-409): the move that ends a round → `events` holds `pile-revealed` for every pile,
  `round-completed` and `round-started`, in that order.
- VC-410 (FR-411): move with an old version and a new `clientRequestId` → 409 with the latest
  update and the events since the sent version; commit count unchanged. A version above the latest
  → 409 with `events: []`.
- VC-411 (FR-412): the same move sent twice, and again after later moves → 200 bodies equal to the
  first; one commit for it.
- VC-412 (FR-413, BR-405): 10 concurrent requests for one version with distinct ids → one 200, nine
  409, one commit; 10 with the same id → ten equal 200 bodies, one commit.
- VC-413 (FR-414): an unknown `moveId`, a move to a full pile, and any move after game over → 422,
  no commit.
- VC-414 (FR-415): a saved game in which an AI is to act → 403, no commit.

### Requests and errors

- VC-415 (FR-416): `text/plain` → 400; a 16,385-byte body → 413 even with a small
  `Content-Length`; 16,384 bytes is not 413; invalid UTF-8, `[]` and `"x"` → 400.
- VC-416 (FR-417): each field at its bounds is accepted and just outside is 400 naming it;
  `aiCount` 0, 6 and 1.5 → 400; an extra key `seed` → 400 naming `seed`.
- VC-417 (FR-418): `since` of `-1`, `01`, `a`, twice, or latest + 1 → 400 `since`.
- VC-418 (FR-419): no header, `Basic`, a 257-character token and another game's token → 401.
- VC-419 (FR-420): `ABC` and a well-formed unused id → 404.
- VC-420 (FR-421): a game saved with another engine version, and one naming strategy `gone-v1` →
  410, no commit.
- VC-421 (FR-422): bad id + no auth → 404; good id + no auth + bad body → 401; wrong token + bad
  body → 400; stale version + illegal move → 409.
- VC-422 (FR-423): a corrupted commit file and an unwritable store → 500 `internal` with the fixed
  message and nothing from the failure.
- VC-423 (FR-424): every response in the API tests, success and error, has
  `Cache-Control: no-store`.

### Persistence and retention

- VC-424 (FR-425, FR-434): the restart test kills the server with `SIGKILL` mid-round, restarts it,
  gets an identical GET response and finishes the game.
- VC-425 (FR-426): head pointer deleted, set behind and set ahead → same latest version; a leftover
  temporary file is ignored; a create interrupted before commit 0 reads as 404.
- VC-426 (FR-427): one contract test suite passes on both drivers, including 20 concurrent
  create-only puts with exactly one success and rejection of keys containing `..`.
- VC-428 (FR-429): with a fixed clock and 30 days, games dated 31 days ago are deleted and games
  dated 30 days ago and today remain.
- VC-429 (FR-430): a store that fails mid-run → the unfinished game keeps its marker and a later run
  deletes all expired games; 600 expired games are all deleted by one run.
- VC-430 (FR-431): with a fake clock, the job runs at start, at the next 03:00 and at the following
  03:00, after both a successful and a failed run; it does not start outside production. The restart
  test sees the "scheduled" line from `next start`.

### Operation and rules

- VC-431 (FR-432): `RETENTION_DAYS=0` or `STORAGE_DRIVER=blob` → 500 and an error naming the
  variable, not the value; empty values use defaults.
- VC-432 (FR-433): a successful move logs one line with all fields; a 500 logs that line and one
  error line; `LOG_LEVEL=error` logs only the error line.
- VC-433 (BR-401): over whole games at every player count, every response is checked against the
  stored state: cards appear only in the player's own hand, piles and legal moves or in
  `pile-revealed` events of completed rounds; no `seed`, `seatTokenHashes`, `moves` or `history`
  key appears.
- VC-434 (BR-402): after creating and playing, no stored byte and no later response contains the
  seat token.
- VC-435 (BR-403): 1,000 games created with the default source have distinct ids, seeds and tokens
  of the stated formats.
- VC-436 (BR-404): for each AI decision in a multi-round game, the history equals every pile
  revealed in earlier rounds and the choice equals the strategy called with exactly the listed
  inputs.
- VC-437 (BR-407): captured logs of a full test run contain no seat token, seed or token hash.
- VC-438 (BR-408): `pnpm lint` and `pnpm typecheck` pass with the boundary rule unchanged.
- VC-439 (NFR-401, NFR-402): the restart test fails if move latency exceeds NFR-401; whole games at
  2–6 seats save no commit over 64 KiB.

## Open Questions

None.

## Assumptions

- One server process serves a data directory. Create-only writes keep versions consistent even if
  two do, but that is not tested.
- The operator puts TLS in front of the server; seat tokens travel in clear text otherwise.
- The client stores `gameId` and `seatToken`; a lost token cannot be recovered.
- `ENGINE_VERSION` starts at 1 and is raised by hand when a change alters what a saved game means.
