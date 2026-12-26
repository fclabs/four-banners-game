// What the table shows. It is derived from a view, and kept apart from it so that a replay can
// change it one event at a time.
import type { Card, PlayerUpdate, Suit } from '@/src/domain/types';

/** One seat's cards in one pile. */
export interface Cell {
  count: number;
  /** In position order, or `null` while they are face down. */
  faces: Card[] | null;
}

export interface TableSeat {
  seat: number;
  name: string;
  handCount: number;
  /** By pile, from pile 1. */
  cells: Cell[];
}

export interface TableModel {
  round: number;
  rounds: number;
  cardsPerPlayer: number;
  pileCount: number;
  dealer: number;
  toAct: number | null;
  /** The player's seat. */
  player: number;
  /** By pile: `null` where there is no trump. */
  trumps: (Suit | null)[];
  /** By seat. */
  seats: TableSeat[];
  /** The player's hand. */
  hand: Card[];
  /** Totals by seat. */
  scores: number[];
}

export function tableFromView(view: PlayerUpdate['view']): TableModel {
  const piles = Array.from({ length: view.pileCount }, (_, pile) => pile);
  return {
    round: view.round,
    rounds: view.rounds,
    cardsPerPlayer: view.cardsPerPlayer,
    pileCount: view.pileCount,
    dealer: view.dealer,
    toAct: view.toAct,
    player: view.seat,
    trumps: piles.map((pile) => view.trumps[pile] ?? null),
    seats: view.seats.map(({ name }, seat) => ({
      seat,
      name,
      handCount: view.handCounts[seat] ?? 0,
      cells: piles.map((pile) => {
        if (seat !== view.seat) return { count: view.pileCounts[seat]?.[pile] ?? 0, faces: null };
        const faces = [...(view.piles[pile] ?? [])];
        return { count: faces.length, faces };
      }),
    })),
    hand: [...view.hand],
    scores: [...view.scores],
  };
}

/** Table rows, top to bottom: the rivals in seat order, then the player. */
export function rowOrder(table: TableModel): TableSeat[] {
  return [
    ...table.seats.filter(({ seat }) => seat !== table.player),
    ...table.seats.filter(({ seat }) => seat === table.player),
  ];
}
