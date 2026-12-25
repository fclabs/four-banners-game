// Whether strategy `a` is better than `b`, on paired deals: the same deal is played once with `a`
// at each seat, so that the luck of the cards cancels out.
import type { AIStrategy } from '@/src/players';
import { playMatch } from './match';
import { createTimingTally, type Timing } from './timing';

export interface DealSummary {
  meanDifference: number;
  standardError: number;
}

export interface EvaluationResult extends DealSummary {
  timing: { a: Timing; b: Timing };
}

/**
 * `deals[d][k]` holds the scores by seat of deal `d` with `a` at seat `k`. A deal's difference is
 * the mean over `k` of the score of seat `k` minus the mean score of the other seats. Needs at
 * least one deal, all with the same number of seats.
 */
export function summarizeDeals(deals: number[][][]): DealSummary {
  const seats = deals[0]!.length;
  // Each difference is kept as an integer numerator over this, so that equal sides give exactly 0.
  const divisor = seats * (seats - 1);
  const numerators = deals.map((games) =>
    games.reduce((sum, scores, k) => {
      const table = scores.reduce((total, score) => total + score, 0);
      return sum + seats * scores[k]! - table;
    }, 0),
  );
  const count = numerators.length;
  const sum = numerators.reduce((total, numerator) => total + numerator, 0);
  const mean = sum / count;
  const squares = numerators.reduce((total, numerator) => total + (numerator - mean) ** 2, 0);
  return {
    meanDifference: sum / (count * divisor),
    standardError: count === 1 ? 0 : Math.sqrt(squares / (count - 1) / count) / divisor,
  };
}

export function evaluate(input: {
  a: AIStrategy;
  b: AIStrategy;
  players: number;
  deals: number;
  seed: string;
}): EvaluationResult {
  const { a, b, players, deals, seed } = input;
  const timing = { a: createTimingTally(), b: createTimingTally() };
  const scores = Array.from({ length: deals }, (_, deal) =>
    Array.from({ length: players }, (_, k) => {
      const match = playMatch({
        strategies: Array.from({ length: players }, (_, seat) => (seat === k ? a : b)),
        seed: `${seed}:${deal}`,
        gameId: `game-${deal}`,
      });
      match.decisionMs.forEach((times, seat) => (seat === k ? timing.a : timing.b).add(times));
      return match.scores;
    }),
  );
  return { ...summarizeDeals(scores), timing: { a: timing.a.result(), b: timing.b.result() } };
}
