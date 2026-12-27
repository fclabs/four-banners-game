// The default opponent. It estimates how likely each card is to win the next position of each open
// pile, then places the card that gains most there compared with what it could do elsewhere.
import { DECK, SUITS, rankValue, suitOf, type Card, type Suit } from '../domain/cards';
import type { LegalMove, PlayerView } from '../domain/types';
import type { AIStrategy } from './types';

/** How much a card's own strength counts against spending it now. */
const CARD_COST = 0.6;
/** How much a position that almost any card of the hand would win is left for later. */
const SLOT_COST = 0.3;

function average<T>(items: readonly T[], value: (item: T) => number): number {
  return items.reduce((sum, item) => sum + value(item), 0) / items.length;
}

/**
 * The chance that a rival ends a pile with more than `position` cards (positions from 0), taking
 * each card it still holds to go to any of its open piles alike, after one for each empty pile.
 */
function reachChance(
  counts: readonly number[],
  handCount: number,
  pile: number,
  position: number,
  maxPerPile: number,
): number {
  const count = counts[pile]!;
  const needed = position + 1 - Math.max(count, 1);
  if (count > position || needed <= 0) {
    return 1;
  }
  const open = counts.filter((n) => n < maxPerPile).length;
  const free = handCount - counts.filter((n) => n === 0).length;
  if (needed > free) {
    return 0;
  }
  if (open === 1) {
    return 1;
  }
  // 1 minus the binomial chance that fewer than `needed` of the free cards come to this pile.
  let term = (1 - 1 / open) ** free;
  let below = 0;
  for (let k = 0; k < needed; k += 1) {
    below += term;
    term *= (free - k) / (k + 1) / (open - 1);
  }
  return Math.max(0, 1 - below);
}

/** Returns the chance that `card` wins position `position` (from 0) of pile `pile` (from 0). */
function winEstimator(view: PlayerView): (card: Card, pile: number, position: number) => number {
  const { seat, hand, piles, trump, pileCounts, handCounts, pileCount } = view;
  const known = new Set<Card>([...hand, ...piles.flat()]);
  const unseen = DECK.filter((card) => !known.has(card));
  const rivals = handCounts.map((_, other) => other).filter((other) => other !== seat);
  const leadsFirstPile = seat === (view.dealer + 1) % view.seats.length;
  // `reach[pile][position]`: per rival, the chance of having a card there.
  const reach = piles.map((_, pile) =>
    Array.from({ length: pileCount }, (_, position) =>
      rivals.map((rival) =>
        reachChance(pileCounts[rival]!, handCounts[rival]!, pile, position, pileCount),
      ),
    ),
  );

  /** The chance that a card a rival holds at the same position beats `card`. */
  const beatenBy = (card: Card, lead: Suit): number => {
    const suit = suitOf(card);
    // Neither trump nor lead suit: any card there leaves it without the point.
    if (suit !== trump && suit !== lead) {
      return 1;
    }
    const better = unseen.filter((other) =>
      suitOf(other) === suit ? rankValue(other) > rankValue(card) : suitOf(other) === trump,
    );
    return better.length / unseen.length;
  };

  return (card, pile, position) => {
    // Only the leader of pile 1 knows a lead suit in advance: that of its first card there.
    const first = piles[pile]![0] ?? (position === 0 ? card : undefined);
    const leads = pile === 0 && leadsFirstPile && first !== undefined ? [suitOf(first)] : SUITS;
    return average(leads, (lead) => {
      const chance = beatenBy(card, lead);
      const rivalsThere = reach[pile]![position]!;
      // No rival card beats mine, less the case where no rival has a card: that scores nothing.
      return (
        rivalsThere.reduce((product, has) => product * (1 - has * chance), 1) -
        rivalsThere.reduce((product, has) => product * (1 - has), 1)
      );
    });
  };
}

function choose(view: PlayerView, moves: LegalMove[]): LegalMove {
  const { hand, piles, pileCount } = view;
  const win = winEstimator(view);
  const next = (card: Card, pile: number) => win(card, pile, piles[pile]!.length);

  // Every position this seat could still fill.
  const slots = [...new Set(moves.map((move) => move.pile - 1))].flatMap((pile) =>
    Array.from({ length: pileCount - piles[pile]!.length }, (_, i) => ({
      pile,
      position: piles[pile]!.length + i,
    })),
  );
  const strength = new Map(
    hand.map((card) => [card, average(slots, ({ pile, position }) => win(card, pile, position))]),
  );
  const ease = piles.map((list, pile) =>
    list.length < pileCount ? average(hand, (card) => next(card, pile)) : 0,
  );
  const score = ({ card, pile }: LegalMove) =>
    next(card, pile - 1) - CARD_COST * strength.get(card)! - SLOT_COST * ease[pile - 1]!;

  // Ties go to the earlier move, so equal inputs give equal answers.
  return moves
    .map((move) => ({ move, value: score(move) }))
    .reduce((best, other) => (other.value > best.value ? other : best)).move;
}

export const heuristicV1: AIStrategy = { name: 'heuristic-v1', choose };
