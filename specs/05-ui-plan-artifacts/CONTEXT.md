# Context: playable UI, after Iteration 7 (last of the plan)

Branch `fedecasta-ai/milestone-4-playable-ui` (do not push).

## Current state

- Engine, players, storage, service and the three HTTP routes are complete (specs 01–04).
- UI: `/` is the new-game page (create, continue, rules dialog). `/game/[id]` loads a game, shows
  its table and load errors, and lets the player place cards, with retries and recovery. The 201
  and 200 updates replay event by event with the pile-by-pile battle. A side panel shows the pile
  result and the totals, `Planilla` opens the score sheet, and a finished game shows the game-over
  screen. All behaviour of spec 05 is in, the layout and keyboard use were checked in headless
  Chrome, and the UI is documented. Only final verification of the spec is left.
- Test setup: `pnpm test` runs two Vitest projects, `unit` (node, `tests/unit/**/*.test.ts`) and
  `ui` (jsdom, `tests/ui/**/*.test.{ts,tsx}`, setup `tests/ui/setup.ts`). One project:
  `pnpm vitest run --project ui`.
- Default Node here is 22; run everything as `npx -y -p node@24 -c '<command>'`.
- Docs: `docs/development.md` ("User interface": pages, client structure, replay, storage, retries,
  tests, layout fixture, limits); `README.md` says how to play.

## File map (UI)

| Path | Contents |
|---|---|
| `app/_client/api.ts` | `createGame`, `getUpdate`, `submitMove`, `ApiResult`, `ApiDeps` |
| `app/_client/api-types.ts` | `CreateGameRequest`, `CreateGameBody`, `MoveRequest`, `ErrorBody` |
| `app/_client/shape.ts` | `isPlayerUpdate`, `isCreateBody` |
| `app/_client/slot.ts` | `Slot`, `SLOT_KEY`, `browserStorage`, `readSlot`, `writeSlot`, `finishSlot`, `removeSlot` |
| `app/_client/ids.ts` | `newRequestId` |
| `app/_client/cards.ts` | `cardLabel` |
| `app/_client/copy.ts` | `COPY`: `suitName`, `cardName`, `close`, `newGame.*`, `game.*`, `sheet.*`, `gameOver.*`, `rules.*` |
| `app/_client/deps.tsx` | `ClientDeps`, `ClientDepsProvider`, `WithClientDeps`, `useClientDeps` |
| `app/_client/kept-update.ts` | `keepUpdate`, `takeKeptUpdate` |
| `app/_client/dialog.tsx` (+ css) | `Dialog`, native modal with title and `Cerrar` |
| `app/_client/rules-dialog.tsx` | `RulesDialog`: button and dialog |
| `app/_client/new-game-page.tsx` (+ css) | `NewGamePage` |
| `app/_client/game-page.tsx` (+ css) | `GamePage`: load states, header with `Planilla` and `Salir`, table or game over |
| `app/_client/game-state.ts` | `gameReducer`, `initialGameState`, `recordRounds` |
| `app/_client/load-game.ts` | `loadGame`, `readGame` (no React) |
| `app/_client/send-move.ts` | `sendMove`, `RETRY_DELAYS_MS` (no React) |
| `app/_client/notice.tsx` (+ css) | `Notice` (`role="alert"`) |
| `app/_client/table-model.ts` | `TableModel`, `tableFromView`, `emptyTable`, `rowOrder` |
| `app/_client/replay.ts` | `HOLD_MS`, `replayStart`, `applyEvent`, `playStep` (no React) |
| `app/_client/side-panel.tsx` (+ css) | `SidePanel`: pile result, and totals from 768 px |
| `app/_client/battlefield.tsx` (+ css) | `Battlefield` grid |
| `app/_client/score-sheet.tsx` (+ css) | `ScoreSheet` table, `ScoreSheetDialog` (button and dialog) |
| `app/_client/game-over.tsx` (+ css) | `GameOver`: winner line, ranking, inline sheet, `Nueva partida` |
| `app/_client/{hand,pawn,card-face,status-line}.tsx` (+ css), `suit-icon.tsx` | `Hand`, `Pawn`, `initialOf`, `CardFace`, `StatusLine`, `SuitIcon` |
| `app/game/[id]/page.tsx` | Renders `GamePage` |
| `app/globals.css` | Tokens, base styles of buttons, links, inputs, focus |
| `app/{page,layout}.tsx` | Render `NewGamePage`; import `globals.css` |
| `scripts/ui-fixture.ts` | `<round\|end> <rivals> <name>`: plays a game on the file store (`FILE_STORE_DIR`), prints id and slot |
| `scripts/lib/cli.ts` | `runCommand` (now also awaits an async command), `UsageError` |
| `tests/ui/setup.ts` | Testing Library `cleanup` and `localStorage.clear()` after each test |
| `tests/ui/support/in-process-api.ts` | `inProcessApi()`: `fetch` over the real handlers |
| `tests/ui/support/render.tsx` | `useFakeClock()`, `renderWithDeps()` |
| `tests/ui/support/dialog.ts` | `stubDialog()` |
| `tests/ui/{api,ids,slot,cards}.test.ts` | Core module tests |
| `tests/ui/{new-game,rules-dialog}.test.tsx` | VC-501 to VC-505, VC-529 create part |
| `tests/ui/support/games.ts` | `startGame(api, rounds, aiCount)`, `makeUpdate`, `seatsNamed` |
| `tests/ui/{game-load,battlefield}.test.tsx`, `game-state.test.ts` | VC-506 to 512, 520, 524, 528 |
| `tests/ui/moves.test.tsx` | VC-508 (move), 513 to 516, 518, 519, 528 (after a move) |
| `tests/ui/replay.test.tsx` | VC-502 (replay), 515 (replay), 521, 522, 523 |
| `tests/ui/score-sheet.test.tsx` | `Planilla` and game over: VC-507, 518, 523, 525, 527, 529 |
| `tests/ui/full-game.test.tsx` | VC-526, VC-530: whole games through the UI at 1 and 5 rivals |
| `tests/ui/support/sheet.ts` | `sheetRows()`, `rankingRows()` |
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
finishSlot(storage, gameId): void               // `finished: true`, only that game's slot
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
interface PendingMove { body: MoveRequest; card: Card; stage: 'sending' | 'failed' | 'reading' }
interface Replay { next: number; card: Card | null; hold: number } // next event, sent card, ms
interface GameState { load; update; table; replay: Replay | null; roundPoints /* round -> by seat */;
  selected: Card | null; move: PendingMove | null; notice: { kind: 'advanced' | 'rejected' } | null }
