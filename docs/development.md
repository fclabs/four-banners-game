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

| Command          | What it does                                                        |
| ---------------- | ------------------------------------------------------------------- |
| `pnpm dev`       | Development server on <http://localhost:3000>                       |
| `pnpm typecheck` | `next typegen`, then `tsc --noEmit` in strict mode                  |
| `pnpm lint`      | ESLint with zero warnings allowed, then the Prettier check          |
| `pnpm format`    | Rewrite files with Prettier                                         |
| `pnpm test`      | Unit tests: `tests/unit/**/*.test.ts`                               |
| `pnpm test:sim`  | Simulation tests: `tests/sim/**/*.test.ts` (under two minutes)      |
| `pnpm simulate`  | Play games between strategies ([players](players.md))               |
| `pnpm eval`      | Compare two strategies ([players](players.md))                      |
| `pnpm build`     | Production build                                                    |
| `pnpm start`     | Serve the production build (run `pnpm build` first)                 |

Before opening a pull request, run what CI runs:

```sh
pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:sim
```

## Folder layout

| Path                  | Contents                                                        |
| --------------------- | --------------------------------------------------------------- |
| `app/`                | Next.js App Router pages; HTTP handlers will go in `app/api/`   |
| `src/domain/`         | Cards, rules tables and types                                   |
| `src/engine/`         | Game setup, positioning, battle, views and seeded randomness    |
| `src/players/`        | Player interface and AI strategies                              |
| `src/service/`        | Game service, AI loop, player view and replay                   |
| `src/state/`          | Commits of game state                                           |
| `src/storage/`        | Object store drivers                                            |
| `scripts/`            | Simulator and strategy evaluation                               |
| `tests/unit/`         | Unit tests                                                      |
| `tests/sim/`          | Simulation tests: whole games, and the default AI's strength    |
| `tests/support/`      | Helpers shared by tests                                         |
| `tools/eslint-rules/` | Local ESLint rules                                              |

`src/domain/` and `src/engine/` hold the [game engine](engine.md); `src/players/` and `scripts/`
hold the [AI opponents and their tools](players.md). `src/service/`, `src/state/` and
`src/storage/` are still empty; the table says what belongs in each.

The `@/` import alias points to the repository root, for example `@/src/domain/…`. It is defined
in `tsconfig.json` and in both Vitest configs (`vitest.config.ts`, `vitest.sim.config.ts`); keep
them in step.

## Layer rules

Dependencies point inward. `pnpm lint` enforces this with the local rule
`layer-boundaries/imports`.

| Code                        | May import from the repository                           | Packages and filesystem           |
| --------------------------- | -------------------------------------------------------- | --------------------------------- |
| `src/domain`                | itself                                                   | only `zod`, `@noble/hashes`       |
| `src/engine`, `src/players` | itself, `domain`                                         | only `zod`, `@noble/hashes`       |
| `src/state`                 | itself, `storage`, `domain`; anything outside the layers | any package except `fs`           |
| `src/storage`               | itself, `domain`, `engine`, `players`, `state`; anything outside the layers | any package, including `fs` |
| `src/service`               | every layer; anything outside the layers                 | any package except `fs`           |
| other files in `src/`       | every layer except `service`; anything outside the layers | any package except `fs`          |
| `app/`, except `app/api/`   | from `src/`, types from `src/domain` only; anything outside `src/` | any package except `fs` |
| `app/api/`                  | not checked                                              | not checked                       |

"`fs`" means `fs` and `node:fs`, including subpaths such as `node:fs/promises`. Package subpaths
such as `@noble/hashes/sha2.js` count as the package. `zod` is not installed yet; add it as an
exact-version dependency when code first needs it.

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

## Dependencies and configuration

- Every direct dependency is pinned to an exact version (a unit test checks this), and
  `pnpm-lock.yaml` is committed.
- `next.config.ts` sets `agentRules: false` so that `pnpm dev` does not write an `AGENTS.md` file
  into the repository.
- Prettier does not check `docs/`.

## Continuous integration

`.github/workflows/ci.yml` runs on every pull request, with read-only access to the repository:

| Job                                     | Steps                                             |
| --------------------------------------- | ------------------------------------------------- |
| `Install, typecheck, lint, test, build` | frozen install, `typecheck`, `lint`, `test`, `build` |
| `Simulation tests`                      | frozen install, `test:sim`                        |
| `CI gate`                               | fails unless both jobs above succeeded            |

`CI gate` is the one check to require in branch protection. When you add a job, add it to the
gate's `needs` list, or its failure will not block anything.

## Known limits

- The layer rule checks static `import` and `export … from` declarations only. Dynamic `import()`
  and `require()` are not checked, so do not use them to cross a layer.
- The layer rule does not check `app/api/`, `scripts/` or `tests/`.
- The purity rules do not report access through `globalThis.`, such as `globalThis.Date`.
- The CI workflow has not yet run on GitHub's hosted runners. Its `pnpm` commands have been run
  locally; watch the first pull request.
- There is no UI test setup, Dockerfile or image publishing yet.
