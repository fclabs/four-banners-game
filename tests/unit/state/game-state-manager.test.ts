// GameStateManager on both drivers, then what only the file store can show.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CommitConflictError,
  CommitNotFoundError,
  GameExistsError,
  GameNotFoundError,
  InvalidCommitError,
  InvalidGameIdError,
} from '@/src/state/errors';
import { GameStateManager } from '@/src/state/game-state-manager';
import { commitKey, headKey, indexCreatedKey, metaKey } from '@/src/state/keys';
import type { CommitBody } from '@/src/state/schemas';
import { FileObjectStore } from '@/src/storage/file-store';
import { MemoryObjectStore } from '@/src/storage/memory-store';
import { CorruptObjectError, type ObjectStore } from '@/src/storage/object-store';
import { AT, GAME_ID, initialBody, meta, nextBody, SEED, TOKEN_HASH } from './fixtures';

let root: string;

beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'fb-state-'));
});

afterEach(async () => {
  await fs.rm(root, { recursive: true, force: true });
});

const drivers: [string, () => ObjectStore][] = [
  ['memory', () => new MemoryObjectStore()],
  ['file', () => new FileObjectStore(root)],
];

/** Stores a game with versions 0 to `latest` and returns the bodies. */
async function play(manager: GameStateManager, latest: number): Promise<CommitBody[]> {
  const bodies = [initialBody()];
  await manager.create(meta(), bodies[0]!);
  for (let version = 1; version <= latest; version++) {
    bodies.push(nextBody(bodies[version - 1]!, `request-${version}`));
    await manager.commit(GAME_ID, bodies[version]!);
  }
  return bodies;
}

/** A store that records every put and can be told to fail some of them. */
function recording(inner: ObjectStore, fail: (key: string) => boolean = () => false) {
  const puts: string[] = [];
  const store: ObjectStore = {
    get: (key) => inner.get(key),
    exists: (key) => inner.exists(key),
    list: (prefix, opts) => inner.list(prefix, opts),
    delete: (keys) => inner.delete(keys),
    put: async (key, body, opts) => {
      if (fail(key)) throw new Error('disk full');
      puts.push(key);
      await inner.put(key, body, opts);
    },
  };
  return { store, puts };
}

async function text(store: ObjectStore, key: string): Promise<string> {
  return new TextDecoder().decode((await store.get(key))!.body);
}

async function caught(promise: Promise<unknown>): Promise<Error> {
  return promise.then(
    () => {
      throw new Error('expected a rejection');
    },
    (error: Error) => error,
  );
}

