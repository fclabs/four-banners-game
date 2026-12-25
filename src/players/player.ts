import type { AIStrategy, Player } from './types';

/** A player whose moves arrive from outside: the caller has to wait for them. */
export function createHumanPlayer(seat: number, name: string): Player {
  return { seat, name, kind: 'human', requestDecision: () => ({ type: 'await' }) };
}

export function createAiPlayer(seat: number, name: string, strategy: AIStrategy): Player {
  return {
    seat,
    name,
    kind: 'ai',
    requestDecision: ({ view, legalMoves, rng, knowledge }) => ({
      type: 'move',
      moveId: strategy.choose(view, legalMoves, rng, knowledge).id,
    }),
  };
}
