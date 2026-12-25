# Four Banners

Four Banners is a card game of hidden positioning and battles. Each round, players split their
hand into piles; the piles are then revealed and fought out, with the four 2s serving as trumps,
and the player with the most points after the final round wins. This repository builds it as a web
game: one human against 1 to 5 AI opponents, in the browser.

The game is not playable yet. The project currently holds the toolchain, the game engine, the AI
opponents with tools to compare them, and an empty app that shows only the name.

## Documentation

- [Rules of the game](docs/four-banners-rules.md)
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

## Scripts

| Command          | What it does                                          |
| ---------------- | ----------------------------------------------------- |
| `pnpm dev`       | Start the development server                          |
| `pnpm build`     | Create a production build                             |
| `pnpm start`     | Serve the production build (run `pnpm build` first)   |
| `pnpm typecheck` | Generate Next.js types and type-check the project     |
| `pnpm lint`      | Run ESLint (no warnings allowed) and check formatting |
| `pnpm format`    | Rewrite files with Prettier                           |
| `pnpm test`      | Run the unit tests                                    |
| `pnpm test:sim`  | Run the simulation tests                              |
| `pnpm simulate`  | Play games between AI strategies                      |
| `pnpm eval`      | Measure whether one strategy beats another            |
