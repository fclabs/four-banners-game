import { describe, expect, it } from 'vitest';
import { InvalidGameIdError } from '@/src/state/errors';
import {
  commitKey,
  commitsPrefix,
  gameKeyPrefix,
  headKey,
  INDEX_CREATED_PREFIX,
  indexCreatedKey,
  MAX_COMMIT_VERSION,
  metaKey,
  parseCommitKey,
} from '@/src/state/keys';
import { assertValidKey, assertValidPrefix } from '@/src/storage/object-store';
import { GAME_ID } from './fixtures';

describe('keys', () => {
  it('follow the stored layout and the storage key rule', () => {
    const keys = {
      meta: metaKey(GAME_ID),
      commit: commitKey(GAME_ID, 7),
      head: headKey(GAME_ID),
      marker: indexCreatedKey('2026-12-25', GAME_ID),
    };
    expect(keys).toEqual({
      meta: `games/${GAME_ID}/meta.json`,
      commit: `games/${GAME_ID}/commits/00000007.json`,
      head: `games/${GAME_ID}/head.json`,
      marker: `index/created/2026-12-25/${GAME_ID}`,
    });
    Object.values(keys).forEach(assertValidKey);
    [gameKeyPrefix(GAME_ID), commitsPrefix(GAME_ID), INDEX_CREATED_PREFIX].forEach(
      assertValidPrefix,
    );
  });

  it.each(['ABC', '', `${GAME_ID}a`, GAME_ID.toUpperCase(), '../'.padEnd(26, 'a')])(
    'reject the game id %j',
    (id) => {
      expect(() => metaKey(id)).toThrow(InvalidGameIdError);
      expect(() => indexCreatedKey('2026-12-25', id)).toThrow(InvalidGameIdError);
    },
  );

  it.each([-1, 1.5, MAX_COMMIT_VERSION + 1, Number.NaN])('reject the version %j', (version) => {
    expect(() => commitKey(GAME_ID, version)).toThrow(RangeError);
  });

  it.each(['2026-02-30', '2026-13-01', '2026-1-01', 'today'])('reject the date %j', (date) => {
    expect(() => indexCreatedKey(date, GAME_ID)).toThrow(RangeError);
  });

  it('read back the version of a commit key only', () => {
    expect(parseCommitKey(GAME_ID, commitKey(GAME_ID, 42))).toBe(42);
    expect(parseCommitKey(GAME_ID, headKey(GAME_ID))).toBeNull();
    expect(parseCommitKey(GAME_ID, `${commitsPrefix(GAME_ID)}1.json`)).toBeNull();
  });
});
