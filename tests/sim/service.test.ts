// Many whole games through the service: no response leaks and no commit grows past 64 KiB.
import { describe, expect, it } from 'vitest';
import { commitsOf, expectNoLeak, playOut, setup } from '../unit/service/fixtures';

/** The AIs play `montecarlo-v1`, which thinks for milliseconds: a few games keep the run short. */
const GAMES = 2;

describe('games through the service', () => {
  it.each([1, 2, 3, 4, 5])(`plays ${GAMES} games against %i AIs`, async (aiCount) => {
    for (let i = 0; i < GAMES; i++) {
      const game = setup();
      const { gameId, seatToken, update } = await game.service.createGame({
        humanName: 'Ana',
        aiCount,
      });
      const updates = await playOut(game, gameId, seatToken, update);
      const commits = await commitsOf(game, gameId);

      expect(commits).toHaveLength(updates.length);
      for (const [version, response] of updates.entries()) {
        expectNoLeak(response, commits[version]!);
        expect(Buffer.byteLength(JSON.stringify(commits[version]))).toBeLessThanOrEqual(64 * 1024);
      }
    }
  });
});
