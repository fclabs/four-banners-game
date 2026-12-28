// Games for the page tests: real ones played through `api.ts`, and hand-made updates.
import { createGame, submitMove } from '@/app/_client/api';
import { writeSlot } from '@/app/_client/slot';
import type { PlayerUpdate } from '@/src/domain/types';
import type { InProcessApi } from './in-process-api';

/**
 * Creates a game, remembers it, and plays the first legal move until `rounds` rounds are complete.
 * The recorded calls are then cleared.
 */
export async function startGame(api: InProcessApi, rounds = 0, aiCount = 2) {
  const deps = { fetch: api.fetch, setTimeout, clearTimeout };
  const created = await createGame(deps, { humanName: 'Ana', aiCount });
  if (created.kind !== 'ok') throw new Error(created.kind);
  const { gameId, seatToken } = created.body;
  let update: PlayerUpdate = created.body.update;
  while (update.view.round <= rounds) {
    const moved = await submitMove(deps, gameId, seatToken, {
      version: update.version,
      moveId: update.legalMoves[0]!.id,
      clientRequestId: `move-${update.version}`,
    });
    if (moved.kind !== 'ok') throw new Error(moved.kind);
    update = moved.body;
  }
  writeSlot(localStorage, { gameId, seatToken, finished: false });
  api.calls.length = 0;
  return { gameId, seatToken, update };
}

/** An update of game `g`: round 1, three cards, the player and one rival, nothing placed. */
export function makeUpdate(view: Partial<PlayerUpdate['view']> = {}, version = 1): PlayerUpdate {
  const seats = view.seats ?? [
    { name: 'Ana', kind: 'human' as const, strategy: null },
    { name: 'Bruno', kind: 'ai' as const, strategy: 'random-v1' },
  ];
  const pileCount = view.pileCount ?? 2;
  return {
    version,
    events: [],
    legalMoves: [],
    view: {
      gameId: 'g',
      seat: 0,
      seats,
      phase: 'positioning',
      round: 1,
      rounds: 10,
      cardsPerPlayer: 3,
      pileCount,
      maxPerPile: 2,
      dealer: 1,
      toAct: 0,
      trump: 'S',
      hand: ['AS', '10H', '4C'],
      piles: Array.from({ length: pileCount }, () => []),
      pileCounts: seats.map(() => Array.from({ length: pileCount }, () => 0)),
      handCounts: seats.map(() => 3),
      placements: [],
      scores: seats.map(() => 0),
      ...view,
    },
  };
}

export function seatsNamed(...names: string[]): PlayerUpdate['view']['seats'] {
  return names.map((name, seat) => ({
    name,
    kind: seat === 0 ? 'human' : 'ai',
    strategy: seat === 0 ? null : 'random-v1',
  }));
}
