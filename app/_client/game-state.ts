// The state of the game page: how the load went, the adopted update, the table it shows, its replay,
// the points of each completed round, the selected card, the move in flight and the notice.
import type { Card, GameEvent, PlayerUpdate } from '@/src/domain/types';
import type { MoveRequest } from './api-types';
import { playStep, replayStart } from './replay';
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

/** Where an adopted update came from. A 200 of a move carries the card that was sent. */
export type UpdateSource =
  | { source: 'create' }
  | { source: 'load' }
  | { source: 'move'; card: Card }
  /** The update of a 409 (FR-521). */
  | { source: 'conflict' }
  /** The read after a rejected move (FR-522). */
  | { source: 'recovery' };

/** The move being made. It locks the table until it ends. */
export interface PendingMove {
  /** Captured once: every retry sends it unchanged (FR-519). */
  body: MoveRequest;
  card: Card;
  /**
   * `sending`: in flight or waiting to resend. `failed`: waiting for `Reintentar`. `reading`: the
   * move was rejected and the game is being read again.
   */
  stage: 'sending' | 'failed' | 'reading';
}

/** Why the player has to choose again (FR-521, FR-522). */
export interface Notice {
  kind: 'advanced' | 'rejected';
}

/** The adopted update's events being shown; `null` once its view is on the table. */
export interface Replay {
  /** Index of the first event not yet shown. */
  next: number;
  /** The card of the move the update answers, for the player's `card-placed`. */
  card: Card | null;
  /** How long the table stays as it is, in ms. */
  hold: number;
}

export interface GameState {
  load: LoadState;
  /** The newest update accepted. */
  update: PlayerUpdate | null;
  table: TableModel | null;
  replay: Replay | null;
  roundPoints: RoundPoints;
  selected: Card | null;
  move: PendingMove | null;
  notice: Notice | null;
}

export type GameAction =
  | { type: 'loading' }
  | { type: 'no-access' }
  | { type: 'lost'; status: LostStatus }
  | { type: 'load-failed' }
  /** A `create` or `move` update is replayed; the others show their view at once. */
  | ({ type: 'adopt'; update: PlayerUpdate } & UpdateSource)
  /** Selects the card, or deselects it when it is the selected one. */
  | { type: 'select'; card: Card }
  | { type: 'send'; body: MoveRequest; card: Card }
  | { type: 'send-failed' }
  | { type: 'resend' }
  | { type: 'move-rejected' }
  | { type: 'notice-expired' }
  /** The hold of the replay has passed. */
  | { type: 'replay-advance' };

export const initialGameState: GameState = {
  load: { kind: 'loading' },
  update: null,
  table: null,
  replay: null,
  roundPoints: {},
  selected: null,
  move: null,
  notice: null,
};

/** Whether the player may select a card and place it (FR-515, FR-517). */
export function canAct({ load, update, move, replay }: GameState): boolean {
  return (
    load.kind === 'ready' &&
    move === null &&
    replay === null &&
    (update?.legalMoves.length ?? 0) > 0
  );
}

/** The piles, from 1, where the card may be placed. */
export function legalPiles(update: PlayerUpdate, card: Card | null): number[] {
  return update.legalMoves.filter((move) => move.card === card).map((move) => move.pile);
}

function withStage(state: GameState, stage: PendingMove['stage']): GameState {
  return state.move === null ? state : { ...state, move: { ...state.move, stage } };
}

/** Records each completed round by its number, so recording one twice changes nothing (FR-526). */
export function recordRounds(points: RoundPoints, events: readonly GameEvent[]): RoundPoints {
  const next: Record<number, readonly number[]> = { ...points };
  for (const event of events) {
    if (event.type === 'round-completed') next[event.round] = event.points;
  }
  return next;
}

/**
 * Shows the next events, up to one that holds the table. With none left to hold, the replay ends
 * and the view is shown (FR-525). A round's points are recorded when its event is shown (FR-526).
 */
function play(state: GameState, table: TableModel, next: number, card: Card | null): GameState {
  const { events, view } = state.update!;
  const step = playStep(table, events, next, { view, card });
  const roundPoints = recordRounds(state.roundPoints, events.slice(next, step.next));
  if (step.hold === 0) return { ...state, roundPoints, table: tableFromView(view), replay: null };
  const replay = { next: step.next, card, hold: step.hold };
  return { ...state, roundPoints, table: step.table, replay };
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
      // FR-524: an older update is ignored whole. A move it answered still ends.
      if (state.update !== null && update.version < state.update.version) {
        return state.move === null
          ? state
          : { ...state, load: { kind: 'ready' }, selected: null, move: null };
      }
      // The same answer again must not restart its replay.
      if (state.replay !== null && update.version === state.update?.version) return state;
      const adopted: GameState = {
        ...state,
        load: { kind: 'ready' },
        update,
        replay: null,
        selected: null,
        move: null,
        notice:
          action.source === 'conflict'
            ? { kind: 'advanced' }
            : action.source === 'recovery'
              ? { kind: 'rejected' }
              : null,
      };
      if (action.source === 'create' || action.source === 'move') {
        const card = action.source === 'move' ? action.card : null;
        return play(adopted, replayStart(state.table, update.view), 0, card);
      }
      return {
        ...adopted,
        table: tableFromView(update.view),
        roundPoints: recordRounds(state.roundPoints, update.events),
      };
    }
    case 'select':
      if (!canAct(state) || legalPiles(state.update!, action.card).length === 0) return state;
      return { ...state, selected: state.selected === action.card ? null : action.card };
    case 'send':
      return {
        ...state,
        move: { body: action.body, card: action.card, stage: 'sending' },
        notice: null,
      };
    case 'send-failed':
      return withStage(state, 'failed');
    case 'resend':
      return withStage(state, 'sending');
    case 'move-rejected':
      return withStage(state, 'reading');
    case 'notice-expired':
      return { ...state, notice: null };
    case 'replay-advance':
      return state.replay === null
        ? state
        : play(state, state.table!, state.replay.next, state.replay.card);
  }
}
