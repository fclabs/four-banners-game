# Iteration 2: New game page

## Success criteria

All commands run with Node 24 (`npx -y -p node@24 -c '…'`). Final run: 40 files, 684 tests.

| Criterion | Result | Command |
|---|---|---|
| VC-501 (`new-game.test.tsx`) | PASS | `pnpm test` |
| VC-502: POST, slot, navigation, kept update (replay is Iteration 5) | PASS | `pnpm test` |
| VC-503 (`new-game.test.tsx`) | PASS | `pnpm test` |
| VC-504 (`new-game.test.tsx`) | PASS | `pnpm test` |
| VC-505 (`rules-dialog.test.tsx`) | PASS | `pnpm test` |
| VC-529 create part (`new-game.test.tsx`) | PASS | `pnpm test` |
| Types | PASS | `pnpm typecheck` |
| Lint and format | PASS | `pnpm lint` |
| Build | PASS | `pnpm build` |
| Artifacts written | PASS | this directory |

## Files

- Changed: `app/{page,layout}.tsx`, `app/_client/copy.ts`.
- Added: `app/globals.css`, `app/_client/{deps,dialog,rules-dialog,new-game-page}.tsx`,
  `app/_client/kept-update.ts`, `app/_client/{dialog,new-game-page}.module.css`,
  `tests/ui/{new-game,rules-dialog}.test.tsx`, `tests/ui/support/{dialog.ts,render.tsx}`.

## Deviations

- None. Nothing was checked in a real browser (VC-532/533 are Iteration 7); Escape is emulated by the
  jsdom stub.

## Gotchas

- `useRouter` throws outside the app router: render pages with `renderWithDeps`, or mock
  `next/navigation` (one test does, to cover the browser deps).

## For the next iteration

- `takeKeptUpdate` consumes the update. Next runs effects twice in development (strict mode), so the
  game page must not lose it on the second run (take it once, e.g. into a ref or state initializer
  that tolerates the repeat).
- The game page: `<WithClientDeps>` around a component using `useClientDeps()`; call
  `deps.storage()` only in effects and handlers.
- `navigate` receives `/game/<encodeURIComponent(id)>`.
- Buttons and links already get the 44 px minimum and focus outline from `globals.css`; a link that
  should look like a button needs its own border class.
- Test dialogs (`Planilla`) with `stubDialog()`.
