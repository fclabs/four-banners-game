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
