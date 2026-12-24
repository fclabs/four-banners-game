// Cards of the playing deck. The four 2s are not cards here: they only name the trump suits.

/** Suits in their fixed order. */
export const SUITS = ['S', 'H', 'D', 'C'] as const;

/** Ranks, ascending. */
export const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'] as const;

export type Suit = (typeof SUITS)[number];
export type Rank = (typeof RANKS)[number];
/** Rank then suit, e.g. "10H", "QS". */
export type Card = `${Rank}${Suit}`;

/** The 48-card deck before shuffling: suits S, H, D, C and, within each, ranks 3 to A. */
export const DECK: readonly Card[] = Object.freeze(
  SUITS.flatMap((suit) => RANKS.map((rank): Card => `${rank}${suit}`)),
);

export function suitOf(card: Card): Suit {
  return card.slice(-1) as Suit;
}

export function rankOf(card: Card): Rank {
  return card.slice(0, -1) as Rank;
}

/** Position of the card's rank in `RANKS`: higher beats lower. */
export function rankValue(card: Card): number {
  return RANKS.indexOf(rankOf(card));
}

/** Hand order: by suit S, H, D, C, then by rank from A down to 3. */
export function compareHandCards(a: Card, b: Card): number {
  return SUITS.indexOf(suitOf(a)) - SUITS.indexOf(suitOf(b)) || rankValue(b) - rankValue(a);
}

/** A copy of `cards` in hand order. */
export function sortHand(cards: readonly Card[]): Card[] {
  return [...cards].sort(compareHandCards);
}
