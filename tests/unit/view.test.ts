import { describe, expect, it } from 'vitest';
import { DECK, type Card } from '@/src/domain/cards';
import { tableViewFor } from '@/src/engine';
import { playRandomGame, seatsFor } from '../support/random-game';

const SEED = 'very-secret-seed';

const VIEW_FIELDS = [
  'gameId',
  'seat',
  'seats',
  'phase',
  'round',
  'rounds',
  'cardsPerPlayer',
  'maxPerPile',
  'pileCount',
  'dealer',
  'toAct',
  'trump',
  'hand',
  'piles',
  'pileCounts',
  'handCounts',
  'placements',
  'scores',
];

/** Every card string anywhere inside `value`. */
function cardsIn(value: unknown): Card[] {
  if (typeof value === 'string') {
    return (DECK as readonly string[]).includes(value) ? [value as Card] : [];
  }
  return typeof value === 'object' && value !== null ? Object.values(value).flatMap(cardsIn) : [];
}

describe.each([2, 3, 4, 5, 6])('views of a %i-player game', (players) => {
  it('never show a card or the seed that the seat may not know', () => {
    for (const { state, events } of playRandomGame(players, SEED)) {
      // Only a revealed pile may show cards; `trump` holds a suit, not a card.
      expect(cardsIn(events.filter((event) => event.type !== 'pile-revealed'))).toEqual([]);
      expect(JSON.stringify(events)).not.toContain(SEED);

      for (let seat = 0; seat < players; seat++) {
        const view = tableViewFor(state, seat);
        const own = [...state.hands[seat]!, ...state.piles.flatMap((pile) => pile[seat]!)];

        expect(Object.keys(view).sort()).toEqual([...VIEW_FIELDS].sort());
        expect(cardsIn(view).sort()).toEqual(own.sort());
        expect(JSON.stringify(view)).not.toContain(SEED);
      }
    }
  });

  it('describe the table as the seat sees it', () => {
    for (const { state } of playRandomGame(players, 'table')) {
      const view = tableViewFor(state, 1);
      const cards = state.round + 2;

      expect(view).toEqual({
        gameId: 'game-1',
        seat: 1,
        seats: seatsFor(players),
        phase: state.phase,
        round: state.round,
        rounds: [10, 9, 8, 5, 6][players - 2],
        maxPerPile: cards === 4 ? 2 : state.piles.length,
        cardsPerPlayer: cards,
        pileCount: state.piles.length,
        dealer: state.dealer,
        toAct:
          state.phase === 'game-over'
            ? null
            : (state.dealer + 1 + state.placements.length) % players,
        trump: state.trump,
        hand: state.hands[1],
        piles: state.piles.map((pile) => pile[1]),
        pileCounts: state.seats.map((_, seat) => state.piles.map((pile) => pile[seat]!.length)),
        handCounts: state.hands.map((hand) => hand.length),
        placements: state.placements,
        scores: state.scores,
      });
    }
  });
});

describe('tableViewFor', () => {
  it('returns copies, so changing a view leaves the game alone', () => {
    const { state } = playRandomGame(2, 'copies').next().value!;
    const snapshot = structuredClone(state);
    const view = tableViewFor(state, 0);

    view.hand.pop();
    view.piles[0]!.push('3S');
    view.seats[0]!.name = 'changed';
    view.scores[0] = 99;

    expect(state).toEqual(snapshot);
  });
});
