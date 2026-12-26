// Strict, versioned schemas of the stored documents, applied on every read and every write. Parsing
// rebuilds each object with its keys in schema order, which fixes the order of the stored bytes.
import { z } from 'zod';
import {
  GameEventSchema,
  GameStateSchema,
  RevealedPileSchema,
  SeatInfoSchema,
} from '@/src/domain/schemas';
import { GAME_ID_PATTERN, MAX_COMMIT_VERSION } from './keys';

const TOKEN_HASH = /^[0-9a-f]{64}$/;

/** True only for a string that `Date#toISOString` could have returned. */
function isIsoTimestamp(value: string): boolean {
  const parsed = new Date(value);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString() === value;
}

const timestamp = z.string().refine(isIsoTimestamp, { message: 'Not an ISO 8601 UTC timestamp' });
const version = z.int().min(0).max(MAX_COMMIT_VERSION);

/**
 * `games/{gameId}/meta.json`. `seatTokenHashes` is indexed by seat: the SHA-256 hex of a human
 * seat's token, `null` for an AI seat.
 */
export const GameMetaSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    gameId: z.string().regex(GAME_ID_PATTERN),
    engineVersion: z.int().min(1),
    createdAt: timestamp,
    seats: z.array(SeatInfoSchema),
    seatTokenHashes: z.array(z.string().regex(TOKEN_HASH).nullable()),
  })
  .superRefine(({ seats, seatTokenHashes }, ctx) => {
    const fits =
      seats.length === seatTokenHashes.length &&
      seats.every((seat, i) => (seat.kind === 'human') === (seatTokenHashes[i] !== null));
    if (!fits) {
      ctx.addIssue({
        code: 'custom',
        message: 'Token hashes do not fit the seats',
        path: ['seatTokenHashes'],
      });
    }
  });

/** `games/{gameId}/commits/{version:08d}.json`. */
export const CommitSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    version,
    at: timestamp,
    /** `null` for version 0 only. */
    clientRequestId: z.string().min(1).max(128).nullable(),
    /** The moves applied in this version, in order. */
    moves: z.array(z.strictObject({ seat: z.int().min(0), moveId: z.string() })),
    events: z.array(GameEventSchema),
    state: GameStateSchema,
    /** The revealed piles of all past rounds. */
    history: z.array(RevealedPileSchema),
  })
  .superRefine((commit, ctx) => {
    if ((commit.clientRequestId === null) !== (commit.version === 0)) {
      ctx.addIssue({
        code: 'custom',
        message: 'clientRequestId is null exactly at version 0',
        path: ['clientRequestId'],
      });
    }
  });

/** `games/{gameId}/head.json`: a hint of the latest version. */
export const HeadSchema = z.strictObject({
  schemaVersion: z.literal(1),
  version,
});

export type GameMeta = z.infer<typeof GameMetaSchema>;
export type Commit = z.infer<typeof CommitSchema>;
/** A commit as its caller builds it. */
export type CommitBody = Omit<Commit, 'schemaVersion'>;
