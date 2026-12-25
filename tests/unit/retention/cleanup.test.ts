import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runCleanup, runScheduledCleanup } from '@/app/api/_lib/cleanup';
import { loadConfig } from '@/src/config';
import { GameService } from '@/src/service/game-service';
import { GameStateManager } from '@/src/state/game-state-manager';
import { gameKeyPrefix, indexCreatedKey } from '@/src/state/keys';
import { FileObjectStore } from '@/src/storage/file-store';
import { MemoryObjectStore } from '@/src/storage/memory-store';
import type { ObjectStore } from '@/src/storage/object-store';

const NOW = new Date('2026-03-31T12:00:00.000Z');
const DAY = 86_400_000;

const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY);
const idOf = (n: number) =>
  `a${String(n)
    .split('')
    .map((d) => 'abcdefghij'[Number(d)])
    .join('')
    .padStart(25, 'a')}`;

async function allKeys(store: ObjectStore, prefix = ''): Promise<string[]> {
  const keys: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await store.list(prefix, { cursor });
    keys.push(...page.keys);
    cursor = page.cursor;
  } while (cursor !== undefined);
  return keys;
}

/** A marker and two game keys, without real documents: the cleanup reads none. */
async function seed(store: ObjectStore, n: number, created: Date): Promise<string> {
  const gameId = idOf(n);
  await store.put(indexCreatedKey(created.toISOString().slice(0, 10), gameId), '');
  await store.put(`${gameKeyPrefix(gameId)}meta.json`, '{}');
  await store.put(`${gameKeyPrefix(gameId)}commits/00000000.json`, '{}');
  return gameId;
}

/** `store` with some operations replaced. */
function wrap(store: ObjectStore, overrides: Partial<ObjectStore>): ObjectStore {
  return {
    get: (key) => store.get(key),
    put: (key, body, opts) => store.put(key, body, opts),
    exists: (key) => store.exists(key),
    list: (prefix, opts) => store.list(prefix, opts),
    delete: (keys) => store.delete(keys),
    ...overrides,
  };
}

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'retention-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe.each([
  ['memory', () => new MemoryObjectStore()],
  ['file', () => new FileObjectStore(dir)],
])('runCleanup on the %s store', (_name, makeStore) => {
  it('deletes games older than the retention days and no newer one (VC-428)', async () => {
    const store = makeStore();
    const state = new GameStateManager(store);
    const create = async (age: number) => {
      const service = new GameService({ state, now: () => daysAgo(age) });
      return (await service.createGame({ humanName: 'Ana', aiCount: 2 })).gameId;
    };
    const old = await create(31);
    const atLimit = await create(30);
    const today = await create(0);
    const kept = (await allKeys(store)).filter((key) => !key.includes(old));

    await runCleanup({ store, now: NOW, retentionDays: 30 });

    expect(await allKeys(store)).toEqual(kept);
    await expect(state.loadLatest(old)).rejects.toThrow('not found');
    await expect(state.loadLatest(atLimit)).resolves.toBeDefined();
    await expect(state.loadLatest(today)).resolves.toBeDefined();
  });

  it('cuts at the UTC date, not at the time of day', async () => {
    const store = makeStore();
    await seed(store, 1, new Date('2026-02-28T23:59:59.999Z'));
    const kept = await seed(store, 2, new Date('2026-03-01T00:00:00.000Z'));

    await runCleanup({ store, now: new Date('2026-03-31T23:59:59.999Z'), retentionDays: 30 });

    const keys = await allKeys(store);
    expect(keys).toHaveLength(3);
    expect(keys.every((key) => key.includes(kept))).toBe(true);
  });

  it('skips keys under the index that are not markers and never deletes them', async () => {
    const store = makeStore();
    const gameId = idOf(9);
    const malformed = [
      'index/created/0000-note',
      'index/created/2020-01-01/short',
      `index/created/2020-01-01/${gameId}/extra`,
      `index/created/2020-02-30/${gameId}`,
    ];
    for (const key of malformed) await store.put(key, '');
    await seed(store, 1, daysAgo(400));

    await runCleanup({ store, now: NOW, retentionDays: 30 });

    expect(await allKeys(store)).toEqual([...malformed].sort());
  });

  it('follows every page of the index and of a game', async () => {
    const store = makeStore();
    for (let n = 1; n <= 5; n++) await seed(store, n, daysAgo(40 + n));
    const recent = await seed(store, 6, NOW);
    const paged = wrap(store, {
      list: (prefix, opts) => store.list(prefix, { ...opts, limit: 1 }),
    });

    await runCleanup({ store: paged, now: NOW, retentionDays: 30 });

    const keys = await allKeys(store);
    expect(keys).toHaveLength(3);
    expect(keys.every((key) => key.includes(recent))).toBe(true);
  });
});

