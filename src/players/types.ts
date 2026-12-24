// The interface every player, human or AI, sits behind.
import type { Knowledge, LegalMove, PlayerView, Rng } from '../domain/types';

export interface AIStrategy {
  /** `<idea>-v<n>` */
  name: string;
  /**
   * One of `moves` (never empty). Decides from its arguments only and changes none of them, apart
   * from drawing from `rng`.
   */
  choose(view: PlayerView, moves: LegalMove[], rng: Rng, knowledge: Knowledge): LegalMove;
}

export interface DecisionContext {
  view: PlayerView;
  legalMoves: LegalMove[];
  rng: Rng;
  knowledge: Knowledge;
}

export type Decision = { type: 'move'; moveId: string } | { type: 'await' };

export interface Player {
  seat: number;
  name: string;
  kind: 'human' | 'ai';
  requestDecision(ctx: DecisionContext): Decision;
}
