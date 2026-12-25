// Keys of the game storage layout. Every key is lowercase, numbers that must sort are zero-padded,
// and no key is a path prefix of another, so all of them fit the key rule of every driver.
//
//   games/{gameId}/meta.json
//   games/{gameId}/commits/{version:08d}.json
//   games/{gameId}/head.json
//   index/created/{yyyy-mm-dd}/{gameId}
import { InvalidGameIdError } from './errors';

/** The highest version a commit key can hold (8 digits). */
export const MAX_COMMIT_VERSION = 99_999_999;

/** 128 bits in lowercase RFC 4648 base32, without padding. */
export const GAME_ID_PATTERN = /^[a-z2-7]{26}$/;

/** The list prefix of every creation-date marker. */
export const INDEX_CREATED_PREFIX = 'index/created/';

const COMMIT_FILE = /^(\d{8})\.json$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Throws `InvalidGameIdError` unless `gameId` matches `GAME_ID_PATTERN`. */
export function assertValidGameId(gameId: string): void {
  if (!GAME_ID_PATTERN.test(gameId)) throw new InvalidGameIdError(gameId);
}

/** `games/{gameId}/`: everything of one game except its creation-date marker. */
export function gameKeyPrefix(gameId: string): string {
  assertValidGameId(gameId);
  return `games/${gameId}/`;
}

export function metaKey(gameId: string): string {
  return `${gameKeyPrefix(gameId)}meta.json`;
}

export function commitsPrefix(gameId: string): string {
  return `${gameKeyPrefix(gameId)}commits/`;
}

/** Throws `RangeError` unless `version` is an integer from 0 to `MAX_COMMIT_VERSION`. */
export function commitKey(gameId: string, version: number): string {
  const prefix = commitsPrefix(gameId);
  if (!Number.isInteger(version) || version < 0 || version > MAX_COMMIT_VERSION) {
    throw new RangeError(`Invalid commit version: ${version}`);
  }
  return `${prefix}${String(version).padStart(8, '0')}.json`;
}

/** The version of `key` when it is a commit key of the game, else `null`. */
export function parseCommitKey(gameId: string, key: string): number | null {
  const prefix = commitsPrefix(gameId);
  if (!key.startsWith(prefix)) return null;
  const match = COMMIT_FILE.exec(key.slice(prefix.length));
  return match === null ? null : Number(match[1]);
}

export function headKey(gameId: string): string {
  return `${gameKeyPrefix(gameId)}head.json`;
}

/** `date` is a real UTC calendar date as `yyyy-mm-dd`, else `RangeError`. */
export function indexCreatedKey(date: string, gameId: string): string {
  assertValidGameId(gameId);
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (
    !DATE_PATTERN.test(date) ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new RangeError(`Invalid index date: "${date}"`);
  }
  return `${INDEX_CREATED_PREFIX}${date}/${gameId}`;
}
