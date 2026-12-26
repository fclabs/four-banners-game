// Retention: deletes games created before the retention period. It reads no game document: the
// creation-date markers say which games are old.
import { type Config, getConfig } from '@/src/config';
import { gameKeyPrefix, INDEX_CREATED_PREFIX, indexCreatedKey } from '@/src/state/keys';
import { createObjectStore } from '@/src/storage';
import type { ObjectStore } from '@/src/storage/object-store';
import { consoleLog, type LogSink } from './log';

/** The `route` of every log line about retention. */
export const CLEANUP_ROUTE = 'cron/cleanup';

const MS_PER_DAY = 86_400_000;
const MAX_ERROR_MESSAGE = 500;

/** The day and game of a creation-date marker, or `null` when the key is not one. */
function parseMarker(key: string): { day: string; gameId: string } | null {
  const [day = '', gameId = ''] = key.slice(INDEX_CREATED_PREFIX.length).split('/');
  try {
    return indexCreatedKey(day, gameId) === key ? { day, gameId } : null;
  } catch {
    return null;
  }
}

async function deleteGame(store: ObjectStore, gameId: string): Promise<void> {
  const prefix = gameKeyPrefix(gameId);
  let cursor: string | undefined;
  do {
    const page = await store.list(prefix, { cursor });
    await store.delete(page.keys);
    cursor = page.cursor;
  } while (cursor !== undefined);
}

export interface CleanupOptions {
  store: ObjectStore;
  now: Date;
  retentionDays: number;
}

/**
 * Deletes every game created on a UTC day strictly earlier than that of `now - retentionDays` days.
 * A game's marker is deleted after its other keys, so a run that fails is completed by a later one.
 * A key that is not a marker is left alone.
 */
export async function runCleanup({ store, now, retentionDays }: CleanupOptions): Promise<void> {
  const cutoffDay = new Date(now.getTime() - retentionDays * MS_PER_DAY).toISOString().slice(0, 10);
  let cursor: string | undefined;
  do {
    const page = await store.list(INDEX_CREATED_PREFIX, { cursor });
    for (const key of page.keys) {
      const marker = parseMarker(key);
      if (marker === null) continue;
      // Markers list in date order, so every later one is at least as new.
      if (marker.day >= cutoffDay) return;
      await deleteGame(store, marker.gameId);
      await store.delete([key]);
    }
    cursor = page.cursor;
  } while (cursor !== undefined);
}

export interface CleanupDeps {
  getConfig: () => Config;
  getStore: (config: Config) => ObjectStore;
  now: () => Date;
  log: LogSink;
}

const defaultCleanupDeps: CleanupDeps = {
  getConfig,
  getStore: createObjectStore,
  now: () => new Date(),
  log: consoleLog,
};

/** One run on the configured store. A failure is logged as one error line and never thrown. */
export async function runScheduledCleanup(deps: CleanupDeps = defaultCleanupDeps): Promise<void> {
  try {
    const config = deps.getConfig();
    await runCleanup({
      store: deps.getStore(config),
      now: deps.now(),
      retentionDays: config.retentionDays,
    });
  } catch (error) {
    deps.log('error', {
      route: CLEANUP_ROUTE,
      errorName: error instanceof Error ? error.name : typeof error,
      errorMessage: (error instanceof Error ? error.message : String(error)).slice(
        0,
        MAX_ERROR_MESSAGE,
      ),
    });
  }
}
