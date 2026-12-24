# Frozen: Spec 01 — Scaffold (milestone 0)

Source: [01-scaffold.md](./01-scaffold.md)
Status: SHIPPED
Frozen: 2026-12-24
PR / commit: https://github.com/fclabs/four-banners-game/pull/1 (merge 4665cbb)

## Purpose

Give the Four Banners repository a working toolchain, enforced layer boundaries and a CI workflow on an empty app, so that later milestones only add product code. It serves the developers and AI agents who build those milestones.

## What it does
- A single-package pnpm project (strict TypeScript, Next.js App Router, React, Vitest, ESLint, Prettier) with one placeholder page at `/` (`lang="es"`).
- `typecheck` covers `app/`, `src/`, `tests/`, `scripts/` and root `*.ts`; `lint` allows no warnings and runs the Prettier check (not on `docs/`, `specs/`); `test` runs `tests/unit/**`; `test:sim` runs `tests/sim/**`.
- CI on pull requests runs a check job and a simulation job, then `CI gate`, which fails unless both succeed.
- Core imports: `src/domain` imports only itself; `src/engine` and `src/players` import only themselves and `src/domain`. Their only allowed packages are `zod` and `@noble/hashes`; no Node built-ins.
- Outer layers: `state` may import `storage`, `domain`; `storage` may import `domain`, `engine`, `players`, `state`; `service` may import everything and nothing imports it. Only `storage` uses `fs` within `src/` and the UI. Files directly in `src/` may import any layer except `service`.
- UI: `app/` (except `app/api/**`, which is unrestricted) may only type-import from `src/domain`.

## Public interfaces / data

| Item | Value |
|---|---|
| Scripts | `dev`, `build`, `start`, `typecheck`, `lint`, `format`, `test`, `test:sim` |
| Node | `>=24 <25` (`engines`), `.nvmrc` = `24` |
| Package manager | `pnpm@10.15.1` (`packageManager`) |
| Import alias | `@/*` maps to the repository root, in both TypeScript and Vitest |
| Dependency versions | Those of `la-podrida-game` for the packages both use |

## Key decisions
- Node 24, as in `la-podrida-game`, whose pinned versions and config this follows.
- Layer rules are enforced by a local lint rule (`tools/eslint-rules/layer-boundaries.mjs`): engine and strategies stay pure, strategies cannot reach game state, I/O stays at the edge, the browser renders and never decides.
- No base path setting; the deploy repository can ask for it in milestone 6.

## Known limits (still true at freeze)
- The boundary rule checks static `import` and `export … from` only, not `import()` or `require()`.
- Every direct dependency is pinned to an exact version; the lockfile is committed.
- CI jobs time out at 25 minutes or less, with `contents: read` only.
- No branch protection requires `CI gate`.
- No UI test setup (milestone 4 adds it).

## Deliberately excluded
- Game code; API, storage, retention (milestone 3); design system (milestone 5); Docker and publishing (milestone 6).
