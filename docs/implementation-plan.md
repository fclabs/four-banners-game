# Four Banners: implementation plan

> High-level roadmap, not a spec. Each milestone in §8 gets its own spec before it is built.
> Rules: [`four-banners-rules.md`](./four-banners-rules.md). Reference project: `la-podrida-game`.

## 1. Scope

- One human against **1 to 5 AI opponents** (2 to 6 seats), played in the browser.
- The server is authoritative: it holds the state, lists the legal moves and validates each one. The browser only renders and sends a move id.
- Games are saved after every move and survive a reload.
- AI players sit behind one interface, so stronger ones can be added without touching the engine, protocol or UI.

Out of scope for the first release: human vs human, accounts, real-time push, statistics page, trained ML models.

### What the player counts imply

| Opponents | Seats | Cards per round | Rounds | Most piles |
|---|---|---|---|---|
| 1 to 3 | 2 to 4 | 3 to 12 | 10 | 6 |
| 4 | 5 | 3 to 9 | 7 | 5 |
| 5 | 6 | 3 to 8 | 6 | 4 |

## 2. Stack and layout

Same as La Podrida: TypeScript (strict), Next.js App Router, React, Zod, Vitest, pnpm, CSS Modules, one Docker container with a filesystem store.

```
app/            pages, app/_client (React), app/api (HTTP, Zod, auth)
src/domain/     cards, rules tables, types
src/engine/     setup, positioning, battle, views, seeded RNG
src/players/    Player, AIStrategy, registry, strategies/
src/service/    game service, AI loop, player view, replay
src/state/      commits (ported from La Podrida)
src/storage/    object store: memory and file drivers (ported)
scripts/        simulator, strategy evaluation
```

Dependencies point inward, enforced by the same lint rule as La Podrida: `engine` and `players` import only `domain`; only `state` and `storage` do I/O; the UI imports only types.

Scoring is one point per position won, so it lives in the engine. There is no separate score engine.

## 3. Game engine

Pure and deterministic: no I/O, no clock, no ambient randomness.

```ts
createGame({ gameId, seats, seed }): Transition
currentActor(state): number | null
legalMoves(state, seat): LegalMove[]          // "place:QH:3" = card QH into pile 3
applyMove(state, seat, moveId): Transition    // { state, events }; never mutates
tableViewFor(state, seat): TableView          // hides what the seat may not see
resolveBattle(piles, trumps, leader): BattleResult
```

**Flow of a round**

1. Shuffle the four 2s into trumps #1 to #4, shuffle the other 48 cards, deal.
2. **Positioning:** turns go around from the dealer's left, one card per turn.
3. **Battle:** needs no decisions, so the engine resolves every pile as soon as the last card is placed.
4. Add the points, pass the deal and start the next round, or end the game.

The only phases are `positioning` and `game-over`.

**Legal placement:** the pile is below its maximum, and the cards left after placing are still enough to fill every empty pile.

**Randomness:** a secret per-game seed with separate streams for dealing and for AI choices (the La Podrida scheme). Changing an AI never changes the cards.

**Tests**
- The example in the rules (Ana, Ben, Carla) as a golden test.
- Tables for piles, limits and rounds at every player count.
- Thousands of simulated games checking: cards are conserved, every pile ends non-empty and within limits, a legal move always exists, and the same seed gives the same game.

## 4. AI abstraction

```ts
interface AIStrategy {
  name: string;   // versioned, e.g. "heuristic-v1"
  choose(view: PlayerView, moves: LegalMove[], rng: Rng, knowledge: Knowledge): LegalMove;
}
```

- A strategy gets only what its seat is allowed to know, never the game state.
- A registry maps names to strategies. Each game stores the names it was created with, so a new default never changes a game in progress.
- `knowledge` carries what a player could remember or work out: its the public placement order, past revealed piles and the battle rules as plain functions.

**Ladder**

| Version | Idea | When |
|---|---|---|
| `random-v1` | Uniform over legal moves | First release, test baseline |
| `heuristic-v1` | Spread strong cards by trump suit and position; decide which piles to contest | First release, default opponent |
| `montecarlo-v1` | Sample the unseen cards many times, simulate each candidate placement, keep the best | Milestone 7 |
| learned model | Trained offline from simulated games | Later, only if worth it |

**Improving over time:** a script plays two strategies on the same deals with rotated seats and reports the score difference. A new strategy becomes the default only if it beats the current one there and fits the time budget (target: 50 ms per decision).

## 5. Communication protocol

JSON over HTTP, no WebSockets. One request applies the human's move, lets the AIs play until it is the human's turn again, and saves **one commit**.

| Method and path | Purpose | Body |
|---|---|---|
| `POST /api/games` | New game; returns `gameId`, `seatToken`, first update | `{ humanName, aiCount: 1..5 }` |
| `GET /api/games/{id}?since=v` | Current update, plus events after version `v` | |
| `POST /api/games/{id}/moves` | Play a move | `{ version, moveId, clientRequestId }` |

