// All user-visible text, in Spanish with voseo (BR-505). Components and tests import from here.
import type { Rank, Suit } from '@/src/domain/types';

const RANK_NAMES: Partial<Record<Rank, string>> = { A: 'As', K: 'Rey', Q: 'Reina', J: 'Jota' };

const SUIT_NAMES: Record<Suit, string> = {
  S: 'picas',
  H: 'corazones',
  D: 'diamantes',
  C: 'tréboles',
};

export const COPY = {
  suitName: (suit: Suit): string => SUIT_NAMES[suit],
  cardName: (rank: Rank, suit: Suit): string =>
    `${RANK_NAMES[rank] ?? rank} de ${SUIT_NAMES[suit]}`,
};
