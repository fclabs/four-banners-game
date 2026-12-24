// The baseline: every legal move is as likely as any other.
import type { AIStrategy } from './types';

export const randomV1: AIStrategy = {
  name: 'random-v1',
  choose: (_view, moves, rng) => moves[rng.int(0, moves.length - 1)]!,
};
