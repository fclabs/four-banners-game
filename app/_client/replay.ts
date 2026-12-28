// Replay steps: what each event does to the shown table, and how long it stays (FR-525). No React.
import type { Card, GameEvent, PlayerUpdate } from '@/src/domain/types';
import { emptyTable, tableFromView, type TableModel, type TableSeat } from './table-model';

/** How long the table stays after each event, in ms. */
export const HOLD_MS: Readonly<Record<GameEvent['type'], number>> = {
  'game-started': 0,
  'round-started': 0,
  'card-placed': 600,
  'pile-revealed': 0,
  'position-resolved': 0,
  'pile-completed': 3_000,
  // Held by the player, not by a timer.
  'round-completed': Infinity,
  'game-over': 0,
};

export interface ReplayContext {
  /** The adopted view: the seats, and the hand of a new round. */
  view: PlayerUpdate['view'];
  /** The card of the move just sent. */
  card: Card | null;
}

/** The table a replay starts from: the shown one, or an empty one for a new game. */
export function replayStart(shown: TableModel | null, view: PlayerUpdate['view']): TableModel {
  if (shown === null) return emptyTable(view);
  return { ...shown, toAct: null, entering: null, battle: null, result: null, summary: null };
}

function placeCard(table: TableModel, seat: number, pile: number, card: Card | null): TableModel {
  const own = seat === table.player;
  const seats = table.seats.map((row): TableSeat => {
    if (row.seat !== seat) return row;
    const cells = row.cells.map((cell, index) => {
      if (index !== pile - 1) return cell;
      const faces = own && card !== null ? [...(cell.faces ?? []), card] : cell.faces;
      return { count: cell.count + 1, faces };
    });
    return { ...row, handCount: row.handCount - 1, cells };
  });
  const hand = own ? table.hand.filter((held) => held !== card) : table.hand;
  return { ...table, seats, hand, entering: { seat, pile } };
}

/** The table after one event. The argument is not changed. */
export function applyEvent(
  before: TableModel,
  event: GameEvent,
  { view, card }: ReplayContext,
): TableModel {
  // Only the card of the latest `card-placed` is entering.
  const table: TableModel = { ...before, entering: null };
  switch (event.type) {
    case 'game-started':
      return emptyTable(view, event.roundSizes.length);
    case 'round-started': {
      const piles = Array.from({ length: event.pileCount }, (_, pile) => pile);
      return {
        ...table,
        round: event.round,
        cardsPerPlayer: event.cardsPerPlayer,
        pileCount: event.pileCount,
        maxPerPile: event.maxPerPile,
        dealer: event.dealer,
        toAct: null,
        trump: event.trump,
        seats: table.seats.map((row) => ({
          ...row,
          handCount: event.cardsPerPlayer,
          cells: piles.map(() => ({ count: 0, faces: row.seat === table.player ? [] : null })),
        })),
        hand: [...view.hand],
        winners: piles.map(() => []),
        battle: null,
        result: null,
        summary: null,
      };
    }
    case 'card-placed':
      return placeCard(table, event.seat, event.pile, card);
    case 'pile-revealed':
      return {
        ...table,
        seats: table.seats.map((row) => ({
          ...row,
          cells: row.cells.map((cell, pile) => {
            if (pile !== event.pile - 1) return cell;
            const faces = [...(event.cards[row.seat] ?? [])];
            return { count: faces.length, faces };
          }),
        })),
        battle: { pile: event.pile, leader: event.leader, leadSuit: event.leadSuit },
      };
    case 'position-resolved':
      return {
        ...table,
        winners: table.winners.map((positions, pile) => {
          if (pile !== event.pile - 1) return positions;
          const next = [...positions];
          next[event.position - 1] = event.winner;
          return next;
        }),
      };
    case 'pile-completed':
      return {
        ...table,
        scores: table.scores.map((score, seat) => score + (event.points[seat] ?? 0)),
        result: table.battle === null ? null : { ...table.battle, points: event.points },
      };
    case 'round-completed':
      return { ...table, toAct: null, summary: { round: event.round, points: event.points } };
    // The end of the game is the view's.
    case 'game-over':
      return table;
  }
}

/**
 * Applies the events from `from` up to the first one that holds the table. `hold` is 0 when the
 * events ran out without one.
 */
export function playStep(
  table: TableModel,
  events: readonly GameEvent[],
  from: number,
  context: ReplayContext,
): { table: TableModel; next: number; hold: number } {
  let current = table;
  for (let index = from; index < events.length; index += 1) {
    const event = events[index]!;
    current = applyEvent(current, event, context);
    const hold = HOLD_MS[event.type];
    if (hold > 0) return { table: current, next: index + 1, hold };
  }
  return { table: tableFromView(context.view), next: events.length, hold: 0 };
}
