import { describe, expect, it } from 'vitest';
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  cardsPerPlayer,
  largestHand,
  maxCardsPerPile,
  pileCount,
  roundCount,
  roundSizes,
} from '@/src/domain/rules';

describe('piles by hand size', () => {
  it.each([
    [3, 2],
    [4, 3],
    [5, 3],
    [6, 3],
    [7, 4],
    [8, 4],
    [9, 5],
    [10, 5],
    [11, 6],
    [12, 6],
  ])('%i cards make %i piles, each holding at most that many', (handSize, piles) => {
    expect(pileCount(handSize)).toBe(piles);
    expect(maxCardsPerPile(handSize)).toBe(piles);
  });

  it.each([2, 13])('rejects a hand of %i cards', (handSize) => {
    expect(() => pileCount(handSize)).toThrow(RangeError);
  });
});

describe('round plan by player count', () => {
  it.each([
    [2, 12, 10],
    [3, 12, 10],
    [4, 12, 10],
    [5, 9, 7],
    [6, 8, 6],
  ])('%i players go up to %i cards over %i rounds', (players, largest, rounds) => {
    expect(largestHand(players)).toBe(largest);
    expect(roundCount(players)).toBe(rounds);
    expect(roundSizes(players)).toEqual(Array.from({ length: rounds }, (_, i) => i + 3));
    expect(cardsPerPlayer(1)).toBe(3);
    expect(cardsPerPlayer(rounds)).toBe(largest);
  });

  it.each([MIN_PLAYERS - 1, MAX_PLAYERS + 1])('rejects %i players', (players) => {
    expect(() => roundCount(players)).toThrow(RangeError);
  });
});
