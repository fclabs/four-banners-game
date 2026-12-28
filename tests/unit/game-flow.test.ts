// Whole games, checked at every step.
import { describe, expect, it } from 'vitest';
import { suitOf, type Card } from '@/src/domain/cards';
import type { GameEvent, GameState } from '@/src/domain/types';
import { applyMove, rankScores, resolveBattle, tableViewFor } from '@/src/engine';
import { deepFreeze } from '../support/freeze';
import { playRandomGame, seatsFor, type GameStep } from '../support/random-game';

const PLAYER_COUNTS = [2, 3, 4, 5, 6];
const ROUNDS: Record<number, number> = { 2: 10, 3: 9, 4: 8, 5: 5, 6: 6 };

const EVENT_FIELDS: Record<GameEvent['type'], string[]> = {
  'game-started': ['gameId', 'seats', 'roundSizes'],
  'round-started': ['round', 'dealer', 'cardsPerPlayer', 'pileCount', 'maxPerPile', 'trump'],
  'card-placed': ['seat', 'pile', 'position'],
  'pile-revealed': ['pile', 'cards', 'leader', 'leadSuit', 'trump'],
  'position-resolved': ['pile', 'position', 'winner'],
  'pile-completed': ['pile', 'points', 'nextLeader'],
  'round-completed': ['round', 'points', 'totals'],
  'game-over': ['ranking'],
};

/** The `round-started` event that describes the round `state` is in. */
function roundStarted(state: GameState): GameEvent {
  const cards = state.round + 2;
  expect(state.hands.map((hand) => hand.length)).toEqual(state.seats.map(() => cards));
  expect(state.placements).toEqual([]);
  expect(state.piles.flat(2)).toEqual([]);
  return {
    type: 'round-started',
    round: state.round,
    dealer: state.dealer,
    cardsPerPlayer: cards,
    pileCount: state.piles.length,
    maxPerPile: state.piles.length === 3 && cards === 4 ? 2 : state.piles.length,
    trump: state.trump,
  };
}

/** Every event a placement must return, worked out from the state before it. */
function expectedEvents({ before, move, state }: GameStep): GameEvent[] {
  const [, card, pileText] = move!.id.split(':') as [string, Card, string];
  const pile = Number(pileText);
  const seats = before!.seats.length;
  const piles = structuredClone(before!.piles);
  const position = piles[pile - 1]![move!.seat]!.push(card);
  const events: GameEvent[] = [{ type: 'card-placed', seat: move!.seat, pile, position }];
  if (before!.hands.flat().length > 1) {
    return events;
  }

  let leader = (before!.dealer + 1) % seats;
  const points = before!.seats.map(() => 0);
  const battle = resolveBattle(piles, before!.trump, leader);
  for (const [index, cards] of piles.entries()) {
    const result = battle.piles[index]!;
    events.push({
      type: 'pile-revealed',
      pile: index + 1,
      cards,
      leader,
      leadSuit: suitOf(cards[leader]![0]!),
      trump: before!.trump,
    });
    const longest = Math.max(...cards.map((own) => own.length));
    expect(result.positions).toHaveLength(longest);
    for (const { position: at, winner } of result.positions) {
      events.push({ type: 'position-resolved', pile: index + 1, position: at, winner });
    }
    events.push({
      type: 'pile-completed',
      pile: index + 1,
      points: result.points,
      nextLeader: result.nextLeader,
    });
    result.points.forEach((won, seat) => (points[seat]! += won));
    leader = result.nextLeader ?? leader;
  }

  const totals = before!.scores.map((score, seat) => score + points[seat]!);
  expect(state.scores).toEqual(totals);
  events.push({ type: 'round-completed', round: before!.round, points, totals });

  if (before!.round < ROUNDS[seats]!) {
    expect(state.phase).toBe('positioning');
    expect(state.round).toBe(before!.round + 1);
    expect(state.dealer).toBe((before!.dealer + 1) % seats);
    events.push(roundStarted(state));
  } else {
    expect(state.phase).toBe('game-over');
    expect(state.round).toBe(before!.round);
    expect(state.hands).toEqual(before!.seats.map(() => []));
    expect(state.piles).toEqual(piles);
    events.push({ type: 'game-over', ranking: rankScores(totals) });
  }
  return events;
}

describe.each(PLAYER_COUNTS)('a whole %i-player game', (players) => {
  it('returns exactly the events that describe each transition, in order', () => {
    let last: GameStep | undefined;
    for (const step of playRandomGame(players, 'events')) {
      const expected: GameEvent[] =
        step.before === null
          ? [
              {
                type: 'game-started',
                gameId: 'game-1',
                seats: seatsFor(players),
                roundSizes: Array.from({ length: ROUNDS[players]! }, (_, i) => i + 3),
              },
              roundStarted(step.state),
            ]
          : expectedEvents(step);

      expect(step.events).toStrictEqual(expected);
      for (const event of step.events) {
        expect(Object.keys(event).sort()).toEqual(['type', ...EVENT_FIELDS[event.type]].sort());
      }
      last = step;
    }
    expect(last!.state.phase).toBe('game-over');
  });

  it('survives a JSON round trip at every step and continues the same way', () => {
    const roundTrip = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

    for (const { before, move, state, events } of playRandomGame(players, 'json')) {
      expect(roundTrip(state)).toStrictEqual(state);
      expect(roundTrip(events)).toStrictEqual(events);
      for (let seat = 0; seat < players; seat++) {
        const view = tableViewFor(state, seat);
        expect(roundTrip(view)).toStrictEqual(view);
      }
      if (before !== null) {
        const parsed = deepFreeze(roundTrip(before));
        const again = applyMove(parsed, move!.seat, move!.id);
        expect(again.events).toStrictEqual(events);
        expect(again.state).toStrictEqual(state);
      }
    }
  });
});