describe('an interrupted run (VC-429)', () => {
  it('keeps the unfinished game’s marker, and a later run deletes the rest', async () => {
    const store = new MemoryObjectStore();
    const first = await seed(store, 1, daysAgo(50));
    const second = await seed(store, 2, daysAgo(40));
    await seed(store, 3, daysAgo(35));
    const failing = wrap(store, {
      delete: async (keys) => {
        if (keys.some((key) => key.startsWith(gameKeyPrefix(second)))) throw new Error('disk');
        await store.delete(keys);
      },
    });

    await expect(runCleanup({ store: failing, now: NOW, retentionDays: 30 })).rejects.toThrow(
      'disk',
    );
    expect(await allKeys(store, gameKeyPrefix(first))).toEqual([]);
    expect(await allKeys(store, 'index/created/')).toHaveLength(2);
    expect((await allKeys(store, 'index/created/'))[0]).toContain(second);

    await runCleanup({ store, now: NOW, retentionDays: 30 });
    expect(await allKeys(store)).toEqual([]);
  });

  it('deletes 600 expired games in one run', async () => {
    const store = new MemoryObjectStore();
    for (let n = 1; n <= 600; n++) await seed(store, n, daysAgo(31 + (n % 7)));

    await runCleanup({ store, now: NOW, retentionDays: 30 });

    expect(await allKeys(store)).toEqual([]);
  });
});

describe('runScheduledCleanup', () => {
  function run(deps: { env?: Record<string, string>; store: ObjectStore }) {
    const logs: unknown[] = [];
    const done = runScheduledCleanup({
      getConfig: () => loadConfig(deps.env ?? {}),
      getStore: () => deps.store,
      now: () => NOW,
      log: (level, line) => logs.push({ level, line }),
    });
    return done.then(() => logs);
  }

  it('deletes by the configured retention days and logs nothing on success', async () => {
    const store = new MemoryObjectStore();
    await seed(store, 1, daysAgo(11));
    await seed(store, 2, daysAgo(10));

    expect(await run({ store, env: { RETENTION_DAYS: '10' } })).toEqual([]);
    expect(await allKeys(store)).toHaveLength(3);
  });

  it('logs a failed run as one error line and does not throw', async () => {
    const store = wrap(new MemoryObjectStore(), {
      list: () => Promise.reject(new Error('x'.repeat(600))),
    });

    expect(await run({ store })).toEqual([
      {
        level: 'error',
        line: { route: 'cron/cleanup', errorName: 'Error', errorMessage: 'x'.repeat(500) },
      },
    ]);
  });

  it('logs a bad configuration, naming the variable and not its value', async () => {
    const logs = await run({ store: new MemoryObjectStore(), env: { RETENTION_DAYS: '0zz' } });

    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ level: 'error', line: { errorName: 'ConfigError' } });
    expect(JSON.stringify(logs)).toContain('RETENTION_DAYS');
    expect(JSON.stringify(logs)).not.toContain('0zz');
  });
});
