import { describe, expect, it, vi } from 'vitest';
import { playMatch } from '@/scripts/lib/match';
import { roundSizes } from '@/src/domain/rules';
import type { GameEvent, Knowledge, RevealedPile, Rng } from '@/src/domain/types';
import {
  applyMove,
  createGame,
  currentActor,
  deriveRng,
  legalMoves,
  resolveBattle,
  tableViewFor,
} from '@/src/engine';
import {
  DEFAULT_STRATEGY,
  STRATEGY_NAMES,
  UnknownStrategyError,
  createAiPlayer,
  createHumanPlayer,
  extendHistory,
  getStrategy,
  type AIStrategy,
  type DecisionContext,
} from '@/src/players';
import { deepFreeze } from '../support/freeze';
import { playRandomGame, seatsFor } from '../support/random-game';

// Deals hearts as the first trump.
const SEED = 'players-3';

function context(): DecisionContext {
  const { state } = createGame({ gameId: 'game-1', seats: seatsFor(3), seed: SEED });
  const seat = currentActor(state)!;
  return {
    view: tableViewFor(state, seat),
    legalMoves: legalMoves(state, seat),
    rng: deriveRng(SEED, 'ai', seat, state.round, 0),
    knowledge: { history: [], resolveBattle },
  };
}

describe('random-v1', () => {
  it('returns the move at the index drawn from the whole list', () => {
    const { view, legalMoves: all, knowledge } = context();
    const moves = all.slice(0, 4);
    const int = vi.fn(() => 2);
    const rng: Rng = { int, shuffle: (items) => [...items] };

    expect(getStrategy('random-v1').choose(view, moves, rng, knowledge)).toBe(moves[2]);
    expect(int.mock.calls).toEqual([[0, 3]]);
  });

  it('changes none of its arguments', () => {
    const { view, legalMoves: moves, rng, knowledge } = context();
    deepFreeze([view, moves, knowledge]);

    expect(moves).toContain(getStrategy('random-v1').choose(view, moves, rng, knowledge));
  });
});

describe('heuristic-v1', () => {
  const heuristic = getStrategy('heuristic-v1');

  it.each([2, 3, 4, 5, 6])('always returns one of the moves given, %i players', (players) => {
    let decisions = 0;
    const checked: AIStrategy = {
      name: 'checked-v1',
      choose(view, moves, rng, knowledge) {
        const move = heuristic.choose(view, moves, rng, knowledge);
        expect(moves.includes(move)).toBe(true);
        decisions += 1;
        return move;
      },
    };
    const strategies = Array.from({ length: players }, () => checked);

    for (const seed of ['legal-1', 'legal-2']) {
      playMatch({ strategies, seed, gameId: 'game-1' });
    }

    const placements = players * roundSizes(players).reduce((sum, size) => sum + size, 0);
    expect(decisions).toBe(2 * placements);
  });

  it('gives the same move for equal arguments', () => {
    const first = context();
    const second = context();
    expect(first.view.trumps[0]).toBe('H');
    const idFor = ({ view, legalMoves: moves, rng, knowledge }: DecisionContext) =>
      heuristic.choose(view, moves, rng, knowledge).id;

    expect(idFor(first)).toBe(idFor(second));
    expect(idFor(first)).toBe(idFor(first));
  });

  it('changes none of its arguments', () => {
    const { view, legalMoves: moves, rng, knowledge } = context();
    deepFreeze([view, moves, knowledge]);

    expect(moves).toContain(heuristic.choose(view, moves, rng, knowledge));
  });
});

describe('getStrategy', () => {
  it.each(STRATEGY_NAMES)('returns the strategy called %s', (name) => {
    expect(getStrategy(name).name).toBe(name);
  });

  it('defaults to the Monte Carlo strategy', () => {
    expect(DEFAULT_STRATEGY).toBe('montecarlo-v1');
    expect(STRATEGY_NAMES).toEqual(['random-v1', 'heuristic-v1', 'montecarlo-v1']);
  });

  it.each(['nope', 'constructor', ''])('rejects "%s"', (name) => {
    expect(() => getStrategy(name)).toThrow(UnknownStrategyError);
    expect(() => getStrategy(name)).toThrow(`"${name}"`);
    expect(() => getStrategy(name)).toThrow(STRATEGY_NAMES.join(', '));
  });
});

describe('players', () => {
  it('an AI player moves as its strategy says, from the inputs of the context', () => {
    const choose = vi.fn<AIStrategy['choose']>((_view, moves) => moves.at(-1)!);
    const player = createAiPlayer(1, 'Bot', { name: 'last-v1', choose });
    const ctx = context();

    expect(player).toMatchObject({ seat: 1, name: 'Bot', kind: 'ai' });
    expect(player.requestDecision(ctx)).toEqual({
      type: 'move',
      moveId: ctx.legalMoves.at(-1)!.id,
    });
    expect(choose).toHaveBeenCalledTimes(1);
    const [view, moves, rng, knowledge] = choose.mock.calls[0]!;
    expect(view).toBe(ctx.view);
    expect(moves).toBe(ctx.legalMoves);
    expect(rng).toBe(ctx.rng);
    expect(knowledge).toBe(ctx.knowledge satisfies Knowledge);
  });

  it('a human player is waited for', () => {
    const player = createHumanPlayer(0, 'Ana');

    expect(player).toMatchObject({ seat: 0, name: 'Ana', kind: 'human' });
    expect(player.requestDecision(context())).toEqual({ type: 'await' });
  });
});

describe('extendHistory', () => {
  /** The events of the placement that ends round 1. */
  function roundEnd(): GameEvent[] {
    for (const { events } of playRandomGame(3, 'history')) {
      if (events.some((event) => event.type === 'round-completed')) {
        return events;
      }
    }
    throw new Error('no round ended');
  }

  const earlier: RevealedPile = {
    round: 0,
    pile: 1,
    trump: null,
    leader: 0,
    leadSuit: 'S',
    cards: [['3S'], ['4S'], ['5S']],
  };

  it('appends one entry per revealed pile and leaves its inputs alone', () => {
    const events = deepFreeze(roundEnd());
    const history = deepFreeze([earlier]);
    const revealed = events.flatMap((event) => (event.type === 'pile-revealed' ? [event] : []));

    const extended = extendHistory(history, events);

    expect(revealed).toHaveLength(2);
    expect(extended).toEqual([
      earlier,
      ...revealed.map(({ pile, trump, leader, leadSuit, cards }) => {
        return { round: 1, pile, trump, leader, leadSuit, cards };
      }),
    ]);
    expect(history).toEqual([earlier]);
  });

  it('returns an equal new list when the events hold no battle', () => {
    const { state } = createGame({ gameId: 'game-1', seats: seatsFor(2), seed: 'quiet' });
    const seat = currentActor(state)!;
    const { events } = applyMove(state, seat, legalMoves(state, seat)[0]!.id);
    const history = deepFreeze([earlier]);

    const extended = extendHistory(history, events);

    expect(extended).toEqual(history);
    expect(extended).not.toBe(history);
  });
});
