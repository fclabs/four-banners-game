import { describe, expect, it } from 'vitest';
import { playMatch } from '@/scripts/lib/match';
import { roundSizes } from '@/src/domain/rules';
import type { Card } from '@/src/domain/cards';
import type { LegalMove, PlayerView, Rng } from '@/src/domain/types';
import {
  createGame,
  currentActor,
  deriveRng,
  legalMoves,
  resolveBattle,
  tableViewFor,
} from '@/src/engine';
import { getStrategy, type AIStrategy } from '@/src/players';
import { sampleRivals } from '@/src/players/montecarlo-v1';
import { deepFreeze } from '../support/freeze';
import { seatsFor } from '../support/random-game';

const montecarlo = getStrategy('montecarlo-v1');
const heuristic = getStrategy('heuristic-v1');
const knowledge = { history: [], resolveBattle };

function opening(players: number) {
  const { state } = createGame({ gameId: 'game-1', seats: seatsFor(players), seed: 'mc-1' });
  const seat = currentActor(state)!;
  return { view: tableViewFor(state, seat), moves: legalMoves(state, seat) };
}

const move = (card: Card, pile: number): LegalMove => ({ id: `place:${card}:${pile}`, card, pile });

describe('montecarlo-v1', () => {
  it.each([2, 3, 4, 5, 6])('VC-801: returns one of the moves given, %i players', (players) => {
    let decisions = 0;
    const checked: AIStrategy = {
      name: 'checked-v1',
      choose(view, moves, rng, known) {
        const chosen = montecarlo.choose(view, moves, rng, known);
        expect(moves.includes(chosen)).toBe(true);
        decisions += 1;
        return chosen;
      },
    };

    playMatch({
      strategies: Array.from({ length: players }, () => checked),
      seed: 'mc-legal',
      gameId: 'game-1',
    });

    expect(decisions).toBe(players * roundSizes(players).reduce((sum, size) => sum + size, 0));
  });

  it('VC-802: gives the same move for equal arguments and changes none of them', () => {
    const { view, moves } = opening(4);
    deepFreeze([view, moves, knowledge]);
    const choose = () => montecarlo.choose(view, moves, deriveRng('mc-1', 'ai'), knowledge);

    expect(choose()).toBe(choose());
  });

  it('VC-803: takes the only move without sampling', () => {
    const { view, moves } = opening(3);
    const only = [moves[0]!];
    const unusable = () => {
      throw new Error('sampled');
    };
    const rng: Rng = { int: unusable, shuffle: unusable };

    expect(montecarlo.choose(view, only, rng, knowledge)).toBe(only[0]);
  });

  it.each([montecarlo, heuristic])('VC-909: $name plays where there is a card to beat', (ai) => {
    // The last card of a two-pile round. The ace of trumps beats whatever the rival has at its
    // second position of pile 1; in pile 2 it would meet no rival card and score nothing.
    const view: PlayerView = {
      gameId: 'game-1',
      seat: 0,
      seats: seatsFor(2),
      phase: 'positioning',
      round: 1,
      rounds: 10,
      cardsPerPlayer: 3,
      pileCount: 2,
      maxPerPile: 3,
      dealer: 1,
      toAct: 0,
      trump: 'H',
      hand: ['AH'],
      piles: [['3S'], ['AD']],
      pileCounts: [
        [1, 1],
        [2, 1],
      ],
      handCounts: [1, 0],
      placements: [],
      scores: [0, 0],
    };
    const moves = [move('AH', 2), move('AH', 1)];

    expect(ai.choose(view, moves, deriveRng('mc-1', 'ai'), knowledge)).toBe(moves[1]);
  });

  it.each([2, 4, 6])('VC-805: samples rival hands that fit the view, %i players', (players) => {
    const views: PlayerView[] = [];
    playMatch({
      strategies: Array.from({ length: players }, () => ({
        name: 'recording-v1',
        choose(view, moves, rng) {
          views.push(view);
          return moves[rng.int(0, moves.length - 1)]!;
        },
      })),
      seed: 'mc-sample',
      gameId: 'game-1',
    });
    const rng = deriveRng('mc-1', 'sample');

    for (const view of views) {
      const rivals = sampleRivals(view, rng);
      const dealt = rivals.flatMap((rival) => [...rival.piles.flat(), ...rival.hand]);

      expect(rivals.map((rival) => rival.seat)).toEqual(
        view.seats.map((_, seat) => seat).filter((seat) => seat !== view.seat),
      );
      for (const rival of rivals) {
        expect(rival.piles.map((pile) => pile.length)).toEqual(view.pileCounts[rival.seat]);
        expect(rival.hand).toHaveLength(view.handCounts[rival.seat]!);
      }
      expect(new Set([...dealt, ...view.hand, ...view.piles.flat()]).size).toBe(
        dealt.length + view.hand.length + view.piles.flat().length,
      );
    }
  });
});
