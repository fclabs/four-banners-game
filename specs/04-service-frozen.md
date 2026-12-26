# Frozen: Spec 04 — Storage, service and protocol (milestone 3)

Source: [04-service.md](./04-service.md)
Status: SHIPPED
Frozen: 2026-12-25
PR / commit: https://github.com/fclabs/four-banners-game/pull/5 (merge 2e7b1ed)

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

## What it does
API guide: [docs/api.md](../docs/api.md). Code: `src/{config.ts,storage,state,service}`, `app/api`, `instrumentation.ts`.

- Create saves a game of the human (seat 0, trimmed name) and 1–5 AIs on `DEFAULT_STRATEGY`, with distinct seed-derived first names, and returns after the AIs ahead of the human have placed.
- Read returns seat 0's latest view; `?since=v` adds the events of versions v+1 to latest. `view.finalRanking` exists only at game over.
- A move applies the human's card, plays the AIs (across battles and deals) until the human acts or the game ends, and saves exactly one new version.
- A retry with the same `version` and `clientRequestId` gets the original response (`moveId` is not compared). Any other stale version gets 409 with the latest update; of concurrent moves exactly one wins.
- POST checks run: media type, raw size ≤ 16,384 bytes, strict UTF-8 JSON object, then strict fields: `humanName` 1–40 after trim, `aiCount` 1–5, `version` 0–99,999,998, `moveId` 1–32, `clientRequestId` 1–128. `since` appears once and is at most the latest version.
- Check order: id format → header syntax → body/`since` syntax → game exists → token → supported → version → move.
- A game from another `ENGINE_VERSION`, or with an unregistered strategy, is `game_unsupported`.
- Errors are `{ error: { code, message } }` (plus `update` on 409) with fixed messages; `invalid_request` names the field; anything unexpected is a detail-free `internal`.
- Every API response is JSON with `Cache-Control: no-store`.
- With the file driver a killed server resumes every acknowledged game; an interrupted save leaves the old or new version, and `head.json` never decides which is latest.
- A production server deletes, at startup and daily at 03:00 local, all games created on a UTC date before that of `now − RETENTION_DAYS`.
- Invalid configuration makes requests answer 500 and logs the variable name, never its value.
- Each request logs one JSON line: `route` (pattern, not path), `status`, `durationMs`, `gameId`, `seat`, `fromVersion`, `toVersion`, `aiMoves`, `errorCode`; a 500 adds an error line.
- No response or log carries a seed, token hash or other hidden card; the token appears only in the create response and only its SHA-256 is stored.
- Ids (128 bits), seeds and tokens (≥ 256 bits) come from a secure source.
- An AI decides only from its own view, legal moves, the revealed-pile history, the battle rules and its own derived random stream.
- Seats, names, strategies and seed are fixed at creation.

## Public interfaces / data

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

## Key decisions

- Create-only commits are the only ordering guard: one winner per version without locks; any existing version is a conflict, even with identical bytes.
- A game is fixed at creation: a new default strategy never changes a game in progress.
- Only the token hash is stored: a copy of the data directory grants no seat.
- Moves are saved in every commit so replay can be added later; none exists now.
- The memory store's objects are shared process-wide (`globalThis`): Next.js loads `src/storage` separately for routes and for the cleanup.
- Layer boundaries are unchanged: `engine` and `players` stay pure, only `state` and `storage` do I/O on game data, nothing in `src` imports `service`.

## Known limits (still true at freeze)

- Move latency bound, tested with 5 AIs on the file store: p95 ≤ 500 ms, maximum 2,000 ms. A commit is at most 64 KiB.
- One server per data directory; TLS is the operator's job; a lost token cannot be recovered.
- No rate limiting. A request body is read whole before its size is checked.
- Unsupported methods (405, `OPTIONS`) are answered by Next.js, without JSON or `no-store`.
- Retention counts from creation, so an active game is deleted too. A request during its deletion can answer 500 once, and a move in flight can leave an orphan commit file.
- A future `meta.json` shape that no longer parses gives 500, not 410.
- Keys reject `..` as a whole segment (`a..b` is valid).
- Raise `ENGINE_VERSION` (now 1) by hand when a change alters what a saved game means.

## Deliberately excluded

- UI and Spanish text, Docker image and publishing, database or Blob driver, external cron route.
- Human vs human, accounts, lobby, CORS, WebSockets, statistics, strategy choice through the API, health or presets endpoints.
