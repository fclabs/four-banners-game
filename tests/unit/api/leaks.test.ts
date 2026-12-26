// Whole games over the handlers at every player count: each response against the stored state.
import { describe, expect, it } from 'vitest';
import type { PlayerUpdate } from '@/src/domain/types';
import { expectNoLeak } from '../service/fixtures';
import { harness } from './fixtures';

describe('responses hold nothing hidden (VC-433, VC-437)', () => {
  it.each([1, 2, 3, 4, 5])(
    'over a whole game with %i AIs',
    async (aiCount) => {
      const api = harness();
      const { gameId, token, update: first } = await api.create(aiCount);
      const check = async (update: PlayerUpdate) =>
        expectNoLeak(update, await api.state.load(gameId, update.version));
      await check(first);

      let update = first;
      while (update.view.phase !== 'game-over') {
        const body = api.moveBody(update);
        const moved = await api.send('move', gameId, { token, body });
        expect(moved.status).toBe(200);
        expect(await api.send('move', gameId, { token, body })).toEqual(moved);

        const next = moved.body as PlayerUpdate;
        await check(next);
        const stale = await api.send('move', gameId, {
          token,
          body: { ...body, clientRequestId: 'another' },
        });
        expect(stale.status).toBe(409);
        await check(stale.body.update);
        const since = await api.send('get', gameId, { token }, `?since=${update.version}`);
        await check(since.body);
        update = next;
      }

      const everything = await api.send('get', gameId, { token }, '?since=0');
      await check(everything.body);
      const over = await api.send('move', gameId, {
        token,
        body: { version: update.version, moveId: 'x', clientRequestId: 'late' },
      });
      expect(over.status).toBe(422);
      await api.expectNoSecretsLogged();
    },
    60_000,
  );
});
