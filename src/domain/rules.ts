// Rule tables: the round plan and the piles for each hand size.

/** Raised by hand when a change alters what a saved game means. */
export const ENGINE_VERSION = 1;

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;

/** Cards per player in round 1; each later round deals one more. */
export const FIRST_HAND_SIZE = 3;

/** Every pile must end with at least this many cards. */
export const MIN_CARDS_PER_PILE = 1;

/** Largest hand by player count. */
const LARGEST_HAND: Readonly<Record<number, number>> = { 2: 12, 3: 12, 4: 12, 5: 9, 6: 8 };

/** Number of piles by hand size. */
const PILES_BY_HAND_SIZE: Readonly<Record<number, number>> = {
  3: 2,
  4: 3,
  5: 3,
  6: 3,
  7: 4,
  8: 4,
  9: 5,
  10: 5,
  11: 6,
  12: 6,
};

function lookUp(table: Readonly<Record<number, number>>, key: number, what: string): number {
  const value = table[key];
  if (value === undefined) {
    throw new RangeError(`no rule for ${what} ${key}`);
  }
  return value;
}

export function largestHand(players: number): number {
  return lookUp(LARGEST_HAND, players, 'player count');
}

export function roundCount(players: number): number {
  return largestHand(players) - FIRST_HAND_SIZE + 1;
}

/** Cards per player in each round, first round first. */
export function roundSizes(players: number): number[] {
  return Array.from({ length: roundCount(players) }, (_, i) => cardsPerPlayer(i + 1));
}

/** Cards per player in `round` (from 1). */
export function cardsPerPlayer(round: number): number {
  return round + FIRST_HAND_SIZE - 1;
}

export function pileCount(handSize: number): number {
  return lookUp(PILES_BY_HAND_SIZE, handSize, 'hand size');
}

/** The most cards one pile may hold: as many as there are piles. */
export function maxCardsPerPile(handSize: number): number {
  return pileCount(handSize);
}
