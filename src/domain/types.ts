// Data types shared by the engine and the later layers. All of them are plain JSON, except `Rng`.
import type { Card, Suit } from './cards';

export type { Card, Rank, Suit } from './cards';

export interface SeatInfo {
  name: string;
  kind: 'human' | 'ai';
  strategy: string | null;
}

export interface LegalMove {
  /** `place:${card}:${pile}` */
  id: string;
  card: Card;
  /** From 1. */
  pile: number;
}

export interface Rng {
  /** A uniform integer in [min, max], both included. */
  int(min: number, max: number): number;
  /** A shuffled copy. */
  shuffle<T>(items: readonly T[]): T[];
}

export type Phase = 'positioning' | 'game-over';

export interface Placement {
  seat: number;
  /** From 1. */
  pile: number;
}

/** The whole game, hidden information included: only the caller of the engine may hold it. */
export interface GameState {
  gameId: string;
  seed: string;
  seats: SeatInfo[];
  /** Cards per player in each round, first round first. */
  roundSizes: number[];
  phase: Phase;
  /** From 1. Fixes the cards per player and the pile count. */
  round: number;
  dealer: number;
  /** The trump suit of every pile this round. */
  trump: Suit;
  /** `hands[seat]`, in hand order. */
  hands: Card[][];
  /** `piles[pile][seat]`, in position order. */
  piles: Card[][][];
  /** This round's placements, in order. */
  placements: Placement[];
  /** Totals per seat. */
  scores: number[];
}

export interface PileResult {
  pile: number;
  leader: number;
  leadSuit: Suit;
  trump: Suit;
  positions: { position: number; winner: number | null }[];
  /** Per seat, this pile. */
  points: number[];
  /** `null` for the last pile. */
  nextLeader: number | null;
}

export interface BattleResult {
  piles: PileResult[];
  /** Per seat, all piles. */
  points: number[];
}

export interface TableView {
  gameId: string;
  seat: number;
  seats: SeatInfo[];
  phase: Phase;
  round: number;
  rounds: number;
  cardsPerPlayer: number;
  pileCount: number;
  /** The most cards one pile takes this round. */
  maxPerPile: number;
  dealer: number;
  toAct: number | null;
  trump: Suit;
  /** Own hand. */
  hand: Card[];
  /** Own piles: `piles[pile][position]`. */
  piles: Card[][];
  /** `pileCounts[seat][pile]` */
  pileCounts: number[][];
  /** Per seat. */
  handCounts: number[];
  /** This round's placements, in order. */
  placements: Placement[];
  /** Totals per seat. */
  scores: number[];
}

export interface RankingEntry {
  seat: number;
  score: number;
  place: number;
}

export type GameEvent =
  | { type: 'game-started'; gameId: string; seats: SeatInfo[]; roundSizes: number[] }
  | {
      type: 'round-started';
      round: number;
      dealer: number;
      cardsPerPlayer: number;
      pileCount: number;
      maxPerPile: number;
      trump: Suit;
    }
  | { type: 'card-placed'; seat: number; pile: number; position: number }
  | {
      type: 'pile-revealed';
      pile: number;
      /** By seat. */
      cards: Card[][];
      leader: number;
      leadSuit: Suit;
      trump: Suit;
    }
  | { type: 'position-resolved'; pile: number; position: number; winner: number | null }
  | { type: 'pile-completed'; pile: number; points: number[]; nextLeader: number | null }
  | { type: 'round-completed'; round: number; points: number[]; totals: number[] }
  | { type: 'game-over'; ranking: RankingEntry[] };

/** What a player receives over the API: its view, what happened and what it may do. */
export interface PlayerUpdate {
  version: number;
  events: GameEvent[];
  /** `finalRanking` is present only once the game is over. */
  view: TableView & { finalRanking?: RankingEntry[] };
  legalMoves: LegalMove[];
}

export interface Transition {
  state: GameState;
  events: GameEvent[];
}

/** What an AI player sees of the game. */
export type PlayerView = TableView;

/** One pile of a past round, as everyone saw it turned up. */
export interface RevealedPile {
  round: number;
  /** From 1. */
  pile: number;
  trump: Suit;
  leader: number;
  leadSuit: Suit;
  /** By seat. */
  cards: Card[][];
}

/** What a strategy knows beyond its view. */
export interface Knowledge {
  /** Past rounds, oldest first. */
  history: RevealedPile[];
  /** The engine's battle resolution, handed over because players may not import the engine. */
  resolveBattle(piles: Card[][][], trump: Suit, leader: number): BattleResult;
}