describe.each(drivers)('GameStateManager on the %s store', (_, makeStore) => {
  let store: ObjectStore;
  let manager: GameStateManager;

  beforeEach(() => {
    store = makeStore();
    manager = new GameStateManager(store);
  });

  it('writes marker, meta, commit 0 and head, in that order', async () => {
    const spy = recording(store);
    await new GameStateManager(spy.store).create(meta(), initialBody());
    expect(spy.puts).toEqual([
      indexCreatedKey('2026-12-25', GAME_ID),
      metaKey(GAME_ID),
      commitKey(GAME_ID, 0),
      headKey(GAME_ID),
    ]);
  });

  it('reads back meta, every version and the latest', async () => {
    const bodies = await play(manager, 3);
    expect(await manager.loadMeta(GAME_ID)).toEqual(meta());
    for (const body of bodies) {
      expect(await manager.load(GAME_ID, body.version)).toEqual({ schemaVersion: 1, ...body });
    }
    expect((await manager.loadLatest(GAME_ID)).version).toBe(3);
  });

  it('serialises with a fixed key order, whatever order the caller used', async () => {
    const body = initialBody();
    const reversed = Object.fromEntries(Object.entries(body).reverse()) as CommitBody;
    reversed.state = Object.fromEntries(Object.entries(body.state).reverse()) as typeof body.state;
    await manager.create(meta(), reversed);
    expect(await text(store, commitKey(GAME_ID, 0))).toBe(
      JSON.stringify({ schemaVersion: 1, ...body }),
    );
    expect(Object.keys(JSON.parse(await text(store, commitKey(GAME_ID, 0))))).toEqual([
      'schemaVersion',
      'version',
      'at',
      'clientRequestId',
      'moves',
      'events',
      'state',
      'history',
    ]);
  });

  it('rejects a second game under the same id and keeps the first', async () => {
    await play(manager, 0);
    const before = await text(store, commitKey(GAME_ID, 0));
    await expect(manager.create(meta(), initialBody())).rejects.toThrow(GameExistsError);
    expect(await text(store, commitKey(GAME_ID, 0))).toBe(before);
  });

  it.each([2, 10])('lets exactly one of %i concurrent commits of a version win', async (n) => {
    const [initial] = await play(manager, 0);
    const bodies = Array.from({ length: n }, (_, i) => nextBody(initial!, `racer-${i}`));
    const results = await Promise.allSettled(bodies.map((body) => manager.commit(GAME_ID, body)));
    const winners = results.filter((result) => result.status === 'fulfilled');
    const losers = results.filter((result) => result.status === 'rejected');
    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(n - 1);
    for (const { reason } of losers) expect(reason).toBeInstanceOf(CommitConflictError);
    expect(await manager.load(GAME_ID, 1)).toEqual(winners[0]!.value);
  });

  it('gives a conflict even to a commit identical to the stored one', async () => {
    const [, first] = await play(manager, 1);
    await expect(manager.commit(GAME_ID, first!)).rejects.toThrow(CommitConflictError);
  });

  it.each([
    ['deleted', null],
    ['behind', 1],
    ['ahead', 9],
    ['corrupt', 'oops'],
  ])('finds the latest version with head.json %s', async (_, head) => {
    await play(manager, 3);
    if (head === null) {
      await store.delete([headKey(GAME_ID)]);
    } else {
      const body = typeof head === 'number' ? { schemaVersion: 1, version: head } : head;
      await store.put(headKey(GAME_ID), JSON.stringify(body), { mode: 'overwrite' });
    }
    const spy = recording(store);
    expect((await new GameStateManager(spy.store).loadLatest(GAME_ID)).version).toBe(3);
    expect(spy.puts).toEqual([]);
  });

  it('commits even when head.json cannot be written', async () => {
    const [initial] = await play(manager, 0);
    const failing = recording(store, (key) => key === headKey(GAME_ID));
    await new GameStateManager(failing.store).commit(GAME_ID, nextBody(initial!));
    expect((await manager.loadLatest(GAME_ID)).version).toBe(1);
  });

  it.each([
    ['the marker', (key: string) => key.startsWith('index/')],
    ['meta', (key: string) => key === metaKey(GAME_ID)],
    ['commit 0', (key: string) => key === commitKey(GAME_ID, 0)],
  ])('has no game when creation stops at %s', async (_, fail) => {
    const failing = new GameStateManager(recording(store, fail).store);
    await expect(failing.create(meta(), initialBody())).rejects.toThrow('disk full');
    await expect(manager.loadLatest(GAME_ID)).rejects.toThrow(GameNotFoundError);
    await expect(manager.load(GAME_ID, 0)).rejects.toThrow(GameNotFoundError);
  });

  it('tells a missing game from a missing version', async () => {
    await expect(manager.loadMeta(GAME_ID)).rejects.toThrow(GameNotFoundError);
    await expect(manager.loadLatest(GAME_ID)).rejects.toThrow(GameNotFoundError);
    await expect(manager.load(GAME_ID, 1)).rejects.toThrow(GameNotFoundError);
    await play(manager, 0);
    await expect(manager.load(GAME_ID, 1)).rejects.toThrow(CommitNotFoundError);
  });

  it('rejects a bad id before touching the store', async () => {
    await expect(manager.loadMeta('ABC')).rejects.toThrow(InvalidGameIdError);
    await expect(manager.loadLatest('ABC')).rejects.toThrow(InvalidGameIdError);
    await expect(manager.load('ABC', 0)).rejects.toThrow(InvalidGameIdError);
    await expect(manager.commit('ABC', initialBody())).rejects.toThrow(InvalidGameIdError);
    await expect(manager.create(meta('ABC'), initialBody())).rejects.toThrow(InvalidGameIdError);
  });

  it('writes nothing for an invalid document', async () => {
    const spy = recording(store);
    const checked = new GameStateManager(spy.store);
    const body = initialBody();
    const other = 'z'.repeat(26);
    await expect(checked.create({ ...meta(), createdAt: 'now' }, body)).rejects.toThrow(
      InvalidCommitError,
    );
    await expect(checked.create(meta(), initialBody(other))).rejects.toThrow(InvalidCommitError);
    await expect(checked.create(meta(), nextBody(body))).rejects.toThrow(InvalidCommitError);
    await expect(checked.commit(GAME_ID, body)).rejects.toThrow(InvalidCommitError);
    await expect(checked.commit(other, nextBody(body))).rejects.toThrow(InvalidCommitError);
    expect(spy.puts).toEqual([]);
  });

  it.each([
    ['cut off', (body: string) => body.slice(0, -1)],
    ['of another shape', (body: string) => body.replace('{', '{"extra":1,')],
  ])('raises CorruptObjectError, without the body, for documents %s', async (_, damage) => {
    await play(manager, 1);
    for (const key of [metaKey(GAME_ID), commitKey(GAME_ID, 1)]) {
      await store.put(key, damage(await text(store, key)), { mode: 'overwrite' });
    }
    for (const read of [
      () => manager.loadMeta(GAME_ID),
      () => manager.load(GAME_ID, 1),
      () => manager.loadLatest(GAME_ID),
    ]) {
      const error = await caught(read());
      expect(error).toBeInstanceOf(CorruptObjectError);
      const everything = `${error.message} ${JSON.stringify(error)} ${String(error.cause)}`;
      for (const secret of [SEED, TOKEN_HASH, AT, '"hands"']) {
        expect(everything).not.toContain(secret);
      }
    }
  });

  it('rejects a document stored under the wrong key', async () => {
    await play(manager, 1);
    await store.put(commitKey(GAME_ID, 2), await text(store, commitKey(GAME_ID, 1)));
    await expect(manager.load(GAME_ID, 2)).rejects.toThrow(CorruptObjectError);
  });
});

describe('GameStateManager on the file store', () => {
  it('ignores a leftover temporary file', async () => {
    const manager = new GameStateManager(new FileObjectStore(root));
    await play(manager, 1);
    const commits = path.join(root, path.dirname(commitKey(GAME_ID, 0)));
    await fs.writeFile(path.join(commits, '.tmp-leftover'), '{"schemaVersion":1,"vers');
    await fs.rm(path.join(root, headKey(GAME_ID)));
    expect((await manager.loadLatest(GAME_ID)).version).toBe(1);
  });
});
