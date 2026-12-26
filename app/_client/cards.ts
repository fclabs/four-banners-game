// What a card shows and how it is named. Only types come from the domain, so the card code is
// split here rather than with `rankOf` and `suitOf`.
import type { Card, Rank, Suit } from '@/src/domain/types';
import { COPY } from './copy';

export interface CardLabel {
  /** As printed on the face: `A`, `K`, `Q`, `J`, `10` … `3`. */
  rank: Rank;
  suit: Suit;
  /** Picks the suit colour; the suit's shape and name tell suits apart without it. */
  colour: 'red' | 'black';
  /** The accessible name, e.g. `Reina de corazones`. */
  name: string;
}

export function cardLabel(card: Card): CardLabel {
  const rank = card.slice(0, -1) as Rank;
  const suit = card.slice(-1) as Suit;
  return {
    rank,
    suit,
    colour: suit === 'H' || suit === 'D' ? 'red' : 'black',
    name: COPY.cardName(rank, suit),
  };
}
