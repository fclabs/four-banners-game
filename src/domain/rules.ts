// Rule tables: the round plan and the piles for each hand size.

/** Raised by hand when a change alters what a saved game means. */
export const ENGINE_VERSION = 3;

export type GameLength = 'full' | 'short';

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

/**
 * Cards per player in each round, first round first. A `full` game adds one card each round, for as
 * many rounds as let every seat deal equally often. A `short` game has one round per seat, spread
 * from the first hand size to the largest.
 */
export function roundSizes(players: number, length: GameLength = 'full'): number[] {
  const largest = largestHand(players);
  if (length === 'short') {
    const step = (largest - FIRST_HAND_SIZE) / (players - 1);
    return Array.from({ length: players }, (_, i) => Math.round(FIRST_HAND_SIZE + i * step));
  }
  const available = largest - FIRST_HAND_SIZE + 1;
  const rounds = available - (available % players);
  return Array.from({ length: rounds }, (_, i) => FIRST_HAND_SIZE + i);
}

export function pileCount(handSize: number): number {
  return lookUp(PILES_BY_HAND_SIZE, handSize, 'hand size');
}

/** The most cards one pile may hold: no more than the piles, and one card left for each other. */
export function maxCardsPerPile(handSize: number): number {
  const piles = pileCount(handSize);
  return Math.min(piles, handSize - (piles - 1) * MIN_CARDS_PER_PILE);
}
