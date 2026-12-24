// The default strategy has to beat the random baseline clearly at every player count.
import { describe, expect, it } from 'vitest';
import { evaluate } from '@/scripts/lib/evaluation';
import { getStrategy } from '@/src/players';

describe('heuristic-v1 against random-v1', () => {
  it.each([2, 3, 4, 5, 6])('scores more over 200 deals with %i players', (players) => {
    const { meanDifference, standardError } = evaluate({
      a: getStrategy('heuristic-v1'),
      b: getStrategy('random-v1'),
      players,
      deals: 200,
      seed: 'eval',
    });

    expect(meanDifference - 3 * standardError).toBeGreaterThan(0);
  });
});
