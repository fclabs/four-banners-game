import { describe, expect, it } from 'vitest';
import { rankScores } from '@/src/engine/ranking';

describe('rankScores', () => {
  it('sorts by score and then seat, shares tied places and skips the next one', () => {
    expect(rankScores([5, 3, 5])).toEqual([
      { seat: 0, score: 5, place: 1 },
      { seat: 2, score: 5, place: 1 },
      { seat: 1, score: 3, place: 3 },
    ]);
  });

  it('does not change its input', () => {
    const scores = Object.freeze([1, 4, 2]);

    expect(rankScores(scores).map((entry) => entry.seat)).toEqual([1, 2, 0]);
    expect(scores).toEqual([1, 4, 2]);
  });
});
