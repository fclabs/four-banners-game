import { describe, expect, it } from 'vitest';
import { SUITS, type Card, type Suit } from '@/src/domain/cards';
import { resolveBattle } from '@/src/engine/battle';
import { deepFreeze } from '../support/freeze';

const TRUMP: Suit = 'H';

function winnersOf(pile: Card[][], trump: Suit = TRUMP, leader = 0): (number | null)[] {
  return resolveBattle([pile], trump, leader).piles[0]!.positions.map((p) => p.winner);
}

describe('resolveBattle', () => {
  it('resolves the example of the rules and passes the lead to the next pile', () => {
    const [ana, ben, carla] = [0, 1, 2];
    const piles: Card[][][] = [
      [
        ['9S', '4H', 'KC'],
        ['QS', 'AS'],
        ['AD', '7H', '5C'],
      ],
      [['AC'], ['3D'], ['4D']],
    ];

    expect(resolveBattle(piles, TRUMP, ana)).toEqual({
      piles: [
        {
          pile: 1,
          leader: ana,
          leadSuit: 'S',
          trump: 'H',
          positions: [
            { position: 1, winner: ben },
            { position: 2, winner: carla },
            { position: 3, winner: null },
          ],
          points: [0, 1, 1],
          nextLeader: carla,
        },
        {
          pile: 2,
          leader: carla,
          // Carla's diamond sets the lead suit; no heart is played.
          leadSuit: 'D',
          trump: 'H',
          positions: [{ position: 1, winner: carla }],
          points: [0, 0, 1],
          nextLeader: null,
        },
      ],
      points: [0, 1, 2],
    });
  });

  it.each<[string, Card]>([
    ['the trump suit', '3H'],
    ['the lead suit', '3S'],
    ['another suit', '3D'],
  ])('gives nobody a lone card of %s', (_, card) => {
    // Position 2 holds only seat 1's card.
    expect(winnersOf([['3C'], ['4C', card]])).toEqual([1, null]);
  });

  it('lets a low trump beat a higher card of the lead suit, and picks the highest trump', () => {
    expect(winnersOf([['AS'], ['3H'], ['KS']])).toEqual([1]);
    expect(winnersOf([['AS'], ['9H'], ['10H']])).toEqual([2]);
  });

  it.each(SUITS)('applies the trump to all six piles (%s)', (trump) => {
    const lead: Suit = trump === 'S' ? 'H' : 'S';
    // Seat 0 leads every pile with a high card; seat 1 answers with the lowest trump.
    const pile: Card[][] = [[`A${lead}`], [`3${trump}`]];
    const { piles } = resolveBattle([pile, pile, pile, pile, pile, pile], trump, 1);

    expect(piles.map((p) => [p.trump, p.positions[0]!.winner])).toEqual(
      Array.from({ length: 6 }, () => [trump, 1]),
    );
  });

  describe('next leader', () => {
    const lastPile: Card[][] = [['3C'], ['4C'], ['5C']];

    it('is, in a three-way tie, the tied seat that won latest', () => {
      // Seat 0 wins position 1, seat 2 position 2 and seat 1 position 3.
      const pile: Card[][] = [
        ['AS', '3S', '3D'],
        ['4S', '4S', '5S'],
        ['5S', '6S', '4D'],
      ];
      const [first] = resolveBattle([pile, lastPile], TRUMP, 0).piles;

      expect(first!.positions.map((p) => p.winner)).toEqual([0, 2, 1]);
      expect(first!.points).toEqual([1, 1, 1]);
      expect(first!.nextLeader).toBe(1);
    });

    it('ignores a later position that only one seat reaches', () => {
      const pile: Card[][] = [
        ['AS', '3S'],
        ['4S', '4S', 'AS'],
      ];
      const lastOfTwo: Card[][] = [['3C'], ['4C']];
      const [first] = resolveBattle([pile, lastOfTwo], TRUMP, 0).piles;

      expect(first!.positions.map((p) => p.winner)).toEqual([0, 1, null]);
      expect(first!.points).toEqual([1, 1]);
      expect(first!.nextLeader).toBe(1);
    });

    it('is not the latest winner when that seat has fewer points', () => {
      const pile: Card[][] = [
        ['AS', 'KS', '3S'],
        ['4S', '4S', '5S'],
        ['5S', '6S', '4S'],
      ];
      const [first] = resolveBattle([pile, lastPile], TRUMP, 0).piles;

      expect(first!.positions.map((p) => p.winner)).toEqual([0, 0, 1]);
      expect(first!.points).toEqual([2, 1, 0]);
      expect(first!.nextLeader).toBe(0);
    });
  });

  const pile: Card[][] = [['3S'], ['4S']];
  it.each<[string, Card[][][], Suit, number]>([
    ['no piles', [], TRUMP, 0],
    ['a pile with a seat missing', [pile, [['5S']]], TRUMP, 0],
    ['a pile with a seat too many', [pile, [['5S'], ['6S'], ['7S']]], TRUMP, 0],
    ['an empty list in pile 1', [[['3S'], []]], TRUMP, 0],
    ['an empty list in a later pile', [pile, [[], ['5S']]], TRUMP, 0],
    ['one seat', [[['3S']]], TRUMP, 0],
    ['a trump that is no suit', [pile], 'X' as Suit, 0],
    ['a negative leader', [pile], TRUMP, -1],
    ['a leader past the last seat', [pile], TRUMP, 2],
    ['a fractional leader', [pile], TRUMP, 0.5],
  ])('throws RangeError for %s', (_, piles, trump, leader) => {
    expect(() => resolveBattle(piles, trump, leader)).toThrow(RangeError);
  });

  it('does not change its input', () => {
    const piles: Card[][][] = [
      [
        ['9S', '4H'],
        ['QS', 'AS'],
      ],
      [['AC'], ['3D']],
    ];
    const before = structuredClone(piles);

    expect(() => resolveBattle(deepFreeze(piles), TRUMP, 0)).not.toThrow();
    expect(piles).toEqual(before);
  });
});
