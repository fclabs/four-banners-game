// What one seat may see of the game.
import { maxCardsPerPile, pileCount } from '../domain/rules';
import type { GameState, TableView } from '../domain/types';
import { assertSeat, copySeats, currentActor } from './game';

/**
 * The table as `seat` sees it: its own hand and piles, and only counts for the others. It never
 * holds another seat's cards, an undealt card or the seed. Every array is a copy. Throws
 * `RangeError` on a seat outside 0 to N−1.
 */
export function tableViewFor(state: GameState, seat: number): TableView {
  assertSeat(state, seat);
  const cards = state.roundSizes[state.round - 1]!;
  // Fields are listed one by one: spreading `state` would leak whatever it holds.
  return {
    gameId: state.gameId,
    seat,
    seats: copySeats(state.seats),
    phase: state.phase,
    round: state.round,
    rounds: state.roundSizes.length,
    cardsPerPlayer: cards,
    pileCount: pileCount(cards),
    maxPerPile: maxCardsPerPile(cards),
    dealer: state.dealer,
    toAct: currentActor(state),
    trump: state.trump,
    hand: [...state.hands[seat]!],
    piles: state.piles.map((pile) => [...pile[seat]!]),
    pileCounts: state.seats.map((_, other) => state.piles.map((pile) => pile[other]!.length)),
    handCounts: state.hands.map((hand) => hand.length),
    placements: state.placements.map(({ seat: by, pile }) => ({ seat: by, pile })),
    scores: [...state.scores],
  };
}
