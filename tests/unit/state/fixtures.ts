// Stored documents built from real engine games.
import type { CommitBody, GameMeta } from '@/src/state/schemas';
import { createGame, applyMove, currentActor, legalMoves } from '@/src/engine';
import type { SeatInfo } from '@/src/domain/types';

export const GAME_ID = 'abcdefghijklmnopqrstuvwx23';
export const SEED = 'secret-seed-5150';
export const TOKEN_HASH = 'ab'.repeat(32);
export const AT = '2026-12-25T10:30:00.000Z';

export const SEATS: SeatInfo[] = [
  { name: 'Ana', kind: 'human', strategy: null },
  { name: 'Bot', kind: 'ai', strategy: 'heuristic-v1' },
];

export function meta(gameId = GAME_ID): GameMeta {
  return {
    schemaVersion: 1,
    gameId,
    engineVersion: 1,
    createdAt: AT,
    seats: SEATS,
    seatTokenHashes: [TOKEN_HASH, null],
  };
}

export function initialBody(gameId = GAME_ID): CommitBody {
  const { state, events } = createGame({ gameId, seats: SEATS, seed: SEED });
  return { version: 0, at: AT, clientRequestId: null, moves: [], events, state, history: [] };
}

/** The commit after `previous` with the first legal move of whoever is to act. */
export function nextBody(previous: CommitBody, clientRequestId = 'request'): CommitBody {
  const seat = currentActor(previous.state)!;
  const moveId = legalMoves(previous.state, seat)[0]!.id;
  const { state, events } = applyMove(previous.state, seat, moveId);
  return {
    version: previous.version + 1,
    at: AT,
    clientRequestId,
    moves: [{ seat, moveId }],
    events,
    state,
    history: previous.history,
  };
}
