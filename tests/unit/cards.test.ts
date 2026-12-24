import { describe, expect, it } from 'vitest';
import { DECK, rankOf, sortHand, suitOf, type Card } from '@/src/domain/cards';

describe('cards', () => {
  it('orders a hand by suit S, H, D, C and then from A down to 3', () => {
    const hand: Card[] = ['3C', '10H', 'AC', '9H', '3S', 'AH', 'JH', 'KD', '10S', 'AS', '10D'];
    const before = [...hand];

    expect(sortHand(hand)).toEqual([
      'AS',
      '10S',
      '3S',
      'AH',
      'JH',
      '10H',
      '9H',
      'KD',
      '10D',
      'AC',
      '3C',
    ]);
    expect(hand).toEqual(before);
  });

  it('reads suit and rank, two-digit rank included', () => {
    expect([suitOf('10H'), rankOf('10H')]).toEqual(['H', '10']);
  });

  it('lists the 48-card deck by suit S, H, D, C and then from 3 to A', () => {
    const ranks = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
    expect(DECK).toEqual(['S', 'H', 'D', 'C'].flatMap((s) => ranks.map((r) => `${r}${s}`)));
    expect(new Set(DECK).size).toBe(48);
  });
});
