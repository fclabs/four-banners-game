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

/** The pile being resolved: who leads it and with which suit. */
export interface Battle {
  /** From 1. */
  pile: number;
  leader: number;
  leadSuit: Suit;
}

/** A resolved pile, for the result panel. */
export interface PileOutcome extends Battle {
  /** By seat. */
  points: readonly number[];
}

/** A finished round, shown until the player moves on. */
export interface RoundSummary {
  round: number;
  /** By seat, this round. */
  points: readonly number[];
}

/** The cell that the card just placed went into, during a replay. */
export interface Entering {
  seat: number;
  /** From 1. */
  pile: number;
}

export interface TableModel {
  round: number;
  rounds: number;
  cardsPerPlayer: number;
  pileCount: number;
  maxPerPile: number;
  dealer: number;
  toAct: number | null;
  /** The player's seat. */
  player: number;
  /** The round's trump suit; `null` before the first deal. */
  trump: Suit | null;
  /** By seat. */
  seats: TableSeat[];
  /** The player's hand. */
  hand: Card[];
  /** Totals by seat. */
  scores: number[];
  /** `winners[pile][position]`, both from 0: the seat that won it. Empty until resolved. */
  winners: (number | null)[][];
  /** Set for the step that shows a `card-placed`. */
  entering: Entering | null;
  /** Set from a pile's reveal until the next round. */
  battle: Battle | null;
  /** The last resolved pile of the round. */
  result: PileOutcome | null;
  /** Set while the round's summary is up. */
  summary: RoundSummary | null;
}

export function tableFromView(view: PlayerUpdate['view']): TableModel {
  const piles = Array.from({ length: view.pileCount }, (_, pile) => pile);
  return {
    round: view.round,
    rounds: view.rounds,
    cardsPerPlayer: view.cardsPerPlayer,
    pileCount: view.pileCount,
    maxPerPile: view.maxPerPile,
    dealer: view.dealer,
    toAct: view.toAct,
    player: view.seat,
    trump: view.trump,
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
    winners: piles.map(() => []),
    entering: null,
    battle: null,
    result: null,
    summary: null,
  };
}

/** The table of a game not yet dealt: every seat with 0 points. */
export function emptyTable(view: PlayerUpdate['view'], rounds = view.rounds): TableModel {
  return {
    round: 0,
    rounds,
    cardsPerPlayer: 0,
    pileCount: 0,
    maxPerPile: 0,
    dealer: view.dealer,
    toAct: null,
    player: view.seat,
    trump: null,
    seats: view.seats.map(({ name }, seat) => ({ seat, name, handCount: 0, cells: [] })),
    hand: [],
    scores: view.seats.map(() => 0),
    winners: [],
    entering: null,
    battle: null,
    result: null,
    summary: null,
  };
}

/** Table rows, top to bottom: the rivals in seat order, then the player. */
export function rowOrder(table: TableModel): TableSeat[] {
  return [
    ...table.seats.filter(({ seat }) => seat !== table.player),
    ...table.seats.filter(({ seat }) => seat === table.player),
  ];
}
