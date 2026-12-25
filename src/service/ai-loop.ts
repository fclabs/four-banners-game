// Applies moves and plays the AI seats. An AI is handed only what a player in its seat could know:
// its view, its legal moves, the piles revealed so far, the battle rules and its own random stream.
import type { GameEvent, GameState, RevealedPile } from '@/src/domain/types';
import {
  applyMove,
  currentActor,
  deriveRng,
  legalMoves,
  resolveBattle,
  tableViewFor,
} from '@/src/engine';
import { extendHistory, getStrategy } from '@/src/players';
import type { Commit } from '@/src/state/schemas';

/** What the moves of one version add up to: the parts of its commit that the game decides. */
export interface Progress {
  state: GameState;
  /** The revealed piles of all past rounds. */
  history: RevealedPile[];
  events: GameEvent[];
  moves: Commit['moves'];
}

/** `progress` after `seat` plays `moveId`. Throws the engine's `IllegalMoveError`. */
export function playTurn(progress: Progress, seat: number, moveId: string): Progress {
  const { state, events } = applyMove(progress.state, seat, moveId);
  return {
    state,
    history: extendHistory(progress.history, events),
    events: [...progress.events, ...events],
    moves: [...progress.moves, { seat, moveId }],
  };
}

/** The move the strategy stored for `seat` makes. */
function chooseMove({ state, history }: Progress, seat: number): string {
  const { seed, seats, round, placements } = state;
  const name = seats[seat]!.strategy;
  if (name === null) throw new Error(`AI seat ${seat} has no strategy`);
  return getStrategy(name).choose(
    tableViewFor(state, seat),
    legalMoves(state, seat),
    deriveRng(seed, 'ai', seat, round, placements.length),
    { history, resolveBattle },
  ).id;
}

/** Plays AI seats in turn until a human is to act or the game is over. */
export function runAiLoop(start: Progress): Progress {
  let progress = start;
  let seat = currentActor(progress.state);
  while (seat !== null && progress.state.seats[seat]!.kind === 'ai') {
    progress = playTurn(progress, seat, chooseMove(progress, seat));
    seat = currentActor(progress.state);
  }
  return progress;
}
