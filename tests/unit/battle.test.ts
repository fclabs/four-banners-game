import { describe, expect, it } from 'vitest';
import { SUITS, type Card, type Suit } from '@/src/domain/cards';
import { resolveBattle } from '@/src/engine/battle';

// Trumps of piles 1 to 4.
const TRUMPS: Suit[] = ['H', 'S', 'D', 'C'];

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

function winnersOf(pile: Card[][], trumps: Suit[], leader = 0): (number | null)[] {
  return resolveBattle([pile], trumps, leader).piles[0]!.positions.map((p) => p.winner);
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

    expect(resolveBattle(piles, TRUMPS, ana)).toEqual({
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
          // Carla's diamond sets the lead suit; the trump of pile 2 (spades) is not played.
          leadSuit: 'D',
          trump: 'S',
          positions: [{ position: 1, winner: carla }],
          points: [0, 0, 1],
          nextLeader: null,
        },
      ],
      points: [0, 1, 2],
    });
  });

  it('gives a lone card its position, whatever its suit', () => {
    const pile: Card[][] = [['3S'], ['4S', '3D']];
    expect(winnersOf(pile, TRUMPS)).toEqual([1, 1]);
  });

  it('lets a low trump beat a higher card of the lead suit, and picks the highest trump', () => {
    expect(winnersOf([['AS'], ['3H'], ['KS']], TRUMPS)).toEqual([1]);
    expect(winnersOf([['AS'], ['9H'], ['10H']], TRUMPS)).toEqual([2]);
  });

  it.each(SUITS)('uses none of the four trumps in piles 5 and 6 (lead suit %s)', (lead) => {
    // Seat 0 wins two lone positions in each of piles 1 to 4, so it still leads piles 5 and 6.
    const filler: Card[][] = [['3S', '4S', '5S'], ['6S'], ['7S'], ['8S']];
    const others = SUITS.filter((suit) => suit !== lead).map((suit): Card[] => [`A${suit}`]);
    const target: Card[][] = [[`3${lead}`], ...others];
    const { piles } = resolveBattle([filler, filler, filler, filler, target, target], TRUMPS, 0);

    expect(
      piles.slice(4).map((p) => [p.leader, p.leadSuit, p.trump, p.positions[0]!.winner]),
    ).toEqual([
      [0, lead, null, 0],
      [0, lead, null, 0],
    ]);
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
      const [first] = resolveBattle([pile, lastPile], TRUMPS, 0).piles;

      expect(first!.positions.map((p) => p.winner)).toEqual([0, 2, 1]);
      expect(first!.points).toEqual([1, 1, 1]);
      expect(first!.nextLeader).toBe(1);
    });

    it('is not the latest winner when that seat has fewer points', () => {
      const pile: Card[][] = [
        ['AS', 'KS', '3S'],
        ['4S', '4S', '5S'],
        ['5S', '6S', '4S'],
      ];
      const [first] = resolveBattle([pile, lastPile], TRUMPS, 0).piles;

      expect(first!.positions.map((p) => p.winner)).toEqual([0, 0, 1]);
      expect(first!.points).toEqual([2, 1, 0]);
      expect(first!.nextLeader).toBe(0);
    });
  });

  const pile: Card[][] = [['3S'], ['4S']];
  it.each<[string, Card[][][], Suit[], number]>([
    ['no piles', [], TRUMPS, 0],
    ['a pile with a seat missing', [pile, [['5S']]], TRUMPS, 0],
    ['a pile with a seat too many', [pile, [['5S'], ['6S'], ['7S']]], TRUMPS, 0],
    ['an empty list in pile 1', [[['3S'], []]], TRUMPS, 0],
    ['an empty list in a later pile', [pile, [[], ['5S']]], TRUMPS, 0],
    ['one seat', [[['3S']]], TRUMPS, 0],
    ['three trumps', [pile], ['H', 'S', 'D'], 0],
    ['five trumps', [pile], [...TRUMPS, 'H'], 0],
    ['a negative leader', [pile], TRUMPS, -1],
    ['a leader past the last seat', [pile], TRUMPS, 2],
    ['a fractional leader', [pile], TRUMPS, 0.5],
  ])('throws RangeError for %s', (_, piles, trumps, leader) => {
    expect(() => resolveBattle(piles, trumps, leader)).toThrow(RangeError);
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

    expect(() => resolveBattle(deepFreeze(piles), deepFreeze([...TRUMPS]), 0)).not.toThrow();
    expect(piles).toEqual(before);
  });
});
