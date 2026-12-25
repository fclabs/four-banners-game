// Plays one full game between strategies, handing each only what its seat may know.
import type { RevealedPile, SeatInfo } from '@/src/domain/types';
import {
  applyMove,
  createGame,
  currentActor,
  deriveRng,
  legalMoves,
  resolveBattle,
  tableViewFor,
} from '@/src/engine';
import { createAiPlayer, extendHistory, type AIStrategy } from '@/src/players';

export interface MatchResult {
  /** By seat. */
  scores: number[];
  /** By seat, one entry per decision. */
  decisionMs: number[][];
}

/** The same strategy, noting how long each choice takes. */
function timed(strategy: AIStrategy, times: number[]): AIStrategy {
  return {
    name: strategy.name,
    choose(view, moves, rng, knowledge) {
      const start = performance.now();
      const move = strategy.choose(view, moves, rng, knowledge);
      times.push(performance.now() - start);
      return move;
    },
  };
}

export function playMatch(input: {
  /** By seat. */
  strategies: AIStrategy[];
  seed: string;
  gameId: string;
}): MatchResult {
  const { strategies, seed, gameId } = input;
  const decisionMs = strategies.map((): number[] => []);
  const seats = strategies.map(({ name }, seat): SeatInfo => ({
    name: `Seat ${seat}`,
    kind: 'ai',
    strategy: name,
  }));
  const players = strategies.map((strategy, seat) =>
    createAiPlayer(seat, seats[seat]!.name, timed(strategy, decisionMs[seat]!)),
  );

  let { state } = createGame({ gameId, seats, seed });
  let history: RevealedPile[] = [];
  for (let seat = currentActor(state); seat !== null; seat = currentActor(state)) {
    const decision = players[seat]!.requestDecision({
      view: tableViewFor(state, seat),
      legalMoves: legalMoves(state, seat),
      rng: deriveRng(seed, 'ai', seat, state.round, state.placements.length),
      knowledge: { history, resolveBattle },
    });
    if (decision.type !== 'move') {
      throw new Error(`AI seat ${seat} did not move`);
    }
    const transition = applyMove(state, seat, decision.moveId);
    state = transition.state;
    history = extendHistory(history, transition.events);
  }
  return { scores: state.scores, decisionMs };
}
