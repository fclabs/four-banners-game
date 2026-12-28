// The game flow: setup, dealing, positioning, and the battle and scoring that end each round.
// No function changes its arguments: each transition works on a copy of the state.
import { DECK, SUITS, sortHand, type Card } from '../domain/cards';
import {
  MAX_PLAYERS,
  MIN_CARDS_PER_PILE,
  MIN_PLAYERS,
  maxCardsPerPile,
  pileCount,
  roundSizes,
  type GameLength,
} from '../domain/rules';
import type { GameEvent, GameState, LegalMove, SeatInfo, Transition } from '../domain/types';
import { resolveBattle } from './battle';
import { IllegalMoveError, SetupError } from './errors';
import { rankScores } from './ranking';
import { deriveRng } from './rng';

/** A copy holding only the `SeatInfo` fields, so that nothing else reaches events or views. */
export function copySeats(seats: readonly SeatInfo[]): SeatInfo[] {
  return seats.map(({ name, kind, strategy }) => ({ name, kind, strategy }));
}

/** Throws `RangeError` unless `seat` is an integer from 0 to N−1. */
export function assertSeat(state: GameState, seat: number): void {
  if (!Number.isInteger(seat) || seat < 0 || seat >= state.seats.length) {
    throw new RangeError(`seat ${seat} is not a seat from 0 to ${state.seats.length - 1}`);
  }
}

function leftOf(state: GameState, seat: number): number {
  return (seat + 1) % state.seats.length;
}

/** Deals `state.round` with `state.dealer`: new hands and trump, empty piles. */
function deal(state: GameState): GameEvent {
  const { seed, round, dealer } = state;
  const players = state.seats.length;
  const cards = state.roundSizes[round - 1]!;
  const piles = pileCount(cards);

  const rng = deriveRng(seed, 'deal', round);
  const deck = rng.shuffle(DECK);

  const hands = state.seats.map((): Card[] => []);
  deck.slice(0, players * cards).forEach((card, k) => {
    hands[(dealer + 1 + k) % players]!.push(card);
  });
  state.hands = hands.map(sortHand);
  // Turning up one of the four 2s, once the hands are dealt: it must draw after the deck does.
  state.trump = SUITS[rng.int(0, SUITS.length - 1)]!;
  state.piles = Array.from({ length: piles }, () => state.seats.map((): Card[] => []));
  state.placements = [];

  return {
    type: 'round-started',
    round,
    dealer,
    cardsPerPlayer: cards,
    pileCount: piles,
    maxPerPile: maxCardsPerPile(cards),
    trump: state.trump,
  };
}

export function createGame(input: {
  gameId: string;
  seats: SeatInfo[];
  seed: string;
  length?: GameLength;
}): Transition {
  const { gameId, seats, seed, length = 'full' } = input;
  const problems: string[] = [];
  if (seats.length < MIN_PLAYERS || seats.length > MAX_PLAYERS) {
    problems.push(`expected ${MIN_PLAYERS} to ${MAX_PLAYERS} seats, got ${seats.length}`);
  }
  if (gameId === '') {
    problems.push('gameId must not be empty');
  }
  if (seed === '') {
    problems.push('seed must not be empty');
  }
  if (problems.length > 0) {
    throw new SetupError(problems.join('; '));
  }

  const state: GameState = {
    gameId,
    seed,
    seats: copySeats(seats),
    // Checked above: the seat count has a round plan.
    roundSizes: roundSizes(seats.length, length),
    phase: 'positioning',
    round: 1,
    dealer: deriveRng(seed, 'dealer').int(0, seats.length - 1),
    // Set by the first deal.
    trump: SUITS[0],
    hands: [],
    piles: [],
    placements: [],
    scores: seats.map(() => 0),
  };
  const started: GameEvent = {
    type: 'game-started',
    gameId,
    seats: copySeats(seats),
    roundSizes: [...state.roundSizes],
  };
  return { state, events: [started, deal(state)] };
}

/** The seat to place the next card, or `null` once the game is over. */
export function currentActor(state: GameState): number | null {
  if (state.phase === 'game-over') {
    return null;
  }
  // Seats take turns from the dealer's left, one card each.
  return (state.dealer + 1 + state.placements.length) % state.seats.length;
}

/** Every move of `seat`, by the card's place in the hand and then by pile. */
export function legalMoves(state: GameState, seat: number): LegalMove[] {
  assertSeat(state, seat);
  if (seat !== currentActor(state)) {
    return [];
  }
  const hand = state.hands[seat]!;
  const max = maxCardsPerPile(state.roundSizes[state.round - 1]!);
  const sizes = state.piles.map((pile) => pile[seat]!.length);
  const empty = sizes.filter((size) => size < MIN_CARDS_PER_PILE).length;
  // The cards left after placing must still fill every pile that would stay empty.
  const openPiles = sizes.flatMap((size, index) => {
    const stillEmpty = size < MIN_CARDS_PER_PILE ? empty - 1 : empty;
    return size < max && hand.length - 1 >= stillEmpty ? [index + 1] : [];
  });
  return hand.flatMap((card) =>
    openPiles.map((pile) => ({ id: `place:${card}:${pile}`, card, pile })),
  );
}

/** Battles the piles, scores them, then deals the next round or ends the game. */
function endRound(state: GameState): GameEvent[] {
  const battle = resolveBattle(state.piles, state.trump, leftOf(state, state.dealer));
  const events: GameEvent[] = battle.piles.flatMap((result, index): GameEvent[] => {
    const { pile, leader, leadSuit, trump, positions, points, nextLeader } = result;
    const cards = state.piles[index]!.map((list) => [...list]);
    return [
      { type: 'pile-revealed', pile, cards, leader, leadSuit, trump },
      ...positions.map(({ position, winner }): GameEvent => {
        return { type: 'position-resolved', pile, position, winner };
      }),
      { type: 'pile-completed', pile, points, nextLeader },
    ];
  });

  state.scores = state.scores.map((score, seat) => score + battle.points[seat]!);
  events.push({
    type: 'round-completed',
    round: state.round,
    points: battle.points,
    totals: [...state.scores],
  });

  if (state.round < state.roundSizes.length) {
    state.round += 1;
    state.dealer = leftOf(state, state.dealer);
    events.push(deal(state));
  } else {
    state.phase = 'game-over';
    events.push({ type: 'game-over', ranking: rankScores(state.scores) });
  }
  return events;
}

/**
 * Places a card. The placement that empties the last hand also resolves the round. Throws
 * `IllegalMoveError` when the game is over, it is not `seat`'s turn or `moveId` is not legal.
 */
export function applyMove(state: GameState, seat: number, moveId: string): Transition {
  if (state.phase === 'game-over') {
    throw new IllegalMoveError('game-over', 'the game has ended');
  }
  if (seat !== currentActor(state)) {
    throw new IllegalMoveError('not-your-turn', `it is not the turn of seat ${seat}`);
  }
  const move = legalMoves(state, seat).find(({ id }) => id === moveId);
  if (move === undefined) {
    throw new IllegalMoveError('unknown-move', `"${moveId}" is not a legal move`);
  }

  const next = structuredClone(state);
  next.hands[seat] = next.hands[seat]!.filter((card) => card !== move.card);
  const position = next.piles[move.pile - 1]![seat]!.push(move.card);
  next.placements.push({ seat, pile: move.pile });

  const events: GameEvent[] = [{ type: 'card-placed', seat, pile: move.pile, position }];
  if (next.hands.every((hand) => hand.length === 0)) {
    events.push(...endRound(next));
  }
  return { state: next, events };
}
