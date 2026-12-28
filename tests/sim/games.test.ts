// Plays many whole games with random legal moves and checks, after every placement, that the
// table stays consistent. Checks throw rather than use `expect`, which is too slow at this scale.
import { describe, expect, it } from 'vitest';
import { maxCardsPerPile, pileCount, roundSizes } from '@/src/domain/rules';
import type { Card, GameEvent, GameState } from '@/src/domain/types';
import { applyMove, createGame, currentActor, legalMoves } from '@/src/engine';
import { playRandomGame, seatsFor } from '@/tests/support/random-game';

const GAMES_PER_PLAYER_COUNT = 1000;

function check(condition: boolean, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

/** A full game adds one card each round. */
const cardsPerPlayer = (round: number): number => round + 2;

/** The cards on the table and in hands are one full deal, with no card twice. */
function checkDeal(cards: readonly Card[], players: number, round: number): void {
  const dealt = players * cardsPerPlayer(round);
  check(cards.length === dealt, `expected ${dealt} cards, found ${cards.length}`);
  check(new Set(cards).size === dealt, `a card appears twice: ${cards.join(' ')}`);
}

function checkState(state: GameState): void {
  const { round, hands, piles } = state;
  checkDeal([...hands.flat(), ...piles.flat(2)], state.seats.length, round);

  const cards = cardsPerPlayer(round);
  check(piles.length === pileCount(cards), `expected ${pileCount(cards)} piles`);
  const max = maxCardsPerPile(cards);
  check(
    piles.every((pile) => pile.every((list) => list.length <= max)),
    `a pile holds more than ${max} cards`,
  );

  const actor = currentActor(state);
  if (actor !== null) {
    check(legalMoves(state, actor).length > 0, `seat ${actor} has no legal move`);
  }
}

/** When the events hold a battle, every seat had a card in every pile of that round. */
function checkBattle(events: readonly GameEvent[], players: number, round: number): boolean {
  const revealed = events.flatMap((event) => (event.type === 'pile-revealed' ? [event] : []));
  if (revealed.length === 0) {
    return false;
  }
  const piles = pileCount(cardsPerPlayer(round));
  check(revealed.length === piles, `expected ${piles} revealed piles, got ${revealed.length}`);
  check(
    revealed.every(
      ({ cards }) => cards.length === players && cards.every((list) => list.length > 0),
    ),
    `an empty pile reached the battle of round ${round}`,
  );
  checkDeal(
    revealed.flatMap(({ cards }) => cards.flat()),
    players,
    round,
  );
  return true;
}

/** Plays one game, checking every step, and then plays the same moves again. */
function simulate(players: number, seed: string): void {
  const moves: { seat: number; id: string }[] = [];
  let battles = 0;
  let last: GameState | undefined;

  for (const { before, move, state, events } of playRandomGame(players, seed)) {
    checkState(state);
    if (before !== null && checkBattle(events, players, before.round)) {
      battles += 1;
    }
    if (move !== null) {
      moves.push(move);
    }
    last = state;
  }
  check(last?.phase === 'game-over', 'the game did not end');
  check(battles === roundSizes(players).length, `expected ${roundSizes(players).length} battles`);

  let { state } = createGame({ gameId: 'game-1', seats: seatsFor(players), seed });
  for (const { seat, id } of moves) {
    state = applyMove(state, seat, id).state;
  }
  check(state.phase === 'game-over', 'the replay did not end');
  check(state.scores.join() === last.scores.join(), 'the replay gave different scores');
}

describe('simulated games', () => {
  it.each([2, 3, 4, 5, 6])(`plays ${GAMES_PER_PLAYER_COUNT} games with %i players`, (players) => {
    let played = 0;
    for (let game = 0; game < GAMES_PER_PLAYER_COUNT; game += 1) {
      const seed = `sim-${players}-${game}`;
      try {
        simulate(players, seed);
      } catch (cause) {
        throw new Error(`game with seed "${seed}" failed`, { cause });
      }
      played += 1;
    }
    expect(played).toBe(GAMES_PER_PLAYER_COUNT);
  });
});
