# Four Banners

Four Banners is a card game of hidden positioning and battles. Each round, players split their
hand into piles; the piles are then revealed and fought out, with one trump suit drawn each round,
and the player with the most points after the final round wins. A game is full or short. This repository builds it as a web
game: one human against 1 to 5 AI opponents, in the browser.

You play in the browser, in Spanish. The server saves every game, so it can be resumed after a
reload or a restart, and deletes games after a year by default. Games can also be played through
the [HTTP API](docs/api.md). The repository also holds the game engine, the AI opponents and tools
to compare them.

## Documentation

- [Rules of the game](docs/four-banners-rules.md)
- [HTTP API](docs/api.md): routes, errors, retries, storage and retention
- [Game engine](docs/engine.md): public API, events, views and determinism
- [Players and AI strategies](docs/players.md): interface, default opponent and how to measure one
- [Implementation plan](docs/implementation-plan.md): roadmap and architecture
- [UI design](docs/ui-design.md)
- [Development guide](docs/development.md): setup, folder layout, layer and purity rules, the user
  interface and CI

## Quick start

Requires Node 24 (see `.nvmrc`) and pnpm 10.15.1 (pinned in `package.json`).

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Then open <http://localhost:3000>.

## How to play

1. Write your name, choose 1 to 5 rivals (`Rivales`) and press `Jugar`. `Cómo se juega` explains
   the rules.
2. On your turn, press a card and then `Colocar acá` on one of your piles.
3. When everyone has placed their cards, the piles are turned up and fought one by one.
4. `Planilla` shows the points of each round. `Salir` goes back to the start, where
   `Continuar partida` brings the game back.
5. After the last round the final ranking is shown.

Your browser remembers one game at a time: starting another one replaces it. The screen follows
your system's light or dark theme; `Claro`, `Oscuro` and `Sistema` in the header change it.

## Run the server

```sh
pnpm build
pnpm start
```

The game is then on <http://localhost:3000>. Games are saved in `.data/`. See
[running the server](docs/development.md#running-the-server) for the settings and the
[HTTP API](docs/api.md) to play without a browser.

## Run with Docker

```sh
docker run -p 3000:3000 -v four-banners-data:/data ghcr.io/fclabs/four-banners-game
```

The game is then on <http://localhost:3000/four-banners>. See
[the Docker image](docs/development.md#docker-image).

## Scripts

| Command             | What it does                                                         |
| ------------------- | -------------------------------------------------------------------- |
| `pnpm dev`          | Start the development server                                         |
| `pnpm build`        | Create a production build                                            |
| `pnpm start`        | Serve the production build (run `pnpm build` first)                  |
| `pnpm typecheck`    | Generate Next.js types and type-check the project                    |
| `pnpm lint`         | Run ESLint (no warnings allowed) and check formatting                |
| `pnpm format`       | Rewrite files with Prettier                                          |
| `pnpm test`         | Run the unit and UI tests                                            |
| `pnpm test:sim`     | Run the simulation tests                                             |
| `pnpm test:restart` | Kill and restart the built server during a game (after `pnpm build`) |
| `pnpm simulate`     | Play games between AI strategies                                     |
| `pnpm eval`         | Measure whether one strategy beats another                           |
