// What the human in seat 0 is told about a game.
import type { GameState, PlayerUpdate } from '@/src/domain/types';
import { rankScores, tableViewFor } from '@/src/engine';

export const HUMAN_SEAT = 0;

/** The table as seat 0 sees it, with the final ranking once the game is over. */
export function playerViewFor(state: GameState): PlayerUpdate['view'] {
  const view = tableViewFor(state, HUMAN_SEAT);
  return state.phase === 'game-over' ? { ...view, finalRanking: rankScores(state.scores) } : view;
}