type UpdateSource = { source: 'create' | 'load' | 'conflict' | 'recovery' } | { source: 'move'; card: Card }
type GameAction = { type: 'loading' | 'no-access' | 'load-failed' } | { type: 'lost'; status }
  | ({ type: 'adopt'; update } & UpdateSource)  // create/move replay, others show the view
  | { type: 'replay-advance' }                  // the current hold has passed
  | { type: 'select'; card } | { type: 'send'; body; card }
  | { type: 'send-failed' | 'resend' | 'move-rejected' | 'notice-expired' }
canAct(state): boolean          // ready, no move, no replay, legalMoves not empty
legalPiles(update, card): number[]

// load-game.ts — 401/404/410 remove the own slot
loadGame(deps: ApiDeps & { storage() }, gameId, handedOver?): Promise<GameAction>  // create | load
readGame(deps, gameId, seatToken): Promise<GameAction>                              // load

// send-move.ts — resends the same body; null once stopped()
sendMove(deps, gameId, seatToken, body, { delays, stopped }): Promise<MoveOutcome | null>
// MoveOutcome: accepted | conflict (update) | lost (status) | rejected | failed

// table-model.ts
interface Cell { count: number; faces: Card[] | null }  // null = face down
interface TableSeat { seat; name; handCount; cells: Cell[] /* by pile */ }
interface TableModel { round; rounds; cardsPerPlayer; pileCount; dealer; toAct; player;
  trumps: (Suit | null)[] /* by pile */; seats: TableSeat[] /* by seat */; hand; scores /* by seat */;
  winners: (number | null)[][] /* [pile][position] */; battle: Battle | null /* pile, leader, leadSuit */;
  result: PileOutcome | null /* Battle & points */ }

// replay.ts
applyEvent(table, event, { view, card }): TableModel   // pure
playStep(table, events, from, context): { table, next, hold } // hold 0: ended, table = view

<SidePanel table={TableModel} />
<Battlefield table={TableModel} placing={{ piles: number[] /* from 1 */, onPlace(pile) }} />
<Hand cards selected disabled onPress(card) />
<StatusLine text />   <Notice text />
<ScoreSheet names rounds totals />          // names, totals by seat; rounds: RoundPoints
<ScoreSheetDialog {...ScoreSheetProps} />
<GameOver {...ScoreSheetProps} ranking player />
<Pawn seat name />   <CardFace card />   <SuitIcon suit decorative? />
```

`GamePage` keys the inner component by game id and takes the kept update once into a ref. The seat
token is kept in a ref from the load, so a move still works (and only removes its own slot) after
the slot changes. `send` runs `sendMove` and dispatches the outcome; `recover` reads after a
rejected move and adopts with source `recovery`. `Reintentar` on a failed load re-runs the load
effect (`attempt`), or `recover` while `move.stage === 'reading'`. The notice expires after 4 s
(`NOTICE_MS`).

Replay: `adopt` applies the first events at once; an effect dispatches `replay-advance` after
`replay.hold` ms. The replay has ended when `state.replay === null` (the table is then
`tableFromView(update.view)`). `table.scores` are the shown totals, growing per pile;
`roundPoints` gets a round when its `round-completed` is shown. `table.toAct` is `null` while
replaying. `update.view` is already the final one during a replay.

In tests each hold needs its own `act`: one long timer advance moves only one step
(`replayed()` in `moves.test.tsx`).

Game over (`over` in `GamePage`): load ready, `update.view.phase === 'game-over'` and no replay. It
replaces the whole page (no header, side panel or hand) and an effect calls `finishSlot`. The sheet's
totals are `table.scores`, so during a replay they grow per pile while rounds appear at their end.

From 768 px the page is a two-column grid with `SidePanel` in the second column.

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
