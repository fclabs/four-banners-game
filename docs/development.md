# Development guide

How to work in this repository. For what is being built, see the
[implementation plan](implementation-plan.md) and the [rules of the game](four-banners-rules.md).

## Set up

You need Node 24 (`.nvmrc`; `package.json` accepts `>=24 <25`) and pnpm 10.15.1 (the
`packageManager` field in `package.json`).

```sh
pnpm install --frozen-lockfile
```

If your default Node is another version, you can run any command on Node 24 without switching:

```sh
npx -y -p node@24 -c 'pnpm install --frozen-lockfile'
```

## Everyday commands

| Command             | What it does                                                    |
| ------------------- | --------------------------------------------------------------- |
| `pnpm dev`          | Development server on <http://localhost:3000>                   |
| `pnpm typecheck`    | `next typegen`, then `tsc --noEmit` in strict mode              |
| `pnpm lint`         | ESLint with zero warnings allowed, then the Prettier check      |
| `pnpm format`       | Rewrite files with Prettier                                     |
| `pnpm test`         | Unit tests (`tests/unit/`) and UI tests (`tests/ui/`)           |
| `pnpm test:sim`     | Simulation tests: `tests/sim/**/*.test.ts` (a few minutes)      |
| `pnpm test:restart` | Restart test: `tests/restart/**/*.test.ts` (after `pnpm build`) |
| `pnpm simulate`     | Play games between strategies ([players](players.md))           |
| `pnpm eval`         | Compare two strategies ([players](players.md))                  |
| `pnpm build`        | Production build                                                |
| `pnpm start`        | Serve the production build (run `pnpm build` first)             |

Before opening a pull request, run what CI runs:

```sh
pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:restart && pnpm test:sim
```

The restart test starts the built server on a temporary data directory, plays part of a game with
five opponents over HTTP, kills the server with `SIGKILL` in the middle of a round, starts it again,
checks that the game reads the same and finishes it. It also fails if the 95th percentile of the
move requests is over 500 ms or any takes over 2 seconds. It needs a system with process groups
(Linux or macOS).

## Running the server

```sh
pnpm build
pnpm start
```

The [HTTP API](api.md) is then on <http://localhost:3000/api/games>. `pnpm start -p <port>` picks
another port. The server listens on all network interfaces unless you add `-H 127.0.0.1`.
`pnpm dev` serves the API too, but never deletes old games.

No variable has to be set. An empty value counts as unset.

