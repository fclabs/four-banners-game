# Decisions

## D-001: The status alone classifies an error answer (Iteration 1)

- Context: FR-520 counts a wrong-shape body as a transport failure; FR-508/521/522 act on statuses.
- Decision: a status named for the call gives `{ kind: 'error', status }` and its body is not read.
  Bodies are checked only where the UI uses them: the success status and the 409 `update`.
- Rejected: parsing error bodies, which would turn a proxy's 404 page into endless retries.
- Consequences: `ApiResult` errors carry no `error.code`.

## D-002: Shape checks stop at containers and scalars (Iteration 1)

- Decision: `shape.ts` checks every field of the view and the kind of its entries, but not card
  codes, event payloads or the inner arrays of `piles` and `pileCounts`. `finalRanking` is required
  when `phase` is `game-over`. Extra fields pass.
- Rejected: the Zod response schemas (in `app/api`, which the UI may not import).
- Consequences: deeper content is trusted as sent by the same-origin server.

## D-003: `removeSlot` takes the game id (Iteration 1)

- Decision: it removes the slot only when it holds that game, so no caller can drop another game's
  slot (FR-508). Marking `finished` is `readSlot` + `writeSlot`, with the same check by the caller.

## D-004: Vitest project names `unit` and `ui` (Iteration 1)

- Decision: as named by the plan; `resolve.alias` is repeated per project.
  `vitest.restart.config.ts` and `vitest.sim.config.ts` are unchanged.

## D-005: `ClientDeps` has storage, navigation, fetch and timers, no UUID source (Iteration 2)

- Decision: `newRequestId()` already takes its source as an argument, and nothing sends a move yet.
- Consequences: Iteration 4 calls it directly or adds it to the deps.

## D-006: `Dialog` owns its heading and focus return (Iteration 2)

- Decision: it takes `title` and an `opener` ref, and focuses the opener in the `close` event (Safari
  does not focus a clicked button, so the browser's own restore is not enough). Mounted only while open.

## D-007: Fake timers in component tests through a `jest` global (Iteration 2)

- Context: the VCs ask for fake timers; Testing Library only advances them when `jest` exists.
- Decision: `useFakeClock()` stubs `globalThis.jest.advanceTimersByTime`.
- Rejected: real timers, and hand-written flush helpers.

## D-008: One `adopt` action, and a table model separate from the view (Iteration 3)

- Decision: the state keeps the adopted update and a `TableModel` derived from its view; the
  components render only the model. Rival cells hold `faces: null` until revealed.
- Consequences: Iteration 5 changes the model event by event, then replaces it with
  `tableFromView(update.view)`.

## D-009: The battlefield is a `<table>` (Iteration 3)

- Decision: piles are column headers, seats are row headers, with a fixed layout so that six piles
  fit 390 px. The row's accessible name is on a `role="img"` label inside the header, so that
  `Reparte` and `Juega` stay readable next to it.
- Also: the acting row has `aria-current="true"`, a highlight and the text `Juega`.

## D-010: Move state lives in the reducer; sending is a React-free function (Iteration 4)

- Decision: `move`, `selected` and `notice` are reducer state; `sendMove` does the retries. The
  `adopt` action names its `source` (and the sent card for a move), which sets the notice.
- Consequences: Iteration 5 replays `create` and `move` adoptions only.

## D-011: A failed re-read shows the load-failed screen (Iteration 4)

- Context: FR-522 says a failed read is handled as FR-509.
- Decision: the same full message and `Reintentar` as a failed load; the pending move stays in the
  `reading` stage, so the retry repeats the recovery and still shows the notice.
- Rejected: an inline message that keeps the old table.

## D-012: The notice is separate from the status line, and ends when a move is sent (Iteration 4)

- Decision: the notice is its own `role="alert"`; the status keeps saying what to do. Selecting a
  card does not remove it; sending the next move does.

## D-013: `newRequestId()` is called directly by the game page (Iteration 4)

- Decision: no UUID source in `ClientDeps` (see D-005); VC-517 is covered at `ids.ts`.

## D-014: The replay advances in the reducer, one held step at a time (Iteration 5)

- Decision: each step applies the events up to the next one with a hold, so zero-hold events never
  get a frame of their own; the page only runs the timer. The same version adopted again during a
  replay is ignored.
- Rejected: a timer queue outside React state, which would need its own cancellation.
- Consequences: "replay ended" is `state.replay === null`.

## D-015: The side panel starts with totals and the pile result (Iteration 5)

- Context: the result panel lives in the side panel, and VC-522 reads totals there.
- Decision: `SidePanel` is one element, placed by CSS: a second column from 768 px; below that it
  follows the status line, with the totals hidden.
- Consequences: Iteration 6 adds `Planilla` beside it, not a new panel.

## D-016: Game over is its own screen (Iteration 6)

- Context: FR-530 replaces the table and status line, and shows the score sheet inline.
- Decision: the round line, side panel, hand, `Planilla` button and `Salir` go too; a new heading
  `Fin de la partida` names the screen.
- Rejected: keeping the header and side panel, which would repeat the totals.

## D-017: The sheet's totals row is the server's scores (Iteration 6)

- Decision: it shows `table.scores`, not a sum of the recorded rows (BR-501), so it always agrees
  with the side panel.
- Consequences: during a battle it is ahead of the round rows until the round completes.

## D-018: Score sheet headings cut a long name at three lines (Iteration 7)

- Context: no criterion failed, but in Chrome at 390 px a 40-character name made a heading of up to
  20 lines of two or three letters, and `Ronda` broke in two.
- Decision: a fixed 3.25rem first column and a three-line clamp on names. The full name stays in the
  DOM and on the game-over ranking.
- Rejected: horizontal scroll in the dialog (NFR-501).

## D-019: The fixture takes positional arguments and lives outside `package.json` (Iteration 7)

- Decision: `pnpm tsx scripts/ui-fixture.ts <round|end> <rivals> <name>`, playing the first legal
  move until the target round. It always uses the file store, whatever `STORAGE_DRIVER` says.
- Also: `runCommand` accepts an async command.
