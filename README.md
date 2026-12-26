# Four Banners

Four Banners is a card game of hidden positioning and battles. Each round, players split their
hand into piles; the piles are then revealed and fought out, with the four 2s serving as trumps,
and the player with the most points after the final round wins. This repository builds it as a web
game: one human against 1 to 5 AI opponents, in the browser.

There is no user interface yet: the web page shows only the name. The game can be played through
the server's [HTTP API](docs/api.md), which saves every game, so it can be resumed after a restart,
and deletes games after a year by default. The repository also holds the game engine, the AI
opponents and tools to compare them.

## Documentation

- [Rules of the game](docs/four-banners-rules.md)
- [HTTP API](docs/api.md): routes, errors, retries, storage and retention
- [Game engine](docs/engine.md): public API, events, views and determinism
- [Players and AI strategies](docs/players.md): interface, default opponent and how to measure one
- [Implementation plan](docs/implementation-plan.md): roadmap and architecture
- [UI design](docs/ui-design.md)
- [Development guide](docs/development.md): setup, folder layout, layer and purity rules, and CI

## Quick start

Requires Node 24 (see `.nvmrc`) and pnpm 10.15.1 (pinned in `package.json`).

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Then open <http://localhost:3000>.

## Run the server

```sh
pnpm build
pnpm start
```

Then, from another terminal, start a game against two AI opponents:

```sh
curl -H 'content-type: application/json' -d '{"humanName":"Ana","aiCount":2}' \
  http://localhost:3000/api/games
```

Games are saved in `.data/`. See the [HTTP API](docs/api.md) for how to play, and
[running the server](docs/development.md#running-the-server) for its settings.

## Scripts

| Command             | What it does                                                         |
| ------------------- | -------------------------------------------------------------------- |
| `pnpm dev`          | Start the development server                                         |
| `pnpm build`        | Create a production build                                            |
| `pnpm start`        | Serve the production build (run `pnpm build` first)                  |
| `pnpm typecheck`    | Generate Next.js types and type-check the project                    |
| `pnpm lint`         | Run ESLint (no warnings allowed) and check formatting                |
| `pnpm format`       | Rewrite files with Prettier                                          |
| `pnpm test`         | Run the unit tests                                                   |
| `pnpm test:sim`     | Run the simulation tests                                             |
| `pnpm test:restart` | Kill and restart the built server during a game (after `pnpm build`) |
| `pnpm simulate`     | Play games between AI strategies                                     |
| `pnpm eval`         | Measure whether one strategy beats another                           |
