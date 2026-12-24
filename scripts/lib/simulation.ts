// Many games with fixed seats: how each seat's strategy scores and how often it wins.
import type { AIStrategy } from '@/src/players';
import { playMatch } from './match';
import { createTimingTally, type Timing } from './timing';

export interface SimulationRow {
  seat: number;
  strategy: string;
  meanScore: number;
  /** Share of games won; a shared first place is divided equally. */
  winShare: number;
}

export interface SimulationResult {
  rows: SimulationRow[];
  /** By seat. */
  timing: Timing[];
}

/** `strategies` is assigned to the seats in order, repeating the list. */
export function runSimulation(input: {
  strategies: AIStrategy[];
  players: number;
  games: number;
  seed: string;
}): SimulationResult {
  const { strategies, players, games, seed } = input;
  const seated = Array.from(
    { length: players },
    (_, seat) => strategies[seat % strategies.length]!,
  );
  const totals = seated.map(() => 0);
  const wins = seated.map(() => 0);
  const tallies = seated.map(() => createTimingTally());

  for (let game = 0; game < games; game += 1) {
    const { scores, decisionMs } = playMatch({
      strategies: seated,
      seed: `${seed}:${game}`,
      gameId: `game-${game}`,
    });
    const best = Math.max(...scores);
    const winners = scores.filter((score) => score === best).length;
    scores.forEach((score, seat) => {
      totals[seat]! += score;
      if (score === best) {
        wins[seat]! += 1 / winners;
      }
      tallies[seat]!.add(decisionMs[seat]!);
    });
  }

  return {
    rows: seated.map(({ name }, seat) => ({
      seat,
      strategy: name,
      meanScore: totals[seat]! / games,
      winShare: wins[seat]! / games,
    })),
    timing: tallies.map((tally) => tally.result()),
  };
}
