# Context: playable UI, after Iteration 3

Branch `fedecasta-ai/milestone-4-playable-ui` (do not push).

## Current state

- Engine, players, storage, service and the three HTTP routes are complete (specs 01–04).
- UI: `/` is the new-game page (create, continue, rules dialog). `/game/[id]` loads a game, shows
  its table and its load errors. Hand cards are always disabled, the status line is empty, the 201
  update is shown without replay, and there are no scores or game-over screen yet.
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
| `app/_client/copy.ts` | `COPY`: `suitName`, `cardName`, `close`, `newGame.*`, `rules.*` |
| `app/_client/deps.tsx` | `ClientDeps`, `ClientDepsProvider`, `WithClientDeps`, `useClientDeps` |
| `app/_client/kept-update.ts` | `keepUpdate`, `takeKeptUpdate` |
| `app/_client/dialog.tsx` (+ css) | `Dialog`, native modal with title and `Cerrar` |
| `app/_client/rules-dialog.tsx` | `RulesDialog`: button and dialog |
| `app/_client/new-game-page.tsx` (+ css) | `NewGamePage` |
| `app/_client/game-page.tsx` (+ css) | `GamePage`: load states, header with `Salir`, table |
| `app/_client/game-state.ts` | `gameReducer`, `initialGameState`, `recordRounds` |
| `app/_client/load-game.ts` | `loadGame` (no React) |
| `app/_client/table-model.ts` | `TableModel`, `tableFromView`, `rowOrder` |
| `app/_client/battlefield.tsx` (+ css) | `Battlefield` grid |
| `app/_client/{hand,pawn,card-face,status-line}.tsx` (+ css), `suit-icon.tsx` | `Hand`, `Pawn`, `initialOf`, `CardFace`, `StatusLine`, `SuitIcon` |
| `app/game/[id]/page.tsx` | Renders `GamePage` |
| `app/globals.css` | Tokens, base styles of buttons, links, inputs, focus |
| `app/{page,layout}.tsx` | Render `NewGamePage`; import `globals.css` |
| `tests/ui/setup.ts` | Testing Library `cleanup` and `localStorage.clear()` after each test |
| `tests/ui/support/in-process-api.ts` | `inProcessApi()`: `fetch` over the real handlers |
| `tests/ui/support/render.tsx` | `useFakeClock()`, `renderWithDeps()` |
| `tests/ui/support/dialog.ts` | `stubDialog()` |
| `tests/ui/{api,ids,slot,cards}.test.ts` | Core module tests |
| `tests/ui/{new-game,rules-dialog}.test.tsx` | VC-501 to VC-505, VC-529 create part |
| `tests/ui/support/games.ts` | `startGame(api, rounds, aiCount)`, `makeUpdate`, `seatsNamed` |
| `tests/ui/{game-load,battlefield}.test.tsx`, `game-state.test.ts` | VC-506 to 512, 520, 524, 528 |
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
// deps.tsx — page components are `<WithClientDeps><Inner/></WithClientDeps>`
interface ClientDeps extends ApiDeps { storage(): Storage | null; navigate(path): void }

// kept-update.ts — take drops the kept update whether or not the id matches
keepUpdate(gameId, update): void
takeKeptUpdate(gameId): PlayerUpdate | null

// dialog.tsx — rendered only while `open`; on close focuses `opener`, then calls `onClose`
<Dialog open onClose opener={ref} title>{children}</Dialog>

// tests/ui/support
useFakeClock(): UserEvent          // fake timers that RTL's waitFor/findBy understand
renderWithDeps(ui, { api?, storage? }) // render result + { api, navigated: string[] }
stubDialog(): { showModal, close, restore() } // Escape closes, as in a browser

// tests/ui/support/in-process-api.ts
inProcessApi(): { fetch, service, calls: RecordedCall[], failNext(...failures) }
// RecordedCall: { method, path (with query), headers (lower case), body (parsed), init }
// Failure: 'reject-before' | 'reject-after' | 'hang' | { status, body? } — queued, one per call
```

## Game page

```ts
// game-state.ts
type LoadState = { kind: 'loading' | 'ready' | 'no-access' | 'failed' } | { kind: 'lost'; status: 401|404|410 }
interface GameState { load; update: PlayerUpdate | null; table: TableModel | null; roundPoints }
type GameAction = { type: 'loading' | 'no-access' | 'load-failed' } | { type: 'lost'; status }
  | { type: 'adopt'; update }   // ignores a lower version; view at once; records round points
// roundPoints: Record<round, points by seat>

// load-game.ts — checks the slot, then GET ?since=0; removes the own slot on 401/404/410
loadGame(deps: ApiDeps & { storage() }, gameId, handedOver?): Promise<GameAction>

// table-model.ts
interface Cell { count: number; faces: Card[] | null }  // null = face down
interface TableSeat { seat; name; handCount; cells: Cell[] /* by pile */ }
interface TableModel { round; rounds; cardsPerPlayer; pileCount; dealer; toAct; player;
  trumps: (Suit | null)[] /* by pile */; seats: TableSeat[] /* by seat */; hand; scores }

<Battlefield table={TableModel} />
<Hand cards={Card[]} />
<StatusLine text={string} />
<Pawn seat name />   <CardFace card />   <SuitIcon suit decorative? />
```

`GamePage` keys the inner component by game id, takes the kept update once into a ref, and re-runs
the load effect when `attempt` changes (`Reintentar`).

## Styles

Tokens in `app/globals.css`: `--bg --surface --text --muted --accent --felt --felt-edge --highlight
--leader --card-face --card-back --card-red --card-black`, plus `--accent-text --border --danger
--disabled-bg --disabled-text` and pawns `--pawn-0` (player) to `--pawn-5`. Element styles give every
`button` and `a` 44 px minimum (links are `inline-flex`), a 3 px `:focus-visible` outline, and
`button.primary` the filled look. Components use CSS Modules.

## Conventions

- All user-visible text goes in `copy.ts` (Spanish, voseo).
- Only `import type` from `@/src/domain`; never import `app/api/**`.
- Logic without React takes `fetch`, storage, timers and UUID source as arguments.
- Tests name the spec VC they cover.
