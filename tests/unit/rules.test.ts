import { describe, expect, it } from 'vitest';
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  largestHand,
  maxCardsPerPile,
  pileCount,
  roundSizes,
} from '@/src/domain/rules';

describe('piles by hand size', () => {
  it.each([
    [3, 2, 2],
    [4, 3, 2],
    [5, 3, 3],
    [6, 3, 3],
    [7, 4, 4],
    [8, 4, 4],
    [9, 5, 5],
    [10, 5, 5],
    [11, 6, 6],
    [12, 6, 6],
  ])('%i cards make %i piles of at most %i cards', (handSize, piles, max) => {
    expect(pileCount(handSize)).toBe(piles);
    expect(maxCardsPerPile(handSize)).toBe(max);
  });

  it.each([2, 13])('rejects a hand of %i cards', (handSize) => {
    expect(() => pileCount(handSize)).toThrow(RangeError);
  });
});

describe('round plan by player count', () => {
  it.each([
    [2, 12, 10],
    [3, 12, 9],
    [4, 12, 8],
    [5, 9, 5],
    [6, 8, 6],
  ])('%i players, up to %i cards, play %i full rounds', (players, largest, rounds) => {
    expect(largestHand(players)).toBe(largest);
    expect(roundSizes(players)).toEqual(Array.from({ length: rounds }, (_, i) => i + 3));
    expect(rounds % players).toBe(0);
  });

  it.each([
    [2, [3, 12]],
    [3, [3, 8, 12]],
    [4, [3, 6, 9, 12]],
    [5, [3, 5, 6, 8, 9]],
    [6, [3, 4, 5, 6, 7, 8]],
  ])('a short game of %i players deals %j', (players, sizes) => {
    expect(roundSizes(players, 'short')).toEqual(sizes);
  });

  it.each([MIN_PLAYERS - 1, MAX_PLAYERS + 1])('rejects %i players', (players) => {
    expect(() => roundSizes(players)).toThrow(RangeError);
  });
});
