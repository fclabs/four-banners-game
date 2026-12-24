// Plays whole games with random legal moves, for tests that must hold at every step.
import type { GameEvent, GameState, SeatInfo } from '@/src/domain/types';
import { applyMove, createGame, currentActor, deriveRng, legalMoves } from '@/src/engine';

export interface GameStep {
  /** `null` for the step that creates the game. */
  before: GameState | null;
  move: { seat: number; id: string } | null;
  state: GameState;
  events: GameEvent[];
}

export function seatsFor(players: number): SeatInfo[] {
  return Array.from({ length: players }, (_, seat) => ({
    name: `Player ${seat}`,
    kind: seat === 0 ? 'human' : 'ai',
    strategy: seat === 0 ? null : 'random',
  }));
}

/**
 * Yields the creation of a game, then every placement until it is over. The game and the moves
 * depend only on `players` and `seed`.
 */
export function* playRandomGame(players: number, seed: string): Generator<GameStep, void> {
  const choices = deriveRng(seed, 'test-moves');
  const created = createGame({ gameId: 'game-1', seats: seatsFor(players), seed });
  yield { before: null, move: null, ...created };

  let state = created.state;
  for (let seat = currentActor(state); seat !== null; seat = currentActor(state)) {
    const moves = legalMoves(state, seat);
    const id = moves[choices.int(0, moves.length - 1)]!.id;
    const transition = applyMove(state, seat, id);
    yield { before: state, move: { seat, id }, ...transition };
    state = transition.state;
  }
}
