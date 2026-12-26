// The state of the game page: how the load went, the adopted update, the table it shows and the
// points of each completed round.
import type { GameEvent, PlayerUpdate } from '@/src/domain/types';
import { tableFromView, type TableModel } from './table-model';

/** A status after which the game cannot be played from this browser (FR-508). */
export type LostStatus = 401 | 404 | 410;

export type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'no-access' }
  | { kind: 'lost'; status: LostStatus }
  | { kind: 'failed' };

/** Points by seat, by round number. */
export type RoundPoints = Readonly<Record<number, readonly number[]>>;

export interface GameState {
  load: LoadState;
  /** The newest update accepted. */
  update: PlayerUpdate | null;
  table: TableModel | null;
  roundPoints: RoundPoints;
}

export type GameAction =
  | { type: 'loading' }
  | { type: 'no-access' }
  | { type: 'lost'; status: LostStatus }
  | { type: 'load-failed' }
  /** Shows the update's view at once, without replay. */
  | { type: 'adopt'; update: PlayerUpdate };

export const initialGameState: GameState = {
  load: { kind: 'loading' },
  update: null,
  table: null,
  roundPoints: {},
};

/** Records each completed round by its number, so recording one twice changes nothing (FR-526). */
export function recordRounds(points: RoundPoints, events: readonly GameEvent[]): RoundPoints {
  const next: Record<number, readonly number[]> = { ...points };
  for (const event of events) {
    if (event.type === 'round-completed') next[event.round] = event.points;
  }
  return next;
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'loading':
      return { ...state, load: { kind: 'loading' } };
    case 'no-access':
      return { ...state, load: { kind: 'no-access' } };
    case 'lost':
      return { ...state, load: { kind: 'lost', status: action.status } };
    case 'load-failed':
      return { ...state, load: { kind: 'failed' } };
    case 'adopt': {
      const { update } = action;
      // FR-524: an older update is ignored whole.
      if (state.update !== null && update.version < state.update.version) return state;
      return {
        load: { kind: 'ready' },
        update,
        table: tableFromView(update.view),
        roundPoints: recordRounds(state.roundPoints, update.events),
      };
    }
  }
}
