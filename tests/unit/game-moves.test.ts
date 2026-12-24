import { describe, expect, it } from 'vitest';
import type { Card } from '@/src/domain/cards';
import type { GameState } from '@/src/domain/types';
import {
  IllegalMoveError,
  applyMove,
  createGame,
  currentActor,
  legalMoves,
  tableViewFor,
} from '@/src/engine';
import { deepFreeze } from '../support/freeze';
import { playRandomGame, seatsFor } from '../support/random-game';

function newGame(players = 3): GameState {
  return createGame({ gameId: 'g', seats: seatsFor(players), seed: 's' }).state;
}

/** A 5-card round (3 piles) where the actor holds `hand` and has `piles` in front of them. */
function fiveCardState(hand: Card[], piles: [Card[], Card[], Card[]]) {
  const state = newGame(2);
  const actor = currentActor(state)!;
  state.round = 3;
  state.hands[actor] = hand;
  state.piles = piles.map((own) => state.seats.map((_, seat) => (seat === actor ? own : [])));
  return { state, actor };
}

function reasonOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(IllegalMoveError);
    return (error as IllegalMoveError).reason;
  }
  throw new Error('nothing was thrown');
}

describe('currentActor', () => {
  it('goes round the table from the left of the dealer, then is null after the game', () => {
    let state = newGame(3);
    const { dealer } = state;
    const actors: number[] = [];
    while (state.round === 1) {
      const seat = currentActor(state)!;
      actors.push(seat);
      state = applyMove(state, seat, legalMoves(state, seat)[0]!.id).state;
    }
    expect(actors).toEqual(Array.from({ length: 9 }, (_, i) => (dealer + 1 + i) % 3));

    for (const step of playRandomGame(3, 'over')) {
      state = step.state;
    }
    expect(state.phase).toBe('game-over');
    expect(currentActor(state)).toBeNull();
    expect(legalMoves(state, 0)).toEqual([]);
  });
});

describe('legalMoves', () => {
  it('offers every card for every pile, in hand order and then pile order', () => {
    const state = newGame(2);
    const actor = currentActor(state)!;

    expect(legalMoves(state, actor)).toEqual(
      state.hands[actor]!.flatMap((card) =>
        [1, 2].map((pile) => ({ id: `place:${card}:${pile}`, card, pile })),
      ),
    );
  });

  it('offers only the empty piles when the cards left are needed to fill them', () => {
    const { state, actor } = fiveCardState(['KS', '4H'], [['3S', '5S', '6S'], [], []]);

    expect(legalMoves(state, actor).map((move) => move.id)).toEqual([
      'place:KS:2',
      'place:KS:3',
      'place:4H:2',
      'place:4H:3',
    ]);
  });

  it('does not offer a full pile', () => {
    const { state, actor } = fiveCardState(['KS'], [['3S', '5S', '6S'], ['7S'], []]);
    // With the third pile filled, only the full one is left out.
    state.piles[2]![actor] = ['8S'];

    expect(legalMoves(state, actor).map((move) => move.pile)).toEqual([2, 3]);
  });

  it('gives a seat that is not the actor no moves', () => {
    const state = newGame(3);
    const actor = currentActor(state)!;

    expect(legalMoves(state, (actor + 1) % 3)).toEqual([]);
    expect(legalMoves(state, (actor + 2) % 3)).toEqual([]);
  });

  it.each([-1, 3, 0.5])('throws RangeError for seat %s, as tableViewFor does', (seat) => {
    const state = newGame(3);

    expect(() => legalMoves(state, seat)).toThrow(RangeError);
    expect(() => tableViewFor(state, seat)).toThrow(RangeError);
  });
});

describe('applyMove', () => {
  it('moves the card to the next position without changing its arguments', () => {
    const state = deepFreeze(newGame(3));
    const snapshot = structuredClone(state);
    const actor = currentActor(state)!;
    const { card } = legalMoves(state, actor)[0]!;

    const { state: next, events } = applyMove(state, actor, `place:${card}:2`);

    expect(state).toEqual(snapshot);
    expect(next.hands[actor]).toEqual(state.hands[actor]!.filter((other) => other !== card));
    expect(next.piles[1]![actor]).toEqual([card]);
    expect(next.placements).toEqual([{ seat: actor, pile: 2 }]);
    expect(events).toEqual([{ type: 'card-placed', seat: actor, pile: 2, position: 1 }]);
    expect(Object.keys(events[0]!)).not.toContain('card');
  });

  it('gives the first applicable reason and leaves the state unchanged', () => {
    const state = deepFreeze(newGame(3));
    const actor = currentActor(state)!;
    const other = (actor + 1) % 3;
    const legal = legalMoves(state, actor)[0]!.id;

    expect(reasonOf(() => applyMove(state, other, legal))).toBe('not-your-turn');
    expect(reasonOf(() => applyMove(state, other, 'nonsense'))).toBe('not-your-turn');
    expect(reasonOf(() => applyMove(state, actor, 'nonsense'))).toBe('unknown-move');

    let over = state;
    for (const step of playRandomGame(3, 's')) {
      over = step.state;
    }
    expect(reasonOf(() => applyMove(over, 0, legal))).toBe('game-over');
    expect(reasonOf(() => applyMove(over, 7, 'nonsense'))).toBe('game-over');
  });
});