| Variable         | Values                           | Default  | Meaning                                                     |
| ---------------- | -------------------------------- | -------- | ----------------------------------------------------------- |
| `STORAGE_DRIVER` | `file`, `memory`                 | `file`   | Where games are kept; `memory` is lost on restart           |
| `FILE_STORE_DIR` | a directory                      | `.data/` | The `file` driver's data, relative to the working directory |
| `LOG_LEVEL`      | `debug`, `info`, `warn`, `error` | `info`   | `warn` and `error` turn off the request lines               |
| `RETENTION_DAYS` | 1 to 3650                        | `365`    | Age at which [games are deleted](api.md#retention)          |

An invalid value does not stop the server from starting. API requests that get as far as a game
answer 500, the cleanup fails, and the log names the variable without showing its value.

### Logs

The server writes one JSON line per API request to standard output, with `route`, `gameId`, `seat`,
`fromVersion` (the `version` or `since` sent), `toVersion`, `aiMoves`, `status`, `durationMs` and
`errorCode`; a field that does not apply is `null`. A 500 adds an error line on standard error with
`errorName`, `errorMessage` and `stack`. Error lines and the line saying that the cleanup is
scheduled are written at every `LOG_LEVEL`. Lines never hold a token, a header, a body, a hand or a
seed. Successful cleanup runs log nothing.

## Docker image

`ghcr.io/fclabs/four-banners-game`, `linux/amd64`. Every push to `main` publishes `latest` and the
full commit SHA; a `vX.Y.Z` tag publishes `X.Y.Z` as well. The workflow
(`.github/workflows/docker.yml`) can also be started by hand, which tags the image with the SHA of
the chosen commit. It does not run the tests itself: they run on the pull request.

```sh
docker run -p 3000:3000 -v four-banners-data:/data ghcr.io/fclabs/four-banners-game
```

The game is then on <http://localhost:3000/four-banners>, and `/` answers 404.

- **The base path is part of the image.** A proxy in front of it must forward `/four-banners` as it
  is, without stripping it. For another path, or the root, build your own image with
  `--build-arg NEXT_PUBLIC_BASE_PATH=/path` (empty for the root).
- **Games live in `/data`.** The server runs as uid 1000, so a host directory mounted there must be
  writable by that user. A named volume needs nothing.
- The variables of [running the server](#running-the-server) apply; the image sets
  `STORAGE_DRIVER=file`, `FILE_STORE_DIR=/data` and `PORT=3000`.

To build and check an image locally (needs Docker, `curl` and `jq`):

```sh
docker build -t four-banners .
scripts/image-smoke.sh four-banners
```

The script expects `linux/amd64`. For a native build on another machine, set
`PLATFORM=linux/arm64`.

## Folder layout

| Path                  | Contents                                                       |
| --------------------- | -------------------------------------------------------------- |
| `app/`                | Next.js App Router pages, `globals.css` (tokens) and `fonts/`  |
| `app/_client/`        | The [user interface](#user-interface)                          |
| `app/api/`            | [HTTP API](api.md): routes; checks, errors and logs in `_lib/` |
| `instrumentation.ts`  | Server startup: schedules the deletion of old games            |
| `src/config.ts`       | Environment variables                                          |
| `src/domain/`         | Cards, rules tables, types and Zod schemas                     |
| `src/engine/`         | Game setup, positioning, battle, views and seeded randomness   |
| `src/players/`        | Player interface and AI strategies                             |
| `src/service/`        | Game service, AI loop, AI names and player view                |
| `src/state/`          | Storage layout and versioned commits of games                  |
| `src/storage/`        | Object store contract, `file` and `memory` drivers             |
| `scripts/`            | Simulator, strategy evaluation and the UI layout fixture       |
| `tests/unit/`         | Unit tests                                                     |
| `tests/ui/`           | UI tests, in jsdom                                             |
| `tests/sim/`          | Simulation tests: whole games, and the heuristic's strength    |
| `tests/restart/`      | The built server survives being killed                         |
| `tests/support/`      | Helpers shared by tests                                        |
| `tools/eslint-rules/` | Local ESLint rules                                             |

`src/domain/` and `src/engine/` hold the [game engine](engine.md); `src/players/` and `scripts/`
hold the [AI opponents and their tools](players.md). A request goes from `app/api/` to
`src/service/`, which uses the engine and players and saves through `src/state/` to `src/storage/`.

The `@/` import alias points to the repository root, for example `@/src/domain/…`. It is defined
in `tsconfig.json` and in the three Vitest configs (`vitest.config.ts`, `vitest.sim.config.ts`,
`vitest.restart.config.ts`); keep them in step.

## Layer rules

Dependencies point inward. `pnpm lint` enforces this with the local rule
`layer-boundaries/imports`.

| Code                        | May import from the repository                                              | Packages and filesystem     |
| --------------------------- | --------------------------------------------------------------------------- | --------------------------- |
| `src/domain`                | itself                                                                      | only `zod`, `@noble/hashes` |
| `src/engine`, `src/players` | itself, `domain`                                                            | only `zod`, `@noble/hashes` |
| `src/state`                 | itself, `storage`, `domain`; anything outside the layers                    | any package except `fs`     |
| `src/storage`               | itself, `domain`, `engine`, `players`, `state`; anything outside the layers | any package, including `fs` |
| `src/service`               | every layer; anything outside the layers                                    | any package except `fs`     |
| other files in `src/`       | every layer except `service`; anything outside the layers                   | any package except `fs`     |
| `app/`, except `app/api/`   | from `src/`, types from `src/domain` only; anything outside `src/`          | any package except `fs`     |
| `app/api/`                  | not checked                                                                 | not checked                 |

"`fs`" means `fs` and `node:fs`, including subpaths such as `node:fs/promises`. Package subpaths
such as `@noble/hashes/sha2.js` count as the package.

Why:

- **The core (`domain`, `engine`, `players`) stays pure.** It takes no Node built-ins, no
  framework and nothing else from the repository, so games are deterministic and testable.
- **A strategy cannot reach the game state.** `players` cannot import `engine`, `state` or
  `storage`, so an AI only knows what it is handed.
- **I/O stays at the edge.** Only `storage` touches the filesystem.
- **The browser renders and never decides.** UI files may use only type imports
  (`import type`, `export type`, or every specifier marked `type`) from `src/domain`.

```ts
import type { Card } from '@/src/domain/cards'; // allowed in app/
import { deal } from '@/src/engine/deal'; // error in app/
```

### Changing the rules

The matrix is `LAYER_BOUNDARIES` in `eslint.config.mjs`; the rule itself is
`tools/eslint-rules/layer-boundaries.mjs`. `tests/unit/layer-boundaries.test.ts` lints sample
sources through the project's ESLint config, so add a case there with every change. A new core
layer needs an `externals` list: that is what closes it to other packages and to the rest of the
repository.

## Purity rules

The core (`src/domain`, `src/engine`, `src/players`) may not use `Date`, `Math.random`, `crypto`,
`performance`, `process`, `fetch`, `setTimeout` or `setInterval`: the same seed and moves must
always give the same game. Take randomness from `deriveRng`. `pnpm lint` reports these names through
ESLint's `no-restricted-globals` and `no-restricted-properties`, configured in `eslint.config.mjs`
and tested by `tests/unit/purity-rules.test.ts`.

## User interface

The interface is in Spanish. It talks to the server only through the [HTTP API](api.md) and never
decides a rule: it offers the server's `legalMoves` and shows the server's winners, scores and
ranking.

### Pages

| Page         | What it does                                                                                                         |
| ------------ | -------------------------------------------------------------------------------------------------------------------- |
| `/`          | New game (name and 1 to 5 rivals), a link to continue the unfinished game, and the rules in a dialog                 |
| `/game/<id>` | The table: place a card by choosing the card and then the pile, the score sheet (`Planilla`), and the final ranking  |

From 768 px wide the table has a side panel with the last pile's result and the totals, and shows
the players' names beside their rows. Below that, the result is under the status line and a row
shows the player's initial only. A finished game replaces the whole table with its own screen.

### Client structure

Everything is in `app/_client/`. The files in `app/` only render its page components.

| Files                                                  | Contents                                                              |
| ------------------------------------------------------ | --------------------------------------------------------------------- |
| `new-game-page.tsx`, `game-page.tsx`                   | The two pages                                                         |
| `game-state.ts`                                        | The reducer: load state, adopted update, shown table, move and replay |
| `table-model.ts`, `replay.ts`                          | What the table shows, and how each event changes it                   |
| `theme.ts`, `theme-toggle.tsx`                         | The saved theme and its `Claro / Oscuro / Sistema` control            |
| `load-game.ts`, `send-move.ts`                         | Reading a game, and sending a move with its retries                   |
| `api.ts`, `api-types.ts`, `shape.ts`                   | The three requests and the checks on their answers                    |
| `slot.ts`, `kept-update.ts`                            | The remembered game, and the update handed from `/` to the game page  |
| `deps.tsx`                                             | `fetch`, storage, timers and navigation, so that tests can replace them |
| `battlefield.tsx`, `hand.tsx`, other components        | The screen; styles are CSS Modules beside them                        |
| `copy.ts`                                              | Every visible text (the page title, `Four Banners`, is in `app/layout.tsx`) |

When you change the client:

- Put every text the user can read or hear in `copy.ts`.
- Keep logic that needs no React in a `.ts` module that takes `fetch`, storage, timers and the UUID
  source as arguments.
- Call an injected `fetch` or timer unbound (`const { fetch } = deps`), or browsers throw
  "Illegal invocation".
- Only types may come from `src/domain` (see [layer rules](#layer-rules)). `app/api/` is off
  limits, its schemas included, so `shape.ts` checks answers by hand. It checks the fields of an
  update and their kinds, not card codes, event contents or the inside of the piles.
- Buttons and links get their 44 px minimum size and focus outline from `globals.css`. Give each
  one a level: `primary` (filled), `secondary` (outlined) or `tertiary` (text). Hand cards and
  `Colocar acá` cells have their own style.
- Lay out with CSS only: no `matchMedia`, `innerWidth` or `resize`, and the same DOM at every
  width.
- Use `Dialog` for dialogs: it names the dialog and returns the focus to the button that opened it.

### Colours, theme and fonts

`app/globals.css` defines the colour tokens (`--bg`, `--surface`, `--text`, `--accent`, `--felt`,
`--card-face`, `--leader`, the pawn colours `--pawn-0` to `--pawn-5` and so on; see the
[UI design](ui-design.md#2-visual-language)). Components use tokens, not colour values. The dark
palette is written twice, once for a dark system and once for a forced dark theme: keep the two
blocks equal. Card faces stay light in both themes, so anything written in `--card-red` or
`--card-black` needs a `--card-face` background. On the felt, set `--focus-ring: var(--card-face)`.
`tests/ui/design-tokens.test.ts` checks the contrast of each pair of colours in every palette.

The player chooses `Claro`, `Oscuro` or `Sistema` (the default, which follows the operating
system). The choice is kept in `localStorage` under `four-banners:theme` (`light`, `dark` or
`system`), apart from the remembered game. `light` and `dark` set `data-theme` on `<html>`; a small
inline script in `app/layout.tsx` does it before the first paint. If the storage cannot be written,
the choice lasts until the page is reloaded.

Headings and card ranks use Playfair Display 700 and everything else Inter. Both are latin subsets
in `app/fonts/`, loaded with `next/font/local`, so the page asks nothing of another origin. Tests
that import `app/layout` must mock `next/font/local`.

### Replay

A new game and an accepted move are replayed: the page shows their events one step at a time, and
only then the final table. Each placed card is held for 600 ms, each resolved pile for 3 s and the
summary of a finished round until its button is pressed; other events have no pause. The hand is disabled meanwhile, and there is no way to skip. A game
read again (a reload, or recovery from a failed move) is shown at once, without replay.

The shown totals grow pile by pile, while a round gets its row in the score sheet only when the
round ends. The totals are the server's, not a sum of the rows.

### Motion

Animations exist only during a replay, and change only `transform` and `opacity`. The components
set data attributes and the CSS Modules animate them:

| What                                   | Selector                      | Animation                             |
| -------------------------------------- | ----------------------------- | ------------------------------------- |
| A placed card slides in                | `[data-entering]`             | `slide-in`, 250 ms                    |
| Rivals' cards flip face up             | `.face[data-flipping]`        | `flip-up`, 350 ms                     |
| Winners' pawns scale in                | `.winner[data-popping]`       | `pop-in`, 250 ms after a 350 ms delay |
| The bar with the time left of the pile | `.bar` (in `side-panel`)      | `drain`, 3 s, like the pile's hold    |

The resolving pile's outline and the `Sale` mark do not move. With `prefers-reduced-motion: reduce`
nothing moves and the bar is hidden; the holds do not change. A new animation needs its
`animation: none` under that query in the same file: `tests/ui/motion-styles.test.ts` checks it.
To watch the timings in a browser, list `document.getAnimations()` during a battle.

### The remembered game

The browser remembers one game, in `localStorage` under `four-banners:game`:
`{ gameId, seatToken, finished }`. Creating a game replaces it without asking. A game page whose id
is not the remembered one says it has no access and calls nothing. The token is sent only in the
`Authorization` header. If `localStorage` cannot be used, no game can be started.

### Failures and retries

A request with no complete answer in 20 s, a network error, an unexpected status (429 and 5xx
included) or a body of the wrong shape counts as a transport failure.

| Request | Answer               | What happens                                                                      |
| ------- | -------------------- | --------------------------------------------------------------------------------- |
| Create  | any failure          | A message; the form keeps its values. It is not retried                           |
| Read    | 401, 404, 410        | The game is forgotten; a message and a link to a new game                         |
| Read    | any other failure    | A message and `Reintentar`                                                        |
| Move    | transport failure    | Sent again after 1, 2 and 4 s with the same body, then `Reintentar`               |
| Move    | 409                  | The returned game is shown, with a notice to choose again                         |
| Move    | 400, 403, 413, 422   | The game is read again and shown, with a notice. A failed read is handled as above |
| Move    | 401, 404, 410        | As for a read                                                                     |

Sending the same body again is safe: its `clientRequestId` makes the server apply it once. An
error status is acted on without reading its body. The notices disappear after 4 s or when the next
move is sent.

### UI tests

The tests in `tests/ui/` run in jsdom as part of `pnpm test`. To run only them:

```sh
pnpm vitest run --project ui
```

`tests/ui/support/` holds the helpers:

- `inProcessApi()` is a `fetch` that calls the real API handlers over an in-memory store, records
  the calls and can be told to fail the next ones.
- `renderWithDeps()` renders a page with replaced dependencies.
- `useFakeClock()` installs fake timers that Testing Library understands. Each replay hold needs its
  own `act`: one long advance moves only one step.
- `stubDialog()` stands in for `showModal` and `close`, which jsdom lacks.

jsdom has no layout, so sizes and scrolling have to be checked in a browser.

### Checking the layout in a browser

`scripts/ui-fixture.ts` plays a game on the file store, up to your first turn of a round or to the
end, so that a late table or a final screen can be opened directly:

```sh
pnpm tsx scripts/ui-fixture.ts <round|end> <rivals> <name>
```

It writes to `FILE_STORE_DIR` (`.data/` by default), so give it and the server the same directory:

```sh
pnpm build
FILE_STORE_DIR=/tmp/fb-layout pnpm tsx scripts/ui-fixture.ts 10 3 Ana
FILE_STORE_DIR=/tmp/fb-layout pnpm start
```

It prints the game id and a `localStorage` value. On <http://localhost:3000>, set the value in the
browser console and open the game:

```js
localStorage.setItem('four-banners:game', '<the printed value>');
location.href = '/game/<game id>';
```

Check both themes (the toggle, or the DevTools emulation of `prefers-color-scheme`):

- At 390 × 844, 768 × 1024 and 1280 × 800, with a 40-character name, on every screen: no horizontal
  scroll, and no button or link under 44 × 44 px.
- At 1280 × 800 the table does not scroll vertically, at any moment of a game. The largest rounds
  are round 10 against 1 rival, 9 against 2, 8 against 3, 5 against 4 and 6 against 5 (the last
  round of a short game is as large or larger). Little height is left with 4
  rivals, so measure again after adding anything to the table or above it.

### Sizes

The two font files must stay within 200 KB together, and the gzipped JavaScript should not grow
without a reason (about 196 KB today). After `pnpm build`:

```sh
wc -c .next/static/media/*.woff2
find .next/static/chunks -name '*.js' -exec sh -c 'gzip -9 -c "$1" | wc -c' _ {} \; |
  awk '{ total += $1 } END { print total }'
```

To compare with another commit, build it in a separate checkout (`git worktree add`) and run the
same command there.

### Limits of the user interface

- One game per browser is remembered. Losing `localStorage` loses access to it.
- A long name is cut short in a table row and in the score sheet's headings; on a narrow screen
  with many players, a heading can break inside a name.
- The table can scroll vertically below 1280 × 800, as on phones in late rounds.
- The replay cannot be skipped or sped up, and there is no sound.
- There are no end-to-end browser tests. Layout, themes, motion and keyboard use have been checked
  in Chrome only, and not on real phones.

## Changing storage and game code

Saved games outlive the code that wrote them.

- **Raise `ENGINE_VERSION`** (`src/domain/rules.ts`) by hand when a change alters what a saved game
  means. Games of another version then answer 410 and are not converted.
- **Keep `meta.json` readable across versions.** An old game gets 410 only if its `meta.json` still
  parses; otherwise it gets 500.
- **Keep released strategies registered.** A game names its opponents' strategy; if that name is
  gone, the game answers 410.
- **Stored JSON follows the schema's key order.** Reordering fields in the Zod schemas changes the
  stored bytes; a test pins the order.
- **Next.js loads `src/` twice**, once for the routes and once for `instrumentation.ts`. Anything
  both must see has to live on `globalThis`, as the `memory` driver's objects do. Do not share
  class instances that way: an error thrown by one copy fails the other's `instanceof` checks.
- **A new storage driver** must pass the contract suite in
  `tests/unit/storage/object-store.contract.ts`. A create-only put is the only concurrency
  primitive, and every conflict counts as another writer, so a driver that retries writes itself
  must not report its own earlier attempt as a conflict.

## Dependencies and configuration

- Every direct dependency is pinned to an exact version (a unit test checks this), and
  `pnpm-lock.yaml` is committed.
- `next.config.ts` sets `agentRules: false` so that `pnpm dev` does not write an `AGENTS.md` file
  into the repository.
- Prettier does not check `docs/`.

## Continuous integration

`.github/workflows/ci.yml` runs on every pull request, with read-only access to the repository:

| Job                                     | Steps                                                                |
| --------------------------------------- | -------------------------------------------------------------------- |
| `Install, typecheck, lint, test, build` | frozen install, `typecheck`, `lint`, `test`, `build`, `test:restart` |
| `Simulation tests`                      | frozen install, `test:sim`                                           |
| `Docker image`                          | build the image, then `scripts/image-smoke.sh` on it                 |
| `CI gate`                               | fails unless every job above succeeded                               |

`CI gate` is the one check to require in branch protection. When you add a job, add it to the
gate's `needs` list, or its failure will not block anything.

## Known limits

- The layer rule checks static `import` and `export … from` declarations only. Dynamic `import()`
  and `require()` are not checked, so do not use them to cross a layer.
- The layer rule does not check `app/api/`, `scripts/` or `tests/`.
- The purity rules do not report access through `globalThis.`, such as `globalThis.Date`.
- The restart test's time limits have only been measured on a development laptop.
- The image is `linux/amd64` only and publishing does not wait for tests.
- See also the [limits of the user interface](#limits-of-the-user-interface).

Of the server:

- One server process per data directory. Version conflicts should hold with more, but that is not
  tested.
- No TLS: put it in front of the server, or seat tokens travel in clear text.
- No rate limiting. A request body is also read whole before its size is checked, so limit request
  sizes in the proxy if the server is exposed.
- A lost seat token cannot be recovered.
- The `file` driver needs a filesystem with hard links. After deleting games it leaves empty
  folders, and a crash can leave `.tmp-*` files.
- The human is always seat 0; games between humans are not supported.
- See also the [API limits](api.md#limits) and [retention](api.md#retention).