```ts
PlayerUpdate = { version, events, view, legalMoves }
```

- **Auth:** a random seat token sent as `Bearer`; only its hash is stored.
- **Concurrency:** a stale `version` returns 409 with the fresh update; resending the same `clientRequestId` returns the original result.
- **Errors:** `{ error: { code, message } }` with 400, 401, 403, 404, 409, 410, 413, 422, 500, as in La Podrida.

**Events**, which drive the animations:

| Event | Carries |
|---|---|
| `game-started` | seats, round plan |
| `round-started` | dealer, cards per player, trumps (no hands) |
| `card-placed` | seat, pile, position (**never the card**) |
| `pile-revealed` | pile, every seat's cards, leader, lead suit |
| `position-resolved` | pile, position, winner or none |
| `pile-completed` | points per seat, next leader |
| `round-completed` | round points, totals |
| `game-over` | ranking |

**Hidden information:** the view holds your hand, **your own piles with their cards**, the pile counts of every seat, the trumps and the scores. It never holds another seat's hand or unrevealed pile cards, undealt cards or the seed. API tests check every response for leaks. AI strategies get the same view, so they also see their own piles.

The last placement returns the whole battle and the next round's deal in one response, so the client plays the battle events through before showing the new hand.

## 6. Web UI

Screens, layout and interaction are detailed in [`ui-design.md`](./ui-design.md).

**Carried over from La Podrida:** design tokens (felt, accent, card faces), Playfair Display and Inter, light and dark themes with a toggle, inline SVG suits, felt table surface, seat avatars and badges, primary/secondary/tertiary buttons, native dialogs, copy in one file, 44 px touch targets, reduced-motion support, CSS-only responsive layout.

**New for Four Banners**

- **Language:** Spanish.
- **Pages:** `/` (name, number of opponents, rules dialog) and `/game/[id]`.
- **Trump banners:** one column header per pile showing its trump suit; piles 5 and 6 read "no trump".
- **Battlefield:** a grid with piles as columns and players as rows; your cells show your cards in position order, and rivals' cells are face-down stacks with a count. It replaces La Podrida's oval seating, which would not fit several piles per player on a phone (up to 6 piles with 4 seats, 4 piles with 6 seats).
- **Placing:** pick a card, then tap a highlighted pile. Only legal piles are enabled. No drag-and-drop at first.
- **Battle:** piles resolve one at a time on the battlefield, with no buttons. A pile turns face up, a marker in the winner's colour (their pawn) is put on each position won, the result stays for **3 seconds** and the next pile starts. Resolved piles stay face up with their markers until the round ends.
- **Scores:** points per round and totals, then a final ranking with shared places.

## 7. Persistence and image delivery

Port La Podrida's object store, commit layout, optimistic concurrency and retention job. CI is the same (typecheck, lint, tests, simulation, build). The pipeline ends by publishing the Docker image to the GitHub Container Registry (GHCR), on `main` and version tags, as in La Podrida. The image keeps its data in a `/data` volume.

Running the image is handled by a separate repository and is out of scope here.

## 8. Milestones

Each one is a spec, then plan, build and verification.

| # | Milestone | Done when |
|---|---|---|
| 0 | Scaffold | Tooling, lint boundaries and CI pass on an empty app |
| 1 | Domain and engine | Rules example and tables pass; simulated games finish at all player counts |
| 2 | Players and first AIs | `random-v1` and `heuristic-v1` play full games in the simulator; heuristic beats random |
| 3 | Storage, service and protocol | A full game runs over the API, resumes after restart, leaks nothing |
| 4 | Playable UI | A person finishes a game in the browser against 1 to 5 opponents |
| 5 | Visual design and battle animation | La Podrida look, both themes, phone to desktop without horizontal scroll |
| 6 | Image delivery | The pipeline publishes the image to GHCR, and it starts locally with a `/data` volume |
| 7 | Stronger AI | `montecarlo-v1` beats `heuristic-v1` in paired evaluation within the time budget |

The order gets rules correct first, then a playable game, then polish and strength. Milestones 6 and 7 are independent of each other.

## 9. Risks

| Risk | Mitigation |
|---|---|
| Battlefield unreadable on phones: 6 piles, with your own cards shown | Prototype the grid early in milestone 4 |
| Long games (10 rounds, 75 placements by the human at 2 to 4 seats) feel slow | Short animations besides the 3-second result pause; resume works |
| Heuristic AI feels weak in a hidden-placement game | Keep the strategy interface and evaluation script from milestone 2 |

## 10. Decisions

| Topic | Decision |
|---|---|
| UI language | Spanish |
| Own placed cards | Visible to their owner, human or AI (rules updated) |
| Battle playback | Automatic, 3 seconds per pile result, pawn markers, no buttons |
| AI difficulty choice | Not now; possible later with several levels or settings |
| Delivery | Docker image on GHCR; deployment lives in another repository |
