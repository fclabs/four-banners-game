import { describe, expect, it } from 'vitest';
import {
  GameNotFound,
  GameUnsupported,
  InvalidRequest,
  Unauthorized,
  VersionConflict,
} from '@/src/service/errors';
import { commitKey, headKey } from '@/src/state/keys';
import { CorruptObjectError } from '@/src/storage/object-store';
import { saveGame, seatsWith, setup, storedKeys, TOKEN, type Setup } from './fixtures';

const ID = 'a'.repeat(26);
const MOVE = { version: 0, moveId: 'place:ZZ:1', clientRequestId: 'request' };

/** Both reads and moves must fail alike and write nothing. */
async function expectBoth(game: Setup, id: string, token: string, error: unknown): Promise<void> {
  const before = await storedKeys(game);
  await expect(game.service.getUpdate(id, token)).rejects.toBeInstanceOf(error as never);
  await expect(game.service.submitMove(id, token, MOVE)).rejects.toBeInstanceOf(error as never);
  expect(await storedKeys(game)).toEqual(before);
}

/** A commit of a shape this server cannot read, as another engine version might write. */
async function overwriteCommit(game: Setup): Promise<void> {
  await game.store.put(commitKey(ID, 0), '{"schemaVersion":2}', { mode: 'overwrite' });
}

describe('check order', () => {
  it('reports a malformed id first', async () => {
    const game = setup();
    for (const id of ['ABC', `${ID}a`]) {
      await expectBoth(game, id, '', GameNotFound);
    }
    await expect(game.service.getUpdate('ABC', '', -1)).rejects.toBeInstanceOf(GameNotFound);
  });

  it('reports a missing token, then bad arguments, before looking for the game', async () => {
    const { service } = setup();
    await expect(service.getUpdate(ID, '', -1)).rejects.toBeInstanceOf(Unauthorized);
    await expect(service.getUpdate(ID, TOKEN, -1)).rejects.toBeInstanceOf(InvalidRequest);
    await expect(service.submitMove(ID, TOKEN, { ...MOVE, moveId: '' })).rejects.toBeInstanceOf(
      InvalidRequest,
    );
  });

  it.each([
    ['version', -1],
    ['version', 99_999_999],
    ['version', 0.5],
    ['moveId', ''],
    ['moveId', 'x'.repeat(33)],
    ['clientRequestId', ''],
    ['clientRequestId', 'x'.repeat(129)],
  ])('rejects %s %j', async (field, value) => {
    const { service } = setup();
    await expect(service.submitMove(ID, TOKEN, { ...MOVE, [field]: value })).rejects.toEqual(
      new InvalidRequest(field),
    );
  });

  it('accepts each move field at its bounds', async () => {
    const { service } = setup();
    for (const request of [
      { version: 99_999_998, moveId: 'x', clientRequestId: 'x' },
      { version: 0, moveId: 'x'.repeat(32), clientRequestId: 'x'.repeat(128) },
    ]) {
      await expect(service.submitMove(ID, TOKEN, request)).rejects.toBeInstanceOf(GameNotFound);
    }
  });

  it('reports an unused id as not found', async () => {
    await expectBoth(setup(), ID, TOKEN, GameNotFound);
  });

  it('reports a create that stopped before commit 0 as not found, whatever the token', async () => {
    const game = setup();
    await saveGame(game);
    await game.store.delete([commitKey(ID, 0), headKey(ID)]);

    await expectBoth(game, ID, TOKEN, GameNotFound);
    await expectBoth(game, ID, 'wrong', GameNotFound);
  });

  it('refuses a token that is not the game’s', async () => {
    const game = setup();
    await saveGame(game);
    const other = await game.service.createGame({ humanName: 'Ana', aiCount: 1 });

    await expectBoth(game, ID, 'wrong', Unauthorized);
    await expectBoth(game, ID, other.seatToken, Unauthorized);
  });

  it.each([
    ['another engine version', { engineVersion: 2 }],
    ['an unregistered strategy', { seats: seatsWith('gone-v1', 3), advance: false }],
  ])('refuses a game with %s after the token (VC-420)', async (_, options) => {
    const game = setup();
    await saveGame(game, options);

    await expectBoth(game, ID, TOKEN, GameUnsupported);
    await expectBoth(game, ID, 'wrong', Unauthorized);
    // Support comes before the version checks.
    await expect(game.service.getUpdate(ID, TOKEN, 99)).rejects.toBeInstanceOf(GameUnsupported);
    await expect(
      game.service.submitMove(ID, TOKEN, { ...MOVE, version: 99 }),
    ).rejects.toBeInstanceOf(GameUnsupported);
  });

  it('checks token and support even when the commit cannot be read', async () => {
    const game = setup();
    await saveGame(game, { engineVersion: 2 });
    await overwriteCommit(game);

    await expectBoth(game, ID, TOKEN, GameUnsupported);
    await expectBoth(game, ID, 'wrong', Unauthorized);
  });

  it('reports a corrupt commit of a supported game to its player only', async () => {
    const game = setup();
    await saveGame(game);
    await overwriteCommit(game);

    await expectBoth(game, ID, TOKEN, CorruptObjectError);
    await expectBoth(game, ID, 'wrong', Unauthorized);
  });

  it('reports a stale version before an illegal move', async () => {
    const game = setup();
    await saveGame(game);
    await expect(
      game.service.submitMove(ID, TOKEN, { ...MOVE, version: 1 }),
    ).rejects.toBeInstanceOf(VersionConflict);
  });
});
