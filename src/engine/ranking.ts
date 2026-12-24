// Final standings.
import type { RankingEntry } from '../domain/types';

/**
 * Seats sorted by score (high first), then seat. Equal scores share a place and the places they
 * take up are skipped: 1, 1, 3. `scores` is indexed by seat.
 */
export function rankScores(scores: readonly number[]): RankingEntry[] {
  return scores
    .map((score, seat) => ({ seat, score }))
    .sort((a, b) => b.score - a.score || a.seat - b.seat)
    .map(({ seat, score }) => ({
      seat,
      score,
      place: 1 + scores.filter((other) => other > score).length,
    }));
}
