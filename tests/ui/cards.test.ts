// Card labels and the Spanish accessible names of "Data & interfaces".
import { describe, expect, it } from 'vitest';
import { cardLabel } from '@/app/_client/cards';
import { DECK } from '@/src/domain/cards';

describe('card labels', () => {
  it.each([
    ['AS', 'A', 'S', 'black', 'As de picas'],
    ['KH', 'K', 'H', 'red', 'Rey de corazones'],
    ['QD', 'Q', 'D', 'red', 'Reina de diamantes'],
    ['JC', 'J', 'C', 'black', 'Jota de tréboles'],
    ['10H', '10', 'H', 'red', '10 de corazones'],
    ['3S', '3', 'S', 'black', '3 de picas'],
  ] as const)('labels %s', (card, rank, suit, colour, name) => {
    expect(cardLabel(card)).toEqual({ rank, suit, colour, name });
  });

  it('names every card of the deck differently', () => {
    expect(new Set(DECK.map((card) => cardLabel(card).name)).size).toBe(DECK.length);
  });
});
