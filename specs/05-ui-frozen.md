# Frozen: Spec 05 — Playable UI (milestone 4)

Source: [05-ui.md](./05-ui.md)
Status: SHIPPED
Frozen: 2026-12-26
PR / commit: https://github.com/fclabs/four-banners-game/pull/7 (merge 135f76b)

## Purpose

The game can be played only with `curl`. This spec delivers the browser UI, so that a person can
start a game against 1 to 5 AI opponents, place cards, watch each battle pile by pile, follow the
score and finish the game, also after a reload. It is the first playable release; the full visual
design is milestone 5.

## What it does
UI guide: [docs/development.md](../docs/development.md). Code: `app/page.tsx`, `app/game/[id]`, `app/_client`.

- `/` creates a game (name ≤ 40, 1–5 rivals, default 3), offers `Continuar partida` for an unfinished slot and shows the rules in a dialog. A failed create or slot write stays on the form with a message.
- `/game/[id]` needs the slot of that game, else says no access without calling the API. A load reads `?since=0` and shows the view at once; the create response is handed over once and replayed.
- The table is a grid: piles as columns with trump banners, AI rows 1..N, the player last. Own cards are face up with positions; rivals show a back with a count; each row has a pawn and its hand count, with names from 768 px.
- A move is select card, then press a legal pile. Only the server's `legalMoves` are offered; no confirmation.
- A move body is captured once. Transport failures (20 s timeout, network, 5xx, wrong shape, unnamed status) resend after 1, 2 and 4 s, then offer `Reintentar` with the move still pending.
- 409 adopts the returned update; 400/403/413/422 re-read the game; 401/404/410 remove the own slot; notices last 4 s. Lower versions are ignored.
- Only create and move responses replay: 600 ms per placement, 3,000 ms per resolved pile with pawns on winning cards, no skip button. Reload, 409 and re-reads show the latest view without replay.
- A side panel shows totals and the pile result; `Planilla` shows round points by round number plus server totals.
- Game over replaces the whole page with the ranking, winner line, inline score sheet and `Nueva partida`, and marks the slot finished.
- The seat token goes only in `Authorization`; no card is shown that an update or sent move did not carry.
- All visible text is Spanish with voseo in `app/_client/copy.ts`; files under `app/` outside `app/api/` import only types from `src/domain` and nothing from `app/api`.

## Public interfaces / data

**API** (per spec 04, unchanged): `POST /api/games`, `GET /api/games/{id}?since=v`,
`POST /api/games/{id}/moves`. All with `cache: 'no-store'`; the last two with
`Authorization: Bearer <seatToken>`.

**Types**: `PlayerUpdate`, `TableView`, `GameEvent`, `LegalMove`, `RankingEntry`, `Card`, `Suit`
imported with `import type` from `@/src/domain/types`. The create response and error body are typed
in `app/_client`.

**Code**: client code in `app/_client/` (CSS Modules; tokens in `app/globals.css`; suits as inline
SVG). Logic that needs no React (API calls, slot, replay steps, card labels) is in React-free modules
with `fetch`, storage, timers and UUID source passed in.

**Card names** (accessible): rank `As`, `Rey`, `Reina`, `Jota`, `10`…`3`, then `de picas`,
`de corazones`, `de diamantes` or `de tréboles`.

**Layout fixture**: `scripts/ui-fixture.ts` plays a game with `GameService` on the file store up to a
given round (or to the end), with a given number of rivals and name, and prints the game id and the
slot value to paste into `localStorage`, so the cases of NFR-501 can be opened in a browser.

**Tests**: `tests/ui/**` in jsdom (which has no `showModal`/`close`: the tests stub them); the full-game tests run against the real API handlers and
`GameService` on the memory store.

## Key decisions
- The slot is one `localStorage` key, `four-banners:game`, `{ gameId, seatToken, finished }`: one remembered game per browser.
- The table model is separate from the server view, so a replay can change it event by event and then take the view.
- Move state and replay live in one reducer; `sendMove`, replay, API and slot are React-free with injected dependencies. "Replay ended" is `state.replay === null`.
- The battlefield is a `<table>` with fixed layout, so six piles fit at 390 px.
- An API error result is classified by status only; the error body is not read.
- Score sheet totals are the server's scores, so during a battle they run ahead of the round rows.
- Client patterns are ported from `la-podrida-game`; no runtime dependency was added.

## Known limits (still true at freeze)
- No horizontal scroll and 44 × 44 px targets at 390 × 844 and 1280 × 800, including 40-character names: later work must keep this.
- At 390 px late rounds scroll vertically, which pushes the status and pile result off screen.
- Layout and browser behaviour were checked only in headless Chrome: no real phone, Safari, Firefox or Edge. CI runs jsdom only, so layout can regress unnoticed.
- Light theme and system fonts only; no motion.
- One human seat; a new game replaces the slot without asking. Served at the root path, same origin.
- The server's limits of [04-service-frozen.md](./04-service-frozen.md) still apply.

## Deliberately excluded
- Milestone 5: Playfair Display and Inter, dark theme and toggle, motion and the 3-second bar, felt polish, resolving-column highlight and leader marker, no vertical scroll at 1280 × 800.
- Not planned: skip button, drag and drop, auto-play, undo, browser end-to-end tooling, polling or push, more than one remembered game, other languages.
