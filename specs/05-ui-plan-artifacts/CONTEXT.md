# Context: playable UI, after Iteration 1

Branch `fedecasta-ai/milestone-4-playable-ui` (do not push).

## Current state

- Engine, players, storage, service and the three HTTP routes are complete (specs 01–04).
- UI: only the placeholder `app/page.tsx` and `app/layout.tsx`. The React-free client core exists in
  `app/_client/` and nothing renders it yet (so `pnpm build` does not bundle it; `typecheck` and
  `lint` do cover it).
- Test setup: `pnpm test` runs two Vitest projects, `unit` (node, `tests/unit/**/*.test.ts`) and
  `ui` (jsdom, `tests/ui/**/*.test.{ts,tsx}`, setup `tests/ui/setup.ts`). One project:
  `pnpm vitest run --project ui`.
- Default Node here is 22; run everything as `npx -y -p node@24 -c '<command>'`.
- `docs/development.md` says nothing about the UI yet (Iteration 7).

## File map (UI)

| Path | Contents |
|---|---|
| `app/_client/api.ts` | `createGame`, `getUpdate`, `submitMove`, `ApiResult`, `ApiDeps` |
| `app/_client/api-types.ts` | `CreateGameRequest`, `CreateGameBody`, `MoveRequest`, `ErrorBody` |
| `app/_client/shape.ts` | `isPlayerUpdate`, `isCreateBody` |
| `app/_client/slot.ts` | `Slot`, `SLOT_KEY`, `browserStorage`, `readSlot`, `writeSlot`, `removeSlot` |
| `app/_client/ids.ts` | `newRequestId` |
| `app/_client/cards.ts` | `cardLabel` |
| `app/_client/copy.ts` | `COPY` (so far `suitName`, `cardName`) |
| `tests/ui/setup.ts` | Testing Library `cleanup` and `localStorage.clear()` after each test |
| `tests/ui/support/in-process-api.ts` | `inProcessApi()`: `fetch` over the real handlers |
| `tests/ui/{api,ids,slot,cards}.test.ts` | Core module tests |
| `tests/ui/smoke.test.tsx` | Create, read, move through `api.ts`; TSX and user-event in jsdom |
| `tests/ui/static-rules.test.ts` | No `app/api` import from the UI; dependencies (node environment) |

## Interfaces

```ts
// api.ts — never throws
type ApiResult<T> =
  | { kind: 'ok'; body: T }
  | { kind: 'conflict'; update: PlayerUpdate } // 409 on a move
  | { kind: 'error'; status: number }          // a status the spec names for that call
  | { kind: 'transport' };                     // everything else, 20 s timeout included
interface ApiDeps { fetch(url, init): Promise<Response>; setTimeout; clearTimeout }
createGame(deps, { humanName, aiCount })        // ApiResult<CreateGameBody>; errors 400
getUpdate(deps, gameId, seatToken, since?)      // errors 401 404 410
submitMove(deps, gameId, seatToken, MoveRequest) // conflict; errors 400 401 403 404 410 413 422

// slot.ts — never throws; `storage` may be null
readSlot(storage): Slot | null
writeSlot(storage, slot): boolean
removeSlot(storage, gameId): void               // only when the slot is that game's
browserStorage(): Storage | null                // call after mount only (FR-532)

// ids.ts
newRequestId(source = globalThis.crypto): string

// cards.ts
cardLabel(card): { rank, suit, colour: 'red' | 'black', name }

// tests/ui/support/in-process-api.ts
inProcessApi(): { fetch, service, calls: RecordedCall[], failNext(...failures) }
// RecordedCall: { method, path (with query), headers (lower case), body (parsed), init }
// Failure: 'reject-before' | 'reject-after' | 'hang' | { status, body? } — queued, one per call
```

## Conventions

- All user-visible text goes in `copy.ts` (Spanish, voseo).
- Only `import type` from `@/src/domain`; never import `app/api/**`.
- Logic without React takes `fetch`, storage, timers and UUID source as arguments.
- Tests name the spec VC they cover.
