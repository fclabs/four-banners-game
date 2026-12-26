// How a game is laid out in an object store. The commits are the truth and are never rewritten:
// their create-only writes are the only ordering guard. `head.json` only hints at the latest one.
import type { z } from 'zod';
import {
  CorruptObjectError,
  getJson,
  ObjectExistsError,
  putJson,
  type ObjectStore,
} from '@/src/storage/object-store';
import {
  CommitConflictError,
  CommitNotFoundError,
  GameExistsError,
  GameNotFoundError,
  InvalidCommitError,
} from './errors';
import {
  assertValidGameId,
  commitKey,
  commitsPrefix,
  headKey,
  indexCreatedKey,
  MAX_COMMIT_VERSION,
  metaKey,
  parseCommitKey,
} from './keys';
import {
  CommitSchema,
  GameMetaSchema,
  HeadSchema,
  type Commit,
  type CommitBody,
  type GameMeta,
} from './schemas';

/** Parses a document about to be written; the error names only the first failing path. */
function validate<S extends z.ZodType>(kind: string, schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const path = result.error.issues[0]?.path.map(String).join('.');
    throw new InvalidCommitError(`${kind}:${path || '(root)'}`);
  }
  return result.data;
}

function validateCommit(gameId: string, body: CommitBody): Commit {
  const commit = validate('commit', CommitSchema, { ...body, schemaVersion: 1 });
  if (commit.state.gameId !== gameId) throw new InvalidCommitError('state-game-id');
  return commit;
}

export class GameStateManager {
  readonly #store: ObjectStore;

  constructor(store: ObjectStore) {
    this.#store = store;
  }

  /**
   * Stores a new game, in this order: creation-date marker, `meta.json`, commit 0, `head.json`.
   * Returns commit 0. Rejects with `InvalidCommitError` before writing anything, and with
   * `GameExistsError` when `meta.json` or commit 0 is already there.
   */
  async create(meta: GameMeta, initial: CommitBody): Promise<Commit> {
    assertValidGameId(meta.gameId);
    const validMeta = validate('meta', GameMetaSchema, meta);
    const { gameId } = validMeta;
    const commit = validateCommit(gameId, initial);
    if (commit.version !== 0) throw new InvalidCommitError('initial-version');

    // The marker comes first, so that retention can find even a half-created game.
    const marker = indexCreatedKey(validMeta.createdAt.slice(0, 10), gameId);
    try {
      await this.#store.put(marker, new Uint8Array(0));
    } catch (error) {
      if (!(error instanceof ObjectExistsError)) throw error;
    }
    try {
      await putJson(this.#store, metaKey(gameId), validMeta);
      await putJson(this.#store, commitKey(gameId, 0), commit);
    } catch (error) {
      if (error instanceof ObjectExistsError) throw new GameExistsError(gameId);
      throw error;
    }
    await this.#writeHead(gameId, 0);
    return commit;
  }

  /** Rejects with `GameNotFoundError` when there is no `meta.json`. */
  async loadMeta(gameId: string): Promise<GameMeta> {
    const key = metaKey(gameId);
    const meta = await getJson(this.#store, key, GameMetaSchema);
    if (meta === null) throw new GameNotFoundError(gameId);
    if (meta.gameId !== gameId) throw new CorruptObjectError(key, 'schema', 'gameId');
    return meta;
  }

  /**
   * The commit with the highest version. Never writes. Rejects with `GameNotFoundError` unless both
   * `meta.json` and commit 0 are there.
   */
  async loadLatest(gameId: string): Promise<Commit> {
    const [metaExists, initialExists, hint] = await Promise.all([
      this.#store.exists(metaKey(gameId)),
      this.#store.exists(commitKey(gameId, 0)),
      this.#readHint(gameId),
    ]);
    if (!metaExists || !initialExists) throw new GameNotFoundError(gameId);

    // Start at the hint if that commit is there, else at the highest listed one, and probe forward.
    let version =
      hint !== null && (await this.#store.exists(commitKey(gameId, hint)))
        ? hint
        : await this.#highestListedVersion(gameId);
    while (
      version < MAX_COMMIT_VERSION &&
      (await this.#store.exists(commitKey(gameId, version + 1)))
    ) {
      version++;
    }
    return this.load(gameId, version);
  }

  /**
   * Rejects with `GameNotFoundError` when commit 0 is missing and with `CommitNotFoundError` when
   * only this version is.
   */
  async load(gameId: string, version: number): Promise<Commit> {
    // Built before any read starts, so that a bad id cannot leave a read's rejection unhandled.
    const initialKey = commitKey(gameId, 0);
    const [commit, initialExists] = await Promise.all([
      this.#readCommit(gameId, version),
      this.#store.exists(initialKey),
    ]);
    if (!initialExists) throw new GameNotFoundError(gameId);
    if (commit === null) throw new CommitNotFoundError(gameId, version);
    return commit;
  }

  /**
   * Stores version `next.version`, then updates `head.json`. Of the calls for one version exactly
   * one succeeds; the others reject with `CommitConflictError`. The caller passes the latest
   * version + 1 of a game it has loaded: neither is checked here.
   */
  async commit(gameId: string, next: CommitBody): Promise<Commit> {
    assertValidGameId(gameId);
    const commit = validateCommit(gameId, next);
    if (commit.version === 0) throw new InvalidCommitError('commit-version');
    try {
      await putJson(this.#store, commitKey(gameId, commit.version), commit);
    } catch (error) {
      if (error instanceof ObjectExistsError) {
        throw new CommitConflictError(gameId, commit.version);
      }
      throw error;
    }
    await this.#writeHead(gameId, commit.version);
    return commit;
  }

  async #readCommit(gameId: string, version: number): Promise<Commit | null> {
    const key = commitKey(gameId, version);
    const commit = await getJson(this.#store, key, CommitSchema);
    if (commit === null) return null;
    if (commit.version !== version) throw new CorruptObjectError(key, 'schema', 'version');
    if (commit.state.gameId !== gameId) {
      throw new CorruptObjectError(key, 'schema', 'state.gameId');
    }
    return commit;
  }

  /** The `head.json` version, or `null` when it is missing or corrupt. */
  async #readHint(gameId: string): Promise<number | null> {
    try {
      const head = await getJson(this.#store, headKey(gameId), HeadSchema);
      return head?.version ?? null;
    } catch (error) {
      if (error instanceof CorruptObjectError) return null;
      throw error;
    }
  }

  /** The highest version among the listed commits; 0 when none is listed. */
  async #highestListedVersion(gameId: string): Promise<number> {
    const prefix = commitsPrefix(gameId);
    let highest = 0;
    let cursor: string | undefined;
    do {
      const page = await this.#store.list(prefix, { cursor });
      for (const key of page.keys) {
        highest = Math.max(highest, parseCommitKey(gameId, key) ?? 0);
      }
      cursor = page.cursor;
    } while (cursor !== undefined);
    return highest;
  }

  /** The commit is already stored, so a failure to update the hint is not a failure of the call. */
  async #writeHead(gameId: string, version: number): Promise<void> {
    try {
      await putJson(
        this.#store,
        headKey(gameId),
        { schemaVersion: 1, version },
        { mode: 'overwrite' },
      );
    } catch {
      // `loadLatest` finds the latest version without it.
    }
  }
}
