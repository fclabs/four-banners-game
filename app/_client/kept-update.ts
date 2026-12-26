// The 201 update of a new game, handed from `/` to the game page in memory (FR-502).
import type { PlayerUpdate } from '@/src/domain/types';

let kept: { gameId: string; update: PlayerUpdate } | null = null;

/** Keeps `update` for `gameId`, replacing any earlier one. */
export function keepUpdate(gameId: string, update: PlayerUpdate): void {
  kept = { gameId, update };
}

/** The kept update if it is `gameId`'s, else `null`. Drops it either way: it is used once. */
export function takeKeptUpdate(gameId: string): PlayerUpdate | null {
  const current = kept;
  kept = null;
  return current?.gameId === gameId ? current.update : null;
}
