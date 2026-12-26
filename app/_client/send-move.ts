// Sending one move until it has an answer (FR-508, FR-519 to FR-522).
import type { PlayerUpdate } from '@/src/domain/types';
import { submitMove } from './api';
import type { MoveRequest } from './api-types';
import type { LostStatus } from './game-state';
import type { LoadDeps } from './load-game';
import { removeSlot } from './slot';

/** Waits before each automatic resend (FR-520). */
export const RETRY_DELAYS_MS: readonly number[] = [1_000, 2_000, 4_000];

export type MoveOutcome =
  | { kind: 'accepted'; update: PlayerUpdate }
  | { kind: 'conflict'; update: PlayerUpdate }
  | { kind: 'lost'; status: LostStatus }
  /** 400, 403, 413 or 422: the game has to be read again. */
  | { kind: 'rejected' }
  /** Every send was a transport failure. */
  | { kind: 'failed' };

export interface SendOptions {
  /** One resend per entry; none for a press of `Reintentar`. */
  delays: readonly number[];
  /** True once nobody waits for the answer: no more resends. */
  stopped: () => boolean;
}

/**
 * Sends `body`, unchanged on every resend. A 401, 404 or 410 also removes the game's own slot.
 * `null` when stopped before an answer.
 */
export async function sendMove(
  deps: LoadDeps,
  gameId: string,
  seatToken: string,
  body: MoveRequest,
  { delays, stopped }: SendOptions,
): Promise<MoveOutcome | null> {
  // Called unbound: the browser's function rejects `deps` as `this`.
  const { setTimeout } = deps;
  for (let attempt = 0; ; attempt += 1) {
    const result = await submitMove(deps, gameId, seatToken, body);
    if (result.kind === 'ok') return { kind: 'accepted', update: result.body };
    if (result.kind === 'conflict') return { kind: 'conflict', update: result.update };
    if (result.kind === 'error') {
      const { status } = result;
      if (status === 401 || status === 404 || status === 410) {
        removeSlot(deps.storage(), gameId);
        return { kind: 'lost', status };
      }
      return { kind: 'rejected' };
    }
    const delay = delays[attempt];
    if (delay === undefined) return { kind: 'failed' };
    await new Promise<void>((resolve) => setTimeout(resolve, delay));
    if (stopped()) return null;
  }
}
