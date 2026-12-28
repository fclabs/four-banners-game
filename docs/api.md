# HTTP API

The server lets one person play [Four Banners](four-banners-rules.md) against 1 to 5 AI opponents.
It saves every game, so play can stop and resume later, also across server restarts. To run it, see
[running the server](development.md#running-the-server).

| Method and path                 | Auth       | Request body                           | Success                             |
| ------------------------------- | ---------- | -------------------------------------- | ----------------------------------- |
| `POST /api/games`               | none       | `{ humanName, aiCount, length? }`      | 201 `{ gameId, seatToken, update }` |
| `GET /api/games/{id}[?since=v]` | seat token | none                                   | 200 `PlayerUpdate`                  |
| `POST /api/games/{id}/moves`    | seat token | `{ version, moveId, clientRequestId }` | 200 `PlayerUpdate`                  |

Responses of these three operations are JSON with `Cache-Control: no-store`.

## A first game

With a server on port 3000, create a game against two opponents:

```sh
BASE=http://localhost:3000/api/games
curl -i -H 'content-type: application/json' -d '{"humanName":"Ana","aiCount":2}' "$BASE"
```

Keep `gameId` and `seatToken` from the response, and pick the `id` of one entry of
`update.legalMoves`:

```sh
ID='<gameId>'
TOKEN='<seatToken>'
MOVE='<a legalMoves id, such as place:JD:1>'
```

Read the game, without events, or with the events of the versions after 0 (none until you move):

```sh
curl -H "authorization: Bearer $TOKEN" "$BASE/$ID"
curl -H "authorization: Bearer $TOKEN" "$BASE/$ID?since=0"
```

Place the card. `version` is the version you are moving from, 0 for a new game:

```sh
curl -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d "{\"version\":0,\"moveId\":\"$MOVE\",\"clientRequestId\":\"first-move\"}" "$BASE/$ID/moves"
```

The answer is the game at version 1, after your card and the opponents' replies. Send the same
command again and you get the same answer without a second card being placed. Change
`clientRequestId` and send it once more, and you get 409 `version_conflict`, because version 0 is no
longer the latest.

## Routes

### Create a game: `POST /api/games`

| Field       | Value                                     |
| ----------- | ----------------------------------------- |
| `humanName` | String, 1 to 40 characters after trimming |
| `aiCount`   | Integer, 1 to 5: how many opponents       |
| `length`    | Optional, `full` (default) or `short`     |

Name length is the JavaScript string length, so most emoji count as two.

You are seat 0; the opponents are seats 1 to `aiCount`. They get distinct first names, never yours
(ignoring case), and play the default [strategy](players.md). Any opponent that acts before you has
already placed its card when the response arrives, so it is your turn.

The response has `gameId` (26 characters of `a-z2-7`), `seatToken` and `update`, whose `events` are
everything that happened so far, starting with `game-started`.

**The seat token is shown only here.** The server stores its hash, so a lost token cannot be
recovered and that game cannot be played again.

### Read a game: `GET /api/games/{id}`

Without `since`, the response is the latest state with `events: []`. With `?since=v`, `events` holds
what happened in versions `v+1` to the latest, in order: use it to catch up from the last version
you showed. `since` must appear once, be a whole number without sign or leading zeros, and not
exceed the latest version.

### Play a move: `POST /api/games/{id}/moves`

| Field             | Value                                                                 |
| ----------------- | --------------------------------------------------------------------- |
| `version`         | Integer, 0 to 99999998: the latest version you have seen              |
| `moveId`          | String of 1 to 32 characters: the `id` of one of `legalMoves`         |
| `clientRequestId` | String of 1 to 128 characters that you choose, new for every new move |

The server applies your card and then plays the opponents until it is your turn again or the game is
over, including a battle and the next deal when your card ends a round. All of that is one new
version, `version + 1`, and `events` lists it in order.

### Request bodies

A body must have the media type `application/json` (parameters such as `charset` are allowed), be at
most 16,384 bytes and be a UTF-8 JSON object with exactly the fields above. Unknown fields are
rejected.

## `PlayerUpdate`

```ts
interface PlayerUpdate {
  version: number;
  events: GameEvent[];
  view: TableView & { finalRanking?: { seat: number; score: number; place: number }[] };
  legalMoves: { id: string; card: string; pile: number }[];
}
```

- `version` starts at 0 and grows by 1 with each accepted move.
- `events`: see [engine events](engine.md#events). No event names a hidden card; cards appear only
  in `pile-revealed`.
- `view`: the table as your seat sees it, see [engine views](engine.md#views). It has your hand and
  your piles, but only card counts for the others. When your move ends a round, the view already
  shows the next one; what was revealed is in `events`.
- `view.finalRanking` exists only when `view.phase` is `game-over`. `legalMoves` is then `[]`.

No response contains the seed, another seat's unrevealed cards, an undealt card or a token hash.

## Authentication

`GET` and move requests need `Authorization: Bearer <seatToken>`. A token opens its own game only.
Tokens travel in clear text unless there is TLS in front of the server.

## Errors

Every error from the three operations has this shape; `update` is present only on 409:

```json
{ "error": { "code": "unauthorized", "message": "Missing or invalid seat token" } }
```

| Status | `code`              | Meaning                                                              |
| ------ | ------------------- | -------------------------------------------------------------------- |
| 400    | `invalid_request`   | The message ends in the faulty part: a field name, `since` or `body` |
| 401    | `unauthorized`      | The token is missing, malformed or not this game's                   |
| 403    | `not_your_turn`     | An opponent is to act; games created by this API always wait for you |
| 404    | `game_not_found`    | The id is malformed or there is no such game                         |
| 409    | `version_conflict`  | `version` is not the latest; `update` has the current state          |
| 410    | `game_unsupported`  | The game was saved by an engine or strategy this server lacks        |
| 413    | `payload_too_large` | The body is over 16,384 bytes                                        |
| 422    | `illegal_move`      | `moveId` is not in `legalMoves`, or the game is over                 |
| 500    | `internal`          | Bad configuration, storage failure or damaged data; see the log      |

A request with several faults reports the first of: id format, `Authorization` syntax, body or
`since` syntax, the game existing, the token, the game being supported, the version, the move. So a
move that is both stale and illegal is a 409.

## Retries and conflicts

**If you do not know whether a move arrived** (a timeout, a dropped connection), send the same
request again with the same `clientRequestId`. If it had been saved, you get the original response,
even after later moves; if not, it is applied now.

The server recognises a retry by `version` and `clientRequestId` alone; it does not compare
`moveId`. Reusing an id with the same version and another card returns the earlier result and places
nothing, so take a new id for every new move.

**On 409**, your move was not saved. `update` holds the current state, and its `events` are those
after the `version` you sent (none if you sent a version above the latest). Show them and let the
player choose again from the new `legalMoves`.

When several moves for one version arrive together, exactly one is saved. The others get 409, or the
winner's response if they carry its `clientRequestId`.

## How games are stored

With the default `file` driver, everything is under `FILE_STORE_DIR` (`.data/`):

```text
games/{gameId}/meta.json               seats, token hashes, engine version, creation time
games/{gameId}/commits/{version}.json  one file per version, 8 digits
games/{gameId}/head.json               a hint naming the latest version
index/created/{yyyy-mm-dd}/{gameId}    empty marker, by UTC creation date
```

- **Each version is written once and never changed.** A commit holds the whole game state, the
  revealed piles of past rounds, the moves applied and their events, in at most 64 KiB. Loading a
  game needs only its latest commit.
- **Creating a file only if it does not exist is the one ordering guard.** Two requests for the same
  version cannot both write it, so no locks are needed.
- **A crash never leaves half a file.** Files are written under a temporary name and then linked into
  place, so a game reads as the previous or the new version. Anything answered with 2xx survives
  the server process being killed. `head.json` may be missing or out of date: the commits decide.
  Do not delete commit files by hand.
- **A game keeps what it was created with**: seats, names, strategies and seed. A new default
  strategy does not change games in progress.
- **The data directory holds secrets.** It does not hold seat tokens, so a copy of it does not let
  anyone play a game through the server, but it holds every seed and hand. Protect it.

The `memory` driver keeps games in the server process and loses them when it stops.

The moves are stored so that replaying a game can be added; nothing replays them today.

## Retention

A production server (`pnpm start`) deletes old games itself, once at startup and then daily at 03:00
server local time. The development server does not.

A game is deleted when its **creation** date (UTC) is strictly earlier than the date
`RETENTION_DAYS` days ago, finished or not. A game still being played is deleted too once it is that
old. Its requests then answer 404.

At startup the server logs `{"route":"cron/cleanup","message":"cleanup scheduled"}`. A successful
run logs nothing; a failed one logs an error line, the server keeps running, and the next run
deletes what was left.

Deletion does not wait for requests in progress. A request for a game at the moment it expires can
answer 500 once, and a move saved during its deletion can leave a stray commit file that reads as
404 and is never removed. Empty folders are also left behind.

## Limits

- Other methods (405) and `OPTIONS` are answered by Next.js itself, without a JSON body or
  `Cache-Control: no-store`.
- There are no CORS headers, so browser pages from another origin cannot call the API.
- There is no rate limiting: anyone who can reach the server can create games.
- There is one human per game, and no way to choose the opponents' strategy.
