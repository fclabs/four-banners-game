import { describe, expect, it } from 'vitest';
import { DECK, sortHand, type Card, type Suit } from '@/src/domain/cards';
import type { GameState } from '@/src/domain/types';
import { SetupError, applyMove, createGame, deriveRng, legalMoves } from '@/src/engine';
import { playRandomGame, seatsFor } from '../support/random-game';

function errorOf(run: () => unknown): Error {
  try {
    run();
  } catch (error) {
    return error as Error;
  }
  throw new Error('nothing was thrown');
}

describe('createGame', () => {
  it.each([
    [2, 12],
    [3, 12],
    [4, 12],
    [5, 9],
    [6, 8],
  ])('starts a %i-player game whose hands grow from 3 to %i', (players, largest) => {
    const seats = seatsFor(players);
    const { state, events } = createGame({ gameId: 'g', seats, seed: 's' });

    expect(state.phase).toBe('positioning');
    expect(state.round).toBe(1);
    expect(state.scores).toEqual(seats.map(() => 0));
    expect(state.hands.map((hand) => hand.length)).toEqual(seats.map(() => 3));
    expect(state.piles).toEqual([seats.map(() => []), seats.map(() => [])]);
    expect(events.map((event) => event.type)).toEqual(['game-started', 'round-started']);
    expect(events[0]).toMatchObject({
      roundSizes: Array.from({ length: largest - 2 }, (_, i) => i + 3),
    });
  });

  it.each([
    ['one seat', { gameId: 'g', seats: seatsFor(1), seed: 's' }, ['seats']],
    ['seven seats', { gameId: 'g', seats: seatsFor(7), seed: 's' }, ['seats']],
    ['an empty gameId', { gameId: '', seats: seatsFor(2), seed: 's' }, ['gameId']],
    ['an empty seed', { gameId: 'g', seats: seatsFor(2), seed: '' }, ['seed']],
    ['two problems', { gameId: '', seats: seatsFor(2), seed: '' }, ['gameId', 'seed']],
  ])('rejects %s, naming every problem', (_, input, named) => {
    const error = errorOf(() => createGame(input));

    expect(error).toBeInstanceOf(SetupError);
    for (const word of named) {
      expect(error.message).toContain(word);
    }
  });

  it('keeps only the seat fields and shares no object with its input', () => {
    const seats = seatsFor(2).map((seat) => ({ ...seat, token: 'private' }));
    const { state, events } = createGame({ gameId: 'g', seats, seed: 's' });

    expect(state.seats).toEqual(seatsFor(2));
    expect(events[0]).toMatchObject({ seats: seatsFor(2) });
    expect(state.seats[0]).not.toBe(seats[0]);
  });
});

/** The deal of a round, worked out from the random streams alone. */
function expectedDeal(seed: string, players: number, round: number, dealer: number) {
  const rng = deriveRng(seed, 'deal', round);
  const trumps = rng.shuffle(['2S', '2H', '2D', '2C']).map((two) => two[1] as Suit);
  const deck = rng.shuffle(DECK);
  const hands = Array.from({ length: players }, (): Card[] => []);
  for (let k = 0; k < players * (round + 2); k++) {
    hands[(dealer + 1 + k) % players]!.push(deck[k]!);
  }
  return { trumps, hands: hands.map(sortHand) };
}

describe('dealing', () => {
  it('draws the dealer, trumps and hands of round 1 from the seed', () => {
    const { state } = createGame({ gameId: 'g', seats: seatsFor(3), seed: 'fixture' });
    const dealer = deriveRng('fixture', 'dealer').int(0, 2);

    expect(state.dealer).toBe(dealer);
    expect({ trumps: state.trumps, hands: state.hands }).toEqual(
      expectedDeal('fixture', 3, 1, dealer),
    );
    expect(state.dealer).toBe(2);
    expect(state.trumps).toEqual(['D', 'C', 'H', 'S']);
    expect(state.hands).toEqual([
      ['JS', '7H', '5D'],
      ['9S', '5H', '7D'],
      ['QD', 'AC', 'KC'],
    ]);
  });

  it('passes the deal one seat left and deals every later round the same way', () => {
    const rounds: GameState[] = [];
    for (const { state, events } of playRandomGame(4, 'rounds')) {
      if (events.some((event) => event.type === 'round-started')) {
        rounds.push(state);
      }
    }

    expect(rounds).toHaveLength(10);
    for (const [index, state] of rounds.entries()) {
      expect(state.dealer).toBe((rounds[0]!.dealer + index) % 4);
      expect({ trumps: state.trumps, hands: state.hands }).toEqual(
        expectedDeal('rounds', 4, index + 1, state.dealer),
      );
    }
  });

  it('leaves the state it was given untouched when the next round is dealt', () => {
    let { state } = createGame({ gameId: 'g', seats: seatsFor(2), seed: 's' });
    while (state.round === 1) {
      const seat = (state.dealer + 1 + state.placements.length) % 2;
      const before = structuredClone(state);
      const next = applyMove(state, seat, legalMoves(state, seat)[0]!.id).state;
      expect(state).toEqual(before);
      state = next;
    }
  });
});
