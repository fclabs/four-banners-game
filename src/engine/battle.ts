// Battle resolution: who wins each position of each pile, and who leads the next one.
import { rankValue, suitOf, type Card, type Suit } from '../domain/cards';
import type { BattleResult, PileResult } from '../domain/types';

const MIN_SEATS = 2;
const TRUMP_COUNT = 4;

function checkInput(
  piles: readonly Card[][][],
  trumps: readonly Suit[],
  leader: number,
): asserts piles is readonly [Card[][], ...Card[][][]] {
  const first = piles[0];
  if (first === undefined) {
    throw new RangeError('a battle needs at least one pile');
  }
  const seats = first.length;
  if (seats < MIN_SEATS) {
    throw new RangeError(`a battle needs at least ${MIN_SEATS} seats, got ${seats}`);
  }
  if (piles.some((pile) => pile.length !== seats)) {
    throw new RangeError(`every pile needs one list for each of the ${seats} seats`);
  }
  if (piles.some((pile) => pile.some((cards) => cards.length === 0))) {
    throw new RangeError('every seat needs at least one card in every pile');
  }
  if (trumps.length !== TRUMP_COUNT) {
    throw new RangeError(`expected ${TRUMP_COUNT} trumps, got ${trumps.length}`);
  }
  if (!Number.isInteger(leader) || leader < 0 || leader >= seats) {
    throw new RangeError(`leader ${leader} is not a seat from 0 to ${seats - 1}`);
  }
}

/** The winning seat among the cards at one position (`undefined`: the seat has no card there). */
function positionWinner(
  cards: readonly (Card | undefined)[],
  leadSuit: Suit,
  trump: Suit | null,
): number | null {
  const played = cards.flatMap((card, seat) => (card === undefined ? [] : [{ card, seat }]));
  // A lone card wins whatever its suit.
  if (played.length === 1) {
    return played[0]!.seat;
  }
  const trumped = played.filter(({ card }) => suitOf(card) === trump);
  const contenders =
    trumped.length > 0 ? trumped : played.filter(({ card }) => suitOf(card) === leadSuit);
  if (contenders.length === 0) {
    return null;
  }
  return contenders.reduce((best, next) =>
    rankValue(next.card) > rankValue(best.card) ? next : best,
  ).seat;
}

/** The seat with the most points; among tied seats, the one that won the latest position. */
function pileLeader(points: readonly number[], winners: readonly (number | null)[]): number {
  const most = Math.max(...points);
  // Never empty: the leader's first card is of the lead suit, so some position has a winner.
  return winners.findLast((seat): seat is number => seat !== null && points[seat] === most)!;
}

/**
 * Resolves every pile in order. `piles[pile][seat]` holds cards in position order, `trumps` has
 * trump #1 first (piles 5 and up have none) and `leader` leads pile 1. Throws `RangeError` on
 * invalid input.
 */
export function resolveBattle(
  piles: readonly Card[][][],
  trumps: readonly Suit[],
  leader: number,
): BattleResult {
  checkInput(piles, trumps, leader);
  const seats = piles[0].length;
  const total = new Array<number>(seats).fill(0);
  const results: PileResult[] = [];
  let pileLead = leader;

  for (const [index, pile] of piles.entries()) {
    const leadSuit = suitOf(pile[pileLead]![0]!);
    const trump = trumps[index] ?? null;
    const length = Math.max(...pile.map((cards) => cards.length));
    const winners = Array.from({ length }, (_, position) =>
      positionWinner(
        pile.map((cards) => cards[position]),
        leadSuit,
        trump,
      ),
    );

    const points = new Array<number>(seats).fill(0);
    for (const winner of winners) {
      if (winner !== null) {
        points[winner]! += 1;
        total[winner]! += 1;
      }
    }

    const nextLeader = index === piles.length - 1 ? null : pileLeader(points, winners);
    results.push({
      pile: index + 1,
      leader: pileLead,
      leadSuit,
      trump,
      positions: winners.map((winner, position) => ({ position: position + 1, winner })),
      points,
      nextLeader,
    });
    pileLead = nextLeader ?? pileLead;
  }

  return { piles: results, points: total };
}
