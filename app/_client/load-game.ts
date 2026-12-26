// Reading a game with the remembered token (FR-506 to FR-509).
import type { PlayerUpdate } from '@/src/domain/types';
import { type ApiDeps, getUpdate } from './api';
import type { GameAction } from './game-state';
import { readSlot, removeSlot } from './slot';

export interface LoadDeps extends ApiDeps {
  storage: () => Storage | null;
}

/**
 * Reads the game and says what the page does next. `handedOver` is the 201 update of a game just
 * created, used in place of a request. A 401, 404 or 410 also removes the game's own slot.
 */
export async function loadGame(
  deps: LoadDeps,
  gameId: string,
  handedOver: PlayerUpdate | null = null,
): Promise<GameAction> {
  const slot = readSlot(deps.storage());
  if (slot === null || slot.gameId !== gameId) return { type: 'no-access' };
  if (handedOver !== null) return { type: 'adopt', update: handedOver, source: 'create' };
  return readGame(deps, gameId, slot.seatToken);
}

/** Reads the whole game (`since=0`) with a token already known (FR-507 to FR-509). */
export async function readGame(
  deps: LoadDeps,
  gameId: string,
  seatToken: string,
): Promise<GameAction> {
  const result = await getUpdate(deps, gameId, seatToken, 0);
  if (result.kind === 'ok') return { type: 'adopt', update: result.body, source: 'load' };
  if (result.kind === 'error') {
    const { status } = result;
    if (status === 401 || status === 404 || status === 410) {
      // Read again: the slot may hold another game by now.
      removeSlot(deps.storage(), gameId);
      return { type: 'lost', status };
    }
  }
  return { type: 'load-failed' };
}
