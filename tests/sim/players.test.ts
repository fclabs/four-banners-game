// Full games between strategies: every chosen move must be accepted until the game is over.
import { describe, expect, it } from 'vitest';
import { playMatch } from '@/scripts/lib/match';
import { roundSizes } from '@/src/domain/rules';
import { STRATEGY_NAMES, getStrategy } from '@/src/players';

const GAMES = 20;
/** `montecarlo-v1` thinks for milliseconds, not microseconds: a few games keep the run short. */
const SLOW_GAMES = 2;

// Each strategy on its own and, once there are several, all of them taking turns at the seats.
const LINEUPS = [
  ...STRATEGY_NAMES.map((name) => [name]),
  ...(STRATEGY_NAMES.length > 1 ? [[...STRATEGY_NAMES]] : []),
];

describe.each(LINEUPS.map((names) => ({ lineup: names.join(' + '), names })))(
  'games of $lineup',
  ({ names }) => {
    const games = names.includes('montecarlo-v1') ? SLOW_GAMES : GAMES;

    it.each([2, 3, 4, 5, 6])(`plays ${games} games to the end with %i players`, (players) => {
      const strategies = Array.from({ length: players }, (_, seat) =>
        getStrategy(names[seat % names.length]!),
      );
      const placements = players * roundSizes(players).reduce((sum, size) => sum + size, 0);

      for (let game = 0; game < games; game += 1) {
        const seed = `players-${players}-${game}`;
        // An illegal move would throw; a game cut short would have fewer decisions.
        const { decisionMs } = playMatch({ strategies, seed, gameId: `game-${game}` });
        expect(decisionMs.flat()).toHaveLength(placements);
      }
    });
  },
);
