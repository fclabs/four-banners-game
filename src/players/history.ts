// Collects the revealed piles of past rounds, which neither the state nor the views keep.
import type { GameEvent, RevealedPile } from '../domain/types';

/**
 * `history` followed by one entry per pile revealed in `events`, the events of one transition.
 * Changes neither argument.
 */
export function extendHistory(history: RevealedPile[], events: GameEvent[]): RevealedPile[] {
  // A transition that reveals piles also completes their round.
  const completed = events.find((event) => event.type === 'round-completed');
  const revealed = events.flatMap((event): RevealedPile[] => {
    if (event.type !== 'pile-revealed' || completed === undefined) {
      return [];
    }
    const { pile, trump, leader, leadSuit, cards } = event;
    return [
      {
        round: completed.round,
        pile,
        trump,
        leader,
        leadSuit,
        cards: cards.map((list) => [...list]),
      },
    ];
  });
  return [...history, ...revealed];
}
